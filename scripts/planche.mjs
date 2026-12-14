// Photographie tous les écrans à leur état final sur une seule image, et signale les textes qui débordent.
// À regarder avant chaque rendu : c'est là qu'on voit une phrase trop longue ou un chiffre coupé.
//
// Usage : node scripts/planche.mjs [--donnees donnees.json] [--sortie sortie/planche.png] [--instants 3.2,8,12.5]
// --instants photographie aussi la vidéo à ces secondes précises (sortie/instant-<t>.png).
import fs from 'node:fs';
import path from 'node:path';
import { demarrer, adressePage, RACINE } from './lib/serveur.mjs';
import { ouvrirNavigateur } from './lib/navigateur.mjs';

const arg = (nom, defaut) => { const i = process.argv.indexOf('--' + nom); return i > 0 ? process.argv[i + 1] : defaut; };
const DONNEES = path.resolve(RACINE, arg('donnees', 'donnees.json'));
const SORTIE = path.resolve(RACINE, arg('sortie', 'sortie/planche.png'));
if (!fs.existsSync(DONNEES)) { console.error(`Fichier de données introuvable : ${DONNEES}\nCopie exemples/demo.json en donnees.json.`); process.exit(1); }
fs.mkdirSync(path.dirname(SORTIE), { recursive: true });

const serveur = await demarrer();
const nav = await ouvrirNavigateur();
let code = 0;
try {
  const page = await nav.newPage({ viewport: { width: 1200, height: 800 } });
  page.on('pageerror', e => console.error('ERREUR PAGE :', e.message));
  await page.goto(adressePage(serveur.url, DONNEES, 'planche'));
  await page.waitForFunction(() => window.pret || window.erreurDonnees, null, { timeout: 30000 });
  const err = await page.evaluate(() => window.erreurDonnees);
  if (err) throw new Error(err);
  await page.screenshot({ path: SORTIE, fullPage: true });
  const { debordements, duree } = await page.evaluate(() => ({ debordements: window.debordements, duree: window.dureeTotale }));
  console.log(`Planche : ${path.relative(process.cwd(), SORTIE)} ; durée de la vidéo ${Math.floor(duree / 60)} min ${(duree % 60).toFixed(1)} s`);
  if (debordements.length) {
    code = 2;
    console.log(`${debordements.length} débordement(s), encadrés en rouge sur la planche :`);
    for (const d of debordements) console.log(`  écran ${d.ecran} (${d.type}) : « ${d.texte} »`);
  } else console.log('Aucun débordement.');

  const instants = arg('instants', '');
  if (instants) {
    const p2 = await nav.newPage({ viewport: { width: 540, height: 675 } });
    await p2.goto(adressePage(serveur.url, DONNEES, 'rendu'));
    await p2.waitForFunction(() => window.pret);
    for (const t of instants.split(',').map(Number)) {
      await p2.evaluate(t => window.seekTo(t), t);
      const f = path.join(path.dirname(SORTIE), `instant-${t.toFixed(2)}.png`);
      await p2.screenshot({ path: f });
      console.log('Instant :', path.relative(process.cwd(), f));
    }
  }
} catch (e) { console.error(e.message); code = 1; }
await nav.close(); await serveur.fermer();
process.exit(code);
