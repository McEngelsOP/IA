import { readFileSync, writeFileSync } from 'node:fs';

const portal = new URL('../../src/features/institutions/curriculumMarkdown.js', import.meta.url);
const notch = new URL('../lyra_campus_windows_11_v3.html', import.meta.url);
const source = readFileSync(portal, 'utf8');
const boundary = source.indexOf('export function curriculumMarkdown(');
const core = source.slice(0, boundary);
if (boundary < 0 || !core.includes('export function validateRows') || /<\/script/i.test(core)) {
  throw new Error('Revisa el límite del parser compartido antes de sincronizarlo.');
}

const html = readFileSync(notch, 'utf8');
const marker = /    \/\/ BEGIN LYRA CURRICULUM PARSER[\s\S]*?    \/\/ END LYRA CURRICULUM PARSER/;
if (!marker.test(html)) throw new Error('Falta el bloque del parser compartido.');
const embedded = [
  '    // BEGIN LYRA CURRICULUM PARSER',
  '    // Generado con scripts/sync-curriculum-parser.mjs desde el portal de Lyra.',
  '    const portalCurriculum = (() => {',
  ...core.trimEnd().split('\n').map(line => '      ' + line.replace(/^export /, '')),
  '      return { MAX_SOURCE, extractCurriculum, validateRows };',
  '    })();',
  '    // END LYRA CURRICULUM PARSER'
].join('\n');
const updated = html.replace(marker, () => embedded);
if (process.argv.includes('--check')) {
  if (updated !== html) throw new Error('El parser del notch está desactualizado. Ejecuta el script sin --check.');
} else {
  writeFileSync(notch, updated);
}
