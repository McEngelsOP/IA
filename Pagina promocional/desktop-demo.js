import desktopStyles from './desktop-demo.css?inline';

const icons = {
  home: '<path d="M3.5 3.5h7v7h-7zm10 0h7v7h-7zm-10 10h7v7h-7zm10 0h7v7h-7z"/>',
  malla: '<rect x="3" y="4" width="6" height="5" rx="1"/><rect x="15" y="15" width="6" height="5" rx="1"/><path d="M6 9v8.5h9m-5-7h4m2-5h5"/>',
  horario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2"/>',
  focus: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2m-5-13h4"/>',
  asistente: '<path d="M12 2.5 13.9 9l6.6 2-6.6 2-1.9 6.5-2-6.5-6.5-2L10 9zM19 15v5m-2.5-2.5h5"/>',
  notch: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M8 5v3h8V5"/>',
  minimize: '<path d="M6 12h12"/>',
  maximize: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
  restore: '<path d="M9 6h9v9h-3m-9-6h9v9H6z"/>',
  close: '<path d="m7 7 10 10m0-10L7 17"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};

const apps = {
  malla: { title: 'Mi carrera', color: 'lilac' },
  horario: { title: 'Mi semestre', color: 'peach' },
  focus: { title: 'Mod Focus', color: 'mint' },
  asistente: { title: 'Asistente', color: 'pink' },
};

const days = [
  ['Lunes', [['09:00', 'Álgebra lineal', 'Aula A-205'], ['11:30', 'Estadística', 'Aula B-104'], ['16:00', 'Repaso grupal', 'Biblioteca']]],
  ['Martes', [['08:30', 'Programación II', 'Laboratorio 3'], ['11:00', 'Lectura para la práctica', 'Biblioteca']]],
  ['Miércoles', [['10:00', 'Metodología de investigación', 'Aula A-205'], ['15:30', 'Entrega del informe', 'En línea']]],
  ['Jueves', [['08:30', 'Programación II', 'Laboratorio 3'], ['14:00', 'Estadística', 'Aula B-104']]],
  ['Viernes', [['10:00', 'Álgebra lineal', 'Aula A-205']]],
];

const answers = {
  carga: 'Revisa cuántas horas necesitas fuera de clase y cómo se reparten entre los cursos antes de añadir uno más.',
  ruta: 'Programación I abre Programación II en esta muestra. Empieza por los prerrequisitos y revisa cómo se reparte la carga entre los próximos ciclos.',
};

const timeFormat = new Intl.DateTimeFormat('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const dateFormat = new Intl.DateTimeFormat('es', { day: '2-digit', month: '2-digit', year: 'numeric' });
const longDateFormat = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });
const wallpaperUrl = new URL('./assets/login-landscape.webp', import.meta.url).href;

function icon(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
}

function appButtons(className, shortcuts = false) {
  return Object.entries(apps).map(([key, app]) => `
    <button type="button" class="${className}" data-open-app="${key}" data-color="${app.color}"${shortcuts ? '' : ` aria-label="${app.title}" aria-pressed="false" title="${app.title}"`}>
      <span class="app-icon">${icon(key)}</span>${shortcuts ? `<span>${app.title}</span>` : ''}
    </button>`).join('');
}

