(() => {
  'use strict';
  const storage = 'lyra_desktop_preferences_v1';
  const defaults = Object.freeze({
    shape: 'pill', dock: 'top', monitor: '', inset: 0, offset: 0, width: 156,
    opening: 'click', rememberTab: false, lastTab: 'hoy', autoFocusAlert: true,
    alwaysOnTop: true, segments: true, hotkey: true, accent: '#90e8c4', performance: 'balanced',
    media: true, volume: true, brightness: true, stats: true, tools: false, clipboard: true, weather: true, capture: true, plan: 'graph', voice: 'off'
  });
  const validators = {
    shape: ['pill', 'strip'], dock: ['top', 'bottom'], opening: ['click', 'hover'],
    plan: ['graph', 'list'], performance: ['eco', 'balanced'], voice: ['off', 'push', 'wake'],
    lastTab: ['hoy', 'tareas', 'focus', 'horario', 'malla', 'asistente', 'controles', 'herramientas', 'ajustes']
  };
  const numbers = { inset: [0, 24], offset: [-600, 600], width: [132, 230] };

  function preferences(saved = {}) {
    const result = { ...defaults };
    for (const [key, value] of Object.entries(defaults)) {
      const proposed = saved?.[key];
      if (validators[key]?.includes(proposed)) result[key] = proposed;
      else if (typeof value === 'boolean' && typeof proposed === 'boolean') result[key] = proposed;
      else if (numbers[key] && Number.isInteger(proposed)) {
        const [low, high] = numbers[key];
        result[key] = Math.max(low, Math.min(high, proposed));
      }
    }
    if (typeof saved?.monitor === 'string' && saved.monitor.length < 80) result.monitor = saved.monitor;
    if (typeof saved?.accent === 'string' && /^#[\da-f]{6}$/i.test(saved.accent)) result.accent = saved.accent;
    return result;
  }

  function geometry(prefs, open, hover, dims) {
    const compact = prefs.shape === 'strip' && !open && !hover;
    return {
      width: open ? dims.w : 0,
      height: open ? dims.h : 0,
      pillWidth: compact ? Math.min(prefs.width, 112) : prefs.width,
      pillHeight: compact ? 8 : 30,
      compact, inset: prefs.inset, offset: prefs.offset, monitor: prefs.monitor,
      bottom: prefs.dock === 'bottom', alwaysOnTop: prefs.alwaysOnTop
    };
  }

  const commands = Object.freeze({
    'abre el asistente': ['tab', 'asistente'], 'abre hoy': ['tab', 'hoy'], 'abre mi horario': ['tab', 'horario'], 'abre tareas': ['tab', 'tareas'],
    'abre la malla': ['tab', 'malla'], 'abre ajustes': ['tab', 'ajustes'], 'abre controles': ['tab', 'controles'],
    'inicia focus': ['focus', 'start'], 'reanuda focus': ['focus', 'start'], 'pausa focus': ['focus', 'pause'],
    'pausa la musica': ['media', 'pause'], 'reanuda la musica': ['media', 'play'], 'siguiente cancion': ['media', 'next'],
    'sube el volumen': ['volume', 10], 'baja el volumen': ['volume', -10], 'silencia el volumen': ['volume', 0],
    'sube el brillo': ['brightness', 10], 'baja el brillo': ['brightness', -10]
  });

  function command(text) {
    const normalized = String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[.,!?¡¿]/g, '').trim().replace(/^(?:hola\s+)?(?:lyra|lira)\s+/, '').replace(/\s+/g, ' ');
    return Object.hasOwn(commands, normalized) ? commands[normalized] : null;
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { preferences, geometry, command, defaults };
    return;
  }
  if (!window.lyraNativeHost || !window.chrome?.webview) return;
  const bridge = window.chrome.webview;
  let prefs = defaults;
  try { prefs = preferences(JSON.parse(localStorage.getItem(storage) || '{}')); }
  catch { prefs = preferences(); }

  const refs = {};
  const pending = new Map();
  let serial = 0;
  let dims = { w: 820, h: 465 };
  let lastLayout = '';
  let openPanel = false;
  let hoverPill = false;
  let hoverTimer;
  let collapseTimer;
  let pollTimer;
  let polling = false;
  let controlsGeneration = 0;
  let ready = false;
  let phaseHoldUntil = 0;
  let voiceActive = false;
  let configuredAccount = false;
  let connectedAccount = false;
  let rememberedAccount = false;
  let connectedPlan = null;
  let planState = '';
  let planRequest = 0;
  let actionMessageUntil = 0;
  let toolbar;
  let clipboardReceiver;
  let curriculumViews;
  let moduleWidgets;
  let mediaTimer;

  function invoke(name, args = {}, timeoutMs = 24000) {
    return new Promise((resolve, reject) => {
      const id = ++serial;
      const timeout = setTimeout(() => {
        pending.delete(id);
        reject(new Error('Windows no respondió a tiempo.'));
      }, timeoutMs);
      pending.set(id, { resolve, reject, timeout });
      bridge.postMessage({ id, command: name, args });
    });
  }

  bridge.addEventListener('message', event => {
    const data = event.data;
    if (data.evt === 'hotkey') toggle();
    if (data.evt === 'clipboard-update') clipboardReceiver?.(data.value);
    if (data.evt === 'voice-command') void guarded(() => runCommand(data.value, true));
    if (data.evt === 'voice-stopped') {
      voiceActive = false;
      if (!data.value && prefs.voice === 'wake') void guarded(() => configureVoice('wake'));
      if (data.value) status(data.value);
      focusUpdate();
    }
    const request = pending.get(data.id);
    if (!request) return;
    clearTimeout(request.timeout);
    pending.delete(data.id);
    if (data.error) request.reject(new Error(data.error));
    else request.resolve(data.result);
  });

  const node = (tag, cls, text) => createEl(tag, cls, text);
  function button(text, handler, cls = 'btn-secondary') {
    const el = node('button', cls, text);
    el.type = 'button';
    el.addEventListener('click', handler);
    return el;
  }

  function status(text, temporary = true) {
    if (refs.voiceStatus) refs.voiceStatus.textContent = text;
    if (refs.controlStatus) refs.controlStatus.textContent = text;
    if (!temporary || !refs.label || !text) return;
    actionMessageUntil = Date.now() + 1800;
    refs.label.textContent = text;
    setTimeout(focusUpdate, 1850);
  }

  async function guarded(action, output = null) {
    try { return await action(); }
    catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (output) output.textContent = message;
      else status(message);
      return null;
    }
  }

  function layout(level, next) {
    if (!ready) return;
    dims = next;
    const previous = openPanel;
    openPanel = appState.notchLevel === 2;
    const bounds = geometry(prefs, openPanel, hoverPill, dims);
    const root = document.documentElement;
    root.dataset.dock = prefs.dock;
    root.dataset.pillCompact = String(bounds.compact);
    root.dataset.pillSegments = String(prefs.segments);
    root.style.setProperty('--desktop-pill-width', `${bounds.pillWidth}px`);
    root.style.setProperty('--desktop-pill-height', `${bounds.pillHeight}px`);
    root.style.setProperty('--desktop-strip-space', `${bounds.pillHeight + 7}px`);
    root.style.setProperty('--desktop-panel-top', `${bounds.pillHeight + 7}px`);
    refs.pill.setAttribute('aria-expanded', String(openPanel));
    const payload = JSON.stringify(bounds);
    if (payload !== lastLayout) {
      lastLayout = payload;
      void invoke('layout', bounds).catch(error => {
        lastLayout = '';
        status(error.message, false);
      });
    }
    if (previous !== openPanel) {
      if (openPanel) {
        refs.panel.classList.add('desktop-open-window');
        setTimeout(() => refs.panel.classList.remove('desktop-open-window'), 180);
      } else {
        stopPolling();
      }
      toolbar?.level(openPanel);
      if (!openPanel) clearInterval(mediaTimer);
      if (openPanel) sectionChanged(appState.activeTab);
    }
    focusUpdate();
  }

  function toggle() {
    if (!ready || appState.isSessionLocked) {
      if (ready && appState.notchLevel !== 2) setNotchLevel(2);
      return;
    }
    if (appState.notchLevel === 2) setNotchLevel(0);
    else open(prefs.rememberTab ? prefs.lastTab : 'hoy');
  }

  function open(tab) {
    if (tab === 'controles' && toolbar) tab = 'herramientas';
    if (appState.notchLevel !== 2) setNotchLevel(2);
    switchTab(tab);
  }

  function focusUpdate() {
    if (!ready || !refs.pill) return;
    const running = appState.pomodoroRunning;
    const phaseTotal = appState.focusPhaseTotalSeconds;
    const remainder = appState.focusPhaseRemainingSeconds;
    const progress = phaseTotal > 0 ? Math.min(100, Math.max(0, (1 - remainder / phaseTotal) * 100)) : 0;
    const isBreak = appState.focusPhase === 'break_mid';
    refs.pill.style.setProperty('--desktop-progress-color', isBreak ? '#ffc779' : prefs.accent);
    refs.pill.style.setProperty('--desktop-focus-progress', `${progress}%`);
    if (Date.now() < actionMessageUntil) return;
    const label = voiceActive ? 'Escuchando…' : running ? `${isBreak ? 'Descanso' : 'Focus'} · ${formatTime(remainder)}` :
      progress > 0 ? `Pausa · ${formatTime(remainder)}` : document.getElementById('labelLevel0').textContent || 'Lyra';
    if (refs.label.textContent !== label) refs.label.textContent = label;
  }

  function phaseAlert(label) {
    if (!ready || toolbar?.isQuiet()) return;
    phaseHoldUntil = Date.now() + 16000;
    refs.phase.textContent = label;
    refs.phase.hidden = false;
    status(label);
    if (prefs.autoFocusAlert && !appState.isSessionLocked) open('focus');
    setTimeout(() => {
      if (Date.now() >= phaseHoldUntil) {
        refs.phase.hidden = true;
        if (!hoverPill && !refs.panel.matches(':hover')) scheduleCollapse();
      }
    }, 16100);
  }

  function canRest() {
    return ready && (prefs.performance === 'eco' || (!openPanel && !hoverPill)) &&
      !appState.isPettingCat && !appState.isDraggingOverWindow;
  }

  function scheduleCollapse() {
    clearTimeout(collapseTimer);
    if (!appState.autoCollapse || appState.isPinned || appState.isSessionLocked) return;
    collapseTimer = setTimeout(() => {
      if (openPanel && !hoverPill && !refs.panel.matches(':hover') &&
          !document.activeElement?.matches('input, select, textarea') && Date.now() >= phaseHoldUntil)
        setNotchLevel(0);
    }, 480);
  }

  function save(next) {
    prefs = preferences({ ...prefs, ...next });
    try { localStorage.setItem(storage, JSON.stringify(prefs)); }
    catch { status('Windows no pudo guardar los ajustes.', false); }
  }

  function moduleChange() {
    refs.mediaCard.hidden = !prefs.media;
    refs.audioCard.hidden = !prefs.volume && !prefs.brightness;
    refs.volumeRow.hidden = !prefs.volume;
    refs.brightnessRow.hidden = !prefs.brightness;
    refs.statsCard.hidden = !prefs.stats;
    refs.toolsCard.hidden = !prefs.tools;
    refs.noControls.hidden = prefs.media || prefs.volume || prefs.brightness || prefs.stats || prefs.tools;
    stopPolling();
    if (toolbar) toolbar.configure(moduleWidgets());
    else if (openPanel && appState.activeTab === 'controles') beginPolling();
  }

  function updateMedia(data) {
    refs.mediaText.textContent = !data.available ? 'Abre música en una aplicación compatible.' :
      [data.title || 'Sin título', data.artist].filter(Boolean).join(' · ');
    for (const [name, active] of Object.entries({
      play: data.canPlay, pause: data.canPause, next: data.canNext, previous: data.canPrevious
    })) refs.mediaButtons[name].disabled = !active;
  }

  function sliderUpdate(kind, data) {
    if (kind === 'volume') {
      if (!refs.volume.matches(':active')) refs.volume.value = data.level;
      refs.volumeValue.textContent = `${data.level}%`;
      refs.mute.textContent = data.muted ? 'Activar audio' : 'Silenciar';
    } else {
      refs.brightness.value = data.level;
      refs.brightness.disabled = false;
      refs.brightnessValue.textContent = `${data.level}% · ${data.display}`;
    }
  }

  async function brightnessCheck() {
    if (!prefs.brightness) return;
    const expected = controlsGeneration;
    refs.brightness.disabled = true;
    refs.brightnessValue.textContent = 'Consultando pantalla…';
    try {
      const data = await invoke('brightness');
      if (expected !== controlsGeneration || !prefs.brightness) return;
      sliderUpdate('brightness', data);
    } catch {
      if (expected !== controlsGeneration) return;
      refs.brightnessValue.textContent = 'Control de brillo no disponible en esta pantalla.';
    }
  }

  function formatMetric(number, unit) {
    return typeof number === 'number' ? `${number}${unit}` : '—';
  }

  async function poll() {
    if (!openPanel || appState.activeTab !== 'controles' || polling) return;
    const generation = controlsGeneration;
    polling = true;
    const call = (enabled, name, render, unavailable) => enabled ? invoke(name)
      .then(value => { if (generation === controlsGeneration) render(value); })
      .catch(() => { if (generation === controlsGeneration && unavailable) unavailable(); }) : Promise.resolve();
    try {
      await Promise.all([
        call(prefs.media, 'media', updateMedia, () => { refs.mediaText.textContent = 'Sesión multimedia no disponible.'; }),
        call(prefs.volume, 'volume', data => sliderUpdate('volume', data)),
        call(prefs.stats, 'stats', data => {
          refs.statsText.textContent = `PC  ·  CPU ${formatMetric(data.cpu, '%')}  ·  RAM ${formatMetric(data.ramUsedMb, ' MB')} / ${formatMetric(data.ramTotalMb, ' MB')}`;
          refs.ownStats.textContent = `Lyra + WebView2  ·  CPU ${formatMetric(data.ownCpu, '%')}  ·  RAM en uso ${formatMetric(data.workingSetMb, ' MB')}  ·  Memoria privada ${formatMetric(data.privateMb, ' MB')}`;
          refs.diskNetwork.textContent = `Red ${formatMetric(data.networkKb, ' KB/s')} · Disco del sistema ${formatMetric(data.diskFreeGb, ' GB libres')}`;
          refs.battery.textContent = data.battery == null ? '' : `Batería ${data.battery}%${data.charging ? ' · Conectada' : ''}`;
        })
      ]);
    } finally { polling = false; }
  }

  function stopPolling() {
    clearInterval(pollTimer);
    controlsGeneration++;
  }

  function beginPolling() {
    if (!openPanel || appState.activeTab !== 'controles') return;
    void poll();
    void brightnessCheck();
    pollTimer = setInterval(poll, prefs.performance === 'eco' ? 5000 : 2300);
  }

  async function changeMedia(action) {
    if (!prefs.media) throw new Error('Activa Música en Ajustes.');
    updateMedia(await invoke('media-action', { action }));
  }

  async function changeLevel(kind, value, relative = false) {
    if (!prefs[kind]) throw new Error(`Activa ${kind === 'volume' ? 'Volumen' : 'Brillo'} en Ajustes.`);
    let data;
    if (kind === 'volume' && relative && value === 0) data = await invoke(kind, { mute: true });
    else {
      const level = relative ? (await invoke(kind)).level + value : value;
      data = await invoke(kind, { level: Math.max(0, Math.min(100, level)) });
    }
    sliderUpdate(kind, data);
    return data.level;
  }

  async function runCommand(text, fromMicrophone = false) {
    if (appState.isSessionLocked) { status('Desbloquea Lyra para usar comandos.'); return; }
    const parsed = command(text);
    if (!parsed) {
      if (fromMicrophone && window.LyraAssistant?.executeVoice(text, !voiceActive)) return;
      status('Comando no disponible. Prueba «abre mi horario».');
      return;
    }
    const [target, action] = parsed;
    if (target === 'tab') open(action);
    else if (target === 'focus') {
      if (action === 'start') startPomodoroTimer();
      else {
        stopPomodoroTimer();
        document.getElementById('pomodoroToggleBtn').textContent = 'Reanudar';
      }
    } else if (target === 'media') await changeMedia(action);
    else await changeLevel(target, action, true);
    status('Hecho');
    requestCatState('celebrate', { lockMs: 750, forceOverrideSleep: true });
  }

  async function configureVoice(mode) {
    voiceActive = false;
    const result = await invoke('voice', { mode });
    voiceActive = mode === 'push';
    if (mode !== 'off' && result?.acceptsDictation === false)
      status('El reconocedor de Windows admite comandos fijos. El dictado no está disponible.', false);
    else if (mode === 'wake') status('Di «Lyra» seguido de tu tarea, pregunta o comando.', false);
    else if (mode === 'push') status('Habla ahora.');
    else status('Micrófono apagado.', false);
    focusUpdate();
  }

  function option(parent, key, label, choices) {
    const row = node('label', 'desktop-setting-row', label);
    let input;
    if (choices) {
      input = node('select', 'lyra-select');
      for (const [value, description] of choices) {
        const entry = node('option', '', description);
        entry.value = value;
        input.append(entry);
      }
      input.value = prefs[key];
    } else {
      input = node('input');
      input.type = typeof defaults[key] === 'boolean' ? 'checkbox' : key === 'accent' ? 'color' : 'number';
      if (input.type === 'checkbox') input.checked = prefs[key];
      else input.value = prefs[key];
      if (numbers[key]) [input.min, input.max] = numbers[key];
    }
    input.dataset.desktopOption = key;
    input.addEventListener('change', () => void guarded(async () => {
      const next = input.type === 'checkbox' ? input.checked : input.type === 'number' ? Number(input.value) : input.value;
      if (key === 'voice') {
        try { await configureVoice(next === 'wake' ? 'wake' : 'off'); }
        catch (error) {
          save({ voice: 'off' });
          input.value = 'off';
          throw error;
        }
      }
      if (key === 'hotkey' && !await invoke('hotkey', { enabled: next })) {
        input.checked = false;
        save({ hotkey: false });
        throw new Error('Alt+L ya está en uso en Windows.');
      }
      save({ [key]: next });
      if (['media', 'volume', 'brightness', 'stats', 'clipboard', 'weather', 'capture', 'tools', 'performance'].includes(key)) moduleChange();
      if (key === 'performance') wakeRenderLoop();
      layout(appState.notchLevel, dims);
    }));
    row.append(input);
    parent.append(row);
    return input;
  }

  function disclosure(title, expanded) {
    const details = node('details', 'desktop-dialog-section');
    details.open = expanded;
    const content = node('div', 'desktop-options');
    details.append(node('summary', '', title), content);
    return { details, content };
  }

  function section() {
    const el = node('section', 'tab-panel hidden');
    el.id = 'tab-controles';
    el.append(node('h1', 'panel-title', 'Controles de Windows'));
    refs.phase = node('p', 'desktop-focus-phase');
    refs.phase.hidden = true;
    refs.controlStatus = node('p', 'malla-source-note');
    refs.controlStatus.setAttribute('role', 'status');
    const grid = node('div', 'desktop-controls');
    refs.mediaCard = node('div', 'desktop-card');
    refs.mediaText = node('p', '', 'Música inactiva.');
    const playback = node('div', 'form-row');
    refs.mediaButtons = {};
    for (const [key, label] of [['previous', 'Anterior'], ['play', 'Reproducir'], ['pause', 'Pausar'], ['next', 'Siguiente']]) {
      const el = button(label, () => void guarded(() => changeMedia(key), refs.mediaText));
      el.disabled = true;
      refs.mediaButtons[key] = el;
      playback.append(el);
    }
    refs.mediaCard.append(node('h2', '', 'Música'), refs.mediaText, playback);
    refs.audioCard = node('div', 'desktop-card');
    for (const [key, label] of [['volume', 'Volumen'], ['brightness', 'Brillo']]) {
      const row = node('label', 'desktop-setting-row', label);
      const output = node('output', '', '—');
      const input = node('input');
      input.type = 'range'; input.min = '0'; input.max = '100'; input.value = '50';
      input.disabled = key === 'brightness';
      input.addEventListener('input', () => { output.textContent = input.value + '%'; });
      input.addEventListener('change', () => void guarded(() => changeLevel(key, Number(input.value)), output));
      row.append(output, input);
      refs[key] = input;
      refs[key + 'Row'] = row;
      refs[key + 'Value'] = output;
      refs.audioCard.append(row);
    }
    refs.mute = button('Silenciar', () => void guarded(async () => sliderUpdate('volume', await invoke('volume', { mute: true })), refs.volumeValue));
    refs.volumeRow.append(refs.mute);
    refs.audioCard.prepend(node('h2', '', 'Audio y pantalla'));
    refs.statsCard = node('div', 'desktop-card');
    refs.statsText = node('p', '', 'Esperando la primera muestra.');
    refs.ownStats = node('p');
    refs.battery = node('p');
    refs.diskNetwork = node('p');
    refs.statsCard.append(node('h2', '', 'Rendimiento'), refs.statsText, refs.ownStats, refs.diskNetwork, refs.battery);
    refs.toolsCard = node('div', 'desktop-card');
    const shortcuts = node('div', 'form-row');
    for (const [name, label] of [['calculator', 'Calculadora'], ['explorer', 'Archivos'], ['task-manager', 'Procesos'], ['snip', 'Recorte']])
      shortcuts.append(button(label, () => void guarded(() => invoke('utility', { name }))));
    refs.toolsCard.append(node('h2', '', 'Accesos de Windows'), shortcuts);
    refs.noControls = node('p', 'malla-source-note', 'Activa los módulos que quieras usar desde Ajustes.');
    grid.append(refs.mediaCard, refs.audioCard, refs.statsCard, refs.toolsCard);
    const quick = node('div', 'form-row');
    quick.append(button('Hablar', () => void guarded(async () => {
      if (prefs.voice === 'off') throw new Error('Activa la voz en Ajustes.');
      if (voiceActive) return configureVoice(prefs.voice === 'wake' ? 'wake' : 'off');
      return configureVoice('push');
    })), button('Ajustes', () => open('ajustes')));
    el.append(refs.phase, quick, refs.controlStatus, refs.noControls, grid);
    return el;
  }

  function displayAccount(info) {
    if (connectedAccount && !info?.email) window.LyraAssistant?.resetCloud();
    configuredAccount = Boolean(info?.configured);
    rememberedAccount = Boolean(info?.remembered);
    connectedAccount = Boolean(info?.email);
    refs.accountText.textContent = !configuredAccount ? 'La cuenta de Lyra no está configurada en esta compilación.' :
      connectedAccount ? `Conectado como ${info.email}` : rememberedAccount ? 'Sesión guardada. Reintenta con conexión.' :
      'Usa el correo de tu cuenta de Lyra para cargar la malla asignada.';
    refs.authForm.hidden = !configuredAccount || connectedAccount;
    refs.disconnect.hidden = !connectedAccount && !rememberedAccount;
    refs.reload.hidden = !connectedAccount;
  }

  async function loadPlan(interactive = false) {
    if (!connectedAccount) return;
    const revision = ++planRequest;
    planState = 'Cargando tu malla…';
    if (appState.activeTab === 'malla') showConnectedCurriculum();
    try {
      const next = await invoke('account-curriculum');
      if (!connectedAccount || revision !== planRequest) return;
      connectedPlan = next.status === 'ready' ? next : null;
      planState = next.status === 'missing' ? 'Completa tu perfil y selecciona una carrera en Lyra.' :
        next.status === 'unavailable' ? 'La revisión asignada todavía no está disponible. Consulta Mi carrera.' : '';
    } catch {
      if (revision !== planRequest) return;
      planState = connectedPlan ? 'Mostrando la última consulta de esta sesión. No se pudo actualizar.' :
        'No se pudo consultar la malla. Comprueba tu conexión y reintenta en Ajustes.';
    }
    if (appState.activeTab === 'malla') showConnectedCurriculum();
    if (interactive && connectedPlan) open('malla');
  }

  function showConnectedCurriculum() {
    if (!ready || !refs.accountPlan) return false;
    refs.accountPlan.hidden = !connectedAccount;
    const chooser = document.querySelector('#tab-malla [aria-label="Vista de la malla"]');
    for (const control of chooser?.children || []) {
      const selected = control.dataset.planMode === prefs.plan;
      control.classList.toggle('active', selected);
      control.setAttribute('aria-pressed', String(selected));
    }
    if (!connectedAccount && curriculumViews && (prefs.plan === 'list' || appState.importedCurriculum)) {
      const defaults = LyraCore.constants.DEFAULT_CURRICULUM;
      const names = new Map(defaults.map(item => [item.code, item.name]));
      const nodes = LyraCore.curriculum.computeCurriculumState(defaults, appState.curriculumStatuses).nodes;
      const imports = appState.importedCurriculum?.rows;
      const codes = new Map(imports?.filter(row => row.code).map(row => [row.code.trim().toLocaleLowerCase('es'), row.code]));
      const courses = imports?.map((row, index) => ({
        ...row, id: row.code || String(index), cycle: Number(row.cycle),
        prereqs: (row.requirements || '').split(/[,;]+/).map(text => codes.get(text.trim().toLocaleLowerCase('es'))).filter(Boolean)
      })) || nodes.map(course => ({
        ...course, id: course.code, requirements: course.prereqs.map(id => names.get(id) || id).join(', '),
        state: course.effectiveStatus === 'approved' ? 'Aprobado' : ''
      }));
      refs.accountPlan.hidden = false;
      document.getElementById('demoCurriculum').classList.add('hidden');
      document.getElementById('importedLyraCurriculum').classList.add('hidden');
      curriculumViews[prefs.plan === 'graph' ? 'graphCourses' : 'listCourses'](refs.accountPlan, courses);
      return true;
    }
    if (!connectedAccount) {
      document.querySelectorAll('#tab-malla .native-source-control').forEach(el => el.hidden = false);
      return false;
    }
    for (const id of ['demoCurriculum', 'importedLyraCurriculum', 'btnRestoreDemoCurriculum']) document.getElementById(id).classList.add('hidden');
    document.querySelectorAll('#tab-malla .native-source-control').forEach(el => el.hidden = true);
    const oldNote = document.getElementById('lyraCurriculumNotice');
    oldNote.textContent = '';
    document.getElementById('mallaNodeInsight').textContent = 'Malla de tu cuenta de Lyra';
    document.getElementById('mallaProgressLabel').textContent = connectedPlan ? `${connectedPlan.courses.filter(course => course.approved).length} aprobados` : 'Cuenta Lyra';
    refs.accountPlan.replaceChildren();
    if (planState) refs.accountPlan.append(node('p', 'malla-source-note', planState));
    if (connectedPlan) {
      refs.accountPlan.append(node('h2', 'panel-title', connectedPlan.name || 'Mi carrera'));
      if (curriculumViews) {
        const graph = node('div', 'preview-plan');
        const courses = connectedPlan.courses.map((course, index) => ({
          ...course, id: course.id || course.code || String(index), prereqs: course.prereqs || [],
          state: course.approved ? 'Aprobado' : ''
        }));
        curriculumViews[prefs.plan === 'graph' ? 'graphCourses' : 'listCourses'](graph, courses);
        refs.accountPlan.append(graph);
        return true;
      }
      const groups = new Map();
      for (const course of connectedPlan.courses) {
        if (!groups.has(course.cycle)) groups.set(course.cycle, []);
        groups.get(course.cycle).push(course);
      }
      for (const [cycle, courses] of [...groups].sort(([a], [b]) => a - b)) {
        const details = node('details', 'malla-cycle');
        details.open = groups.size === 1;
        details.append(node('summary', '', `${cycle ? 'Ciclo ' + cycle : 'Formación adicional'} · ${courses.length}`));
        const list = node('ul', 'malla-course-list');
        for (const item of courses) {
          const entry = node('li', '', item.code ? `${item.code} · ${item.name}` : item.name);
          const meta = [`${item.credits} cr`, item.approved ? 'Aprobado' : '', item.requirements].filter(Boolean);
          entry.append(node('span', 'malla-course-meta', meta.join(' · ')));
          list.append(entry);
        }
        details.append(list);
        refs.accountPlan.append(details);
      }
    }
    return true;
  }

  function accountSettings() {
    const section = disclosure('Cuenta de Lyra', true);
    refs.accountText = node('p', 'malla-source-note', 'Consultando cuenta…');
    refs.authForm = node('form', 'desktop-signin');
    refs.authForm.hidden = true;
    const email = node('input', 'lyra-input'); email.type = 'email'; email.autocomplete = 'username';
    email.required = true; email.placeholder = 'Correo de Lyra'; email.setAttribute('aria-label', 'Correo de Lyra');
    const password = node('input', 'lyra-input'); password.type = 'password'; password.autocomplete = 'current-password';
    password.required = true; password.placeholder = 'Contraseña'; password.setAttribute('aria-label', 'Contraseña');
    const rememberLabel = node('label', 'desktop-setting-row', 'Mantener sesión en este equipo');
    const remember = node('input'); remember.type = 'checkbox'; rememberLabel.append(remember);
    const submit = node('button', 'btn-primary', 'Conectar cuenta'); submit.type = 'submit';
    refs.authForm.append(email, password, rememberLabel, submit);
    refs.authForm.addEventListener('submit', event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      const data = { email: email.value, password: password.value, remember: remember.checked };
      password.value = '';
      void guarded(async () => {
        displayAccount(await invoke('account-login', data));
        await loadPlan(true);
      }, refs.accountText).finally(() => { submit.disabled = false; });
    });
    const links = node('div', 'form-row');
    const web = node('a', 'portal-link', 'Abrir Lyra o crear cuenta');
    web.href = 'https://l-esan.vercel.app/login.html'; web.target = '_blank'; web.rel = 'noopener noreferrer';
    refs.disconnect = button('Cerrar sesión', () => void guarded(async () => {
      planRequest++;
      await invoke('account-logout');
      connectedPlan = null;
      displayAccount({ configured: configuredAccount });
      if (appState.activeTab === 'malla' && !showConnectedCurriculum()) renderCurriculum();
    }, refs.accountText));
    refs.reload = button('Actualizar malla', () => void loadPlan(true));
    refs.disconnect.hidden = true;
    refs.reload.hidden = true;
    links.append(web, refs.reload, refs.disconnect);
    section.content.append(refs.accountText, refs.authForm, links);
    return section.details;
  }

  function insertSettings() {
    const root = document.getElementById('tab-ajustes');
    const look = disclosure('Ventana y apariencia', true);
    option(look.content, 'shape', 'Vista cerrada', [['pill', 'Píldora Lyra'], ['strip', 'Barra fina']]);
    option(look.content, 'dock', 'Borde', [['top', 'Superior'], ['bottom', 'Inferior']]);
    const monitor = option(look.content, 'monitor', 'Pantalla', [['', 'Principal']]);
    void guarded(async () => {
      for (const screen of await invoke('monitors')) {
        const entry = node('option', '', screen.label);
        entry.value = screen.id;
        monitor.append(entry);
      }
      monitor.value = prefs.monitor;
    });
    option(look.content, 'opening', 'Abrir la ventana', [['click', 'Clic o Alt+L'], ['hover', 'Al pasar el cursor']]);
    option(look.content, 'width', 'Ancho de la píldora');
    option(look.content, 'offset', 'Desplazamiento horizontal');
    option(look.content, 'inset', 'Separación del borde');
    option(look.content, 'accent', 'Color de Focus');
    option(look.content, 'segments', 'Barras decorativas');
    option(look.content, 'alwaysOnTop', 'Mantener encima');
    option(look.content, 'rememberTab', 'Recordar última sección');
    option(look.content, 'hotkey', 'Atajo global Alt+L');

    const modules = disclosure('Módulos y rendimiento', false);
    option(modules.content, 'media', 'Música');
    option(modules.content, 'volume', 'Volumen');
    option(modules.content, 'brightness', 'Brillo');
    option(modules.content, 'stats', 'Estadísticas de consumo');
    option(modules.content, 'clipboard', 'Portapapeles');
    option(modules.content, 'weather', 'Clima');
    option(modules.content, 'capture', 'Captura y grabación');
    option(modules.content, 'autoFocusAlert', 'Abrir Focus al cambiar de fase');
    option(modules.content, 'performance', 'Frecuencia de actualización visual', [['balanced', 'Equilibrada'], ['eco', 'Reducida']]);
    option(modules.content, 'voice', 'Voz en español', [['off', 'Desactivada'], ['push', 'Pulsar para hablar'], ['wake', '«Lyra» y un comando']]);
    const message = node('p', 'malla-source-note', 'Reconocimiento local de Windows. El modo de activación mantiene el micrófono encendido.');
    modules.content.append(message);
    const commandForm = node('form', 'form-row');
    const commandsInput = node('input', 'lyra-input');
    commandsInput.placeholder = 'Ejemplo: pausa la música';
    commandsInput.setAttribute('aria-label', 'Comando de Lyra');
    const send = node('button', 'btn-secondary', 'Ejecutar'); send.type = 'submit';
    commandForm.append(commandsInput, send);
    commandForm.addEventListener('submit', event => {
      event.preventDefault();
      void guarded(() => runCommand(commandsInput.value));
    });
    const voiceNote = node('p', 'malla-source-note');
    voiceNote.setAttribute('role', 'status');
    refs.voiceStatus = voiceNote;
    modules.content.append(commandForm, voiceNote, button('Abrir asistente', () => open('asistente')));
    root.querySelector('.panel-header-row').after(accountSettings(), look.details, modules.details);
  }

  function sectionChanged(tab) {
    if (!ready) return;
    if (prefs.rememberTab && prefs.lastTab !== tab) save({ lastTab: tab });
    stopPolling();
    toolbar?.section(tab);
    if (!toolbar && tab === 'controles') beginPolling();
    if (tab === 'malla' && connectedAccount && !connectedPlan && !planState) void loadPlan();
    wakeRenderLoop();
  }

  async function mountTopNavigation() {
    const [ui, curriculum] = await Promise.all([import('./tools.js'), import('./curriculum.js')]);
    curriculumViews = curriculum;
    const shared = node('link');
    shared.rel = 'stylesheet'; shared.href = 'tools.css';
    document.head.append(shared);
    moduleWidgets = () => ({
      quick: true, media: prefs.media, clipboard: prefs.clipboard, weather: prefs.weather, stats: prefs.stats, capture: prefs.capture
    });
    toolbar = ui.mountNotchToolbar({
      widgets: moduleWidgets(),
      onShutdown: () => void guarded(() => invoke('close')),
      native: {
        invoke(name, args) {
          if (['volume', 'brightness'].includes(name) && !prefs[name])
            return Promise.reject(new Error('Activa este control en Ajustes.'));
          return invoke(name, args);
        },
        clipboard(receive) { clipboardReceiver = receive; },
        media: () => ({
          element: refs.mediaCard,
          enter() {
            clearInterval(mediaTimer);
            const refresh = () => void guarded(async () => updateMedia(await invoke('media')), refs.mediaText);
            refresh();
            if (prefs.performance !== 'eco') mediaTimer = setInterval(refresh, 2600);
          },
          leave() { clearInterval(mediaTimer); }
        }),
        optimize: async () => {
          save({ performance: 'eco' });
          clearInterval(mediaTimer);
          await invoke('optimize-memory');
        }
      }
    });
    window.LyraQuickSettings = toolbar;
    document.querySelector('.desktop-window-close')?.remove();
    const chooser = node('div', 'segmented-group');
    chooser.setAttribute('aria-label', 'Vista de la malla');
    for (const [id, label] of [['graph', 'Grafo'], ['list', 'Tradicional']]) {
      const control = button(label, () => {
        save({ plan: id });
        switchTab('malla');
      }, 'seg-btn');
      control.dataset.planMode = id;
      chooser.append(control);
    }
    document.querySelector('#tab-malla .panel-header-row').after(chooser);
    document.getElementById('tab-controles')?.remove();
    if (appState.activeTab === 'controles') switchTab('herramientas');
    else switchTab(appState.activeTab);
    syncNotchSizeClasses();
  }

  function init() {
    if (ready) return;
    document.documentElement.classList.add('native-desktop');
    const css = node('link');
    css.rel = 'stylesheet';
    css.href = 'desktop.css';
    document.head.append(css);
    refs.panel = document.getElementById('lyraNotch');
    refs.pill = button('', toggle, 'desktop-pill');
    refs.pill.setAttribute('aria-label', 'Abrir o cerrar Lyra');
    const cat = node('span', 'cat-mini-slot'); cat.id = 'desktopCat';
    refs.label = node('span', 'desktop-pill-label', 'Lyra');
    const segments = node('span', 'desktop-pill-segments');
    segments.setAttribute('aria-hidden', 'true');
    segments.append(node('i'), node('i'), node('i'));
    refs.pill.append(cat, refs.label, segments);
    document.body.prepend(refs.pill);
    refs.pill.addEventListener('mouseenter', () => {
      hoverPill = true;
      clearTimeout(collapseTimer);
      layout(appState.notchLevel, dims);
      wakeRenderLoop();
      if (!openPanel && prefs.opening === 'hover') {
        hoverTimer = setTimeout(() => {
          if (hoverPill && !openPanel) open(prefs.rememberTab ? prefs.lastTab : 'hoy');
        }, 280);
      }
    });
    refs.pill.addEventListener('mouseleave', () => {
      hoverPill = false;
      clearTimeout(hoverTimer);
      if (!openPanel) setTimeout(() => { if (!hoverPill) layout(appState.notchLevel, dims); }, 130);
      else scheduleCollapse();
    });
    refs.pill.addEventListener('contextmenu', event => {
      event.preventDefault();
      open('ajustes');
    });
    refs.panel.addEventListener('mouseenter', () => clearTimeout(collapseTimer));
    refs.panel.addEventListener('mouseleave', scheduleCollapse);

    const controlsTab = button('', () => {}, 'nav-btn');
    controlsTab.dataset.tab = 'controles';
    controlsTab.setAttribute('aria-label', 'Controles de Windows');
    controlsTab.title = 'Controles de Windows';
    controlsTab.append(node('span', '', '⌁'), node('span', 'nav-label', 'Controles'));
    const nav = document.getElementById('sidebarNav');
    nav.insertBefore(controlsTab, nav.querySelector('[data-tab="ajustes"]'));
    document.querySelector('.notch-main').append(section());

    const topbar = document.querySelector('.level2-top-controls');
    const power = button('⏻', () => void invoke('close').catch(() => {}), 'btn-collapse-circle desktop-window-close');
    power.title = 'Salir de Lyra'; power.setAttribute('aria-label', 'Salir de Lyra');
    topbar.append(power);
    const phase = refs.phase;
    phase.id = 'desktopFocusPhase';
    document.getElementById('tab-focus').prepend(phase);
    refs.accountPlan = node('div', 'malla-imported');
    refs.accountPlan.hidden = true;
    document.getElementById('tab-malla').append(refs.accountPlan);
    for (const id of ['btnImportLyraCurriculum', 'btnRestoreDemoCurriculum']) document.getElementById(id).classList.add('native-source-control');

    insertSettings();
    if (window.lyraNativeHost && location.hostname === 'lyra.local') void guarded(mountTopNavigation);
    window.LyraAssistant = window.initLyraAssistant({
      call: (kind, payload) => {
        if (!connectedAccount) throw new Error('Conecta tu cuenta desde Ajustes → Cuenta.');
        return invoke('assistant-' + kind, payload, 65000);
      },
      local: (kind, payload) => {
        if (kind !== 'chat') return invoke('assistant-local-' + kind);
        const context = JSON.stringify({
          tareasPendientes: appState.tasks.filter(task => !task.done).slice(0, 10)
            .map(({ title, deadline }) => ({ title, deadline })),
          focusMinutos: appState.dailyStudiedMinutes
        }).slice(0, 4000);
        return invoke('assistant-local-chat', { ...payload, context }, 115000);
      },
      voice: async () => {
        if (voiceActive) return configureVoice(prefs.voice === 'wake' ? 'wake' : 'off');
        return configureVoice('push');
      }
    });
    ready = true;
    moduleChange();
    // Layout is sent by the normal sizing path after the web controls have been bound.
    void guarded(async () => {
      displayAccount(await invoke('account-info'));
      if (connectedAccount) void loadPlan();
    }, refs.accountText);
    void guarded(async () => {
      if (prefs.hotkey && !await invoke('hotkey', { enabled: true })) status('Alt+L ya está en uso en Windows.', false);
    });
    if (prefs.voice === 'wake') void guarded(() => configureVoice('wake'));
  }

  window.LyraDesktop = { init, layout, focusUpdate, phaseAlert, sectionChanged, showConnectedCurriculum, canRest };
})();
