const gear = 'M21 4h-7M10 4H3M21 12h-9M8 12H3M21 20h-5M12 20H3M14 2v4M8 10v4M16 18v4';
const tools = [
  ['quick', 'Ajustes rápidos', gear],
  ['bluetooth', 'Bluetooth', 'M7 7l10 10-5 5V2l5 5L7 17'],
  ['media', 'Música', 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
  ['clipboard', 'Portapapeles', 'M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2M12 11h4M12 16h4M8 11h.01M8 16h.01'],
  ['weather', 'Clima', 'M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.947 12.65a4 4 0 0 0-5.925-4.128M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6z'],
  ['stats', 'Rendimiento', 'M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2'],
  ['capture', 'Captura', 'M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4zM15 13a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'],
];

const DEFAULT_WIDGETS = Object.fromEntries(tools.map(([id]) => [id, true]));

function widgetPreferences(saved) {
  return Object.fromEntries(Object.entries(DEFAULT_WIDGETS).map(([id, enabled]) =>
    [id, typeof saved?.[id] === 'boolean' ? saved[id] : enabled]));
}

function addClip(history, text, id) {
  const trimmed = String(text ?? '').trim().slice(0, 16000);
  if (!trimmed) return history;
  return [{ id, text: trimmed }, ...history.filter(item => item.text !== trimmed)].slice(0, 30);
}

function toolIcon(path) {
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

const NT_ICON = {
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z',
  vol: 'M11 5 6 9H3v6h3l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12',
  mute: 'M11 5 6 9H3v6h3l5 4V5ZM16 9l5 6m0-6-5 6',
  bell: 'M6 16v-5a6 6 0 0 1 9-5.2M18 11v5l2 2H4l2-2M10 21h4M3 3l18 18',
  cloud: 'M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.4 9.2 4.8 4.8 0 0 0 7 19h10.5Z',
  rain: 'M17.5 15a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.4 5.2 4.8 4.8 0 0 0 7 15h10.5ZM8 18v2m4-2v3m4-3v2',
  storm: 'M17.5 14a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.4 4.2 4.8 4.8 0 0 0 7 14h1m4 0-2 4h3l-2 4',
  fog: 'M5 8h14M3 12h18M6 16h12M9 20h6',
  pin: 'M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Zm0-8.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z',
  wind: 'M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h7',
  umbrella: 'M12 3a9 9 0 0 1 9 9H3a9 9 0 0 1 9-9ZM12 12v6a2 2 0 0 0 4 0',
  sunrise: 'M12 3v5m-4-2 4-3 4 3M3 17h18M6 13a6 6 0 0 1 12 0',
  refresh: 'M20 11a8 8 0 0 0-14.5-3M4 4v4h4M4 13a8 8 0 0 0 14.5 3M20 20v-4h-4',
  trash: 'M4 7h16M10 11v6m4-6v6M6 7l1 13h10l1-13M9 7V4h6v3',
  copy: 'M9 9h11v11H9zM5 15V4h11',
  bluetooth: 'm7 7 10 10-5 4V3l5 4L7 17',
  headphones: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1v-5Zm16 0h-3v6h2a1 1 0 0 0 1-1v-5Z',
  gear: 'M10 3h4l.6 2.1 1.8 1 2.1-.6 2 3.5-1.5 1.6v2.8l1.5 1.6-2 3.5-2.1-.6-1.8 1L14 21h-4l-.6-2.1-1.8-1-2.1.6-2-3.5L5 13.4v-2.8L3.5 9l2-3.5 2.1.6 1.8-1L10 3Zm5 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z'
};
const ntIcon = (path, size = 18) => {
  const svg = toolIcon(path);
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  return svg;
};
function ntBtn(label, icon, action, cls = '') {
  const item = node('button', 'nt-btn ' + cls);
  item.type = 'button';
  if (icon) item.append(ntIcon(icon, 16));
  if (label) item.append(node('span', '', label));
  if (!label) item.setAttribute('aria-label', 'Acción');
  item.addEventListener('click', action);
  return item;
}

function clipboard(native) {
  let items = [];
  let watching = false;
  let session = 0;
  const root = node('section', 'nt-root nt-clip');
  root.tabIndex = 0;
  const note = node('span', '', native ? 'Activa el historial para recoger texto e imágenes mientras Lyra esté abierto.' :
    'Pega con Ctrl+V aquí o lee el portapapeles con el permiso del navegador.');
  note.setAttribute('role', 'status');
  const list = node('div', 'nt-clip-list');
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
    clearBtn.disabled = !items.length;
    if (!items.length) list.append(node('p', 'nt-empty', 'Aún no hay nada copiado.'));
    for (const item of items) {
      const row = node('article', 'nt-clip-row');
      const body = node('div', 'nt-clip-body');
      if (item.url) {
        const image = node('img');
        image.src = item.url; image.alt = 'Imagen copiada';
        body.append(image);
      } else body.textContent = item.text;
      const del = ntBtn('', NT_ICON.trash, () => remove(item.id), 'icon');
      del.setAttribute('aria-label', 'Quitar del historial');
      row.append(body, ntBtn('Copiar', NT_ICON.copy, () => void copy(item), 'copy'), del);
      list.append(row);
    }
  }
  function addText(text) {
    const previous = items;
    items = addClip(items, text, crypto.randomUUID());
    for (const item of previous) if (!items.includes(item)) revoke(item);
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
    watchLabel();
    try {
      const latest = await native.invoke('clipboard-watch', { enabled: next });
      if (attempt !== session) return;
      receive(latest);
      note.textContent = next ? 'Historial activo. Lyra guarda los elementos en memoria.' : 'Historial detenido.';
    } catch (error) {
      if (attempt !== session) return;
      watching = false;
      watchLabel();
      note.textContent = error.message;
    }
  }
  function watchLabel() {
    if (!watchButton) return;
    watchButton.setAttribute('aria-pressed', String(watching));
    watchButton.lastChild.textContent = watching ? 'Detener historial' : 'Activar historial';
  }
  async function readClipboard() {
    try {
      if (!navigator.clipboard.read) { addText(await navigator.clipboard.readText()); return; }
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find(type => type.startsWith('image/'));
        if (type) addImage(await item.getType(type));
        else if (item.types.includes('text/plain')) addText(await (await item.getType('text/plain')).text());
      }
    } catch { note.textContent = 'Pega el contenido si el navegador no concede acceso.'; }
  }
  const clearBtn = ntBtn('Limpiar todo', NT_ICON.trash, clear, 'pill');
  const head = node('div', 'nt-head');
  head.append(node('h2', '', 'Portapapeles'), clearBtn);
  const watchButton = native ? ntBtn('Activar historial', null, () => void watch(!watching), 'ghost') : ntBtn('Leer portapapeles', null, readClipboard, 'ghost');
  const foot = node('div', 'nt-foot');
  foot.append(note, watchButton);
  root.append(head, list, foot);
  if (native) native.clipboard(receive);
  root.addEventListener('paste', event => {
    const image = [...(event.clipboardData?.files || [])].find(file => file.type.startsWith('image/'));
    if (image) { event.preventDefault(); addImage(image); return; }
    const text = event.clipboardData?.getData('text/plain');
    if (text) { event.preventDefault(); addText(text); }
  });
  render();
  return { element: root,
    disable() { if (watching) void watch(false); clear(); } };
}

