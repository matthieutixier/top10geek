// Rend les vidéos verticales « Duel » (1080x1920, 17,5 s), pensées pour la Maison (06/12/2026).
//   node scripts/render-duel.mjs                         -> liste les usages et le duel retenu
//   node scripts/render-duel.mjs a-casques-bluetooth apercu -> 4 images de contrôle dans out/duel/apercu/
//   node scripts/render-duel.mjs a-casques-bluetooth     -> out/duel/<famille>-<usage>.mp4
// Préalable : python3 export_data.py && python3 export_maison.py
import {bundle} from '@remotion/bundler';
import {renderMedia, renderStill, selectComposition} from '@remotion/renderer';
import {mkdirSync, readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(path.join(racine, 'src/data.generated.json'), 'utf-8'));
const [cle, mode] = process.argv.slice(2);
if (!cle) {
  for (const u of data.usages) console.log(`  ${u.cle.padEnd(36)} ${u.famille}/${u.slug}`);
  process.exit(0);
}
const usage = data.usages.find((u) => u.cle === cle);
if (!usage) { console.error('Usage inconnu :', cle); process.exit(1); }
const browserExecutable = process.env.REMOTION_CHROME || null;
const serveUrl = await bundle({entryPoint: path.join(racine, 'src/index.ts'), publicDir: path.resolve(racine, '..')});
const composition = await selectComposition({browserExecutable, serveUrl, id: 'TopDuel', inputProps: {usage}});
if (mode === 'apercu') {
  const dir = path.join(racine, 'out/duel/apercu'); mkdirSync(dir, {recursive: true});
  for (const [nom, frame] of [['1-accroche', 40], ['2-verdict', 240], ['3-podium', 400], ['4-fin', 500]]) {
    await renderStill({browserExecutable, composition, serveUrl, frame, inputProps: {usage}, output: path.join(dir, `${cle}-${nom}.jpeg`), imageFormat: 'jpeg'});
  }
  console.log('OK apercu', cle);
} else {
  mkdirSync(path.join(racine, 'out/duel'), {recursive: true});
  const sortie = path.join(racine, `out/duel/${usage.famille}-${usage.slug}.mp4`);
  await renderMedia({browserExecutable, composition, serveUrl, codec: 'h264', outputLocation: sortie, inputProps: {usage}, crf: 20});
  console.log('OK', path.relative(racine, sortie));
}
