export const tools = [
  ['media', 'Música', 'M5 19V6l14-3v13M5 19c0 2-4 2-4 0s4-2 4 0Zm14-3c0 2-4 2-4 0s4-2 4 0Z'],
  ['clipboard', 'Portapapeles', 'M8 4H5v17h14V4h-3M8 2h8v5H8zM8 12h8m-8 4h6'],
  ['focus', 'Focus', 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z'],
  ['weather', 'Clima', 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M19 5l-1 1M6 18l-1 1m12-7a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z'],
  ['stats', 'Rendimiento', 'M2 13h4l3-8 4 14 3-9 2 3h4'],
  ['capture', 'Captura', 'M3 6h4l2-3h6l2 3h4v14H3zM15 13a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'],
  ['devices', 'Dispositivos', 'M12 2v20l6-5L6 7m6-5 6 5L6 17']
];

export const DEFAULT_WIDGETS = Object.fromEntries(tools.map(([id]) => [id, id !== 'devices']));

export function widgetPreferences(saved) {
  return Object.fromEntries(Object.entries(DEFAULT_WIDGETS).map(([id, enabled]) =>
    [id, typeof saved?.[id] === 'boolean' ? saved[id] : enabled]));
}

export function addClip(history, text, id) {
  const trimmed = String(text ?? '').trim().slice(0, 16000);
  if (!trimmed) return history;
  return [{ id, text: trimmed }, ...history.filter(item => item.text !== trimmed)].slice(0, 30);
}

export function toolIcon(path) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '17');
  svg.setAttribute('height', '17');
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(svg.namespaceURI, 'path');
  line.setAttribute('d', path);
  line.setAttribute('fill', 'none');
  line.setAttribute('stroke', 'currentColor');
  line.setAttribute('stroke-width', '1.6');
  line.setAttribute('stroke-linecap', 'round');
  line.setAttribute('stroke-linejoin', 'round');
  svg.append(line);
  return svg;
}

const node = (tag, cls, text) => {
  const result = document.createElement(tag);
  if (cls) result.className = cls;
  if (text) result.textContent = text;
  return result;
};

function btn(text, action) {
  const item = node('button', 'btn-secondary', text);
  item.type = 'button';
  item.addEventListener('click', action);
  return item;
}

function caption(text = '') {
  const element = node('p', 'preview-tool-note', text);
  element.setAttribute('role', 'status');
  return element;
}

function card(title, ...children) {
  const result = node('section', 'preview-tool-card');
  result.append(node('h2', '', title), ...children);
  return result;
}

function field(label, element) {
  const wrapper = node('label', 'preview-tool-field', label);
  wrapper.append(element);
  return wrapper;
}

