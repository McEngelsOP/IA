let indicator;
let resetTimer;

function show(state, label) {
  if (!indicator) return;
  indicator.dataset.state = state;
  indicator.title = label;
  indicator.setAttribute('aria-label', label);
}

export function signalConnection(ok, label) {
  clearTimeout(resetTimer);
  show(ok ? 'online' : 'error', label);
  resetTimer = setTimeout(() => show('idle', 'Conexión sin actividad reciente'), 3200);
}

export function mountMascot() {
  indicator = document.createElement('span');
  indicator.className = 'notch-connection';
  indicator.setAttribute('role', 'img');
  document.querySelector('.level2-top-controls [data-section="ajustes"]').before(indicator);
  show('idle', 'Conexión sin actividad reciente');
  window.addEventListener('online', () => signalConnection(true, 'Conexión de red recuperada'));
  window.addEventListener('offline', () => signalConnection(false, 'Se perdió la conexión de red'));
}
