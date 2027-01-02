#!/usr/bin/env node
/**
 * Rend une vidéo à partir de son scénario et des maquettes des specs : captures des écrans cités, page de lecture, puis
 * chaque image capturée dans Chrome et encodée en MP4 (H.264) par ffmpeg.
 *
 * Usage : node render.mjs <projet>/video/<vidéo>/scenario.json [options]
 *
 *   --check            contrôle le scénario et affiche les durées, sans Chrome : clés, écrans, temps de lecture, total
 *   --stills           s'arrête aux images clés : planche.png et out/stills/, à relire avant le rendu complet
 *   --format 9:16      autre format que celui du scénario (16:9, 9:16, 1:1, 4:5) ; le fichier en porte le suffixe
 *   --out <dossier>    sortie (défaut : out/ à côté du scénario)
 *   --site <dossier>   site des specs construit (défaut : <projet>/ui/site)
 *   --workers <n>      onglets de capture en parallèle (défaut : les processeurs, 6 au plus)
 *
 * Écrit dans out/ : <vidéo>.mp4, <vidéo>.html (la même vidéo, lisible dans un navigateur avec les dossiers voisins),
 * <vidéo>-planche.png (une image par moment clé), shots/ et stills/.
 *
 * Code 1 : erreur du scénario, cible introuvable, ou durée au-delà de maxDuration. Les alertes (texte qui déborde, scène
 * trop courte pour se lire, contraste) n'arrêtent pas le rendu. Nécessite Chrome ou Chromium (CHROME_PATH, CHROME_ARGS)
 * et, pour le MP4 seulement, ffmpeg avec libx264 (FFMPEG_PATH). Node 18+, aucune dépendance.
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { basename, dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome } from './chrome.mjs';
import { FORMATS, HOOK_LINE, INTRO, OUTRO, STEP_TIMES, checkScenario, defaultSize, findFrame, listFrames, loadScenario, readTokens, resolveTheme, stepDuration } from './scenario.mjs';
import { retried, screenshot, shoot } from './shots.mjs';

const TEMPLATES = join(dirname(fileURLToPath(import.meta.url)), '..', 'templates');
const args = process.argv.slice(2);
const option = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback);
const path = args.find((a, i) => !a.startsWith('--') && !['--format', '--out', '--site', '--workers'].includes(args[i - 1]));
if (!path || !existsSync(path)) {
  console.error('Usage: node render.mjs <projet>/video/<video>/scenario.json [--check] [--stills] [--format 16:9|9:16|1:1|4:5] [--out <dir>] [--site <dir>] [--workers <n>]');
  process.exit(2);
}
const show = (file) => relative(process.cwd(), file) || '.';

// ---------- Contrôle ----------
const project = loadScenario(path, option('site', null));
const { scenario, dir, ui, site } = project;
const format = option('format', scenario.format);
const { errors, warnings, scenes, total } = checkScenario(project, format);
const theme = errors.length ? null : resolveTheme(scenario.theme, readTokens(join(ui, 'tokens.css')));
if (theme) warnings.push(...theme.warnings);
if (scenes) {
  console.log(`${scenario.title} · ${format} · ${scenes.length} scene(s) · ${total} s of ${scenario.maxDuration} s`);
  const title = (s) => (s.title ?? s.lines?.map((l) => l.text).join(' / ') ?? '').replace(/\*/g, '').replace(/\n/g, ' ');
  for (const s of scenes) console.log(`  ${String(s.start).padStart(5)} s  +${String(s.duration).padEnd(4)} s  ${s.type.padEnd(8)} ${title(s)}`);
}
warnings.forEach((w) => console.warn(`WARNING ${w}`));
errors.forEach((e) => console.error(`ERROR ${e}`));
if (errors.length) process.exit(1);
if (args.includes('--check')) process.exit(0);

const stillsOnly = args.includes('--stills');
const ffmpeg = process.env.FFMPEG_PATH ?? 'ffmpeg';
if (!stillsOnly) {
  const encoders = spawnSync(ffmpeg, ['-hide_banner', '-encoders'], { encoding: 'utf8' });
  if (encoders.status !== 0 || !/libx264/.test(encoders.stdout)) {
    console.error('No ffmpeg with libx264 found (set FFMPEG_PATH): install ffmpeg, or use --stills and play the HTML page in a browser.');
    process.exit(1);
  }
}