function fileUrl(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = node('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function music() {
  const audio = node('audio');
  audio.preload = 'metadata';
  const file = node('input');
  file.type = 'file';
  file.accept = 'audio/*';
  file.multiple = true;
  const title = node('h3', '', 'Sin reproducción');
  const note = caption('Abre audio de tu equipo. Los archivos permanecen en el navegador.');
  const progress = node('input');
  progress.type = 'range'; progress.min = '0'; progress.max = '100'; progress.value = '0'; progress.disabled = true;
  const volume = node('input');
  volume.type = 'range'; volume.min = '0'; volume.max = '100'; volume.value = '100';
  const time = node('div', 'preview-tool-note', '0:00 / 0:00');
  let queue = [];
  let index = 0;
  let url;
  const format = sec => Number.isFinite(sec) ? Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0') : '0:00';
  function play() {
    if (queue.length) void audio.play().catch(() => { note.textContent = 'No se pudo reproducir este archivo.'; });
  }
  function load(next, autoplay = false) {
    if (!queue.length) return;
    if (url) URL.revokeObjectURL(url);
    index = (next + queue.length) % queue.length;
    url = URL.createObjectURL(queue[index]);
    audio.src = url;
    title.textContent = queue[index].name;
    note.textContent = `Pista ${index + 1} de ${queue.length} · Volumen de este reproductor`;
    update();
    if (autoplay) play();
    if ('mediaSession' in navigator && typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({ title: queue[index].name, artist: 'Lyra' });
    }
  }
  const previous = btn('Anterior', () => load(index - 1, !audio.paused));
  const toggle = btn('Reproducir', () => audio.paused ? play() : audio.pause());
  const next = btn('Siguiente', () => load(index + 1, !audio.paused));
  function update() {
    toggle.textContent = audio.paused ? 'Reproducir' : 'Pausar';
    previous.disabled = next.disabled = queue.length < 2;
    toggle.disabled = !queue.length;
    progress.disabled = !Number.isFinite(audio.duration) || !audio.duration;
    progress.value = progress.disabled ? 0 : audio.currentTime / audio.duration * 100;
    time.textContent = `${format(audio.currentTime)} / ${format(audio.duration)}`;
  }
  file.addEventListener('change', () => {
    if (!file.files.length) return;
    queue = [...file.files];
    file.value = '';
    load(0);
  });
  progress.addEventListener('input', () => { if (!progress.disabled) audio.currentTime = Number(progress.value) * audio.duration / 100; });
  volume.addEventListener('input', () => { audio.volume = Number(volume.value) / 100; });
  for (const event of ['timeupdate', 'loadedmetadata', 'pause', 'play', 'emptied']) audio.addEventListener(event, update);
  audio.addEventListener('ended', () => { if (index < queue.length - 1) load(index + 1, true); });
  const controls = node('div', 'form-row'); controls.append(previous, toggle, next);
  update();
  return {
    element: card('Reproductor', title, note, field('Abrir archivos de audio', file), field('Posición', progress), time, controls, field('Volumen multimedia', volume), audio),
    disable() {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      if (url) URL.revokeObjectURL(url);
      url = undefined;
      queue = [];
      title.textContent = 'Sin reproducción';
      note.textContent = 'Abre audio de tu equipo. Los archivos permanecen en el navegador.';
      if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
      update();
    }
  };
}

function clipboard() {
  let items = [];
  const note = caption('Lyra mantiene únicamente el texto que añades aquí mientras esta pestaña esté abierta.');
  const entry = node('textarea', 'lyra-input');
  entry.rows = 2;
  entry.placeholder = 'Pega texto aquí';
  const filter = node('input', 'lyra-input');
  filter.type = 'search'; filter.placeholder = 'Buscar';
  const list = node('div', 'preview-tool-list');
  function render() {
    list.replaceChildren();
    const matching = items.filter(item => item.text.toLocaleLowerCase('es').includes(filter.value.trim().toLocaleLowerCase('es')));
    if (!matching.length) list.append(caption(items.length ? 'Sin coincidencias.' : 'No hay texto guardado.'));
    for (const item of matching) {
      const row = node('article', 'preview-clip');
      row.append(node('p', '', item.text),
        btn('Copiar', async () => {
          try { await navigator.clipboard.writeText(item.text); note.textContent = 'Texto copiado.'; }
          catch { note.textContent = 'El navegador no permitió copiar. Puedes seleccionar el texto.'; }
        }),
        btn('Quitar', () => { items = items.filter(saved => saved.id !== item.id); render(); }));
      list.append(row);
    }
  }
  function add(text) {
    items = addClip(items, text, crypto.randomUUID());
    entry.value = '';
    render();
  }
  filter.addEventListener('input', render);
  const actions = node('div', 'form-row');
  actions.append(btn('Guardar texto', () => add(entry.value)), btn('Leer portapapeles', async () => {
    try { add(await navigator.clipboard.readText()); }
    catch { note.textContent = 'Pega el texto manualmente si el navegador no concede acceso.'; }
  }), btn('Limpiar', () => { items = []; render(); }));
  render();
  return { element: card('Texto copiado', note, field('Texto', entry), actions, field('Buscar texto guardado', filter), list),
    disable() { items = []; entry.value = ''; filter.value = ''; render(); } };
}

const cities = {
  Lima: [-12.05, -77.04], Arequipa: [-16.40, -71.54], Cusco: [-13.52, -71.97], Trujillo: [-8.11, -79.03]
};
function describeWeather(code) {
  if (code === 0) return 'Despejado';
  if (code < 4) return 'Nubosidad';
  if (code < 50) return 'Niebla';
  if (code < 80) return 'Precipitación';
  return code < 95 ? 'Chubascos' : 'Tormenta';
}
function weather() {
  const city = node('select', 'lyra-select');
  for (const name of Object.keys(cities)) { const item = node('option', '', name); item.value = name; city.append(item); }
  const note = caption('Consulta el pronóstico para la ciudad que elijas.');
  const now = node('div', 'preview-weather-now');
  const hours = node('div', 'preview-weather-hours');
  let pending;
  async function load() {
    pending?.abort();
    const request = new AbortController();
    pending = request;
    const [latitude, longitude] = cities[city.value];
    const params = new URLSearchParams({
      latitude, longitude, current: 'temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m',
      hourly: 'temperature_2m,weather_code', forecast_hours: 24, timezone: 'America/Lima'
    });
    now.replaceChildren(); hours.replaceChildren(); note.textContent = 'Consultando el clima…';
    try {
      const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, { signal: request.signal });
      if (!response.ok) throw new Error();
      const forecast = await response.json();
      if (request.signal.aborted) return;
      const current = forecast.current;
      now.replaceChildren(node('strong', '', Math.round(current.temperature_2m) + '°'),
        node('span', '', `${describeWeather(current.weather_code)} · Humedad ${current.relative_humidity_2m}% · Viento ${current.wind_speed_10m} km/h`));
      for (const [i, hour] of forecast.hourly.time.entries()) {
        const item = node('div', 'preview-hour');
        item.append(node('small', '', hour.slice(11)), node('b', '', Math.round(forecast.hourly.temperature_2m[i]) + '°'),
          node('small', '', describeWeather(forecast.hourly.weather_code[i])));
        hours.append(item);
      }
      note.textContent = 'Pronóstico de Open-Meteo';
    } catch {
      if (!request.signal.aborted) note.textContent = 'El pronóstico no está disponible. Vuelve a intentarlo.';
    }
  }
  return { element: card('Clima', field('Ciudad', city), btn('Consultar', load), note, now, hours),
    disable() { pending?.abort(); now.replaceChildren(); hours.replaceChildren(); note.textContent = 'Consulta el pronóstico para la ciudad que elijas.'; } };
}

