const gear = 'M4 7h16M4 12h16M4 17h16M8 5v4m8 1v4m-5 1v4';
export const tools = [
  ['quick', 'Configuración', gear],
  ['media', 'Música', 'M5 19V6l14-3v13M5 19c0 2-4 2-4 0s4-2 4 0Zm14-3c0 2-4 2-4 0s4-2 4 0Z'],
  ['clipboard', 'Portapapeles', 'M8 4H5v17h14V4h-3M8 2h8v5H8zM8 12h8m-8 4h6'],
  ['weather', 'Clima', 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M19 5l-1 1M6 18l-1 1m12-7a5 5 0 1 1-10 0 5 5 0 1 1 10 0Z'],
  ['stats', 'Rendimiento', 'M2 13h4l3-8 4 14 3-9 2 3h4'],
  ['capture', 'Captura', 'M3 6h4l2-3h6l2 3h4v14H3zM15 13a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'],
];

export const DEFAULT_WIDGETS = Object.fromEntries(tools.map(([id]) => [id, true]));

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
  for (const event of ['timeupdate', 'loadedmetadata', 'pause', 'play', 'emptied']) audio.addEventListener(event, update);
  audio.addEventListener('ended', () => { if (index < queue.length - 1) load(index + 1, true); });
  const controls = node('div', 'form-row'); controls.append(previous, toggle, next);
  update();
  return {
    element: card('Reproductor', title, note, field('Abrir archivos de audio', file), field('Posición', progress), time, controls, audio),
    setAudio(volume, muted) { audio.volume = volume / 100; audio.muted = muted; },
    optimize() { this.disable(); },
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

function clipboard(native) {
  let items = [];
  let watching = false;
  let session = 0;
  const note = caption(native ? 'Activa el historial para recoger texto e imágenes mientras Lyra esté abierto.' :
    'Pega texto o una imagen aquí, o lee el portapapeles con el permiso del navegador.');
  const entry = node('textarea', 'lyra-input');
  entry.rows = 2;
  entry.placeholder = 'Pega texto o una imagen aquí';
  const filter = node('input', 'lyra-input');
  filter.type = 'search'; filter.placeholder = 'Buscar';
  const list = node('div', 'preview-tool-list');
  const revoke = item => { if (item.url) URL.revokeObjectURL(item.url); };
  function remove(id) {
    const item = items.find(saved => saved.id === id);
    if (item) revoke(item);
    items = items.filter(saved => saved.id !== id);
    render();
  }
  function clear() {
    items.forEach(revoke);
    items = [];
    render();
  }
  function trimHistory() {
    let count = 0;
    let bytes = 0;
    items = items.filter((item, index) => {
      if (item.blob) { count++; bytes += item.blob.size; }
      const keep = index < 30 && count <= 8 && bytes <= 12 * 1024 * 1024;
      if (!keep) revoke(item);
      return keep;
    });
  }
  async function copy(item) {
    try {
      if (native && item.text) await native.invoke('clipboard-write', { text: item.text });
      else if (native && item.blob) {
        const data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.onerror = reject;
          reader.readAsDataURL(item.blob);
        });
        await native.invoke('clipboard-write', { png: data });
      } else if (item.blob) await navigator.clipboard.write([new ClipboardItem({ [item.blob.type]: item.blob })]);
      else await navigator.clipboard.writeText(item.text);
      note.textContent = 'Copiado al portapapeles.';
    } catch { note.textContent = 'No se pudo copiar este elemento.'; }
  }
  function render() {
    list.replaceChildren();
    const query = filter.value.trim().toLocaleLowerCase('es');
    const matching = items.filter(item => (item.text || 'imagen').toLocaleLowerCase('es').includes(query));
    if (!matching.length) list.append(caption(items.length ? 'Sin coincidencias.' : 'Historial vacío.'));
    for (const item of matching) {
      const row = node('article', 'preview-clip');
      const preview = item.url ? node('img') : node('p', '', item.text);
      if (item.url) { preview.src = item.url; preview.alt = 'Imagen copiada'; }
      row.append(preview, btn('Copiar', () => void copy(item)), btn('Quitar', () => remove(item.id)));
      list.append(row);
    }
  }
  function addText(text) {
    const previous = items;
    items = addClip(items, text, crypto.randomUUID());
    for (const item of previous) if (!items.includes(item)) revoke(item);
    entry.value = '';
    render();
  }
  function addImage(blob, signature) {
    if (!blob || blob.size === 0 || blob.size > 3 * 1024 * 1024) {
      note.textContent = 'El historial admite imágenes de hasta 3 MB.';
      return;
    }
    const existing = signature && items.find(item => item.signature === signature);
    if (existing) items = [existing, ...items.filter(item => item !== existing)];
    else items.unshift({ id: crypto.randomUUID(), blob, signature, url: URL.createObjectURL(blob) });
    trimHistory();
    render();
  }
  function receive(data) {
    if (!data || !watching) return;
    if (data.text) addText(data.text);
    if (data.png) {
      const bytes = Uint8Array.from(atob(data.png), value => value.charCodeAt(0));
      addImage(new Blob([bytes], { type: 'image/png' }), data.signature);
    }
  }
  async function watch(next) {
    const attempt = ++session;
    watching = next;
    watchButton.setAttribute('aria-pressed', String(next));
    watchButton.textContent = next ? 'Detener historial' : 'Activar historial';
    try {
      const latest = await native.invoke('clipboard-watch', { enabled: next });
      if (attempt !== session) return;
      receive(latest);
      note.textContent = next ? 'Historial activo. Lyra guarda los elementos en memoria.' : 'Historial detenido.';
    } catch (error) {
      if (attempt !== session) return;
      watching = false;
      watchButton.setAttribute('aria-pressed', 'false');
      watchButton.textContent = 'Activar historial';
      note.textContent = error.message;
    }
  }
  const watchButton = native ? btn('Activar historial', () => void watch(!watching)) : undefined;
  if (native) native.clipboard(receive);
  entry.addEventListener('paste', event => {
    const image = [...(event.clipboardData?.files || [])].find(file => file.type.startsWith('image/'));
    if (image) { event.preventDefault(); addImage(image); }
  });
  filter.addEventListener('input', render);
  const actions = node('div', 'form-row');
  if (watchButton) actions.append(watchButton);
  actions.append(btn('Guardar texto', () => addText(entry.value)));
  if (!native) actions.append(btn('Leer portapapeles', async () => {
    try {
      if (!navigator.clipboard.read) { addText(await navigator.clipboard.readText()); return; }
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find(type => type.startsWith('image/'));
        if (type) addImage(await item.getType(type));
        else if (item.types.includes('text/plain')) addText(await (await item.getType('text/plain')).text());
      }
    } catch { note.textContent = 'Pega el contenido si el navegador no concede acceso.'; }
  }));
  actions.append(btn('Limpiar', clear));
  render();
  return { element: card('Portapapeles', note, field('Texto o imagen', entry), actions, field('Buscar en el historial', filter), list),
    disable() { if (watching) void watch(false); clear(); entry.value = ''; filter.value = ''; } };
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