const cities = {
  Lima: [-12.05, -77.04], Arequipa: [-16.40, -71.54], Cusco: [-13.52, -71.97], Trujillo: [-8.11, -79.03]
};
function describeWeather(code) {
  if (code === 0) return 'Despejado';
  if (code === 1) return 'Mayormente despejado';
  if (code === 2) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if (code < 50) return 'Niebla';
  if (code < 60) return 'Llovizna';
  if (code < 70) return 'Lluvia';
  if (code < 80 || (code > 84 && code < 90)) return 'Nieve';
  return code < 95 ? 'Chubascos' : 'Tormenta';
}
function weatherIcon(code, size = 22) {
  const kind = code < 2 ? 'sun' : code < 4 ? 'cloud' : code < 50 ? 'fog' : (code < 70 || (code > 79 && code < 85)) ? 'rain' : code < 95 ? 'cloud' : 'storm';
  return ntIcon(NT_ICON[kind], size);
}
function weather() {
  const root = node('section', 'nt-weather');
  const city = node('select', 'nt-city');
  city.setAttribute('aria-label', 'Ciudad');
  for (const name of Object.keys(cities)) { const item = node('option', '', name); item.value = name; city.append(item); }
  const place = node('label', 'nt-place');
  place.append(ntIcon(NT_ICON.pin, 14), city);
  const now = node('div', 'nt-now');
  const condition = node('div', 'nt-wcond');
  const meta = node('div', 'nt-wmeta');
  const stats = node('div', 'nt-wstats');
  const note = node('span', '', 'Pronóstico: Open-Meteo');
  note.setAttribute('role', 'status');
  const refresh = ntBtn('', NT_ICON.refresh, () => void load(), 'icon');
  refresh.setAttribute('aria-label', 'Actualizar clima');
  const foot = node('div', 'nt-wfoot');
  foot.append(note, refresh);
  const left = node('div', 'nt-wleft');
  left.append(place, now, condition, meta, stats, foot);
  const title = node('h3', '', 'Próximas 24 horas');
  const seg = node('div', 'nt-seg');
  const strip = node('div', 'nt-wstrip');
  const head = node('div', 'nt-whead');
  head.append(title, seg);
  const right = node('div', 'nt-wright');
  right.append(head, strip);
  root.append(left, right);
  let data, mode = 'hourly', pending, loadedAt = 0;
  const time = (iso, minutes) => {
    const hour = Number(iso.slice(11, 13));
    return `${hour % 12 || 12}${minutes ? ':' + iso.slice(14, 16) : ''} ${hour < 12 ? 'AM' : 'PM'}`;
  };
  for (const [id, label] of [['hourly', 'Por hora'], ['daily', '7 días']]) {
    const button = node('button', '', label);
    button.type = 'button'; button.dataset.mode = id;
    button.addEventListener('click', () => { mode = id; renderStrip(); });
    seg.append(button);
  }
  function renderStrip() {
    for (const button of seg.children) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    title.textContent = mode === 'hourly' ? 'Próximas 24 horas' : 'Próximos 7 días';
    strip.replaceChildren();
    if (!data) return;
    const source = mode === 'hourly' ? data.hourly : data.daily;
    for (const [i, stamp] of source.time.entries()) {
      const item = node('div', 'nt-hour' + (mode === 'daily' ? ' is-day' : ''));
      const label = mode === 'hourly' ? (i === 0 ? 'Ahora' : time(stamp)) :
        (i === 0 ? 'Hoy' : new Date(+stamp.slice(0, 4), +stamp.slice(5, 7) - 1, +stamp.slice(8, 10))
          .toLocaleDateString('es-PE', { weekday: 'short' }).replace('.', ''));
      const temp = mode === 'hourly' ? Math.round(source.temperature_2m[i]) + '°' :
        `${Math.round(source.temperature_2m_max[i])}° / ${Math.round(source.temperature_2m_min[i])}°`;
      item.append(node('small', '', label), weatherIcon(source.weather_code[i]), node('b', '', temp));
      strip.append(item);
    }
  }
  function renderNow() {
    const { current, daily } = data;
    now.replaceChildren(node('b', '', Math.round(current.temperature_2m) + '°'), weatherIcon(current.weather_code, 44));
    condition.textContent = describeWeather(current.weather_code);
    meta.textContent = `Máx ${Math.round(daily.temperature_2m_max[0])}° · Mín ${Math.round(daily.temperature_2m_min[0])}° · Sensación ${Math.round(current.apparent_temperature)}°`;
    stats.replaceChildren();
    for (const [icon, text] of [[NT_ICON.drop, current.relative_humidity_2m + '%'], [NT_ICON.wind, Math.round(current.wind_speed_10m) + ' km/h'],
      [NT_ICON.umbrella, daily.precipitation_probability_max[0] + '%'], [NT_ICON.sunrise, time(daily.sunrise[0], true)]]) {
      const stat = node('span', 'nt-wstat');
      stat.append(ntIcon(icon, 15), document.createTextNode(text));
      stats.append(stat);
    }
  }
  async function load() {
    pending?.abort();
    const request = new AbortController();
    pending = request;
    const [latitude, longitude] = cities[city.value];
    const params = new URLSearchParams({
      latitude, longitude, timezone: 'America/Lima', forecast_days: 7, forecast_hours: 24,
      current: 'temperature_2m,apparent_temperature,weather_code,relative_humidity_2m,wind_speed_10m',
      hourly: 'temperature_2m,weather_code',
      daily: 'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,sunrise'
    });
    note.textContent = 'Consultando el clima…';
    refresh.disabled = true;
    try {
      const response = await fetch('https://api.open-meteo.com/v1/forecast?' + params, { signal: request.signal });
      if (!response.ok) throw new Error();
      const forecast = await response.json();
      if (request.signal.aborted) return;
      data = forecast; loadedAt = Date.now();
      renderNow(); renderStrip();
      note.textContent = 'Pronóstico: Open-Meteo';
    } catch {
      if (!request.signal.aborted) note.textContent = 'El pronóstico no está disponible. Vuelve a intentarlo.';
    } finally { if (pending === request) refresh.disabled = false; }
  }
  city.addEventListener('change', () => void load());
  renderStrip();
  return { element: root,
    enter() { if (!data || Date.now() - loadedAt > 15 * 60 * 1000) void load(); },
    disable() {
      pending?.abort(); data = null; loadedAt = 0;
      now.replaceChildren(); condition.textContent = ''; meta.textContent = ''; stats.replaceChildren();
      strip.replaceChildren(); note.textContent = 'Pronóstico: Open-Meteo'; refresh.disabled = false;
    } };
}