// ---------- Écrans cités : une capture par maquette, avec ses cibles ----------
const out = resolve(option('out', join(dir, 'out')));
const name = basename(dir) + (format === scenario.format ? '' : `-${format.replace(':', 'x')}`);
for (const d of ['shots', 'stills']) mkdirSync(join(out, d), { recursive: true });
const frames = listFrames(site);
const wanted = new Map();
const need = (screen, size, targets = []) => {
  const frame = findFrame(frames, screen, size ?? defaultSize(format));
  const key = `${frame.feature}-${frame.step}`;
  if (!wanted.has(key)) wanted.set(key, { frame, targets: new Set() });
  targets.forEach((t) => wanted.get(key).targets.add(t));
  return key;
};
const asset = (file) => (file ? relative(out, resolve(dir, file)).split('\\').join('/') : null);
const placed = scenes.map((scene) => {
  const s = { ...scene, tone: scene.tone ?? theme.tone, image: asset(scene.image) };
  if (s.type === 'hook') {
    // Les lignes se partagent la scène, la dernière un peu plus longue
    const weights = s.lines.map((l, i) => Math.max(HOOK_LINE, 0.2 + l.text.split(/\s+/).length * 0.25) + (i === s.lines.length - 1 ? 0.3 : 0));
    const unit = s.duration / weights.reduce((a, b) => a + b, 0);
    let at = 0;
    // Le fond est un décor : l'écran large, plus dense, se prête mieux au plein cadre
    s.lines = s.lines.map((l, i) => ({ ...l, key: l.screen && need(l.screen, l.device ?? 'desktop'), start: at, end: (at += weights[i] * unit) }));
  }
  if (s.type === 'title' && s.screen) s.key = need(s.screen, s.device);
  if (s.type === 'duo') for (const side of ['left', 'right']) s[side] = { ...s[side], key: need(s[side].screen, s[side].device) };
  if (s.type === 'gallery') s.keys = s.screens.map((x) => need(x, s.device));
  if (s.type === 'screen') {
    s.key = need(s.screen, s.device);
    let current = s.screen;
    let at = INTRO;
    // Une durée imposée étire ou resserre les étapes, jamais leurs mouvements
    const own = (s.steps ?? []).map(stepDuration);
    const spare = own.length ? (s.duration - INTRO - OUTRO - own.reduce((a, b) => a + b, 0)) / own.length : 0;
    s.steps = (s.steps ?? []).map((step, i) => {
      const target = step.focus ?? step.tap;
      const key = target ? need(current, s.device, [target]) : null;
      const start = at;
      at += Math.max(own[i] + spare, STEP_TIMES.move + 0.3);
      if (step.to) current = step.to;
      return { ...step, text: target, from: key, start, end: at, toKey: step.to ? need(step.to, s.device) : null };
    });
    // Derrière un téléphone, le même état en écran large, estompé
    if (s.backdrop !== false && wanted.get(s.key).frame.size !== 'desktop') {
      const { feature, state } = wanted.get(s.key).frame;
      const wide = frames.find((f) => f.feature === feature && f.state === state && f.size === 'desktop');
      if (wide) s.backdropKey = need(`${feature}/${state}`, 'desktop');
    }
  }
  return s;
});

const chrome = await launchChrome(stillsOnly ? 'no still without a browser.' : 'no video without a browser.');
const stop = async (message) => {
  await chrome.quit();
  console.error(message);
  process.exit(1);
};
console.log(`Capturing ${wanted.size} mockup(s)…`);
const shots = new Map();
await Promise.all([...wanted].map(async ([key, { frame, targets }]) => {
  const { png, boxes } = await shoot(chrome, frame, [...targets]);
  writeFileSync(join(out, 'shots', `${key}.png`), png);
  shots.set(key, { src: `shots/${key}.png`, size: frame.size, width: frame.width, height: frame.height, boxes });
})).catch((e) => stop(`ERROR ${e.message}`));
const lost = [...wanted].flatMap(([key, { frame, targets }]) => [...targets].filter((t) => !shots.get(key).boxes[t]).map((t) => `ERROR "${t}" not found on ${frame.feature}/${frame.state} (${frame.size}): see screens.mjs, or target it with css:<selector>`));
if (lost.length) await stop(lost.join('\n'));

