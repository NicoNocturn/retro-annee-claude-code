// Trouve un Chrome, un Edge ou un Chromium déjà installé, et l'ouvre sans fenêtre avec playwright-core.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

function candidats() {
  if (process.env.NAVIGATEUR) return [process.env.NAVIGATEUR];
  if (process.platform === 'win32') {
    const dirs = [process.env['PROGRAMFILES(X86)'], process.env.PROGRAMFILES, process.env.LOCALAPPDATA].filter(Boolean);
    return dirs.flatMap(d => [
      path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe'),
      path.join(d, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
      path.join(d, 'Chromium', 'Application', 'chrome.exe'),
      path.join(d, 'BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'),
    ]);
  }
  if (process.platform === 'darwin') {
    return ['Google Chrome', 'Microsoft Edge', 'Chromium', 'Brave Browser']
      .map(n => `/Applications/${n}.app/Contents/MacOS/${n}`);
  }
  return ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'brave-browser']
    .map(n => { try { return execFileSync('which', [n], { encoding: 'utf8' }).trim(); } catch { return ''; } });
}

export function trouverNavigateur() {
  return candidats().find(p => p && fs.existsSync(p)) || null;
}

export async function ouvrirNavigateur() {
  const executablePath = trouverNavigateur();
  try {
    // Sans navigateur trouvé, playwright-core tente celui de « npx playwright install chromium ».
    return await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  } catch (e) {
    throw new Error(`Aucun navigateur Chromium utilisable (Chrome, Edge, Chromium ou Brave).\n` +
      `Installe Chrome, ou donne son chemin dans la variable NAVIGATEUR, ou lance : npx playwright install chromium\n${e.message}`);
  }
}
