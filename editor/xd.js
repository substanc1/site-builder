// Макеты Adobe XD: переводит слои трёх экранов в блоки редактора.
'use strict';
const STYLES = ['Simple', 'Traditional', 'Contemporary', 'Spirited', 'Playful'];
// Платные шрифты из макетов встраивать нельзя, вместо них берём похожие свободные с Google Fonts.
const FREE_FONTS = { 'Allumi Std': 'Saira', 'Apotek': 'Saira Semi Condensed', 'Basic Sans': 'Albert Sans', 'CCSignLanguage': 'Sriracha', 'Chaloops': 'Mali:700', 'Factoria': 'Podkova:600', 'Fraunces 9pt': 'Fraunces', 'Gamay': 'Cabin', 'Gesta': 'Encode Sans', 'Halcom': 'Montserrat', 'Hatch Sans': 'Urbanist', 'Indivisible': 'Manrope', 'Industry Inc': 'Russo One:400:up', 'Jumble': 'Rammetto One', 'Kegger': 'Rokkitt:800', 'Komet': 'Mukta', 'LTC SquareFace': 'Alfa Slab One', 'Mestiza': 'Alegreya', 'Mundial Narrow Variable': 'Jost', 'New Science Mono': 'Martian Mono:300', 'Proxima Nova': 'Montserrat:600', 'Refrigerator Deluxe': 'Big Shoulders Display', 'Richmond Text': 'Source Serif 4', 'Snicker': 'Baloo 2:700', 'Soleil': 'Nunito Sans', 'Tarif': 'Zilla Slab', 'Tiffin Latin VF': 'Lora', 'Video': 'Oxanium' };
const ROLES = { header: 'Шапка', hero: 'Первый экран', about: 'О нас', news: 'Новости', events: 'События', links: 'Быстрые ссылки', stats: 'Цифры', video: 'Видео', gallery: 'Галерея', cta: 'Призыв', partners: 'Партнёры', map: 'Карта', footer: 'Подвал', block: 'Блок' };

