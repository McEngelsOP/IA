import './assistant.js';
import { LyraAccount } from '/account.mjs';
import { graphCourses, listCourses, listAvailable } from './curriculum.mjs';
import { mountNotchToolbar, tools, toolIcon, widgetPreferences } from './tools.mjs';
import { addDays, occurs } from '/calendar-model.mjs';
import { mountNotes } from './notes.mjs';
import { mountMascot, signalConnection } from './mascot.mjs';

const labels = {
  noAccount: 'Conecta tu cuenta para ver tu malla y el horario del portal.',
  syncing: 'Consultando tu cuenta de Lyra…'
};
const storageKey = 'lyra_notch_standalone_preview_v1';
const preferences = { shape: 'pill', attitude: 'adaptive', hoverMode: 'cat', hoverIn: '90', hoverOut: '300', plan: 'graph', rememberTab: false, lastTab: 'hoy', clock: 'activity', clockFormat: '24', widgets: widgetPreferences() };
const tabs = ['hoy', 'tareas', 'focus', 'horario', 'malla', 'notas', 'asistente', 'herramientas', 'ajustes'];
let refs;
let account;
let snapshot;
let request;
let hoverTimer;
let exitTimer;
let hovered = false;
let accountConfigured = false;
let loginPending = false;
let lastRead = 0;
const limaTime = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

function create(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text) item.textContent = text;
  return item;
}

function button(text, action, className = 'btn-secondary') {
  const control = create('button', className, text);
  control.type = 'button';
  control.addEventListener('click', action);
  return control;
}

function store() {
  try { localStorage.setItem(storageKey, JSON.stringify(preferences)); } catch { /* preview available without storage */ }
}

function loadPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    if (['pill', 'bar'].includes(saved.shape)) preferences.shape = saved.shape;
    if (['adaptive', 'calm', 'playful'].includes(saved.attitude)) preferences.attitude = saved.attitude;
    const legacy = saved.opening === 'click' ? 'click' : saved.opening === 'hover' ? 'cat' : null;
    const mode = saved.hoverMode || legacy;
    if (['summary', 'cat', 'panel', 'click'].includes(mode)) preferences.hoverMode = mode;
    if (['0', '90', '250', '500'].includes(saved.hoverIn)) preferences.hoverIn = saved.hoverIn;
    if (['150', '300', '700', '1500'].includes(saved.hoverOut)) preferences.hoverOut = saved.hoverOut;
    if (['graph', 'list', 'available'].includes(saved.plan)) preferences.plan = saved.plan;
    preferences.rememberTab = saved.rememberTab === true;
    if (tabs.includes(saved.lastTab)) preferences.lastTab = saved.lastTab;
    if (['activity', 'time', 'date-time'].includes(saved.clock)) preferences.clock = saved.clock;
    if (['12', '24'].includes(saved.clockFormat)) preferences.clockFormat = saved.clockFormat;
    preferences.widgets = widgetPreferences(saved.widgets);
    if (saved.iconOrder && typeof saved.iconOrder === 'object') preferences.iconOrder = saved.iconOrder;
  } catch { /* use defaults */ }
}

function lastPage() {
  return preferences.rememberTab ? preferences.lastTab : appState.activeTab;
}

function enter(event) {
  if (event.pointerType === 'touch') return;
  hovered = true;
  clearTimeout(exitTimer);
  clearTimeout(hoverTimer);
  if (appState.notchLevel === 2) return;
  wakeRenderLoop();
  const mode = preferences.hoverMode;
  if (mode === 'click') { refs.notch.classList.add('preview-peek'); return; }
  hoverTimer = setTimeout(() => {
    if (!hovered || appState.notchLevel !== 0 || appState.isDraggingOverWindow) return;
    if (mode === 'summary') { refs.notch.classList.add('preview-peek'); return; }
    if (lastPage() !== appState.activeTab) switchTab(lastPage());
    setNotchLevel(mode === 'panel' ? 2 : 1);
  }, Number(preferences.hoverIn));
}

