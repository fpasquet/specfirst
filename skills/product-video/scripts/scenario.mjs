/**
 * Scénario d'une vidéo : lecture, contrôle, durées et thème. Module de screens.mjs et de render.mjs.
 *
 * Un scénario (<projet>/video/<vidéo>/scenario.json) est une suite de scènes. Chaque scène dure le temps qu'il faut pour
 * lire son texte et jouer ses étapes ; « duration » l'impose. Le thème part des tokens des specs (<projet>/ui/tokens.css).
 * Aucune dépendance : Node 18+ suffit.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { contrastRatio, parseColor, srgbOf } from './contrast.mjs';

export const FORMATS = { '16:9': [1920, 1080], '9:16': [1080, 1920], '1:1': [1080, 1080], '4:5': [1080, 1350] };
export const PRESETS = ['night', 'light', 'bold', 'space'];
export const DECORS = ['halo', 'stars', 'grid', 'shapes', 'none'];
const SIZES = ['mobile', 'tablet', 'desktop'];

// Clés permises et obligatoires de chaque type de scène : une clé mal écrite serait ignorée sans rien dire
const COMMON = ['type', 'duration', 'tone'];
const SCENES = {
  hook: { required: ['lines'], optional: [] },
  title: { required: ['title'], optional: ['kicker', 'text', 'screen', 'device', 'image'] },
  cards: { required: ['title', 'items'], optional: ['kicker', 'text', 'layout'] },
  screen: { required: ['title', 'screen'], optional: ['kicker', 'text', 'device', 'backdrop', 'steps'] },
  duo: { required: ['title', 'left', 'right'], optional: ['kicker', 'text'] },
  gallery: { required: ['title', 'screens'], optional: ['kicker', 'text', 'device'] },
  end: { required: ['title'], optional: ['text', 'cta', 'details', 'image'] },
};
const STEP = ['focus', 'tap', 'to', 'reset', 'caption', 'hold'];
const TOP = ['$schema', 'title', 'scope', 'format', 'maxDuration', 'fps', 'progress', 'theme', 'logo', 'audio', 'scenes'];
const THEME = ['preset', 'decor', 'colors', 'highlight', 'display', 'sans', 'fonts'];
const COLORS = ['background', 'glow', 'ink', 'muted', 'accent'];

/** Lit le scénario et situe le projet : <projet>/video/<vidéo>/scenario.json, specs construites dans <projet>/ui/site. */
export function loadScenario(path, site) {
  const file = resolve(path);
  const dir = dirname(file);
  const ui = site ? dirname(resolve(site)) : resolve(dir, '..', '..', 'ui');
  return { file, dir, ui, site: site ? resolve(site) : join(ui, 'site'), scenario: JSON.parse(readFileSync(file, 'utf8')) };
}

/** Maquettes d'un site de specs construit : les cadres des parcours, sans variante. */
export function listFrames(site) {
  if (!existsSync(site)) return [];
  return readdirSync(site, { withFileTypes: true }).filter((e) => e.isDirectory() && /^[a-z0-9]/.test(e.name)).flatMap(({ name: feature }) => {
    const file = join(site, feature, 'parcours.html');
    if (!existsSync(file)) return [];
    return [...readFileSync(file, 'utf8').matchAll(/<div data-step="[^>]*>/g)].flatMap(([tag]) => {
      const attr = (name) => tag.match(new RegExp(`\\bdata-${name}="([^"]*)"`))?.[1];
      if (attr('variant')) return [];
      return [{ file, feature, state: attr('state'), size: attr('size'), step: attr('step'), title: decode(attr('title') ?? ''), width: Number(attr('w')), height: Number(attr('h')) }];
    });
  });
}
const decode = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

/** Cadre d'un état (« e2 », ou « demandes/e2 »), au format voulu s'il existe ; lève une erreur lisible sinon. */
export function findFrame(frames, name, size, strict = false) {
  const [feature, state] = name.includes('/') ? name.split('/') : [null, name];
  const own = frames.filter((f) => f.state === state.toLowerCase() && (!feature || f.feature === feature));
  const known = [...new Set(frames.map((f) => `${f.feature}/${f.state}`))].join(', ');
  if (!own.length) throw new Error(`unknown screen "${name}" (built mockups: ${known || 'none'})`);
  if (new Set(own.map((f) => f.feature)).size > 1) throw new Error(`"${name}" exists in several features: write <feature>/${state}`);
  const frame = own.find((f) => f.size === size);
  if (!frame && strict) throw new Error(`"${name}" has no ${size} mockup (it has: ${own.map((f) => f.size).join(', ')})`);
  return frame ?? own[0];
}

