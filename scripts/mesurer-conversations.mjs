// Compte tes conversations Claude Code d'une année et le temps passé dedans,
// en lisant les transcripts que Claude Code garde sur ta machine (~/.claude/projects/*/*.jsonl).
// Ne sort que des comptes : aucun texte de message ne quitte ce script.
//
// Usage : node scripts/mesurer-conversations.mjs [--annee 2026] [--dossier ~/.claude/projects] [--pause 10] [--sortie mesures/conversations.json]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

if (process.argv.includes('--help')) { console.log('Usage : node scripts/mesurer-conversations.mjs [--annee 2026] [--dossier ~/.claude/projects] [--pause 10] [--sortie mesures/conversations.json]\nCompte tes conversations Claude Code d\'une année et tes heures actives. Rien que des comptes.'); process.exit(0); }
const arg = (nom, defaut) => { const i = process.argv.indexOf('--' + nom); return i > 0 ? process.argv[i + 1] : defaut; };
const ANNEE = +arg('annee', new Date().getFullYear());
const DOSSIER = arg('dossier', path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects'));
const PAUSE = +arg('pause', 10) * 60 * 1000; // au-delà de cet écart entre deux événements, on ne compte pas le temps
const DEBUT = Date.UTC(ANNEE, 0, 1), FIN = Date.UTC(ANNEE + 1, 0, 1);

if (!fs.existsSync(DOSSIER)) { console.error(`Dossier introuvable : ${DOSSIER}`); process.exit(1); }

// Un fichier .jsonl par conversation, rangé par projet. Les sous-agents vivent plus bas et ne comptent pas.
const fichiers = [];
for (const d of fs.readdirSync(DOSSIER)) {
  const p = path.join(DOSSIER, d);
  if (!fs.statSync(p).isDirectory()) continue;
  for (const f of fs.readdirSync(p)) if (f.endsWith('.jsonl')) fichiers.push(path.join(p, f));
}

// Un message tapé : un tour « user » écrit par une personne, ni résultat d'outil, ni balise système.
function texteTape(o) {
  let txt = null;
  if (o.type === 'user' && !o.isMeta && o.message) {
    const c = o.message.content;
    if (typeof c === 'string') txt = c;
    else if (Array.isArray(c) && !c.some(b => b.type === 'tool_result')) txt = c.find(b => b.type === 'text')?.text ?? null;
  } else if (o.type === 'attachment' && o.attachment?.type === 'queued_command') txt = o.attachment.prompt;
  return typeof txt === 'string' && txt.trim() !== '' && !txt.trimStart().startsWith('<');
}

const vus = new Set(); // une conversation reprise recopie l'historique : chaque événement ne compte qu'une fois
let conversations = 0, sansMessage = 0, messages = 0, cumul = 0, premiere = null, derniere = null;
const tous = [], parMois = {}, messagesParMois = {};
console.error(`Lecture de ${fichiers.length} transcripts dans ${DOSSIER}…`);
let lus = 0;
for (const f of fichiers) {
  if (++lus % 500 === 0) console.error(`  ${lus}/${fichiers.length}`);
  const rl = readline.createInterface({ input: fs.createReadStream(f), crlfDelay: Infinity });
  const ts = []; let tapes = 0;
  for await (const ligne of rl) {
    if (!ligne.startsWith('{')) continue;
    let o; try { o = JSON.parse(ligne); } catch { continue; }
    if (!o.timestamp) continue;
    if (o.uuid) { if (vus.has(o.uuid)) continue; vus.add(o.uuid); }
    const t = Date.parse(o.timestamp);
    if (!(t >= DEBUT && t < FIN)) continue;
    ts.push(t);
    if (texteTape(o)) { tapes++; const m = new Date(t).toISOString().slice(0, 7); messagesParMois[m] = (messagesParMois[m] || 0) + 1; }
  }
  if (!ts.length) continue;
  if (!tapes) { sansMessage++; continue; } // tâches planifiées, sessions lancées par un script
  conversations++; messages += tapes;
  ts.sort((a, b) => a - b);
  if (premiere === null || ts[0] < premiere) premiere = ts[0];
  if (derniere === null || ts.at(-1) > derniere) derniere = ts.at(-1);
  const m = new Date(ts[0]).toISOString().slice(0, 7);
  parMois[m] = (parMois[m] || 0) + 1;
  for (let i = 1; i < ts.length; i++) { const g = ts[i] - ts[i - 1]; if (g <= PAUSE) cumul += g; }
  tous.push(...ts);
}
// Heures actives : le temps où au moins une conversation tournait (les conversations en parallèle ne s'additionnent pas).
tous.sort((a, b) => a - b);
let union = 0;
for (let i = 1; i < tous.length; i++) { const g = tous[i] - tous[i - 1]; if (g <= PAUSE) union += g; }

const mois = Array.from({ length: 12 }, (_, k) => `${ANNEE}-${String(k + 1).padStart(2, '0')}`);
const pic = mois.reduce((a, m) => ((parMois[m] || 0) > (parMois[a] || 0) ? m : a), mois[0]);
const jour = t => t && new Date(t).toISOString().slice(0, 10);
const resultat = JSON.stringify({
  annee: ANNEE,
  dossier: DOSSIER,
  fichiersLus: fichiers.length,
  conversations,               // conversations où tu as tapé au moins un message
  conversationsSansMessage: sansMessage, // ouvertes sans message tapé : tâches planifiées, scripts
  messagesTapes: messages,
  heuresActives: Math.round(union / 36e5),
  heuresCumulees: Math.round(cumul / 36e5), // en additionnant les conversations en parallèle
  premiere: jour(premiere),    // si elle est récente, Claude Code a effacé les plus anciennes (voir le README)
  derniere: jour(derniere),
  conversationsParMois: mois.map(m => parMois[m] || 0),
  messagesParMois: mois.map(m => messagesParMois[m] || 0),
  moisLePlusCharge: parMois[pic] ? pic : null,
}, null, 1);
console.log(resultat);
const SORTIE = arg('sortie', null);
if (SORTIE) { fs.mkdirSync(path.dirname(path.resolve(SORTIE)), { recursive: true }); fs.writeFileSync(SORTIE, resultat + '\n'); console.error(`Écrit dans ${SORTIE}`); }
