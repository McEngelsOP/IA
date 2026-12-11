import './desktop-demo.js';
import './notch-demo.js';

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
    if (!event.defaultPrevented && event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') {
      closeMenu(); menuButton.focus();
    }
  });

  const desktop = $('lyra-desktop');
  const notch = $('lyra-notch-demo');
  const notchStates = $$('[data-notch-state]');
  function markNotchState(state) {
    notchStates.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.notchState === state));
    });
  }
  notchStates.forEach((button) => {
    button.addEventListener('click', () => {
      const state = button.dataset.notchState;
      notch.setNotchState(state);
      markNotchState(state);
    });
  });
  notch.addEventListener('lyra:notch-state', (event) => markNotchState(event.detail.state));

  const themePreviews = $$('[data-demo-theme]');
  const appearance = { theme: 'dark', accent: 'rosa' };
  function bindAppearance(buttons, option, previewOption, appearanceKey) {
    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const value = button.dataset[option];
        buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
        themePreviews.forEach((preview) => { preview.dataset[previewOption] = value; });
        appearance[appearanceKey] = value;
        notch.setAppearance(appearance);
      });
    });
  }
  bindAppearance($$('[data-theme-option]'), 'themeOption', 'demoTheme', 'theme');
  bindAppearance($$('[data-accent-option]'), 'accentOption', 'demoAccent', 'accent');

  const catPreview = $('[data-cat-preview]');
  const catStatus = $('[data-cat-status]');
  const catMessages = {
    petted: 'Cat v2 disfruta las caricias.',
    focus: 'Cat v2 estudia contigo.',
    celebrate: 'Cat v2 celebra tu avance.',
  };
  $$('[data-cat-demo]').forEach((button) => {
    button.addEventListener('click', () => {
      const action = button.dataset.catDemo;
      catStatus.textContent = catMessages[action];
      notch.previewCat(action, { mirror: true });
    });
  });
  notch.addEventListener('lyra:notch-cat-frame', (event) => {
    if (catPreview) catPreview.src = event.detail.src;
  });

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
  const focusCourse = $('#focus-course');
  const focusClock = $('#focus-clock');
  const focusStatus = $('#focus-status');
  const focusToggle = $('#focus-toggle');
  const labels = {
    idle: 'Iniciar Focus',
    running: 'Pausar Focus',
    paused: 'Continuar Focus',
    finished: 'Nuevo bloque',
  };

  function renderFocus({ running, seconds, totalSeconds, display, phase, finished }) {
    const progress = running ? 'running' : finished || seconds === 0 ? 'finished'
      : seconds < totalSeconds ? 'paused' : 'idle';
    const minutes = Math.floor(seconds / 60);
    const time = display || [minutes, seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
    focusClock.textContent = time;
    focusClock.setAttribute('aria-label', minutes + ' minutos y ' + seconds % 60 + ' segundos restantes');
    focusCourse.disabled = running;
    focusToggle.textContent = labels[progress];
    const status = {
      idle: 'Elige un curso para empezar.',
      running: phase?.startsWith('break') ? 'Descanso en curso.' : 'Estudiando ' + focusCourse.value + '.',
      paused: 'Sesión en pausa. Retómala cuando estés listo.',
      finished: 'Bloque terminado. Toma un descanso antes de continuar.',
    }[progress];
    if (focusStatus.textContent !== status) focusStatus.textContent = status;
    desktop.setFocusState({ running, seconds, display: time, course: focusCourse.value, phase: progress });
  }

  function selectFocusCourse(course) {
    focusCourse.value = course;
    notch.setFocusCourse(course);
  }
  focusToggle.addEventListener('click', () => notch.focusAction('toggle'));
  $('#focus-reset').addEventListener('click', () => notch.focusAction('reset'));
  focusCourse.addEventListener('change', () => selectFocusCourse(focusCourse.value));
  desktop.addEventListener('lyra:desktop-focus-action', (event) => {
    const { action, course } = event.detail;
    if ([...focusCourse.options].some((option) => option.value === course)) selectFocusCourse(course);
    if (action === 'toggle' || action === 'reset') notch.focusAction(action);
  });
  notch.addEventListener('lyra:notch-focus', (event) => renderFocus(event.detail));
  notch.addEventListener('lyra:notch-ready', () => {
    notch.setAppearance(appearance);
    selectFocusCourse(focusCourse.value);
  });
  $('#task-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = $('#task-input').value.split(/\r?\n/).map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim()).filter(Boolean);
    const uniqueTasks = [...new Set(raw)];
    const tasks = uniqueTasks.slice(0, 12), list = $('#task-results');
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
      (uniqueTasks.length > 12 ? ' (se muestran hasta 12)' : '') + '. Puedes marcarlos al completar.';
  });
})();
