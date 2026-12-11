(() => {
const { graphCourses, listCourses } = (() => {
const cell = { w: 142, h: 58, x: 174, y: 77, left: 14, top: 43 };
const NS = 'http://www.w3.org/2000/svg';

function layoutCourses(courses) {
  const groups = new Map();
  for (const course of courses) {
    const group = groups.get(course.cycle) || [];
    group.push(course);
    groups.set(course.cycle, group);
  }
  const cycles = [...groups.entries()].sort(([a], [b]) => a - b);
  const nodes = cycles.flatMap(([, group], column) => group.map((course, row) => ({
    ...course, x: cell.left + column * cell.x, y: cell.top + row * cell.y
  })));
  const byId = new Map(nodes.map(node => [node.id, node]));
  const edges = nodes.flatMap(target => target.prereqs.flatMap(id => {
    const source = byId.get(id);
    return source && source !== target ? [{ source, target }] : [];
  }));
  return {
    cycles, nodes, edges,
    width: cell.left * 2 + Math.max(0, cycles.length - 1) * cell.x + cell.w,
    height: cell.top + Math.max(1, ...cycles.map(([, group]) => group.length)) * cell.y
  };
}

function element(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}

const cycleName = cycle => cycle === 0 ? 'Formación adicional' : `Ciclo ${cycle}`;

function listCourses(container, courses, detail) {
  container.replaceChildren();
  const { cycles } = layoutCourses(courses);
  for (const [cycle, items] of cycles) {
    const group = element('details', 'malla-cycle');
    group.open = true;
    const list = element('ul', 'malla-course-list');
    for (const course of items) {
      const label = course.code ? `${course.code} · ${course.name}` : course.name;
      const row = element('li');
      const details = element('details');
      const heading = element('summary', '', label);
      const body = element('div','curr-detail');
      heading.append(element('span','malla-course-meta', course.credits + ' cr · ' + course.state));
      detail(body, course);
      details.append(heading,body);
      row.append(details);
      list.append(row);
    }
    group.append(element('summary', '', `${cycleName(cycle)} · ${items.length}`), list);
    container.append(group);
  }
}

function graphCourses(container, courses, detail) {
  const { cycles, nodes, edges, width, height } = layoutCourses(courses);
  const frame = element('div', 'preview-graph-scroll');
  const stage = element('div', 'preview-graph-stage');
  const inspector = element('p', 'preview-graph-inspector', 'Selecciona un curso para consultar sus requisitos.');
  inspector.setAttribute('aria-live', 'polite');
  frame.tabIndex = 0;
  frame.setAttribute('role', 'region');
  frame.setAttribute('aria-label', 'Grafo de cursos desplazable');
  stage.style.width = width + 'px';
  stage.style.height = height + 'px';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-hidden', 'true');
  const lines = edges.map(({ source, target }) => {
    const line = document.createElementNS(NS, 'path');
    const forward = target.x > source.x;
    const x1 = source.x + cell.w;
    const x2 = forward ? target.x : target.x + cell.w;
    const bend = forward ? (x1 + x2) / 2 : Math.max(x1, x2) + 13;
    const y1 = source.y + cell.h / 2;
    const y2 = target.y + cell.h / 2;
    line.setAttribute('d', `M${x1},${y1} C${bend},${y1} ${bend},${y2} ${x2},${y2}`);
    svg.append(line);
    return { source, target, line };
  });
  stage.append(svg);
  cycles.forEach(([cycle], column) => {
    const label = element('span', 'preview-cycle-label', cycleName(cycle));
    label.style.left = cell.left + column * cell.x + 'px';
    stage.append(label);
  });
  let selected;
  nodes.forEach(course => {
    const button = element('button', 'preview-course');
    button.type = 'button';
    button.style.left = course.x + 'px';
    button.style.top = course.y + 'px';
    button.dataset.state = course.state;
    button.title = course.name;
    button.setAttribute('aria-pressed', 'false');
    button.append(element('strong', '', course.name), element('small', '', `${course.credits} cr${course.state ? ' · ' + course.state : ''}`));
    button.addEventListener('click', () => {
      selected?.setAttribute('aria-pressed', 'false');
      selected = button;
      button.setAttribute('aria-pressed', 'true');
      lines.forEach(({ source, target, line }) => line.classList.toggle('selected', source.id === course.id || target.id === course.id));
      detail(inspector, course);
    });
    stage.append(button);
  });
  frame.append(stage);
  container.replaceChildren(frame, inspector);
}

return { graphCourses, listCourses };
})();
const { mountNotchToolbar, toolbarIconLabels, tools, toolIcon, widgetPreferences, normalizeToolOrder } = (() => {
const gear = lyraPaths.quick;
const tools = [
  ['quick', 'Ajustes rápidos', gear],
  ['media', 'Música', lyraPaths.media],
  ['stats', 'Rendimiento', lyraPaths.stats],
];

const toolbarSections = [
  ['hoy', 'Inicio', lyraPaths.hoy],
  ['tareas', 'Tareas', lyraPaths.tareas],
  ['focus', 'Mod Focus', lyraPaths.focus],
  ['horario', 'Horario', lyraPaths.horario],
  ['malla', 'Malla curricular', lyraPaths.malla, 'Malla'],
  ['asistente', 'Asistente básico', lyraPaths.asistente],
  ['notas', 'Notas rápidas', lyraPaths.notas, 'Notas']
];

const toolbarIconLabels = [
  ...toolbarSections.map(([id,label]) => [id,label]),
  ['herramientas','Herramientas'], ['ajustes','Ajustes'],
  ['anclar','Anclar'], ['apagar','Apagar Notch'],
  ...tools.map(([id,label]) => [id,label])
];
const toolbarCampusColors = {
  hoy:['#f89973','#bb471f'], tareas:['#f4c468','#995e08'], focus:['#ff80a7','#bc315b'],
  horario:['#65d8cb','#12756b'], malla:['#96bbff','#2b5db8'], asistente:['#baa4fc','#6742b1'],
  notas:['#b7dc78','#527719'], herramientas:['#e7a2ce','#913d73'], ajustes:['#c8c2ae','#625c49'],
  anclar:['#aacdaa','#427146'], apagar:['#f68c85','#b53d38'],
  quick:['#e8c28a','#876022'], bluetooth:['#9dbbfa','#3567b0'], media:['#e99bb9','#9e3f65'],
  clipboard:['#8dddbd','#13785b'], weather:['#e9ba68','#925f14'], stats:['#bca0fa','#6d40a8'],
  capture:['#f8a38b','#a64f38']
};
const DEFAULT_WIDGETS = Object.fromEntries(tools.map(([id]) => [id, true]));
const toolsById = new Map(tools.map(item => [item[0], item]));

function normalizeToolOrder(saved) {
  const ids = tools.map(([id]) => id);
  const kept = Array.isArray(saved) ? saved.filter((id, index) => ids.includes(id) && saved.indexOf(id) === index) : [];
  return [...kept, ...ids.filter(id => !kept.includes(id))];
}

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
Object.assign(NT_ICON, { plus: 'M12 5v14M5 12h14', pushpin: 'M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z' });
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

function quickNotes() {
  const KEY = 'lyra_notch_quick_notes_v1';
  const DRAFT = 'lyra_notch_quick_note_draft';
  let items = [];
  try {
    const saved = JSON.parse(lyraDemoStorage.getItem(KEY) || '[]');
    if (Array.isArray(saved)) items = saved.filter(note => note && typeof note.text === 'string' && note.id).slice(0, 200);
  } catch { /* sin almacenamiento disponible */ }
  const persist = () => {
    try { lyraDemoStorage.setItem(KEY, JSON.stringify(items)); } catch { /* las notas siguen en memoria */ }
  };
  const ago = at => {
    const seconds = Math.max(0, Math.round((Date.now() - at) / 1000));
    if (seconds < 45) return 'justo ahora';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `hace ${minutes} min`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `hace ${hours} h`;
    return `hace ${Math.round(hours / 24)} d`;
  };

  const root = node('section', 'nt-root nt-notes');
  const compose = node('div', 'nt-note-compose');
  const area = node('textarea', 'nt-note-input');
  area.rows = 2;
  area.maxLength = 2000;
  area.placeholder = 'Escribe una nota rápida…';
  area.setAttribute('aria-label', 'Nueva nota');
  try { area.value = lyraDemoStorage.getItem(DRAFT) || ''; } catch { /* sin borrador */ }
  const meta = node('span');
  const bar = node('div', 'nt-note-bar');
  bar.append(meta, ntBtn('Guardar', NT_ICON.plus, save, 'nt-note-save'));
  compose.append(area, bar);
  const search = node('input', 'nt-note-search');
  search.type = 'search';
  search.placeholder = 'Buscar en tus notas';
  search.setAttribute('aria-label', 'Buscar en tus notas');
  search.hidden = true;
  const status = node('p', 'nt-note-status');
  status.setAttribute('role', 'status');
  const list = node('div', 'nt-note-list');
  root.append(compose, search, status, list);

  let removed = null;
  let statusTimer = 0;
  const fit = () => {
    area.style.height = 'auto';
    area.style.height = `${Math.min(area.scrollHeight, 120)}px`;
    meta.textContent = `${area.value.length}/2000 · Ctrl+Enter para guardar`;
  };
  area.addEventListener('input', () => {
    fit();
    try { lyraDemoStorage.setItem(DRAFT, area.value); } catch { /* sin borrador */ }
    lyraCatInteraction.noteInput(Boolean(area.value.trim()));
  });
  area.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') { event.preventDefault(); save(); }
  });
  search.addEventListener('input', () => render());

  function flash(text) {
    clearTimeout(statusTimer);
    status.textContent = text;
    statusTimer = setTimeout(() => { status.textContent = ''; }, 1800);
  }
  function save() {
    const text = area.value.trim();
    if (!text) {
      compose.classList.remove('shake');
      void compose.offsetWidth;
      compose.classList.add('shake');
      area.focus();
      return;
    }
    const note = { id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`, text, at: Date.now(), pinned: false };
    items.unshift(note);
    if (items.length > 200) { const cut = items.map(n => !n.pinned).lastIndexOf(true); items.splice(cut > -1 ? cut : items.length - 1, 1); }
    persist();
    area.value = '';
    try { lyraDemoStorage.removeItem(DRAFT); } catch { /* sin borrador */ }
    fit();
    render(note.id);
    lyraCatInteraction.noteSaved();
    area.focus();
  }
  function remove(note, wrap) {
    wrap.classList.add('removing');
    setTimeout(() => {
      const index = items.indexOf(note);
      if (index === -1) return;
      items.splice(index, 1);
      removed = { note, index };
      persist();
      render();
      const undo = node('button', '', 'Deshacer');
      undo.type = 'button';
      undo.addEventListener('click', () => {
        if (!removed) return;
        items.splice(Math.min(removed.index, items.length), 0, removed.note);
        const id = removed.note.id;
        removed = null;
        clearTimeout(statusTimer);
        status.replaceChildren();
        persist();
        render(id);
        lyraCatInteraction.play('deshace');
      });
      clearTimeout(statusTimer);
      status.replaceChildren(document.createTextNode('Nota eliminada · '), undo);
      statusTimer = setTimeout(() => { removed = null; status.replaceChildren(); }, 6000);
    }, 300);
  }
  function action(icon, label, run, pressed) {
    const control = node('button', 'nt-note-act');
    control.type = 'button';
    control.title = label;
    control.setAttribute('aria-label', label);
    if (pressed !== undefined) control.setAttribute('aria-pressed', String(pressed));
    control.append(ntIcon(icon, 14));
    control.addEventListener('click', run);
    return control;
  }
  function noteEl(note, fresh) {
    const wrap = node('div', `nt-note${note.pinned ? ' pinned' : ''}${fresh ? ' fresh' : ''}`);
    const inner = node('div');
    const body = node('div', 'nt-note-body');
    const text = node('div', 'nt-note-text', note.text);
    text.tabIndex = 0;
    text.title = 'Clic para editar';
    text.setAttribute('role', 'button');
    text.setAttribute('aria-label', `Editar nota: ${note.text.slice(0, 40)}`);
    const edit = () => {
      const field = node('textarea', 'nt-note-input editing');
      field.value = note.text;
      field.maxLength = 2000;
      field.rows = Math.min(6, note.text.split('\n').length + 1);
      text.replaceWith(field);
      field.focus();
      field.setSelectionRange(field.value.length, field.value.length);
      let cancelled = false;
      field.addEventListener('keydown', event => {
        if (event.key === 'Escape') { cancelled = true; field.blur(); }
        else if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') field.blur();
      });
      field.addEventListener('blur', () => {
        const value = field.value.trim();
        if (!cancelled && value && value !== note.text) { note.text = value; persist(); }
        render();
      });
    };
    text.addEventListener('click', edit);
    text.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); edit(); } });
    const info = node('div', 'nt-note-meta');
    info.append(node('span', '', ago(note.at)), node('span', 'sp'),
      action(NT_ICON.pushpin, note.pinned ? 'Quitar de fijadas' : 'Fijar arriba', () => { note.pinned = !note.pinned; persist(); render(); }, Boolean(note.pinned)),
      action(NT_ICON.trash, 'Eliminar nota', () => remove(note, wrap)));
    body.append(text, info);
    inner.append(body);
    wrap.append(inner);
    return wrap;
  }
  function render(freshId) {
    if (items.length < 6 && search.value) search.value = '';
    const query = search.value.trim().toLowerCase();
    const shown = items.filter(note => !query || note.text.toLowerCase().includes(query))
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.at - a.at);
    search.hidden = items.length < 6;
    list.replaceChildren();
    if (!shown.length) {
      list.append(node('p', 'nt-note-empty', items.length ? 'Ninguna nota coincide con tu búsqueda.' : 'Aún no tienes notas. Escribe la primera arriba y fíjala si quieres tenerla siempre a mano.'));
    }
    for (const note of shown) list.append(noteEl(note, note.id === freshId));
  }
  fit();
  render();
  return { element: root, enter: () => { fit(); render(); } };
}

function quickSettings(settings) {
  const { native } = settings;
  const root = node('section', 'nt-root');
  const status = node('span', '', native ? '' : 'Beta: Luz atenúa el notch y Volumen controla el reproductor de Lyra. El control real del equipo llega con Windows.');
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

function mediaPlayer(native) {
  const audio = node('audio');
  audio.preload = 'metadata';
  const file = node('input');
  file.type = 'file'; file.accept = 'audio/*'; file.multiple = true; file.hidden = true;
  const root = node('section', 'nt-media');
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
  root.append(art, main, file, audio);

  let queue = [], index = 0, url, shuffle = false, repeat = 0, remote = false, timer, shownCover, lastState = {};
  const format = sec => Number.isFinite(sec) ? Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0') : '0:00';

  function setCover(cover) {
    if (cover === shownCover) return;
    shownCover = cover;
    art.replaceChildren();
    if (cover) {
      const image = node('img');
      image.src = cover; image.alt = 'Portada';
      art.append(image);
    } else {
      art.append(ntIcon(NT_ICON.note, 38));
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

function mountNotchToolbar({ native, onShutdown, widgets = DEFAULT_WIDGETS, order } = {}) {
  const root = document.documentElement;
  root.classList.add('notch-top-navigation');
  const header = document.querySelector('.level2-topbar');
  const scroller = document.querySelector('.notch-main');
  const left = header.querySelector('.topbar-left');
  const right = header.querySelector('.level2-top-controls');
  let iconColors = {};
  let campusPalette = false;

  function iconColor(id) {
    return iconColors[id] || (campusPalette
      ? toolbarCampusColors[id][dark ? 0 : 1]
      : dark ? '#aaaaaf' : '#15191e');
  }

  function syncIcon(control) {
    const custom = iconColors[control.dataset.toolbarIcon];
    control.toggleAttribute('data-custom-color', Boolean(custom));
    if (custom) control.style.setProperty('--icon-custom', custom);
    else control.style.removeProperty('--icon-custom');
  }

  function registerIcon(control, id) {
    control.dataset.toolbarIcon = id;
    const [darkColor, lightColor] = toolbarCampusColors[id];
    control.style.setProperty('--icon-campus-dark', darkColor);
    control.style.setProperty('--icon-campus-light', lightColor);
    syncIcon(control);
    return control;
  }

  function syncNotesButtonColor() {
    const notes = iconColors.notas || (campusPalette ? iconColor('notas') : '');
    const fill = !notes || notes === '#000000' ? '#0a84ff' : notes;
    const linear = fill.slice(1).match(/../g).map(channel => {
      const value = parseInt(channel, 16) / 255;
      return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
    });
    const luminance = linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
    root.style.setProperty('--notes-save-fill', fill);
    root.style.setProperty('--notes-save-ink', luminance > .179 ? '#000' : '#fff');
  }

  function applyIconColors(palette, colors) {
    campusPalette = palette === 'campus';
    iconColors = colors;
    root.classList.toggle('campus-nav', campusPalette);
    header.querySelectorAll('[data-toolbar-icon]').forEach(syncIcon);
    syncNotesButtonColor();
  }
  const strip = node('div', 'notch-toolbar-strip');
  const main = node('nav', 'notch-primary-nav');
  main.setAttribute('aria-label', 'Secciones principales');
  const extra = node('nav', 'notch-extra-nav');
  extra.id = 'notchExtras';
  extra.setAttribute('aria-label', 'Herramientas de Lyra');
  extra.hidden = true;
  const tail = node('nav', 'notch-tail-nav');
  tail.setAttribute('aria-label', 'Ajustes de Lyra');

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
    for (const part of [header, strip, main, extra, tail]) watcher.observe(part);
  }
  const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches ||
    document.body.classList.contains('reduced-motion');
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
  function scheduleReveal(preferred) {
    const showActive = () => {
      const control = preferred?.offsetParent ? preferred :
        strip.querySelector('[aria-pressed="true"]') || strip.querySelector('[aria-current]');
      reveal(control);
    };
    clearTimeout(revealTimer);
    requestAnimationFrame(showActive);
    revealTimer = setTimeout(showActive, 340); /* después de abrirse la etiqueta */
  }
  let dark = true;
  let quiet = false;
  let eco = false;
  let playbackVolume = 100;
  let muted = false;
  let brightness = 100;
  try {
    const saved = JSON.parse(lyraDemoStorage.getItem('lyra_notch_standalone_quick_settings') || '{}');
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
    syncNotesButtonColor();
    dim.style.opacity = String((100 - brightness) / 100 * 0.8);
    try { lyraDemoStorage.setItem('lyra_notch_standalone_quick_settings', JSON.stringify({ dark, quiet, brightness, volume: playbackVolume, muted })); }
    catch { /* Settings remain available for this session. */ }
  }
  updateAppearance();

  const toolTab = 'herramienta';
  const panel = node('section', 'tab-panel notch-tool-view hidden');
  panel.id = `tab-${toolTab}`;
  panel.tabIndex = -1;
  scroller.append(panel);
  const shortTabs = window.LyraCore?.layout?.SHORT_TABS;
  if (shortTabs && !shortTabs.includes(toolTab)) shortTabs.push(toolTab);
  const notesPanel = node('section', 'tab-panel hidden');
  notesPanel.id = 'tab-notas';
  const notesHead = node('div', 'panel-header-row');
  const notesTitle = node('div');
  notesTitle.append(node('h1', 'panel-title', 'Notas rápidas'), node('p', 'panel-subtitle', 'Anota algo al vuelo durante esta demo.'));
  notesHead.append(notesTitle);
  const notesModule = quickNotes();
  notesPanel.append(notesHead, notesModule.element);
  scroller.append(notesPanel);
  if (shortTabs && !shortTabs.includes('notas')) shortTabs.push('notas');
  if (typeof ResizeObserver !== 'undefined') {
    let notesFrame = 0;
    let notesHeight = -1;
    new ResizeObserver(entries => {
      const height = Math.round(entries[0].contentRect.height);
      if (height === notesHeight) return;
      notesHeight = height;
      cancelAnimationFrame(notesFrame);
      notesFrame = requestAnimationFrame(() => {
        if (appState.notchLevel === 2 && appState.dynamicSize && appState.activeTab === 'notas') window.applyL2Dims?.();
      });
    }).observe(notesPanel);
  }
  const modules = new Map();
  let activeTool = null;
  let returnView = null;
  let enabled = widgets;
  let toolOrder = normalizeToolOrder(order);

  async function optimize() {
    eco = true;
    modules.get('media')?.optimize?.();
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
    stats: () => stats(native, optimize),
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

  for (const [id, label, path, shortLabel] of toolbarSections) {
    const control = iconButton(label, path, () => window.switchTab(id), shortLabel);
    control.dataset.section = id;
    main.append(registerIcon(control,id));
  }
  const toggle = iconButton('Herramientas', lyraPaths.herramientas, () => {
    const expanded = extra.hidden;
    extra.hidden = !expanded;
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.classList.toggle('active', expanded);
    if (!expanded) closeToolPanel();
    scheduleReveal(expanded ? extra.firstElementChild : toggle);
  });
  toggle.setAttribute('aria-controls', extra.id);
  toggle.setAttribute('aria-expanded', 'false');
  main.append(registerIcon(toggle,'herramientas'));
  const settings = iconButton('Ajustes',
    lyraPaths.ajustes,
    () => window.switchTab('ajustes'));
  settings.dataset.section = 'ajustes';
  tail.append(registerIcon(settings,'ajustes'));
  strip.append(main, extra, tail);
  left.prepend(strip);
  registerIcon(document.getElementById('pinNotchBtn'),'anclar');
  right.append(registerIcon(iconButton('Apagar Notch', 'M12 2v10M18.4 6.6a9 9 0 1 1-12.77.04', onShutdown || (() => {
    for (const instance of modules.values()) instance.disable?.();
    appState.isPinned = false;
    setNotchLevel(0);
    root.classList.add('notch-powered-off');
    lyraCatInteraction.settle();
    const restart = btn('Encender Lyra', () => {
      root.classList.remove('notch-powered-off');
      lyraCatInteraction.refreshStatus();
      restart.remove();
    });
    restart.className = 'btn-secondary notch-restart';
    document.body.append(restart);
    restart.focus();
  })),'apagar'));
  const gap = document.getElementById('hoyTimelineStrip');
  const gapHeading = node('div', 'card-top-row');
  gapHeading.append(node('span', 'card-label', 'Tiempo libre'));
  gap.classList.add('lyra-card', 'notch-gap-card');
  gap.prepend(gapHeading);
  document.querySelector('.hoy-grid').append(gap);

  function leaveActiveTool() {
    if (!activeTool) return;
    modules.get(activeTool)?.leave?.();
    extra.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
    activeTool = null;
  }

  function closeToolPanel(restoreFocus = false) {
    if (!activeTool) return false;
    const control = extra.querySelector('[aria-pressed="true"]');
    const previousView = returnView;
    if (appState.activeTab === toolTab && previousView) {
      window.switchTab(previousView.tab);
      scroller.scrollTop = previousView.scrollTop;
    } else {
      leaveActiveTool();
    }
    if (restoreFocus) control?.focus();
    return true;
  }

  function select(id, fromKeyboard) {
    if (activeTool === id) {
      closeToolPanel();
      return;
    }
    if (!activeTool) returnView = { tab: appState.activeTab, scrollTop: scroller.scrollTop };
    leaveActiveTool();
    activeTool = id;
    if (!modules.has(id)) modules.set(id, factories[id]());
    const selected = modules.get(id);
    panel.replaceChildren(selected.element);
    panel.setAttribute('aria-label', toolsById.get(id)[1]);
    const control = extra.querySelector(`[data-tool="${id}"]`);
    control.setAttribute('aria-pressed', 'true');
    window.switchTab(toolTab);
    selected.enter?.();
    scheduleReveal(control);
    if (fromKeyboard) panel.focus({ preventScroll: true });
  }

  function section(tab) {
    if (tab === 'notas') notesModule.enter?.();
    for (const control of header.querySelectorAll('[data-section]')) {
      if (control.dataset.section === tab) control.setAttribute('aria-current', 'page');
      else control.removeAttribute('aria-current');
    }
    if (tab !== toolTab) {
      leaveActiveTool();
      returnView = null;
    }
    scheduleReveal();
  }
  function configure(next, nextOrder) {
    enabled = next;
    if (nextOrder) toolOrder = normalizeToolOrder(nextOrder);
    closeToolPanel();
    for (const [id, instance] of modules) if (!enabled[id]) instance.disable?.();
    extra.replaceChildren();
    for (const id of toolOrder) {
      const item = toolsById.get(id);
      if (!item || !enabled[id]) continue;
      const control = iconButton(item[1], item[2], event => select(id, event.detail === 0));
      control.dataset.tool = id;
      control.setAttribute('aria-controls', panel.id);
      control.setAttribute('aria-pressed', 'false');
      extra.append(registerIcon(control,id));
    }
    if (!extra.childElementCount) extra.append(node('span', 'notch-tools-empty', 'Activa módulos en Ajustes'));
  }
  configure(widgets);
  section(appState.activeTab);
  function level(open) {
    if (open) scheduleReveal();
    else closeToolPanel();
  }
  return { configure, section, level, closeToolPanel, applyIconColors, iconColor, setDark(value) { dark = value; updateAppearance(); }, isQuiet: () => quiet, isEco: () => eco };
}

return { mountNotchToolbar, toolbarIconLabels, tools, toolIcon, widgetPreferences, normalizeToolOrder };
})();
(() => {

})();
(() => {

const storageKey = 'lyra_notch_standalone_preview_v1';
const preferences = { locale: 'es-PE', campusPalette: 'neutral', iconColors: {}, settingsIconMode: 'system', settingsIconColors: {}, semester: 0, showNames: false, shape: 'pill', notchCurve: 'soft', notchMotion: 'fluid', hoverMode: 'cat', hoverIn: '90', hoverOut: '300', plan: 'graph', rememberTab: false, lastTab: 'hoy', clock: 'activity', clockFormat: '24', focusStyle: 'ring', focusPet: 'cat', widgets: widgetPreferences(), order: normalizeToolOrder() };
const tabs = ['hoy', 'tareas', 'focus', 'horario', 'malla', 'asistente', 'notas', 'ajustes'];
let refs;
let hoverTimer;
let exitTimer;
let hovered = false;
let lastClass;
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
  try { lyraDemoStorage.setItem(storageKey, JSON.stringify(preferences)); } catch { /* preview available without storage */ }
}

function loadPreferences() {
  try {
    const saved = JSON.parse(lyraDemoStorage.getItem(storageKey) || '{}');
    if (LyraLanguage.languages.some(([locale]) => locale === saved.locale)) preferences.locale = saved.locale;
    if (['pill', 'bar'].includes(saved.shape)) preferences.shape = saved.shape;
    if (notchCurveOptions.some(([value]) => value === saved.notchCurve)) preferences.notchCurve = saved.notchCurve;
    if (['fluid', 'direct', 'instant'].includes(saved.notchMotion)) preferences.notchMotion = saved.notchMotion;
    const legacy = saved.opening === 'click' ? 'click' : saved.opening === 'hover' ? 'cat' : null;
    const mode = saved.hoverMode || legacy;
    if (['summary', 'cat', 'panel', 'click'].includes(mode)) preferences.hoverMode = mode;
    if (['0', '90', '250', '500'].includes(saved.hoverIn)) preferences.hoverIn = saved.hoverIn;
    if (['150', '300', '700', '1500'].includes(saved.hoverOut)) preferences.hoverOut = saved.hoverOut;
    if (['graph', 'list'].includes(saved.plan)) preferences.plan = saved.plan;
    preferences.rememberTab = saved.rememberTab === true;
    preferences.showNames = saved.showNames === true;
    preferences.semester = Number(saved.semester) || 0;
    preferences.campusPalette = saved.campusPalette === 'campus' ? 'campus' : 'neutral';
    for (const [id] of toolbarIconLabels) {
      const savedColor = saved.iconColors?.[id];
      if (typeof savedColor === 'string' && /^#[0-9a-f]{6}$/i.test(savedColor)) {
        preferences.iconColors[id] = savedColor.toLowerCase();
      }
    }
    if (['black', 'system', 'manual'].includes(saved.settingsIconMode)) preferences.settingsIconMode = saved.settingsIconMode;
    for (const id of Object.keys(settingIcons)) {
      const color = saved.settingsIconColors?.[id];
      if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) preferences.settingsIconColors[id] = color.toLowerCase();
    }
    document.documentElement.classList.toggle('show-nav-names', preferences.showNames);
    if (tabs.includes(saved.lastTab)) preferences.lastTab = saved.lastTab;
    if (['activity', 'class', 'time', 'date-time'].includes(saved.clock)) preferences.clock = saved.clock;
    if (['classic', 'ring', 'arc', 'dots', 'digital'].includes(saved.focusStyle)) preferences.focusStyle = saved.focusStyle;
    if (['cat', 'rabbit', 'owl', 'none'].includes(saved.focusPet)) preferences.focusPet = saved.focusPet;
    document.documentElement.dataset.focusStyle = preferences.focusStyle; document.documentElement.dataset.focusPet = preferences.focusPet;
    window.dispatchEvent(new Event('lyra-focus-style'));
    if (['12', '24'].includes(saved.clockFormat)) preferences.clockFormat = saved.clockFormat;
    preferences.widgets = widgetPreferences(saved.widgets);
    preferences.order = normalizeToolOrder(saved.order);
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
  if (appState.notchLevel === 2 || appState.isPinned) return;
  wakeRenderLoop();
  const mode = preferences.hoverMode;
  if (mode === 'click') { refs.notch.classList.add('preview-peek'); return; }
  hoverTimer = setTimeout(() => {
    if (!hovered || appState.notchLevel !== 0 || appState.isPinned || appState.isDraggingOverWindow
      || document.getElementById('btnPinFromLevel0').matches(':hover, :focus-visible')) return;
    if (mode === 'summary') { refs.notch.classList.add('preview-peek'); return; }
    if (lastPage() !== appState.activeTab) switchTab(lastPage());
    setNotchLevel(mode === 'panel' ? 2 : 1);
  }, Number(preferences.hoverIn));
}

function leave(event) {
  if (event.pointerType === 'touch') return;
  hovered = false;
  clearTimeout(hoverTimer);
  clearTimeout(exitTimer);
  exitTimer = setTimeout(() => {
    if (hovered || refs.notch.matches(':hover') || appState.isPinned || appState.isDraggingOverWindow) return;
    if (appState.notchLevel < 2) {
      if (appState.notchLevel === 1) setNotchLevel(0);
      refs.notch.classList.remove('preview-peek');
      return;
    }
    if (appState.isInputFocused || isTaskBusy() || appState.commandPaletteOpen ||
        refs.layer.contains(document.activeElement) &&
          document.activeElement.matches('input, select, textarea, [contenteditable=true], .size-preset-btn, #sizeModeGroup button, [data-toolbar-icon="herramientas"], [data-tool][aria-pressed="true"], :focus-visible') ||
        !appState.autoCollapse) return;
    setNotchLevel(0);
    refs.notch.classList.remove('preview-peek');
  }, Number(preferences.hoverOut));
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
  const normalize = text => String(text || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const courses = plan.rows.map((item, index) => ({
    ...item, id: item.code || 'local-' + index, cycle: Number(item.cycle), credits: Number(item.credits),
    state: plan.statuses?.[index] || 'Pendiente', rowIndex: index
  }));
  const aliases = new Map();
  for (const course of courses) {
    for (const alias of new Set([normalize(course.code), normalize(course.name)].filter(Boolean))) {
      aliases.set(alias, aliases.has(alias) ? null : course.id);
    }
  }
  for (const course of courses) {
    const req = normalize(course.requirements);
    const none = /^(ningun[oa]|sin (?:pre)?requisitos|no aplica|n\/a)\.?$/.test(req);
    const parts = none ? [] : req.split(/[,;]+/).map(normalize).filter(Boolean);
    course.prereqs = parts.map(part => aliases.get(part)).filter(Boolean);
    course.known = none || (parts.length > 0 && parts.length === course.prereqs.length);
    course.note = course.known ? '' : course.requirements || 'Requisitos por verificar';
  }
  return courses;
}

function courseModel(courses) {
  const byId = new Map(courses.map(course => [course.id, course]));
  const completed = course => ['Aprobado','Convalidado'].includes(course?.state);
  const credits = courses.reduce((sum, course) => sum + (completed(course) ? course.credits : 0), 0);
  const children = new Map(courses.map(course => [course.id, []]));
  for (const course of courses) {
    for (const id of course.prereqs) children.get(id)?.push(course);
    course.available = !completed(course) && course.state !== 'En curso' && course.known !== false &&
      course.prereqs.every(id => completed(byId.get(id))) && credits >= (course.minCredits || 0);
    if (course.available && course.state === 'Pendiente') course.state = 'Disponible';
  }
  function relations(course) {
    const required = course.prereqs.map(id => byId.get(id)?.name || id);
    if (course.minCredits) required.push(course.minCredits + ' créditos aprobados');
    if (course.note) required.push(course.note);
    const opens = children.get(course.id).map(child => child.name);
    return [required.join(' · ') || 'Sin prerrequisitos', opens.join(' · ') || 'Ningún curso vinculado'];
  }
  return { courses, relations };
}

function showCourseDetail(host, course, model, local) {
  const [requires, opens] = model.relations(course);
  if (requires !== 'Sin prerrequisitos') lyraCatInteraction.play('requisito');
  host.replaceChildren(create('strong', '', course.name),
    create('span', '', 'Requiere · ' + requires), create('span', '', 'Abre · ' + opens));
  host.classList.add('curr-detail');
  if (local) {
    const label = create('label', '', 'Mi avance');
    const select = create('select', 'lyra-select');
    for (const state of ['Pendiente','En curso','Aprobado']) select.add(new Option(state, state));
    select.value = local.statuses?.[course.rowIndex] || 'Pendiente';
    select.onchange = () => {
      local.statuses ||= {};
      local.statuses[course.rowIndex] = select.value;
      persistAppState();
      window.renderCurriculum();
    };
    label.append(select);
    host.append(label);
  }
}

function showAcademicSummary(model, local) {
  const { courses } = model;
  const current = courses.filter(course => course.state === 'En curso');
  const cycles = [...new Set(courses.map(course => course.cycle).filter(n => n > 0))].sort((a,b) => a-b);
  const enrolled = [...new Set(current.map(course => course.cycle).filter(n => n > 0))].sort((a,b) => a-b);
  const owner = local || preferences;
  const selected = cycles.includes(Number(owner.semester)) ? Number(owner.semester) : 0;
  const summary = refs.summary;
  const open = [...summary.children].map(item => item.open);
  function panel(title, metric, items, empty) {
    const panel = create('details');
    const heading = create('summary', '', title);
    heading.append(create('small', '', metric));
    panel.append(heading);
    if (items.length) {
      const list = create('ul');
      for (const item of items) list.append(create('li','',item.name));
      panel.append(list);
    } else panel.append(create('p','',empty));
    return panel;
  }
  const term = selected ? 'Ciclo ' + selected : enrolled.length ? (enrolled.length === 1 ? 'Ciclo ' : 'Ciclos ') + enrolled.join(' y ') : 'Elegir ciclo';
  const semester = panel('Mi semestre actual', term, selected ? courses.filter(c=>c.cycle===selected) : current,
    'Aún no hay cursos en curso.');
  const label = create('label', '', 'Ciclo del plan');
  const select = create('select','lyra-select');
  select.add(new Option('Según mis cursos en curso','0'));
  for (const cycle of cycles) select.add(new Option('Ciclo ' + cycle,String(cycle)));
  select.value = String(selected);
  select.onchange = () => {
    owner.semester = Number(select.value);
    if (local) persistAppState(); else store();
    showAcademicSummary(model, local);
    refs.summary.querySelector('select').focus();
  };
  label.append(select);
  semester.insertBefore(label,semester.children[1]);
  const available = courses.filter(course => course.available);
  const offered = panel('Cursos disponibles', available.length + (available.length === 1 ? ' curso' : ' cursos'), available,
    'Ningún curso pendiente tiene todos sus requisitos confirmados.');
  semester.open = !!open[0];
  offered.open = !!open[1];
  summary.replaceChildren(semester,offered);
}

function renderCurriculum() {
  if (!refs) return false;
  for (const control of refs.modes.querySelectorAll('button')) {
    const active = control.dataset.planMode === preferences.plan;
    control.classList.toggle('active', active);
    control.setAttribute('aria-pressed', String(active));
  }
  const local = appState.importedCurriculum;
  refs.restoreModel.classList.toggle('hidden', !local);
  refs.plan.hidden = !local && preferences.plan === 'graph';
  const courses = local ? localCourses(local) : demoCourses();
  const model = courseModel(courses);
  showAcademicSummary(model, local);
  if (refs.plan.hidden) {
    refs.plan.replaceChildren();
    return false;
  }

  refs.demo.classList.add('hidden');
  refs.imported.classList.add('hidden');
  const detail = (host, course) => showCourseDetail(host, course, model, local);
  const name = local ? local.name : 'Ingeniería en Inteligencia Artificial';
  refs.mallaSubtitle.textContent = local ? 'Malla local · ' + name : 'Plan de ejemplo · ' + name;
  refs.progress.textContent = `${courses.length} cursos · ${courses.reduce((n, item) => n + item.credits, 0).toLocaleString('es-PE')} cr`;
  if (!courses.length) refs.plan.replaceChildren(create('p', 'malla-source-note', 'Este plan no tiene cursos disponibles.'));
  else if (preferences.plan === 'list') listCourses(refs.plan, courses, detail);
  else graphCourses(refs.plan, courses, detail);
  return true;
}

function referenceTime() {
  if (appState.simulatedClock !== 'realtime' || appState.simulatedDayKey !== 'realtime') return null;
  const dateParts = Object.fromEntries(limaTime.formatToParts(new Date()).map(piece => [piece.type, piece.value]));
  const { year, month, day, hour, minute } = dateParts;
  const localWallTime = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
  return LyraCore.time.getReferenceContext(localWallTime, 'realtime', 'realtime');
}

function option(key, title, options) {
  const row = create('label', 'preview-picker');
  row.append(create('span', '', title));
  const select = create('select', 'lyra-select');
  if (key === 'locale') select.id = 'lyraLanguageSelect';
  for (const [value, text] of options) {
    const item = create('option', '', text);
    item.value = value;
    select.append(item);
  }
  select.value = String(preferences[key]);
  select.addEventListener('change', () => {
    preferences[key] = ['rememberTab','showNames'].includes(key) ? select.value === 'true' : select.value;
    if (key === 'rememberTab' && preferences.rememberTab) preferences.lastTab = appState.activeTab;
    if (key === 'shape') document.documentElement.dataset.previewShape = preferences.shape;
    if (key === 'notchMotion') document.documentElement.dataset.notchMotion = preferences.notchMotion;
    if (key.startsWith('focus')) { document.documentElement.dataset[key] = preferences[key]; window.dispatchEvent(new Event('lyra-focus-style')); }
    if (key === 'campusPalette') {
      refs.tools.applyIconColors(preferences.campusPalette, preferences.iconColors);
      refs.refreshIconColor?.();
    }
    if (key === 'settingsIconMode') refs.refreshSettingsIcons?.();
    if (key === 'showNames') document.documentElement.classList.toggle('show-nav-names', preferences.showNames);
    if (key.startsWith('clock')) updateClock(new Date());
    if (key === 'locale') {
      LyraLanguage.set(preferences.locale);
      updateWindowsClock();
      applyL2Dims();
    }
    store();
  });
  row.append(select);
  return row;
}

function iconColorEditor() {
  const editor = create('div', 'toolbar-color-editor');
  const iconLabel = create('label', '', 'Icono');
  const icon = create('select', 'lyra-select');
  for (const [id, title] of toolbarIconLabels) icon.add(new Option(title, id));
  iconLabel.append(icon);
  const colorLabel = create('label', '', 'Color');
  const color = create('input');
  color.type = 'color';
  colorLabel.append(color);
  const reset = button('Restablecer color', () => {
    delete preferences.iconColors[icon.value];
    apply();
    update();
  });
  function update() {
    color.value = refs.tools.iconColor(icon.value);
    reset.disabled = !Object.hasOwn(preferences.iconColors, icon.value);
  }
  function apply() {
    refs.tools.applyIconColors(preferences.campusPalette, preferences.iconColors);
    store();
  }
  icon.addEventListener('change', update);
  color.addEventListener('input', () => {
    preferences.iconColors[icon.value] = color.value;
    apply();
    reset.disabled = false;
  });
  editor.append(iconLabel, colorLabel, reset);
  refs.refreshIconColor = update;
  update();
  return editor;
}

function trackActive(host, activeSelector, sliderClass) {
  if (host.classList.contains('has-slider')) return;
  const slider = create('span', `track-slider ${sliderClass}`);
  slider.setAttribute('aria-hidden', 'true');
  host.classList.add('has-slider');
  host.prepend(slider);
  const place = animate => {
    if (!slider.isConnected) host.prepend(slider);
    const active = host.querySelector(activeSelector);
    if (!active || !active.offsetWidth) { host.classList.remove('ready'); return; }
    const instant = !animate || !host.classList.contains('ready');
    if (instant) host.classList.add('no-anim');
    slider.style.width = `${active.offsetWidth}px`;
    slider.style.height = `${active.offsetHeight}px`;
    slider.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
    host.classList.add('ready');
    if (instant) { void slider.offsetWidth; host.classList.remove('no-anim'); }
  };
  let frame = 0;
  const schedule = animate => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => place(animate)); };
  new MutationObserver(records => {
    if (records.some(record => record.target !== host || record.type === 'childList')) schedule(true);
  }).observe(host, { subtree: true, attributes: true, attributeFilter: ['class', 'aria-pressed', 'aria-selected'], childList: true });
  host.addEventListener('transitionend', event => {
    if (event.target.matches('.rail-caption')) schedule(false);
  });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => schedule(false)).observe(host);
  schedule(false);
}

function enhanceSliders() {
  for (const group of document.querySelectorAll('.segmented-group')) trackActive(group, '.seg-btn.active', 'seg-slider');
}

function flip(list, change) {
  const reduce = document.body.classList.contains('reduced-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const before = new Map([...list.children].map(row => [row, row.getBoundingClientRect().top]));
  change();
  if (reduce) return;
  for (const row of list.children) {
    const delta = before.get(row) - row.getBoundingClientRect().top;
    if (!delta) continue;
    row.style.transition = 'none';
    row.style.transform = `translateY(${delta}px)`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      row.style.transition = 'transform .4s cubic-bezier(.22, 1, .36, 1)';
      row.style.transform = '';
    }));
  }
}

const settingIcons = {
  general: {
    label: 'General', dark: '#c6ccd8', light: '#4b566b',
    outline: 'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11 M10 4a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm6 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Zm-8 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z'
  },
  appearance: {
    label: 'Apariencia', dark: '#d9b8fe', light: '#7044a1',
    outline: 'M12 3a9 9 0 1 0 0 18h1.1a1.9 1.9 0 0 0 1.4-3.2 1.4 1.4 0 0 1 1-2.3H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z',
    detail: 'M7.1 12h.1m2.1-4h.1m4.1-.5h.1m3.8 3h.1'
  },
  shape: {
    label: 'Forma y movimiento', dark: '#89d4fa', light: '#1c658a',
    outline: 'M3 5h18M5 5c2.9 0 2.7 5 5.7 5h2.6C16.3 10 16.1 5 19 5',
    detail: 'M7 14h9m-3-2 3 2-3 2m4 2H8m3-2-3 2 3 2'
  },
  widgets: {
    label: 'Módulos', dark: '#f4cb7d', light: '#815708',
    outline: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
    detail: 'M15.8 17h2.4M17 15.8v2.4'
  },
  privacy: {
    label: 'Privacidad y datos', dark: '#a5dec0', light: '#276949',
    outline: 'M12 3c2.2 1.8 4.4 2.6 7.5 3v5.4c0 4.2-2.8 7.5-7.5 9.6-4.7-2.1-7.5-5.4-7.5-9.6V6c3.1-.4 5.3-1.2 7.5-3Z M9 11h6v4.5H9zM10.2 11V9.8a1.8 1.8 0 1 1 3.6 0V11',
    detail: 'M12 13v.7'
  },

};

function applySettingsIconPalette(root) {
  root.dataset.settingsIcons = preferences.settingsIconMode;
  for (const element of root.querySelectorAll('[data-setting-ink]')) {
    const id = element.dataset.settingInk;
    const { dark, light } = settingIcons[id];
    element.style.setProperty('--settings-system-dark', dark);
    element.style.setProperty('--settings-system-light', light);
    const manual = preferences.settingsIconColors[id];
    if (manual) {
      const [red, green, blue] = manual.slice(1).match(/../g).map(value => parseInt(value, 16));
      const channel = value => value <= 10 ? value / 3294.6 : ((value / 255 + .055) / 1.055) ** 2.4;
      const luminance = .2126 * channel(red) + .7152 * channel(green) + .0722 * channel(blue);
      element.style.setProperty('--settings-manual', manual);
      element.style.setProperty('--settings-manual-bg', luminance < .18 ? '#eff1f5' : '#171a20');
    } else {
      element.style.removeProperty('--settings-manual');
      element.style.removeProperty('--settings-manual-bg');
    }
  }
}

function settingsIconEditor(root) {
  const editor = create('div', 'toolbar-color-editor settings-color-controls');
  const iconLabel = create('label', '', 'Categoría');
  const icon = create('select', 'lyra-select');
  for (const [id, item] of Object.entries(settingIcons)) icon.add(new Option(item.label, id));
  iconLabel.append(icon);
  const colorLabel = create('label', '', 'Color');
  const color = create('input');
  color.type = 'color';
  colorLabel.append(color);
  const reset = button('Usar color del sistema', () => {
    delete preferences.settingsIconColors[icon.value];
    apply();
  });
  const refresh = () => {
    editor.hidden = preferences.settingsIconMode !== 'manual';
    const theme = document.documentElement.classList.contains('notch-light') ? 'light' : 'dark';
    color.value = preferences.settingsIconColors[icon.value] || settingIcons[icon.value][theme];
    reset.disabled = !Object.hasOwn(preferences.settingsIconColors, icon.value);
    applySettingsIconPalette(root);
  };
  const apply = () => { refresh(); store(); };
  refs.refreshSettingsIcons = refresh;
  icon.addEventListener('change', refresh);
  color.addEventListener('input', () => {
    preferences.settingsIconColors[icon.value] = color.value;
    apply();
  });
  editor.append(iconLabel, colorLabel, reset);
  return editor;
}

const moduleInfo = {
  quick: 'Tema, brillo, volumen y modo silencio',
  bluetooth: 'Dispositivos Bluetooth cercanos',
  media: 'Reproductor de música',
  clipboard: 'Historial de lo que copias',
  weather: 'Clima y pronóstico',
  stats: 'Rendimiento del equipo',
  capture: 'Captura y recorte de pantalla'
};

function setGroup(title, description, ...rows) {
  const box = create('section', 'set-group');
  box.append(create('h3', '', title));
  if (description) box.append(create('p', '', description));
  const list = create('div', 'set-rows');
  list.append(...rows.filter(Boolean));
  box.append(list);
  return box;
}

function settingsPane(title, subtitle, ...groups) {
  const pane = create('div', 'preview-settings-pane');
  const header = create('header', 'ps-header');
  header.append(create('h2', 'panel-title', title), create('p', 'ps-sub', subtitle));
  pane.append(header, ...groups);
  return pane;
}

function modulesGroup() {
  const list = create('div', 'mod-list');
  const rows = new Map();
  const apply = () => refs.tools.configure(preferences.widgets, preferences.order);
  const paint = () => {
    preferences.order.forEach((id, index) => {
      const row = rows.get(id);
      const on = preferences.widgets[id];
      row.classList.toggle('on', on);
      const toggle = row.querySelector('[data-widget-toggle]');
      toggle.classList.toggle('on', on);
      toggle.setAttribute('aria-checked', String(on));
      row.querySelector('[data-dir="-1"]').disabled = index === 0;
      row.querySelector('[data-dir="1"]').disabled = index === preferences.order.length - 1;
    });
  };
  const reorder = () => preferences.order.forEach(id => list.append(rows.get(id)));
  const move = (id, step) => {
    const from = preferences.order.indexOf(id);
    const to = from + step;
    if (to < 0 || to >= preferences.order.length) return;
    flip(list, () => {
      [preferences.order[from], preferences.order[to]] = [preferences.order[to], preferences.order[from]];
      reorder();
    });
    store();
    apply();
    paint();
  };
  const arrow = (path, size = 12) => {
    const icon = toolIcon(path);
    icon.setAttribute('width', String(size));
    icon.setAttribute('height', String(size));
    return icon;
  };
  for (const id of preferences.order) {
    const [, label, path] = tools.find(item => item[0] === id);
    const row = create('div', 'mod-row');
    row.dataset.mod = id;
    const icon = create('span', 'mod-ico');
    const glyph = toolIcon(path);
    glyph.setAttribute('width', '17');
    glyph.setAttribute('height', '17');
    icon.append(glyph);
    const text = create('div');
    text.append(create('div', 'mod-name', label), create('div', 'mod-desc', moduleInfo[id] || ''));
    const arrows = create('div', 'mod-move');
    const up = button('', () => move(id, -1), 'mod-mv');
    up.dataset.dir = '-1';
    up.setAttribute('aria-label', `Subir ${label}`);
    up.append(arrow('M6 15l6-6 6 6'));
    const down = button('', () => move(id, 1), 'mod-mv');
    down.dataset.dir = '1';
    down.setAttribute('aria-label', `Bajar ${label}`);
    down.append(arrow('M6 9l6 6 6-6'));
    arrows.append(up, down);
    const toggle = create('button', 'switch-pill');
    toggle.type = 'button';
    toggle.dataset.widgetToggle = id;
    toggle.setAttribute('role', 'switch');
    toggle.setAttribute('aria-label', `Mostrar ${label}`);
    toggle.append(create('span', 'switch-knob'));
    toggle.addEventListener('click', () => {
      preferences.widgets[id] = !preferences.widgets[id];
      store();
      apply();
      paint();
    });
    row.append(icon, text, arrows, toggle);
    rows.set(id, row);
    list.append(row);
  }
  const reset = button('Restablecer módulos', () => {
    Object.assign(preferences.widgets, widgetPreferences());
    flip(list, () => { preferences.order = normalizeToolOrder(); reorder(); });
    store();
    apply();
    paint();
  });
  paint();
  return setGroup('Herramientas', null, list, reset);
}

const notchCurveOptions = [
  ['subtle', 'Sutil', 'M4 4C13 4 19 8 19 15C19 26 23 31 33 31H67C77 31 81 26 81 15C81 8 87 4 96 4Z'],
  ['soft', 'Suave', 'M1 4C16 4 24 9 24 17C24 27 31 31 41 31H59C69 31 76 27 76 17C76 9 84 4 99 4Z'],
  ['wide', 'Amplio', 'M1 4C19 4 30 10 30 19C30 27 38 31 47 31H53C62 31 70 27 70 19C70 10 81 4 99 4Z'],
  ['block', 'Bloque', 'M11 4H89V26Q89 31 84 31H16Q11 31 11 26Z']
];

function notchCurvePicker() {
  const picker = create('div', 'notch-shape-options');
  picker.setAttribute('role', 'radiogroup');
  picker.setAttribute('aria-label', 'Contorno del notch');
  for (const [value, title, path] of notchCurveOptions) {
    const label = create('label');
    const input = create('input');
    input.type = 'radio';
    input.name = 'notchCurve';
    input.value = value;
    input.checked = preferences.notchCurve === value;
    input.addEventListener('change', () => {
      preferences.notchCurve = value;
      document.documentElement.dataset.notchCurve = value;
      store();
    });
    const preview = create('span', 'notch-shape-option');
    const silhouette = toolIcon(path);
    silhouette.setAttribute('viewBox', '0 0 100 35');
    silhouette.removeAttribute('width');
    silhouette.removeAttribute('height');
    preview.append(silhouette, create('span', '', title));
    label.append(input, preview);
    picker.append(label);
  }
  return picker;
}

function arrangeSettings(root) {
  const take = (selector, wrapper) => root.querySelector(selector)?.closest(wrapper);
  const oldSize = take('#sizePresetsContainer', '.settings-box');
  const oldSidebar = take('#sidebarModeGroup', '.settings-box');
  const oldContext = take('#ctxModeGroup', '.settings-row');
  const backup = take('#btnExportJsonBackup', '.settings-row');
  const lab = root.querySelector('.qa-lab-box');
  const originalGrid = root.querySelector('.settings-toggles-grid');

  const general = settingsPane('General', 'Elige cómo se abre Lyra y cuándo debe cerrarse.',
    setGroup('Apertura y cierre', null,
      option('hoverMode', 'Al pasar el cursor', [['summary', 'Mostrar la píldora'], ['cat', 'Mostrar el resumen'], ['panel', 'Abrir el panel completo'], ['click', 'Abrir con clic o teclado']]),
      option('hoverIn', 'Retraso de apertura', [['0', 'Inmediato'], ['90', 'Corto (90 ms)'], ['250', 'Medio (250 ms)'], ['500', 'Largo (500 ms)']]),
      option('hoverOut', 'Retraso de cierre', [['150', 'Muy corto (150 ms)'], ['300', 'Normal (300 ms)'], ['700', 'Largo (0,7 s)'], ['1500', 'Muy largo (1,5 s)']]),
      take('#autoCollapseToggleBtn', '.settings-toggle-card')),
    setGroup('Sección inicial', null,
      option('rememberTab', 'Al abrir Lyra', [['false', 'Usar la sección actual'], ['true', 'Recordar la última sección']])),
    setGroup('Sonido', null, take('#focusSoundSettingBtn', '.settings-toggle-card')),
    setGroup('Idioma', null, option('locale', 'Idioma de la interfaz', LyraLanguage.languages)));

  const appearance = settingsPane('Apariencia', 'Personaliza la vista en reposo, los iconos y tus tarjetas.',
    setGroup('Notch cerrado', null,
      option('shape', 'Vista en reposo', [['bar', 'Barra fina'], ['pill', 'Píldora']]),
      option('clock', 'Contenido de la píldora', [['activity', 'Actividad de Lyra'], ['class', 'Siguiente clase'], ['time', 'Hora'], ['date-time', 'Fecha y hora']]),
      option('clockFormat', 'Formato del reloj', [['24', '24 horas'], ['12', '12 horas']]),
      take('#catCommentsToggleBtn', '.settings-toggle-card'), oldContext),
    setGroup('Barra superior', null,
      option('showNames', 'Nombre de las secciones', [['false', 'Solo la sección activa'], ['true', 'Todos en paneles anchos']]),
      option('campusPalette', 'Paleta de iconos', [['neutral', 'Neutros'], ['campus', 'Colores del campus']]),
      iconColorEditor()),
    setGroup('Iconos de Ajustes', null,
      option('settingsIconMode', 'Color', [['black', 'Negro'], ['system', 'Colores del sistema'], ['manual', 'Colores personalizados']]),
      settingsIconEditor(root)),
    setGroup('Panel de inicio', 'Elige tus tarjetas y cambia su orden.', document.getElementById('hoyWidgetsBox')),
    setGroup('Mod Focus', null,
      option('focusStyle', 'Estilo del reloj', [['classic', 'Anillo simple'], ['ring', 'Anillo con marcas'], ['arc', 'Arco con perilla'], ['dots', 'Puntos'], ['digital', 'Digital con pista']]),
      option('focusPet', 'Compañero', [['cat', 'Gato'], ['rabbit', 'Conejo'], ['owl', 'Búho'], ['none', 'Sin compañero']])));

  const shape = settingsPane('Forma y movimiento', 'Ajusta el contorno, la expansión y el tamaño del panel.',
    setGroup('Contorno', 'Cambia las curvas del resumen y del panel abierto.', notchCurvePicker()),
    setGroup('Expansión', 'En modo fluido, el contorno se ensancha antes de que aparezca el contenido.',
      option('notchMotion', 'Animación de apertura y cierre', [['fluid', 'Fluida'], ['direct', 'Rápida'], ['instant', 'Instantánea']]),
      take('#reducedMotionToggleBtn', '.settings-toggle-card')),
    setGroup('Tamaño del panel', null, oldSize, take('#sizeModeGroup', '.settings-toggle-card')));

  const widgetPane = settingsPane('Módulos', 'Elige el orden y las herramientas que quieres tener a mano.', modulesGroup());
  widgetPane.dataset.settingInk = 'widgets';

  const privacy = settingsPane('Privacidad y datos', 'Gestiona el bloqueo de Lyra y tus copias de seguridad.',
    setGroup('Sesión', null,
      take('#inactivityTimeoutSelect', '.settings-toggle-card'),
      button('Bloquear sesión', () => document.getElementById('btnQuickLock').click())),
    setGroup('Datos', null, backup),
    setGroup('Laboratorio', 'Simula el horario y las sesiones de Focus.', lab));

  originalGrid.remove();
  // Los controles de la barra principal clásica siguen disponibles para inicializar sus preferencias.
  oldSidebar.hidden = document.documentElement.classList.contains('notch-top-navigation');
  if (!oldSidebar.hidden) shape.lastElementChild.querySelector('.set-rows').append(oldSidebar);

  const wrapper = create('div', 'preview-settings-layout');
  const rail = create('div', 'preview-settings-rail');
  const nav = create('div', 'preview-settings-nav');
  nav.setAttribute('role', 'tablist');
  nav.setAttribute('aria-label', 'Categorías de ajustes');
  nav.setAttribute('aria-orientation', 'vertical');
  rail.append(nav);
  const area = create('div', 'preview-settings-area');
  const categories = [
    ['general', general], ['appearance', appearance], ['shape', shape],
    ['widgets', widgetPane], ['privacy', privacy]
  ].map(([key, pane]) => {
    const { label, outline, detail } = settingIcons[key];
    const control = button('', () => selectCategory(key), 'settings-category');
    control.dataset.settings = key;
    control.dataset.settingInk = key;
    control.id = `settings-tab-${key}`;
    control.title = label;
    control.setAttribute('role', 'tab');
    control.setAttribute('aria-label', label);
    control.setAttribute('aria-controls', `settings-pane-${key}`);
    const badge = create('span', 'settings-category-icon');
    const icon = toolIcon(outline);
    icon.setAttribute('width', '19');
    icon.setAttribute('height', '19');
    if (detail) {
      const accents = icon.firstElementChild.cloneNode();
      accents.setAttribute('d', detail);
      accents.setAttribute('stroke-width', key === 'appearance' ? '2.5' : '1.35');
      accents.classList.add('settings-icon-detail');
      icon.append(accents);
    }
    badge.append(icon);
    control.append(badge, create('span', '', key === 'shape' ? 'Forma del notch' : label));
    pane.id = `settings-pane-${key}`;
    pane.setAttribute('role', 'tabpanel');
    pane.setAttribute('aria-labelledby', control.id);
    pane.tabIndex = 0;
    nav.append(control);
    area.append(pane);
    return { key, control, pane };
  });
  function selectCategory(key, resize = true) {
    for (const category of categories) {
      const active = category.key === key;
      category.pane.hidden = !active;
      category.control.setAttribute('aria-selected', String(active));
      category.control.tabIndex = active ? 0 : -1;
    }
    area.scrollTop = 0;
    if (resize) applyL2Dims();
  }
  nav.addEventListener('keydown', event => {
    const from = categories.findIndex(({ control }) => control === event.target);
    if (from === -1) return;
    const last = categories.length - 1;
    const target = { ArrowUp: (from + last) % categories.length, ArrowDown: (from + 1) % categories.length, Home: 0, End: last }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    const { key, control } = categories[target];
    selectCategory(key);
    control.focus();
  });
  wrapper.append(rail, area);
  root.querySelector(':scope > h1').after(wrapper);
  refs.refreshSettingsIcons();
  selectCategory('general', false);
  trackActive(nav, '[aria-selected="true"]', 'ps-slider');
}

function init() {
  loadPreferences();
  LyraLanguage.set(preferences.locale);
  document.documentElement.classList.add('lyra-preview');
  document.documentElement.dataset.previewShape = preferences.shape;
  document.documentElement.dataset.notchCurve = preferences.notchCurve;
  document.documentElement.dataset.notchMotion = preferences.notchMotion;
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
  refs.pillActivity = document.getElementById('labelLevel0');
  refs.clock = create('time', 'pill-label-text');
  refs.clock.hidden = true;
  document.getElementById('viewLevel0').append(refs.clock, bars);
  refs.notch.addEventListener('pointerenter', enter);
  refs.notch.addEventListener('pointerleave', leave);
  refs.notch.addEventListener('focusout', () => {
    if (!hovered && appState.notchLevel === 2) leave({ pointerType: 'mouse' });
  });
  refs.layer.inert = true;
  refs.modes = viewPicker();
  refs.localInputs[0].parentElement.prepend(refs.modes);
  refs.imported.after(refs.plan);
  refs.summary = create('div','curr-summary');
  refs.imported.before(refs.summary);
  refs.tools = mountNotchToolbar({ widgets: preferences.widgets, order: preferences.order });
  window.LyraQuickSettings = refs.tools;
  refs.tools.applyIconColors(preferences.campusPalette, preferences.iconColors);
  arrangeSettings(document.getElementById('tab-ajustes'));
  enhanceSliders();
  if (preferences.rememberTab) switchTab(preferences.lastTab);

}

function updateClock(now, status) {
  if (!refs) return;
  if (status) lastClass = status;
  refs.clock.hidden = preferences.clock === 'activity';
  refs.pillActivity.hidden = !refs.clock.hidden;
  if (refs.clock.hidden) return;
  if (preferences.clock === 'class') {
    const text = lastClass?.pillLong || 'Sin horario';
    if (refs.clock.textContent !== text) {
      refs.clock.textContent = text;
      refs.clock.classList.remove('v9-swap');
      void refs.clock.offsetWidth;
      refs.clock.classList.add('v9-swap');
    }
    refs.clock.removeAttribute('datetime');
    return;
  }
  const time = new Intl.DateTimeFormat(LyraLanguage.locale(), {
    hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima', hour12: preferences.clockFormat === '12'
  }).format(now);
  const date = preferences.clock === 'date-time' ?
    new Intl.DateTimeFormat(LyraLanguage.locale(), { day: 'numeric', month: 'short', timeZone: 'America/Lima' }).format(now) + ' · ' : '';
  refs.clock.textContent = date + time;
  refs.clock.dateTime = now.toISOString();
}

window.LyraPreview = {
  updateClock, init, renderCurriculum, referenceTime,
  section(tab) {
    refs?.tools.section(tab);
    if (tab === 'ajustes') {
      refs?.refreshIconColor?.();
      refs?.refreshSettingsIcons?.();
    }
    if (!refs || !preferences.rememberTab || !tabs.includes(tab)) return;
    preferences.lastTab = tab;
    store();
  },
  level(level) {
    if (!refs) return;
    refs.layer.inert = level !== 2;
    refs.tools.level(level === 2);
    if (level === 2) refs.notch.classList.remove('preview-peek');
  },
  canRest: () => refs?.tools.isEco() || !hovered && appState.notchLevel === 0 && !appState.isDraggingOverWindow
};

})();
})();