function stats() {
  const result = node('div', 'preview-stat-grid');
  const status = caption('Lecturas disponibles para esta pestaña. La CPU, el volumen y la RAM total del PC requieren Lyra para Windows.');
  async function sample() {
    const memory = performance.memory?.usedJSHeapSize;
    const estimate = await navigator.storage?.estimate?.().catch(() => null);
    const battery = await navigator.getBattery?.().catch(() => null);
    const values = [
      ['Red', navigator.onLine ? 'Con conexión' : 'Sin conexión'],
      ['CPU', navigator.hardwareConcurrency ? navigator.hardwareConcurrency + ' hilos lógicos' : 'Sin datos'],
      ['Memoria JS', Number.isFinite(memory) ? Math.round(memory / 1048576) + ' MB' : 'Sin datos'],
      ['Datos del sitio', estimate ? (estimate.usage / 1048576).toFixed(1) + ' MB' : 'Sin datos'],
      ['Batería', battery ? `${Math.round(battery.level * 100)}%${battery.charging ? ' · Cargando' : ''}` : 'Sin datos'],
      ['Pantalla', `${screen.width} × ${screen.height} px`]
    ];
    result.replaceChildren(...values.map(([name, value]) => {
      const item = node('div', 'preview-hour');
      item.append(node('small', '', name), node('b', '', value));
      return item;
    }));
  }
  return { element: card('Rendimiento', status, btn('Actualizar métricas', sample), result), enter: sample };
}

function capture() {
  const status = caption('Selecciona una pantalla, ventana o pestaña en el diálogo del navegador.');
  let stream;
  let recorder;
  let active = true;
  let generation = 0;
  async function share() {
    if (!navigator.mediaDevices?.getDisplayMedia) throw new Error();
    return navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
  }
  function release() {
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
  }
  const buttons = node('div', 'form-row');
  const snapshot = btn('Capturar imagen', async () => {
    const current = ++generation;
    snapshot.disabled = record.disabled = true;
    try {
      const selected = await share();
      if (current !== generation) { selected.getTracks().forEach(track => track.stop()); return; }
      stream = selected;
      const video = node('video'); video.muted = true; video.srcObject = stream;
      await video.play();
      if (current !== generation) return;
      const canvas = node('canvas'); canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      canvas.getContext('2d').drawImage(video, 0, 0);
      canvas.toBlob(blob => { if (blob && active && current === generation) fileUrl(blob, 'Lyra-captura.png'); });
      status.textContent = 'Captura preparada.';
    } catch { if (current === generation) status.textContent = 'El navegador no concedió la captura o se canceló.'; }
    finally { if (current === generation) { release(); snapshot.disabled = record.disabled = false; } }
  });
  const record = btn('Grabar pantalla', async () => {
    const current = ++generation;
    record.disabled = snapshot.disabled = true;
    try {
      const selected = await share();
      if (current !== generation) { selected.getTracks().forEach(track => track.stop()); return; }
      stream = selected;
      const chunks = [];
      const session = new MediaRecorder(selected);
      recorder = session;
      session.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      session.onstop = () => {
        if (chunks.length && active && current === generation) {
          const type = session.mimeType || chunks[0].type;
          fileUrl(new Blob(chunks, { type }), type.includes('mp4') ? 'Lyra-grabación.mp4' : 'Lyra-grabación.webm');
        }
        if (current !== generation) return;
        release(); stop.disabled = true; snapshot.disabled = record.disabled = false;
        recorder = undefined;
        status.textContent = 'Grabación detenida.';
      };
      selected.getVideoTracks()[0].addEventListener('ended', () => { if (session.state === 'recording') session.stop(); });
      session.start(1000);
      stop.disabled = false;
      status.textContent = 'Grabando pantalla sin audio.';
    } catch {
      if (current !== generation) return;
      release(); record.disabled = snapshot.disabled = false;
      status.textContent = 'El navegador no concedió la grabación o se canceló.';
    }
  });
  const stop = btn('Detener', () => { if (recorder?.state === 'recording') recorder.stop(); });
  stop.disabled = true;
  buttons.append(snapshot, record, stop);
  return { element: card('Captura y grabación', status, buttons),
    enter() { active = true; },
    disable() {
      generation++; active = false;
      if (recorder?.state === 'recording') recorder.stop();
      release(); recorder = undefined;
      record.disabled = snapshot.disabled = false; stop.disabled = true;
      status.textContent = 'Selecciona una pantalla, ventana o pestaña.';
    } };
}

