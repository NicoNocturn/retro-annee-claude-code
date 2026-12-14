// Vérifie ce qu'il faut pour faire la vidéo : Node 18 ou plus, ffmpeg, un navigateur Chromium,
// playwright-core installé, et les transcripts de Claude Code.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

let ok = true;
const ligne = (bon, quoi, detail) => { if (!bon) ok = false; console.log(`${bon ? 'OK  ' : 'MANQUE'} ${quoi}${detail ? ' : ' + detail : ''}`); };

ligne(+process.versions.node.split('.')[0] >= 18, 'Node 18 ou plus', process.versions.node);
let ff = ''; try { ff = execFileSync('ffmpeg', ['-version'], { encoding: 'utf8' }).split('\n')[0]; } catch {}
ligne(!!ff, 'ffmpeg', ff || 'installe-le : winget install Gyan.FFmpeg (Windows), brew install ffmpeg (Mac), apt install ffmpeg (Linux)');
let pw = true; try { await import('playwright-core'); } catch { pw = false; }
ligne(pw, 'playwright-core', pw ? 'installé' : 'lance npm install dans ce dossier');
if (pw) {
  const { trouverNavigateur } = await import('./lib/navigateur.mjs');
  const nav = trouverNavigateur();
  ligne(!!nav, 'navigateur Chromium', nav || 'installe Chrome, ou donne son chemin dans la variable NAVIGATEUR, ou lance npx playwright install chromium');
}
const projets = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude'), 'projects');
ligne(fs.existsSync(projets), 'transcripts de Claude Code', projets);
let git = ''; try { git = execFileSync('git', ['--version'], { encoding: 'utf8' }).trim(); } catch {}
ligne(!!git, 'git', git || 'sans git, le compte des lignes de code est impossible');
process.exit(ok ? 0 : 1);
