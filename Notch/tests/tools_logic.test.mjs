import test from 'node:test';
import assert from 'node:assert/strict';
import { addClip, widgetPreferences, DEFAULT_WIDGETS } from '../web/tools.mjs';

test('preferencias de módulos conservan estados válidos y no confían en datos almacenados inválidos', () => {
  const widgets = widgetPreferences({ media: false, devices: true, capture: 'off', unknown: true });
  assert.equal(widgets.media, false);
  assert.equal(Object.hasOwn(widgets, 'devices'), false);
  assert.equal(widgets.quick, true);
  assert.equal(widgets.capture, DEFAULT_WIDGETS.capture);
  assert.equal(Object.hasOwn(widgets, 'unknown'), false);
  assert.deepEqual(widgetPreferences(null), DEFAULT_WIDGETS);
});

test('portapapeles respeta orden, evita duplicados y limita el tamaño en memoria', () => {
  const history = [{ id: 'old', text: 'copiado' }, { id: 'next', text: 'anterior' }];
  assert.deepEqual(addClip(history, ' copiado ', 'new'), [
    { id: 'new', text: 'copiado' }, { id: 'next', text: 'anterior' }
  ]);
  assert.equal(addClip(history, '', 'empty'), history);
  assert.equal(addClip([], 'a'.repeat(17000), 'large')[0].text.length, 16000);
  const full = Array.from({ length: 40 }, (_, index) => ({ id: index, text: String(index) }));
  assert.equal(addClip(full, 'último', 'new').length, 30);
});