// ---------- Page de lecture ----------
const shot = (key) => {
  if (!key) return undefined;
  const { boxes, ...rest } = shots.get(key);
  return rest;
};
const data = {
  title: scenario.title, width: FORMATS[format][0], height: FORMATS[format][1], total, progress: scenario.progress ?? false,
  logo: asset(scenario.logo), times: STEP_TIMES,
  theme: { tone: theme.tone, palettes: theme.palettes, decor: theme.decor, highlight: theme.highlight, brand: theme.brand, display: theme.display, sans: theme.sans },
  scenes: placed.map(({ key, keys, backdropKey, needed, ...s }) => ({
    ...s,
    shot: shot(key),
    shots: keys?.map(shot),
    backdropShot: shot(backdropKey),
    ...(s.lines ? { lines: s.lines.map(({ key: k, ...l }) => ({ ...l, shot: shot(k) })) } : {}),
    ...(s.left ? { left: { label: s.left.label, shot: shot(s.left.key) }, right: { label: s.right.label, shot: shot(s.right.key) } } : {}),
    ...(s.type === 'screen' ? { steps: s.steps.map(({ from, toKey, text, ...step }) => ({ ...step, target: text ? shots.get(from).boxes[text] : undefined, toShot: shot(toKey) })) } : {}),
  })),
};
const siteJson = join(ui, 'sources', 'site.json');
const features = existsSync(siteJson) ? JSON.parse(readFileSync(siteJson, 'utf8')).features ?? [] : [];
const featureFonts = features.map((f) => join(ui, 'sources', f, 'feature.json')).filter(existsSync).map((f) => JSON.parse(readFileSync(f, 'utf8')).fonts).filter(Boolean);
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const fonts = [...new Set([...featureFonts, theme.fontUrl].filter(Boolean))].map((url) => `<link rel="stylesheet" href="${escape(url)}">`).join('\n');
const template = (file) => readFileSync(join(TEMPLATES, file), 'utf8');
const values = { title: escape(scenario.title), fonts, css: template('player.css'), js: template('player.js'), data: JSON.stringify(data).replace(/</g, '\\u003c') };
const html = join(out, `${name}.html`);
writeFileSync(html, template('player.html').replace(/\{\{(\w+)\}\}/g, (_, key) => values[key]));

// ---------- Images ----------
const open = async () => {
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  await chrome.send('Page.enable', {}, sessionId);
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: data.width, height: data.height, deviceScaleFactor: 1, mobile: false }, sessionId);
  const loaded = chrome.waitFor('Page.loadEventFired', sessionId, 30000);
  await chrome.send('Page.navigate', { url: `${pathToFileURL(html).href}?capture` }, sessionId);
  await loaded;
  const ready = await Promise.race([chrome.evaluate(sessionId, 'window.ready'), chrome.sleep(60000)]);
  if (!ready) throw new Error('not ready after 60 s');
  return {
    evaluate: (expression) => chrome.evaluate(sessionId, expression),
    image: async (t, type = 'jpeg') => {
      await chrome.evaluate(sessionId, `window.seek(${t})`);
      return screenshot(chrome, sessionId, { format: type, ...(type === 'jpeg' ? { quality: 96 } : {}) });
    },
  };
};
const first = await open().catch((e) => stop(`ERROR the player page failed: ${e.message}`));
const missingFonts = await first.evaluate('window.missingFonts');
if (missingFonts.length) console.warn(`WARNING font(s) not loaded, replaced by a system font: ${missingFonts.join(', ')} (theme.fonts: a stylesheet URL)`);

