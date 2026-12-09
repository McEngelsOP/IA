import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { curriculumRelations } from '../web/v8/curriculum.mjs';

const source = readFileSync(new URL('../web/v8/assistant.js', import.meta.url), 'utf8');
const sandbox = { module: { exports: {} } };
vm.runInNewContext(source, sandbox);
const voiceIntent = (...args) => structuredClone(sandbox.module.exports.voiceIntent(...args));

test('Voz separa activación, tareas, preguntas y frases que necesitan confirmación', () => {
  assert.equal(voiceIntent('Agrega una tarea ignorada'), null);
  assert.deepEqual(voiceIntent('Lyra'), { kind: 'wake' });
  assert.deepEqual(voiceIntent('Lyra, abre notas rápidas'), { kind: 'command', value: 'notas' });
  assert.deepEqual(voiceIntent('Lyra, ¿puedes agregar una tarea: revisar química?'), { kind: 'task', value: 'revisar química' });
  assert.equal(voiceIntent('Lyra, qué curso sigue').kind, 'question');
  assert.equal(voiceIntent('tengo pendiente el informe', false).kind, 'ambiguous');
});

test('La malla recorre dependencias completas y comprueba los créditos y requisitos conocidos', () => {
  const course = (id, prereqs, extra = {}) => ({ id, prereqs, credits: 4, ...extra });
  const plan = curriculumRelations([
    course('a', [], { state: 'Convalidado' }), course('b', ['a']), course('c', ['b']),
    course('d', ['a'], { requiredCredits: 16 }), course('e', [], { prerequisitesKnown: false }),
    course('f', ['missing']), course('g', ['a'], { state: 'En curso' })
  ]);
  assert.deepEqual(plan.opens('a'), ['b', 'd', 'g', 'c']);
  assert.deepEqual(plan.requires('c'), ['b', 'a']);
  assert.deepEqual(plan.available.map(item => item.id), ['b']);
  assert.equal(plan.credits, 4);
  const circular = curriculumRelations([course('x', ['y']), course('y', ['x'])]);
  assert.deepEqual(circular.requires('x'), ['y']);
});
