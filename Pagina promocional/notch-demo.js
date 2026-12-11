const channel = 'lyra:notch-demo';
let frameDocument;

function loadFrameDocument() {
  frameDocument ??= Promise.all([
    import('./notch-preview.html?raw'),
    import('./notch-preview.css?raw'),
    import('./notch-core.js?raw'),
    import('./notch-cat.js?raw'),
    import('./notch-panels.js?raw'),
    import('./notch-actions.js?raw'),
    import('./notch-tools.js?raw'),
    import('./notch-frame.js?raw'),
  ]).then((modules) => {
    const [source, styles, core, cat, panels, actions, tools, bridge] = modules.map((module) => module.default);
    const scriptTag = (code) => '<script>' + code + '</script>';
    return source
      .replace('<!-- LYRA_DEMO_STYLE -->', () => '<style>' + styles + '</style>')
      .replace('<!-- LYRA_DEMO_RUNTIME -->', () => scriptTag(core + cat + panels + actions))
      .replace('<!-- LYRA_DEMO_TOOLS -->', () => scriptTag(tools))
      .replace('<!-- LYRA_DEMO_BRIDGE -->', () => scriptTag(bridge));
  }).catch((error) => {
    frameDocument = undefined;
    throw error;
  });
  return frameDocument;
}

class LyraNotchDemo extends HTMLElement {
  #frame = document.createElement('iframe');
  #status = document.createElement('span');
  #ready = false;
  #pending = [];
  #events;

  constructor() {
    super();
    const shadow = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host { position: absolute; inset: 0; display: block; pointer-events: none; }
      .status {
        position: absolute;
        top: 0;
        left: 50%;
        transform: translateX(-50%);
        padding: 7px 12px;
        border-radius: 0 0 12px 12px;
        background: #09090b;
        color: #f5f5f7;
        font: 500 12px/1.35 system-ui, sans-serif;
        text-align: center;
      }
      iframe {
        position: absolute;
        inset: 0;
        display: block;
        width: 100%;
        height: 100%;
        border: 0;
        background: transparent;
        pointer-events: auto;
        clip-path: inset(0 calc(50% - 130px) calc(100% - 50px));
      }
    `;
    this.#frame.title = 'Lyra Notch interactivo con Cat v2';
    this.#frame.setAttribute('sandbox', 'allow-scripts allow-forms allow-downloads');
    this.#status.className = 'status';
    this.#status.setAttribute('role', 'status');
    shadow.append(style, this.#frame, this.#status);
  }

  connectedCallback() {
    this.#events = new AbortController();
    window.addEventListener('message', (event) => this.#receive(event), { signal: this.#events.signal });
    this.#mount(this.#events.signal);
  }

  async #mount(signal) {
    this.#status.hidden = false;
    this.#status.textContent = 'Cargando Lyra Notch…';
    try {
      const source = await loadFrameDocument();
      if (!signal.aborted) this.#frame.srcdoc = source;
    } catch {
      if (!signal.aborted) this.#status.textContent = 'Lyra Notch no se pudo cargar.';
    }
  }

  disconnectedCallback() {
    this.#events.abort();
    this.#ready = false;
    this.#pending = [];
  }

  #send(action, value) {
    if (!this.#ready) {
      this.#pending.push([action, value]);
      return;
    }
    this.#frame.contentWindow.postMessage({ channel, action, value }, '*');
  }

  #dispatch(name, detail) {
    this.dispatchEvent(new CustomEvent('lyra:notch-' + name, { detail, bubbles: true, composed: true }));
  }

  #receive(event) {
    const message = event.data;
    if (event.source !== this.#frame.contentWindow || message?.channel !== channel) return;
    const { action, value } = message;
    if (action === 'ready') {
      this.#ready = true;
      this.#status.hidden = true;
      for (const [command, data] of this.#pending.splice(0)) this.#send(command, data);
      this.#dispatch('ready');
    } else if (action === 'bounds' && Array.isArray(value) && value.length === 4 && value.every(Number.isFinite)) {
      this.#frame.style.clipPath = 'inset(' + value.map((edge) => Math.max(0, edge) + 'px').join(' ') + ')';
    } else if (action === 'focus' || action === 'state' || action === 'cat-frame') {
      this.#dispatch(action, value);
    }
  }

  openApp(app, { focus = false } = {}) { this.#send('open-app', { app, focus }); }
  setNotchState(state) { this.#send('state', state); }
  collapse() { this.setNotchState('compact'); }
  setAppearance(appearance) { this.#send('appearance', appearance); }
  setFocusCourse(course) { this.#send('focus-course', course); }
  focusAction(action) { this.#send('focus-action', action); }
  previewCat(id, { mirror = false } = {}) { this.#send('cat', { id, mirror }); }
}

if (!customElements.get('lyra-notch-demo')) customElements.define('lyra-notch-demo', LyraNotchDemo);
