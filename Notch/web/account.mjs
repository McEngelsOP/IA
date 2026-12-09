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
      requiredCredits: Number(course.rc) || 0,
      prerequisitesKnown: course.prerequisitesKnown !== false && !course.requirementNote &&
        (course.r ?? []).every(value => ids.has(String(value)) || codes.has(String(value))),
      requirementNote: course.requirementNote || '',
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
  #storage;
  #refreshToken;
  #expiresAt = 0;
  #generation = 0;
  #refreshing;
  static sessionKey = 'lyra_notch_v8_refresh_v1';

  constructor(config, fetcher = (input, options) => globalThis.fetch(input, options), storage = null) {
    this.#config = host.test(config?.url) && keyPattern.test(config?.key) ? config : null;
    this.#fetch = fetcher;
    this.#storage = storage;
  }

  get available() { return Boolean(this.#config); }
  get connected() { return Boolean(this.#user); }
  get email() { return this.#user?.email; }
  get remembered() { return Boolean(this.#readSession()?.token); }
  get matchesRemembered() { return !this.#user || this.#readSession()?.userId === this.#user.id; }
  #readSession() {
    try { return JSON.parse(this.#storage?.getItem(LyraAccount.sessionKey) || 'null'); } catch { return null; }
  }
  #writeSession(token) {
    try {
      if (token) this.#storage?.setItem(LyraAccount.sessionKey, JSON.stringify({ token, userId: this.#user?.id ?? this.#readSession()?.userId }));
      else this.#storage?.removeItem(LyraAccount.sessionKey);
    } catch { /* The current tab can still keep its session in memory. */ }
  }
  #accept(session) {
    this.#token = session.access_token;
    this.#expiresAt = Date.now() + (Number(session.expires_in) || 3600) * 1000;
    this.#refreshToken = session.refresh_token || this.#refreshToken;
    this.#writeSession(this.#refreshToken);
  }
  async restore() {
    if (!this.remembered) return false;
    const generation = this.#generation;
    await this.#accessToken();
    if (generation !== this.#generation) return false;
    const user = await this.request('/auth/v1/user', { token: this.#token });
    if (generation !== this.#generation || !this.remembered) return false;
    if (!user?.id || this.#readSession()?.userId !== user.id) throw new Error('No se pudo recuperar la cuenta de Lyra.');
    this.#user = user;
    return true;
  }
  async #accessToken(force = false) {
    if (!force && this.#token && Date.now() + 60000 < this.#expiresAt) return this.#token;
    if (this.#refreshing) return this.#refreshing;
    const generation = this.#generation;
    const renew = async () => {
      if (generation !== this.#generation) throw new Error('La sesión se cerró.');
      const stored = this.#readSession();
      if (stored && this.#user && stored.userId !== this.#user.id) throw new Error('La cuenta cambió en otra pestaña.');
      const refresh = stored?.token || this.#refreshToken;
      if (!refresh) {
        const error = new Error('Conecta tu cuenta de Lyra.');
        error.status = 401;
        throw error;
      }
      try {
        const result = await this.request('/auth/v1/token?grant_type=refresh_token', { data: { refresh_token: refresh } });
        if (generation !== this.#generation || (stored && this.#readSession()?.token !== refresh))
          throw new Error('La sesión cambió en otra pestaña.');
        if (!result.access_token || !result.refresh_token) throw new Error('Lyra no devolvió una sesión renovada.');
        this.#accept(result);
        return this.#token;
      } catch (error) {
        if ([400, 401, 403].includes(error.status) && generation === this.#generation) {
          this.logout(false);
          error.status = 401;
          error.message = 'La sesión fue revocada o venció. Inicia sesión de nuevo.';
        }
        throw error;
      }
    };
    const locks = globalThis.navigator?.locks;
    this.#refreshing = locks && this.#storage ? locks.request(LyraAccount.sessionKey, renew) : renew();
    try { return await this.#refreshing; }
    finally { this.#refreshing = undefined; }
  }
  async #authorized(run) {
    const token = await this.#accessToken();
    try { return await run(token); }
    catch (error) {
      if (error.status !== 401 || !(this.#refreshToken || this.remembered)) throw error;
      return run(this.#token === token ? await this.#accessToken(true) : this.#token);
    }
  }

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
    const generation = this.#generation;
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
    if (!user?.id || signal?.aborted || generation !== this.#generation) throw new Error('La sesión de Lyra no está disponible.');
    this.#user = user;
    this.#accept(code ? response.session : response);
  }

  logout(revoke = true, preserveStored = false) {
    const token = this.#token;
    this.#generation++;
    this.#token = this.#user = this.#refreshToken = undefined;
    this.#expiresAt = 0;
    if (!preserveStored) this.#writeSession(null);
    if (revoke && token && this.#storage) {
      void this.request('/auth/v1/logout?scope=local', { data: {}, token }).catch(() => {});
    }
  }

  async assistant(kind, payload, signal) {
    if (!this.connected) throw new Error('Conecta tu cuenta desde Ajustes → Cuenta.');
    return this.#authorized(token => this.#assistantRequest(kind, payload, token, signal));
  }

  async #assistantRequest(kind, payload, token, signal) {
    const timeout = AbortSignal.timeout(kind === 'chat' ? 62000 : 15000);
    const path = kind === 'chat' ? 'study-advisor' : 'personal-ai';
    const response = await this.#fetch(this.#config.url + '/functions/v1/' + path, {
      method: 'POST', headers: { apikey: this.#config.key, Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json' },
      body: JSON.stringify(payload), credentials: 'omit', redirect: 'error', cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      const error = new Error('Tu sesión venció. Vuelve a conectar tu cuenta.');
      error.status = 401;
      throw error;
    }
    if (!response.ok) throw new Error(data.message || 'El servicio de IA no pudo completar la consulta.');
    return data;
  }

  async rows(table, select, filter, signal, paginated = false, optional = false) {
    const all = [];
    const batch = 500;
    for (let offset = 0; ; offset += batch) {
      const query = new URLSearchParams({ select, ...filter, limit: String(paginated ? batch : 1) });
      if (paginated) { query.set('order', table === 'course_status' ? 'course_id.asc' : 'id.asc'); query.set('offset', String(offset)); }
      const rows = await this.#authorized(token => this.request('/rest/v1/' + table + '?' + query, { token, signal, optional }));
      if (rows === null && optional) return all;
      if (!Array.isArray(rows)) throw new Error('Lyra devolvió datos incompletos.');
      all.push(...rows);
      if (!paginated || rows.length < batch) return all;
    }
  }

  async load(signal) {
    if (!this.#user) throw new Error('Conecta tu cuenta de Lyra.');
    const self = 'eq.' + this.#user.id;
    const select = 'title,date,start_date,end_date,event_type,start_time,end_time,location,repeat_rule,repeat_until,course_id';
    const [profiles, progress, statuses, events, tasks] = await Promise.all([
      this.rows('profiles', 'id,institution_id,university_name,carrera,curriculum_version,custom_curriculum_id', { id: self }, signal),
      this.rows('progress', 'done', { student_id: self }, signal),
      this.rows('course_status', 'course_id,status', { student_id: self }, signal, true),
      this.rows('calendar_events', select, { student_id: self }, signal, true),
      this.#storage ? this.rows('calendar_tasks', 'id,title,due_date,completed', { student_id: self }, signal, true, true)
        .catch(error => { if (signal?.aborted || error.status === 401) throw error; return null; }) : []
    ]);
    const profile = profiles[0];
    const catalog = profile ? await this.catalog(profile, signal) : null;
    return { profile, catalog, courses: catalog ? groupCourses(catalog, progress[0], statuses) : [], schedule: scheduleFromEvents(events, catalog), events, tasks };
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