function devices() {
  let device;
  let generation = 0;
  const note = caption('Puedes consultar la batería de un dispositivo Bluetooth compatible.');
  return {
    element: card('Dispositivos', note, btn('Elegir dispositivo Bluetooth', async () => {
      const current = ++generation;
      if (!navigator.bluetooth) { note.textContent = 'El navegador no ofrece Web Bluetooth en esta plataforma.'; return; }
      device?.gatt?.disconnect();
      try {
        const selected = await navigator.bluetooth.requestDevice({ filters: [{ services: ['battery_service'] }] });
        if (current !== generation) return;
        device = selected;
        const server = await selected.gatt.connect();
        if (current !== generation) { server.disconnect(); return; }
        const service = await server.getPrimaryService('battery_service');
        const battery = await service.getCharacteristic('battery_level');
        const value = await battery.readValue();
        if (current === generation) note.textContent = `${selected.name || 'Dispositivo'} · Batería ${value.getUint8(0)}%`;
      } catch { if (current === generation) note.textContent = 'No se pudo leer la batería o se canceló la selección.'; }
    }), btn('Desconectar', () => {
      generation++; device?.gatt?.disconnect(); device = undefined; note.textContent = 'Dispositivo desconectado.';
    })),
    disable() { generation++; device?.gatt?.disconnect(); device = undefined; }
  };
}

export function createToolPanel() {
  const panel = node('section', 'tab-panel hidden');
  panel.id = 'tab-herramientas';
  const heading = node('h1', 'panel-title', 'Herramientas');
  const bar = node('nav', 'preview-tool-nav');
  bar.setAttribute('aria-label', 'Herramientas de Lyra');
  const content = node('div', 'preview-tool-content');
  panel.append(heading, bar, content);
  const modules = new Map();
  const factories = { media: music, clipboard, weather, stats, capture, devices };
  let current = 'media';
  let enabled = DEFAULT_WIDGETS;

  function open(id, fromButton) {
    if (!enabled[id]) return;
    if (id === 'focus') { window.switchTab('focus'); return; }
    current = id;
    if (!modules.has(id)) modules.set(id, factories[id]());
    const selected = modules.get(id);
    content.replaceChildren(selected.element);
    selected.enter?.();
    for (const control of bar.querySelectorAll('button'))
      control.setAttribute('aria-pressed', String(control.dataset.tool === id));
    if (fromButton) window.applyL2Dims?.();
  }

  function configure(widgets) {
    enabled = widgets;
    for (const [id, instance] of modules) if (!enabled[id]) instance.disable?.();
    bar.replaceChildren();
    for (const [id, label, path] of tools) {
      if (!enabled[id]) continue;
      const control = btn('', () => open(id, true));
      control.dataset.tool = id;
      control.setAttribute('aria-pressed', 'false');
      control.append(toolIcon(path), node('span', '', label));
      bar.append(control);
    }
    const next = enabled[current] ? current : tools.find(([id]) => id !== 'focus' && enabled[id])?.[0];
    if (next && !panel.classList.contains('hidden')) open(next);
    else if (!next) content.replaceChildren(caption(enabled.focus ? 'Abre Focus desde esta barra.' : 'Activa una herramienta en Ajustes → Módulos.'));
  }

  return { panel, configure, enter: () => configure(enabled) };
}