function bluetooth(native) {
  const api = !native && typeof navigator !== 'undefined' ? navigator.bluetooth : undefined;
  const root = node('section', 'nt-root nt-bt');
  let enabled = true, scanning = false, devices = [], message = '';
  const ico = node('span', 'nt-bt-ico');
  ico.append(ntIcon(NT_ICON.bluetooth, 20));
  const badge = node('span', 'nt-badge');
  const title = node('div', 'nt-bt-title');
  title.append(node('b', '', 'Bluetooth'), badge);
  const sub = node('small');
  sub.setAttribute('role', 'status');
  const text = node('div', 'nt-bt-text');
  text.append(title, sub);
  const scan = node('button', 'nt-round blue');
  scan.type = 'button'; scan.title = 'Buscar dispositivos'; scan.setAttribute('aria-label', 'Buscar dispositivos');
  scan.append(ntIcon(NT_ICON.refresh, 16));
  const cfg = node('button', 'nt-round');
  cfg.type = 'button'; cfg.title = 'Ajustes de Bluetooth'; cfg.setAttribute('aria-label', 'Ajustes de Bluetooth');
  cfg.append(ntIcon(NT_ICON.gear, 16));
  const sw = node('button', 'nt-switch');
  sw.type = 'button'; sw.setAttribute('role', 'switch'); sw.setAttribute('aria-label', 'Bluetooth');
  sw.append(node('span'));
  const actions = node('div', 'nt-bt-actions');
  actions.append(scan, cfg, sw);
  const head = node('div', 'nt-bt-head');
  head.append(ico, text, actions);
  const label = node('div', 'nt-bt-label');
  const count = node('span');
  label.append(node('span', '', 'DISPOSITIVOS GUARDADOS'), count);
  const list = node('div', 'nt-bt-list');
  root.append(head, label, list);

  const supported = Boolean(native || api);
  const wrap = items => items.map(d => ({ id: d.id, name: d.name || 'Dispositivo sin nombre', connected: Boolean(d.gatt?.connected), ref: d }));
  async function call(action, extra = {}) { return native.invoke('bluetooth', { action, ...extra }); }
  function apply(state) {
    if (typeof state?.enabled === 'boolean') enabled = state.enabled;
    if (Array.isArray(state?.devices)) devices = state.devices;
  }
  function render() {
    badge.textContent = enabled ? 'Activo' : 'Apagado';
    sub.textContent = message || (!supported ? 'Este navegador no admite Web Bluetooth. Prueba en un navegador compatible.' :
      !enabled ? 'Bluetooth apagado' : scanning ? 'Buscando dispositivos cercanos…' : 'Listo para conectar');
    sw.setAttribute('aria-checked', String(enabled));
    sw.disabled = !supported;
    scan.disabled = !supported || !enabled || scanning;
    scan.classList.toggle('spin', scanning);
    count.textContent = enabled ? `${devices.length} emparejado${devices.length === 1 ? '' : 's'}` : '';
    list.replaceChildren();
    if (!enabled || !devices.length) {
      list.append(node('p', 'nt-empty', !supported ? '' : !enabled ? 'Activa Bluetooth para ver tus dispositivos.' :
        api ? 'Pulsa buscar para elegir un dispositivo cercano.' : 'No hay dispositivos emparejados.'));
    }
    if (enabled) for (const device of devices) {
      const row = node('article', 'nt-bt-row');
      const icon = node('span', 'nt-bt-ico small');
      icon.append(ntIcon(/buds|head|jbl|airpod|audio|sound|speaker|clip|beats|auric/i.test(device.name) ? NT_ICON.headphones : NT_ICON.bluetooth, 17));
      const info = node('div', 'nt-bt-text');
      info.append(node('b', '', device.name), node('small', '', device.connected ? 'Conectado' : 'No conectado'));
      const link = node('button', 'nt-link', device.connected ? 'Desconectar' : 'Conectar');
      link.type = 'button';
      link.addEventListener('click', () => void toggleDevice(device));
      row.append(icon, info, link);
      list.append(row);
    }
  }
  async function refresh() {
    if (!supported) { render(); return; }
    try {
      if (native) apply(await call('state'));
      else if (api.getDevices) devices = wrap(await api.getDevices());
      if (api && !devices.length) enabled = (await api.getAvailability?.()) !== false;
    } catch (error) { message = error.message; }
    render();
  }
  async function search() {
    scanning = true; message = ''; render();
    try {
      if (native) apply(await call('scan'));
      else {
        const found = await api.requestDevice({ acceptAllDevices: true });
        found.addEventListener('gattserverdisconnected', () => { devices = devices.map(d => d.ref === found ? { ...d, connected: false } : d); render(); });
        devices = [...wrap([found]), ...devices.filter(d => d.id !== found.id)];
      }
    } catch (error) { if (error.name !== 'NotFoundError') message = error.message; }
    scanning = false; render();
  }
  async function toggleDevice(device) {
    message = ''; sub.textContent = device.connected ? 'Desconectando…' : 'Conectando…';
    try {
      if (native) apply(await call(device.connected ? 'disconnect' : 'connect', { id: device.id }));
      else if (device.connected) device.ref.gatt.disconnect();
      else await device.ref.gatt.connect();
      if (api) devices = devices.map(d => d.id === device.id ? { ...d, connected: Boolean(d.ref.gatt?.connected) } : d);
    } catch (error) { message = error.message; }
    render();
  }
  scan.addEventListener('click', () => void search());
  sw.addEventListener('click', async () => {
    const next = !enabled;
    try {
      if (native) apply(await call('toggle', { enabled: next }));
      else { enabled = next; if (!next) devices.forEach(d => d.ref?.gatt?.connected && d.ref.gatt.disconnect()); devices = devices.map(d => ({ ...d, connected: false })); }
    } catch (error) { message = error.message; }
    render();
  });
  cfg.addEventListener('click', () => {
    if (native) { void native.invoke('bluetooth-settings').catch(error => { message = error.message; render(); }); return; }
    const link = node('a'); link.href = 'ms-settings:bluetooth'; link.click();
  });
  render();
  return { element: root, enter: refresh,
    disable() { devices.forEach(d => d.ref?.gatt?.connected && d.ref.gatt.disconnect()); devices = []; scanning = false; message = ''; } };
}

function quickSettings(settings) {
  const { native } = settings;
  const root = node('section', 'nt-root');
  const status = node('span', '', native ? '' : 'Luz atenúa el Notch. Volumen y Silencio controlan su reproductor.');
  status.setAttribute('role', 'status');
  function tile(label, onIcon, offIcon, action) {
    const el = node('button', 'nt-tile');
    el.type = 'button';
    const ico = node('span', 'nt-tile-ico');
    const state = node('small');
    const text = node('span', 'nt-tile-text');
    text.append(node('b', '', label), state);
    el.append(ico, text);
    el.addEventListener('click', action);
    return { el, set(on) {
      el.setAttribute('aria-pressed', String(on));
      state.textContent = on ? 'Activado' : 'Desactivado';
      ico.replaceChildren(ntIcon(on ? onIcon : offIcon, 15));
    } };
  }
  const mute = tile('Silencio', NT_ICON.mute, NT_ICON.vol, async () => {
    try {
      if (native) updateVolume(await native.invoke('volume', { mute: true }));
      else { settings.setAudio(settings.volume, !settings.muted); updateVolume(); }
    } catch (error) { status.textContent = error.message; }
  });
  const theme = tile('Modo oscuro', NT_ICON.moon, NT_ICON.moon, () => {
    settings.setDark(!settings.dark);
    theme.set(settings.dark);
  });
  const quiet = tile('No molestar', NT_ICON.bell, NT_ICON.bell, () => {
    settings.setQuiet(!settings.quiet);
    quiet.set(settings.quiet);
    status.textContent = settings.quiet ? 'Avisos y sonidos de Lyra en silencio.' : 'Avisos de Lyra activos.';
  });
  theme.set(settings.dark);
  quiet.set(settings.quiet);
  mute.set(settings.muted);
  const tiles = node('div', 'nt-tiles');
  tiles.append(mute.el, theme.el, quiet.el);
  function bar(label, icon, change, live = false) {
    const wrap = node('div', 'nt-bar');
    const fill = node('span', 'nt-bar-fill');
    const out = node('output', '', '—');
    const content = node('span', 'nt-bar-content');
    content.append(ntIcon(icon), node('span', '', label), out);
    const input = node('input');
    input.type = 'range'; input.min = '0'; input.max = '100'; input.disabled = true;
    input.setAttribute('aria-label', label);
    wrap.append(fill, content, input);
    const paint = level => { fill.style.width = level + '%'; out.textContent = level + '%'; };
    const apply = async () => {
      try { await change(Number(input.value)); }
      catch (error) { status.textContent = error.message; }
    };
    input.addEventListener('input', () => { paint(input.value); if (live) void apply(); });
    input.addEventListener('change', async () => {
      if (live) return;
      try { await change(Number(input.value)); }
      catch (error) { status.textContent = error.message; }
    });
    return { el: wrap, update(level) { input.disabled = false; input.value = level; paint(level); } };
  }
  const brightness = bar('Luz', NT_ICON.sun, async level => {
    if (native) brightness.update((await native.invoke('brightness', { level })).level);
    else settings.setBrightness(level);
  }, !native);
  const volume = bar('Volumen', NT_ICON.vol, async level => {
    if (native) updateVolume(await native.invoke('volume', { level }));
    else { settings.setAudio(level, level === 0 ? true : false); updateVolume(); }
  }, !native);
  function updateVolume(data) {
    const audio = data ?? { level: settings.volume, muted: settings.muted };
    volume.update(audio.level);
    mute.set(audio.muted);
  }
  const foot = node('div', 'nt-foot');
  foot.append(status);
  if (native) foot.append(ntBtn('Notificaciones de Windows', null, () =>
    void native.invoke('notification-settings').catch(error => { status.textContent = error.message; }), 'ghost'));
  root.append(tiles, brightness.el, volume.el, foot);
  async function enter() {
    if (!native) { brightness.update(settings.brightness); updateVolume(); return; }
    await Promise.all([
      native.invoke('volume').then(updateVolume).catch(() => { mute.el.disabled = true; }),
      native.invoke('brightness').then(value => brightness.update(value.level)).catch(() => {
        status.textContent = 'El brillo no se puede ajustar desde esta pantalla.';
      })
    ]);
  }
  return { element: root, enter };
}

