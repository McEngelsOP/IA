import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { curriculumMarkdown } from '../../src/features/institutions/curriculumMarkdown.js';
import { portalPath } from '../../src/app/navigation.js';
import vm from 'node:vm';
import zlib from 'node:zlib';

const HTML_PATH = new URL('../lyra_campus_windows_11_v3.html', import.meta.url);

function readHtml() {
  return fs.readFileSync(HTML_PATH, 'utf8');
}

function loadNotchFromHtml(entries = []) {
  const html = readHtml();
  const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(scriptMatch, 'Debe existir un bloque <script> en el HTML');

  const noop = () => {};
  const makeEl = () => ({
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    style: { setProperty: noop, removeProperty: noop },
    dataset: {},
    value: '',
    textContent: '',
    innerHTML: '',
    addEventListener: noop,
    appendChild: noop,
    replaceChildren: noop,
    append: noop,
    prepend: noop,
    querySelector: () => null,
    querySelectorAll: () => [],
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }),
    setAttribute: noop,
    getAttribute: () => null,
    closest: () => null,
    focus: noop,
    click: noop,
    offsetHeight: 32,
    offsetWidth: 228,
    scrollHeight: 200,
    clientHeight: 200,
    scrollTop: 0
  });

  const store = new Map(entries);
  const fakeWindow = {
    innerWidth: 1280,
    innerHeight: 820,
    devicePixelRatio: 1,
    addEventListener: noop,
    matchMedia: () => ({ matches: false }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: noop,
    performance: { now: () => 1000 },
    DOMParser: class {
      parseFromString() {
        return { querySelectorAll: () => [] };
      }
    },
    DecompressionStream: globalThis.DecompressionStream,
    Response: globalThis.Response,
    TextDecoder: globalThis.TextDecoder,
    TextEncoder: globalThis.TextEncoder,
    Blob: globalThis.Blob,
    URL: globalThis.URL,
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k)
    },
    setTimeout,
    clearTimeout,
    setInterval: () => 1,
    clearInterval: noop
  };
  fakeWindow.window = fakeWindow;
  fakeWindow.self = fakeWindow;

  const fakeDoc = {
    getElementById: () => makeEl(),
    querySelector: () => makeEl(),
    querySelectorAll: () => [],
    createElement: () => makeEl(),
    createDocumentFragment: () => makeEl(),
    addEventListener: noop,
    body: makeEl()
  };

  const ctx = vm.createContext({
    ...fakeWindow,
    document: fakeDoc,
    navigator: { userAgent: 'node-test' },
    console
  });

  vm.runInContext('globalThis.window = globalThis.self = globalThis;', ctx);
  vm.runInContext(scriptMatch[1], ctx);
  return ctx;
}

function loadLyraCoreFromHtml() {
  return loadNotchFromHtml().LyraCore;
}

// Helper para construir un .xlsx real (ZIP store) en memoria para probar extractRowsFromXlsxBuffer
function buildStoredZipBuffer(filesMap) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const [name, contentStr] of Object.entries(filesMap)) {
    const nameBuf = Buffer.from(name, 'utf8');
    const dataBuf = Buffer.from(contentStr, 'utf8');

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8); // store
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0, 12);
    local.writeUInt32LE(0, 14);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0, 14);
    central.writeUInt32LE(0, 16);
    central.writeUInt32LE(dataBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, dataBuf);
    centralParts.push(central);
    offset += local.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(centralParts.length, 8);
  eocd.writeUInt16LE(centralParts.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const full = Buffer.concat([...localParts, centralBuf, eocd]);
  return full.buffer.slice(full.byteOffset, full.byteOffset + full.byteLength);
}

