(() => {
  const W = [
    ['pending', 'cardHoyPending', 'Tareas pendientes', 1],
    ['task', 'cardHoyNextTask', 'Siguiente entrega', 1],
    ['class', 'cardHoyNextClass', 'Siguiente clase', 1],
    ['focus', 'cardHoyFocus', 'Focus de hoy', 1],
    ['gaps', 'hoyTimelineStrip', 'Siguiente hueco libre', 1]
  ];
  const KEY = 'lyraHoyWidgets';
  let cfg;
  try { cfg = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { cfg = null; }
  const ids = W.map(widget => widget[0]);
  const validIds = value => Array.isArray(value) ? value.filter(id => ids.includes(id)) : [];
  cfg = {
    order: [...new Set([...validIds(cfg?.order), ...ids])],
    hidden: [...new Set(validIds(cfg?.hidden))]
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };
  const meta = id => W.find(w => w[0] === id);
  function apply() {
    const g = document.querySelector('.hoy-grid');
    if (g) {
      const columns = Math.max(1, cfg.order.filter(id => id !== 'gaps' && !cfg.hidden.includes(id)).length);
      g.style.setProperty('--hoy-cols', columns);
      g.style.setProperty('--hoy-compact-cols', Math.min(2, columns));
    }
    cfg.order.forEach((id, i) => {
      const m = meta(id); if (!m) return;
      const el = document.getElementById(m[1]); if (!el) return;
      el.style.order = i;
      el.style.display = cfg.hidden.includes(id) ? 'none' : '';
    });
  }
  function build() {
    const box = document.getElementById('hoyWidgetsList'); if (!box) return;
    box.replaceChildren();
    const cards = cfg.order.filter(id => meta(id)[3]);
    cfg.order.forEach(id => {
      const m = meta(id), off = cfg.hidden.includes(id);
      const row = document.createElement('div'); row.className = 'hw-row' + (off ? ' off' : '');
      const name = document.createElement('span'); name.className = 'hw-name'; name.textContent = m[2];
      row.appendChild(name);
      if (m[3]) {
        const idx = cards.indexOf(id);
        [['↑', -1], ['↓', 1]].forEach(([t, d]) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'hw-move'; b.textContent = t;
          b.setAttribute('aria-label', (d < 0 ? 'Subir ' : 'Bajar ') + m[2]);
          b.disabled = idx + d < 0 || idx + d >= cards.length;
          b.onclick = () => {
            const other = cards[idx + d], a = cfg.order.indexOf(id), c = cfg.order.indexOf(other);
            [cfg.order[a], cfg.order[c]] = [cfg.order[c], cfg.order[a]];
            save(); apply(); build();
          };
          row.appendChild(b);
        });
      }
      const sw = document.createElement('button'); sw.type = 'button'; sw.className = 'switch-pill' + (off ? '' : ' on');
      sw.setAttribute('role', 'switch'); sw.setAttribute('aria-checked', String(!off)); sw.setAttribute('aria-label', m[2]);
      sw.innerHTML = '<span class="switch-knob"></span>';
      sw.onclick = () => {
        cfg.hidden = off ? cfg.hidden.filter(x => x !== id) : cfg.hidden.concat(id);
        save(); apply(); build();
      };
      row.appendChild(sw);
      box.appendChild(row);
    });
  }
  const chip = document.getElementById('hoyDailyFocusChip');
  function syncFocus() {
    const m = chip && /(\d+)\s*\/\s*(\d+)/.exec(chip.textContent); if (!m) return;
    const done = +m[1], goal = +m[2] || 1;
    document.getElementById('hoyFocusNumber').textContent = done + 'm';
    document.getElementById('hoyFocusBar').style.width = Math.min(100, done / goal * 100) + '%';
    document.getElementById('hoyFocusNote').textContent = 'Meta ' + goal + ' min';
  }
  if (chip) new MutationObserver(syncFocus).observe(chip, { childList: true, characterData: true, subtree: true });
  apply(); build(); syncFocus();
})();
