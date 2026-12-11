(() => {
  const channel = 'lyra:notch-demo';
  const send = (action, value) => parent.postMessage({ channel, action, value }, '*');
  const states = ['compact', 'glance', 'panel'];
  const apps = new Map([
    ['hoy', 'hoy'], ['inicio', 'hoy'], ['horario', 'horario'], ['semestre', 'horario'],
    ['malla', 'malla'], ['carrera', 'malla'], ['tareas', 'tareas'],
    ['focus', 'focus'], ['asistente', 'asistente'], ['ajustes', 'ajustes'], ['notas', 'notas'],
  ]);
  const accents = new Map([
    ['rosa', ['#ef8cf0', '#813588']], ['lavanda', ['#cab2f9', '#60418a']], ['menta', ['#a9e4cc', '#316554']],
  ]);
  const catAliases = new Map([['petted', 'colmillos'], ['celebrate', 'medalla'], ['idle', 'reposo']]);
  const byId = (id) => document.getElementById(id);
  let lastFocusState;
  let mirrorTimer = 0;

  function publishBounds() {
    const notch = byId('lyraNotch');
    const active = document.querySelector('.notch-restart') || notch;
    const rect = active.getBoundingClientRect();
    const shoulder = parseFloat(getComputedStyle(notch.parentElement).getPropertyValue('--shoulder-w')) || 0;
    const edges = [
      Math.floor(rect.top), Math.floor(innerWidth - rect.right - shoulder),
      Math.floor(innerHeight - rect.bottom - 2), Math.floor(rect.left - shoulder),
    ];
    send('bounds', edges);
  }

  function publishState() {
    send('state', { state: states[appState.notchLevel], app: appState.activeTab });
  }

  function publishFocus() {
    const state = {
      running: appState.pomodoroRunning,
      seconds: appState.focusFinished ? 0 : appState.focusPhaseRemainingSeconds,
      totalSeconds: appState.focusPhaseTotalSeconds,
      display: appState.focusFinished ? '00:00' : byId('pomodoroDisplay').textContent,
      phase: appState.focusPhase,
      finished: appState.focusFinished,
      course: window.lyraDemoFocusCourse || '',
    };
    const snapshot = JSON.stringify(state);
    if (lastFocusState === snapshot) return;
    lastFocusState = snapshot;
    send('focus', state);
  }

  function runFocusAction(action) {
    if (action === 'toggle') byId('pomodoroToggleBtn').click();
    else if (action === 'reset') resetFocusCycleToStart(true);
  }

  function setFocusCourse(course) {
    if (typeof course !== 'string' || appState.pomodoroRunning) return;
    window.lyraDemoFocusCourse = course.slice(0, 100);
    updatePomodoroDisplay();
  }

  function openApp(value) {
    const tab = apps.get(value?.app);
    if (!tab) return;
    setNotchLevel(2);
    switchTab(tab);
    if (!value.focus) return;
    const heading = byId('tab-' + tab)?.querySelector('h1, h2, .panel-title') || byId('lyraNotch');
    if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }

  function setAppearance(value) {
    const root = document.documentElement;
    if (value?.theme === 'light' || value?.theme === 'dark') {
      window.LyraQuickSettings.setDark(value.theme === 'dark');
    }
    if (accents.has(value?.accent)) root.dataset.demoAccent = value.accent;
    const palette = accents.get(root.dataset.demoAccent);
    if (!palette) return;
    const selected = palette[root.classList.contains('notch-light') ? 1 : 0];
    root.style.setProperty('--focus-marker', selected);
    root.style.setProperty('--campus-plan', selected);
  }

  function mirrorCat() {
    clearTimeout(mirrorTimer);
    const canvas = document.createElement('canvas');
    canvas.width = 150;
    canvas.height = 125;
    const ctx = canvas.getContext('2d');
    const surface = { ctx, w: canvas.width, h: canvas.height };
    const start = performance.now();
    let last = start;
    function paint() {
      const now = performance.now();
      if (now - renderLoopController.lastFrameTime > 50) {
        stepV2Physics(Math.min(0.06, (now - last) / 1000));
      }
      last = now;
      const reaction = lyraCatInteraction.getReaction(now);
      ctx.clearRect(0, 0, surface.w, surface.h);
      lyraCatInteraction.drawFace(surface, { compact: false, reactive: true }, reaction);
      if (reaction?.clip.prop && reaction.clip.prop !== 'none') {
        lyraCatInteraction.drawProp(surface, reaction, true);
      }
      send('cat-frame', { src: canvas.toDataURL('image/png') });
      if (now - start < 3000) mirrorTimer = setTimeout(paint, 46);
    }
    paint();
  }

  function previewCat(value) {
    if (typeof value?.id !== 'string') return;
    const id = catAliases.get(value.id) || value.id;
    setNotchLevel(2);
    switchTab(id === 'focus' ? 'focus' : 'hoy');
    lyraCatInteraction.settle();
    if (id === 'focus' || id === 'reposo') {
      forceCatState(id === 'focus' ? 'focus' : 'idle', {
        lockMs: 2800, forceOverrideSleep: true, nextAfterLock: resolveDefaultRestingState(),
      });
    } else {
      lyraCatInteraction.play(id, { priority: 2 });
    }
    if (value.mirror) mirrorCat();
    publishState();
  }

  function recognizeMessage(event) {
    if (event.source !== parent || event.data?.channel !== channel) return;
    const { action, value } = event.data;
    if (action === 'state' && states.includes(value)) {
      if (value === 'compact') dismissNotch();
      else setNotchLevel(states.indexOf(value));
    } else if (action === 'open-app') {
      openApp(value);
    } else if (action === 'appearance') {
      setAppearance(value);
    } else if (action === 'focus-action') {
      runFocusAction(value);
    } else if (action === 'focus-course') {
      setFocusCourse(value);
    } else if (action === 'cat') {
      previewCat(value);
    }
    publishBounds();
    publishState();
  }

  addEventListener('load', () => {
    const notch = byId('lyraNotch');
    const bounds = new ResizeObserver(publishBounds);
    bounds.observe(notch);
    new MutationObserver(() => {
      publishBounds();
      publishState();
    }).observe(notch, { attributes: true, attributeFilter: ['class', 'aria-expanded'] });
    new MutationObserver(publishState).observe(byId('viewLevel2'), {
      subtree: true, attributes: true, attributeFilter: ['aria-current'],
    });
    addEventListener('lyra:demo-focus-updated', publishFocus);
    new MutationObserver(publishBounds).observe(document.body, { childList: true });
    addEventListener('resize', publishBounds);
    addEventListener('message', recognizeMessage);
    addEventListener('pagehide', () => {
      clearTimeout(mirrorTimer);
    });
    send('ready');
    publishBounds();
    publishState();
    publishFocus();
  });
})();