function quickSettings(settings) {
  const { native } = settings;
  const status = caption(native ? '' : 'Volumen y silencio controlan el reproductor de Lyra. El brillo del equipo está disponible en Windows.');
  const toggles = node('div', 'notch-tool-toggles');
  const sliders = node('div', 'notch-tool-sliders');
  const mute = btn('Silencio', async () => {
    try {
      if (native) updateVolume(await native.invoke('volume', { mute: true }));
      else { settings.setAudio(settings.volume, !settings.muted); updateVolume(); }
    } catch (error) { status.textContent = error.message; }
  });
  const theme = btn('Modo oscuro', () => {
    settings.setDark(!settings.dark);
    theme.setAttribute('aria-pressed', String(settings.dark));
  });
  const quiet = btn('No molestar', () => {
    settings.setQuiet(!settings.quiet);
    quiet.setAttribute('aria-pressed', String(settings.quiet));
    status.textContent = settings.quiet ? 'Avisos y sonidos de Lyra en silencio.' : 'Avisos de Lyra activos.';
  });
  theme.setAttribute('aria-pressed', String(settings.dark));
  quiet.setAttribute('aria-pressed', String(settings.quiet));
  toggles.append(mute, theme, quiet);
  if (native) {
    toggles.append(btn('Notificaciones de Windows', () => void native.invoke('notification-settings').catch(error => { status.textContent = error.message; })));
  }
  function range(label, change) {
    const input = node('input');
    input.type = 'range'; input.min = '0'; input.max = '100'; input.disabled = true;
    const output = node('output', '', '—');
    input.setAttribute('aria-label', label);
    const row = field(label, input);
    row.append(output);
    input.addEventListener('input', () => { output.textContent = input.value + '%'; });
    input.addEventListener('change', async () => {
      try { await change(Number(input.value)); }
      catch (error) { status.textContent = error.message; }
    });
    sliders.append(row);
    return { input, update(level) {
      input.disabled = false;
      input.value = level;
      output.textContent = level + '%';
    } };
  }
  const brightness = range('Luz', async level => brightness.update((await native.invoke('brightness', { level })).level));
  const volume = range('Volumen', async level => {
    if (native) updateVolume(await native.invoke('volume', { level }));
    else { settings.setAudio(level); updateVolume(); }
  });
  function updateVolume(data) {
    const audio = data ?? { level: settings.volume, muted: settings.muted };
    volume.update(audio.level);
    mute.setAttribute('aria-pressed', String(audio.muted));
  }
  async function enter() {
    if (!native) { updateVolume(); return; }
    await Promise.all([
      native.invoke('volume').then(updateVolume).catch(() => { mute.disabled = true; }),
      native.invoke('brightness').then(value => brightness.update(value.level)).catch(() => {
        status.textContent = 'El brillo no se puede ajustar desde esta pantalla.';
      })
    ]);
  }
  return { element: card('Configuración', toggles, sliders, status), enter };
}