const XD = (() => {
  // ——— Геометрия ———
  const I = [1, 0, 0, 1, 0, 0], mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  const mat = n => { const t = n.transform; return t ? [t.a ?? 1, t.b ?? 0, t.c ?? 0, t.d ?? 1, t.tx ?? 0, t.ty ?? 0] : I; };
  const at = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const boxOf = (m, b) => { const p = [[b.x, b.y], [b.x + b.w, b.y], [b.x, b.y + b.h], [b.x + b.w, b.y + b.h]].map(q => at(m, ...q)), x = Math.min(...p.map(q => q[0])), y = Math.min(...p.map(q => q[1])); return { x, y, w: Math.max(...p.map(q => q[0])) - x, h: Math.max(...p.map(q => q[1])) - y }; };
  const union = l => { l = l.filter(Boolean); if (!l.length) return null; const x = Math.min(...l.map(b => b.x)), y = Math.min(...l.map(b => b.y)); return { x, y, w: Math.max(...l.map(b => b.x + b.w)) - x, h: Math.max(...l.map(b => b.y + b.h)) - y }; };
  const cross = (a, b) => { if (!a || !b) return a; const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y), w = Math.min(a.x + a.w, b.x + b.w) - x, h = Math.min(a.y + a.h, b.y + b.h) - y; return w > 0 && h > 0 ? { x, y, w, h } : null; };
  const r2 = n => Math.round(n * 100) / 100;

  // ——— Цвета и заливки ———
  const hex2 = n => Math.round(n).toString(16).padStart(2, '0');
  const rgb = (c, o = 1) => { const v = c?.value || {}, a = (c?.alpha ?? 1) * o; if (typeof v !== 'object') return '#000000'; return a > .995 ? '#' + hex2(v.r) + hex2(v.g) + hex2(v.b) : `rgba(${Math.round(v.r)},${Math.round(v.g)},${Math.round(v.b)},${r2(a)})`; };
  const argb = n => '#' + (n >>> 0 & 0xffffff).toString(16).padStart(6, '0');
  const stops = g => g.meta?.ux?.gradientResources?.stops || g.stops || [];
  function gradCss(g, w = 1, h = 1) {
    const L = stops(g); if (!L.length) return ''; const at = f => L.map(q => `${rgb(q.color)} ${r2(f(q.offset) * 100)}%`).join(', ');
    if ((g.meta?.ux?.gradientResources?.type || g.type) === 'radial' || g.r != null) { const u = g.units === 'userSpaceOnUse' ? [w, h] : [1, 1], t = g.transform ? mat(g) : I, c = [t[0] * (g.cx ?? .5) + t[2] * (g.cy ?? .5) + t[4], t[1] * (g.cx ?? .5) + t[3] * (g.cy ?? .5) + t[5]], q = g.r ?? .5; return `radial-gradient(${r2(q * Math.hypot(t[0], t[1]) / u[0] * 100)}% ${r2(q * Math.hypot(t[2], t[3]) / u[1] * 100)}% at ${r2(c[0] / u[0] * 100)}% ${r2(c[1] / u[1] * 100)}%, ${at(o => o)})`; }
    const k = g.units === 'userSpaceOnUse' ? [1, 1] : [w, h], A = [(g.x1 ?? 0) * k[0], (g.y1 ?? 0) * k[1]], B = [(g.x2 ?? 1) * k[0], (g.y2 ?? 0) * k[1]], d = [B[0] - A[0], B[1] - A[1]], len = Math.hypot(...d) || 1e-6, n = [d[0] / len, d[1] / len], full = Math.abs(w * n[0]) + Math.abs(h * n[1]) || 1, a0 = ((A[0] - w / 2) * n[0] + (A[1] - h / 2) * n[1] + full / 2) / full;
    return `linear-gradient(${r1(Math.atan2(d[1], d[0]) * 180 / Math.PI + 90)}deg, ${at(o => a0 + o * len / full)})`;
  }
  const effects = n => (n.style?.filters || []).filter(q => q.visible !== false), dropsOf = n => effects(n).filter(q => q.type === 'dropShadow').flatMap(q => q.params?.dropShadows || []), blurOf = n => effects(n).find(q => /blur$/.test(q.type))?.params;
  const blendOf = n => { const b = n.style?.blendMode; return b && !['normal', 'pass-through', 'passThrough'].includes(b) ? b.replace(/[A-Z]/g, c => '-' + c.toLowerCase()) : ''; };

  // ——— Векторные слои в SVG ———
  const alive = n => n.visible !== false && (n.style?.opacity ?? 1) > .01;
  const kids = n => (n.group || n.artboard)?.children || [];
  const clipOf = n => n.meta?.ux?.clipPathResources?.children || null;
  const pathBox = (() => { let s; const cache = new Map(); return d => {
    if (cache.has(d)) return cache.get(d);
    if (!s) { s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.style.cssText = 'position:absolute;left:-9999px;top:0;width:10px;height:10px;visibility:hidden'; s.append(document.createElementNS('http://www.w3.org/2000/svg', 'path')); document.body.append(s); }
    s.firstChild.setAttribute('d', d); const b = s.firstChild.getBBox(), r = { x: b.x, y: b.y, w: b.width, h: b.height }; if (cache.size > 20000) cache.clear(); cache.set(d, r); return r;
  }; })();
  const star = s => (s.points || s['uxdesign#points'] || []).map((p, i) => `${i ? 'L' : 'M'}${r2(p.x)} ${r2(p.y)}`).join(' ') + 'Z';
  const dOf = s => s.path || (s.type === 'polygon' || s.type === 'polyline' ? star(s) : '');
  function localBox(s) {
    if (s.type === 'rect') return { x: s.x || 0, y: s.y || 0, w: s.width, h: s.height };
    if (s.type === 'circle') return { x: s.cx - s.r, y: s.cy - s.r, w: s.r * 2, h: s.r * 2 };
    if (s.type === 'ellipse') return { x: s.cx - s.rx, y: s.cy - s.ry, w: s.rx * 2, h: s.ry * 2 };
    if (s.type === 'line') return { x: Math.min(s.x1, s.x2), y: Math.min(s.y1, s.y2), w: Math.abs(s.x2 - s.x1), h: Math.abs(s.y2 - s.y1) };
    const d = dOf(s); return d ? pathBox(d) : null;
  }
  const strokeW = n => n.style?.stroke?.type === 'solid' ? n.style.stroke.width ?? 1 : 0;
  const empty = n => n.type === 'shape' && [undefined, 'none'].includes(n.style?.fill?.type) && !strokeW(n);
  function boxIn(n, m) { // рамка слоя в координатах экрана
    if (!alive(n)) return null; m = mul(m, mat(n));
    if (n.type === 'shape') { if (empty(n)) return null; const b = localBox(n.shape); if (!b) return null; const w = n.style?.stroke?.align === 'inside' ? 0 : strokeW(n) / (n.style?.stroke?.align === 'outside' ? 1 : 2); return boxOf(m, { x: b.x - w, y: b.y - w, w: b.w + w * 2, h: b.h + w * 2 }); }
    const u = union(kids(n).map(k => boxIn(k, m))), c = clipOf(n);
    return c ? cross(u, union(c.map(k => { const q = localBox(k.shape || {}); return q && boxOf(mul(m, mat(k)), q); }))) : u;
  }
  let gid = 0;
  const short = d => d.replace(/-?\d+\.\d+/g, q => String(r2(+q)));
  function geomSvg(s) {
    const a = o => Object.entries(o).map(([k, v]) => ` ${k}="${typeof v === 'number' ? r2(v) : v}"`).join('');
    if (s.type === 'rect') { const r = Array.isArray(s.r) ? s.r : [s.r || 0]; if (new Set(r).size > 1) return `<path d="${roundPath(s.x || 0, s.y || 0, s.width, s.height, r)}"`; return `<rect${a({ x: s.x || 0, y: s.y || 0, width: s.width, height: s.height, rx: Math.min(r[0], s.width / 2, s.height / 2) })}`; }
    if (s.type === 'circle') return `<circle${a({ cx: s.cx, cy: s.cy, r: s.r })}`;
    if (s.type === 'ellipse') return `<ellipse${a({ cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry })}`;
    if (s.type === 'line') return `<line${a({ x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 })}`;
    const d = dOf(s); return d ? `<path d="${short(d)}"${/evenodd/i.test(s.winding || '') ? ' fill-rule="evenodd"' : ''}` : '';
  }
  function roundPath(x, y, w, h, r) { const m = Math.min(w, h) / 2, [a, b, c, d] = r.map(q => Math.min(q, m)); return `M${r2(x + a)} ${r2(y)}H${r2(x + w - b)}A${b} ${b} 0 0 1 ${r2(x + w)} ${r2(y + b)}V${r2(y + h - c)}A${c} ${c} 0 0 1 ${r2(x + w - c)} ${r2(y + h)}H${r2(x + d)}A${d} ${d} 0 0 1 ${r2(x)} ${r2(y + h - d)}V${r2(y + a)}A${a} ${a} 0 0 1 ${r2(x + a)} ${r2(y)}Z`; }
  const mx = m => m.every((v, i) => Math.abs(v - I[i]) < 1e-4) ? '' : ` transform="matrix(${m.map(v => Math.round(v * 1e4) / 1e4).join(' ')})"`;
  function paint(st, defs) {
    let s = ''; const f = st?.fill, k = st?.stroke;
    if (f?.type === 'solid') { const c = rgb(f.color); s += c[0] === '#' ? ` fill="${c}"` : ` fill="${rgb({ value: f.color.value })}" fill-opacity="${r2(f.color.alpha ?? 1)}"`; }
    else if (f?.type === 'gradient') {
      const g = f.gradient, id = 'g' + ++gid, rad = (g.meta?.ux?.gradientResources?.type) === 'radial' || g.r != null;
      const S = stops(g).map(q => `<stop offset="${r2(q.offset)}" stop-color="${rgb({ value: q.color.value })}"${(q.color.alpha ?? 1) < 1 ? ` stop-opacity="${r2(q.color.alpha)}"` : ''}/>`).join(''), un = g.units === 'userSpaceOnUse' ? ' gradientUnits="userSpaceOnUse"' : '', tr = g.transform ? mx(mat(g)).replace(' transform', ' gradientTransform') : '';
      defs.push(rad ? `<radialGradient id="${id}" cx="${r2(g.cx ?? .5)}" cy="${r2(g.cy ?? .5)}" r="${r2(g.r ?? .5)}"${un}${tr}>${S}</radialGradient>` : `<linearGradient id="${id}" x1="${r2(g.x1 ?? 0)}" y1="${r2(g.y1 ?? 0)}" x2="${r2(g.x2 ?? 1)}" y2="${r2(g.y2 ?? 0)}"${un}${tr}>${S}</linearGradient>`);
      s += ` fill="url(#${id})"`;
    } else s += ' fill="none"';
    if (k?.type === 'solid') s += ` stroke="${rgb(k.color)}" stroke-width="${r2(k.width ?? 1)}"${k.cap && k.cap !== 'butt' ? ` stroke-linecap="${cv(k.cap)}"` : ''}${k.join && k.join !== 'miter' ? ` stroke-linejoin="${cv(k.join)}"` : ''}${Array.isArray(k.dash) && k.dash.length ? ` stroke-dasharray="${k.dash.map(r2).join(' ')}"` : ''}`;
    return s;
  }
  function svgIn(n, defs) {
    if (!alive(n)) return ''; const m = mx(mat(n)), o = n.style?.opacity ?? 1, op = o < .995 ? ` opacity="${r2(o)}"` : '';
    const mix = blendOf(n), mb = mix ? ` style="mix-blend-mode:${mix}"` : '';
    if (n.type === 'shape') {
      if (empty(n) || n.style?.fill?.type === 'pattern') return ''; const g = geomSvg(n.shape); if (!g) return ''; const al = strokeW(n) && n.style.stroke.align;
      if (al === 'inside' && n.shape.type !== 'line') { const id = 'c' + ++gid; defs.push(`<clipPath id="${id}">${g}/></clipPath>`); return g + paint({ ...n.style, stroke: { ...n.style.stroke, width: strokeW(n) * 2 } }, defs) + ` clip-path="url(#${id})"` + m + op + mb + '/>'; }
      if (al === 'outside') return g + paint({ ...n.style, stroke: { ...n.style.stroke, width: strokeW(n) * 2 } }, defs) + ' paint-order="stroke"' + m + op + mb + '/>';
      return g + paint(n.style, defs) + m + op + mb + '/>';
    }
    const inner = kids(n).map(k => svgIn(k, defs)).join(''); if (!inner) return '';
    let clip = ''; const c = clipOf(n);
    if (c) { const id = 'c' + ++gid; defs.push(`<clipPath id="${id}">${c.map(k => { const g = geomSvg(k.shape || {}); return g && g + mx(mat(k)) + '/>'; }).join('')}</clipPath>`); clip = ` clip-path="url(#${id})"`; }
    return m || op || clip || mix ? `<g${m}${op}${clip}${mb}>${inner}</g>` : inner;
  }
  function svgFile(n, m, b) {
    gid = 0; const defs = [], own = svgIn(n, defs); if (!own) return '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[b.x, b.y, b.w, b.h].map(r2).join(' ')}" width="${r2(b.w)}" height="${r2(b.h)}">${defs.length ? `<defs>${defs.join('')}</defs>` : ''}<g${mx(m)}>${own}</g></svg>`;
  }

  // ——— Что внутри группы ———
  const info = new WeakMap();
  function peek(n) {
    if (info.has(n)) return info.get(n);
    const r = { text: 0, pic: 0, vec: 0, box: 0, all: 0 };
    if (alive(n)) {
      if (n.type === 'text') r.text = 1;
      else if (n.type === 'shape') { if (!empty(n)) { r.all = 1; if (n.style?.fill?.type === 'pattern') r.pic = 1; else if (['rect', 'circle'].includes(n.shape.type) && !mat(n)[1]) r.box = 1; else r.vec = 1; } }
      else for (const k of kids(n)) { const q = peek(k); for (const f in r) r[f] += q[f]; }
    }
    info.set(n, r); return r;
  }
  const leaves = (n, m, op, out = []) => { if (!alive(n)) return out; if (n.type === 'group') { m = mul(m, mat(n)); op *= n.style?.opacity ?? 1; for (const k of kids(n)) leaves(k, m, op, out); } else out.push([n, m, op]); return out; };

  // ——— Один экран ———
  function board(b, k) {
    const root = JSON.parse(b.agc).children.find(c => c.type === 'artboard'), out = [], B = b.bounds, base = [1, 0, 0, 1, -(B.x || 0), -(B.y || 0)];
    const add = (e, path, top) => { for (const f of ['x', 'y', 'w', 'h']) e[f] = r1(e[f] * k); out.push({ e, path, top }); };
    const bg = root.style?.fill?.type === 'solid' ? rgb(root.style.fill.color) : '#ffffff';

    function shape(n, m, op, path, top) {
      if (empty(n)) return; const M = mul(m, mat(n)), s = n.shape, L = localBox(s); if (!L) return;
      const o = op * (n.style?.opacity ?? 1), f = n.style.fill || {}, sw = strokeW(n), rot = Math.abs(M[1]) > .001 || Math.abs(M[2]) > .001, plain = ['rect', 'circle'].includes(s.type), sc = Math.abs(M[0]) || 1;
      const name = n.name || '', e = {}, drops = dropsOf(n), blur = blurOf(n), mix = blendOf(n);
      const put = (t, b, more) => add({ type: t, name, x: b.x, y: b.y, w: b.w, h: b.h, ...(o < .995 ? { op: Math.round(o * 100) } : {}), ...more, ...e }, path, top);
      if (drops.length && plain) e.shadow = drops.map(q => `${r1((q.dx || 0) * k)}px ${r1((q.dy || 0) * k)}px ${r1((q.r || 0) * k * 2)}px ${rgb(q.color)}`).join(', ');
      else if (drops.length) e.flt = drops.map(q => `drop-shadow(${r1((q.dx || 0) * k)}px ${r1((q.dy || 0) * k)}px ${r1((q.r || 0) * k)}px ${rgb(q.color)})`).join(' ');
      if (blur) { const v = `blur(${r1((blur.blurAmount || 0) * k / 2)}px)`; if (blur.backgroundEffect) e.bd = v + (blur.brightnessAmount ? ` brightness(${r2(1 + blur.brightnessAmount / 100)})` : ''); else e.flt = v; }
      if (mix) e.mix = mix;
      const round = () => { if (s.type === 'circle') return { radius: 999 }; const r = Array.isArray(s.r) ? s.r : [s.r || 0], [a = 0, b = a, c = a, d = b] = r, f = Math.min(1, L.w / Math.max(a + b, c + d, .01), L.h / Math.max(a + d, b + c, .01)), q = [a, b, c, d].slice(0, r.length === 1 ? 1 : 4).map(v => r1(v * f * sc * k)); return new Set(q).size > 1 ? { radius: Math.max(...q), rr: M[0] < 0 ? [q[1], q[0], q[3], q[2]] : q } : q[0] ? { radius: q[0] } : {}; };
      let center = null;
      if (rot && plain) { const g = Math.hypot(M[0], M[1]), c = at(M, L.x + L.w / 2, L.y + L.h / 2); center = { x: c[0] - L.w * g / 2, y: c[1] - L.h * g / 2, w: L.w * g, h: L.h * g }; e.rot = r1(Math.atan2(M[1], M[0]) * 180 / Math.PI); }
      const R = center || boxOf(M, L);
      if (f.type === 'pattern') {
        const p = f.pattern, u = p.meta?.ux || {}; let more = plain ? round() : {};
        if (!plain) { const d = dOf(s) || (s.type === 'ellipse' ? `M${s.cx - s.rx} ${s.cy}A${s.rx} ${s.ry} 0 1 0 ${s.cx + s.rx} ${s.cy}A${s.rx} ${s.ry} 0 1 0 ${s.cx - s.rx} ${s.cy}Z` : ''); if (d) more = { mask: { d: shift(d, L), w: r1(L.w), h: r1(L.h) } }; }
        // Сдвиг кадра из XD переводим в object-position.
        const ox = u.offsetX || 0, oy = u.offsetY || 0; if (Math.abs(ox) > .01 || Math.abs(oy) > .01) { const ar = p.width / p.height, br = L.w / L.h, ex = ar > br ? ar / br - 1 : 0, ey = ar > br ? 0 : br / ar - 1; if (ex > .02) more.fx = Math.round(clamp(50 - ox / ex * 100, 0, 100)); if (ey > .02) more.fy = Math.round(clamp(50 - oy / ey * 100, 0, 100)); }
        if (num(u.scale, 1) > 1.01) more.fz = r2(u.scale);
        return put('image', R, { ...more, uid: u.uid, fit: u.scaleBehavior === 'fill' && Math.abs(p.width / p.height / (L.w / L.h) - 1) > .01 ? 'fill' : 'cover' });
      }
      if (plain && f.type !== 'gradient' || plain && !sw) {
        const bgc = f.type === 'solid' ? rgb(f.color) : f.type === 'gradient' ? gradCss(f.gradient, L.w, L.h) : '', w = sw * sc, grow = n.style.stroke?.align === 'inside' ? 0 : w / (n.style.stroke?.align === 'outside' ? 1 : 2);
        return put('box', { x: R.x - grow, y: R.y - grow, w: R.w + grow * 2, h: R.h + grow * 2 }, { bg: bgc, ...round(), ...(sw ? { bw: r1(w * k), bc: rgb(n.style.stroke.color), ...(n.style.stroke.dash?.length ? { bs: n.style.stroke.dash[0] <= sw * 1.5 ? 'dotted' : 'dashed' } : {}) } : {}) });
      }
      if (s.type === 'line' && !rot && !n.style.stroke?.dash?.length && (L.w < .5 || L.h < .5)) { const w = sw * sc; return put('box', L.h < .5 ? { x: R.x, y: R.y - w / 2, w: R.w, h: w } : { x: R.x - w / 2, y: R.y, w, h: R.h }, { bg: rgb(n.style.stroke.color) }); }
      vector(n, m, op, path, top, e);
    }
    // Контур переносим в начало координат: маска растягивается по рамке элемента.
    function shift(d, L) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); let X = 0, Y = 0; return d.replace(/([MLCQSTHVAZmlcqsthvaz])([^MLCQSTHVAZmlcqsthvaz]*)/g, (_, c, a) => { const v = (a.match(/-?[\d.]+(?:e-?\d+)?/gi) || []).map(Number); if (c === c.toLowerCase()) return c + v.map(r2).join(' '); if (c === 'H') return 'H' + v.map(q => r2(q - L.x)).join(' '); if (c === 'V') return 'V' + v.map(q => r2(q - L.y)).join(' '); if (c === 'A') return 'A' + v.map((q, i) => i % 7 === 5 ? r2(q - L.x) : i % 7 === 6 ? r2(q - L.y) : r2(q)).join(' '); return c + v.map((q, i) => r2(q - (i % 2 ? L.y : L.x))).join(' '); }); }
    function vector(n, m, op, path, top, more = {}) {
      if (n.type === 'group' && blendOf(n)) more = { ...more, mix: blendOf(n) };
      let b = boxIn(n, m); if (!b || b.w < .5 && b.h < .5) return; b = { x: b.x - .5, y: b.y - .5, w: Math.max(1, b.w) + 1, h: Math.max(1, b.h) + 1 };
      const svg = svgFile(n, m, b); if (svg) add({ type: 'image', name: n.name || 'icon', ...b, svg, fit: 'fill', ...(op < .995 ? { op: Math.round(op * 100) } : {}), ...(more.flt ? { flt: more.flt } : {}), ...(more.mix ? { mix: more.mix } : {}) }, path, top);
    }
    function text(n, m, op, path, top) {
      const M = mul(m, mat(n)), t = n.text, ux = n.meta?.ux || {}, st = n.style || {}, ta = st.textAttributes || {}, sc = Math.hypot(M[0], M[1]) || 1;
      const raw = (t.caseTransformedRawText ?? t.rawText ?? '').replace(/[\u2028\r]\n?/g, '\n'), rs = [...(ux.rangedStyles || [])].sort((a, b) => b.length - a.length)[0] || {}; if (!raw.trim()) return;
      const size = rs.fontSize || st.font?.size || 16, fam = rs.fontFamily || st.font?.family || 'Open Sans', fst = rs.fontStyle || st.font?.style || '', L = (ux.outlinesLayout?.static?.paragraphs || []).flatMap(p => p.lines || []), pos = L.map(l => l.position ?? 0), auto = t.frame?.type !== 'positioned';
      const asc = -(L[0]?.layoutBounds?.ascent ?? -size), desc = L[0]?.layoutBounds?.descent ?? size * .25, step = ta.lineHeight || (pos.length > 1 ? (pos[pos.length - 1] - pos[0]) / (pos.length - 1) : asc + desc);
      const wide = L.map(l => (l.layoutBounds?.right ?? 0) - (l.layoutBounds?.left ?? 0)), W = Math.max(...wide, 1), align = { center: 'center', right: 'right' }[ta.paragraphAlign] || 'left';
      const left = auto ? 0 : align === 'center' ? -W / 2 : align === 'right' ? -W : Math.min(0, ...L.map(l => l.layoutBounds?.left ?? 0)), w = auto ? t.frame.width : W;
      const big = L[wide.indexOf(W)]?.runs || [], widest = big.map(r => raw.substr(r.stringRange?.startIndex ?? 0, r.stringRange?.length ?? 0)).join('');
      // Место строки задаёт базовая линия, поэтому верх рамки уточним, когда загрузится шрифт.
      const c = at(M, left + w / 2, pos[0] ?? 0), rot = r1(Math.atan2(M[1], M[0]) * 180 / Math.PI);
      const e = { type: 'text', name: raw.slice(0, 40), text: raw.replace(/\s+$/, ''), x: c[0] - w * sc / 2, y: c[1], w: w * sc, h: step * Math.max(1, L.length) * sc, size: r1(size * sc * k), lh: step / size, ls: r2((rs.charSpacing || 0) / 1000 * 100) / 100, align, color: st.fill?.type === 'solid' && (ux.rangedStyles || []).length < 2 ? rgb(st.fill.color) : rs.fill ? argb(rs.fill.value) : '#000000', fam, weight: weightOf(fst), ...(/italic|oblique/i.test(fst) ? { it: 1 } : {}), ...(rs.underline ? { ul: 1 } : {}), ...(op * (st.opacity ?? 1) < .995 ? { op: Math.round(op * (st.opacity ?? 1) * 100) } : {}) };
      e.fit_ = { base: 1, line: W * sc * k, str: widest.trim() || raw.split('\n')[0], rows: Math.max(1, L.length), auto, rot, local: [left * sc * k, (pos[0] ?? 0) * sc * k, w * sc * k], at: [M[4] * k, M[5] * k] };
      if (Math.abs(rot) > .5) e.rot = rot;
      // Бегущая строка: одно и то же повторяется в одну линию и уходит за край.
      { const q = raw.split(/\s*[|•·★✦–—]\s*/).map(t => t.trim()).filter(Boolean); if (L.length === 1 && q.length > 2 && new Set(q.slice(0, -1)).size === 1) e.nw = q.length - (q.at(-1) === q[0] ? 0 : 1); }
      if (/\d\S*-\d/.test(e.text)) e.nb = 1;
      const RS = ux.rangedStyles || []; if (RS.length > 1) { let p = 0; const part = []; for (const q of RS) { const t = raw.slice(p, p += q.length); if (!t) continue; const d = { t }; if (!!q.underline !== !!rs.underline) d.ul = q.underline ? 1 : 0; if (q.fontStyle !== rs.fontStyle) { d.weight = weightOf(q.fontStyle || ''); d.it = /italic|oblique/i.test(q.fontStyle || '') ? 1 : 0; } if (q.fill && rs.fill && q.fill.value !== rs.fill.value) d.color = argb(q.fill.value); if (q.fontSize && q.fontSize !== size) d.k = r2(q.fontSize / size); const last = part.at(-1), look = o => JSON.stringify({ ...o, t: 0 }); if (last && look(last) === look(d)) last.t += t; else part.push(d); }
        if (part.length > 1) { const cut = part.map(q => q.t).join('').length - e.text.length; if (cut > 0) part.at(-1).t = part.at(-1).t.slice(0, -cut || undefined); if (part.map(q => q.t).join('') === e.text) e.rt = part.filter(q => q.t); } }
      add(e, path, top);
    }
    function button(n, m, op, path, top) {
      const L = leaves(n, m, op), T = L.filter(q => q[0].type === 'text'), R = L.filter(q => q[0].type === 'shape' && !empty(q[0]));
      if (T.length !== 1 || !R.length || R.length > 3 || R.some(q => q[0].shape.type !== 'rect' || q[0].style.fill?.type === 'pattern' || q[1][1])) return false;
      const last = R[R.length - 1], b = boxOf(mul(last[1], mat(last[0])), localBox(last[0].shape)), i = out.length;
      if (b.h > 76 || b.w > 380 || b.h < 16 || L[L.length - 1] !== T[0]) return false;
      R.forEach(q => shape(q[0], q[1], q[2], path, top)); text(...T[0].slice(0, 3), path, top);
      const t = out[out.length - 1], q = out[out.length - 2]; if (out.length < i + 2 || t.e.type !== 'text' || q.e.type !== 'box') return true;
      const g = t.e.fit_, tl = t.e.align === 'center' ? t.e.x + t.e.w / 2 : g.auto && t.e.align === 'left' ? t.e.x + g.line / 2 : t.e.x + t.e.w / 2;
      if (g.rows > 1 || Math.abs(tl - q.e.x - q.e.w / 2) > 12 * k || t.e.rot || q.e.rot) return true; // текст не по центру: оставляем двумя слоями
      out.splice(out.length - 2, 2, { ...q, e: { ...q.e, type: 'button', name: t.e.text, text: t.e.text, size: t.e.size, weight: t.e.weight, fam: t.e.fam, ls: t.e.ls, lh: 1.2, color: t.e.color, align: 'center', it: t.e.it, ul: t.e.ul, fit_: { line: g.line, str: g.str, rows: 1, btn: 1 } } });
      return true;
    }
    function clipped(n, m, op, path, top) { // маска поверх фотографии
      const c = clipOf(n), P0 = leaves(n, m, op), f = c.length === 1 && c[0].shape, cb = f && localBox(f); if (!cb) return false;
      const CM = mul(mul(m, mat(n)), mat(c[0])), R = boxOf(CM, cb), i = out.length; for (const q of kids(n)) walk(q, mul(m, mat(n)), op * (n.style?.opacity ?? 1), path, top);
      for (const q of out.splice(i)) {
        const e = q.e, r = { x: R.x * k, y: R.y * k, w: R.w * k, h: R.h * k }, z = cross({ x: e.x, y: e.y, w: e.w, h: e.h }, r); if (!z || z.w < 1 || z.h < 1) continue;
        if (e.type === 'image' && e.uid && !e.rot && (z.w < e.w - 1 || z.h < e.h - 1)) {
          if (e.w - z.w > 2) e.fx = Math.round((z.x - e.x) / (e.w - z.w) * 100); if (e.h - z.h > 2) e.fy = Math.round((z.y - e.y) / (e.h - z.h) * 100);
          Object.assign(e, { x: r1(z.x), y: r1(z.y), w: r1(z.w), h: r1(z.h) }); if (f.type === 'circle') e.radius = 999; else if (f.type === 'rect' && f.r) { const l = [].concat(f.r).map(v => r1(Math.min(v, cb.w / 2, cb.h / 2) * k)); e.radius = Math.max(...l); if (new Set(l).size > 1) e.rr = l; } else if (dOf(f)) e.mask = { d: shift(dOf(f), cb), w: r1(cb.w), h: r1(cb.h) };
        } else if (e.type === 'box' && !e.rot && !e.radius) Object.assign(e, { x: r1(z.x), y: r1(z.y), w: r1(z.w), h: r1(z.h) });
        out.push(q);
      }
      return P0.length > 0;
    }
    function walk(n, m, op, path, top) {
      if (!alive(n)) return;
      if (n.type === 'shape') return shape(n, m, op, path, top);
      if (n.type === 'text') return text(n, m, op, path, top);
      const c = peek(n), deep = Object.assign([...path, (n.name || '').trim().toLowerCase()], { ids: [...(path.ids || []), n] }), o = op * (n.style?.opacity ?? 1);
      const bars = !c.text && !c.pic && c.all >= 3 && c.all <= 5 && kids(n).filter(q => q.type === 'shape' && ['rect', 'line'].includes(q.shape.type) && !empty(q) && (localBox(q.shape).h < 9));
      if (bars && bars.length === 3 && kids(n).every(q => q.type === 'shape')) {
        const b = boxIn(n, m); for (const q of kids(n)) if (!bars.includes(q)) shape(q, mul(m, mat(n)), o, deep, top);
        const f = bars[0].style.fill, line = f?.type === 'solid' ? f.color : bars[0].style.stroke?.color; if (b) add({ type: 'image', name: 'menu', ...b, svg: svgFile({ ...n, group: { children: bars } }, m, b), fit: 'fill', ham: line ? rgb(line) : '#000000' }, deep, top); return;
      }
      if (!c.text && !c.pic && (c.vec || clipOf(n))) {
        const b = boxIn(n, m); if (!b) return;
        // Крупную группу с отдельными значками разбираем дальше, цельный рисунок оставляем одним файлом.
        const sub = kids(n).filter(q => q.type === 'group' && alive(q)), wideRow = b.w > 420 && sub.length > 1 && !clipOf(n) && c.all < 400 && (b.w > b.h * 3 || kids(n).some(q => q.type === 'shape' && q.shape?.type === 'rect'));
        const flat = !clipOf(n) && c.vec && c.box && b.w > 420 && kids(n).every(q => q.type === 'shape');
        if (!wideRow && !flat) return vector(n, m, op, deep, top);
      }
      if (c.text === 1 && !c.pic && c.all < 4 && (/but+on|btn|^bt\b|donate/.test(deep[deep.length - 1]) || CALL.test(leaves(n, m, 1).find(q => q[0].type === 'text')?.[0].text.rawText || '')) && button(n, m, op, deep, top)) return;
      if (clipOf(n) && c.pic && clipped(n, m, op, deep, top)) return;
      const M = mul(m, mat(n)); for (const q of kids(n)) walk(q, M, o, deep, top);
    }
    const names = root.artboard.children.map(n => (n.name || '').trim().toLowerCase());
    root.artboard.children.forEach((n, i) => walk(n, base, 1, [], i));
    return { out: out.filter(q => q.e.x < B.width * k - 1 && q.e.x + q.e.w > 1 && q.e.y < B.height * k && q.e.y + q.e.h > 0), names, bg, H: Math.round(B.height * k) };
  }
  const CALL = /^\s*(view more|view all|donate|enroll|read more|explore|get involved|learn more|see more|contact us|apply)/i;
  const weightOf = s => /thin/i.test(s) ? 200 : /light/i.test(s) ? 300 : /medium/i.test(s) ? 500 : /semi|demi/i.test(s) ? 600 : /black|heavy/i.test(s) ? 900 : /extra ?bold/i.test(s) ? 800 : /bold/i.test(s) ? 700 : 400;

  // ——— Шрифты ———
  const loaded = new Map();
  // Файл шрифта с Google Fonts под его собственным именем.
  async function font(family, weight, italic) {
    const key = [family, weight, !!italic].join('|'); if (loaded.has(key)) return loaded.get(key);
    const p = (async () => { const tries = [weight, weight > 500 ? 700 : 400, 400].filter((w, i, a) => a.indexOf(w) === i).map(w => [w, false]); if (italic) tries.unshift([weight, true]); for (const [w, it] of tries) try { const r = await call('font', { family, weight: w, italic: it }), a = { kind: 'font', name: `${family} ${weight}${it ? ' italic' : ''}.ttf`, mime: 'font/ttf', family, weight, italic: it ? 1 : 0, data: r.data }; await faceOn(a); return a; } catch (e) { } return null; })();
    loaded.set(key, p); return p;
  }
  const ctx = document.createElement('canvas').getContext('2d');
  // Шрифт макета сохраняем под настоящим именем и в настоящем размере. Если файла у нас нет, рядом кладём похожий, подогнанный по ширине.
  async function fonts(list, p) {
    const T = list.filter(e => e.fam), need = new Map(), files = [], id = e => [e.fam, e.weight, e.it || 0].join('|'); p.fm = {};
    for (const e of T) { e.font = e.fam; (need.get(id(e)) || need.set(id(e), []).get(id(e))).push(e); }
    const css = (e, f, w = e.weight) => `${e.it ? 'italic ' : ''}${w || 400} ${e.size}px ${f}, system-ui, sans-serif`, med = l => l.sort((a, b) => a - b)[l.length >> 1];
    await Promise.all([...need.values()].map(async L => {
      const e = L[0], own_ = !FREE_FONTS[e.fam] && await font(e.fam, e.weight, e.it); if (own_) { files.push(own_); return; }
      const [name, ...opt] = (FREE_FONTS[e.fam] || 'Open Sans').split(':'), up = opt.includes('up'), w = +opt.find(Number) || e.weight; if (up) for (const q of L) { q.up = 1; if (q.fit_) q.fit_.str = q.fit_.str.toUpperCase(); }
      const f = await font(name, w, e.it) || await font('Open Sans', w, e.it); if (!f) return;
      const K = []; for (const q of L) if (q.fit_) { ctx.font = css(q, `'${f.family}'`, w); const z = ctx.measureText(q.fit_.str).width, line = q.fit_.line - q.ls * q.size * q.fit_.str.length; if (z > 8 && line > 8) K.push(line / z); }
      let k = clamp(med(K) || 1, .65, 1.4); const a = { ...f, name: f.name.replace('.ttf', ' вместо ' + e.fam + '.ttf'), family: e.fam + ' Fallback', of: e.fam, sub: f.family, weight: e.weight };
      // Если с заменой у многих надписей прибавляется строка, замену чуть сужаем, а размер из макета не трогаем.
      const wide = (q, t, k) => { ctx.font = css(q, `'${f.family}'`, w); return ctx.measureText(t).width * k + q.ls * q.size * t.length; }, rows = (q, k) => q.text.split('\n').reduce((n, line) => { let x = 0, m = 1; for (const t of line.split(' ')) { const z = wide(q, t + ' ', k); if (x && x + z - q.size * .2 > q.fit_.local[2]) { m++; x = 0; } x += z; } return n + m; }, 0), A = L.filter(q => q.fit_?.auto && !q.fit_.btn && q.type === 'text');
      for (let i = 0; i < 8 && A.filter(q => rows(q, k) > q.fit_.rows).length > A.length * .04; i++) k *= .985;
      a.adj = Math.round(k * 1000) / 10; files.push(a); await faceOn(a);
    }));
    const had = P; P = { ...p, assets: Object.fromEntries(files.map((f, i) => ['f' + i, f])) };
    try {
      for (const e of T) if (e.fit_) {
        const f = e.fit_, lhpx = e.lh * e.size; if (f.btn) continue; const stack = `${e.it ? 'italic ' : ''}${e.weight} ${e.size}px ${fontCss(e.font)}`;
        ctx.font = stack; const q = ctx.measureText('Hg'), A = q.fontBoundingBoxAscent, D = q.fontBoundingBoxDescent; p.fm[[e.font, e.weight, e.it || 0].join('|')] ??= fontMid(e);
        let [lx, ly, w] = f.local; const y = ly - ((lhpx - A - D) / 2 + A);
        if (!f.auto) { const real = Math.max(w, ...(e.up ? e.text.toUpperCase() : e.text).split('\n').map(s => ctx.measureText(s).width + e.ls * e.size * s.length)) + 6; lx -= e.align === 'center' ? (real - w) / 2 : e.align === 'right' ? real - w : 0; w = real; }
        e.w = r1(w); e.lh = Math.round(e.lh * 1000) / 1000; if (f.auto && f.rows > 0) { const s0 = e.size; for (let i = 0; i < 8 && Math.round(textHeight(e, e) / lhpx) > f.rows; i++) { e.size = r1(e.size - s0 * .015); e.lh = Math.round(lhpx / e.size * 1000) / 1000; } }
        e.h = Math.ceil(lhpx * f.rows); const a = f.rot * Math.PI / 180, cx = lx + w / 2, cy = y + e.h / 2, X = f.at[0] + cx * Math.cos(a) - cy * Math.sin(a), Y = f.at[1] + cx * Math.sin(a) + cy * Math.cos(a);
        e.x = r1(X - w / 2); e.y = r1(Y - e.h / 2);
      }
    } finally { P = had; }
    return files;
  }

  // ——— Поведение: карточки, стрелки, пауза, вкладки ———
  const plain = t => t.toLowerCase().replace(/[\s\d_\-–.:]+$/, '').trim(), CTL = [[/arrow.*(next|right)|^next$|slick-next/, 'next'], [/arrow.*(prev|left)|^prev(ious)?$|slick-prev/, 'prev'], [/shuffle pause|^pause$|play.?pause/, 'pause']];
  const ctlOf = q => { for (const n of [...q.path].reverse()) for (const [r, c] of CTL) if (r.test(n)) return c; return ''; };
  // Одинаковые группы одного блока: карточки новостей, быстрые ссылки, вкладки, пункты меню.
  function setsOf(items) {
    const G = new Map(); for (const q of items) (q.path.ids || []).forEach((n, d) => { let g = G.get(n); if (!g) G.set(n, g = { n, d, name: plain(q.path[d]), items: [], up: q.path.ids.slice(0, d) }); g.items.push(q); });
    const by = {}; for (const g of G.values()) { if (ctlOf({ path: [g.name] }) || /^(bg|icons?|slick arrows|header|nav|hero|footer|logo|social.*)$/.test(g.name)) continue; const t = g.items.filter(q => q.e.text).length, i = g.items.filter(q => q.e.uid).length; if (!t && !i || !g.name) continue; (by[[g.name, t, i ? 1 : 0].join('|')] ||= []).push(g); }
    const out = [], used = new Set(); for (const [key, L] of Object.entries(by).sort((a, b) => b[1][0].items.length - a[1][0].items.length)) { const l = L.filter(g => !L.some(o => o !== g && g.up.includes(o.n)) && !g.items.some(q => used.has(q))); if (l.length < 2 || l.length > 16) continue; for (const g of l) { g.box = extent(g.items); g.items.forEach(q => used.add(q)); } l.sort((a, b) => Math.abs(a.box.y - b.box.y) > 24 ? a.box.y - b.box.y : a.box.x - b.box.x); out.push({ key, name: key.split('|')[0], cards: l }); }
    for (const set of out) set.cards.forEach((g, i) => { const c = {}; for (const q of g.items) { const t = q.e.text != null ? 't' : q.e.uid ? 'p' : q.e.svg ? 's' : 'b'; c[t] = (c[t] || 0) + 1; q.cd = [set.key, i, t + c[t]]; } });
    return out;
  }
  // В ряду одинаковых карточек одна нарисована иначе: так в макете показано наведение.
  function hovers(set) {
    if (set.cards.length < 3) return; const parts = {}; for (const g of set.cards) for (const q of g.items) (parts[q.cd[2]] ||= []).push(q);
    for (const L of Object.values(parts)) if (L.length === set.cards.length) for (const f of ['ul', 'bg', 'color', 'bc', 'shadow']) { const v = L.map(q => q.e[f] ?? (f === 'ul' ? 0 : '')), n = {}; v.forEach(x => n[x] = (n[x] || 0) + 1); const k = Object.keys(n); if (k.length !== 2) continue; const odd = k.find(x => n[x] === 1), i = v.findIndex(x => String(x) === odd); if (odd === undefined || n[k.find(x => x !== odd)] < 2 || v[i] === '') continue; L.forEach((q, j) => { if (j !== i) (q.hv ||= {})[f] = v[i]; }); }
  }

  // ——— Блоки ———
  const DECOR = /^(bg|line|sun|svg|cloud.*|scroll|patterns?|shape|name|icons?)$/;
  const known = [[/footer/, 'footer'], [/^header|^nav/, 'header'], [/hero|slider/, 'hero'], [/news/, 'news'], [/^ev$|event|calendar/, 'events'], [/^ql|quick|links/, 'links'], [/at a g/, 'stats'], [/about|^pm$|principal|mission|motto|vision/, 'about'], [/gallery|photos/, 'gallery'], [/video/, 'video'], [/cta/, 'cta'], [/partner|trusted/, 'partners'], [/map/, 'map']];
  const roleOf = s => known.find(([r]) => r.test(s))?.[1];
  const words = [[/latest news|recent news|news and ann/i, 'news'], [/upcoming events/i, 'events'], [/^lunch menu|^enrollment$|quick links/i, 'links'], [/teacher ratio|attendance rate/i, 'stats'], [/^about us|principal.s message|our mission|mission statement|who we are/i, 'about'], [/gallery/i, 'gallery'], [/we are here|find us/i, 'map']];
  function rolesOf(items, names) {
    const c = {}; for (const n of names) { const r = roleOf(n); if (r) c[r] = (c[r] || 0) + 8; }
    for (const { e, path } of items) { for (const p of new Set(path)) { const r = roleOf(p); if (r) c[r] = (c[r] || 0) + .2; } if (e.text && e.size > 21) { const w = words.find(([r]) => r.test(e.text.replace(/\n/g, ' ').trim())); if (w) c[w[1]] = (c[w[1]] || 0) + 4; } }
    return Object.entries(c).sort((a, b) => b[1] - a[1]).filter(q => q[1] >= 3).map(q => q[0]);
  }
  const extent = l => union(l.map(q => q.e));
  function cutDesk(D) {
    let G = D.names.map((n, i) => { const items = D.out.filter(q => q.top === i), b = extent(items); return b && { names: [n], tops: [i], items, y0: Math.max(0, b.y), y1: Math.min(D.H, b.y + b.h) }; }).filter(Boolean).sort((a, b) => a.y0 - b.y0 || b.y1 - a.y1);
    const join = (a, b) => { a.names.push(...b.names); a.tops.push(...b.tops); a.items.push(...b.items); a.y0 = Math.min(a.y0, b.y0); a.y1 = Math.max(a.y1, b.y1); };
    const over_ = (a, b) => Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
    for (const g of G.filter(g => DECOR.test(g.names[0]) || !g.items.some(q => q.e.text) && !roleOf(g.names[0]))) { const to = G.filter(q => q !== g && !q.gone && !DECOR.test(q.names[0])).sort((a, b) => (Math.min(over_(b, g), 0) - Math.min(over_(a, g), 0)) || (b.y0 <= g.y0) - (a.y0 <= g.y0) || over_(b, g) - over_(a, g))[0]; if (to && over_(to, g) > -130) { const y0 = to.y0, y1 = to.y1; join(to, g); if (g.y1 - g.y0 > (y1 - y0) * 1.6 && over_({ y0, y1 }, g) > 0) { to.y0 = y0; to.y1 = y1; } g.gone = true; } }
    G = G.filter(g => !g.gone).sort((a, b) => a.y0 - b.y0); const R = [];
    for (const g of G) { const p = R[R.length - 1]; if (p && over_(p, g) > .4 * Math.min(p.y1 - p.y0, g.y1 - g.y0)) join(p, g); else R.push(g); }
    // Заголовок, нарисованный отдельной группой, возвращаем к блоку под ним.
    for (let i = R.length - 2; i >= 0; i--) { const g = R[i], q = R[i + 1]; if (g.y1 - g.y0 < 150 && g.items.length < 5 && g.items.some(o => o.e.text) && g.items.every(o => ['text', 'box'].includes(o.e.type)) && !g.names.some(n => roleOf(n) === 'header') && !q.names.some(n => roleOf(n) === 'footer') && q.y0 - g.y1 < 120) { join(q, g); R.splice(i, 1); } }
    return R;
  }
  // Пункт меню: лежит в группе меню или называется как раздел сайта и стоит вверху страницы.
  const NAV = /^\s*(home|about( us)?|academics|athletics|students?|parents?|faculty.*|staff|resources|contact( us)?|enrollment|community|alumni|guidance|our school|calendar|programs)\s*$/i;
  const isNav = q => q.e.type === 'text' && q.e.size < 26 && (q.path.some(p => /nav/.test(p)) || NAV.test(q.e.text) && q.e.y < 260 && !q.path.some(p => /^ql|quick|links/.test(p)));
  const bounds = (G, H) => G.map((g, i) => i ? Math.round(clamp(G[i - 1].y1 > g.y0 ? g.y0 : (G[i - 1].y1 + g.y0) / 2, 0, H)) : 0);

  // ——— Сведение трёх экранов в один сайт ———
  const sig = q => { const e = q.e; if (e.type === 'text' || e.type === 'button') return 'T' + e.text.replace(/\s+/g, ' ').toLowerCase(); if (e.uid) return 'I' + e.uid; if (e.svg) return 'S' + (e.svg.match(/<(path|circle|rect)/g) || []).length + '|' + (e.name || '').toLowerCase().replace(/[\d\s]+$/, ''); return 'B' + (e.name || '').toLowerCase().replace(/\s*\d+$/, '') + '|' + (e.bg || e.bc) + '|' + (q.path[q.path.length - 1] || ''); };
  // Одинаковы ли рисунки на вид: цвета, повороты и команды контура, без учёта размера.
  const face = s => (s.match(/#[0-9a-f]{6}/gi) || []).join() + '|' + (s.match(/matrix\([^)]*\)/g) || []).map(m => m.slice(7).split(' ').slice(0, 4).map(v => Math.sign(Math.round(v * 20))).join('')).join() + '|' + (s.match(/ d="[^"]*"/g) || []).map(d => d.replace(/[^a-z]/gi, '')).join().slice(0, 400);
  const LOOK = ['nw', 'nb', 'bs', 'flt', 'bd', 'mix', 'fz', 'rt', 'color', 'bg', 'radius', 'rr', 'bw', 'bc', 'size', 'lh', 'ls', 'align', 'weight', 'op', 'shadow', 'text', 'rot', 'fx', 'fy', 'font', 'ul', 'it', 'up'];
  const slug = t => '/' + t.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9а-яё]+/gi, '-').replace(/^-|-$/g, '').slice(0, 40);

  // Рисунок из десятков тысяч точек браузеру тяжёл, поэтому сохраняем его картинкой с запасом по чёткости.
  async function flat(e) {
    const k = Math.min(2, 2400 / e.w, 3200 / e.h), i = new Image(), url = URL.createObjectURL(new Blob([e.svg], { type: 'image/svg+xml' }));
    try { i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(e.w * k)); c.height = Math.max(1, Math.round(e.h * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); const d = c.toDataURL('image/png').split(',')[1]; if (d && d.length < e.svg.length * .8) e.png = d; } catch { } finally { URL.revokeObjectURL(url); }
  }
  async function build(raw, name, style) {
    const K = { d: PAGE.d, t: PAGE.t, m: PAGE.m }, S = {}; for (const b of raw.boards) S[b.v] = board(b, K[b.v] / b.bounds.width);
    const p = newProject(), D = S.d, files = await fonts(Object.values(S).flatMap(q => q.out.map(o => o.e)), p); Object.assign(p, { name, style, assets: {}, theme: { ...p.theme, bg: D.bg } });
    for (const o of Object.values(S).flatMap(q => q.out)) if (o.e.svg?.length > 3e5) await flat(o.e);
    // Надпись нарисована слева направо, но стоит по центру страницы, подложки или соседнего текста. Короткий или длинный настоящий текст тоже должен встать по центру.
    for (const v in S) for (const q of S[v].out) { const e = q.e; if (e.type !== 'text' || e.align !== 'left' || e.rot || !e.fit_ || e.fit_.rows > 1 || e.fit_.auto && e.fit_.line < e.w * .9 || /\n/.test(e.text) || e.w > K[v] * .8 || e.x < K[v] * .06) continue; const c = e.x + e.w / 2; if (Math.abs(c - K[v] / 2) < 4 || S[v].out.some(o => o !== q && o.top === q.top && Math.abs(o.e.x + o.e.w / 2 - c) < 3 && (o.e.type === 'text' ? o.e.align === 'center' : ['box', 'button'].includes(o.e.type) && o.e.x < e.x - 6 && o.e.y <= e.y + 2 && o.e.y + o.e.h >= e.y + e.h - 2))) e.align = 'center'; }
    const ids = {}, asset = e => { if (e.uid) { const r = raw.res[e.uid]; if (!r) return null; if (!ids[e.uid]) { ids[e.uid] = uid(); p.assets[ids[e.uid]] = { name: 'photo-' + Object.keys(ids).length + (r.mime === 'image/png' ? '.png' : '.jpg'), kind: 'image', mime: r.mime, data: r.data, w: 1200, h: 800 }; } return ids[e.uid]; } if (e.png) { const id = uid(); p.assets[id] = { name: ((e.name || 'art').replace(/[^\w-]+/g, '-').slice(0, 40) || 'art') + '.png', kind: 'image', mime: 'image/png', data: e.png, w: Math.round(e.w), h: Math.round(e.h) }; return id; } const key = e.svg.replace(/viewBox="[^"]*"/, '').replace(/matrix\((\S+ \S+ \S+ \S+) [^)]*\)/g, '$1'); if (!ids[key]) { ids[key] = uid(); p.assets[ids[key]] = { name: ((e.name || 'icon').replace(/[^\w-]+/g, '-').slice(0, 40) || 'icon') + '.svg', kind: 'image', mime: 'image/svg+xml', data: btoa(unescape(encodeURIComponent(e.svg))), w: Math.round(e.w), h: Math.round(e.h) }; } return ids[key]; };
    const G = cutDesk(D), cuts = { d: bounds(G, D.H) }, secs = G.map((g, i) => ({ g, els: [], map: new Map() })); for (const q of secs) { q.sets = setsOf(q.g.items); q.sets.forEach(hovers); }
    // Элементы других экранов раскладываем по тем же блокам.
    for (const v of ['t', 'm']) if (S[v]) {
      const X = S[v], where = X.names.map((n, i) => { const items = X.out.filter(q => q.top === i); if (!items.length || DECOR.test(n)) return null; const nth = X.names.slice(0, i).filter(q => q === n).length, same = D.names.map((q, j) => q === n ? j : -1).filter(j => j >= 0); let s = same.length === X.names.filter(q => q === n).length ? secs.findIndex(q => q.g.tops.includes(same[nth])) : -1; if (s < 0 || same.length > 1) { const sg = new Set(items.map(sig)), score = secs.map(q => q.g.items.filter(o => sg.has(sig(o))).length); const best = Math.max(...score); if (best > 0) s = score.indexOf(best); } return s; });
      for (const q of X.out) q.s = where[q.top];
      // Подложки без своего имени уходят в блок, с которым они больше всего совпадают по высоте.
      const span = secs.map((_, i) => extent(X.out.filter(q => q.s === i)));
      X.names.forEach((n, i) => { if (!DECOR.test(n)) return; const items = X.out.filter(q => q.top === i), b = extent(items); if (!b) return; let best = -1, top = 0; span.forEach((c, j) => { const h = c && Math.min(b.y + b.h, c.y + c.h) - Math.max(b.y, c.y); if (h > top + 1) { top = h; best = j; } }); if (best >= 0) for (const q of items) q.s = best; });
      let last = 0; for (const q of [...X.out].sort((a, b) => a.e.y - b.e.y)) if (q.s == null || q.s < 0) q.s = last; else last = q.s;
      const ext = secs.map((_, i) => { const b = extent(X.out.filter(q => q.s === i)); return b && { y0: Math.max(0, b.y), y1: b.y + b.h }; }); let e0 = 0; ext.forEach((b, i) => { if (!b) ext[i] = { y0: e0, y1: e0 }; else { b.y0 = Math.max(b.y0, i ? ext[i - 1].y0 : 0); e0 = b.y1; } });
      cuts[v] = bounds(ext, X.H);
      const nav = secs.slice(0, 3).map(q => q.g.items.filter(o => isNav(o)).length), first = Math.max(0, nav.indexOf(Math.max(...nav)));
      // Группа, которая на этом экране целиком стоит внутри другого блока, переходит в него: иначе её закроет его фон.
      X.names.forEach((n, i) => { const items = X.out.filter(q => q.top === i), b = extent(items); if (!b || !items.length) return; const y0 = Math.max(0, b.y), y1 = Math.min(X.H, b.y + b.h), at = secs.findIndex((_, j) => y0 >= cuts[v][j] - 2 && y1 <= (cuts[v][j + 1] ?? X.H) + 2); if (at >= 0) for (const q of items) q.s = at; });
      // Кнопка меню живёт в том блоке, где сами ссылки.
      const bar = X.out.filter(q => q.e.ham && q.e.y < 340).sort((a, b) => a.e.y - b.e.y)[0]; if (bar && nav[first]) { bar.s = first; bar.menu = true; }
    }
    secs.forEach((sec, i) => {
      const roles = rolesOf(sec.g.items, sec.g.names); sec.roles = roles; const s = { id: uid(), name: roles.slice(0, 2).map(r => ROLES[r]).join(' и ').replace(/ и (.)/, (_, c) => ' и ' + c.toLowerCase()) || ROLES.block, h: 0, bg: '@bg', anchor: roles[0] && roles[0] !== 'block' ? roles[0] : '', els: [], roles, o: {} };
      const H = v => (cuts[v][i + 1] ?? S[v].H) - cuts[v][i]; s.h = Math.max(1, H('d'));
      const key = q => sig(q), used = new Set(), mk = (q, v) => { const { fit_, fam, svg, ham, png, uid: u, ...e } = q.e; for (const f in e) if (e[f] === undefined) delete e[f]; const el = { id: uid(), ...e, y: r1(e.y - cuts[v][i]) }; if (svg || u) { el.asset = asset(q.e); if (!el.asset) return null; } const part = [...q.path].reverse().map(roleOf).find(Boolean); const cd = q.cd && (sec.sets.find(c => c.key === q.cd[0]) || (l => l.length === 1 && l[0])(sec.sets.filter(c => c.name === q.cd[0].split('|')[0]))); if (cd) el.cd = [slug(cd.name).slice(1) || 'card', q.cd[1], q.cd[2]]; const ctl = ctlOf(q); if (ctl) { el.ctl = [ctl]; delete el.cd; } if (q.hv) el.hv = q.hv; if (part) el.part = part === 'header' && roles.includes('footer') && !roles.includes('header') ? 'footer' : part; if (e.type === 'text' || e.type === 'button') { const quick = e.type === 'text' && el.part === 'links' && e.text.length < 32 && !/quick links|^\d|useful/i.test(e.text) && !q.path.some(p => /news|event|about/.test(p)); if (e.type === 'button' || quick || isNav(q) || q.path.some(p => /nav|buton|button|btn/.test(p)) && !/^\d/.test(e.text) && (quick || e.size < 26)) el.link = slug(e.text); } return el; };
      const L = sec.g.items.sort((a, b) => a.top - b.top || D.out.indexOf(a) - D.out.indexOf(b)), pool = {}; for (const q of L) { const el = mk(q, 'd'); if (!el) continue; s.els.push(el); (pool[key(q)] ||= []).push({ el, q }); }
      for (const v of ['t', 'm']) if (S[v]) {
        setsOf(S[v].out.filter(q => q.s === i)); const o = own(s, v); o.h = Math.max(1, H(v)); o.baked = true; if (S[v].bg !== D.bg) o.bg = S[v].bg; const ham = S[v].out.find(q => q.menu && q.s === i), seen = new Set(), placed = [], hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
        for (const q of S[v].out.filter(q => q.s === i)) {
          if (q === ham && s.els.some(e => e.link && e.type === 'text')) { const z = Math.max(40, q.e.w, q.e.h); o.menu = { x: r1(q.e.x + q.e.w / 2 - z / 2), y: r1(q.e.y + q.e.h / 2 - z / 2 - cuts[v][i]), w: r1(z), h: r1(z), bg: S[v].bg, ink: q.e.ham, k: r2(clamp(q.e.w / z * 1.36, .5, 1.25)) }; continue; }
          const n = mk(q, v); if (!n) continue;
          // Порядок слоёв общий для всех устройств, поэтому слой должен лежать выше всех, кого он здесь перекрывает.
          let low = -1; for (const c of placed) if (hit(c.g, n)) low = Math.max(low, s.els.indexOf(c.el));
          const m = (pool[key(q)] || []).find(c => !seen.has(c.el.id) && c.el.type === q.e.type && over(c.el, v).x == null && (!n.size || n.size < c.el.size * 1.9 && n.size > c.el.size / 2.4) && s.els.indexOf(c.el) > low);
          if (m) { seen.add(m.el.id); const w = own(m.el, v); for (const f of GEO) w[f] = n[f]; if (n.size) w.size = n.size; for (const f of LOOK) if (JSON.stringify(n[f]) !== JSON.stringify(m.el[f])) w[f] = n[f] ?? (f === 'op' ? 100 : f === 'fx' || f === 'fy' ? 50 : f === 'rr' ? null : f === 'text' ? '' : 0); if (n.mask) w.mask = n.mask; if (n.asset && n.asset !== m.el.asset && (q.e.uid || Math.abs(n.w / n.h / (m.el.w / m.el.h) - 1) > .04 || face(q.e.svg) !== face(m.q.e.svg))) w.asset = n.asset; placed.push({ el: m.el, g: n }); }
          else { for (const u of ['d', 't', 'm']) if (u !== v) own(n, u).hide = true; const w = own(n, v); for (const f of GEO) w[f] = n[f]; if (n.size) w.size = n.size; s.els.splice(low + 1, 0, n); seen.add(n.id); placed.push({ el: n, g: n }); if (v === 't') (pool[key(q)] ||= []).push({ el: n, q }); }
        }
        for (const e of s.els) if (!seen.has(e.id)) { const w = own(e, v); if (w.x == null) Object.assign(w, { x: 0, y: 0, w: Math.min(e.w, PAGE[v]), h: e.h }, e.size ? { size: e.size } : {}); w.hide = true; } else if (v === 'm' && over(e, 'm').hide && over(e, 'm').x != null && seen.has(e.id)) delete e.o.m.hide;
      }
      behave(s, S, raw, asset); heads(s, i); p.sections.push(s);
    });
    for (const v of ['d', 't', 'm']) if (S[v]) p.sections.forEach((s, i) => {
      if (!i || (v === 'd' ? s.bg : over(s, v).bg ?? s.bg) === 'transparent') return; let top = 0; const y0 = cuts[v][i];
      const cover = p.sections.slice(0, i).some((q, j) => q.els.some(e => { const g = v === 'd' ? e : { ...e, ...over(e, v) }; return shown(e, v) && cuts[v][j] + g.y + g.h > y0 + 2; }));
      if (cover) v === 'd' ? s.bg = 'transparent' : own(s, v).bg = 'transparent'; else if (v !== 'd' && s.bg === 'transparent') own(s, v).bg = S[v].bg === D.bg ? '@bg' : S[v].bg;
    });
    for (const f of files) p.assets[uid()] = f; const count = {}; for (const e of p.sections.flatMap(s => s.els)) if (e.type === 'text') count[e.font] = (count[e.font] || 0) + e.text.length;
    p.font = Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Open Sans';
    const big = {}; for (const e of p.sections.flatMap(s => s.els)) if (e.type === 'text' && e.size > 26) { const k = JSON.stringify([e.font, e.weight, e.it || 0, e.up || 0]); big[k] = (big[k] || 0) + e.text.length; }
    const [hf, hw, hi, hu] = JSON.parse(Object.entries(big).sort((a, b) => b[1] - a[1])[0]?.[0] || '["Open Sans",700,0,0]'); p.head = { font: hf, weight: hw, it: hi, up: hu };
    Object.assign(p.theme, palette(D)); tokens(p); p.admin = { ...p.admin, kind: 'admin', fill: 1 }; title(p); tie(p);
    return p;
  }
  // Стрелки получают свой ряд карточек, крупное фото с паузой или стрелками становится слайдером, ссылка работает на всей карточке.
  function behave(s, S, raw, asset) {
    const mid = (e, v) => { const g = eff(e, v); return g.y + g.h / 2; }, L = s.els, keys = [...new Set(L.filter(e => e.cd).map(e => e.cd[0]))].filter(k => !/^(navigation-item|nav.*|links)$/.test(k) && new Set(L.filter(e => e.cd?.[0] === k).map(e => e.cd[1])).size > 1);
    const see = e => ['d', 't', 'm'].find(v => shown(e, v)), band = (k, v) => extent(L.filter(e => (e.cd?.[0] === k) && shown(e, v)).map(e => ({ e: eff(e, v) })));
    const hero = L.filter(e => e.type === 'image' && !e.cd && e.w > 560 && e.h > 240 && shown(e, 'd') && P_photo(raw, e)).sort((a, b) => b.w * b.h - a.w * a.h)[0];
    for (const e of L) if (e.ctl) { const v = see(e); if (!v) { delete e.ctl; continue; } const y = mid(e, v), g = eff(e, v), far = b => !b ? 1e9 : Math.max(0, b.y - g.y - g.h, g.y - b.y - b.h) , best = keys.map(k => [k, far(band(k, v))]).sort((a, b) => a[1] - b[1])[0], inHero = hero && shown(hero, v) && (q => y > q.y && y < q.y + q.h + 80)(eff(hero, v)); if (best && best[1] < 130 && !(e.ctl[0] === 'pause' && inHero)) e.ctl[1] = best[0]; else if (inHero) e.ctl[1] = 'hero'; else if (e.ctl[0] !== 'pause' && best && best[1] < 260) e.ctl[1] = best[0]; else delete e.ctl; }
    if (hero && L.some(e => e.ctl?.[1] === 'hero')) { hero.slider = 1; const used = new Set(L.map(e => e.asset)), D = S.d.out.filter(q => q.e.uid && q.e.w > 330 && q.e.h > 200 && q.e.w > q.e.h && !q.e.mask).map(q => asset(q.e)).filter((a, i, l) => a && !used.has(a) && l.indexOf(a) === i).slice(0, 2); if (D.length) hero.slides = D; }
    for (const e of L) if (e.cd) { const c = L.filter(q => q.cd?.[0] === e.cd[0] && q.cd[1] === e.cd[1]), t = c.filter(q => q.link && q.type === 'text'); if (e.type !== 'text' && e.type !== 'button' && t.length === 1 && /^\/?(ql|but|button|bt|links|block|card)/.test(e.cd[0])) e.link = t[0].link; if (e.hv || c.some(q => q.hv) || e.link) e.hg = e.cd[0] + ':' + e.cd[1]; }
    for (const e of L) if (/^tabs?$/.test(e.cd?.[0])) { const T = L.filter(q => q.cd?.[0] === e.cd[0]), odd = T.find(q => T.some(z => z.hv && z.cd[2] === q.cd[2]) && !q.hv), y = Math.max(...T.filter(q => shown(q, 'd')).map(q => q.y)), to = keys.filter(k => !/^tabs?$/.test(k)).map(k => [k, Math.abs((band(k, 'd')?.y ?? 1e6) - y)]).sort((a, b) => a[1] - b[1])[0]; if (to) e.tabTo = to[0]; e.tabOn = odd ? odd.cd[1] : 0; }
    // Наведение у пунктов меню: подчёркивание, как нарисовано у одного из них.
    for (const e of L) if (e.type === 'text' && e.link && !e.hv && !e.ul && (e.part === 'header' || e.part === 'footer')) e.hv = { ul: 1 };
  }
  // Подложки SVG тянутся вместе с блоком, когда настоящий текст длиннее.
  function tie(p) {
    p.sections.forEach(wire); for (const e of p.sections.flatMap(s => s.els)) { const a = p.assets[e.asset]; if (e.type !== 'image' || e.w < 160 || a?.mime !== 'image/svg+xml' || !a.data || !/bg|back|pattern|card|shape|rect|wave|footer|header/i.test(e.name + a.name) || /logo|icon|arrow/i.test(e.name + a.name)) continue; const t = decodeURIComponent(escape(atob(a.data))); if (/<svg[^>]*viewBox/.test(t) && !/<svg[^>]*preserveAspectRatio/.test(t)) a.data = btoa(unescape(encodeURIComponent(t.replace('<svg', '<svg preserveAspectRatio="none"')))); }
    return p;
  }
  // Карточку или вкладку, нарисованную в другом состоянии, дизайнер называет иначе. Узнаём её по месту и размеру.
  // Стрелки, нарисованные одной картинкой, листают в обе стороны.
  function wire(s) {
    const L = s.els, G = new Map(); for (const e of L) if (e.cd) { const m = G.get(e.cd[0]) || new Map(); G.set(e.cd[0], m); m.set(e.cd[1], [...(m.get(e.cd[1]) || []), e]); }
    const near = (a, b, k = 3) => Math.abs(a - b) <= k, inside = (a, b) => { const x = a.x + a.w / 2, y = a.y + a.h / 2; return x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h; };
    for (const [key, items] of G) {
      if (/^nav|^links$/.test(key) || items.size < 2 || s.wired) continue; const vis = [...items.values()].map(l => l.filter(e => shown(e, 'd'))).filter(l => l.length > 1), first = vis[0]; if (!first) continue;
      const base = first.filter(e => e.type !== 'text' && e.type !== 'button').sort((a, b) => b.w * b.h - a.w * a.h)[0]; if (!base) continue; const tab = /^tabs?$/.test(key);
      const lone = L.filter(e => !e.cd && !e.ctl && shown(e, 'd') && e.type !== 'text' && near(e.w, base.w, base.w * (tab ? .3 : .02) + 2) && near(e.h, base.h, base.h * .03 + 2) && vis.some(l => { const b = l.find(q => q.cd[2] === base.cd[2]); return b && (near(b.y, e.y) || near(b.x, e.x)); }) && !vis.some(l => l.some(q => inside(e, q) && q.cd[2] === base.cd[2])));
      if (lone.length !== 1) continue; const box = lone[0], mem = L.filter(e => !e.cd && !e.ctl && shown(e, 'd') && (e === box || inside(e, box) && e.w <= box.w + 4 && e.h <= box.h + 4)), left = first.slice(), put = [];
      for (const e of mem) { const q = e === box ? base : left.filter(z => z !== base && z.type === e.type).sort((a, b) => Math.abs(a.y - base.y - e.y + box.y) - Math.abs(b.y - base.y - e.y + box.y))[0]; if (q) { left.splice(left.indexOf(q), 1); put.push([e, q]); } }
      if (put.length < 2 || !/^(ql|tabs?|button|bt|but)/.test(key) && left.length) continue;
      const n = Math.max(...items.keys()) + 1; for (const [e, q] of put) { e.cd = [key, n, q.cd[2]]; if (q.hv && !e.hv && !tab) e.hv = { ...q.hv }; } items.set(n, put.map(q => q[0]));
      const spot = i => items.get(i).filter(e => shown(e, 'd')).find(e => e.cd[2] === base.cd[2]) || items.get(i)[0], order = [...items.keys()].sort((a, b) => { const p = spot(a), q = spot(b); return Math.abs(p.y - q.y) > Math.min(p.h, q.h) / 2 ? p.y - q.y : p.x - q.x; }), all_ = order.map(i => items.get(i));
      all_.forEach((l, i) => l.forEach(e => { e.cd = [key, i, e.cd[2]]; })); if (tab) { const to = first.find(e => e.tabTo)?.tabTo, on = all_.findIndex(l => l.includes(box)); all_.flat().forEach(e => { if (to) e.tabTo = to; e.tabOn = on; }); }
      else all_.forEach((l, i) => { const t = l.filter(q => q.link && q.type === 'text'); l.forEach(e => { if (t.length === 1 && e.type !== 'text' && e.type !== 'button' && /^(ql|but|button|bt|card)/.test(key)) e.link = t[0].link; if (l.some(q => q.hv) || e.link) e.hg = key + ':' + i; }); });
    }
    const keys = [...G.keys()].filter(k => !/^(nav|links$|tabs?$|bt|but)/.test(k) && G.get(k).size > 1);
    for (const e of L) if (!e.ctl && !e.cd && e.type === 'image' && /arrows/i.test(e.name || '') && e.w > e.h * 1.7) { const v = ['d', 't', 'm'].find(v => shown(e, v)); if (!v) continue; const g = eff(e, v), b = keys.map(k => { const R = L.filter(z => z.cd?.[0] === k && shown(z, v)).map(z => eff(z, v)); return [k, R.length ? Math.max(0, Math.min(...R.map(r => r.y)) - g.y - g.h, g.y - Math.max(...R.map(r => r.y + r.h))) : 1e9]; }).sort((a, b) => a[1] - b[1])[0]; if (b && b[1] < 260) e.ctl = ['pair', b[0]]; }
    s.wired = 1;
  }
  const P_photo = (raw, e) => e.fit && !/^S/.test(e.name || '') && e.type === 'image';
  // Главный заголовок на странице один: самая крупная надпись первых двух блоков.
  function title(p) { const L = p.sections.flatMap(s => s.els), one = L.filter(e => e.tag === 'h1'); one.slice(1).forEach(e => { e.tag = 'h2'; }); if (!one.length) { const e = p.sections.slice(0, 2).flatMap(s => s.els).filter(q => q.type === 'text' && !q.link && shown(q, 'd')).sort((a, b) => b.size - a.size)[0]; if (e) e.tag = 'h1'; } return p; }
  // Крупные надписи размечаем как заголовки, картинкам даём подпись соседнего текста.
  function heads(s, i) { const T = s.els.filter(e => e.type === 'text' && shown(e, 'd')).sort((a, b) => b.size - a.size), top = T[0]?.size || 0; for (const e of T) if (!e.link && e.size >= 26 && e.text.length < 90 && e.size > top * .82) e.tag = i ? 'h2' : 'h1'; const one = s.els.filter(e => e.tag === 'h1'); one.slice(1).forEach(e => { e.tag = 'h2'; }); for (const e of s.els) if (e.type === 'image' && !e.alt && P.assets) { const c = T.filter(t => Math.abs(t.x + t.w / 2 - e.x - e.w / 2) < e.w * .7 && t.y > e.y - 40 && t.y < e.y + e.h + 90).sort((a, b) => a.y - b.y)[0]; e.alt = c ? c.text.replace(/\s+/g, ' ').slice(0, 60) : s.roles?.[0] && s.roles[0] !== 'block' ? s.roles[0] : 'photo'; } }

  // ——— Палитра и набор стиля ———
  const HEX = /^#[0-9a-f]{6}$/i, rgbOf = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = h => { const [r, g, b] = rgbOf(h).map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const sat = h => { const c = rgbOf(h), a = Math.max(...c), b = Math.min(...c); return a ? (a - b) / a : 0; }, dist = (a, b) => { const x = rgbOf(a), y = rgbOf(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
  const BRANDS = ['#1877f2', '#297bee', '#db2828', '#d73576', '#ef533a', '#0a66c2', '#2867b2', '#ff0000', '#1da1f2']; // цвета соцсетей
  const SOCIAL = /facebook|youtube|instagram|linkedin|twitter|flickr|tiktok|vimeo|pinterest|social|map/i;
  function palette(D) {
    const W = {}, T = {}, put = (o, c, n) => { if (HEX.test(c || '') && !BRANDS.includes(c.toLowerCase())) o[c] = (o[c] || 0) + n; };
    for (const { e, path } of D.out) { if (SOCIAL.test(e.name + ' ' + path.join(' '))) continue; const a = e.w * e.h * (e.op ?? 100) / 100; if (e.type === 'box' || e.type === 'button') put(W, e.bg, a); if (e.svg) { const c = [...new Set(e.svg.match(/#[0-9a-f]{6}/gi) || [])]; if (c.length < 5) c.forEach(q => put(W, q, a / c.length / 2)); } if (e.text) { put(T, e.color, e.text.length); put(W, e.color, e.size * e.size * e.text.length / 8); } }
    const L = Object.entries(W).sort((a, b) => b[1] - a[1]).map(q => q[0]), vivid = L.filter(c => sat(c) > .28 && lum(c) > .03 && lum(c) < .85);
    let dark = L.find(c => lum(c) < .16 && lum(c) > .004 && c !== '#000000') || '#1f2430', tint = (c, k) => '#' + rgbOf(c).map(v => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join(''), accent = vivid.find(c => dist(c, dark) > 50) || tint(dark, .5), second = vivid.find(c => dist(c, dark) > 50 && dist(c, accent) > 60) || tint(accent, lum(accent) > .5 ? .5 : .35);
    const soft = L.find(c => lum(c) > .6 && dist(c, D.bg) > 9 && c !== '#ffffff' && dist(c, accent) > 30) || '#f3f3f1', ink = Object.entries(T).sort((a, b) => b[1] - a[1]).map(q => q[0]).find(c => lum(c) < .2) || '#1a1a1a';
    return { bg: D.bg, soft, ink, accent, dark, second };
  }
  const TOK = ['accent', 'dark', 'second', 'soft', 'ink', 'bg'];
  // Точные совпадения с палитрой становятся ссылками на цвета сайта: меняешь цвет один раз, меняется везде.
  function tokens(p) {
    const map = {}; for (const k of [...TOK].reverse()) if (p.theme[k] !== '#ffffff' && p.theme[k] !== '#000000') map[p.theme[k].toLowerCase()] = '@' + k;
    const fix = o => { for (const k of ['color', 'bg', 'bc']) if (typeof o[k] === 'string' && map[o[k].toLowerCase()]) o[k] = map[o[k].toLowerCase()]; if (o.hv) fix(o.hv); for (const q of Array.isArray(o.rt) ? o.rt : []) fix(q); };
    for (const s of p.sections) { fix(s); for (const v of ['t', 'm']) if (s.o?.[v]) fix(s.o[v]); for (const e of s.els) { fix(e); for (const v of ['d', 't', 'm']) if (e.o?.[v]) fix(e.o[v]); } }
  }
  function links(text) {
    const out = [], seen = new Set(), re = /(?:(simple|playful|traditional|contemporary|spirited)\s*[-–—:]\s*([^()\n;]*?)\s*\(?\s*)?(https:\/\/xd\.adobe\.com\/view\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}-[0-9a-f]{4}))/gi; let m;
    while ((m = re.exec(text))) if (!seen.has(m[4])) { seen.add(m[4]); out.push({ id: m[4].toLowerCase(), url: m[3], style: STYLES.find(s => s.toLowerCase() === m[1]?.toLowerCase()) || '', name: (m[2] || '').trim() }); }
    return out;
  }
  async function small(b64, w = 460) { if (!b64) return ''; const i = new Image(); i.src = 'data:image/jpeg;base64,' + b64; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = Math.round(i.naturalHeight * w / i.naturalWidth); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', .72).split(',')[1]; }
  async function load(l) { const raw = await call('xd', { url: l.url }); return { p: await build(raw, l.name || raw.name.replace(/_/g, ' '), l.style), thumb: await small(raw.thumb) }; }
  return { tie, title, links, load, small, build, font, lum, sat, dist, rgbOf, HEX };
})();
