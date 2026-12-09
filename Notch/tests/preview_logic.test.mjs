import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { layoutCourses } from '../web/curriculum.mjs';

// Load the account module using the same portal implementations that the preview serves.
const dataUrl = text => 'data:text/javascript;base64,' + Buffer.from(text).toString('base64');
const calendar = await readFile(new URL('../../src/core/calendar/calendarModel.js', import.meta.url), 'utf8');
const markdown = await readFile(new URL('../../src/features/institutions/curriculumMarkdown.js', import.meta.url), 'utf8');
const original = await readFile(new URL('../web/account.mjs', import.meta.url), 'utf8');
const { LyraAccount, groupCourses, scheduleFromEvents } = await import(dataUrl(original
  .replace('./calendar-model.mjs', dataUrl(calendar))
  .replace('./curriculum-markdown.mjs', dataUrl(markdown))));

test('Horario de cuenta limita clases únicas y semanales a sus fechas en el portal', () => {
  const event = { title: 'Cálculo', date: '2026-12-08', event_type: 'clase', start_time: '09:30:00', end_time: '11:00:00' };
  const weekly = { ...event, title: 'Álgebra', repeat_rule: 'weekly', repeat_until: '2026-12-15' };
  const wrong = { ...event, event_type: 'personal' };
  const untimed = { ...event, start_time: null };
  const result = scheduleFromEvents([event, weekly, wrong, untimed], null);
  assert.deepEqual(result.forDate('2026-12-01'), []);
  assert.deepEqual(result.forDate('2026-12-08').map(item => [item.name, item.start]), [['Cálculo', '09:30'], ['Álgebra', '09:30']]);
  assert.deepEqual(result.forDate('2026-12-09'), []);
  assert.deepEqual(result.forDate('2026-12-15').map(item => item.name), ['Álgebra']);
  assert.deepEqual(result.forDate('2026-12-22'), []);
  assert.equal(result.readOnly, true);
});

test('Grafo agrupa por ciclo, conserva prerrequisitos y no inventa condiciones', () => {
  const data = { cursos: [
    { id: 'b', n: 'Datos', code: 'DT', c: 3, cr: 3, r: ['MAT'] },
    { id: 'a', n: 'Matemática', code: 'MAT', c: 1, cr: 4 },
    { id: 'c', n: 'Taller', c: 2, cr: 2, r: ['missing'], requirementNote: 'Por verificar' }
  ] };
  const courses = groupCourses(data, { done: ['a'] }, [{ course_id: 'b', status: 'matriculado' }]);
  const graph = layoutCourses(courses);
  assert.deepEqual(graph.cycles.map(([cycle]) => cycle), [1, 2, 3]);
  assert.deepEqual(graph.edges.map(({ source, target }) => [source.id, target.id]), [['a', 'b']]);
  assert.equal(courses[1].state, 'Aprobado');
  assert.equal(courses[0].state, 'En curso');
  assert.equal(courses[2].requirements, 'Por verificar');
});

test('Cuenta consulta solo al usuario activo y respeta la revisión asignada', async () => {
  const requests = [];
  const config = { url: 'https://fixture.supabase.co', key: 'sb_publishable_fixture' };
  const json = data => new Response(JSON.stringify(data));
  const mock = async (input, options) => {
    const url = new URL(input, 'https://preview.test');
    requests.push({ url, options });
    if (url.pathname === '/functions/v1/auth-by-code') return json({ ok: true, session: { access_token: 'demo-session' } });
    if (url.pathname === '/auth/v1/user') return json({ id: 'uid', email: 'student@example.test' });
    if (url.pathname === '/rest/v1/profiles') return json([{ id: 'uid', institution_id: 'esan', carrera: 'ia', curriculum_version: 'source-123' }]);
    if (url.pathname === '/rest/v1/progress') return json([{ done: ['a'] }]);
    if (url.pathname === '/rest/v1/course_status' || url.pathname === '/rest/v1/calendar_events') return json([]);
    if (url.pathname === '/catalog/ia/source-123') return json({ key: 'ia', institutionId: 'esan', version: 'source-123', cursos: [
      { id: 'a', n: 'Lógica', cr: 4, c: 1 }
    ] });
    return new Response('', { status: 404 });
  };

  const account = new LyraAccount(config, mock);
  await account.login('01234567', 'test-password');
  const result = await account.load();
  assert.equal(result.courses[0].state, 'Aprobado');
  assert.equal(result.catalog.version, 'source-123');
  assert.equal(JSON.parse(requests[0].options.body).code, '01234567');
  for (const { url, options } of requests.filter(row => row.url.pathname.startsWith('/rest/v1/'))) {
    assert.equal(options.headers.Authorization, 'Bearer demo-session');
    assert.equal(url.searchParams.get(url.pathname.endsWith('/profiles') ? 'id' : 'student_id'), 'eq.uid');
  }
  const status = requests.find(row => row.url.pathname.endsWith('/course_status'));
  assert.equal(status.url.searchParams.get('order'), 'course_id.asc');
  account.logout();
  assert.equal(account.connected, false);
  await assert.rejects(() => account.load(), /Conecta tu cuenta/);
});

test('Ingreso por correo usa Auth y entrega una sesión solo después de validar el usuario', async () => {
  const paths = [];
  const account = new LyraAccount({ url: 'https://fixture.supabase.co', key: 'sb_publishable_fixture' }, async (url, options) => {
    paths.push(new URL(url).pathname);
    if (paths.length === 1) {
      assert.equal(JSON.parse(options.body).email, 'alumna@example.test');
      return new Response('{"access_token":"demo"}');
    }
    assert.equal(options.headers.Authorization, 'Bearer demo');
    return new Response('{"id":"student","email":"alumna@example.test"}');
  });
  await account.login(' Alumna@example.test ', 'demo');
  assert.equal(account.email, 'alumna@example.test');
  assert.deepEqual(paths, ['/auth/v1/token', '/auth/v1/user']);
  await assert.rejects(() => account.login('12345', 'demo'), /8 dígitos/);
});

test('La sesión web puede renovarse tras recargar y se elimina al cerrar sesión', async () => {
  const values = new Map();
  const storage = {
    getItem: key => values.get(key), setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
  const config = { url: 'https://mock.supabase.co', key: 'sb_publishable_example' };
  const requests = [];
  const fetcher = async (input, options) => {
    const path = new URL(input);
    requests.push(path.search);
    const response = path.pathname.endsWith('/user') ? { id: 'student', email: 'student@example.test' } :
      { access_token: 'access', refresh_token: path.search.includes('refresh_token') ? 'rotated' : 'initial', expires_in: 3600 };
    return Response.json(response);
  };
  const original = new LyraAccount(config, fetcher, storage);
  await original.login('student@example.test', 'test-password');
  assert.deepEqual(JSON.parse(values.get(LyraAccount.sessionKey)), { token: 'initial', userId: 'student' });
  const reloaded = new LyraAccount(config, fetcher, storage);
  assert.equal(await reloaded.restore(), true);
  assert.ok(requests.includes('?grant_type=refresh_token'));
  assert.equal(JSON.parse(values.get(LyraAccount.sessionKey)).token, 'rotated');
  reloaded.logout();
  assert.equal(reloaded.connected, false);
  assert.equal(values.size, 0);
});
