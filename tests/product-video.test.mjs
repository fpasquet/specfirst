// Scripts du skill product-video : contrôle d'un scénario (sans Chrome), thème, écrans des specs, planche et vidéo.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, test } from 'node:test';
import { resolveTheme } from '../skills/product-video/scripts/scenario.mjs';
import { EXAMPLE, copyExample, readJson, run, schema, validate } from './helpers.mjs';

const script = (name) => `skills/product-video/scripts/${name}.mjs`;
// Dans un conteneur ou sur un runner Linux, Chrome démarre sans bac à sable
const env = { ...process.env, CHROME_ARGS: process.env.CHROME_ARGS ?? '--no-sandbox' };
const noChrome = (output) => /No Chrome\/Chromium found/.test(output);

/** Copie de l'exemple, specs construites ; écrit les scénarios et lance render.mjs dessus. */
function project(t) {
  const dir = copyExample(t);
  const build = run('skills/ui-specs/scripts/build.mjs', [join(dir, 'ui')]);
  assert.equal(build.code, 0, build.output);
  const render = (scenario, ...args) => {
    const folder = join(dir, 'video', 'test');
    mkdirSync(folder, { recursive: true });
    const file = join(folder, 'scenario.json');
    writeFileSync(file, JSON.stringify(scenario));
    return { ...run(script('render'), [file, ...args], { env }), out: join(folder, 'out') };
  };
  return { dir, render };
}
const short = (scenes, rest = {}) => ({ title: 'Test', format: '16:9', maxDuration: 30, scenes, ...rest });
const end = { type: 'end', title: 'Orbe' };