function leave(event) {
  if (event.pointerType === 'touch') return;
  hovered = false;
  clearTimeout(hoverTimer);
  clearTimeout(exitTimer);
  exitTimer = setTimeout(() => {
    if (hovered || refs.notch.matches(':hover') || appState.isDraggingOverWindow) return;
    if (appState.notchLevel < 2) {
      if (appState.notchLevel === 1) setNotchLevel(0);
      refs.notch.classList.remove('preview-peek');
      return;
    }
    if (appState.isPinned || appState.isInputFocused || isTaskBusy() || appState.commandPaletteOpen || loginPending ||
        refs.authForm.contains(document.activeElement) ||
        document.activeElement?.matches('#tab-herramientas textarea, #tab-herramientas input[type="search"], #tab-notas input, #tab-notas textarea') ||
        !appState.autoCollapse) return;
    setNotchLevel(0);
    refs.notch.classList.remove('preview-peek');
  }, Number(preferences.hoverOut));
}

function viewPicker() {
  const modes = create('div', 'segmented-group');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Vista de la malla');
  for (const [mode, text] of [['graph', 'Grafo'], ['list', 'Tradicional'], ['available', 'Puedo llevar']]) {
    const control = button(text, () => {
      preferences.plan = mode;
      store();
      window.renderCurriculum();
      applyL2Dims();
    }, 'seg-btn');
    control.dataset.planMode = mode;
    modes.append(control);
  }
  return modes;
}

function demoCourses() {
  const defaults = LyraCore.constants.DEFAULT_CURRICULUM;
  const names = new Map(defaults.map(item => [item.code, item.name]));
  const { nodes } = LyraCore.curriculum.computeCurriculumState(defaults, appState.curriculumStatuses);
  return nodes.map(course => ({
    id: course.code, code: course.code, name: course.name, credits: course.credits, cycle: course.cycle,
    requirements: course.prereqs.map(code => names.get(code)).filter(Boolean).join(', '),
    prerequisitesKnown: true,
    prereqs: course.prereqs,
    state: ({ approved: 'Aprobado', in_progress: 'En curso', available: 'Disponible', locked: 'Pendiente' })[course.effectiveStatus]
  }));
}

function localCourses(plan) {
  const ids = new Map(plan.rows.filter(item => item.code).map(item => [item.code.trim().toLocaleLowerCase('es'), item.code]));
  return plan.rows.map((item, index) => ({
    ...item, id: item.code || 'local-' + index, cycle: Number(item.cycle), credits: Number(item.credits),
    prerequisitesKnown: !item.requirements || /^(ninguno|sin requisitos|no aplica)$/i.test(item.requirements) || item.requirements.split(/[,;]+/).every(value => ids.has(value.trim().toLocaleLowerCase('es'))),
    prereqs: (item.requirements || '').split(/[,;]+/).map(text => ids.get(text.trim().toLocaleLowerCase('es'))).filter(Boolean)
  }));
}

function renderCurriculum() {
  if (!refs) return false;
  for (const control of refs.modes.querySelectorAll('button')) {
    const active = control.dataset.planMode === preferences.plan;
    control.classList.toggle('active', active);
    control.setAttribute('aria-pressed', String(active));
  }
  const authenticated = Boolean(snapshot);
  const local = appState.importedCurriculum;
  for (const button of refs.localInputs) button.hidden = true;
  refs.restoreModel.classList.add('hidden');
  refs.connectCurriculum.hidden = authenticated || account?.connected === true;
  refs.demo.classList.add('hidden');
  refs.imported.classList.add('hidden');
  if (authenticated && !snapshot.catalog) {
    refs.progress.textContent = 'Cuenta Lyra';
    refs.plan.replaceChildren(create('p', 'malla-source-note', 'Tu cuenta todavía no tiene una malla disponible. Revisa Mi carrera en Lyra.'));
    return true;
  }
  const courses = authenticated ? snapshot.courses : local ? localCourses(local) : demoCourses();
  const name = authenticated ? snapshot.catalog.nombre : local ? local.name : 'Ingeniería en Inteligencia Artificial';
  refs.mallaSubtitle.textContent = authenticated ? name : local ? 'Malla local · ' + name : 'Plan de ejemplo · ' + name;
  refs.progress.textContent = `${courses.length} cursos · ${courses.reduce((n, item) => n + item.credits, 0).toLocaleString('es-PE')} cr`;
  if (!courses.length) refs.plan.replaceChildren(create('p', 'malla-source-note', 'Este plan no tiene cursos disponibles.'));
  else if (preferences.plan === 'available') listAvailable(refs.plan, courses);
  else if (preferences.plan === 'list') listCourses(refs.plan, courses);
  else graphCourses(refs.plan, courses);
  return true;
}

function referenceTime() {
  if (!snapshot) return null;
  const dateParts = Object.fromEntries(limaTime.formatToParts(new Date()).map(piece => [piece.type, piece.value]));
  const { year, month, day, hour, minute } = dateParts;
  const localWallTime = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
  return LyraCore.time.getReferenceContext(localWallTime, 'realtime', 'realtime');
}