// ---------- Durées ----------

const plain = (text) => String(text ?? '').replace(/\*/g, '');
const words = (...texts) => texts.flat().map(plain).join(' ').split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
/** Temps de lecture à l'écran : le temps de trouver le texte, puis cinq mots par seconde. */
const reading = (...texts) => (words(...texts) ? 0.4 + words(...texts) * 0.2 : 0);
const round = (n) => Math.round(n * 10) / 10;

export const STEP_TIMES = { move: 0.6, press: 0.95, swap: 1.1 };
/** Durée d'une étape : le mouvement, puis le temps de regarder (et de lire sa légende). */
export function stepDuration(step) {
  const base = step.tap ? (step.to ? STEP_TIMES.swap + 0.8 : STEP_TIMES.press + 0.4) : STEP_TIMES.move + 0.8;
  return round(step.hold ? (step.tap ? STEP_TIMES.press : STEP_TIMES.move) + step.hold : Math.max(base, 0.3 + reading(step.caption)));
}
export const HOOK_LINE = 0.8;
export const INTRO = 1; // entrée du texte et de l'appareil, avant la première étape
export const OUTRO = 0.2; // respiration avant la scène suivante

/** Durée nécessaire d'une scène, d'après son texte et ses étapes. */
export function neededDuration(scene) {
  const heading = reading(scene.kicker, scene.title, scene.text);
  switch (scene.type) {
    case 'hook': return round(scene.lines.reduce((sum, l, i) => sum + Math.max(HOOK_LINE, 0.2 + words(l.text) * 0.25) + (i === scene.lines.length - 1 ? 0.3 : 0), 0));
    case 'screen': return round(Math.max(heading + OUTRO, (scene.steps ?? []).reduce((sum, s) => sum + stepDuration(s), 0) + INTRO + OUTRO, 2.5));
    case 'cards': return round(Math.max(2.5, heading + words(scene.items.flatMap((i) => [i.tag, i.title, i.text])) * 0.13 + OUTRO));
    case 'duo': return round(Math.max(3, heading + reading(scene.left.label, scene.right.label) + OUTRO));
    case 'gallery': return round(Math.max(2.5, heading + OUTRO, 0.8 + scene.screens.length * 0.8));
    default: return round(Math.max(scene.type === 'end' ? 3.5 : 2.5, reading(scene.kicker, scene.title, scene.text, scene.cta, scene.details ?? []) + 0.6));
  }
}

/** Scènes avec leur début et leur durée ; total en secondes. */
export function timeline(scenario) {
  let start = 0;
  const scenes = scenario.scenes.map((scene) => {
    const needed = neededDuration(scene);
    const placed = { ...scene, start: round(start), duration: scene.duration ?? needed, needed };
    start += placed.duration;
    return placed;
  });
  return { scenes, total: round(start) };
}

// ---------- Contrôle ----------