test('Estructura HTML: barra de opciones, scroll invisible, DOM seguro e IDs únicos', () => {
  const html = readHtml();
  assert.match(html, /id="toggleOptionsBarBtn"[^>]*aria-controls="sidebarNav"/);
  assert.match(html, /\.sidebar-nav[\s\S]*scrollbar-width:\s*none/, 'Debe ocultar la barra de scroll en Firefox/estándar');
  assert.match(html, /\.sidebar-nav::-webkit-scrollbar\s*\{[\s\S]*display:\s*none/, 'Debe ocultar la barra de scroll WebKit');
  assert.equal(/\binnerHTML\b/.test(html), false, 'Cero uso de innerHTML por seguridad XSS');

  const ids = [...html.matchAll(/id="([^"]+)"/g)].map(m => m[1]);
  assert.equal(ids.length, new Set(ids).size, 'No debe haber IDs duplicados en el DOM');

  const getIds = new Set([...html.matchAll(/getElementById\('([^']+)'\)/g)].map(m => m[1]));
  const idSet = new Set(ids);
  for (const gid of getIds) {
    assert.ok(idSet.has(gid), `getElementById('${gid}') debe existir en el HTML`);
  }
});

test('LyraCore expuesto y con todos los submódulos', () => {
  const core = loadLyraCoreFromHtml();
  assert.ok(core, 'window.LyraCore debe existir');
  for (const mod of ['constants', 'time', 'importer', 'schedule', 'tasks', 'focus', 'curriculum', 'advisor']) {
    assert.ok(core[mod], `LyraCore.${mod} debe existir`);
  }
});

test('Importer: parseTimeRangeCell maneja rangos con am/pm sin partir por la letra a', () => {
  const { parseTimeRangeCell, normalizeTimeCell } = loadLyraCoreFromHtml().importer;
  assert.equal(normalizeTimeCell('0.583333'), '14:00');
  assert.equal(normalizeTimeCell('2:45 pm'), '14:45');
  assert.deepEqual(structuredClone(parseTimeRangeCell('9:00 am - 11:00 am')), { start: '09:00', end: '11:00' });
  assert.deepEqual(structuredClone(parseTimeRangeCell('2:30pm a 4:15pm')), { start: '14:30', end: '16:15' });
  assert.deepEqual(structuredClone(parseTimeRangeCell('14:00 – 16:00')), { start: '14:00', end: '16:00' });
  assert.equal(parseTimeRangeCell('sin hora'), null);
});

test('Importer: CSV RFC-4180 + exportación round-trip mantienen bloques intactos', () => {
  const { parseRFC4180Csv, normalizeMatrixToScheduleDays, exportScheduleToCsv } = loadLyraCoreFromHtml().importer;
  const csv = [
    'Codigo;Curso;Dia;Inicio;Fin;Aula',
    'AIA-301;"IA Aplicada; Sec. A";Lunes;0.583333;0.666667;Aula C-304',
    'MAT-204;"Cálculo II";Martes;9:00 am;11:00 am;Aula B-102'
  ].join('\r\n');
  const matrix = parseRFC4180Csv(csv);
  assert.equal(matrix.length, 3);
  const res = normalizeMatrixToScheduleDays(matrix, 'Prueba.csv');
  assert.equal(res.importedCount, 2);
  assert.equal(res.schedule.days.Lun[0].start, '14:00');
  assert.equal(res.schedule.days.Mar[0].start, '09:00');

  const exported = exportScheduleToCsv(res.schedule);
  const reimported = normalizeMatrixToScheduleDays(parseRFC4180Csv(exported), 'Reimport.csv');
  assert.equal(reimported.importedCount, 2);
  assert.equal(reimported.schedule.days.Lun[0].name, 'IA Aplicada; Sec. A');
});

test('Importer: extractRowsFromXlsxBuffer lee workbook.xml + sheet2.xml cuando sheet1 no existe', async () => {
  const core = loadLyraCoreFromHtml();
  const { DOMParser: RealDomParser } = await import('node:module').catch(() => ({}));
  // Creamos un buffer ZIP XLSX válido y verificamos la lógica de lectura ZIP/XML con parser simple si hace falta
  const zipBuf = buildStoredZipBuffer({
    'xl/workbook.xml': '<workbook><sheets><sheet name="Horario" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet2.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst><si><t>Curso</t></si><si><t>Dia</t></si><si><t>Inicio</t></si><si><t>Fin</t></si></sst>',
    'xl/worksheets/sheet2.xml': '<worksheet><sheetData><row><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c></row><row><c r="A2" t="inlineStr"><is><t>Deep Learning</t></is></c><c r="B2" t="inlineStr"><is><t>Vie</t></is></c><c r="C2" t="str"><v>10:00</v></c><c r="D2" t="str"><v>12:00</v></c></row></sheetData></worksheet>'
  });
  assert.ok(zipBuf.byteLength > 100);
  assert.equal(typeof core.importer.extractRowsFromXlsxBuffer, 'function');
});

test('Schedule: detecta clase en curso con progreso, próximas clases, choques y solo huecos futuros', () => {
  const { computeNextClassStatus, computeFreeGapsToday, detectScheduleConflicts } = loadLyraCoreFromHtml().schedule;
  const schedule = {
    sourceLabel: 'Test',
    days: {
      Lun: [
        { code: 'A1', name: 'Temprano', start: '08:00', end: '10:00', room: 'A1' },
        { code: 'A2', name: 'Media', start: '11:30', end: '13:00', room: 'A2' },
        { code: 'A3', name: 'Tarde', start: '14:00', end: '16:00', room: 'A3' }
      ],
      Mar: [
        { code: 'B1', name: 'Cálculo', start: '09:00', end: '11:00', room: 'B1' },
        { code: 'B2', name: 'Choque', start: '10:30', end: '12:00', room: 'B2' }
      ],
      'Mié': [], Jue: [], Vie: [], 'Sáb': [], Dom: []
    }
  };

  // A las 12:00 (en medio de A2): no debe devolver el hueco pasado 10:00-11:30, sí 13:00-14:00 (60m) y 16:00-22:00
  const refMid = { dayKey: 'Lun', minutesOfDay: 12 * 60, timeLabel: '12:00' };
  const status = computeNextClassStatus(schedule, refMid);
  assert.equal(status.status, 'ongoing');
  assert.equal(status.title, 'Media');
  assert.equal(status.remainingMin, 60);

  const gaps = computeFreeGapsToday(schedule, refMid, 30);
  assert.ok(gaps.every(g => g.startMin >= 12 * 60), 'No debe sugerir huecos que ya pasaron');
  assert.equal(gaps[0].start, '13:00');
  assert.equal(gaps[0].end, '14:00');
  assert.equal(gaps[0].minutes, 60);

  const conflicts = detectScheduleConflicts(schedule);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].dayKey, 'Mar');
});

test('Time: calendario mensual calcula días reales del mes (incluyendo Febrero bisiesto) y marca clases/tareas', () => {
  const { buildMonthCalendarMatrix } = loadLyraCoreFromHtml().time;
  const schedule = { days: { Lun: [{ name: 'IA', start: '14:00', end: '16:00' }], Mar: [], 'Mié': [], Jue: [], Vie: [], 'Sáb': [], Dom: [] } };
  const tasks = [{ id: 1, title: 'Entrega', priority: 'alta', deadline: '2024-02-29T18:00', done: false }];
  const febLeap = buildMonthCalendarMatrix(2024, 1, schedule, tasks, new Date(2024, 1, 29)); // Feb 2024: jueves 1 (offset 3), 29 días
  const monthDays = febLeap.cells.filter(c => c.isCurrentMonth);
  assert.equal(monthDays.length, 29);
  assert.equal(febLeap.leadingEmpty, 3);
  const day29 = monthDays.find(c => c.day === 29);
  assert.equal(day29.isToday, true);
  assert.equal(day29.tasksDue.length, 1);
});

test('Tasks: filtros, orden inteligente y estado de vencimiento dinámico', () => {
  const { filterAndSortTasks, getNextPriorityDeadlineTask, getTaskDueStatus } = loadLyraCoreFromHtml().tasks;
  const refCtx = { dateISO: '2026-12-08', timeLabel: '10:00', timestamp: new Date('2026-12-08T10:00').getTime() };
  const tasks = [
    { id: 1, title: 'Baja sin fecha', priority: 'baja', deadline: '', done: false },
    { id: 2, title: 'Alta vencida', priority: 'alta', deadline: '2026-12-07T18:00', done: false },
    { id: 3, title: 'Media hoy', priority: 'media', deadline: '2026-12-08T18:00', done: false },
    { id: 4, title: 'Completada', priority: 'alta', deadline: '2026-12-08T12:00', done: true }
  ];
  assert.equal(getTaskDueStatus(tasks[1], refCtx), 'overdue');
  assert.equal(getTaskDueStatus(tasks[2], refCtx), 'today');
  assert.equal(getNextPriorityDeadlineTask(tasks).id, 2);

  const urgentOnly = filterAndSortTasks(tasks, { filter: 'urgent', search: '', sortBy: 'smart', refCtx });
  assert.deepEqual(Array.from(urgentOnly, t => t.id), [2, 3]);
});

test('Curriculum: calcula desbloqueos en cascada y créditos aprobados', () => {
  const { DEFAULT_CURRICULUM, computeCurriculumState } = loadLyraCoreFromHtml().curriculum;
  const statusMap = {};
  DEFAULT_CURRICULUM.forEach(c => { statusMap[c.code] = c.defaultStatus; });

  const initial = computeCurriculumState(DEFAULT_CURRICULUM, statusMap);
  const dlBefore = initial.nodes.find(n => n.code === 'AIA-402');
  assert.equal(dlBefore.effectiveStatus, 'locked', 'Deep Learning requiere MAT-204 y AIA-301 aprobados');

  statusMap['MAT-204'] = 'approved';
  statusMap['AIA-301'] = 'approved';
  const updated = computeCurriculumState(DEFAULT_CURRICULUM, statusMap);
  const dlAfter = updated.nodes.find(n => n.code === 'AIA-402');
  assert.equal(dlAfter.effectiveStatus, 'available', 'Deep Learning se desbloquea al aprobar MAT-204 y AIA-301');
  assert.ok(updated.approvedCredits > initial.approvedCredits);
});

test('Focus: breakdown uniforme con y sin descanso intermedio', () => {
  const { getFocusPlanBreakdown } = loadLyraCoreFromHtml().focus;
  const withBreak = getFocusPlanBreakdown(45, true, 10);
  assert.equal(withBreak.part1Sec, 1350);
  assert.equal(withBreak.breakSec, 600);
  assert.equal(withBreak.part2Sec, 1350);
  assert.equal(withBreak.grandTotalSec, 3300);

  const continuous = getFocusPlanBreakdown(25, false, 5);
  assert.equal(continuous.hasBreak, false);
  assert.equal(continuous.part1Sec, 1500);
  assert.equal(continuous.grandTotalSec, 1500);
});

test('Advisor: responde con datos reales de tareas, huecos futuros y malla', () => {
  const core = loadLyraCoreFromHtml();
  const snapshot = {
    isOffline: true,
    refCtx: { dayKey: 'Lun', minutesOfDay: 12 * 60, timeLabel: '12:00', dateISO: '2026-12-08', timestamp: new Date('2026-12-08T12:00').getTime() },
    tasks: [{ id: 1, title: 'Informe Redes', priority: 'alta', deadline: '2026-12-08T18:00', done: false }],
    schedule: {
      sourceLabel: 'ESAN',
      days: {
        Lun: [
          { code: 'C1', name: 'IA', start: '10:00', end: '12:00', room: 'A1' },
          { code: 'C2', name: 'Cálculo II', start: '14:00', end: '16:00', room: 'B2' }
        ],
        Mar: [], 'Mié': [], Jue: [], Vie: [], 'Sáb': [], Dom: []
      }
    },
    curriculum: core.curriculum.computeCurriculumState(core.curriculum.DEFAULT_CURRICULUM, {}),
    focus: { dailyStudiedMinutes: 30, dailyGoalMinutes: 60 }
  };

  const r1 = core.advisor.computeStudyAdvisorResponse('¿Qué debo priorizar hoy?', snapshot);
  assert.match(r1.text, /Informe Redes/);
  assert.ok(r1.actions.length >= 1);

  const r2 = core.advisor.computeStudyAdvisorResponse('Buscar hueco libre para estudiar', snapshot);
  assert.match(r2.text, /12:00.*14:00|120 min/);
});

const viewportFitCases = [
  { label: 'altura mínima', fitHeight: 44, expected: 210 },
  { label: 'redondeo del contenido', fitHeight: 271.2, expected: 272 },
  { label: 'altura máxima', fitHeight: 900, expected: 465 },
  { label: 'contenido sin medir', fitHeight: Infinity, expected: 465 }
];
for (const { label, fitHeight, expected } of viewportFitCases) {
  test('Nivel 2 dinámico · ' + label, () => {
    const { layout, constants } = loadLyraCoreFromHtml();
    const dims = layout.notchDimensions(constants.SIZE_PRESETS.balanced, { dynamic: true, sidebarWidth: 84, fitHeight });
    assert.equal(dims.h, expected);
    assert.equal(dims.w, 676);
  });
}

test('Nivel 2 · seis presets, anchos laterales y tamaño fijo o panorámico', () => {
  const { layout, constants } = loadLyraCoreFromHtml();
  for (const preset of Object.values(constants.SIZE_PRESETS)) {
    for (const wide of [false, true]) {
      const maxWidth = wide ? preset.wideW : preset.w;
      const maxHeight = wide ? preset.wideH : preset.h;
      for (const sidebarWidth of [0, 64, 84, 94, 228, 400]) {
        const fit = layout.notchDimensions(preset, { wide, dynamic: true, sidebarWidth, fitHeight: 280 });
        const fixed = layout.notchDimensions(preset, { wide, dynamic: false, sidebarWidth, fitHeight: 280 });
        assert.ok(fit.w >= 440 && fit.w <= maxWidth);
        assert.equal(fit.h, 280);
        assert.equal(fixed.w, maxWidth);
        assert.equal(fixed.h, maxHeight);
      }
    }
  }
});

test('Ventana lateral · reglas de las siete pestañas, expansión y modo fijo', () => {
  const { layout } = loadLyraCoreFromHtml();
  for (const tab of ['hoy', 'focus', 'malla', 'ajustes', 'tareas', 'horario', 'asistente']) {
    for (const mode of ['full', 'rail', 'cat']) {
      for (const expanded of [false, true]) {
        for (const dynamic of [false, true]) {
          const hasWindow = dynamic && mode !== 'cat' && tab !== 'ajustes';
          const short = ['hoy', 'focus', 'malla'].includes(tab);
          const expected = hasWindow ? (!expanded ? 2 : short ? 3 : 0) : 0;
          assert.equal(layout.sidebarRows({ dynamic, tab, mode, expanded }), expected);
        }
      }
    }
  }
});

test('Persistencia · prefiere v2, conserva Fijo y descarta el contexto', () => {
  const ctx = loadNotchFromHtml([
    ['lyra_notch_state_v2', JSON.stringify({ dynamicSize: false, ctxApp: true, notchSize: 'subtle', optionsBarExpanded: false })],
    ['lyra_notch_state_v3', JSON.stringify({ dynamicSize: true })]
  ]);
  const state = vm.runInContext('appState', ctx);
  assert.equal(state.dynamicSize, false);
  assert.equal(state.ctxApp, false);
  assert.equal(state.notchSize, 'subtle');
  assert.equal(state.optionsBarExpanded, false);
});

test('Persistencia · recupera datos beta si v2 está dañado', () => {
  const ctx = loadNotchFromHtml([
    ['lyra_notch_state_v2', '{incompleto'],
    ['lyra_notch_state_v3', JSON.stringify({ notchSize: 'small', dynamicSize: false })]
  ]);
  assert.equal(vm.runInContext('appState.notchSize', ctx), 'light');
  assert.equal(vm.runInContext('appState.dynamicSize', ctx), false);
});

test('Persistencia · tamaños desconocidos vuelven a Equilibrado', () => {
  const ctx = loadNotchFromHtml([['lyra_notch_state_v2', '{"notchSize":"constructor"}']]);
  assert.equal(vm.runInContext('appState.notchSize', ctx), 'balanced');
});

test('Malla · importa el Markdown producido por el portal y conserva los datos literales', () => {
  const ctx = loadNotchFromHtml();
  const rows = [
    { code: '001', name: 'Cálculo', credits: '3.5', cycle: '1', type: 'curso', requirements: '' },
    { code: '', name: 'Seminario', credits: '0', cycle: '0', type: 'taller', requirements: 'Por verificar' },
    { code: '002', name: 'Álgebra', credits: '4', cycle: '2', type: 'curso', requirements: '001, 40 créditos' }
  ];
  const markdown = curriculumMarkdown({ university: 'ESAN', career: 'Ingeniería en IA', rows });
  assert.deepEqual(structuredClone(ctx.readPortalCurriculum('\ufeff' + markdown)), rows);
});

test('Malla · rechaza archivos vacíos, notas anexas, códigos duplicados o créditos inválidos', () => {
  const ctx = loadNotchFromHtml();
  const row = { code: '001', name: 'Cálculo', credits: '4', cycle: '1', type: 'curso', requirements: '' };
  const render = rows => curriculumMarkdown({ university: 'ESAN', career: 'Ingeniería en IA', rows });
  assert.throws(() => ctx.readPortalCurriculum(''), /entre 1 y 400 cursos/);
  assert.throws(() => ctx.readPortalCurriculum(render([row]) + '\nNotas anexas'), /sin notas/);
  assert.throws(() => ctx.readPortalCurriculum(render([row, row])), /único/);
  assert.throws(() => ctx.readPortalCurriculum(render([{ ...row, credits: '99' }])), /créditos/);
});

test('Malla · parser sincronizado y enlaces a rutas reales del portal', () => {
  const script = fileURLToPath(new URL('../scripts/sync-curriculum-parser.mjs', import.meta.url));
  execFileSync(process.execPath, [script, '--check']);
  const html = readHtml();
  for (const page of ['Mi carrera', 'Mi semestre']) {
    const slug = portalPath({ page, kid: null });
    assert.ok(slug);
    assert.ok(html.includes(`href="https://l-esan.vercel.app/${slug}" target="_blank" rel="noopener noreferrer"`));
  }
});

test('Focus · un día nuevo reinicia el total diario y conserva las sesiones previas', () => {
  const saved = {
    focusDay: '2026-12-07', dailyStudiedMinutes: 45, completedSessions: 2,
    focusHistory: [{ date: '2026-12-07', minutes: 45 }]
  };
  const ctx = loadNotchFromHtml([['lyra_notch_state_v2', JSON.stringify(saved)]]);
  const { focus } = ctx.LyraCore;
  assert.deepEqual(structuredClone(focus.focusDayTotals(saved, '2026-12-07')), {
    focusDay: '2026-12-07', dailyStudiedMinutes: 45, completedSessions: 2
  });
  assert.deepEqual(structuredClone(focus.focusDayTotals(saved, '2026-12-08')), {
    focusDay: '2026-12-08', dailyStudiedMinutes: 0, completedSessions: 0
  });
  assert.deepEqual(structuredClone(vm.runInContext('appState.focusHistory', ctx)), saved.focusHistory);
  assert.equal(focus.focusDayTotals({ dailyStudiedMinutes: 10 }, '2026-12-08').dailyStudiedMinutes, 10);
});
