#!/usr/bin/env node
/**
 * Écrans qu'une vidéo peut montrer : états maquettés par fonctionnalité, formats, statut d'implémentation, liens du
 * parcours cliquable, boutons et titres visibles. À lire avant d'écrire un scénario, à la place des maquettes.
 *
 * Usage : node screens.mjs <projet>/ui/site [options]
 *
 *   <projet>/ui/site     site des specs construit (build.mjs du skill ui-specs)
 *   --feature <nom>      une seule fonctionnalité
 *   --size <format>      mobile, tablet ou desktop : le format lu dans Chrome (défaut : mobile, sinon ce qui existe)
 *   --list               liste des écrans seulement, sans ouvrir Chrome
 *
 * Les textes listés sont ceux que « focus » et « tap » acceptent comme cible dans scenario.json.
 * Nécessite Chrome ou Chromium, sauf avec --list (CHROME_PATH, CHROME_ARGS). Node 18+, aucune dépendance.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { launchChrome } from './chrome.mjs';
import { findFrame, listFrames } from './scenario.mjs';
import { inspect } from './shots.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const site = args.find((a, i) => !a.startsWith('--') && !['--feature', '--size'].includes(args[i - 1]));
if (!site) {
  console.error('Usage: node screens.mjs <projet>/ui/site [--feature <name>] [--size mobile|tablet|desktop] [--list]');
  process.exit(2);
}
const only = option('feature', null);
const frames = listFrames(resolve(site)).filter((f) => !only || f.feature === only);
if (!frames.length) {
  console.error(`No mockup${only ? ` for "${only}"` : ''} in ${relative(process.cwd(), resolve(site)) || '.'}: build the specs first (node <ui-specs>/scripts/build.mjs <projet>/ui).`);
  process.exit(2);
}

const sources = join(dirname(resolve(site)), 'sources');
const json = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {});
const tracked = json(join(sources, 'site.json')).implementation;
const chrome = args.includes('--list') ? null : await launchChrome('use --list, and write targets as css: selectors.');
const quote = (list) => list.map((s) => `« ${s} »`).join(', ');

for (const feature of [...new Set(frames.map((f) => f.feature))]) {
  const meta = json(join(sources, feature, 'feature.json'));
  console.log(`${feature}${meta.label ? ` · ${meta.label}` : ''}`);
  const own = frames.filter((f) => f.feature === feature);
  for (const state of [...new Set(own.map((f) => f.state))]) {
    const sizes = own.filter((f) => f.state === state);
    const status = meta.status?.[state];
    console.log(`  ${feature}/${state} · ${sizes[0].title} · ${sizes.map((f) => `${f.size} ${f.width}×${f.height}`).join(', ')}${tracked ? ` · ${(typeof status === 'string' ? status : status?.status) ?? 'no status'}` : ''}`);
    if (!chrome) continue;
    const frame = findFrame(own, state, option('size', 'mobile'));
    const { links, buttons, texts } = await inspect(chrome, frame);
    console.log(`    (${frame.size})`);
    if (links.length) console.log(`    links: ${links.map((l) => `« ${l.text || '(icon)'} » → ${l.to}`).join(', ')}`);
    if (buttons.length) console.log(`    buttons: ${quote(buttons)}`);
    if (texts.length) console.log(`    texts: ${quote(texts)}`);
  }
}
await chrome?.quit();