Object.assign(NT_ICON, {
  play: 'M7 4v16l13-8Z',
  pause: 'M7 4h3.5v16H7zM13.5 4H17v16h-3.5z',
  prev: 'M19 5v14L8 12Zm-13 0h2.5v14H6z',
  next: 'M5 5v14l11-7Zm13 0h-2.5v14H18z',
  shuffle: 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5',
  repeat: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  plus: 'M12 8v8M8 12h8M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  note: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm12-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'
});
const ntFilled = (path, size) => {
  const svg = ntIcon(path, size);
  svg.firstChild.setAttribute('fill', 'currentColor');
  return svg;
};

async function readTags(file) {
  const name = file.name.replace(/\.[^.]+$/, '');
  const split = /^(.+?)\s+-\s+(.+)$/.exec(name);
  const tags = { title: split ? split[2] : name, artist: split ? split[1] : '', album: '' };
  try {
    const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
    if (String.fromCharCode(...head.slice(0, 3)) !== 'ID3') return tags;
    const version = head[3];
    const total = (head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9];
    const buf = new Uint8Array(await file.slice(10, 10 + Math.min(total, 8 * 1024 * 1024)).arrayBuffer());
    const text = (bytes, encoding) => {
      const label = encoding === 1 ? (bytes[0] === 0xfe ? 'utf-16be' : 'utf-16le') : encoding === 2 ? 'utf-16be' : encoding === 3 ? 'utf-8' : 'windows-1252';
      return new TextDecoder(label).decode(bytes).replace(/\0+$/g, '').replace(/^\uFEFF/, '').trim();
    };
    let at = 0;
    while (at + 10 < buf.length) {
      const id = String.fromCharCode(...buf.slice(at, at + 4));
      if (!/^[A-Z0-9]{4}$/.test(id)) break;
      const size = version === 4 ? (buf[at + 4] << 21) | (buf[at + 5] << 14) | (buf[at + 6] << 7) | buf[at + 7] :
        ((buf[at + 4] << 24) | (buf[at + 5] << 16) | (buf[at + 6] << 8) | buf[at + 7]) >>> 0;
      const data = buf.slice(at + 10, at + 10 + size);
      at += 10 + size;
      if (id === 'TIT2' && data.length > 1) tags.title = text(data.slice(1), data[0]) || tags.title;
      else if (id === 'TPE1' && data.length > 1) tags.artist = text(data.slice(1), data[0]) || tags.artist;
      else if (id === 'TALB' && data.length > 1) tags.album = text(data.slice(1), data[0]);
      else if (id === 'APIC' && !tags.cover) {
        let p = 1;
        while (p < data.length && data[p] !== 0) p++;
        const mime = String.fromCharCode(...data.slice(1, p)) || 'image/jpeg';
        p += 2;
        const wide = data[0] === 1 || data[0] === 2;
        while (p < data.length && !(wide ? data[p] === 0 && data[p + 1] === 0 : data[p] === 0)) p += wide ? 2 : 1;
        p += wide ? 2 : 1;
        if (p < data.length) tags.cover = URL.createObjectURL(new Blob([data.slice(p)], { type: mime.includes('/') ? mime : 'image/jpeg' }));
      }
    }
  } catch { /* Se usa el nombre del archivo. */ }
  return tags;
}

function coverPalette(url) {
  return new Promise(resolve => {
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = node('canvas');
        canvas.width = canvas.height = 24;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0, 24, 24);
        const pixels = context.getImageData(0, 0, 24, 24).data;
        const buckets = new Map();
        for (let i = 0; i < pixels.length; i += 4) {
          const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
          const max = Math.max(r, g, b), min = Math.min(r, g, b);
          const weight = (max - min) / 255 * 0.8 + 0.2 + max / 1020;
          const key = (r >> 5) << 6 | (g >> 5) << 3 | (b >> 5);
          const entry = buckets.get(key) || { w: 0, r: 0, g: 0, b: 0 };
          Object.assign(entry, { w: entry.w + weight, r: entry.r + r * weight, g: entry.g + g * weight, b: entry.b + b * weight });
          buckets.set(key, entry);
        }
        const colors = [...buckets.values()].sort((a, b) => b.w - a.w).map(e => [e.r / e.w, e.g / e.w, e.b / e.w]);
        const far = colors.find(c => colors[0] && Math.hypot(c[0] - colors[0][0], c[1] - colors[0][1], c[2] - colors[0][2]) > 90) || colors[1] || colors[0];
        const css = c => `rgb(${Math.round(c[0])} ${Math.round(c[1])} ${Math.round(c[2])})`;
        resolve(colors[0] ? [css(colors[0]), css(far)] : null);
      } catch { resolve(null); }
    };
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

