(() => {
  const $ = id => document.getElementById(id);
  const toggles = [['ntMoreBtn', 'ntMenu'], ['ntAddOptsBtn', 'ntAddOpts']];
  toggles.forEach(([b, m]) => $(b)?.addEventListener('click', () => {
    const open = $(m).classList.toggle('open'); $(b).setAttribute('aria-expanded', String(open));
  }));
  const disp = $('pomodoroDisplay'), arc = $('ntRingArc'); if (!disp || !arc) return;
  const C = 2 * Math.PI * 26; let max = 1, last = '';
  const firstOpen = () => document.querySelector('#taskList .task-item-row:not(.is-done) [data-action="toggle-task"]');
  function sync() {
    const m = /(\d+):(\d+)/.exec(disp.textContent), s = m ? +m[1] * 60 + +m[2] : 0;
    const lab = ($('focusActivePhaseLabel') || {}).textContent || '';
    if (lab !== last || s > max) { max = Math.max(s, 1); last = lab; }
    arc.style.strokeDashoffset = String(C * (s / max));
    $('ntRingNum').textContent = Math.ceil(s / 60);
    const sel = $('focusTargetTaskSelect');
    const t = sel && sel.value ? sel.options[sel.selectedIndex].text : (firstOpen()?.querySelector('.task-title-text')?.textContent || 'Estudio libre');
    $('ntFocusTitle').textContent = t;
    $('ntFocusSub').textContent = (lab.replace(/^Fase \d\/\d · /, '') + ' · quedan ' + disp.textContent).replace(/^ · /, '');
    $('ntFocusToggle').textContent = $('pomodoroToggleBtn').textContent;
  }
  [disp, $('focusActivePhaseLabel'), $('pomodoroToggleBtn'), $('taskList'), $('focusTargetTaskSelect')].forEach(e => e && new MutationObserver(sync).observe(e, { childList: true, characterData: true, subtree: true, attributes: true }));
  $('ntFocusToggle').onclick = () => $('pomodoroToggleBtn').click();
  $('ntFocusDone').onclick = () => {
    const id = $('focusTargetTaskSelect')?.value;
    (id && document.querySelector(`#taskList [data-action="toggle-task"][data-task-id="${CSS.escape(id)}"]`) || firstOpen())?.click();
  };
  sync();
})();
