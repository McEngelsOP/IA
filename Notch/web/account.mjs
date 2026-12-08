import { addDays, civil, DAYS, occurs } from './calendar-model.mjs';
import { customCatalog } from './curriculum-markdown.mjs';

const host = /^https:\/\/[a-z0-9]+\.supabase\.co$/;
const keyPattern = /^sb_publishable_[A-Za-z0-9_-]+$/;
const dayKey = iso => DAYS[(civil(iso).getUTCDay() + 6) % 7];
const time = value => /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/.test(value ?? '') ? value.slice(0, 5) : null;

export function scheduleFromEvents(events, catalog) {
  const byId = new Map((catalog?.cursos ?? []).map(course => [String(course.id), course]));
  const classes = events.flatMap(event => {
    if (event.event_type !== 'clase') return [];
    const start = time(event.start_time);
    const end = time(event.end_time);
    if (!start || !end || end <= start || !civil(event.date || event.start_date)) return [];
    const course = byId.get(String(event.course_id));
    return [{ ...event, code: course?.code || '', name: event.title, start, end, room: event.location || '' }];
  });
  const days = Object.fromEntries(DAYS.map(day => [day, []]));
  function forDate(date) {
    if (!civil(date)) return [];
    return classes.filter(event => occurs(event, date));
  }
  return { sourceLabel: 'Horario de mi cuenta', days, forDate, readOnly: true, nextDate: addDays, dayKey };
}

export function groupCourses(catalog, progress, statuses) {
  const done = new Set((progress?.done ?? []).map(String));
  const statusMap = new Map(statuses.map(row => [String(row.course_id), row.status]));
  const courses = catalog.cursos ?? [];
  const ids = new Set(courses.map(course => String(course.id)));
  const codes = new Map(courses.filter(course => course.code).map(course => [String(course.code), String(course.id)]));
  const name = new Map(courses.map(course => [String(course.id), course.n]));
  return courses.map(course => {
    const id = String(course.id);
    const prereqs = (course.r ?? []).map(String).map(value => ids.has(value) ? value : codes.get(value)).filter(Boolean);
    const status = statusMap.get(id);
    return {
      id, code: course.code || '', name: course.n, cycle: Number(course.c) || 0, credits: Number(course.cr) || 0,
      prereqs, requirements: course.requirementNote || prereqs.map(value => name.get(value)).filter(Boolean).join(', '),
      state: done.has(id) ? (status === 'convalidado' ? 'Convalidado' : 'Aprobado') :
        status === 'matriculado' ? 'En curso' : status === 'desaprobado' ? 'Desaprobado' : 'Pendiente'
    };
  });
}

export class LyraAccount {
  #token;
  #user;
  #config;
  #fetch;

  constructor(config, fetcher = (input, options) => globalThis.fetch(input, options)) {
    this.#config = host.test(config?.url) && keyPattern.test(config?.key) ? config : null;
    this.#fetch = fetcher;
  }

