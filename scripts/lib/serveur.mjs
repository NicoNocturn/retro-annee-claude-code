// Un petit serveur local qui sert le dossier du dépôt, pour que la page puisse lire donnees.json
// (un navigateur refuse de lire un fichier JSON depuis une page ouverte en file://).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

// Démarre le serveur sur un port libre (ou celui demandé) ; rend { url, fermer }.
export function demarrer(port = 0) {
  const serveur = http.createServer((req, res) => {
    const chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const fichier = path.join(RACINE, chemin);
    if (!fichier.startsWith(RACINE)) { res.writeHead(403); return res.end(); }
    fs.readFile(fichier, (err, contenu) => {
      if (err) { res.writeHead(404); return res.end('introuvable'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(fichier).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(contenu);
    });
  });
  return new Promise(ok => serveur.listen(port, '127.0.0.1', () => {
    ok({ url: `http://127.0.0.1:${serveur.address().port}`, fermer: () => new Promise(f => serveur.close(f)) });
  }));
}

// Adresse de la page pour un fichier de données donné (chemin relatif à la racine du dépôt).
export function adressePage(base, donnees, mode) {
  const rel = path.relative(RACINE, path.resolve(donnees)).split(path.sep).join('/');
  if (rel.startsWith('..')) throw new Error(`Le fichier de données doit être dans le dépôt : ${donnees}`);
  return `${base}/gabarit/retro.html?donnees=/${encodeURI(rel)}${mode ? '&' + mode : ''}`;
}
