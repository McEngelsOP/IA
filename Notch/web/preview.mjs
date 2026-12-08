import { LyraAccount } from './account.mjs';
import { graphCourses, listCourses } from './curriculum.mjs';

const labels = {
  noAccount: 'Conecta tu cuenta para ver tu malla y el horario del portal.',
  syncing: 'Consultando tu cuenta de Lyra…'
};
const storageKey = 'lyra_web_preview_v1';
const preferences = { shape: 'bar', opening: 'hover', plan: 'graph', rememberTab: false, lastTab: 'hoy' };
const tabs = ['hoy', 'tareas', 'focus', 'horario', 'malla', 'asistente', 'ajustes'];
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
    if (['hover', 'click'].includes(saved.opening)) preferences.opening = saved.opening;
    if (['graph', 'list'].includes(saved.plan)) preferences.plan = saved.plan;
    preferences.rememberTab = saved.rememberTab === true;
    if (tabs.includes(saved.lastTab)) preferences.lastTab = saved.lastTab;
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
  refs.notch.classList.add('preview-peek');
  wakeRenderLoop();
  if (preferences.opening === 'hover') {
    hoverTimer = setTimeout(() => {
      if (!hovered || appState.notchLevel !== 0 || appState.isDraggingOverWindow) return;
      if (lastPage() !== appState.activeTab) switchTab(lastPage());
      setNotchLevel(2);
    }, 175);
  }
}

function leave(event) {
  if (event.pointerType === 'touch') return;
  hovered = false;
  clearTimeout(hoverTimer);
  clearTimeout(exitTimer);
  exitTimer = setTimeout(() => {
    if (hovered || refs.notch.matches(':hover') || appState.isPinned || appState.isInputFocused ||
        appState.isDraggingOverWindow || appState.commandPaletteOpen || loginPending ||
        refs.authForm.contains(document.activeElement) || !appState.autoCollapse) return;
    if (appState.notchLevel === 2) setNotchLevel(0);
    refs.notch.classList.remove('preview-peek');
  }, 245);
}

function viewPicker() {
  const modes = create('div', 'segmented-group');
  modes.setAttribute('role', 'group');
  modes.setAttribute('aria-label', 'Vista de la malla');
  for (const [mode, text] of [['graph', 'Grafo'], ['list', 'Tradicional']]) {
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
    prereqs: course.prereqs,
    state: ({ approved: 'Aprobado', in_progress: 'En curso', available: 'Disponible', locked: 'Pendiente' })[course.effectiveStatus]
  }));
}

function localCourses(plan) {
  const ids = new Map(plan.rows.filter(item => item.code).map(item => [item.code.trim().toLocaleLowerCase('es'), item.code]));
  return plan.rows.map((item, index) => ({
    ...item, id: item.code || 'local-' + index, cycle: Number(item.cycle), credits: Number(item.credits),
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
  for (const button of refs.localInputs) button.hidden = authenticated;
  refs.restoreModel.classList.toggle('hidden', authenticated || !local);
  refs.plan.hidden = !authenticated && !local && preferences.plan === 'graph';
  if (refs.plan.hidden) {
    refs.plan.replaceChildren();
    return false;
  }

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
  refs.reload.hidden = !connected;
  refs.disconnect.hidden = !connected;
  refs.accountButton.textContent = connected ? 'Mi cuenta' : 'Conectar cuenta';
}

function refreshViews(initial) {
  document.documentElement.dataset.accountSchedule = String(Boolean(snapshot));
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
    const data = await account.load(controller.signal);
    if (controller.signal.aborted) return;
    const initial = !snapshot;
    snapshot = data;
    displayAccount();
    refreshViews(initial);
  } catch (error) {
    if (controller.signal.aborted) return;
    if (error.status === 401 && account.connected) {
      account.logout();
      snapshot = undefined;
      refreshViews(true);
      displayAccount('Tu sesión caducó. Vuelve a conectar tu cuenta.');
    } else displayAccount(error.message);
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
  refs.reload = button('Actualizar malla y horario', () => void syncAccount());
  refs.disconnect = button('Desconectar', () => {
    request?.abort();
    request = undefined;
    loginPending = false;
    refs.submit.disabled = false;
    account.logout();
    snapshot = undefined;
    displayAccount();
    refreshViews(true);
  });
  refs.reload.hidden = refs.disconnect.hidden = true;
  const links = create('div', 'form-row');
  const portal = create('a', 'portal-link', 'Abrir el portal de Lyra');
  portal.href = 'https://l-esan.vercel.app/inicio';
  portal.target = '_blank';
  portal.rel = 'noopener noreferrer';
  links.append(refs.reload, refs.disconnect, portal);
  card.append(refs.accountStatus, refs.authForm, links);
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
    store();
  });
  row.append(select);
  return row;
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
  document.getElementById('viewLevel0').append(bars);
  refs.notch.addEventListener('pointerenter', enter);
  refs.notch.addEventListener('pointerleave', leave);
  refs.notch.addEventListener('focusout', () => {
    if (!hovered && appState.notchLevel === 2) leave({ pointerType: 'mouse' });
  });
  refs.layer.inert = true;
  refs.modes = viewPicker();
  refs.localInputs[0].parentElement.prepend(refs.modes);
  refs.imported.after(refs.plan);
  refs.accountButton = button('Conectar cuenta', () => {
    if (appState.notchLevel !== 2) setNotchLevel(2);
    switchTab('ajustes');
  }, 'btn-pill-control');
  document.querySelector('.level2-top-controls').prepend(refs.accountButton);
  const edit = create('a', 'portal-link preview-portal-edit', 'Editar en Lyra');
  edit.href = 'https://l-esan.vercel.app/mi-semestre';
  edit.target = '_blank';
  edit.rel = 'noopener noreferrer';
  const reloadSchedule = button('Actualizar', () => void syncAccount(), 'btn-ghost-chip preview-portal-edit');
  document.getElementById('btnToggleAddClassForm').before(edit, reloadSchedule);

  const appearance = create('section', 'settings-box');
  appearance.append(create('h2', 'panel-title', 'Apariencia y apertura'),
    option('shape', 'Vista cerrada', [['bar', 'Barra fina'], ['pill', 'Píldora']]),
    option('opening', 'Abrir el panel', [['hover', 'Al pasar el cursor'], ['click', 'Clic o teclado']]),
    option('rememberTab', 'Al abrir', [['false', 'Sección actual'], ['true', 'Recordar última sección']]));
  document.querySelector('#tab-ajustes .panel-header-row').after(accountControls(), appearance);
  if (preferences.rememberTab) switchTab(preferences.lastTab);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && account?.connected && !loginPending && Date.now() - lastRead >= 15000)
      void syncAccount();
  });

  fetch('/account-config', { cache: 'no-store' }).then(response => response.json()).then(config => {
    account = new LyraAccount(config);
    accountConfigured = account.available;
    displayAccount(accountConfigured ? undefined : 'La conexión de cuentas no está configurada en esta vista previa.');
  }).catch(() => displayAccount('No se pudo activar la conexión a Lyra.'));

}

window.LyraPreview = {
  init, renderCurriculum, referenceTime, schedule: () => snapshot?.schedule,
  section(tab) {
    if (!refs || !preferences.rememberTab || !tabs.includes(tab)) return;
    preferences.lastTab = tab;
    store();
  },
  level(level) {
    if (!refs) return;
    refs.layer.inert = level !== 2;
    if (level === 2) refs.notch.classList.remove('preview-peek');
  },
  canRest: () => !hovered && appState.notchLevel === 0 && !appState.isDraggingOverWindow
};