function displayAccount(message) {
  const connected = Boolean(account?.connected);
  refs.accountStatus.textContent = message || (connected ?
    (account.email ? 'Conectado · ' + account.email : 'Cuenta conectada') : labels.noAccount);
  refs.authForm.hidden = !accountConfigured || connected;
  refs.reload.hidden = !(connected || account?.remembered);
  refs.disconnect.hidden = !(connected || account?.remembered);
}

function refreshViews(initial) {
  document.documentElement.dataset.accountSchedule = String(Boolean(snapshot));
  renderPortalData();
  if (snapshot) document.getElementById('manualAddClassBox').classList.add('hidden');
  if (initial) {
    const ref = getCurrentReferenceTime();
    appState.selectedScheduleDay = ref.dayKey;
    appState.selectedCalendarDateISO = ref.dateISO;
    appState.calendarYear = ref.year;
    appState.calendarMonth = ref.monthIndex;
  }
  window.renderCurriculum();
  renderScheduleContent();
  syncHoySection();
  syncNotchSizeClasses();
}

function renderPortalData() {
  const render = (panel, heading, entries) => {
    panel.replaceChildren();
    panel.hidden = !entries.length;
    if (!entries.length) return;
    const list = create('ul');
    for (const item of entries) list.append(create('li', '', item));
    panel.append(create('h2', '', heading), list);
  };
  const today = getCurrentReferenceTime().dateISO;
  const tasks = (snapshot?.tasks || []).filter(task => !task.completed)
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const upcoming = Array.from({ length: 30 }, (_, index) => addDays(today, index));
  const events = (snapshot?.events || []).filter(event => event.event_type !== 'clase')
    .map(event => ({ date: upcoming.find(date => occurs(event, date)), title: event.title }))
    .filter(event => event.date).sort((a, b) => a.date.localeCompare(b.date));
  render(refs.portalTasks, 'Tareas pendientes en Mi semestre', tasks.slice(0, 12).map(task => `${task.due_date} · ${task.title}`));
  render(refs.portalEvents, 'Próximos eventos de Mi semestre', events.slice(0, 12).map(event => `${event.date || event.start_date} · ${event.title}`));
  const profile = snapshot?.profile;
  refs.portalSummary.textContent = profile
    ? [profile.university_name, snapshot.catalog?.nombre || profile.carrera, (snapshot.tasks === null ? 'Tareas no disponibles' : `${tasks.length} tareas pendientes`), `${snapshot.events.length} eventos del calendario`].filter(Boolean).join(' · ')
    : '';
}

function forgetAccount({ revoke = false, preserve = false, message } = {}) {
  request?.abort();
  request = undefined;
  loginPending = false;
  refs.submit.disabled = refs.reload.disabled = false;
  account?.logout(revoke, preserve);
  window.LyraAssistant?.resetCloud();
  snapshot = undefined;
  displayAccount(message);
  refreshViews(true);
}

async function syncAccount({ identifier, password } = {}) {
  request?.abort();
  const controller = new AbortController();
  request = controller;
  loginPending = true;
  lastRead = Date.now();
  refs.submit.disabled = true;
  refs.reload.disabled = true;
  displayAccount(labels.syncing);
  try {
    if (identifier) await account.login(identifier, password, controller.signal);
    else if (!account.connected && !await account.restore()) { displayAccount(); return; }
    if (controller.signal.aborted) return;
    const data = await account.load(controller.signal);
    if (controller.signal.aborted) return;
    const initial = !snapshot;
    snapshot = data;
    signalConnection(true, 'Cuenta de Lyra sincronizada');
    displayAccount();
    refreshViews(initial);
  } catch (error) {
    if (controller.signal.aborted) return;
    signalConnection(false, 'No se pudo sincronizar la cuenta de Lyra');
    if (error.status === 401 && !identifier) forgetAccount({ message: 'La sesión caducó o fue revocada. Vuelve a iniciar sesión.' });
    else displayAccount(error.message);
  } finally {
    if (request === controller) {
      loginPending = false;
      refs.submit.disabled = false;
      refs.reload.disabled = false;
    }
  }
}

