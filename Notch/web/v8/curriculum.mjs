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

function listCourses(container, courses) {
  container.replaceChildren();
  const { cycles } = layoutCourses(courses);
  for (const [cycle, items] of cycles) {
    const group = element('details', 'malla-cycle');
    group.open = true;
    const list = element('ul', 'malla-course-list');
    for (const course of items) {
      const label = course.code ? `${course.code} · ${course.name}` : course.name;
      const row = element('li', '', label);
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
      inspector.textContent = `${course.name} · ${course.credits} créditos · ${course.requirements ? 'Requisitos: ' + course.requirements : 'Requisitos sin detalle'}`;
    });
    stage.append(button);
  });
  frame.append(stage);
  container.replaceChildren(frame, inspector);
}


export { graphCourses, listCourses };