describe('contrôle sans Chrome', { concurrency: true }, () => {
  test("les scénarios de l'exemple suivent le schéma et passent le contrôle", (t) => {
    const { dir } = project(t);
    const videos = readdirSync(join(EXAMPLE, 'video'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    assert.deepEqual(videos.sort(), ['demandes', 'presentation']);
    for (const video of videos) {
      const file = join(dir, 'video', video, 'scenario.json');
      assert.deepEqual(validate(schema('video'), readJson(file)), [], video);
      const { code, output } = run(script('render'), [file, '--check']);
      assert.equal(code, 0, output);
      assert.doesNotMatch(output, /WARNING|ERROR/);
    }
    assert.deepEqual(validate(schema('video'), readJson(join(EXAMPLE, '..', '..', 'skills', 'product-video', 'templates', 'scenario.json'))), []);
  });

  test('chaque erreur du scénario est nommée, avec sa scène', (t) => {
    const { render } = project(t);
    const refuse = (scenario, message) => {
      const { code, output } = render(scenario, '--check');
      assert.equal(code, 1, output);
      assert.match(output, message);
    };
    refuse(short([{ type: 'screen', title: 'X', screen: 'e9' }]), /scene 1 \(screen\): unknown screen "e9" \(built mockups: demandes\/e1, demandes\/e2\)/);
    refuse(short([{ type: 'screen', title: 'X', screen: 'e1', device: 'tablet' }]), /"e1" has no tablet mockup \(it has: desktop, mobile\)/);
    refuse(short([{ type: 'screen', title: 'X', screen: 'e1', step: [] }]), /unknown key "step"/);
    refuse(short([{ type: 'screen', title: 'X', screen: 'e1', steps: [{ focus: 'a', tap: 'b' }] }]), /step 1: one of "focus", "tap" or "reset"/);
    refuse(short([{ type: 'screen', title: 'X', screen: 'e1', steps: [{ focus: 'a', to: 'e2' }] }]), /"to" goes with "tap"/);
    refuse(short([{ type: 'intro', title: 'X' }]), /scene 1: unknown type "intro"/);
    refuse(short([{ type: 'end' }]), /"title" is missing/);
    refuse(short([end], { format: '21:9' }), /unknown format "21:9"/);
    refuse(short([end], { theme: { preset: 'neon' } }), /unknown preset "neon"/);
    refuse(short([end], { theme: { colors: { accent: 'rouge' } } }), /unreadable color accent/);
    refuse(short([end], { logo: 'images/logo.svg' }), /logo: file not found/);
  });

  test('la durée maximale est une limite, et une scène trop courte pour se lire est signalée', (t) => {
    const { render } = project(t);
    const over = render(short([end, end, end], { maxDuration: 8 }), '--check');
    assert.equal(over.code, 1, over.output);
    assert.match(over.output, /ERROR 10\.5 s, over the 8 s allowed/);
    const rushed = render(short([{ type: 'title', title: 'Une promesse de plusieurs mots à lire', text: 'Et une phrase entière en dessous, longue à lire elle aussi.', duration: 2 }]), '--check');
    assert.equal(rushed.code, 0, rushed.output);
    assert.match(rushed.output, /WARNING scene 1 \(title\): 2 s, [\d.]+ s needed/);
  });

  test('sans specs construites, le contrôle dit quoi lancer', (t) => {
    const dir = copyExample(t);
    const { code, output } = run(script('render'), [join(dir, 'video', 'demandes', 'scenario.json'), '--check']);
    assert.equal(code, 1, output);
    assert.match(output, /build the specs first/);
  });

  test('chaque thème de base reste lisible, et un texte trop pâle est signalé', () => {
    for (const primary of ['#2554c7', '#b42318', '#ffd400', '#0b0f18', '#7fd1ae']) {
      for (const preset of ['night', 'light', 'space']) {
        assert.deepEqual(resolveTheme({ preset }, { colors: { primary }, fonts: {} }).warnings, [], `${preset} ${primary}`);
      }
    }
    const { warnings } = resolveTheme({ colors: { background: '#ffffff', ink: '#dddddd' } }, { colors: {}, fonts: {} });
    assert.ok(warnings.some((w) => /ink #dddddd on #ffffff/.test(w)), warnings.join());
  });
});

describe('dans Chrome', { concurrency: 2 }, () => {
  test('screens liste les états, leur statut et les textes que les étapes peuvent viser', { timeout: 120_000 }, (t) => {
    const { dir } = project(t);
    const list = run(script('screens'), [join(dir, 'ui', 'site'), '--list']);
    assert.equal(list.code, 0, list.output);
    assert.match(list.output, /demandes\/e2 · E2 · Détail d'une demande · desktop 1280×820, mobile 390×844 · gap/);
    const full = run(script('screens'), [join(dir, 'ui', 'site')], { env });
    if (noChrome(full.output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
    assert.equal(full.code, 0, full.output);
    assert.match(full.output, /« Résoudre » → e1/);
    assert.match(full.output, /texts: .*« Note interne »/);
  });

  test('la planche montre chaque étape, sans texte hors du cadre, dans les quatre formats', { timeout: 240_000 }, (t) => {
    const { render } = project(t);
    const scenario = short([
      { type: 'hook', lines: [{ text: 'Un.', screen: 'e1' }, { text: 'Deux.' }] },
      { type: 'screen', title: 'Un titre *accentué*', screen: 'e1', steps: [{ tap: 'Remboursement non reçu après retour', to: 'e2', caption: 'Une légende.' }, { focus: 'Note interne' }, { reset: true }] },
      { type: 'duo', title: 'Deux écrans', left: { screen: 'e1', device: 'desktop', label: 'Un' }, right: { screen: 'e2', device: 'mobile', label: 'Deux' } },
      { type: 'gallery', title: 'Plusieurs écrans', screens: ['e1', 'e2'] },
      { type: 'cards', title: 'Des cartes', items: [{ title: 'Une' }, { title: 'Deux', text: 'Texte' }, { title: 'Trois', tag: 'Tag' }] },
      { ...end, text: 'Une promesse.', cta: 'Essayer', details: ['Une adresse'] },
    ], { maxDuration: 60 });
    for (const format of ['16:9', '9:16', '1:1', '4:5']) {
      const { code, output, out } = render(scenario, '--stills', '--format', format);
      if (noChrome(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
      assert.equal(code, 0, output);
      assert.doesNotMatch(output, /text out of the frame/, format);
      assert.deepEqual(readdirSync(join(out, 'stills')).sort(), ['01a.png', '01b.png', '02a.png', '02b.png', '02c.png', '02d.png', '03.png', '04.png', '05.png', '06.png']);
      const name = format === '16:9' ? 'test' : `test-${format.replace(':', 'x')}`;
      assert.ok(existsSync(join(out, `${name}-planche.png`)) && !existsSync(join(out, `${name}.mp4`)), format);
      assert.match(readFileSync(join(out, `${name}.html`), 'utf8'), /window\.VIDEO = \{/);
    }
  });

  test('une cible introuvable arrête le rendu et donne son écran', { timeout: 120_000 }, (t) => {
    const { render } = project(t);
    const { code, output } = render(short([{ type: 'screen', title: 'X', screen: 'e1', steps: [{ focus: 'Texte absent' }] }]), '--stills');
    if (noChrome(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
    assert.equal(code, 1, output);
    assert.match(output, /ERROR "Texte absent" not found on demandes\/e1 \(desktop\)/);
  });

  test("la vidéo a le format, la durée et le nombre d'images prévus", { timeout: 180_000 }, (t) => {
    const probe = spawnSync('ffprobe', ['-version']);
    if (probe.error) return t.skip('ffmpeg absent');
    const { render } = project(t);
    const { code, output, out } = render(short([{ type: 'screen', title: 'Un écran', screen: 'e1', duration: 2 }], { format: '1:1', fps: 24 }));
    if (noChrome(output)) return t.skip('Chrome absent (CHROME_PATH pour en indiquer un)');
    if (/No ffmpeg with libx264/.test(output)) return t.skip('ffmpeg sans libx264');
    assert.equal(code, 0, output);
    assert.ok(statSync(join(out, 'test.mp4')).size > 10_000);
    const info = spawnSync('ffprobe', ['-v', 'error', '-count_frames', '-show_entries', 'stream=codec_name,width,height,pix_fmt,nb_read_frames', '-of', 'csv=p=0', join(out, 'test.mp4')], { encoding: 'utf8' }).stdout.trim();
    assert.equal(info, 'h264,1080,1080,yuv420p,48');
  });
});

test('captures : une capture que Chrome laisse sans réponse est reprise, puis signalée', async () => {
  const { screenshot } = await import('../skills/product-video/scripts/shots.mjs');
  let shots = 0;
  const flaky = (method) => (method !== 'Page.captureScreenshot' ? Promise.resolve({}) : ++shots === 1 ? new Promise(() => {}) : Promise.resolve({ data: 'AA==' }));
  assert.equal((await screenshot({ send: flaky }, 's', {}, 20)).length, 1);
  assert.equal(shots, 2);
  await assert.rejects(screenshot({ send: () => new Promise(() => {}) }, 's', {}, 20), /did not capture the page after 3 attempts/);
});