function mediaPlayer(native) {
  const audio = node('audio');
  audio.preload = 'metadata';
  const file = node('input');
  file.type = 'file'; file.accept = 'audio/*'; file.multiple = true; file.hidden = true;
  const root = node('section', 'nt-media');
  const bg = node('div', 'nt-media-bg');
  const art = node('div', 'nt-media-art');
  const title = node('b', 'nt-media-title', 'Sin reproducción');
  const artist = node('span', 'nt-media-artist');
  const album = node('span', 'nt-media-album');
  const info = node('div', 'nt-media-info');
  info.append(title, artist, album);
  const button = (label, glyph, action, cls = '') => {
    const item = node('button', 'nt-mbtn ' + cls);
    item.type = 'button'; item.title = label; item.setAttribute('aria-label', label);
    item.append(ntIcon(glyph, 18));
    item.addEventListener('click', action);
    return item;
  };
  const prev = button('Anterior', NT_ICON.prev, () => step(-1));
  const toggle = button('Reproducir', NT_ICON.play, () => playPause(), 'big');
  const next = button('Siguiente', NT_ICON.next, () => step(1));
  const controls = node('div', 'nt-media-controls');
  controls.append(prev, toggle, next);
  const elapsed = node('span', '', '0:00');
  const remaining = node('span', '', '-0:00');
  const fill = node('i');
  const seek = node('input');
  seek.type = 'range'; seek.min = '0'; seek.max = '1000'; seek.value = '0'; seek.disabled = true;
  seek.setAttribute('aria-label', 'Posición');
  const track = node('div', 'nt-media-track');
  track.append(fill, seek);
  const bar = node('div', 'nt-media-seek');
  bar.append(elapsed, track, remaining);
  const add = button('Abrir audio', NT_ICON.plus, () => file.click());
  const shuffleBtn = button('Aleatorio', NT_ICON.shuffle, () => toggleShuffle());
  const repeatBtn = button('Repetir', NT_ICON.repeat, () => cycleRepeat());
  const extras = node('div', 'nt-media-extras');
  extras.append(add, shuffleBtn, repeatBtn);
  const main = node('div', 'nt-media-main');
  main.append(info, controls, bar, extras);
  root.append(bg, art, main, file, audio);

  let queue = [], index = 0, url, shuffle = false, repeat = 0, remote = false, timer, shownCover, paletteToken = 0, lastState = {};
  const format = sec => Number.isFinite(sec) ? Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0') : '0:00';

  function setCover(cover) {
    if (cover === shownCover) return;
    shownCover = cover;
    const token = ++paletteToken;
    art.replaceChildren();
    if (cover) {
      const image = node('img');
      image.src = cover; image.alt = 'Portada';
      art.append(image);
      bg.style.backgroundImage = `url("${cover}")`;
      void coverPalette(cover).then(colors => {
        if (token !== paletteToken) return;
        root.style.setProperty('--m1', colors?.[0] ?? '#3a3a42');
        root.style.setProperty('--m2', colors?.[1] ?? '#1a1a1f');
      });
    } else {
      art.append(ntIcon(NT_ICON.note, 38));
      bg.style.backgroundImage = '';
      root.style.removeProperty('--m1');
      root.style.removeProperty('--m2');
    }
  }
  function show(state) {
    lastState = state;
    title.textContent = state.title || 'Sin reproducción';
    artist.textContent = state.artist || (state.title ? '' : 'Pulsa + para abrir audio');
    album.textContent = state.album || '';
    setCover(state.cover);
    toggle.replaceChildren(ntFilled(state.playing ? NT_ICON.pause : NT_ICON.play, 22));
    toggle.title = toggle.ariaLabel = state.playing ? 'Pausar' : 'Reproducir';
    prev.replaceChildren(ntFilled(NT_ICON.prev, 20));
    next.replaceChildren(ntFilled(NT_ICON.next, 20));
    const ok = Number.isFinite(state.duration) && state.duration > 0;
    seek.disabled = !ok;
    const position = ok ? Math.min(1, (state.position || 0) / state.duration) : 0;
    if (document.activeElement !== seek) seek.value = position * 1000;
    fill.style.width = position * 100 + '%';
    elapsed.textContent = format(state.position);
    remaining.textContent = ok ? '-' + format(state.duration - (state.position || 0)) : '-0:00';
    prev.disabled = next.disabled = !state.canSkip;
    toggle.disabled = !state.title;
    shuffleBtn.setAttribute('aria-pressed', String(Boolean(state.shuffle)));
    repeatBtn.setAttribute('aria-pressed', String(Boolean(state.repeat)));
    repeatBtn.title = state.repeat === 2 ? 'Repetir una' : state.repeat ? 'Repetir todo' : 'Repetir';
  }
  function update() {
    if (remote) return;
    const item = queue[index];
    show({ title: item?.title, artist: item?.artist, album: item?.album, cover: item?.cover, playing: !audio.paused,
      position: audio.currentTime, duration: audio.duration, canSkip: queue.length > 1, shuffle, repeat });
  }
  function publish() {
    const item = queue[index];
    if (!item || !('mediaSession' in navigator) || typeof MediaMetadata === 'undefined') return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: item.title, artist: item.artist || 'Lyra', album: item.album,
      artwork: item.cover ? [{ src: item.cover }] : [] });
  }
  function load(next, autoplay = false) {
    if (!queue.length) return;
    if (url) URL.revokeObjectURL(url);
    index = (next + queue.length) % queue.length;
    const item = queue[index];
    url = URL.createObjectURL(item.file);
    audio.src = url;
    if (!item.tagged) {
      item.tagged = true;
      void readTags(item.file).then(tags => { Object.assign(item, tags); if (queue[index] === item) { update(); publish(); } });
    }
    update(); publish();
    if (autoplay) play();
  }
  function play() { if (queue.length) void audio.play().catch(() => { artist.textContent = 'No se pudo reproducir este archivo.'; }); }
  const pick = forward => {
    if (shuffle && queue.length > 1) { let n; do n = Math.floor(Math.random() * queue.length); while (n === index); return n; }
    return index + (forward ? 1 : -1);
  };
  async function ask(action, extra) {
    try { await native.invoke('media', { action, ...extra }); } catch { /* Sin sesión de medios. */ }
    void sync();
  }
  function step(direction) {
    if (remote) return void ask(direction > 0 ? 'next' : 'previous');
    if (audio.currentTime > 3 && direction < 0) { audio.currentTime = 0; return; }
    load(pick(direction > 0), !audio.paused);
  }
  function playPause() {
    if (remote) return void ask('play-pause');
    if (audio.paused) play(); else audio.pause();
  }
  function toggleShuffle() {
    if (remote) return void ask('shuffle', { enabled: !lastState.shuffle });
    shuffle = !shuffle; update();
  }
  function cycleRepeat() {
    if (remote) return void ask('repeat', { mode: ((lastState.repeat || 0) + 1) % 3 });
    repeat = (repeat + 1) % 3; update();
  }
  async function sync() {
    if (!native?.invoke) return;
    try {
      const state = await native.invoke('media', { action: 'state' });
      if (!state || (!state.title && !queue.length)) { remote = false; update(); return; }
      remote = Boolean(state.title);
      if (remote) show({ ...state, canSkip: state.canSkip ?? true });
      else update();
    } catch { remote = false; update(); }
  }
  seek.addEventListener('input', () => {
    const ratio = Number(seek.value) / 1000;
    fill.style.width = ratio * 100 + '%';
    if (remote) { if (lastState.duration) void ask('seek', { position: ratio * lastState.duration }); }
    else if (audio.duration) audio.currentTime = ratio * audio.duration;
  });
  file.addEventListener('change', () => {
    if (!file.files.length) return;
    for (const item of queue) if (item.cover) URL.revokeObjectURL(item.cover);
    queue = [...file.files].map(f => ({ file: f, title: f.name.replace(/\.[^.]+$/, '') }));
    file.value = '';
    remote = false;
    load(0, true);
  });
  for (const event of ['timeupdate', 'loadedmetadata', 'pause', 'play', 'emptied']) audio.addEventListener(event, update);
  audio.addEventListener('ended', () => {
    if (repeat === 2) { audio.currentTime = 0; play(); }
    else if (shuffle || repeat === 1 || index < queue.length - 1) load(pick(true), true);
  });
  if ('mediaSession' in navigator) {
    for (const [name, handler] of [['play', play], ['pause', () => audio.pause()], ['nexttrack', () => step(1)], ['previoustrack', () => step(-1)]]) {
      try { navigator.mediaSession.setActionHandler(name, handler); } catch { /* No disponible. */ }
    }
  }
  update();
  return {
    element: root,
    enter() { clearInterval(timer); if (native?.invoke) { void sync(); timer = setInterval(sync, 1000); } },
    leave() { clearInterval(timer); },
    setAudio(volume, muted) { audio.volume = volume / 100; audio.muted = muted; },
    optimize() { this.disable(); },
    disable() {
      clearInterval(timer);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      if (url) URL.revokeObjectURL(url);
      for (const item of queue) if (item.cover) URL.revokeObjectURL(item.cover);
      url = undefined; queue = []; remote = false;
      if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
      update();
    }
  };
}