const appContent = {
  malla: `
    <p class="app-caption">Plan de cursos de ejemplo</p>
    <ul class="course-list">
      <li><label><input type="checkbox" value="4" checked><span><strong>Programación II</strong><small>Requiere Programación I</small></span><span>4 cr.</span></label></li>
      <li><label><input type="checkbox" value="3" checked><span><strong>Estadística</strong><small>Disponible en este ejemplo</small></span><span>3 cr.</span></label></li>
      <li><label><input type="checkbox" value="4"><span><strong>Álgebra lineal</strong><small>Disponible en este ejemplo</small></span><span>4 cr.</span></label></li>
    </ul>
    <p class="credit-total" role="status"><strong id="credits">7</strong> créditos seleccionados</p>`,
  horario: `
    <div class="schedule-controls">
      <button type="button" data-day-step="-1" aria-label="Día anterior">${icon('chevron')}</button>
      <strong id="schedule-day" aria-live="polite"></strong>
      <button type="button" data-day-step="1" aria-label="Día siguiente">${icon('chevron')}</button>
    </div>
    <ol class="schedule-list" id="schedule-list" aria-labelledby="schedule-day"></ol>`,
  focus: `
    <label class="focus-label" for="focus-course">Curso de ejemplo</label>
    <select id="focus-course"><option>Programación II</option><option>Estadística</option><option>Álgebra lineal</option></select>
    <div class="focus-clock" role="timer" aria-label="25 minutos restantes">25:00</div>
    <div class="focus-controls">
      <button type="button" class="primary-action" data-focus-action="toggle">Iniciar Focus</button>
      <button type="button" data-focus-action="reset">Reiniciar</button>
    </div>`,
  asistente: `
    <p class="app-caption">Elige una pregunta para ver una respuesta de ejemplo.</p>
    <div class="question-buttons">
      <button type="button" data-ask="carga" aria-pressed="false">¿Cómo reviso mi carga?</button>
      <button type="button" data-ask="ruta" aria-pressed="false">¿Cómo planifico mi próximo ciclo?</button>
    </div>
    <p class="sample-answer" role="status"></p>`,
};

class LyraDesktop extends HTMLElement {
  #root = this.attachShadow({ mode: 'open' });
  #app = null;
  #windows = new Set();
  #maximized = false;
  #day = 0;
  #clockTimer;