function accountControls() {
  const card = create('section', 'preview-account');
  card.append(create('h2', '', 'Cuenta de Lyra'));
  refs.accountStatus = create('p', 'preview-account-status', 'Comprobando la conexión a Lyra…');
  refs.accountStatus.setAttribute('role', 'status');
  refs.authForm = create('form');
  refs.authForm.hidden = true;
  const identifier = create('input', 'lyra-input');
  identifier.autocomplete = 'username';
  identifier.placeholder = 'Correo o código universitario';
  identifier.setAttribute('aria-label', identifier.placeholder);
  identifier.required = true;
  const password = create('input', 'lyra-input');
  password.type = 'password';
  password.required = true;
  password.autocomplete = 'current-password';
  password.placeholder = 'Contraseña';
  password.setAttribute('aria-label', password.placeholder);
  const actions = create('div', 'preview-account-actions');
  refs.submit = create('button', 'btn-primary', 'Iniciar sesión');
  refs.submit.type = 'submit';
  actions.append(refs.submit);
  refs.authForm.append(identifier, password, actions);
  refs.authForm.addEventListener('submit', event => {
    event.preventDefault();
    if (loginPending) return;
    const secret = password.value;
    password.value = '';
    void syncAccount({ identifier: identifier.value, password: secret });
  });
  refs.reload = button('Actualizar datos', () => void syncAccount());
  refs.disconnect = button('Cerrar sesión', () => forgetAccount({ revoke: true }));
  refs.portalSummary = create('p', 'preview-account-status');
  refs.reload.hidden = refs.disconnect.hidden = true;
  const links = create('div', 'form-row');
  const portal = create('a', 'portal-link', 'Abrir el portal de Lyra');
  portal.href = 'https://l-esan.vercel.app/inicio';
  portal.target = '_blank';
  portal.rel = 'noopener noreferrer';
  links.append(refs.reload, refs.disconnect, portal);
  card.append(refs.accountStatus, refs.portalSummary, refs.authForm, links);
  return card;
}

function option(key, title, options) {
  const row = create('label', 'preview-picker', title);
  const select = create('select', 'lyra-select');
  for (const [value, text] of options) {
    const item = create('option', '', text);
    item.value = value;
    select.append(item);
  }
  select.value = String(preferences[key]);
  select.addEventListener('change', () => {
    preferences[key] = key === 'rememberTab' ? select.value === 'true' : select.value;
    if (key === 'rememberTab' && preferences.rememberTab) preferences.lastTab = appState.activeTab;
    document.documentElement.dataset.previewShape = preferences.shape;
    if (key.startsWith('clock')) updateClock(new Date());
    if (key === 'attitude' && animMachine.lockUntil === 0) requestCatState(resolveDefaultRestingState());
    store();
  });
  row.append(select);
  return row;
}

