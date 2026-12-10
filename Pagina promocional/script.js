(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  // Set data-app-url on body if this folder is hosted on a separate domain.
  const appUrl = document.body.dataset.appUrl;
  if (appUrl) $$('[data-app-link]').forEach((link) => { link.href = appUrl; });
  const menuButton = $('.menu-toggle'), navigation = $('#navigation');
  menuButton.hidden = false;
  function closeMenu() {
    menuButton.setAttribute('aria-expanded', 'false');
    navigation.classList.remove('is-open');
  }
  menuButton.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    navigation.classList.toggle('is-open', open);
  });
  navigation.addEventListener('click', (event) => { if (event.target.closest('a')) closeMenu(); });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      closeMenu(); menuButton.focus();
    }
  });

  const notch = $('.notch-island');
  const notchToggle = $('.notch-toggle');
  const notchBody = $('#notch-body');
  const notchGlance = $('.notch-glance');
  const notchFull = $('.notch-full');
  const notchStates = $$('[data-notch-state]');
  let isHoverPreview = false;
  const nextNotchState = { compact: 'glance', glance: 'panel', panel: 'compact' };
  const notchActions = {
    compact: 'Mostrar resumen de Lyra Notch',
    glance: 'Abrir panel de Lyra Notch',
    panel: 'Plegar Lyra Notch',
  };

  function showNotchState(state) {
    isHoverPreview = false;
    notch.dataset.state = state;
    notchBody.hidden = state === 'compact';
    notchGlance.hidden = state !== 'glance';
    notchFull.hidden = state !== 'panel';
    notchToggle.setAttribute('aria-expanded', String(!notchBody.hidden));
    notchToggle.setAttribute('aria-label', notchActions[state]);
    notchStates.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.notchState === state));
    });
  }

  notchToggle.addEventListener('click', () => showNotchState(nextNotchState[notch.dataset.state]));
  notchToggle.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse' || notch.dataset.state !== 'compact') return;
    showNotchState('glance');
    isHoverPreview = true;
  });
  notch.addEventListener('pointerleave', () => {
    if (isHoverPreview) showNotchState('compact');
  });
  notchStates.forEach((button) => {
    button.addEventListener('click', () => showNotchState(button.dataset.notchState));
  });
  notch.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || notchBody.hidden) return;
    event.preventDefault();
    showNotchState('compact');
    notchToggle.focus();
  });
  showNotchState(notch.dataset.state);

  const notchViews = $$('[data-notch-view]');
  function showNotchView(name) {
    notchViews.forEach((view) => {
      const active = view.dataset.notchView === name;
      view.setAttribute('aria-pressed', String(active));
      document.getElementById(view.getAttribute('aria-controls')).hidden = !active;
    });
  }

  notchViews.forEach((button) => {
    button.addEventListener('click', () => showNotchView(button.dataset.notchView));
  });
  $$('[data-open-notch]').forEach((button) => {
    button.addEventListener('click', () => {
      showNotchView(button.dataset.openNotch);
      showNotchState('panel');
      notchToggle.focus({ preventScroll: true });
    });
  });

  const themePreviews = $$('[data-demo-theme]');
  function bindAppearance(buttons, option, previewOption) {
    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
        themePreviews.forEach((preview) => { preview.dataset[previewOption] = button.dataset[option]; });
      });
    });
  }
  bindAppearance($$('[data-theme-option]'), 'themeOption', 'demoTheme');
  bindAppearance($$('[data-accent-option]'), 'accentOption', 'demoAccent');
  function updatePlan() {
    const selected = $$('input[name="course"]:checked');
    const credits = selected.reduce((sum, course) => sum + Number(course.dataset.credits), 0);
    $('#credit-total').textContent = String(credits);
    $('#plan-feedback').textContent = selected.length
      ? selected.length + (selected.length === 1 ? ' curso' : ' cursos') + ' en tu plan de ejemplo.'
      : 'Selecciona un curso para empezar.';
  }
  $$('input[name="course"]').forEach((input) => input.addEventListener('change', updatePlan));
  updatePlan();
  const answers = {
    carga: { question: '¿Cómo reviso mi carga?', parts: [
      ['Recomendación', 'Revisa los créditos de tu plan junto con el tiempo que podrás dedicar al estudio.'],
      ['Motivos', 'Los créditos y la dificultad reportada aportan contexto; también cuentan tus horarios y responsabilidades.'],
      ['Siguiente paso', 'Ajusta tu selección en la malla y consulta al asesor con tu plan actualizado.']
    ] },
    ruta: { question: '¿Cómo planifico los próximos ciclos?', parts: [
      ['Recomendación', 'Parte de tus cursos llevados y de los que estás cursando. Explora las rutas de Planificar antes de elegir.'],
      ['Motivos', 'La proyección compara ritmos de carga y respeta las relaciones de prerrequisitos registradas en la malla.'],
      ['Siguiente paso', 'Revisa una ruta ligera, equilibrada o intensiva y valida su primer ciclo antes de añadirlo a tu plan.']
    ] }
  };
  $$('[data-question]').forEach((button) => button.addEventListener('click', () => {
    $$('[data-question]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    const answer = answers[button.dataset.question]; $('#advisor-question').textContent = answer.question;
    const fragment = document.createDocumentFragment();
    answer.parts.forEach(([title, content]) => {
      const heading = document.createElement('h4'); heading.textContent = title;
      const paragraph = document.createElement('p'); paragraph.textContent = content;
      fragment.append(heading, paragraph);
    });
    $('#advisor-answer').replaceChildren(fragment);
  }));
  const duration = 25 * 60;
  let remaining = duration, running = false, deadline = 0, interval = null;
  const focusToggles = [$('#focus-toggle'), $('.notch-run-focus')];
  function setFocusAction(label) {
    focusToggles.forEach((button) => { button.textContent = label; });
  }
  function renderClock() {
    const minutes = Math.floor(remaining / 60), seconds = remaining % 60;
    const time = String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
    $('#focus-clock').textContent = time;
    $('.notch-clock').textContent = time;
    $('#notch-title').textContent = running ? 'Focus · ' + time : 'Lyra Notch';
    $('#focus-clock').setAttribute('aria-label', minutes + ' minutos y ' + seconds + ' segundos restantes');
  }
  function pauseFocus() {
    if (running) remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    running = false; clearInterval(interval); interval = null;
    setFocusAction('Continuar Focus');
    $('#focus-status').textContent = 'Sesión en pausa. Retómala cuando estés listo.';
    $('#focus-course').disabled = false; renderClock();
  }
  function tick() {
    remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); renderClock();
    if (remaining === 0) {
      running = false; clearInterval(interval); interval = null;
      setFocusAction('Nuevo bloque');
      $('#focus-status').textContent = 'Bloque terminado. Toma un descanso antes de continuar.';
      $('#focus-course').disabled = false;
      renderClock();
    }
  }
  function toggleFocus() {
    if (running) { pauseFocus(); return; }
    if (remaining === 0) remaining = duration;
    deadline = Date.now() + remaining * 1000; running = true;
    setFocusAction('Pausar Focus');
    $('#focus-status').textContent = 'Estudiando ' + $('#focus-course').value + '.';
    $('#focus-course').disabled = true; interval = setInterval(tick, 250); tick();
  }
  focusToggles.forEach((button) => button.addEventListener('click', toggleFocus));
  $('#focus-reset').addEventListener('click', () => {
    running = false; clearInterval(interval); interval = null; remaining = duration;
    setFocusAction('Iniciar Focus');
    $('#focus-status').textContent = 'Elige un curso para empezar.';
    $('#focus-course').disabled = false; renderClock();
  });
  window.addEventListener('pagehide', () => { clearInterval(interval); interval = null; });
  window.addEventListener('pageshow', () => { if (running && interval === null) { interval = setInterval(tick, 250); tick(); } });
  $('#task-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = $('#task-input').value.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
    const tasks = [...new Set(raw)].slice(0, 12), list = $('#task-results');
    list.replaceChildren();
    if (!tasks.length) {
      $('#task-status').textContent = 'Escribe al menos un pendiente para organizarlo.';
      $('#task-input').focus(); return;
    }
    const fragment = document.createDocumentFragment();
    tasks.forEach((task) => {
      const li = document.createElement('li'), label = document.createElement('label');
      const input = document.createElement('input'); input.type = 'checkbox';
      const span = document.createElement('span'); span.textContent = task;
      label.append(input, span); li.append(label); fragment.append(li);
    });
    list.append(fragment);
    $('#task-status').textContent = tasks.length + (tasks.length === 1 ? ' pendiente organizado' : ' pendientes organizados') +
      (raw.length > 12 ? ' (se muestran hasta 12)' : '') + '. Puedes marcarlos al completar.';
  });
})();