Object.assign(NT_ICON, {
  cpu: 'M9 9h6v6H9zM5 5h14v14H5zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
  memory: 'M3 7h18v9H3zM7 11v2m5-2v2m5-2v2M6 19v-3m6 3v-3m6 3v-3',
  download: 'M12 4v14m-6-6 6 6 6-6',
  storage: 'M3 13h18v6H3zM3 13l3-7h12l3 7M7 16h.01',
  battery: 'M3 8h15v8H3zM21 11v2M6 11v2',
  clock: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
  monitor: 'M3 4h18v12H3zM8 20h8M12 16v4',
  crop: 'M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM15 13.5a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
  folder: 'M3 6h6l2 2h10v11H3z',
  ring: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM6 11a6 6 0 0 0 12 0M12 17v4'
});

function stats(native, optimize) {
  const root = node('section', 'nt-root');
  const grid = node('div', 'nt-stats');
  const status = node('span', '', native ? '' : 'El navegador ofrece datos de esta pestaña. Las métricas del equipo se leen en Windows.');
  status.setAttribute('role', 'status');
  let timer;
  let inFlight = false;
  let optimized = false;
  const history = [];
  const gb = mb => mb == null ? '—' : (mb / 1024).toFixed(1) + ' GB';
  const speed = kb => kb == null ? '—' : kb < 1 ? Math.round(kb * 1024) + ' B/s' : kb < 1024 ? kb.toFixed(1) + ' KB/s' : (kb / 1024).toFixed(1) + ' MB/s';
  const percent = value => value == null ? '—' : Math.round(value) + '%';
  const cards = {};
  for (const [id, label, color, icon] of [
    ['cpu', 'CPU', '#38bdf8', NT_ICON.cpu], ['memory', 'MEMORIA', '#c084fc', NT_ICON.memory], ['network', 'RED', '#4ade80', NT_ICON.download],
    ['storage', 'ALMACENAMIENTO', '#fb923c', NT_ICON.storage], ['battery', 'BATERÍA', '#4ade80', NT_ICON.battery], ['uptime', 'TIEMPO ACTIVO', '#facc15', NT_ICON.clock]]) {
    const el = node('div', 'nt-stat');
    el.style.setProperty('--c', color);
    const name = node('div', 'nt-stat-name');
    name.append(ntIcon(icon, 14), node('span', '', label));
    const value = node('b', '', '—');
    const extra = node('div', 'nt-stat-extra');
    el.append(name, value, extra);
    cards[id] = { value, extra };
    grid.append(el);
  }
  function show(id, value, detail, level) {
    const card = cards[id];
    card.value.textContent = value;
    card.extra.replaceChildren();
    if (Number.isFinite(level)) {
      const track = node('div', 'nt-track');
      const fill = node('i');
      fill.style.width = Math.min(100, Math.max(0, level)) + '%';
      track.append(fill);
      card.extra.append(track);
    }
    if (detail) card.extra.append(node('small', '', detail));
  }
  function spark() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'nt-spark');
    svg.setAttribute('viewBox', '0 0 100 30');
    svg.setAttribute('preserveAspectRatio', 'none');
    const line = document.createElementNS(svg.namespaceURI, 'polyline');
    const step = 100 / 29;
    line.setAttribute('points', history.map((v, i) => `${(i + 30 - history.length) * step},${28 - Math.min(100, v) / 100 * 26}`).join(' '));
    svg.append(line);
    cards.cpu.extra.replaceChildren(svg);
  }
  async function sample() {
    if (inFlight) return;
    inFlight = true;
    try {
      if (native) {
        const data = await native.invoke('stats');
        const minutes = Math.floor((data.uptimeSeconds || 0) / 60);
        history.push(data.cpu ?? 0);
        if (history.length > 30) history.shift();
        show('cpu', percent(data.cpu));
        spark();
        show('memory', gb(data.ramUsedMb), 'de ' + gb(data.ramTotalMb), data.ramTotalMb ? data.ramUsedMb / data.ramTotalMb * 100 : null);
        show('network', '↓ ' + speed(data.downloadKb), '↑ ' + speed(data.uploadKb));
        show('storage', data.diskFreeGb == null ? '—' : data.diskFreeGb.toFixed(1) + ' GB libres', 'de ' + (data.diskTotalGb ?? '—') + ' GB',
          data.diskTotalGb ? (1 - data.diskFreeGb / data.diskTotalGb) * 100 : null);
        show('battery', percent(data.battery), data.battery == null ? '' : data.charging ? 'Conectada' : 'Usando batería', data.battery);
        show('uptime', minutes >= 60 ? `${Math.floor(minutes / 60)} h ${minutes % 60} min` : minutes + ' min', 'desde el último reinicio');
      } else {
        const memory = performance.memory?.usedJSHeapSize;
        const estimate = await navigator.storage?.estimate?.().catch(() => null);
        const battery = await navigator.getBattery?.().catch(() => null);
        show('cpu', '—');
        show('memory', Number.isFinite(memory) ? Math.round(memory / 1048576) + ' MB' : '—', 'de JavaScript');
        show('network', navigator.onLine ? 'Con conexión' : 'Sin conexión');
        show('storage', estimate ? (estimate.usage / 1048576).toFixed(1) + ' MB' : '—', 'del sitio');
        show('battery', battery ? percent(battery.level * 100) : '—', '', battery ? battery.level * 100 : null);
        show('uptime', '—');
      }
    } catch {
      status.textContent = 'No se pudieron consultar las métricas.';
    } finally { inFlight = false; }
  }
  const leave = () => clearInterval(timer);
  function enter() {
    leave();
    void sample();
    if (!optimized) timer = setInterval(sample, 3000);
  }
  const clean = ntBtn('Optimizar memoria', null, async () => {
    optimized = true;
    leave();
    try {
      status.textContent = await optimize();
      void sample();
    } catch {
      status.textContent = 'No se pudo liberar la memoria de Lyra.';
    }
  }, 'ghost');
  const foot = node('div', 'nt-foot');
  foot.append(status, clean);
  root.append(grid, foot);
  return { element: root, enter, leave, disable: leave };
}