function stats(native, optimize) {
  const result = node('div', 'preview-stat-grid');
  const status = caption(native ? '' : 'El navegador ofrece datos de esta pestaña. Las métricas del equipo se leen en Windows.');
  let timer;
  let inFlight = false;
  let optimized = false;
  const mb = value => value == null ? '—' : (value / 1024).toFixed(1) + ' GB';
  const number = (value, unit) => value == null ? '—' : value + unit;
  async function sample() {
    if (inFlight) return;
    inFlight = true;
    try {
      let values;
      if (native) {
        const data = await native.invoke('stats');
        const minutes = Math.floor((data.uptimeSeconds || 0) / 60);
        values = [
          ['CPU', number(data.cpu, '%'), data.cpu],
          ['Memoria', mb(data.ramUsedMb), data.ramTotalMb ? data.ramUsedMb / data.ramTotalMb * 100 : null, 'de ' + mb(data.ramTotalMb)],
          ['Red', '↓ ' + number(data.downloadKb, ' KB/s'), null, '↑ ' + number(data.uploadKb, ' KB/s')],
          ['Almacenamiento', number(data.diskFreeGb, ' GB libres'), data.diskTotalGb ? (1 - data.diskFreeGb / data.diskTotalGb) * 100 : null, 'de ' + number(data.diskTotalGb, ' GB')],
          ['Batería', number(data.battery, '%'), data.battery, data.battery == null ? '' : data.charging ? 'Conectada' : 'Usando batería'],
          ['Tiempo activo', `${Math.floor(minutes / 60)} h ${minutes % 60} min`]
        ];
      } else {
        const memory = performance.memory?.usedJSHeapSize;
        const estimate = await navigator.storage?.estimate?.().catch(() => null);
        const battery = await navigator.getBattery?.().catch(() => null);
        values = [
          ['CPU', '—'],
          ['Memoria', Number.isFinite(memory) ? Math.round(memory / 1048576) + ' MB de JavaScript' : '—'],
          ['Red', navigator.onLine ? 'Con conexión' : 'Sin conexión'],
          ['Almacenamiento', estimate ? (estimate.usage / 1048576).toFixed(1) + ' MB del sitio' : '—'],
          ['Batería', battery ? Math.round(battery.level * 100) + '%' : '—', battery && battery.level * 100],
          ['Tiempo activo', '—']
        ];
      }
      result.replaceChildren(...values.map(([name, value, percentage, detail]) => {
        const item = node('div', 'notch-stat');
        item.append(node('small', '', name), node('b', '', value));
        if (Number.isFinite(percentage)) {
          const bar = node('progress');
          bar.max = 100;
          bar.value = percentage;
          bar.setAttribute('aria-label', name);
          item.append(bar);
        }
        if (detail) item.append(node('small', '', detail));
        return item;
      }));
    } catch {
      status.textContent = 'No se pudieron consultar las métricas.';
    } finally { inFlight = false; }
  }
  const leave = () => clearInterval(timer);
  function enter() {
    leave();
    void sample();
    if (native && !optimized) timer = setInterval(sample, 3000);
  }
  const clean = btn('Optimizar memoria', async () => {
    optimized = true;
    leave();
    try {
      status.textContent = await optimize();
      void sample();
    } catch {
      status.textContent = 'No se pudo liberar la memoria de Lyra.';
    }
  });
  const actions = node('div', 'form-row');
  actions.append(clean, btn('Actualizar métricas', sample));
  return { element: card('Rendimiento', result, actions, status), enter, leave, disable: leave };
}