  get available() { return Boolean(this.#config); }
  get connected() { return Boolean(this.#user); }
  get email() { return this.#user?.email; }

  async request(path, { data, token, signal, optional = false } = {}) {
    if (!this.#config) throw new Error('La conexión a Lyra no está disponible en esta vista previa.');
    const headers = { apikey: this.#config.key };
    if (data) headers['Content-Type'] = 'application/json';
    if (token || path.startsWith('/functions/v1/')) headers.Authorization = 'Bearer ' + (token || this.#config.key);
    const response = await this.#fetch(this.#config.url + path, {
      headers, method: data ? 'POST' : 'GET', body: data ? JSON.stringify(data) : undefined,
      redirect: 'error', cache: 'no-store', credentials: 'omit',
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15000)]) : AbortSignal.timeout(15000)
    });
    if (optional && response.status === 404) return null;
    if (!response.ok) {
      const error = new Error('Lyra no pudo completar la consulta. Revisa tu conexión y vuelve a intentarlo.');
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  async login(identifier, password, signal) {
    const login = identifier.trim();
    const code = /^\d{8}$/.test(login);
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login);
    if (!code && !email) throw new Error('Ingresa un correo válido o un código universitario de 8 dígitos.');
    let response;
    try {
      response = code ?
        await this.request('/functions/v1/auth-by-code', { data: { action: 'login', code: login, password }, signal }) :
        await this.request('/auth/v1/token?grant_type=password', { data: { email: login.toLowerCase(), password }, signal });
    } catch (error) {
      if (error.status === 400 || error.status === 401) throw new Error('Revisa tus datos de acceso y que tu correo esté confirmado en Lyra.');
      throw error;
    }
    const token = code ? response.session?.access_token : response.access_token;
    if (!token || response.ok === false) throw new Error('Revisa tus datos de acceso y que tu correo esté confirmado en Lyra.');
    const user = await this.request('/auth/v1/user', { token, signal });
    if (!user?.id || signal?.aborted) throw new Error('La sesión de Lyra no está disponible.');
    this.#token = token;
    this.#user = user;
  }

  logout() {
    this.#token = this.#user = undefined;
  }

  async assistant(kind, payload) {
    if (!this.#token) throw new Error('Conecta tu cuenta desde Ajustes → Cuenta.');
    const path = kind === 'chat' ? 'study-advisor' : 'personal-ai';
    const response = await this.#fetch(this.#config.url + '/functions/v1/' + path, {
      method: 'POST', headers: { apikey: this.#config.key, Authorization: 'Bearer ' + this.#token,
        'Content-Type': 'application/json' },
      body: JSON.stringify(payload), credentials: 'omit', redirect: 'error', cache: 'no-store',
      signal: AbortSignal.timeout(kind === 'chat' ? 62000 : 15000)
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) throw new Error('Tu sesión venció. Vuelve a conectar tu cuenta.');
    if (!response.ok) throw new Error(data.message || 'El servicio de IA no pudo completar la consulta.');
    return data;
  }

  async rows(table, select, filter, signal, paginated = false) {
    const all = [];
    const batch = 500;
    for (let offset = 0; ; offset += batch) {
      const query = new URLSearchParams({ select, ...filter, limit: String(paginated ? batch : 1) });
      if (paginated) { query.set('order', table === 'course_status' ? 'course_id.asc' : 'id.asc'); query.set('offset', String(offset)); }
      const rows = await this.request('/rest/v1/' + table + '?' + query, { token: this.#token, signal });
      if (!Array.isArray(rows)) throw new Error('Lyra devolvió datos incompletos.');
      all.push(...rows);
      if (!paginated || rows.length < batch) return all;
    }
  }

  async load(signal) {
    if (!this.#user) throw new Error('Conecta tu cuenta de Lyra.');
    const self = 'eq.' + this.#user.id;
    const select = 'title,date,start_date,end_date,event_type,start_time,end_time,location,repeat_rule,repeat_until,course_id';
    const [profiles, progress, statuses, events] = await Promise.all([
      this.rows('profiles', 'id,institution_id,university_name,carrera,curriculum_version,custom_curriculum_id', { id: self }, signal),
      this.rows('progress', 'done', { student_id: self }, signal),
      this.rows('course_status', 'course_id,status', { student_id: self }, signal, true),
      this.rows('calendar_events', select, { student_id: self }, signal, true)
    ]);
    const profile = profiles[0];
    const catalog = profile ? await this.catalog(profile, signal) : null;
    return { catalog, courses: catalog ? groupCourses(catalog, progress[0], statuses) : [], schedule: scheduleFromEvents(events, catalog) };
  }

  async catalog(profile, signal) {
    const { curriculum_version: version, custom_curriculum_id: custom, carrera } = profile;
    const institution = profile.institution_id || 'esan';
    if (custom && (!version || custom === version)) {
      const [row] = await this.rows('custom_curricula', 'id,rows,career_name,institution_id,source_name,status', { id: 'eq.' + custom }, signal);
      return row ? customCatalog({ ...row, university_name: profile.university_name }) : null;
    }
    if (institution === 'esan' && carrera && !custom) {
      const path = '/catalog/' + encodeURIComponent(carrera) + '/' + encodeURIComponent(version || 'active');
      const response = await this.#fetch(path, { signal, credentials: 'same-origin', cache: 'no-store' });
      if (response.ok) {
        const local = await response.json();
        if (local.key === carrera && local.institutionId === institution && (!version || local.version === version)) return local;
      } else if (response.status !== 404) throw new Error('No se pudo leer el catálogo de Lyra.');
    }
    if (!version || !carrera) return null;
    const [row] = await this.rows('curriculum_versions', 'catalog', {
      institution_id: 'eq.' + institution, career_key: 'eq.' + carrera, version: 'eq.' + version
    }, signal);
    return row?.catalog || null;
  }
}
