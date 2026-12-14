// Filme la vidéo image par image (1080 x 1350, 30 images par seconde) et l'encode en MP4 avec ffmpeg.
// Si donnees.json porte une musique, elle est ajoutée à partir de son premier temps, avec un fondu à la fin.
//
// Usage : node scripts/rendre-video.mjs [--donnees donnees.json] [--sortie sortie/retro.mp4]
//                                       [--de 0] [--a <fin>] [--ips 30] [--sans-musique]
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { demarrer, adressePage, RACINE } from './lib/serveur.mjs';
import { ouvrirNavigateur } from './lib/navigateur.mjs';

const arg = (nom, defaut) => { const i = process.argv.indexOf('--' + nom); return i > 0 ? process.argv[i + 1] : defaut; };
const DONNEES = path.resolve(RACINE, arg('donnees', 'donnees.json'));
const SORTIE = path.resolve(RACINE, arg('sortie', 'sortie/retro.mp4'));
const IPS = +arg('ips', 30);
if (!fs.existsSync(DONNEES)) { console.error(`Fichier de données introuvable : ${DONNEES}\nCopie exemples/demo.json en donnees.json.`); process.exit(1); }
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { console.error('ffmpeg introuvable : installe-le (voir le README), puis relance.'); process.exit(1); }
const D = JSON.parse(fs.readFileSync(DONNEES, 'utf8'));
const musique = !process.argv.includes('--sans-musique') && D.musique?.fichier ? path.resolve(RACINE, D.musique.fichier) : null;
if (musique && !fs.existsSync(musique)) { console.error(`Musique introuvable : ${musique}`); process.exit(1); }
fs.mkdirSync(path.dirname(SORTIE), { recursive: true });

const serveur = await demarrer();
const nav = await ouvrirNavigateur();
const page = await nav.newPage({ viewport: { width: 540, height: 675 }, deviceScaleFactor: 2 });
page.on('pageerror', e => console.error('ERREUR PAGE :', e.message));
await page.goto(adressePage(serveur.url, DONNEES, 'rendu'));
await page.waitForFunction(() => window.pret || window.erreurDonnees, null, { timeout: 30000 });
const err = await page.evaluate(() => window.erreurDonnees);
if (err) { console.error(err); await nav.close(); await serveur.fermer(); process.exit(1); }
const polices = await page.evaluate(() => [...new Set([...document.fonts].filter(f => f.status === 'loaded').map(f => f.family))]);
console.log('Polices chargées :', polices.join(', ') || 'aucune (la police système remplace celle du fichier : es-tu hors ligne ?)');

const T = await page.evaluate(() => window.dureeTotale);
const t0 = +arg('de', 0), t1 = Math.min(T, +arg('a', T));
const n = Math.round((t1 - t0) * IPS);
console.log(`Durée ${T.toFixed(2)} s ; ${n} images à filmer.`);

const muette = musique ? SORTIE.replace(/\.mp4$/i, '') + '.muette.mp4' : SORTIE;
const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(IPS), '-i', '-',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', muette],
  { stdio: ['pipe', 'inherit', 'inherit'] });
const debut = Date.now();
for (let f = 0; f < n; f++) {
  await page.evaluate(t => window.seekTo(t), t0 + f / IPS);
  const img = await page.screenshot({ type: 'png', animations: 'allow' });
  if (!ff.stdin.write(img)) await new Promise(r => ff.stdin.once('drain', r));
  if (f % 150 === 0) console.log(`image ${f}/${n} (${((Date.now() - debut) / 1000).toFixed(0)} s)`);
}
ff.stdin.end();
const fin = await new Promise(r => ff.on('close', r));
await nav.close(); await serveur.fermer();
if (fin !== 0) { console.error('ffmpeg a échoué pendant l\'encodage.'); process.exit(1); }

if (musique) {
  // La musique démarre sur son premier temps (« debut »), dure ce que dure la vidéo, et s'éteint en fondu.
  const deb = +(D.musique.debut || 0) + t0, fondu = +(D.musique.fondu ?? 2), duree = t1 - t0;
  const dureeMusique = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', musique], { encoding: 'utf8' });
  if (dureeMusique - deb < duree) console.error(`ATTENTION : la musique s'arrête ${(duree - (dureeMusique - deb)).toFixed(1)} s avant la fin de la vidéo ; la fin sera muette. Prends une piste plus longue ou retire des écrans.`);
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', muette, '-ss', String(deb), '-i', musique,
    '-af', `apad,afade=t=out:st=${Math.max(0, duree - fondu).toFixed(3)}:d=${fondu}`, '-t', duree.toFixed(3),
    '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', SORTIE], { stdio: 'inherit' });
  fs.unlinkSync(muette);
}
const taille = (fs.statSync(SORTIE).size / 1e6).toFixed(1);
console.log(`Vidéo : ${SORTIE} (${taille} Mo), rendue en ${((Date.now() - debut) / 1000).toFixed(0)} s.`);
