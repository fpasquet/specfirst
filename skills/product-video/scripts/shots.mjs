/**
 * Maquettes des specs dans Chrome, chacune seule et à son format (parcours.html?step=…) : capture nette sans les repères
 * ni le contour de la maquette, textes visibles, position des cibles. Module de screens.mjs et de render.mjs.
 */
import { pathToFileURL } from 'node:url';

/** Captures reprises depuis le début du rendu. */
export const retried = { count: 0 };

/**
 * Capture d'un onglet. Chrome laisse parfois une capture sans réponse, surtout quand l'onglet n'est pas au premier plan :
 * passé le délai, ramener l'onglet devant et recommencer, au lieu d'attendre sans fin.
 */
export async function screenshot({ send }, sessionId, params = { format: 'png' }, timeout = 8000) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    let timer;
    const late = new Promise((ok) => (timer = setTimeout(ok, timeout, null)));
    const shot = send('Page.captureScreenshot', params, sessionId);
    shot.catch(() => {}); // une réponse tardive en erreur n'intéresse plus personne
    const result = await Promise.race([shot, late]).finally(() => clearTimeout(timer));
    if (result) return Buffer.from(result.data, 'base64');
    retried.count += 1;
    send('Page.bringToFront', {}, sessionId).catch(() => {});
  }
  throw new Error(`Chrome did not capture the page after 3 attempts of ${timeout / 1000} s`);
}

// Écran que montre un cadre (à l'exécution dans la page)
const prepare = (step) => {
  const frame = document.querySelector(`[data-flow-frame="${step}"]`);
  // L'appareil de la vidéo a ses propres bords : retirer les coins et le contour de la maquette
  frame.style.setProperty('border-radius', '0', 'important');
  frame.style.setProperty('box-shadow', 'none', 'important');
  document.querySelectorAll('.anno').forEach((a) => (a.style.display = 'none'));
};

/**
 * Cible d'une étape : « css:… », sinon un texte visible ou un nom accessible. Un texte désigne le composant qui le porte
 * (bouton, ligne, carte) plutôt que les seules lettres, tant qu'il ne couvre pas l'essentiel de l'écran.
 */
const locate = (step, target) => {
  const frame = document.querySelector(`[data-flow-frame="${step}"]`);
  const origin = frame.getBoundingClientRect();
  const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim().toLowerCase();
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden';
  };
  const area = (el) => el.getBoundingClientRect().width * el.getBoundingClientRect().height;
  let el;
  if (target.startsWith('css:')) el = frame.querySelector(target.slice(4));
  else {
    const wanted = clean(target);
    const all = [...frame.querySelectorAll('*')].filter((e) => visible(e) && (clean(e.innerText).includes(wanted) || clean(e.getAttribute('aria-label')).includes(wanted)));
    // Le libellé exact d'abord, puis le plus petit élément qui contient le texte
    const exact = all.filter((e) => clean(e.innerText) === wanted || clean(e.getAttribute('aria-label')) === wanted);
    el = (exact.length ? exact : all).sort((a, b) => area(a) - area(b))[0];
    for (let up = el; up && up !== frame; up = up.parentElement) {
      if (area(up) > origin.width * origin.height * 0.45) break;
      const s = getComputedStyle(up);
      const box = parseFloat(s.borderTopLeftRadius) >= 4 && (s.backgroundColor !== 'rgba(0, 0, 0, 0)' || parseFloat(s.borderTopWidth) > 0);
      if (box || /^(TR|LI|BUTTON|A)$/.test(up.tagName) || up.hasAttribute('data-goto')) {
        el = up;
        break;
      }
    }
  }
  if (!el || !visible(el)) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height, radius: Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, r.height / 2) };
};

const describe = (step) => {
  const frame = document.querySelector(`[data-flow-frame="${step}"]`);
  const clean = (s) => (s ?? '').replace(/\s+/g, ' ').trim();
  const visible = (el) => el.getBoundingClientRect().width > 1 && getComputedStyle(el).visibility !== 'hidden';
  const short = (list, max) => [...new Set(list.filter((s) => s && s.length <= 70))].slice(0, max);
  const label = (el) => clean(el.innerText) || clean(el.getAttribute('aria-label'));
  return {
    links: [...frame.querySelectorAll('[data-goto]')].filter(visible).map((el) => ({ to: el.dataset.goto, text: label(el).slice(0, 70) })),
    buttons: short([...frame.querySelectorAll('button,[role="button"]')].filter(visible).map(label), 12),
    texts: short([...frame.querySelectorAll('h1,h2,h3,h4,b,th,strong')].filter(visible).map(label), 24),
  };
};

/** Ouvre le cadre, appelle use(evaluateIn, capture), puis ferme l'onglet. */
async function withFrame(chrome, frame, use) {
  const { send, waitFor, evaluate, sleep } = chrome;
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const url = `${pathToFileURL(frame.file).href}?step=${frame.step}`;
  try {
    await send('Page.enable', {}, sessionId);
    await send('Emulation.setDeviceMetricsOverride', { width: frame.width, height: frame.height, deviceScaleFactor: frame.size === 'mobile' ? 3 : 2, mobile: frame.size !== 'desktop' }, sessionId);
    const loaded = waitFor('Page.loadEventFired', sessionId, 30000);
    await send('Page.navigate', { url }, sessionId);
    await loaded;
    let alone = false;
    for (let i = 0; i < 40 && !alone; i++) {
      alone = (await evaluate(sessionId, 'document.body?.dataset.frameIsolated ?? null')) === frame.step;
      if (!alone) await sleep(250);
    }
    if (!alone) throw new Error(`the mockup page did not show ${frame.step} alone (a library that did not load from its CDN?): open ${url} and read its console`);
    await evaluate(sessionId, 'document.fonts.ready.then(() => true)');
    await sleep(900);
    const step = JSON.stringify(frame.step);
    await evaluate(sessionId, `(${prepare})(${step})`);
    return await use((fn, ...args) => evaluate(sessionId, `(${fn})(${[frame.step, ...args].map((a) => JSON.stringify(a)).join(', ')})`), () => screenshot(chrome, sessionId));
  } finally {
    await send('Target.closeTarget', { targetId });
  }
}

/** Capture PNG du cadre et position de chaque cible (null si elle est introuvable). */
export const shoot = (chrome, frame, targets = []) =>
  withFrame(chrome, frame, async (inPage, capture) => {
    const boxes = {};
    for (const target of targets) boxes[target] = await inPage(locate, target);
    return { png: await capture(), boxes };
  });

/** Liens du parcours, boutons et titres visibles du cadre : de quoi écrire les étapes sans lire les maquettes. */
export const inspect = (chrome, frame) => withFrame(chrome, frame, (inPage) => inPage(describe));
