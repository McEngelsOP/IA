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

const completed = course => ['Aprobado', 'Convalidado'].includes(course.state);

export function curriculumRelations(courses) {
  const byId = new Map(courses.map(course => [course.id, course]));
  const openedBy = new Map(courses.map(course => [course.id, []]));
  for (const course of courses) {
    for (const id of course.prereqs) openedBy.get(id)?.push(course.id);
  }
  const credits = courses.reduce((total, course) => total + (completed(course) ? course.credits : 0), 0);
  const available = courses.filter(course => !completed(course) && course.state !== 'En curso' &&
    course.prerequisitesKnown !== false && credits >= (course.requiredCredits || 0) &&
    course.prereqs.every(id => byId.has(id) && completed(byId.get(id))));
  function thread(id, neighbors) {
    const seen = new Set([id]);
    const queue = [id];
    for (let index = 0; index < queue.length; index++) {
      for (const next of neighbors(queue[index])) {
        if (seen.has(next) || !byId.has(next)) continue;
        seen.add(next);
        queue.push(next);
      }
    }
    return queue.slice(1);
  }
  return { byId, credits, available,
    requires: id => thread(id, key => byId.get(key)?.prereqs || []),
    opens: id => thread(id, key => openedBy.get(key) || [])
  };
}

function courseInspector(courses, select) {
  const relations = curriculumRelations(courses);
  const panel = element('section', 'v8-course-detail');
  panel.append(element('p', 'malla-source-note', 'Selecciona un curso para ver su cadena de requisitos y los cursos que abre.'));
  function courseLink(course) {
    const button = element('button', 'seg-btn', course.name);
    button.type = 'button';
    button.title = course.code || course.name;
    button.addEventListener('click', () => select(course.id, true, true));
    return button;
  }
  function display(id) {
    const course = relations.byId.get(id);
    const requires = relations.requires(id);
    const opens = relations.opens(id);
    const available = relations.available.includes(course);
    panel.replaceChildren(
      element('h3', '', course.name),
      element('p', 'malla-source-note', available ? 'Puedes llevar este curso según tu avance registrado.' :
        course.state || 'Estado sin confirmar')
    );
    if (course.requiredCredits) panel.append(element('p', 'malla-source-note',
      `Créditos requeridos: ${course.requiredCredits} · Aprobados: ${relations.credits}`));
    if (course.prerequisitesKnown === false) panel.append(element('p', 'malla-source-note',
      course.requirementNote || 'Hay requisitos sin verificar en el catálogo.'));
    for (const [label, related, direct, empty] of [
      ['Qué requiere', requires, course.prereqs, course.prerequisitesKnown === false ? 'Requisitos por verificar.' : 'Sin prerrequisitos de cursos.'],
      ['Qué cursos abre', opens, null, 'Ningún curso depende de este.']
    ]) {
      const group = element('section', 'v8-course-chain');
      group.append(element('h4', '', label));
      if (!related.length) group.append(element('p', 'malla-source-note', empty));
      else {
        const links = element('div', 'v8-course-links');
        for (const relatedId of related) {
          const target = relations.byId.get(relatedId);
          const link = courseLink(target);
          const isDirect = direct ? direct.includes(relatedId) : target.prereqs.includes(id);
          link.append(element('small', '', isDirect ? 'Directo' : 'En cadena'));
          links.append(link);
        }
        group.append(links);
      }
      panel.append(group);
    }
  }
  return { panel, display, relations };
}

export function listAvailable(container, courses) {
  const { available } = curriculumRelations(courses);
  listCourses(container, available, courses);
  if (!available.length) container.replaceChildren(element('p', 'malla-source-note', 'Tu avance no muestra cursos disponibles con requisitos confirmados.'));
}

function listCourses(container, courses, plan = courses) {
  container.replaceChildren();
  const { cycles } = layoutCourses(courses);
  const buttons = new Map();
  const detail = courseInspector(plan, select);
  let selected;
  function select(id, scroll = false, fromDetail = false) {
    selected?.setAttribute('aria-pressed', 'false');
    selected = buttons.get(id);
    selected?.setAttribute('aria-pressed', 'true');
    detail.display(id);
    if (scroll) (fromDetail ? detail.panel : selected)?.scrollIntoView({ block: 'nearest' });
  }
  container.append(detail.panel);
  for (const [cycle, items] of cycles) {
    const group = element('details', 'malla-cycle');
    group.open = true;
    const list = element('ul', 'malla-course-list');
    for (const course of items) {
      const label = course.code ? `${course.code} · ${course.name}` : course.name;
      const row = element('li');
      const button = element('button', 'seg-btn', label);
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => { select(course.id); detail.panel.scrollIntoView({ block: 'nearest' }); });
      buttons.set(course.id, button);
      row.append(button);
      const meta = [`${course.credits} cr`, course.state, course.requirements ? `Requisitos: ${course.requirements}` : 'Requisitos sin detalle'].filter(Boolean);
      row.append(element('span', 'malla-course-meta', meta.join(' · ')));
      list.append(row);
    }
    group.append(element('summary', '', `${cycleName(cycle)} · ${items.length}`), list);
    container.append(group);
  }
}

function graphCourses(container, courses) {
  const { cycles, nodes, edges, width, height } = layoutCourses(courses);
  const frame = element('div', 'preview-graph-scroll');
  const stage = element('div', 'preview-graph-stage');
  const detail = courseInspector(courses, select);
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
  const buttons = new Map();
  function select(id, scroll = false, fromDetail = false) {
    const before = new Set(detail.relations.requires(id));
    const after = new Set(detail.relations.opens(id));
    const upstream = value => value === id || before.has(value);
    const downstream = value => value === id || after.has(value);
    selected?.setAttribute('aria-pressed', 'false');
    selected = buttons.get(id);
    selected?.setAttribute('aria-pressed', 'true');
    lines.forEach(({ source, target, line }) => line.classList.toggle('selected',
      (upstream(source.id) && upstream(target.id)) || (downstream(source.id) && downstream(target.id))));
    for (const [key, button] of buttons) button.toggleAttribute('data-related', before.has(key) || after.has(key));
    detail.display(id);
    if (scroll && selected) {
      frame.scrollTo({ left: selected.offsetLeft - 12, top: selected.offsetTop - 28 });
      if (!fromDetail) detail.panel.scrollIntoView({ block: 'nearest' });
    }
  }
  nodes.forEach(course => {
    const button = element('button', 'preview-course');
    button.type = 'button';
    button.style.left = course.x + 'px';
    button.style.top = course.y + 'px';
    button.dataset.state = course.state;
    button.title = course.name;
    button.setAttribute('aria-pressed', 'false');
    button.append(element('strong', '', course.name), element('small', '', `${course.credits} cr${course.state ? ' · ' + course.state : ''}`));
    buttons.set(course.id, button);
    button.addEventListener('click', () => select(course.id));
    stage.append(button);
  });
  frame.append(stage);
  container.replaceChildren(frame, detail.panel);
}


export { graphCourses, listCourses };
