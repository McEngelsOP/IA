const key = 'lyra_notch_v8_notes';
const node = (tag, text = '', className = '') => {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
};

export function mountNotes(onWriting = () => {}) {
  let notes = [];
  try {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(stored)) notes = stored.filter(note =>
      typeof note?.id === 'string' && typeof note.title === 'string' && typeof note.body === 'string');
  } catch { /* The editor also works without access to storage. */ }
  let editing = null;
  let removed;
  const section = node('section', '', 'tab-panel hidden v8-notes');
  section.id = 'tab-notas';
  const header = node('header', '', 'panel-header-row');
  const heading = node('div');
  heading.append(node('h1', 'Notas rápidas', 'panel-title'),
    node('p', 'Se guardan en este navegador.', 'panel-subtitle'));
  const search = node('input', '', 'lyra-input');
  search.type = 'search';
  search.placeholder = 'Buscar notas';
  search.setAttribute('aria-label', 'Buscar notas');
  header.append(heading, search);

  const editor = node('form', '', 'v8-note-editor');
  const title = node('input', '', 'lyra-input');
  title.placeholder = 'Título (opcional)';
  title.setAttribute('aria-label', 'Título de la nota');
  title.maxLength = 100;
  const body = node('textarea', '', 'lyra-input');
  body.placeholder = 'Escribe algo para recordar…';
  body.setAttribute('aria-label', 'Contenido de la nota');
  body.maxLength = 5000;
  body.required = true;
  body.rows = 3;
  const status = node('p', '', 'malla-source-note');
  status.setAttribute('role', 'status');
  const list = node('div', '', 'v8-note-list');
  const button = (text, action) => {
    const item = node('button', text, 'btn-secondary');
    item.type = 'button';
    item.addEventListener('click', action);
    return item;
  };
  const add = node('button', 'Guardar nota', 'btn-primary');
  add.type = 'submit';
  const cancel = button('Cancelar edición', reset);
  const undo = button('Deshacer eliminación', () => {
    if (!removed) return;
    notes.push(removed);
    removed = undefined;
    undo.hidden = true;
    save('Nota recuperada.');
    render();
  });
  undo.hidden = true;
  const actions = node('div', '', 'form-row');
  actions.append(add, cancel, undo);
  editor.append(title, body, actions);
  section.append(header, editor, status, list);
  document.querySelector('.notch-main').append(section);

  function reset() {
    editing = null;
    editor.reset();
    cancel.hidden = true;
    add.textContent = 'Guardar nota';
  }
  function save(message) {
    try { localStorage.setItem(key, JSON.stringify(notes)); status.textContent = message; }
    catch { status.textContent = 'El navegador no pudo guardar las notas. Siguen disponibles mientras esta página esté abierta.'; }
  }
  function render() {
    const query = search.value.trim().toLocaleLowerCase('es');
    const visible = [...notes].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.date - a.date)
      .filter(note => (note.title + '\n' + note.body).toLocaleLowerCase('es').includes(query));
    list.replaceChildren();
    for (const note of visible) {
      const item = node('article', '', 'v8-note');
      const controls = node('div', '', 'form-row');
      controls.append(button(note.pinned ? 'Desfijar' : 'Fijar', () => {
        note.pinned = !note.pinned;
        save(note.pinned ? 'Nota fijada.' : 'Nota desfijada.');
        render();
      }), button('Editar', () => {
        editing = note.id;
        title.value = note.title;
        body.value = note.body;
        add.textContent = 'Guardar cambios';
        cancel.hidden = false;
        body.focus();
      }), button('Eliminar', () => {
        removed = note;
        notes = notes.filter(item => item !== note);
        if (editing === note.id) reset();
        undo.hidden = false;
        save('Nota eliminada.');
        render();
      }));
      if (note.title.trim()) item.append(node('h2', note.title));
      item.append(node('p', note.body, 'v8-note-text'), controls);
      list.append(item);
    }
    if (!visible.length) list.append(node('p', notes.length ? 'No se encontraron notas.' : 'Aún no tienes notas.', 'malla-source-note'));
  }
  editor.addEventListener('submit', event => {
    event.preventDefault();
    if (!body.value.trim()) { status.textContent = 'Escribe el contenido de la nota.'; return; }
    const existing = notes.find(note => note.id === editing);
    const values = { title: title.value.trim(), body: body.value.trim(), date: Date.now() };
    if (existing) Object.assign(existing, values);
    else notes.push({ id: crypto.randomUUID(), ...values, pinned: false });
    reset();
    save('Nota guardada.');
    render();
  });
  for (const field of [title, body]) {
    field.addEventListener('focus', () => onWriting(true));
    field.addEventListener('input', () => onWriting(true));
  }
  editor.addEventListener('focusout', event => {
    if (![title, body].includes(event.relatedTarget)) onWriting(false);
  });
  search.addEventListener('input', render);
  reset();
  render();
}