function capture(native) {
  const shotStatus = node('p', 'nt-cap-note', 'Elige qué compartir en el diálogo de captura.');
  const recStatus = node('p', 'nt-cap-note');
  shotStatus.setAttribute('role', 'status');
  recStatus.setAttribute('role', 'status');
  let target = shotStatus;
  const status = { set textContent(value) { target.textContent = value; } };
  const stage = node('div', 'notch-crop-stage');
  const system = { checked: true };
  const microphone = { checked: false };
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
      const confirm = ntBtn('Usar área', null, () => {
        current.cancelCrop = undefined;
        stage.replaceChildren();
        resolve(bounds);
      });
      confirm.disabled = true;
      const cancel = ntBtn('Cancelar', null, () => reject(new Error('Área cancelada.')), 'ghost');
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
    target = grab ? shotStatus : recStatus;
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

  const stop = ntBtn('Detener', null, () => { if (session?.recorder?.state === 'recording') session.recorder.stop(); }, 'stop');
  stop.disabled = true;
  function side(title, icon, cls, grab, ...extra) {
    const box = node('section', 'nt-cap ' + cls);
    const heading = node('h3');
    heading.append(ntIcon(icon, 16), document.createTextNode(title));
    const folder = node('button', 'nt-round flat');
    folder.type = 'button'; folder.title = 'Abrir carpeta'; folder.setAttribute('aria-label', 'Abrir carpeta');
    folder.append(ntIcon(NT_ICON.folder, 16));
    folder.addEventListener('click', () => {
      target = grab ? shotStatus : recStatus;
      if (!native) { status.textContent = 'Los archivos se guardan en la carpeta de descargas del navegador.'; return; }
      native.invoke('open-folder', { kind: grab ? 'screenshots' : 'recordings' }).catch(error => { status.textContent = error.message; });
    });
    const head = node('div', 'nt-cap-head');
    head.append(heading, folder);
    const actions = node('div', 'nt-cap-actions');
    for (const [label, glyph, area] of [['Pantalla completa', NT_ICON.monitor, false], ['Área', NT_ICON.crop, true]]) {
      const button = node('button', 'nt-cap-btn');
      button.type = 'button';
      button.append(ntIcon(glyph, 17), node('span', '', label));
      button.addEventListener('click', () => void run(grab, area));
      actions.append(button);
      selectionButtons.push(button);
    }
    box.append(head, actions, ...extra);
    return box;
  }
  function pill(label, glyph, state) {
    const button = node('button', 'nt-pill');
    button.type = 'button';
    button.append(ntIcon(glyph, 15), node('span', '', label));
    const sync = () => button.setAttribute('aria-pressed', String(state.checked));
    button.addEventListener('click', () => { state.checked = !state.checked; sync(); });
    sync();
    return button;
  }
  const pills = node('div', 'nt-pills');
  pills.append(pill('Sonido del sistema', NT_ICON.vol, system), pill('Micrófono', NT_ICON.mic, microphone), stop);
  const grid = node('div', 'nt-cap-grid');
  grid.append(side('Captura de pantalla', NT_ICON.camera, 'shot', true, shotStatus),
    side('Grabación de pantalla', NT_ICON.ring, 'rec', false, pills, recStatus));
  const root = node('section', 'nt-root');
  root.append(grid, stage);
  return { element: root, disable() {
    if (session?.recorder?.state === 'recording') session.recorder.stop();
    else if (session) release(session);
  } };
}