function arrangeSettings(root) {
  const take = (selector, wrapper) => root.querySelector(selector)?.closest(wrapper);
  const oldSize = take('#sizePresetsContainer', '.settings-box');
  const mascotSize = take('#sidebarModeGroup', '.settings-box');
  const legacySidebarGroup = mascotSize.querySelector('#sidebarModeGroup');
  const legacySidebarBadge = mascotSize.querySelector('#sidebarModeBadge');
  for (const element of [legacySidebarGroup, legacySidebarBadge.parentElement]) element.hidden = true;
  const oldContext = take('#ctxModeGroup', '.settings-row');
  const backup = take('#btnExportJsonBackup', '.settings-row');
  const lab = root.querySelector('.qa-lab-box');
  const originalGrid = root.querySelector('.settings-toggles-grid');
  const title = create('h2', 'panel-title', 'Comportamiento');
  const general = create('div', 'preview-settings-pane');
  const appearance = create('div', 'preview-settings-pane');
  const widgetPane = create('div', 'preview-settings-pane');
  const privacy = create('div', 'preview-settings-pane');
  const connection = create('div', 'preview-settings-pane');
  general.append(title, option('hoverMode', 'Al pasar el cursor', [['summary', 'Resumido (píldora) · clic abre'], ['cat', 'Barra con mascota · clic abre'], ['panel', 'Abrir el panel grande'], ['click', 'Nada · solo clic o teclado']]),
    option('hoverIn', 'Retraso al aparecer', [['0', 'Inmediato'], ['90', 'Corto (90 ms)'], ['250', 'Medio (250 ms)'], ['500', 'Largo (500 ms)']]),
    option('hoverOut', 'Tiempo antes de esconderse', [['150', 'Muy corto (150 ms)'], ['300', 'Normal (300 ms)'], ['700', 'Largo (0,7 s)'], ['1500', 'Muy largo (1,5 s)']]),
    option('rememberTab', 'Al abrir', [['false', 'Sección actual'], ['true', 'Recordar última sección']]),
    take('#autoCollapseToggleBtn', '.settings-toggle-card'), take('#focusSoundSettingBtn', '.settings-toggle-card'),
    button('Abrir asistente', () => switchTab('asistente')));
  appearance.append(create('h2', 'panel-title', 'Apariencia'),
    option('shape', 'Vista cerrada', [['bar', 'Barra fina'], ['pill', 'Píldora']]),
    option('clock', 'Contenido de la píldora', [['activity', 'Actividad de Lyra'], ['time', 'Hora'], ['date-time', 'Fecha y hora']]),
    option('clockFormat', 'Formato del reloj', [['24', '24 horas'], ['12', '12 horas']]),
    oldSize, mascotSize,
    option('attitude', 'Actitud de la mascota', [['adaptive', 'Se adapta a la actividad'], ['calm', 'Tranquila'], ['playful', 'Juguetona']]), take('#catCommentsToggleBtn', '.settings-toggle-card'),
    take('#sizeModeGroup', '.settings-toggle-card'), take('#reducedMotionToggleBtn', '.settings-toggle-card'), oldContext);
  widgetPane.append(create('h2', 'panel-title', 'Módulos'));
  for (const [id, label, path] of tools) {
    const row = create('label', 'preview-module-option');
    const icon = toolIcon(path);
    const check = create('input');
    check.type = 'checkbox';
    check.checked = preferences.widgets[id];
    check.dataset.widgetToggle = id;
    check.addEventListener('change', () => {
      preferences.widgets[id] = check.checked;
      store();
      refs.tools.configure(preferences.widgets);
    });
    row.append(icon, create('span', '', label), check);
    widgetPane.append(row);
  }
  privacy.append(create('h2', 'panel-title', 'Privacidad y datos'),
    take('#inactivityTimeoutSelect', '.settings-toggle-card'),
    button('Bloquear sesión', () => document.getElementById('btnQuickLock').click()), backup, lab);
  connection.append(accountControls());
  originalGrid?.remove();
  const wrapper = create('div', 'preview-settings-layout');
  const nav = create('nav', 'preview-settings-nav');
  nav.setAttribute('aria-label', 'Categorías de ajustes');
  const area = create('div', 'preview-settings-area');
  const categories = [
    ['general', 'General', general], ['appearance', 'Apariencia', appearance],
    ['toolbar', 'Barra superior', refs.tools.orderSettings()], ['widgets', 'Módulos', widgetPane], ['privacy', 'Privacidad', privacy], ['account', 'Cuenta', connection]
  ];
  refs.settings = (id, resize = true) => {
    for (const [key, , pane] of categories) {
      pane.hidden = key !== id;
      nav.querySelector(`[data-settings="${key}"]`).setAttribute('aria-pressed', String(key === id));
    }
    if (resize) applyL2Dims();
  };
  for (const [key, label, pane] of categories) {
    const control = button(label, () => refs.settings(key), 'seg-btn');
    control.dataset.settings = key;
    nav.append(control);
    area.append(pane);
  }
  wrapper.append(nav, area);
  root.querySelector('.panel-header-row').after(wrapper);
  refs.settings('general', false);
}