  connectedCallback() {
    if (!this.#root.firstChild) this.#setup();
    this.#updateClock();
    this.#clockTimer = window.setInterval(() => this.#updateClock(), 15000);
  }

  disconnectedCallback() {
    window.clearInterval(this.#clockTimer);
  }

  #setup() {
    this.#root.innerHTML = `
      <style>${desktopStyles}</style>
      <div class="desktop-stage" role="group" aria-label="Escritorio interactivo de Lyra">
        <img class="wallpaper" src="${wallpaperUrl}" alt="" width="1920" height="1080" fetchpriority="high">
        <div class="desktop-shortcuts" role="group" aria-label="Accesos del escritorio">${appButtons('shortcut', true)}</div>
        <section class="app-window" id="app-window" aria-labelledby="window-title" hidden>
          <header class="window-bar">
            <h3 id="window-title" tabindex="-1"></h3>
            <div class="window-actions">
              <button type="button" data-window="minimize" aria-label="Minimizar ventana" title="Minimizar">${icon('minimize')}</button>
              <button type="button" data-window="maximize" aria-label="Maximizar ventana" title="Maximizar">${icon('maximize')}</button>
              <button type="button" data-window="close" aria-label="Cerrar ventana" title="Cerrar">${icon('close')}</button>
            </div>
          </header>
          <div class="window-content">
            ${Object.entries(appContent).map(([key, content]) => `<div data-app-view="${key}" hidden>${content}</div>`).join('')}
          </div>
        </section>
        <section class="start-panel tray-panel" id="start-panel" aria-labelledby="start-title" hidden>
          <h3 id="start-title">Abrir una herramienta</h3>
          <div class="start-apps">${appButtons('start-app', true)}</div>
          <button type="button" class="start-notch" data-open-notch>${icon('notch')} Lyra Notch</button>
        </section>
        <section class="date-panel tray-panel" id="date-panel" aria-labelledby="long-date" hidden>
          <h3 id="long-date"></h3>
          <button type="button" data-open-app="horario">${icon('horario')} Ver horario</button>
        </section>
        <div class="taskbar" role="group" aria-label="Barra de tareas">
          <div class="taskbar-apps">
            <button type="button" class="start-toggle" data-tray="start" aria-controls="start-panel" aria-label="Inicio del escritorio" aria-expanded="false" title="Inicio">${icon('home')}</button>
            ${appButtons('task-app')}
          </div>
          <button type="button" class="task-clock" data-tray="date" aria-controls="date-panel" aria-expanded="false" title="Fecha y hora">
            <time id="clock-time"></time><span id="clock-date"></span>
          </button>
        </div>
        <slot name="notch"></slot>
      </div>`;

    this.#root.addEventListener('click', (event) => this.#handleClick(event));
    this.#root.addEventListener('change', (event) => this.#handleChange(event));
    this.#root.addEventListener('keydown', (event) => this.#handleKey(event));
    this.#renderSchedule();
  }

  #handleClick(event) {
    const button = event.target.closest('button');
    if (!button || button.getRootNode() !== this.#root) {
      if (event.target.matches('.wallpaper, .desktop-stage')) this.#closeTrays();
      return;
    }
    const { openApp, window: windowAction, tray, dayStep, focusAction, ask } = button.dataset;
    if (openApp) {
      if (button.matches('.task-app') && this.#app === openApp) this.#hideWindow('minimize');
      else this.openApp(openApp);
    } else if (windowAction === 'maximize') this.#toggleMaximize();
    else if (windowAction) this.#hideWindow(windowAction);
    else if (tray) this.#toggleTray(tray);
    else if (button.hasAttribute('data-open-notch')) this.#requestNotch(button);
    else if (dayStep) {
      this.#day = (this.#day + Number(dayStep) + days.length) % days.length;
      this.#renderSchedule();
    } else if (focusAction) this.#dispatchFocus(focusAction);
    else if (ask) {
      this.#root.querySelectorAll('[data-ask]').forEach((choice) => {
        choice.setAttribute('aria-pressed', String(choice === button));
      });
      const credits = this.#root.querySelector('#credits').textContent;
      const answer = ask === 'carga' ? `Tu plan de ejemplo suma ${credits} créditos. ${answers[ask]}` : answers[ask];
      this.#root.querySelector('.sample-answer').textContent = answer;
    }
  }

  #handleChange(event) {
    if (event.target.matches('.course-list input')) {
      const courses = [...this.#root.querySelectorAll('.course-list input:checked')];
      this.#root.querySelector('#credits').textContent = String(courses.reduce((total, item) => total + Number(item.value), 0));
    } else if (event.target.matches('#focus-course')) this.#dispatchFocus('course');
  }

  #handleKey(event) {
    if (event.key !== 'Escape' || event.defaultPrevented || event.target.getRootNode() !== this.#root) return;
    const openTray = this.#root.querySelector('[data-tray][aria-expanded="true"]');
    if (openTray) {
      event.preventDefault();
      this.#closeTrays();
      openTray.focus();
    } else if (this.#app) {
      event.preventDefault();
      this.#hideWindow('minimize');
    }
  }

  #toggleTray(name) {
    const toggle = this.#root.querySelector(`[data-tray="${name}"]`);
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    this.#closeTrays();
    if (!open) return;
    toggle.setAttribute('aria-expanded', 'true');
    const panel = this.#root.getElementById(toggle.getAttribute('aria-controls'));
    panel.hidden = false;
    panel.querySelector('button')?.focus({ preventScroll: true });
  }

  #closeTrays() {
    this.#root.querySelectorAll('[data-tray]').forEach((toggle) => {
      toggle.setAttribute('aria-expanded', 'false');
      this.#root.getElementById(toggle.getAttribute('aria-controls')).hidden = true;
    });
  }

  #requestNotch(button) {
    const notch = this.querySelector('lyra-notch-demo');
    if (!notch?.openApp) {
      button.hidden = true;
      this.#root.querySelector('.start-app').focus({ preventScroll: true });
      return;
    }
    this.#closeTrays();
    this.#root.querySelector('.start-toggle').focus({ preventScroll: true });
    notch.openApp('hoy', { focus: true });
  }

  openApp(name, { focus = true } = {}) {
    if (!Object.hasOwn(apps, name)) return false;
    const action = this.#windows.has(name) ? 'restore' : 'open';
    this.#closeTrays();
    this.querySelector('lyra-notch-demo')?.collapse();
    this.#windows.add(name);
    this.#app = name;
    const title = this.#root.querySelector('#window-title');
    title.textContent = apps[name].title;
    const box = this.#root.querySelector('.app-window');
    box.hidden = false;
    box.dataset.color = apps[name].color;
    this.#root.querySelectorAll('[data-app-view]').forEach((view) => {
      view.hidden = view.dataset.appView !== name;
    });
    this.#syncTaskbar();
    if (focus) title.focus({ preventScroll: true });
    this.#emitApp(name, action);
    return true;
  }

  #hideWindow(action) {
    const app = this.#app;
    if (!app) return;
    if (action === 'close') {
      this.#windows.delete(app);
      this.#setMaximized(false);
    }
    this.#app = null;
    this.#root.querySelector('.app-window').hidden = true;
    this.#syncTaskbar();
    this.#root.querySelector(`.task-app[data-open-app="${app}"]`).focus({ preventScroll: true });
    this.#emitApp(app, action);
  }

  #syncTaskbar() {
    this.#root.querySelectorAll('.task-app').forEach((button) => {
      const name = button.dataset.openApp;
      button.setAttribute('aria-pressed', String(this.#app === name));
      button.toggleAttribute('data-running', this.#windows.has(name));
    });
  }

  #toggleMaximize() {
    this.#setMaximized(!this.#maximized);
    this.#emitApp(this.#app, this.#maximized ? 'maximize' : 'resize');
  }

  #setMaximized(value) {
    this.#maximized = value;
    this.#root.querySelector('.app-window').toggleAttribute('data-maximized', value);
    const button = this.#root.querySelector('[data-window="maximize"]');
    button.setAttribute('aria-label', value ? 'Restaurar tamaño' : 'Maximizar ventana');
    button.title = value ? 'Restaurar tamaño' : 'Maximizar';
    button.innerHTML = icon(value ? 'restore' : 'maximize');
  }

  #emitApp(app, action) {
    this.dispatchEvent(new CustomEvent('lyra:desktop-app', {
      bubbles: true, composed: true, detail: { app, action },
    }));
  }

  #renderSchedule() {
    const [day, items] = days[this.#day];
    this.#root.querySelector('#schedule-day').textContent = day;
    this.#root.querySelector('#schedule-list').innerHTML = items.map(([time, title, place]) => `
      <li><time datetime="${time}">${time}</time><span><strong>${title}</strong><small>${place}</small></span></li>`).join('');
  }

  #updateClock() {
    const now = new Date();
    const time = this.#root.querySelector('#clock-time');
    time.textContent = timeFormat.format(now);
    time.dateTime = time.textContent;
    this.#root.querySelector('#clock-date').textContent = dateFormat.format(now);
    this.#root.querySelector('#long-date').textContent = longDateFormat.format(now);
  }

  #dispatchFocus(action) {
    this.dispatchEvent(new CustomEvent('lyra:desktop-focus-action', {
      bubbles: true, composed: true, detail: { action, course: this.#root.querySelector('#focus-course').value },
    }));
  }

  setFocusState({ running, seconds, display, course, phase }) {
    if (!this.#root.firstChild) return;
    const select = this.#root.querySelector('#focus-course');
    if (course && ![...select.options].some((option) => option.value === course)) {
      select.add(new Option(course));
    }
    if (course) select.value = course;
    select.disabled = running;
    const clock = this.#root.querySelector('.focus-clock');
    clock.textContent = display;
    clock.setAttribute('aria-label', `${Math.floor(seconds / 60)} minutos y ${seconds % 60} segundos restantes`);
    this.#root.querySelector('[data-focus-action="toggle"]').textContent = {
      idle: 'Iniciar Focus', running: 'Pausar Focus', paused: 'Continuar Focus', finished: 'Nuevo bloque',
    }[phase];
  }
}

customElements.define('lyra-desktop', LyraDesktop);