/** Erreurs (la vidéo ne peut pas se faire, ou dépasse sa durée) et alertes (elle se ferait, mais mal). */
export function checkScenario({ scenario, dir, site }, format = scenario.format) {
  const errors = [];
  const warnings = [];
  const unknown = (object, allowed, where) => Object.keys(object ?? {}).filter((k) => !allowed.includes(k)).forEach((k) => errors.push(`${where}: unknown key "${k}" (allowed: ${allowed.join(', ')})`));
  const asset = (path, where) => path && !existsSync(resolve(dir, path)) && errors.push(`${where}: file not found: ${path}`);
  unknown(scenario, TOP, 'scenario');
  if (!scenario.title) errors.push('scenario: "title" is missing');
  if (!FORMATS[format]) errors.push(`scenario: unknown format "${format}" (expected: ${Object.keys(FORMATS).join(', ')})`);
  if (!(scenario.maxDuration > 0)) errors.push('scenario: "maxDuration" is missing (seconds)');
  if (scenario.fps !== undefined && ![24, 25, 30, 50, 60].includes(scenario.fps)) errors.push('scenario: "fps" must be 24, 25, 30, 50 or 60');
  asset(scenario.logo, 'logo');
  asset(scenario.audio?.file, 'audio');
  if (scenario.audio && !scenario.audio.file) errors.push('audio: "file" is missing');
  const theme = scenario.theme ?? {};
  unknown(theme, THEME, 'theme');
  unknown(theme.colors, COLORS, 'theme.colors');
  if (theme.preset && !PRESETS.includes(theme.preset)) errors.push(`theme: unknown preset "${theme.preset}" (expected: ${PRESETS.join(', ')})`);
  if (theme.decor && !DECORS.includes(theme.decor)) errors.push(`theme: unknown decor "${theme.decor}" (expected: ${DECORS.join(', ')})`);
  for (const [name, value] of Object.entries({ ...theme.colors, ...(theme.highlight ? { highlight: theme.highlight } : {}) })) if (!parseColor(value)) errors.push(`theme: unreadable color ${name}: "${value}" (hex, rgb, hsl or oklch)`);
  if (!Array.isArray(scenario.scenes) || !scenario.scenes.length) return { errors: [...errors, 'scenario: "scenes" is empty'], warnings };

  const frames = listFrames(site);
  if (!frames.length) errors.push(`no built mockup in ${site}: build the specs first (node <ui-specs>/scripts/build.mjs <projet>/ui)`);
  const screen = (name, size, where) => {
    if (size && !SIZES.includes(size)) return errors.push(`${where}: unknown device "${size}" (expected: ${SIZES.join(', ')})`);
    if (!name || !frames.length) return name || errors.push(`${where}: "screen" is missing`);
    try {
      findFrame(frames, name, size ?? defaultSize(format), Boolean(size));
    } catch (e) {
      errors.push(`${where}: ${e.message}`);
    }
  };
  let shapeErrors = 0;
  scenario.scenes.forEach((scene, i) => {
    const where = `scene ${i + 1} (${scene.type})`;
    const def = SCENES[scene.type];
    if (!def) return void (errors.push(`scene ${i + 1}: unknown type "${scene.type}" (expected: ${Object.keys(SCENES).join(', ')})`), shapeErrors++);
    unknown(scene, [...COMMON, ...def.required, ...def.optional], where);
    const missing = def.required.filter((k) => scene[k] === undefined);
    missing.forEach((k) => errors.push(`${where}: "${k}" is missing`));
    if (missing.length) return void shapeErrors++;
    if (scene.tone && !['dark', 'light'].includes(scene.tone)) errors.push(`${where}: "tone" must be dark or light`);
    if (scene.duration !== undefined && !(scene.duration >= 1)) errors.push(`${where}: "duration" must be at least 1 second`);
    asset(scene.image, where);
    if (scene.type === 'hook') {
      scene.lines.forEach((l, j) => l.screen && screen(l.screen, l.device, `${where}, line ${j + 1}`));
      if (scene.lines.length > 5) warnings.push(`${where}: ${scene.lines.length} lines; beyond 5, the hook is no longer one`);
    }
    if (scene.type === 'screen' || (scene.type === 'title' && scene.screen)) screen(scene.screen, scene.device, where);
    if (scene.type === 'duo') for (const side of ['left', 'right']) screen(scene[side].screen, scene[side].device, `${where}, ${side}`);
    if (scene.type === 'gallery') {
      scene.screens.forEach((s) => screen(s, scene.device, where));
      if (scene.screens.length > 5) errors.push(`${where}: 5 screens at most`);
    }
    if (scene.type === 'cards' && scene.items.length > 6) errors.push(`${where}: 6 cards at most`);
    (scene.steps ?? []).forEach((step, j) => {
      const at = `${where}, step ${j + 1}`;
      unknown(step, STEP, at);
      if (['focus', 'tap', 'reset'].filter((k) => step[k]).length !== 1) errors.push(`${at}: one of "focus", "tap" or "reset" is expected`);
      if (step.to && !step.tap) errors.push(`${at}: "to" goes with "tap"`);
      if (step.to) screen(step.to, scene.device, at);
    });
    if (words(scene.title) > 12) warnings.push(`${where}: title of ${words(scene.title)} words; 8 or fewer read at a glance`);
    if (words(scene.text) > 24) warnings.push(`${where}: text of ${words(scene.text)} words; the eye leaves the screen it describes`);
  });
  if (shapeErrors) return { errors, warnings };
  const { scenes, total } = timeline(scenario);
  scenes.forEach((s, i) => s.duration < s.needed - 0.25 && warnings.push(`scene ${i + 1} (${s.type}): ${s.duration} s, ${s.needed} s needed to read and watch it`));
  if (total > scenario.maxDuration) errors.push(`${total} s, over the ${scenario.maxDuration} s allowed: remove a scene or a step, or shorten the texts`);
  return { errors, warnings, scenes, total };
}

/** Maquette montrée par défaut : le téléphone dans une vidéo verticale, l'écran large ailleurs. */
export const defaultSize = (format) => (['9:16', '4:5'].includes(format) ? 'mobile' : 'desktop');

// ---------- Thème ----------

