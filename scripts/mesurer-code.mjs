// Compte les lignes que tu as ajoutées, année par année, dans tous les dépôts git d'un dossier.
// Ne lit que l'historique git (git log --numstat) : aucun fichier n'est ouvert, rien ne sort de ta machine.
//
// Usage : node scripts/mesurer-code.mjs --dossier ~/Code [--annee 2026] [--auteur toi@exemple.fr] [--tous-auteurs] [--sortie mesures/code.json]
// --dossier est le dossier qui contient tes dépôts (pas un dépôt seul).
// Par défaut, seuls tes commits comptent : l'adresse de « git config --global user.email ».
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

if (process.argv.includes('--help')) { console.log('Usage : node scripts/mesurer-code.mjs --dossier <dossier qui contient tes dépôts> [--annee 2026] [--auteur toi@exemple.fr] [--tous-auteurs] [--sortie mesures/code.json]\nCompte les lignes ajoutées par an dans tous les dépôts git du dossier. --auteur se répète pour plusieurs adresses.'); process.exit(0); }
const arg = (nom, defaut) => { const i = process.argv.indexOf('--' + nom); return i > 0 ? process.argv[i + 1] : defaut; };
const a = arg('dossier', process.cwd());
const DOSSIER = path.resolve(a.startsWith('~') ? path.join(os.homedir(), a.slice(1)) : a);
const ANNEE = +arg('annee', new Date().getFullYear());
const TOUS = process.argv.includes('--tous-auteurs');
const AUTEURS = process.argv.flatMap((v, i) => (process.argv[i - 1] === '--auteur' ? [v] : []));
if (!AUTEURS.length && !TOUS) { try { const m = execFileSync('git', ['config', '--global', 'user.email'], { encoding: 'utf8' }).trim(); if (m) AUTEURS.push(m); } catch {} }
if (!fs.existsSync(DOSSIER)) { console.error(`Dossier introuvable : ${DOSSIER}`); process.exit(1); }

// Les dépôts : tout dossier qui contient un .git, jusqu'à quatre niveaux sous le dossier donné.
const IGNORES = new Set(['node_modules', '.git', '.claude', '.next', 'dist', 'build', 'vendor', '.venv', 'venv', '__pycache__', 'target']);
const depots = [];
(function parcourir(dir, prof) {
  if (prof > 4) return;
  let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  if (ents.some(e => e.name === '.git')) depots.push(dir);
  for (const e of ents) if (e.isDirectory() && !IGNORES.has(e.name)) parcourir(path.join(dir, e.name), prof + 1);
})(DOSSIER, 0);
console.error(`${depots.length} dépôt(s) trouvé(s) sous ${DOSSIER}${AUTEURS.length ? `, commits de ${AUTEURS.join(', ')}` : ', tous les auteurs'}…`);
if (depots.length <= 1) console.error(`ATTENTION : un seul dépôt trouvé. --dossier doit être le dossier qui CONTIENT tes dépôts (par exemple ~/Code), pas un dépôt seul ; sinon le compte est faux.`);

// Code d'un côté, documentation de l'autre ; JSON, YAML, CSV, images et fichiers de verrouillage ne comptent pas.
const CODE = /\.(m?js|cjs|jsx|ts|tsx|py|pyw|rb|go|rs|java|kt|swift|c|h|cc|cpp|hpp|cs|php|sh|bash|zsh|ps1|css|scss|sass|less|html|vue|svelte|astro|sql|lua|dart|ex|exs|clj|scala|r)$/i;
const DOC = /\.(md|mdx|rst|txt)$/i;
const EXCLUS = /(package-lock\.json|pnpm-lock|yarn\.lock|bun\.lock|Cargo\.lock|poetry\.lock|\.min\.|(^|\/)(vendor|dist|build|node_modules)\/)/;

const vus = new Set(); // un même commit présent dans deux clones ne compte qu'une fois
const parAnnee = {}, parDepot = {};
for (const r of depots) {
  const args = ['-C', r, 'log', '--all', '--no-merges', '--numstat', '--date=format:%Y', '--format=@@%H %ad'];
  for (const a of AUTEURS) args.push(`--author=${a}`); // plusieurs --author : un commit de l'une ou l'autre adresse
  let sortie; try { sortie = execFileSync('git', args, { maxBuffer: 1 << 30, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { continue; }
  let annee = null, saute = false;
  const nom = path.relative(DOSSIER, r) || path.basename(r);
  for (const ligne of sortie.split('\n')) {
    if (ligne.startsWith('@@')) {
      const [h, y] = ligne.slice(2).split(' ');
      saute = vus.has(h); vus.add(h); annee = y;
      if (!saute) {
        (parAnnee[y] ??= { commits: 0, lignesCode: 0, lignesDoc: 0 }).commits++;
        if (+y === ANNEE) (parDepot[nom] ??= { commits: 0, lignesCode: 0, lignesDoc: 0 }).commits++;
      }
      continue;
    }
    if (saute || !annee) continue;
    const m = ligne.match(/^(\d+)\t\d+\t(.+)$/); // les fichiers binaires (« - ») ne comptent pas
    if (!m || EXCLUS.test(m[2])) continue;
    const cle = CODE.test(m[2]) ? 'lignesCode' : DOC.test(m[2]) ? 'lignesDoc' : null;
    if (!cle) continue;
    parAnnee[annee][cle] += +m[1];
    if (+annee === ANNEE) parDepot[nom][cle] += +m[1];
  }
}
const cetteAnnee = parAnnee[ANNEE] || { commits: 0, lignesCode: 0, lignesDoc: 0 };
const resultat = JSON.stringify({
  annee: ANNEE,
  dossier: DOSSIER,
  auteurs: AUTEURS.length ? AUTEURS : 'tous les auteurs',
  depotsTrouves: depots.length,
  depotsActifsCetteAnnee: Object.keys(parDepot).length,
  ...cetteAnnee,  // commits, lignesCode, lignesDoc de l'année demandée (lignes ajoutées, réécritures comprises)
  parAnnee: Object.fromEntries(Object.entries(parAnnee).sort()),
  parDepot: Object.fromEntries(Object.entries(parDepot).sort((x, y) => y[1].lignesCode - x[1].lignesCode)),
}, null, 1);
console.log(resultat);
const SORTIE = arg('sortie', null);
if (SORTIE) { fs.mkdirSync(path.dirname(path.resolve(SORTIE)), { recursive: true }); fs.writeFileSync(SORTIE, resultat + '\n'); console.error(`Écrit dans ${SORTIE}`); }
