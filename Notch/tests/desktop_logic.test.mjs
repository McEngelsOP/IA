import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const sandbox = vm.createContext({ module: { exports: {} } });
vm.runInContext(readFileSync(new URL('../windows/desktop.js', import.meta.url), 'utf8'), sandbox);
const { preferences, geometry, command, defaults } = sandbox.module.exports;

test('Configuración de escritorio valida persistencia, límites y estilos', () => {
  const prefs = preferences({
    width: 9000, inset: -4, offset: 25, voice: 'arbitrary', shape: 'strip',
    accent: 'url(file:///not-valid)', stats: false
  });
  assert.equal(prefs.width, 230);
  assert.equal(prefs.inset, 0);
  assert.equal(prefs.offset, 25);
  assert.equal(prefs.voice, 'off');
  assert.equal(prefs.shape, 'strip');
  assert.equal(prefs.accent, defaults.accent);
  assert.equal(prefs.stats, false);
  assert.deepEqual(preferences(null), defaults);
});

test('La barra fina conserva el ancho del panel, revela la píldora y mantiene el anclaje', () => {
  const prefs = preferences({ shape: 'strip', dock: 'bottom', monitor: 'Test', offset: -50 });
  const dims = { w: 620, h: 250 };
  const collapsed = geometry(prefs, false, false, dims);
  const preview = geometry(prefs, false, true, dims);
  const opened = geometry(prefs, true, false, dims);
  assert.deepEqual([collapsed.width, collapsed.height, collapsed.pillWidth, collapsed.pillHeight], [0, 0, 112, 8]);
  assert.deepEqual([preview.width, preview.height, preview.pillHeight], [0, 0, 30]);
  assert.deepEqual([opened.width, opened.height, opened.pillHeight], [620, 250, 30]);
  assert.equal(opened.monitor, 'Test');
  assert.equal(opened.bottom, true);
  assert.equal(opened.offset, -50);
});

test('Los comandos en español solo devuelven funciones autorizadas', () => {
  for (const [phrase, expected] of [
    ['Hola, Lyra, abre mi horario.', ['tab', 'horario']],
    ['Lyra, pausa la música', ['media', 'pause']],
    ['Lira siguiente canción', ['media', 'next']],
    ['Lyra, baja el volumen', ['volume', -10]],
    ['silencia el volumen', ['volume', 0]],
    ['Lyra, sube el brillo', ['brightness', 10]],
    ['inicia focus', ['focus', 'start']],
    ['Lyra, abre la malla', ['tab', 'malla']],
    ['constructor', null],
    ['Lyra, ejecuta una orden del sistema', null],
    ['Lyra', null]
  ]) assert.deepEqual(structuredClone(command(phrase)), expected, phrase);
});

test('Píldora y panel se mantienen separados para todas las combinaciones', () => {
  for (const shape of ['pill', 'strip']) {
    for (const dock of ['top', 'bottom']) {
      for (const open of [false, true]) {
        for (const hover of [false, true]) {
          for (const [w, h] of [[440, 210], [620, 275], [820, 465], [1040, 560]]) {
            const bounds = geometry(preferences({ shape, dock }), open, hover, { w, h });
            assert.equal(bounds.width, open ? w : 0);
            assert.equal(bounds.height, open ? h : 0);
            assert.equal(bounds.compact, shape === 'strip' && !open && !hover);
            assert.ok(bounds.pillWidth > 0);
          }
        }
      }
    }
  }
});