function mountNotchToolbar({ native, onShutdown, widgets = DEFAULT_WIDGETS, order = {}, onOrderChange } = {}) {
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

  /* Carril desplazable: rueda (vertical u horizontal), touchpad y arrastre con el mouse */
  strip.addEventListener('wheel', event => {
    if (event.ctrlKey || event.deltaX || !event.deltaY) return;
    const maxScroll = strip.scrollWidth - strip.clientWidth;
    if (!maxScroll || (event.deltaY < 0 && strip.scrollLeft <= 0) ||
        (event.deltaY > 0 && strip.scrollLeft >= maxScroll - 1)) return;
    const scale = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? strip.clientWidth : 1;
    strip.scrollLeft += event.deltaY * scale;
    event.preventDefault();
  }, { passive: false });
  let drag = null;
  strip.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0 || strip.scrollWidth <= strip.clientWidth) return;
    drag = { id: event.pointerId, x: event.clientX, left: strip.scrollLeft, active: false };
  });
  strip.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.active && Math.abs(dx) > 5) {
      drag.active = true;
      strip.setPointerCapture(event.pointerId);
      strip.classList.add('is-dragging');
    }
    if (drag.active) strip.scrollLeft = drag.left - dx;
  });
  const endDrag = () => {
    if (drag?.active) {
      strip.classList.remove('is-dragging');
      const swallow = event => { event.stopPropagation(); event.preventDefault(); };
      strip.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => strip.removeEventListener('click', swallow, true), 0);
    }
    drag = null;
  };
  strip.addEventListener('pointerup', endDrag);
  strip.addEventListener('pointercancel', endDrag);

  function updateFades() {
    const max = strip.scrollWidth - strip.clientWidth;
    strip.toggleAttribute('data-fade-start', strip.scrollLeft > 2);
    strip.toggleAttribute('data-fade-end', max - strip.scrollLeft > 2);
  }
  strip.addEventListener('scroll', updateFades, { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    const watcher = new ResizeObserver(updateFades);
    for (const part of [strip, main, extra]) watcher.observe(part);
  }
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ||
    root.classList.contains('reduced-motion');
  function reveal(control) {
    if (!control || !strip.clientWidth) return;
    const margin = 28;
    const left = control.offsetLeft;
    const right = left + control.offsetWidth;
    let target = strip.scrollLeft;
    if (left - margin < target) target = left - margin;
    else if (right + margin > target + strip.clientWidth) target = right + margin - strip.clientWidth;
    target = Math.max(0, Math.min(target, strip.scrollWidth - strip.clientWidth));
    if (Math.abs(target - strip.scrollLeft) > 1) strip.scrollTo({ left: target, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  let revealTimer = 0;
  function scheduleReveal() {
    const target = () => extra.hidden ? strip.querySelector('[aria-current]') :
      extra.querySelector('[aria-pressed="true"]') || toggle;
    clearTimeout(revealTimer);
    requestAnimationFrame(() => reveal(target()));
    revealTimer = setTimeout(() => reveal(target()), 340); /* después de abrirse la etiqueta */
  }
  let dark = true;
  let quiet = false;
  let eco = false;
  let playbackVolume = 100;
  let muted = false;
  let brightness = 100;
  try {
    const saved = JSON.parse(localStorage.getItem('lyra_notch_standalone_quick_settings') || '{}');
    dark = saved.dark !== false;
    quiet = saved.quiet === true;
    if (Number.isFinite(saved.brightness)) brightness = Math.min(100, Math.max(0, saved.brightness));
    if (Number.isFinite(saved.volume)) playbackVolume = Math.min(100, Math.max(0, saved.volume));
    muted = saved.muted === true;
  } catch { /* Settings remain available for this session. */ }
  const dim = node('div', 'nt-dim');
  dim.setAttribute('aria-hidden', 'true');
  document.querySelector('.lyra-notch')?.append(dim);
  function updateAppearance() {
    root.classList.toggle('notch-light', !dark);
    dim.style.opacity = String((100 - brightness) / 100 * 0.8);
    try { localStorage.setItem('lyra_notch_standalone_quick_settings', JSON.stringify({ dark, quiet, brightness, volume: playbackVolume, muted })); }
    catch { /* Settings remain available for this session. */ }
  }
  updateAppearance();

  const panel = node('section', 'tab-panel hidden');
  panel.id = 'tab-herramientas';
  document.querySelector('.notch-main').append(panel);
  const shortTabs = window.LyraCore?.layout?.SHORT_TABS;
  if (shortTabs && !shortTabs.includes('herramientas')) shortTabs.push('herramientas');
  if (typeof ResizeObserver !== 'undefined') {
    let fitFrame = 0;
    let lastHeight = -1;
    new ResizeObserver(entries => {
      const height = Math.round(entries[0].contentRect.height);
      if (height === lastHeight) return;
      lastHeight = height;
      cancelAnimationFrame(fitFrame);
      fitFrame = requestAnimationFrame(() => {
        if (appState.notchLevel === 2 && appState.dynamicSize && appState.activeTab === 'herramientas') window.applyL2Dims?.();
      });
    }).observe(panel);
  }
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
      get brightness() { return brightness; },
      setBrightness(level) { brightness = Math.min(100, Math.max(0, level)); updateAppearance(); },
      setAudio(volume, mute = muted) {
        playbackVolume = volume;
        muted = mute;
        modules.get('media')?.setAudio?.(volume, mute);
        updateAppearance();
      }
    }),
    media: () => {
      const player = mediaPlayer(native);
      player.setAudio(playbackVolume, muted);
      return player;
    },
    bluetooth: () => bluetooth(native),
    clipboard: () => clipboard(native),
    weather,
    stats: () => stats(native, optimize),
    capture: () => capture(native)
  };

  function iconButton(label, path, action, shortLabel = label) {
    const control = btn('', action);
    control.className = 'notch-icon-button';
    control.setAttribute('aria-label', label);
    control.title = label;
    const icon = toolIcon(path);
    icon.setAttribute('width', '18');
    icon.setAttribute('height', '18');
    icon.firstElementChild.setAttribute('stroke-width', '1.75');
    const caption = node('span', 'notch-icon-label');
    caption.setAttribute('aria-hidden', 'true');
    caption.append(node('span', '', shortLabel));
    control.append(icon, caption);
    return control;
  }

  const sections = [
    ['hoy', 'Inicio', 'M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
    ['tareas', 'Tareas', 'M3 17l2 2 4-4M3 7l2 2 4-4M13 6h8M13 12h8M13 18h8'],
    ['focus', 'Mod Focus', 'M10 2h4M12 14l3-3M20 14a8 8 0 1 1-16 0 8 8 0 0 1 16 0z'],
    ['horario', 'Horario', 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01'],
    ['malla', 'Malla curricular', 'M5 3h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM7 11v4a2 2 0 0 0 2 2h4M15 13h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2z', 'Malla'],
    ['notas', 'Notas rápidas', 'M5 3h10l4 4v14H5zM14 3v5h5M8 12h8m-8 4h6', 'Notas'],
    ['asistente', 'Asistente IA', 'M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0zM20 3v4M22 5h-4M4 17v2M5 18H3']
  ];
  for (const [id, label, path, shortLabel] of sections) {
    const control = iconButton(label, path, () => window.switchTab(id), shortLabel);
    control.dataset.section = id;
    main.append(control);
  }
  const toggle = iconButton('Herramientas', 'M4 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM15 3h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM15 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1zM4 14h5a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-5a1 1 0 0 1 1-1z', () => {
    if (appState.activeTab === 'herramientas') window.switchTab('hoy');
    else window.switchTab('herramientas');
  });
  toggle.setAttribute('aria-controls', extra.id);
  toggle.dataset.section = 'herramientas';
  main.append(toggle);
  const definitions = {
    sections: [...sections.map(([id, title]) => [id, title]), ['herramientas', 'Herramientas']],
    tools: tools.map(([id, title]) => [id, title])
  };
  const defaults = group => definitions[group].map(([id]) => id);
  const normalize = group => {
    const saved = Array.isArray(order[group]) ? order[group] : [];
    const ids = defaults(group);
    return [...new Set([...saved.filter(id => ids.includes(id)), ...ids])];
  };
  let iconOrder = { sections: normalize('sections'), tools: normalize('tools') };
  const primaryButtons = new Map([...main.querySelectorAll('button')].map(button => [button.dataset.section, button]));
  const firstTool = () => iconOrder.tools.find(id => enabled[id]);

  function applyOrder() {
    for (const id of iconOrder.sections) main.append(primaryButtons.get(id));
    // The tools always open immediately to the right of their button.
    toggle.after(extra);
    const buttons = new Map([...extra.children].map(button => [button.dataset.tool, button]));
    for (const id of iconOrder.tools) if (buttons.has(id)) extra.append(buttons.get(id));
    updateFades();
  }

  function orderSettings() {
    const pane = node('div', 'preview-settings-pane toolbar-order-pane');
    const heading = node('h2', 'panel-title', 'Barra superior');
    const status = node('p', 'malla-source-note');
    status.setAttribute('role', 'status');
    const groups = node('div', 'toolbar-order-groups');
    const reset = btn('Restablecer orden', () => {
      iconOrder = { sections: defaults('sections'), tools: defaults('tools') };
      commitOrder('Orden original restaurado.');
      reset.focus();
    });
    function commitOrder(message, focusKey) {
      applyOrder();
      onOrderChange?.({ sections: [...iconOrder.sections], tools: [...iconOrder.tools] });
      render();
      status.textContent = message;
      if (focusKey) {
        const control = groups.querySelector(`[data-move="${focusKey}"]`);
        if (control && !control.disabled) control.focus({ preventScroll: true });
        else control?.closest('li').focus({ preventScroll: true });
      }
    }
    function render() {
      groups.replaceChildren();
      for (const [key, title] of [['sections', 'Secciones'], ['tools', 'Herramientas']]) {
        const group = node('section', 'toolbar-order-group');
        const list = node('ol');
        const captions = new Map(definitions[key]);
        iconOrder[key].forEach((id, index) => {
          const label = captions.get(id);
          const row = node('li');
          row.tabIndex = -1;
          row.append(node('span', '', label));
          for (const [direction, glyph, text] of [[-1, 'M5 15l7-7 7 7', 'Subir'], [1, 'M5 9l7 7 7-7', 'Bajar']]) {
            const property = `${key}-${id}-${direction}`;
            const move = btn('', () => {
              const next = index + direction;
              [iconOrder[key][index], iconOrder[key][next]] = [iconOrder[key][next], iconOrder[key][index]];
              commitOrder(`${label}, posición ${next + 1}.`, property);
            });
            move.dataset.move = property;
            move.setAttribute('aria-label', text + ' ' + label);
            move.title = text + ' ' + label;
            move.disabled = index + direction < 0 || index + direction >= iconOrder[key].length;
            move.append(toolIcon(glyph));
            row.append(move);
          }
          list.append(row);
        });
        group.append(node('h3', '', title), list);
        groups.append(group);
      }
    }
    pane.append(heading, groups, reset, status);
    render();
    return pane;
  }
  const settings = iconButton('Ajustes',
    'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    () => window.switchTab('ajustes'));
  settings.dataset.section = 'ajustes';
  strip.append(main);
  left.append(strip);
  right.prepend(settings);
  right.append(iconButton('Apagar Notch', 'M12 2v10M18.4 6.6a9 9 0 1 1-12.77.04', onShutdown || (() => {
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
    scheduleReveal();
    if (focus) window.applyL2Dims?.();
  }
  function section(tab) {
    const open = tab === 'herramientas';
    extra.hidden = !open || !extra.childElementCount;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.classList.toggle('active', open);
    for (const control of header.querySelectorAll('[data-section]')) {
      if (control.dataset.section === tab) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
    }
    if (open) select(current);
    else {
      modules.get(current)?.leave?.();
      current = firstTool();
    }
    scheduleReveal();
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
    if (!enabled[current]) current = firstTool();
    applyOrder();
    if (!current) panel.replaceChildren(caption('Activa una herramienta en Ajustes → Módulos.'));
    section(appState.activeTab);
  }
  configure(widgets);
  function level(open) {
    if (!open) modules.get(current)?.leave?.();
    else {
      if (appState.activeTab === 'herramientas') select(current);
      scheduleReveal();
    }
  }
  return { configure, section, level, orderSettings, isQuiet: () => quiet, isEco: () => eco };
}


export { mountNotchToolbar, tools, toolIcon, widgetPreferences };
