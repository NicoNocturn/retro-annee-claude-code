// Estime le tempo d'une musique et l'instant de son premier temps, pour caler les écrans sur la mesure.
// Lit le son par ffmpeg (mono, 8 kHz), suit le flux d'énergie toutes les 10 ms, cherche la période
// qui se répète le mieux entre 80 et 160 battements par minute.
//
// Usage : node scripts/analyser-musique.mjs musique/ma-piste.mp3 [--energie]
// Reporte ensuite « tempo » et « debut » dans donnees.json (voir le README).
import { execFileSync } from 'node:child_process';

const fichier = process.argv[2];
if (!fichier) { console.error('Usage : node scripts/analyser-musique.mjs <fichier audio> [--energie]'); process.exit(1); }
const SR = 8000;
const buf = execFileSync('ffmpeg', ['-v', 'error', '-i', fichier, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 29 });
const s = new Int16Array(buf.buffer, buf.byteOffset, buf.length >> 1);
const duree = s.length / SR;

// Énergie par seconde, pour voir où la musique monte et où elle retombe.
if (process.argv.includes('--energie')) {
  for (let sec = 0; sec < Math.floor(duree); sec++) {
    let a = 0; for (let j = sec * SR; j < (sec + 1) * SR; j++) a += s[j] * s[j];
    const db = 20 * Math.log10(Math.sqrt(a / SR) / 32768 + 1e-6);
    console.log(`${String(sec).padStart(3)} s ${db.toFixed(1).padStart(6)} dB  ${'#'.repeat(Math.max(0, Math.round((db + 45) / 1.2)))}`);
  }
}

// Flux d'énergie à 10 ms : seules les montées comptent (les attaques des temps).
const W = SR / 100, e = [];
for (let i = 0; i + W <= s.length; i += W) { let a = 0; for (let j = i; j < i + W; j++) a += s[j] * s[j]; e.push(Math.sqrt(a / W)); }
const flux = e.map((v, i) => Math.max(0, v - (e[i - 1] ?? v)));
// Fenêtre d'analyse : de 5 s à 65 s, ou ce que la piste permet.
const A = Math.min(500, Math.floor(flux.length * 0.1)), B = Math.min(flux.length, 6500);
const fl = flux.slice(A, B);
if (fl.length < 1000) { console.error('Piste trop courte pour estimer un tempo (il faut au moins 15 s).'); process.exit(1); }

// Autocorrélation entre 80 BPM (75 pas de 10 ms) et 160 BPM (37,5 pas).
const scores = [];
for (let lag = 37; lag <= 75; lag++) { let a = 0; for (let i = 0; i + lag < fl.length; i++) a += fl[i] * fl[i + lag]; scores.push([lag, a]); }
const k = scores.reduce((b, x, i) => (x[1] > scores[b][1] ? i : b), 0);
let periode = scores[k][0];
if (k > 0 && k < scores.length - 1) { // affinage parabolique entre trois pas voisins
  const [y0, y1, y2] = [scores[k - 1][1], scores[k][1], scores[k + 1][1]];
  periode += 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2);
}
// Période et phase affinées ensemble : le peigne de temps qui tombe le mieux sur les attaques de toute la fenêtre.
// (Une erreur de 0,2 % sur la période décale déjà les temps d'un dixième de seconde au bout d'une minute.)
let phase = 0, meilleur = -1;
const lisse = fl.map((v, i) => v + 0.5 * ((fl[i - 1] || 0) + (fl[i + 1] || 0)));
const brute = periode;
for (let per = brute - 0.6; per <= brute + 0.6; per += 0.01) {
  for (let ph = 0; ph < per; ph += 0.25) {
    let a = 0; for (let t = ph; t < lisse.length; t += per) a += lisse[Math.round(t)] || 0;
    if (a > meilleur) { meilleur = a; phase = ph; periode = per; }
  }
}
// Premier temps de la piste : on recule de période en période jusqu'au début.
let premier = (A + phase) / 100; const p = periode / 100;
while (premier - p >= 0) premier -= p;
// Et le premier temps où le son est vraiment là (au-dessus de -40 dB), pour ne pas partir dans le silence.
let debut = premier;
const fort = e.findIndex(v => 20 * Math.log10(v / 32768 + 1e-9) > -40) / 100;
while (debut + 0.06 < fort) debut += p; // 60 ms de tolérance : l'attaque précède la fenêtre où le son dépasse le seuil

const tempo = 60 / p;
console.log(JSON.stringify({
  fichier, dureeSecondes: +duree.toFixed(2),
  tempo: +tempo.toFixed(2),               // battements par minute ; une mesure = 4 temps
  dureeMesure: +(4 * p).toFixed(3),       // secondes
  debut: +debut.toFixed(3),               // secondes de la piste où démarre la vidéo, sur un temps
  autresDebutsPossibles: [1, 2, 3].map(n => +(debut + n * p).toFixed(3)), // si le premier n'est pas le temps fort
}, null, 1));