function capture() {
  const status = caption('Elige qué compartir en el diálogo de captura.');
  const stage = node('div', 'notch-crop-stage');
  const samples = node('div', 'notch-capture-grid');
  const screenshot = node('div', 'notch-capture-actions');
  const recording = node('div', 'notch-capture-actions');
  const audioOptions = node('div', 'form-row');
  const system = node('input');
  const microphone = node('input');
  system.type = microphone.type = 'checkbox';
  const selectionButtons = [];
  let session;

  function release(current) {
    current.cancelCrop?.();
    cancelAnimationFrame(current.frame);
    for (const stream of current.streams) stream.getTracks().forEach(track => track.stop());
    if (current.audio) void current.audio.close().catch(() => {});
    stage.replaceChildren();
    if (session === current) session = undefined;
    for (const action of selectionButtons) action.disabled = false;
    stop.disabled = true;
  }

  function streamFor(current, promise) {
    return promise.then(stream => {
      if (session !== current) {
        stream.getTracks().forEach(track => track.stop());
        throw new Error('Captura cancelada.');
      }
      current.streams.push(stream);
      return stream;
    });
  }

  function region(video, current) {
    return new Promise((resolve, reject) => {
      const preview = node('canvas');
      preview.width = video.videoWidth;
      preview.height = video.videoHeight;
      preview.getContext('2d').drawImage(video, 0, 0);
      const surface = node('div', 'notch-crop-surface');
      const outline = node('div', 'notch-crop-outline');
      const note = caption('Arrastra sobre la vista para elegir un área.');
      const confirm = btn('Usar área', () => {
        current.cancelCrop = undefined;
        stage.replaceChildren();
        resolve(bounds);
      });
      confirm.disabled = true;
      const cancel = btn('Cancelar', () => reject(new Error('Área cancelada.')));
      current.cancelCrop = () => reject(new Error('Captura cancelada.'));
      surface.append(preview, outline);
      stage.append(note, surface, confirm, cancel);
      surface.scrollIntoView({ block: 'nearest' });
      let start;
      let bounds;
      const point = event => {
        const box = preview.getBoundingClientRect();
        return {
          x: Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)),
          y: Math.min(1, Math.max(0, (event.clientY - box.top) / box.height))
        };
      };
      const move = event => {
        if (!start) return;
        const end = point(event);
        const x = Math.min(start.x, end.x), y = Math.min(start.y, end.y);
        const w = Math.abs(start.x - end.x), h = Math.abs(start.y - end.y);
        const [width, height] = [preview.width, preview.height];
        bounds = { x: Math.floor(x * width), y: Math.floor(y * height), w: Math.floor(w * width), h: Math.floor(h * height) };
        confirm.disabled = bounds.w < 8 || bounds.h < 8;
        Object.assign(outline.style, { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: h * 100 + '%' });
      };
      surface.onpointerdown = event => { start = point(event); surface.setPointerCapture(event.pointerId); move(event); };
      surface.onpointermove = move;
      surface.onpointerup = event => { move(event); start = undefined; };
      surface.onpointercancel = () => { start = undefined; };
    });
  }

  function recordTracks(current, display, mic, video, crop) {
    let videoTrack = display.getVideoTracks()[0];
    if (crop) {
      const canvas = node('canvas');
      canvas.width = crop.w;
      canvas.height = crop.h;
      const context = canvas.getContext('2d', { alpha: false });
      const draw = () => {
        context.drawImage(video, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
        current.frame = requestAnimationFrame(draw);
      };
      draw();
      const cropped = canvas.captureStream(30);
      current.streams.push(cropped);
      videoTrack = cropped.getVideoTracks()[0];
    }
    const inputs = [display, mic].filter(stream => stream?.getAudioTracks().length);
    if (inputs.length < 2) return [videoTrack, ...(inputs[0]?.getAudioTracks() || [])];
    current.audio = new AudioContext();
    const mix = current.audio.createMediaStreamDestination();
    for (const source of inputs) current.audio.createMediaStreamSource(source).connect(mix);
    void current.audio.resume().catch(() => {});
    current.streams.push(mix.stream);
    return [videoTrack, ...mix.stream.getAudioTracks()];
  }

  async function run(grab, area) {
    if (session) return;
    const media = navigator.mediaDevices;
    if (!media?.getDisplayMedia || (!grab && typeof MediaRecorder === 'undefined')) {
      status.textContent = 'Este navegador no ofrece la captura solicitada.';
      return;
    }
    const current = { streams: [] };
    session = current;
    for (const action of selectionButtons) action.disabled = true;
    status.textContent = area ? 'Selecciona el origen del área.' : 'Selecciona una pantalla completa.';
    const wantSystem = !grab && system.checked;
    const wantMic = !grab && microphone.checked;
    try {
      const displayRequest = streamFor(current, media.getDisplayMedia({
        video: { displaySurface: 'monitor', frameRate: { ideal: 30, max: 30 } },
        audio: wantSystem, systemAudio: wantSystem ? 'include' : 'exclude'
      }));
      const micRequest = wantMic ? streamFor(current, media.getUserMedia({ audio: true })) : Promise.resolve(null);
      const [display, mic] = await Promise.all([displayRequest, micRequest]);
      const track = display.getVideoTracks()[0];
      const selected = track.getSettings().displaySurface;
      if (!area && selected && selected !== 'monitor') throw new Error('Selecciona una pantalla completa en el diálogo.');
      track.addEventListener('ended', () => {
        if (current.recorder?.state === 'recording') current.recorder.stop();
        else if (session === current) release(current);
      });
      let video, crop;
      if (grab || area) {
        video = node('video');
        video.muted = true;
        video.srcObject = display;
        await video.play();
        if (area) crop = await region(video, current);
      }
      if (session !== current) return;
      if (grab) {
        const { x, y, w, h } = crop || { x: 0, y: 0, w: video.videoWidth, h: video.videoHeight };
        const canvas = node('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(video, x, y, w, h, 0, 0, w, h);
        canvas.toBlob(blob => { if (blob) fileUrl(blob, 'Lyra-captura.png'); });
        status.textContent = 'Captura preparada.';
        release(current);
        return;
      }
      const recorder = new MediaRecorder(new MediaStream(recordTracks(current, display, mic, video, crop)));
      current.recorder = recorder;
      const chunks = [];
      let totalBytes = 0;
      let limitReached = false;
      recorder.ondataavailable = event => {
        if (event.data.size) { chunks.push(event.data); totalBytes += event.data.size; }
        if (totalBytes >= 200 * 1024 * 1024 && recorder.state === 'recording') {
          limitReached = true;
          recorder.stop();
        }
      };
      recorder.onstop = () => {
        if (chunks.length) {
          const type = recorder.mimeType || chunks[0].type;
          fileUrl(new Blob(chunks, { type }), type.includes('mp4') ? 'Lyra-grabacion.mp4' : 'Lyra-grabacion.webm');
        }
        if (session === current) release(current);
        status.textContent = limitReached ? 'Grabación guardada al alcanzar el límite de 200 MB.' : 'Grabación preparada.';
      };
      recorder.onerror = () => {
        if (session === current) release(current);
        status.textContent = 'La grabación se interrumpió.';
      };
      recorder.start(1000);
      stop.disabled = false;
      status.textContent = wantSystem && !display.getAudioTracks().length ?
        'Grabando. El origen elegido no compartió audio del sistema.' : 'Grabando pantalla.';
    } catch (error) {
      if (session !== current) return;
      status.textContent = error.name === 'Error' ? error.message : 'No se concedió el acceso o se canceló la captura.';
      release(current);
    }
  }

  const stop = btn('Detener grabación', () => { if (session?.recorder?.state === 'recording') session.recorder.stop(); });
  stop.disabled = true;
  for (const [parent, grab] of [[screenshot, true], [recording, false]]) {
    parent.append(node('h3', '', grab ? 'Captura de pantalla' : 'Grabación de pantalla'));
    const actions = node('div', 'form-row');
    for (const [label, area] of [['Pantalla completa', false], ['Área', true]]) {
      const button = btn(label, () => void run(grab, area));
      actions.append(button);
      selectionButtons.push(button);
    }
    parent.append(actions);
  }
  audioOptions.append(field('Sonido del sistema', system), field('Micrófono', microphone));
  recording.append(audioOptions, stop);
  samples.append(screenshot, recording);
  return { element: card('Captura', samples, status, stage), disable() {
    if (session?.recorder?.state === 'recording') session.recorder.stop();
    else if (session) release(session);
  } };
}

export function mountNotchToolbar({ native, onShutdown, widgets = DEFAULT_WIDGETS } = {}) {
  const root = document.documentElement;
  root.classList.add('notch-top-navigation');
  const header = document.querySelector('.level2-topbar');
  const left = header.querySelector('.topbar-left');
  const right = header.querySelector('.level2-top-controls');
  const strip = node('div', 'notch-toolbar-strip');
  const main = node('nav', 'notch-primary-nav');
  main.setAttribute('aria-label', 'Secciones principales');
  const extra = node('nav', 'notch-extra-nav');
  extra.id = 'notchExtras';
  extra.setAttribute('aria-label', 'Herramientas de Lyra');
  extra.hidden = true;
  extra.addEventListener('wheel', event => {
    if (event.ctrlKey || event.deltaX || !event.deltaY) return;
    const maxScroll = extra.scrollWidth - extra.clientWidth;
    if (!maxScroll || (event.deltaY < 0 && extra.scrollLeft <= 0) ||
        (event.deltaY > 0 && extra.scrollLeft >= maxScroll - 1)) return;
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? extra.clientWidth : 1;
    extra.scrollLeft += event.deltaY * scale;
    event.preventDefault();
  }, { passive: false });
  let dark = true;
  let quiet = false;
  let eco = false;
  let playbackVolume = 100;
  let muted = false;
  try {
    const saved = JSON.parse(localStorage.getItem('lyra_notch_quick_settings') || '{}');
    dark = saved.dark !== false;
    quiet = saved.quiet === true;
  } catch { /* Settings remain available for this session. */ }
  function updateAppearance() {
    root.classList.toggle('notch-light', !dark);
    try { localStorage.setItem('lyra_notch_quick_settings', JSON.stringify({ dark, quiet })); }
    catch { /* Settings remain available for this session. */ }
  }
  updateAppearance();

  const panel = node('section', 'tab-panel hidden');
  panel.id = 'tab-herramientas';
  document.querySelector('.notch-main').append(panel);
  const modules = new Map();
  let current = 'quick';
  let enabled = widgets;

  async function optimize() {
    eco = true;
    modules.get('media')?.optimize?.();
    modules.get('weather')?.disable?.();
    document.body.classList.add('notch-eco');
    await native?.optimize?.();
    return native ? 'Lyra redujo las tareas en segundo plano y solicitó liberar su memoria.' :
      'Lyra detuvo sus tareas en segundo plano y liberó los archivos de audio.';
  }

  const factories = {
    quick: () => quickSettings({
      native,
      get dark() { return dark; },
      get quiet() { return quiet; },
      setDark(value) { dark = value; updateAppearance(); },
      setQuiet(value) { quiet = value; updateAppearance(); },
      get muted() { return muted; },
      get volume() { return playbackVolume; },
      setAudio(volume, mute = muted) {
        playbackVolume = volume;
        muted = mute;
        modules.get('media')?.setAudio?.(volume, mute);
      }
    }),
    media: () => {
      if (native) return native.media();
      const player = music();
      player.setAudio(playbackVolume, muted);
      return player;
    },
    clipboard: () => clipboard(native),
    weather,
    stats: () => stats(native, optimize),
    capture
  };

  function iconButton(label, path, action) {
    const control = btn('', action);
    control.className = 'notch-icon-button';
    control.setAttribute('aria-label', label);
    control.title = label;
    control.append(toolIcon(path));
    return control;
  }

  const sections = [
    ['hoy', 'Inicio', 'm3 11 9-8 9 8v9h-6v-6H9v6H3z'],
    ['tareas', 'Tareas', 'M9 6h12M9 12h12M9 18h12M3 6l1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2'],
    ['focus', 'Mod Focus', 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z'],
    ['horario', 'Horario', 'M3 6h18v15H3zM3 10h18M7 3v5m10-5v5m-9 6h2m4 0h2'],
    ['malla', 'Malla curricular', 'M3 4h6v6H3zm12 10h6v6h-6zM9 7h3v10h3M3 14h6v6H3z']
  ];
  for (const [id, label, path] of sections) {
    const control = iconButton(label, path, () => window.switchTab(id));
    control.dataset.section = id;
    main.append(control);
  }
  const toggle = iconButton('Abrir herramientas', 'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z', () => {
    if (appState.activeTab === 'herramientas') window.switchTab('hoy');
    else window.switchTab('herramientas');
  });
  toggle.setAttribute('aria-controls', extra.id);
  main.append(toggle);
  const settings = iconButton('Ajustes',
    'M10 3h4l.6 2.1 1.8 1 2.1-.6 2 3.5-1.5 1.6v2.8l1.5 1.6-2 3.5-2.1-.6-1.8 1L14 21h-4l-.6-2.1-1.8-1-2.1.6-2-3.5L5 13.4v-2.8L3.5 9l2-3.5 2.1.6 1.8-1L10 3Zm5 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
    () => window.switchTab('ajustes'));
  settings.dataset.section = 'ajustes';
  strip.append(main, extra);
  left.prepend(strip);
  right.prepend(settings);
  right.append(iconButton('Apagar Notch', 'M12 2v10M6 5a9 9 0 1 0 12 0', onShutdown || (() => {
    for (const instance of modules.values()) instance.disable?.();
    window.LyraAssistant?.stopVoice();
    appState.isPinned = false;
    setNotchLevel(0);
    root.classList.add('notch-powered-off');
    const restart = btn('Encender Lyra', () => {
      root.classList.remove('notch-powered-off');
      restart.remove();
    });
    restart.className = 'btn-secondary notch-restart';
    document.body.append(restart);
    restart.focus();
  })));
  const gap = document.getElementById('hoyTimelineStrip');
  const gapHeading = node('div', 'card-top-row');
  gapHeading.append(node('span', 'card-label', 'Siguiente hueco libre'));
  gap.classList.add('lyra-card', 'notch-gap-card');
  gap.prepend(gapHeading);
  document.querySelector('.hoy-grid').append(gap);

  function select(id, focus = false) {
    if (!enabled[id]) return;
    if (current !== id) modules.get(current)?.leave?.();
    current = id;
    if (!modules.has(id)) modules.set(id, factories[id]());
    const selected = modules.get(id);
    panel.replaceChildren(selected.element);
    selected.enter?.();
    for (const control of extra.querySelectorAll('button'))
      control.setAttribute('aria-pressed', String(control.dataset.tool === id));
    if (focus) window.applyL2Dims?.();
  }
  function section(tab) {
    const open = tab === 'herramientas';
    const wasHidden = extra.hidden;
    extra.hidden = !open || !extra.childElementCount;
    if (wasHidden && !extra.hidden) extra.scrollLeft = 0;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.classList.toggle('active', open);
    for (const control of header.querySelectorAll('[data-section]')) {
      if (control.dataset.section === tab) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
    }
    if (open) select(current);
    else {
      modules.get(current)?.leave?.();
      current = enabled.quick ? 'quick' : tools.find(([id]) => enabled[id])?.[0];
    }
  }
  function configure(next) {
    enabled = next;
    for (const [id, instance] of modules) if (!enabled[id]) instance.disable?.();
    extra.replaceChildren();
    for (const [id, label, path] of tools) {
      if (!enabled[id]) continue;
      const control = iconButton(label, path, () => select(id, true));
      control.dataset.tool = id;
      extra.append(control);
    }
    if (!enabled[current]) current = tools.find(([id]) => enabled[id])?.[0];
    if (!current) panel.replaceChildren(caption('Activa una herramienta en Ajustes → Módulos.'));
    section(appState.activeTab);
  }
  configure(widgets);
  function level(open) {
    if (!open) modules.get(current)?.leave?.();
    else if (appState.activeTab === 'herramientas') select(current);
  }
  return { configure, section, level, isQuiet: () => quiet, isEco: () => eco };
}