const rgb = (css) => srgbOf(parseColor(css));
const hex = (c) => `#${c.map((x) => Math.round(Math.min(1, Math.max(0, x)) * 255).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, share) => hex(rgb(a).map((x, i) => x * (1 - share) + rgb(b)[i] * share));
const ratio = (a, b) => contrastRatio(rgb(a), rgb(b));
/** Éclaircit (ou assombrit) une couleur jusqu'au contraste voulu sur un fond. */
const readable = (color, background, min) => {
  const toward = ratio('#ffffff', background) > ratio('#000000', background) ? '#ffffff' : '#000000';
  for (let share = 0; share <= 1; share += 0.05) if (ratio(mix(color, toward, share), background) >= min) return mix(color, toward, share);
  return toward;
};

/** Tokens de couleur et de police du bloc @theme de tokens.css (nom sans préfixe → valeur ; alias var() suivis). */
export function readTokens(file) {
  if (!existsSync(file)) return { colors: {}, fonts: {} };
  const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const block = css.match(/@theme[^{]*\{([\s\S]*?)\n\}/)?.[1] ?? '';
  const all = Object.fromEntries([...block.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));
  const follow = (v, depth = 0) => (depth < 5 && /^var\(--([\w-]+)\)$/.test(v ?? '') ? follow(all[v.slice(6, -1)], depth + 1) : v);
  const pick = (prefix) => Object.fromEntries(Object.keys(all).filter((k) => k.startsWith(prefix)).map((k) => [k.slice(prefix.length), follow(all[k])]));
  return { colors: Object.fromEntries(Object.entries(pick('color-')).filter(([, v]) => v && parseColor(v))), fonts: pick('font-') };
}

/** Palettes sombre et claire, polices et décor, à partir des tokens et du thème demandé. */
export function resolveTheme(theme = {}, { colors, fonts }) {
  const preset = theme.preset ?? 'night';
  const primary = colors.primary ?? '#2554c7';
  const nightBg = preset === 'space' ? mix(primary, '#02040f', 0.86) : mix(primary, '#060912', 0.84);
  const palettes = {
    dark: { background: nightBg, glow: primary, ink: '#ffffff', muted: mix('#ffffff', nightBg, 0.28), accent: readable(primary, nightBg, 5.5) },
    light: { background: colors.canvas ?? '#f5f6f8', glow: mix(primary, '#ffffff', 0.55), ink: colors.ink ?? '#14181f', muted: colors.muted ?? '#565f6c', accent: readable(primary, colors.canvas ?? '#f5f6f8', 4.5) },
  };
  if (preset === 'bold') {
    const ink = colors['on-primary'] ?? '#ffffff';
    palettes.dark = { background: primary, glow: mix(primary, ink, 0.3), ink, muted: mix(ink, primary, 0.12), accent: readable(colors['warning-soft'] ?? '#ffe08a', primary, 4.5) };
  }
  const tone = preset === 'light' ? 'light' : 'dark';
  Object.assign(palettes[tone], theme.colors);
  if (theme.colors?.background && !theme.colors.accent) palettes[tone].accent = readable(primary, theme.colors.background, 4.5);
  for (const p of Object.values(palettes)) p.onAccent = ratio('#ffffff', p.accent) > ratio('#0b0f18', p.accent) ? '#ffffff' : '#0b0f18';
  const family = (v) => (v ? (v.includes(',') || v.includes('"') ? v : `"${v}", ui-sans-serif, system-ui, sans-serif`) : null);
  const sans = family(theme.sans) ?? fonts.sans ?? 'ui-sans-serif, system-ui, sans-serif';
  const warnings = [];
  for (const [name, p] of Object.entries(palettes)) {
    for (const [key, min] of [['ink', 4.5], ['muted', 4.5], ['accent', 3]]) {
      const r = ratio(p[key], p.background);
      if (r < min) warnings.push(`theme, ${name} tone: ${key} ${p[key]} on ${p.background}: ${r.toFixed(1)}:1 (${min}:1 expected)`);
    }
  }
  return {
    tone, palettes, warnings,
    decor: theme.decor ?? { space: 'stars', bold: 'shapes' }[preset] ?? 'halo',
    highlight: theme.highlight ?? primary,
    // Monogramme de la fin : inversé quand le fond est déjà la couleur de la marque
    brand: ratio(primary, palettes[tone].background) < 1.4 ? { background: palettes[tone].ink, ink: primary } : { background: primary, ink: colors['on-primary'] ?? '#ffffff' },
    display: family(theme.display) ?? fonts.display ?? sans,
    sans,
    fontUrl: theme.fonts ?? null,
  };
}