function init() {
  loadPreferences();
  document.documentElement.classList.add('lyra-preview');
  document.documentElement.dataset.previewShape = preferences.shape;
  refs = {
    notch: document.getElementById('lyraNotch'), layer: document.getElementById('viewLevel2'),
    demo: document.getElementById('demoCurriculum'), imported: document.getElementById('importedLyraCurriculum'),
    restoreModel: document.getElementById('btnRestoreDemoCurriculum'),
    localInputs: [document.getElementById('btnImportLyraCurriculum')],
    mallaSubtitle: document.getElementById('mallaNodeInsight'), progress: document.getElementById('mallaProgressLabel'),
    plan: create('div', 'preview-plan')
  };
  const bars = create('span', 'preview-bars');
  bars.setAttribute('aria-hidden', 'true');
  bars.append(create('i'), create('i'), create('i'));
  refs.pillActivity = document.getElementById('labelLevel0');
  refs.clock = create('time', 'pill-label-text');
  refs.clock.hidden = true;
  document.getElementById('viewLevel0').append(refs.clock, bars);
  refs.notch.addEventListener('pointerenter', enter);
  refs.notch.addEventListener('pointerleave', leave);
  refs.notch.addEventListener('focusout', () => {
    if (!hovered && appState.notchLevel === 2) leave({ pointerType: 'mouse' });
  });
  refs.layer.inert = true;
  refs.modes = viewPicker();
  refs.connectCurriculum = button('Conectar mi malla de Lyra', () => {
    switchTab('ajustes');
    refs.settings('account');
  });
  refs.localInputs[0].parentElement.prepend(refs.modes, refs.connectCurriculum);
  refs.imported.after(refs.plan);
  const edit = create('a', 'portal-link preview-portal-edit', 'Editar en Lyra');
  edit.href = 'https://l-esan.vercel.app/mi-semestre';
  edit.target = '_blank';
  edit.rel = 'noopener noreferrer';
  const reloadSchedule = button('Actualizar', () => void syncAccount(), 'btn-ghost-chip preview-portal-edit');
  document.getElementById('btnToggleAddClassForm').before(edit, reloadSchedule);

  refs.tools = mountNotchToolbar({
    widgets: preferences.widgets,
    order: preferences.iconOrder,
    onOrderChange: order => { preferences.iconOrder = order; store(); }
  });
  mountMascot();
  window.LyraQuickSettings = refs.tools;
  arrangeSettings(document.getElementById('tab-ajustes'));
  mountNotes(writing => {
    if (writing) reactCat('writing', 1550);
    else if (catExpression === 'writing') reactCat(null);
  });
  refs.portalTasks = create('section', 'v8-portal-data');
  refs.portalEvents = create('section', 'v8-portal-data');
  refs.portalTasks.hidden = refs.portalEvents.hidden = true;
  document.getElementById('tab-tareas').append(refs.portalTasks);
  document.getElementById('tab-horario').append(refs.portalEvents);
  window.LyraAssistant = window.initLyraAssistant({
    call: async (kind, payload, signal) => {
      if (!account?.connected) throw new Error('Conecta tu cuenta desde Ajustes → Cuenta.');
      try {
        const data = await account.assistant(kind, payload, signal);
        signalConnection(true, 'Servicio de Lyra disponible');
        return data;
      } catch (error) {
        if (!signal?.aborted) signalConnection(false, 'No se pudo consultar el servicio de Lyra');
        throw error;
      }
    }
  });
  if (preferences.rememberTab) switchTab(preferences.lastTab);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && (account?.connected || account?.remembered) && !loginPending && Date.now() - lastRead >= 15000)
      void syncAccount();
  });

  fetch('/account-config', { cache: 'no-store' }).then(response => response.json()).then(config => {
    let storage;
    try { storage = localStorage; } catch { /* This tab can still use an in-memory session. */ }
    account = new LyraAccount(config, undefined, storage);
    accountConfigured = account.available;
    displayAccount(accountConfigured ? undefined : 'La conexión de cuentas no está configurada en esta vista previa.');
    if (accountConfigured && account.remembered) void syncAccount();
    window.addEventListener('storage', event => {
      if (event.key !== LyraAccount.sessionKey || (event.newValue && account.matchesRemembered)) return;
      forgetAccount({ preserve: Boolean(event.newValue), message: 'La sesión cambió en otra pestaña.' });
    });
  }).catch(() => displayAccount('No se pudo activar la conexión a Lyra.'));

}

function updateClock(now) {
  if (!refs) return;
  refs.clock.hidden = preferences.clock === 'activity';
  refs.pillActivity.hidden = !refs.clock.hidden;
  if (refs.clock.hidden) return;
  const time = new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit', minute: '2-digit', hour12: preferences.clockFormat === '12'
  }).format(now);
  const date = preferences.clock === 'date-time' ?
    new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' }).format(now) + ' · ' : '';
  refs.clock.textContent = date + time;
  refs.clock.dateTime = now.toISOString();
}

window.LyraPreview = {
  updateClock, init, renderCurriculum, referenceTime, mascotAttitude: () => preferences.attitude, schedule: () => snapshot?.schedule,
  section(tab) {
    refs?.tools.section(tab);
    if (!refs || !preferences.rememberTab || !tabs.includes(tab)) return;
    preferences.lastTab = tab;
    store();
  },
  level(level) {
    if (!refs) return;
    refs.layer.inert = level !== 2;
    refs.tools.level(level === 2);
    if (level === 2) refs.notch.classList.remove('preview-peek');
  },
  canRest: () => refs?.tools.isEco() || !hovered && appState.notchLevel === 0 && !appState.isDraggingOverWindow
};
