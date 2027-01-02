/*
 * Lecteur d'une vidéo : dessine les scènes de window.VIDEO (écrit par render.mjs), puis seek(t) pose l'image de
 * l'instant t. Tout est fonction du temps, sans transition CSS ni hasard : render.mjs capture les mêmes images à chaque
 * passage, et la page se lit aussi dans un navigateur.
 */
(() => {
  const V = window.VIDEO;
  const { width: W, height: H, theme } = V;
  const portrait = H >= W;
  const tall = H / W > 1.2;
  const pad = tall ? 84 : portrait ? 72 : 112;
  const root = document.getElementById('video');
  Object.assign(root.style, { width: `${W}px`, height: `${H}px` });
  for (const [tone, palette] of Object.entries(theme.palettes)) for (const [k, v] of Object.entries(palette)) root.style.setProperty(`--${tone}-${k}`, v);
  for (const [k, v] of Object.entries({ sans: theme.sans, display: theme.display, highlight: theme.highlight, brand: theme.brand.background, 'on-brand': theme.brand.ink })) root.style.setProperty(`--${k}`, v);

  // ---------- Temps ----------
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const out = (x) => 1 - (1 - x) ** 4;
  const inOut = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
  const back = (x) => 1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2;
  const at = (t, start, duration, ease = out) => ease(clamp((t - start) / duration));
  const lerp = (a, b, p) => a + (b - a) * p;
  // Suite pseudo-aléatoire : le même décor à chaque rendu
  const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // ---------- Éléments ----------
  const add = (parent, className, style = {}, tag = 'div') => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    for (const [k, v] of Object.entries(style)) el.style[k] = typeof v === 'number' && !['opacity', 'zIndex'].includes(k) ? `${v}px` : v;
    parent.append(el);
    return el;
  };
  const picture = (parent, src, className = '', style = {}) => {
    const img = add(parent, className, style, 'img');
    img.decoding = 'sync';
    img.alt = '';
    img.src = src;
    return img;
  };
  // « Un mot *accentué* » : un élément par mot, pour les faire entrer l'un après l'autre ; \n va à la ligne
  const heading = (parent, text, size) => {
    const el = add(parent, 'heading', { fontSize: size });
    el.dataset.text = '';
    let accent = false;
    const spans = [];
    text.split('\n').forEach((line, i) => {
      if (i) el.append(document.createElement('br'));
      // Les espaces insécables de la ponctuation française restent dans le mot
      line.split(/ +/).filter(Boolean).forEach((word, j) => {
        if (j) el.append(' ');
        const span = add(el, 'word', {}, 'span');
        word.split(/(\*)/).forEach((part) => {
          if (part === '*') accent = !accent;
          else if (part) add(span, accent ? 'accent' : '', {}, 'span').textContent = part;
        });
        spans.push(span);
      });
    });
    return { el, spans };
  };
  const paragraph = (parent, className, text, style) => {
    const el = add(parent, className, style);
    el.dataset.text = '';
    el.textContent = text;
    return el;
  };
  // Réduit un titre jusqu'à tenir dans la hauteur donnée
  const fit = (el, maxHeight, min = 40) => {
    let size = parseFloat(el.style.fontSize);
    while (size > min && (el.offsetHeight > maxHeight || el.scrollWidth > el.clientWidth + 1)) el.style.fontSize = `${(size -= 2)}px`;
  };

  /** Bloc de texte d'une scène (surtitre, titre, trait, texte) ; rend son élément et son entrée animée. */
  const textBlock = (scene, parent, box, { size, body = tall ? 40 : 32, bar = false, maxTitle = H * 0.3, align = 'left' }) => {
    const el = add(parent, 'text', { left: box.x, top: box.y, width: box.w, textAlign: align });
    const kicker = scene.kicker ? paragraph(el, 'kicker', scene.kicker, { fontSize: tall ? 30 : 24, marginBottom: 22 }) : null;
    const title = heading(el, scene.title, size);
    fit(title.el, maxTitle);
    const line = bar ? add(el, 'bar', { width: size * 2.2, marginTop: size * 0.32 }) : null;
    const text = scene.text ? paragraph(el, 'body', scene.text, { fontSize: body, marginTop: bar ? 28 : 22 }) : null;
    const animate = (t) => {
      const rise = (node, start, y = 26) => {
        const p = at(t, start, 0.6);
        node.style.opacity = p;
        node.style.transform = `translateY(${(1 - p) * y}px)`;
      };
      if (kicker) rise(kicker, 0.05);
      title.spans.forEach((s, i) => rise(s, 0.06 + i * 0.04, size * 0.5));
      const after = 0.15 + title.spans.length * 0.04;
      if (line) line.style.transform = `scaleX(${at(t, after, 0.7)})`;
      if (text) rise(text, after + 0.15);
    };
    return { el, animate };
  };

  // ---------- Appareils ----------
  const VIEW = { mobile: 844 / 390, tablet: 1180 / 820, desktop: 820 / 1280 };
  /**
   * Un appareil qui montre une capture, en pixels de la maquette ; sa caméra { x, y, s, rx, ry, rz } place son centre
   * dans la scène. Une maquette plus haute que l'écran défile dans la vitre.
   */
  const device = (parent, shot) => {
    const w = shot.width;
    const h = Math.min(shot.height, Math.round(w * VIEW[shot.size] * 1.02));
    const phone = shot.size !== 'desktop';
    const bezel = phone ? 11 : 0;
    const top = phone ? 11 : 34;
    const radius = phone ? 40 : 14;
    const el = add(parent, 'device', { width: w, height: h });
    add(el, 'chassis', { left: -bezel, top: -top, right: -bezel, bottom: -bezel, borderRadius: radius + bezel });
    if (!phone) {
      const bar = add(el, 'chrome', { left: 0, right: 0, top: -top, height: top });
      for (let i = 0; i < 3; i++) add(bar, '', {}, 'i');
    }
    const glass = add(el, 'glass', { borderRadius: phone ? radius : `0 0 ${radius}px ${radius}px` });
    const show = (s) => {
      const view = add(glass, 'view', { width: s.width, height: s.height });
      picture(view, s.src);
      return view;
    };
    const views = [show(shot)];
    return {
      el, glass, w, h, bezel, top, views, show,
      place: ({ x, y, s, rx = 0, ry = 0, rz = 0 }) => {
        el.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px) perspective(${2600 / s}px) scale(${s}) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
      },
    };
  };
  const mixCamera = (a, b, p) => Object.fromEntries(['x', 'y', 's', 'rx', 'ry', 'rz', 'scroll'].map((k) => [k, lerp(a[k] ?? 0, b[k] ?? 0, p)]));

  // ---------- Scènes : chacune rend une fonction (t local) → image ----------
  const builders = {
    hook(scene, el) {
      const lines = scene.lines.map((line) => {
        const group = add(el, 'layer', { background: 'var(--bg)' });
        let device = null;
        if (line.shot) {
          // Assez grand pour couvrir le cadre, même incliné
          const s = Math.max((W * 1.45) / line.shot.width, (H * 1.35) / line.shot.height);
          device = picture(group, line.shot.src, '', { position: 'absolute', width: line.shot.width * s, left: (W - line.shot.width * s) * 0.5, top: (H - line.shot.height * s) * 0.45 });
        }
        add(group, 'shade');
        const text = heading(group, line.text, tall ? 150 : portrait ? 120 : 170);
        Object.assign(text.el.style, { position: 'absolute', left: `${pad}px`, width: `${W - 2 * pad}px`, textAlign: 'center' });
        fit(text.el, H * 0.5);
        text.el.style.top = `${(H - text.el.offsetHeight) / 2}px`;
        return { group, device, text: text.el, start: line.start, end: line.end };
      });
      const flash = add(el, 'flash');
      return (t) => {
        let current = 0;
        lines.forEach((l, i) => t >= l.start && (current = i));
        lines.forEach((l, i) => (l.group.style.visibility = i === current ? 'inherit' : 'hidden'));
        const { device, text, start } = lines[current];
        const local = t - start;
        text.style.transform = `scale(${lerp(1.16, 1, at(local, 0, 0.3)) + local * 0.012})`;
        if (device) device.style.transform = `rotate(-7deg) skewY(2deg) scale(${1 + local * 0.05}) translateY(${-local * 26}px)`;
        flash.style.opacity = 0.3 * (1 - at(local, 0, 0.22));
      };
    },

    title(scene, el) {
      const visual = scene.shot || scene.image;
      const box = { x: pad, y: 0, w: portrait ? W - 2 * pad : visual ? W * 0.47 : W * 0.72 };
      const block = textBlock(scene, el, box, { size: tall ? 138 : portrait ? 104 : visual ? 108 : 128, body: tall ? 46 : 36, bar: true, maxTitle: H * 0.4 });
      const stage = add(el, 'stage', { inset: 0, zIndex: -1 });
      const h = block.el.offsetHeight;
      block.el.style.top = `${portrait ? (visual ? H * 0.12 : (H - h) * 0.42) : (H - h) / 2}px`;
      const bottom = block.el.offsetTop + h;
      const d = scene.shot ? device(stage, scene.shot) : null;
      const image = scene.image ? picture(stage, scene.image, 'picture', portrait ? { left: W * 0.2, top: bottom + 60, width: W * 0.75, height: H - bottom - 60 } : { left: W * 0.56, top: H * 0.1, width: W * 0.4, height: H * 0.8 }) : null;
      const s = d ? (portrait ? (d.w > 600 ? (W * 1.15) / d.w : (W * 0.68) / d.w) : d.w > 600 ? (W * 0.62) / d.w : (H * 0.86) / d.h) : 1;
      return (t) => {
        block.animate(t);
        const p = at(t, 0.15, 0.9);
        if (d) {
          const rest = portrait ? { x: W * (d.w > 600 ? 0.62 : 0.55), y: Math.max(bottom + 80 + (d.h * s) / 2, H * 0.8) } : { x: d.w > 600 ? W * 0.86 : W * 0.77, y: H * 0.54 };
          d.place({ x: rest.x, y: rest.y + (1 - p) * H * 0.5, s: s * (1 + t * 0.006), rx: 8, ry: portrait ? -12 : -18, rz: lerp(10, 3, p) + t * 0.15 });
          d.el.style.opacity = clamp(p * 2);
        }
        if (image) {
          image.style.opacity = p;
          image.style.transform = `translate(${(1 - p) * 160}px, ${(1 - p) * 60 + Math.sin(t * 0.9) * 10}px) rotate(${Math.sin(t * 0.5) * 1.5}deg)`;
        }
      };
    },

    cards(scene, el) {
      const scattered = (scene.layout ?? 'grid') === 'scattered';
      const beside = !portrait && scattered;
      const block = textBlock(scene, el, { x: pad, y: pad * (tall ? 1.7 : 1), w: beside ? W * 0.4 : W - 2 * pad }, { size: tall ? 88 : portrait ? 68 : 72, maxTitle: H * 0.34 });
      if (beside) block.el.style.top = `${(H - block.el.offsetHeight) / 2}px`;
      const top = beside ? pad : block.el.offsetTop + block.el.offsetHeight + (tall ? 80 : 52);
      const area = beside ? { x: W * 0.52, y: pad, w: W * 0.48 - pad, h: H - 2 * pad } : { x: pad, y: top, w: W - 2 * pad, h: H - top - pad * (tall ? 1.6 : 1) };
      const n = scene.items.length;
      const columns = scattered ? 2 : tall ? 1 : n === 3 || n > 4 ? 3 : 2;
      const gap = scattered ? 44 : 28;
      const w = (area.w - gap * (columns - 1)) / columns;
      const font = tall ? 44 : portrait ? 32 : columns === 3 ? 36 : 42;
      const rows = Math.ceil(n / columns);
      const cards = scene.items.map((item) => {
        const card = add(el, 'card', { width: w, padding: font, borderRadius: 22 });
        if (item.tag) paragraph(card, 'tag', item.tag, { fontSize: font * 0.58, marginBottom: 12 });
        add(card, '', { fontSize: font }, 'b').textContent = item.title;
        if (item.text) add(card, '', { fontSize: font * 0.76, marginTop: 10 }, 'p').textContent = item.text;
        return card;
      });
      const heights = Array.from({ length: rows }, (_, r) => Math.max(...cards.slice(r * columns, (r + 1) * columns).map((c) => c.offsetHeight)));
      const total = heights.reduce((a, b) => a + b, 0) + gap * (rows - 1);
      const spare = Math.max(0, area.h - total);
      const offset = tall ? Math.min(spare * 0.3, 120) : spare / 2;
      cards.forEach((card, i) => {
        const r = Math.floor(i / columns);
        const c = i % columns;
        if (!scattered) card.style.height = `${heights[r]}px`;
        card.style.left = `${area.x + c * (w + gap)}px`;
        card.style.top = `${area.y + offset + heights.slice(0, r).reduce((a, b) => a + b + gap, 0) + (scattered && c ? 46 : 0)}px`;
        card.dataset.text = '';
      });
      const tilt = [-4, 3.5, 3, -3.5, -2.5, 4];
      const step = Math.min(0.22, (scene.duration - 1.4) / n);
      return (t) => {
        block.animate(t);
        cards.forEach((card, i) => {
          const p = at(t, 0.35 + i * step, 0.6, back);
          card.style.opacity = clamp(p * 1.6);
          const r = scattered ? tilt[i % tilt.length] : 0;
          card.style.transform = `translateY(${(1 - p) * 90 + (scattered ? Math.sin(t * 0.8 + i * 1.7) * 6 : 0)}px) rotate(${r + (1 - p) * 8}deg) scale(${lerp(0.9, 1, p)})`;
        });
      };
    },

    screen(scene, el) {
      const phone = scene.shot.size !== 'desktop';
      const captions = scene.steps.filter((s) => s.caption);
      const block = textBlock(scene, el, portrait ? { x: pad, y: pad * (tall ? 1.7 : 0.9), w: W - 2 * pad } : { x: pad, y: 0, w: W * 0.285 }, { size: tall ? 88 : portrait ? 64 : 72, maxTitle: portrait ? H * 0.17 : H * 0.42 });
      // Légendes des étapes : l'une après l'autre, sous le texte
      const notes = captions.map((s) => {
        const note = paragraph(el, 'body', s.caption, { position: 'absolute', left: pad, width: portrait ? W - 2 * pad : W * 0.285, fontSize: tall ? 40 : portrait ? 30 : 34, color: 'var(--ink)' });
        return { el: note, step: s, h: note.offsetHeight };
      });
      const noteHeight = Math.max(0, ...notes.map((n) => n.h));
      const gap = notes.length ? 30 : 0;
      if (!portrait) block.el.style.top = `${(H - block.el.offsetHeight - gap - noteHeight) / 2}px`;
      const notesTop = block.el.offsetTop + block.el.offsetHeight + gap;
      notes.forEach((n) => (n.el.style.top = `${notesTop}px`));
      const box = portrait ? { x: 0, y: notesTop + noteHeight + (tall ? 34 : 20), w: W } : { x: W * 0.37, y: 0, w: W * 0.63 };
      box.h = H - box.y;
      const fade = portrait ? 'linear-gradient(transparent, black 70px)' : 'linear-gradient(90deg, transparent, black 90px)';
      const stage = add(el, 'stage', { left: box.x, top: box.y, width: box.w, height: box.h, overflow: 'hidden', maskImage: fade });
      const behind = scene.backdropShot ? device(stage, scene.backdropShot) : null;
      const d = device(stage, scene.shot);

      // Caméra au repos, puis sur chaque cible
      const fullH = d.h + d.top + d.bezel;
      const base = phone
        ? Math.min((box.w * (portrait ? 0.66 : 0.4)) / d.w, Math.max((box.h * (portrait ? 0.93 : 0.9)) / fullH, portrait ? (box.w * 0.52) / d.w : 0))
        : Math.min((box.w * 0.92) / d.w, (box.h * 0.9) / fullH);
      const middle = { x: box.w / 2, y: portrait ? Math.min(box.h / 2, 70 + (fullH * base) / 2) : box.h / 2 };
      const rest = { ...middle, s: base, rx: 2, ry: phone ? -5 : -7, rz: phone ? 1.6 : 0.6, scroll: 0 };
      const aim = (target, current) => {
        const scroll = clamp(target.y + target.h / 2 - d.h / 2, 0, current.height - d.h);
        const s = clamp(Math.min((box.w * 0.84) / target.w, (box.h * 0.46) / target.h), base * 1.06, base * (phone ? 1.6 : portrait ? 2.6 : 1.7));
        // Le centre de la cible au milieu, sans laisser de vide quand l'appareil est plus grand que la scène
        const axis = (room, size, center) => {
          const wanted = room / 2 - (center - size / 2) * s;
          const half = (size * s) / 2;
          return half * 2 <= room * 0.96 ? room / 2 : clamp(wanted, room * 0.97 - half, room * 0.03 + half);
        };
        return { x: axis(box.w, d.w, target.x + target.w / 2), y: axis(box.h - (portrait ? 70 : 0), d.h, target.y - scroll + target.h / 2) + (portrait ? 70 : 0), s, rx: 1, ry: phone ? -2 : -2.5, rz: phone ? 0.6 : 0.2, scroll };
      };
      const keys = [{ t: 0, camera: rest }];
      const overlay = [];
      let current = scene.shot;
      let view = d.views[0];
      const views = [{ view, from: -1 }];
      for (const step of scene.steps) {
        if (step.reset) keys.push({ t: step.start, camera: { ...rest, scroll: 0 } });
        else {
          const target = step.target;
          const camera = aim(target, current);
          keys.push({ t: step.start, camera });
          const ring = add(view, 'ring', { left: target.x - 5, top: target.y - 5, width: target.w + 10, height: target.h + 10, borderRadius: (target.radius || 6) + 5 });
          const item = { ring, step, view };
          if (step.tap) {
            // Au bord du libellé, pour ne pas le cacher
            const center = { left: target.x + target.w * 0.78, top: target.y + target.h / 2 };
            item.ripple = add(view, 'ripple', center);
            item.tap = add(view, 'tap', center);
          }
          overlay.push(item);
          if (step.toShot) {
            view = d.show(step.toShot);
            views.push({ view, from: step.start + V.times.swap });
            current = step.toShot;
            keys.push({ t: step.start + V.times.swap, camera: { ...rest } });
          }
        }
      }
      return (t) => {
        block.animate(t);
        notes.forEach(({ el: note, step }, i) => {
          const p = at(t, step.start + 0.15, 0.45);
          const next = notes[i + 1]?.step.start;
          const gone = next === undefined ? 0 : at(t, next - 0.15, 0.25);
          note.style.opacity = p * (1 - gone);
          note.style.transform = `translateY(${(1 - p) * 20 - gone * 12}px)`;
        });
        let camera = keys[0].camera;
        for (const key of keys.slice(1)) if (t > key.t) camera = mixCamera(camera, key.camera, at(t, key.t, V.times.move + 0.1, inOut));
        const p = at(t, 0.1, 0.8);
        d.place({ ...camera, y: camera.y + (1 - p) * box.h * 0.75, s: camera.s * (1 + t * 0.002), rz: camera.rz + (1 - p) * 9, ry: camera.ry + Math.sin(t * 0.6) * 0.8 });
        if (behind) {
          const q = at(t, 0.05, 0.8);
          const s = portrait ? (W * 1.12) / behind.w : (box.w * 1.02) / behind.w;
          behind.place({ x: box.w * (portrait ? 0.5 : 0.56), y: middle.y + (1 - q) * 120, s: s * (1 + t * 0.004), rx: 4, ry: 14, rz: -5 });
          behind.el.style.opacity = `calc(var(--backdrop) * ${q})`;
        }
        views.forEach(({ view: v, from }, i) => {
          const q = i ? at(t, from, 0.4, inOut) : 1;
          v.style.visibility = q > 0 ? 'inherit' : 'hidden';
          // Le défilement de la caméra vaut pour l'écran affiché
          v.style.transform = `translate(${phone ? (1 - q) * d.w : 0}px, ${-Math.min(camera.scroll, v.offsetHeight - d.h)}px)`;
          v.style.opacity = phone ? 1 : q;
        });
        overlay.forEach(({ ring, ripple, tap, step }) => {
          const on = at(t, step.start + 0.45, 0.35);
          const off = at(t, step.end - 0.05, 0.25);
          ring.style.opacity = on * (1 - off) * (step.toShot && t > step.start + V.times.swap + 0.4 ? 0 : 1);
          ring.style.transform = `scale(${lerp(1.06, 1, on)})`;
          if (!tap) return;
          const press = step.start + V.times.press;
          const come = at(t, press - 0.5, 0.45);
          const away = at(t, press + 0.3, 0.25);
          tap.style.opacity = come * (1 - away);
          tap.style.transform = `translate(${(1 - come) * 90}px, ${(1 - come) * 120}px) scale(${1 - 0.28 * Math.sin(Math.PI * clamp((t - press) / 0.24))})`;
          const r = at(t, press + 0.06, 0.5);
          ripple.style.opacity = r > 0 ? (1 - r) * 0.9 : 0;
          ripple.style.transform = `scale(${1 + r * 2.4})`;
        });
      };
    },

    duo(scene, el) {
      const block = textBlock(scene, el, { x: pad, y: pad * (tall ? 1.7 : 0.8), w: W - 2 * pad }, { size: tall ? 88 : portrait ? 64 : 72, maxTitle: H * 0.2 });
      const top = block.el.offsetTop + block.el.offsetHeight + 40;
      const sides = [scene.left, scene.right].map((side) => ({ side, d: device(el, side.shot) }));
      const stacked = portrait && sides.some(({ side }) => side.shot.size === 'desktop');
      const pillSize = tall ? 34 : 28;
      // L'un sous l'autre : un écran large prend sa hauteur, un téléphone ce qui reste
      const label = pillSize * 3.2;
      const free = H - top - pad * 0.6 - 2 * label;
      const wide = Math.min(free / 2, ((W - 2 * pad) * (sides.find(({ side }) => side.shot.size === 'desktop')?.d.h + 34)) / 1280);
      const rowHeights = sides.map(({ side }) => (side.shot.size === 'desktop' ? wide : free - wide));
      const room = stacked ? { w: W - 2 * pad, h: 0 } : { w: (W - 2 * pad - 60) / 2, h: H - top - pad * 0.6 - pillSize * 3 };
      const items = sides.map(({ side, d }, i) => {
        const s = Math.min(room.w / d.w, (stacked ? rowHeights[i] : room.h) / (d.h + d.top + d.bezel));
        const x = stacked ? W / 2 : pad + room.w / 2 + i * (room.w + 60);
        const cellTop = stacked ? top + i * (rowHeights[0] + label) : top + Math.max(0, tall ? 40 : 0);
        const y = cellTop + d.top * s + (d.h * s) / 2;
        const pill = add(el, 'pill', { fontSize: pillSize, padding: `${pillSize * 0.45}px ${pillSize * 0.9}px`, top: y + (d.h * s) / 2 + pillSize * 0.9 });
        pill.textContent = side.label ?? '';
        pill.dataset.text = '';
        pill.style.left = `${x - pill.offsetWidth / 2}px`;
        if (!side.label) pill.remove();
        return { d, s, x, y, pill, i };
      });
      return (t) => {
        block.animate(t);
        items.forEach(({ d, s, x, y, pill, i }) => {
          const p = at(t, 0.15 + i * 0.2, 0.8);
          d.place({ x: x + (1 - p) * (i ? 1 : -1) * W * 0.4, y, s: s * (1 + t * 0.003), rx: 2, ry: (i ? -4 : 4) * (2 - p) });
          d.el.style.opacity = clamp(p * 1.5);
          const q = at(t, 0.65 + i * 0.2, 0.45, back);
          pill.style.opacity = clamp(q);
          pill.style.transform = `translateY(${(1 - q) * 24}px)`;
        });
      };
    },

    gallery(scene, el) {
      const phones = scene.shots.every((s) => s.size !== 'desktop');
      const beside = !portrait && phones;
      const block = textBlock(scene, el, { x: pad, y: pad * (tall ? 1.7 : 0.9), w: beside ? W * 0.33 : W - 2 * pad }, { size: tall ? 88 : portrait ? 64 : 72, maxTitle: H * (beside ? 0.5 : 0.22) });
      if (beside) block.el.style.top = `${(H - block.el.offsetHeight) / 2}px`;
      const top = beside ? 0 : block.el.offsetTop + block.el.offsetHeight + 50;
      const devices = scene.shots.map((shot) => device(el, shot));
      const n = devices.length;
      if (phones) {
        // Éventail de téléphones, qui montent l'un après l'autre
        const area = beside ? { x: W * 0.43, w: W * 0.57 } : { x: 0, w: W };
        const s = Math.min((area.w * (beside ? 0.34 : 0.5)) / devices[0].w, ((H - top) * 0.92) / devices[0].h);
        const spread = Math.min((area.w - devices[0].w * s * 1.15) / Math.max(1, n - 1), devices[0].w * s * 0.85);
        return (t) => {
          block.animate(t);
          devices.forEach((d, i) => {
            const k = i - (n - 1) / 2;
            const p = at(t, 0.2 + i * 0.12, 0.75, back);
            const y = top + (H - top) * 0.54 + Math.abs(k) * Math.abs(k) * 26;
            d.place({ x: area.x + area.w / 2 + k * spread, y: y + (1 - p) * H * 0.7 + Math.sin(t * 0.8 + i) * 7, s, ry: -k * 3, rz: k * (n > 2 ? 6 : 4) * p });
          });
        };
      }
      // Défilé d'écrans larges, un au centre à la fois
      const s = Math.min((W * (portrait ? 0.86 : 0.66)) / devices[0].w, ((H - top) * 0.86) / (devices[0].h + 34));
      const turn = (scene.duration - 1) / n;
      return (t) => {
        block.animate(t);
        let position = 0;
        for (let i = 1; i < n; i++) position += at(t, 0.5 + i * turn - 0.35, 0.7, inOut);
        const p = at(t, 0.3, 0.9);
        devices.forEach((d, i) => {
          const k = i - position;
          const far = clamp(Math.abs(k));
          d.place({ x: W / 2 + k * devices[0].w * s * 1.02 + (1 - p) * W * 0.5, y: top + (H - top) * (tall ? 0.36 : 0.47), s: s * lerp(1, 0.9, far), ry: -k * 9 });
          d.el.style.opacity = lerp(1, 0.4, far) * clamp(p * 1.4);
        });
      };
    },

    end(scene, el) {
      const size = tall ? 112 : portrait ? 92 : 104;
      const block = add(el, 'text', { left: pad, width: W - 2 * pad, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' });
      const brand = add(block, '', { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: size * 0.3, maxWidth: '100%' });
      const logo = V.logo
        ? picture(brand, V.logo, '', { height: size * 1.1, maxWidth: W * 0.6 })
        : add(brand, 'mark', { width: size * 1.1, height: size * 1.1, borderRadius: size * 0.26, fontSize: size * 0.68, flexShrink: '0' });
      if (!V.logo) logo.textContent = [...scene.title.replace(/\*/g, '')][0];
      const title = heading(brand, scene.title, size);
      fit(title.el, H * 0.3);
      const text = scene.text ? paragraph(block, 'body', scene.text, { fontSize: tall ? 46 : 38, marginTop: 40, maxWidth: portrait ? W - 2 * pad : W * 0.6 }) : null;
      const cta = scene.cta ? paragraph(block, 'pill', scene.cta, { position: 'static', fontSize: tall ? 42 : 34, padding: tall ? '24px 48px' : '20px 42px', marginTop: 52, whiteSpace: 'normal' }) : null;
      const details = (scene.details ?? []).map((d, i) => paragraph(block, 'body', d, { fontSize: tall ? 34 : 28, marginTop: i ? 10 : 44 }));
      const image = scene.image ? picture(el, scene.image, 'picture', { left: portrait ? W * 0.3 : W * 0.66, top: H * (portrait ? 0.68 : 0.5), width: W * (portrait ? 0.66 : 0.32), height: H * (portrait ? 0.3 : 0.46), zIndex: '-1' }) : null;
      block.style.top = `${(H - block.offsetHeight) * (image && portrait ? 0.32 : 0.48)}px`;
      return (t) => {
        const p = at(t, 0.1, 0.7, back);
        logo.style.transform = `scale(${lerp(0.5, 1, p)}) rotate(${(1 - p) * -20}deg)`;
        logo.style.opacity = clamp(p * 1.5);
        const rise = (node, start) => {
          const q = at(t, start, 0.6);
          node.style.opacity = q;
          node.style.transform = `translateY(${(1 - q) * 28}px)`;
        };
        title.spans.forEach((s, i) => rise(s, 0.25 + i * 0.06));
        if (text) rise(text, 0.6);
        if (cta) rise(cta, 0.95);
        details.forEach((d, i) => rise(d, 1.15 + i * 0.12));
        if (image) {
          const q = at(t, 0.3, 1);
          image.style.opacity = q;
          image.style.transform = `translate(${(1 - q) * 120}px, ${Math.sin(t * 0.9) * 10}px) rotate(${Math.sin(t * 0.5) * 2}deg)`;
        }
      };
    },
  };

  // ---------- Décor de fond : il continue d'une scène à l'autre, et change de ton en fondu ----------
  const decorate = (layer) => {
    const random = seeded(7);
    const moving = [];
    const blob = (x, y, r, dx, dy) => {
      const el = add(layer, 'blob', { left: x - r, top: y - r, width: 2 * r, height: 2 * r });
      moving.push((t) => (el.style.transform = `translate(${Math.sin(t * 0.13) * dx}px, ${Math.cos(t * 0.11) * dy}px)`));
    };
    const big = Math.max(W, H);
    if (theme.decor === 'halo') {
      blob(W * 0.95, H * 0.08, big * 0.48, 140, 90);
      blob(W * 0.02, H * 0.98, big * 0.38, -120, -80);
    }
    if (theme.decor === 'stars') {
      blob(W * 0.75, H * 0.15, big * 0.5, 60, 40);
      for (let i = 0; i < 130; i++) {
        const size = 1.5 + random() * 3;
        const alpha = 0.2 + random() * 0.6;
        const speed = 2 + size * 1.6;
        const phase = random() * 6;
        const star = add(layer, 'star', { left: random() * W, top: random() * (H + 300), width: size, height: size });
        moving.push((t) => {
          star.style.transform = `translateY(${-t * speed}px)`;
          star.style.opacity = alpha * (0.75 + 0.25 * Math.sin(t * 1.4 + phase));
        });
      }
      const r = big * 0.17;
      const planet = add(layer, 'planet', { left: W - r * 0.9, top: H - r * 1.1, width: 2 * r, height: 2 * r });
      moving.push((t) => (planet.style.transform = `translate(${-t * 1.5}px, ${-t * 1.2}px)`));
    }
    if (theme.decor === 'grid') {
      const grid = add(layer, 'grid');
      moving.push((t) => (grid.style.transform = `translate(${(t * 8) % 120}px, ${(t * 5) % 120}px)`));
      blob(W * 0.9, H * 0.1, big * 0.4, 80, 60);
    }
    if (theme.decor === 'shapes') {
      for (let i = 0; i < 7; i++) {
        const size = 90 + random() * 260;
        const el = add(layer, 'shape', { left: random() * W - size / 2, top: random() * H - size / 2, width: size, height: size, borderRadius: i % 2 ? '50%' : 28 });
        const turn = (random() - 0.5) * 14;
        moving.push((t) => (el.style.transform = `translateY(${Math.sin(t * 0.4 + i) * 24}px) rotate(${i * 20 + t * turn}deg)`));
      }
    }
    return moving;
  };

  const start = async () => {
    // Les polices ne se chargent qu'une fois employées : les demander avant de mesurer les textes
    await Promise.all([theme.display, theme.sans].flatMap((f) => [400, 600, 700].map((w) => document.fonts.load(`${w} 40px ${f}`, 'Aé').catch(() => null))));
    const layers = ['dark', 'light'].filter((tone) => V.scenes.some((s) => s.tone === tone)).map((tone) => {
      const el = add(root, `layer tone-${tone}`);
      return { tone, el, moving: decorate(el) };
    });
    const scenes = V.scenes.map((scene) => {
      const el = add(root, `scene tone-${scene.tone}`, { isolation: 'isolate' });
      return { scene, el, draw: builders[scene.type](scene, el) };
    });
    const progress = V.progress ? add(root, '') : null;
    if (progress) progress.id = 'progress';
    await Promise.all([...document.images].map((img) => img.decode()));

    window.seek = (t) => {
      const index = Math.max(0, scenes.findLastIndex(({ scene }) => t >= scene.start));
      scenes.forEach(({ scene, el, draw }, i) => {
        // Une scène finit de s'effacer pendant que la suivante entre : le fond ne reste jamais vide. L'accroche coupe net.
        const leave = i === index - 1 && scene.type !== 'hook' ? at(t, scene.start + scene.duration, 0.22, (x) => x) : i === index ? 0 : 1;
        el.style.visibility = leave < 1 ? 'visible' : 'hidden';
        if (leave === 1) return;
        const local = t - scene.start;
        draw(local);
        el.style.opacity = 1 - leave;
      });
      const tone = scenes[index].scene.tone;
      const before = scenes[index - 1]?.scene.tone ?? tone;
      const p = before === tone ? 1 : at(t, scenes[index].scene.start, 0.35, inOut);
      for (const layer of layers) {
        layer.el.style.opacity = layer.tone === 'dark' ? 1 : tone === 'light' ? p : before === 'light' ? 1 - p : 0;
        layer.moving.forEach((move) => move(t));
      }
      if (progress) {
        progress.className = `tone-${tone}`;
        progress.style.transform = `scaleX(${clamp(t / V.total)})`;
      }
    };
    /** Textes de l'image courante qui sortent du cadre ou débordent de leur bloc. */
    window.overflows = () => {
      const scale = root.getBoundingClientRect().width / W;
      return [...document.querySelectorAll('.scene [data-text]')].filter((el) => getComputedStyle(el).visibility === 'visible').flatMap((el) => {
        const r = el.getBoundingClientRect();
        const margin = 20 * scale;
        const outside = r.left < margin || r.top < margin || r.right > W * scale - margin || r.bottom > H * scale - margin;
        return outside || el.scrollWidth > el.clientWidth + 2 ? [el.textContent.trim().slice(0, 60)] : [];
      });
    };
    window.missingFonts = [theme.display, theme.sans].map((f) => f.split(',')[0].replace(/["']/g, '').trim()).filter((f, i, all) => all.indexOf(f) === i && !/^(ui-|system-ui|sans-serif|serif|monospace)/.test(f) && ![...document.fonts].some((x) => x.family.replace(/["']/g, '') === f && x.status === 'loaded'));
    window.seek(0);
  };

  // ---------- Lecture dans un navigateur ----------
  const play = () => {
    const button = document.querySelector('#controls button');
    const range = document.querySelector('#controls input');
    const output = document.querySelector('#controls output');
    range.max = V.total;
    let now = 0;
    let last = performance.now();
    let playing = true;
    const toggle = () => {
      if (!playing && now >= V.total) now = 0;
      playing = !playing;
      button.textContent = playing ? 'Pause' : 'Lire';
    };
    const resize = () => {
      const s = Math.min(innerWidth / W, innerHeight / H);
      root.style.transform = `translate(${(innerWidth - W * s) / 2}px, ${(innerHeight - H * s) / 2}px) scale(${s})`;
    };
    button.addEventListener('click', toggle);
    range.addEventListener('input', () => (now = Number(range.value)));
    addEventListener('resize', resize);
    resize();
    const frame = (stamp) => {
      if (playing) now = Math.min(V.total, now + (stamp - last) / 1000);
      last = stamp;
      if (playing && now >= V.total) toggle();
      window.seek(now);
      range.value = now;
      output.textContent = `${now.toFixed(1)} s / ${V.total} s`;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  const capture = new URLSearchParams(location.search).has('capture');
  if (capture) document.documentElement.classList.add('capture');
  window.ready = start().then(() => (capture ? true : (play(), true)));
})();
