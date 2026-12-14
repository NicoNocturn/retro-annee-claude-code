// Sert le dépôt en local et donne l'adresse de l'aperçu : la vidéo joue en boucle dans ton navigateur,
// la source de chaque chiffre est listée dessous. Ctrl+C pour arrêter.
//
// Usage : node scripts/apercu.mjs [--donnees donnees.json] [--port 4173]
import path from 'node:path';
import { demarrer, adressePage, RACINE } from './lib/serveur.mjs';

const arg = (nom, defaut) => { const i = process.argv.indexOf('--' + nom); return i > 0 ? process.argv[i + 1] : defaut; };
const serveur = await demarrer(+arg('port', 4173));
const donnees = path.resolve(RACINE, arg('donnees', 'donnees.json'));
console.log(`Aperçu :  ${adressePage(serveur.url, donnees)}`);
console.log(`Planche : ${adressePage(serveur.url, donnees, 'planche')}`);