// Moments clés : chaque ligne de l'accroche, chaque étape, et chaque scène une fois posée
const moments = placed.flatMap((s, i) => {
  const at = s.type === 'hook' ? s.lines.map((l) => (l.start + l.end) / 2) : s.type === 'screen' && s.steps.length ? [INTRO - 0.05, ...s.steps.map((x) => (x.toKey ? x.start + STEP_TIMES.press : x.end - 0.15))] : [s.duration - 0.5];
  return at.map((t, j) => ({ t: s.start + t, scene: i + 1, label: `${i + 1}${at.length > 1 ? String.fromCharCode(97 + j) : ''}` }));
});
rmSync(join(out, 'stills'), { recursive: true, force: true });
mkdirSync(join(out, 'stills'));
const stills = [];
for (const m of moments) {
  const png = await first.image(m.t, 'png');
  const file = `${m.label.padStart(m.label.match(/\d+/)[0].length < 2 ? m.label.length + 1 : 0, '0')}.png`;
  writeFileSync(join(out, 'stills', file), png);
  const cut = await first.evaluate('window.overflows()');
  if (cut.length) console.warn(`WARNING scene ${m.scene}, ${m.t.toFixed(1)} s: text out of the frame: ${cut.map((c) => `« ${c} »`).join(', ')} (stills/${file})`);
  stills.push({ src: `stills/${file}`, label: `${m.label} · ${m.t.toFixed(1)} s` });
}
// Planche : toutes les images clés sur une page, pour une relecture d'un coup d'œil
const columns = data.height > data.width ? 6 : 4;
const cell = data.height > data.width ? 270 : 440;
const rows = Math.ceil(stills.length / columns);
const cellHeight = Math.round((cell * data.height) / data.width) + 34;
const sheetHtml = join(out, 'stills', 'planche.html');
writeFileSync(sheetHtml, `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:12px;background:#22262e;color:#fff;font:15px sans-serif;display:grid;grid-template-columns:repeat(${columns},${cell}px);gap:12px}img{width:100%;display:block}p{margin:6px 0 0}</style>${stills.map((s) => `<div><img src="../${s.src}"><p>${s.label}</p></div>`).join('')}`);
const sheet = await (async () => {
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true });
  await chrome.send('Page.enable', {}, sessionId);
  await chrome.send('Emulation.setDeviceMetricsOverride', { width: columns * (cell + 12) + 12, height: rows * (cellHeight + 12) + 12, deviceScaleFactor: 1, mobile: false }, sessionId);
  const loaded = chrome.waitFor('Page.loadEventFired', sessionId, 30000);
  await chrome.send('Page.navigate', { url: pathToFileURL(sheetHtml).href }, sessionId);
  await loaded;
  return screenshot(chrome, sessionId);
})();
rmSync(sheetHtml);
writeFileSync(join(out, `${name}-planche.png`), sheet);
console.log(`Stills: ${stills.length} → ${show(join(out, `${name}-planche.png`))} · page: ${show(html)}`);
if (stillsOnly) {
  await chrome.quit();
  process.exit(0);
}

// ---------- Vidéo : les onglets se partagent les images, ffmpeg les reçoit dans l'ordre ----------
const fps = scenario.fps ?? 30;
const count = Math.round(total * fps);
const workers = Math.max(1, Number(option('workers', Math.min(6, cpus().length))));
const mp4 = join(out, `${name}.mp4`);
const music = scenario.audio ? ['-stream_loop', '-1', '-i', resolve(dir, scenario.audio.file)] : [];
const sound = scenario.audio ? ['-map', '0:v', '-map', '1:a', '-af', `volume=${scenario.audio.volume ?? 0.6},afade=t=in:d=0.6,afade=t=out:st=${Math.max(0, total - 1.8)}:d=1.8`, '-c:a', 'aac', '-b:a', '192k'] : ['-an'];
const encoder = spawn(ffmpeg, [
  '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', ...music, '-t', String(total), ...sound,
  '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
  '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart', mp4,
], { stdio: ['pipe', 'inherit', 'pipe'] });
let encoderErrors = '';
encoder.stderr.on('data', (d) => (encoderErrors += d));
encoder.stdin.on('error', () => {}); // ffmpeg arrêté : son message est donné plus bas
const encoded = new Promise((ok) => encoder.once('close', ok));

const began = Date.now();
const ready = new Map();
let next = 0;
let written = 0;
let writing = Promise.resolve();
const flush = () =>
  (writing = writing.then(async () => {
    while (ready.has(written)) {
      const image = ready.get(written);
      ready.delete(written);
      written += 1;
      if (written % (fps * 5) === 0) console.log(`  ${written / fps} s of ${total} s`);
      if (!encoder.stdin.write(image)) await Promise.race([new Promise((ok) => encoder.stdin.once('drain', ok)), encoded]);
    }
  }));
console.log(`Rendering ${count} frames (${workers} tab(s))…`);
// Un onglet à la fois : masqué par le suivant avant d'être prêt, il ne décoderait jamais ses images
const tabs = [first];
while (tabs.length < workers) tabs.push(await open().catch((e) => stop(`ERROR the player page failed: ${e.message}`)));
await Promise.all(tabs.map(async (tab) => {
  while (next < count) {
    const index = next++;
    ready.set(index, await tab.image(index / fps));
    await flush();
  }
})).catch((e) => {
  encoder.kill();
  return stop(`ERROR ${e.message}`);
});
await flush();
encoder.stdin.end();
const code = await encoded;
await chrome.quit();
if (code !== 0) {
  console.error(`ffmpeg failed (${code}): ${encoderErrors.trim()}`);
  process.exit(1);
}
console.log(`Video: ${show(mp4)} · ${total} s · ${data.width}×${data.height} · ${fps} fps${scenario.audio ? '' : ' · no sound'} · rendered in ${Math.round((Date.now() - began) / 1000)} s${retried.count ? ` · ${retried.count} capture(s) retried` : ''}`);
