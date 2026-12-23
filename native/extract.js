// Выполняется внутри страницы-примера: превращает её в плоский список слоёв.
// Одну страницу разбираем на трёх ширинах. Номер узла помогает узнать тот же элемент на другой ширине.
const KEY = window.__sb ||= { n: 0, m: new WeakMap(), parts: null }, idOf = n => { if (!KEY.m.has(n)) KEY.m.set(n, ++KEY.n); return KEY.m.get(n); };
let MENU = null;
const bgOf = n => { for (let q = n; q; q = q.parentElement) { const c = hex(getComputedStyle(q).backgroundColor); if (c && c[0] === '#') return c; } return '#ffffff'; };
const BURGER = /(^|[\s_-])(navbar-toggler|hamburger|burger|menu-(toggle|toggler|button|btn|icon|trigger)|(nav|mobile)-(toggle|toggler|trigger|button|btn))/i;
// Две-три короткие полоски друг под другом: так рисуют кнопку меню, как бы она ни называлась.
function bars(n) {
  if (!/^(A|BUTTON|DIV|LABEL|SPAN|SVG)$/i.test(n.tagName)) return false; const g = n.getBoundingClientRect(); if (g.width < 18 || g.height < 12 || g.width > 90 || g.height > 80 || g.top > 160 || g.top < -5 || n.innerText?.trim()) return false; if (!n.closest('a,button,label,[role=button],[tabindex],[aria-expanded]') && getComputedStyle(n).cursor !== 'pointer') return false;
  const R = [...n.querySelectorAll('*')].filter(q => !q.childElementCount).map(q => q.getBoundingClientRect()).filter(r => r.width >= 9 && r.width <= 46 && r.height <= 4.5), y = new Set(R.map(r => Math.round(r.top))); if (y.size > 1 && y.size < 5 && Math.max(...R.map(r => r.left)) - Math.min(...R.map(r => r.left)) < 14) return true;
  const d = [...n.querySelectorAll('path')].map(q => q.getAttribute('d') || '').join(' '); return !!d && d.length < 420 && n.querySelectorAll('path').length < 4 && (d.match(/M/gi) || []).length > 1 && (d.match(/M/gi) || []).length < 5 && (d.match(/h-?[\d.]+/gi) || []).length >= 2 && !/[csqa]/i.test(d.replace(/[\d.,\s-]/g, '').slice(0, 60)) || false;
}
// Несколько фонов через запятую: запятые внутри скобок не считаем.
const layered = v => { const L = ['']; let d = 0; for (const c of v) { if (c === '(') d++; if (c === ')') d--; if (c === ',' && !d) L.push(''); else L[L.length - 1] += c; } return L.map(q => q.trim()); };
// «Открыть меню» это кнопка меню, а «Меню магазина» это стрелка у пункта.
const only = v => /menu|меню|navigation|навигац/i.test(v || '') && !(v || '').replace(/[^\p{L}\s]/gu, ' ').replace(/(^|\s)(open|close|toggle|show|hide|expand|main|site|mobile|primary|global|header|the|button|menu|nav|navigation|icon|открыть|закрыть|показать|главное|главная|основное|мобильное|кнопка|меню|навигаци[яию])(?=\s|$)/giu, ' ').replace(/(^|\s)(open|close|toggle|show|main|mobile|menu|nav|navigation|открыть|меню|навигаци[яию])(?=\s|$)/giu, ' ').trim();
function burger(n, cs) {
  if (innerWidth > 1100 || MENU || !(bars(n) || BURGER.test((n.getAttribute('class') || '') + ' ' + n.id) || /^(A|BUTTON)$/.test(n.tagName) && only(n.getAttribute('aria-label')))) return false;
  const g = box(n.getBoundingClientRect()); if (cs.display === 'none' || cs.visibility === 'hidden' || g.w < 16 || g.h < 12 || g.w > 180 || g.h > 90 || g.y > 240) return false;
  const z = Math.max(36, Math.min(56, g.w, g.h)); MENU = { x: Math.round(g.w > z * 1.5 ? g.x + g.w - z : g.x + g.w / 2 - z / 2), y: Math.round(g.y + g.h / 2 - z / 2), w: z, h: z, bg: bgOf(n), ink: hex(cs.color) }; document.querySelector('[data-sb-burger]')?.removeAttribute('data-sb-burger'); n.setAttribute('data-sb-burger', 1); (window.sbBurger ||= {})[innerWidth] = [g.x + g.w / 2, g.y + g.h / 2]; return true;
}
let CLIPS = [], CTX = [], LAY = [], NO = 0, OP = 1, ROT = 0, FIX = 0, MIR = [0, 0]; // порядок слоёв, прозрачность, поворот и закрепление родителей
const NODE = new Map(), CROPS = KEY.crops ||= new WeakMap(); // какому узлу принадлежит слой
const r2 = v => Math.round(v * 100) / 100, urlOf = v => { const m = /url\((?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)]*))\)/.exec(v || ''); return m ? (m[1] ?? m[2] ?? m[3]).replace(/\\(.)/g, '$1') : ''; };
const svgData = u => { const m = /^data:image\/svg\+xml(;charset=[\w-]+)?(;base64)?,([\s\S]*)$/i.exec(u); if (!m) return ''; try { return m[2] ? decodeURIComponent(escape(atob(m[3]))) : decodeURIComponent(m[3].replace(/%(?![0-9a-f]{2})/gi, '%25')); } catch { return ''; } };
const pic = u => { const s = svgData(u); return s ? { svg: s } : { src: /^data:/.test(u) ? u : new URL(u, location.href).href }; };
// Фон без повтора и меньше блока: считаем, где и какого размера он виден на самом деле.
const NAT = KEY.nat ||= {};
// Мелкий фон повторяется плиткой: размер плитки, её место и направления повтора.
function tileOf(cs, g, u) {
  const z = cs.backgroundSize.split(',').at(-1).trim(), rp = cs.backgroundRepeat.split(',').at(-1).trim(), ps = cs.backgroundPosition.split(/,(?![^(]*\))/).at(-1).trim().split(/\s+/), n = NAT[u]; if (/cover|contain|calc/.test(z + ps) || rp === 'no-repeat' || ps.length !== 2) return null;
  const q = z.split(/\s+/), v = (t, full) => /%$/.test(t || '') ? parseFloat(t) * full / 100 : /px$/.test(t || '') ? parseFloat(t) : 0; let w = v(q[0], g.w), h = v(q[1], g.h); if (!w || !h) { if (!n) return null; if (w) h = w * n[1] / n[0]; else if (h) w = h * n[0] / n[1]; else [w, h] = n; }
  if (w < 1 || h < 1 || w >= g.w * .9 && h >= g.h * .9) return null; const r = rp.split(/\s+/), pos = t => /%$/.test(t) ? [parseFloat(t), 0] : [0, parseFloat(t) || 0];
  return { w: r2(w), h: r2(h), x: pos(ps[0]), y: pos(ps[1]), rx: rp === 'repeat-x' || !/^(repeat-y|no-repeat)$/.test(r[0]) ? 1 : 0, ry: rp === 'repeat-y' || rp !== 'repeat-x' && (r[1] ?? r[0]) !== 'no-repeat' ? 1 : 0 };
}
function bgBox(cs, g, u) {
  const z = cs.backgroundSize.split(',').at(-1).trim(), rp = cs.backgroundRepeat.split(',').at(-1), ps = cs.backgroundPosition.split(/,(?![^(]*\))/).at(-1).trim().match(/calc\([^)]*\)|\S+/g) || []; if (/cover|contain/.test(z) || !/no-repeat/.test(rp) || ps.length !== 2) return null;
  const q = z.split(/\s+/), n = NAT[u], v = (t, full) => /%$/.test(t || '') ? parseFloat(t) * full / 100 : /px$/.test(t || '') ? parseFloat(t) : 0; let w = v(q[0], g.w), h = v(q[1], g.h); if (!w && !h) { if (!n) return null; [w, h] = n; } else if (!h) { if (!n) return null; h = w * n[1] / n[0]; } else if (!w) { if (!n) return null; w = h * n[0] / n[1]; }
  if (w < 3 || h < 3 || w > g.w + 2 || h > g.h + 2) return null; const at = (t, free) => { let m = 0; for (const k of t.match(/[+-]?\s*[\d.]+(%|px)/g) || []) { const d = parseFloat(k.replace(/\s+/g, '')); m += /%/.test(k) ? d * free / 100 : d; } return m; };
  return { x: Math.round(g.x + at(ps[0], g.w - w)), y: Math.round(g.y + at(ps[1], g.h - h)), w: Math.round(w), h: Math.round(h) };
}
// Какая часть картинки прижата к краю рамки: в процентах.
const posOf = (v, g) => { const q = String(v || '').split(/,(?![^(]*\))/).at(-1).trim().match(/calc\([^)]*\)|\S+/g) || []; if (q.length !== 2) return {}; const [x, y] = q.map((t, i) => /^-?[\d.]+%$/.test(t) ? parseFloat(t) : /^-?[\d.]+px$/.test(t) ? Math.min(100, Math.max(0, parseFloat(t) / (i ? g.h : g.w) * 100)) : 50); return Math.abs(x - 50) > 1 || Math.abs(y - 50) > 1 ? { pos: [Math.round(x), Math.round(y)] } : {}; };
// Надпись спрятана (отступ за экран, нулевой размер): на странице виден только значок.
const mute = cs => parseFloat(cs.textIndent) < -50 || parseFloat(cs.fontSize) < 2;
// Где на самом деле стоят буквы: пустые строки до и после текста не в счёт.
function inkBox(n) {
  const w = document.createTreeWalker(n, 4); let q, a = null, ch = 0, own = 0; const tops = []; while ((q = w.nextNode())) { const m = /\S[\s\S]*\S|\S/.exec(q.data); if (!m) continue; const r = document.createRange(); r.setStart(q, m.index); r.setEnd(q, m.index + m[0].length); for (const b of r.getClientRects()) if (b.width > .5) { if (!ch || !own && q.parentNode === n) { ch = b.height; own = q.parentNode === n; } const mid = (b.top + b.bottom) / 2; if (!tops.some(t => Math.abs(t - mid) < b.height * .4)) tops.push(mid); } for (const b of r.getClientRects()) if (b.width > .5) a = a ? { left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) } : { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; }
  return a && { ...box({ ...a, width: a.right - a.left, height: a.bottom - a.top }), ch, n: tops.length, top: a.top + scrollY };
}
// Текст, который сайт обрезал по высоте, берём до последней видимой строки.
function visibleText(n, bottom) {
  const w = document.createTreeWalker(n, 4); let q, out = '', y = null, last = 0, cutAt = false; while ((q = w.nextNode()) && !cutAt) for (const m of q.data.matchAll(/\S+/g)) { const r = document.createRange(); r.setStart(q, m.index); r.setEnd(q, m.index + m[0].length); const b = r.getBoundingClientRect(); if (!b.width) continue; if (b.bottom + scrollY > bottom + b.height * .35) { cutAt = true; break; } out += (y == null ? '' : b.top - y > b.height * 1.9 ? '\n\n' : ' ') + m[0]; y = b.top; last = b.bottom + scrollY; }
  return cutAt && out ? { text: out.replace(/[.,;:…]+$/, '') + '…', bottom: Math.round(last) } : null;
}
const crop = n => { let id = CROPS.get(n); if (!id) { id = 'c' + idOf(n); CROPS.set(n, id); n.setAttribute('data-sb-crop', id); } return id; };
// Эффекты слоя: тени, размытия, наложение, вырезка, градиент в буквах.
function fx(cs) {
  const o = {}, bd = cs.backdropFilter || cs.webkitBackdropFilter; if (cs.filter && cs.filter !== 'none' && !/url/.test(cs.filter)) o.flt = cs.filter; if (bd && bd !== 'none') o.bd = bd; if (cs.mixBlendMode && cs.mixBlendMode !== 'normal') o.mix = cs.mixBlendMode;
  if (cs.clipPath && cs.clipPath !== 'none' && !/url/.test(cs.clipPath)) o.clip = cs.clipPath; if (/^(dashed|dotted|double)$/.test(cs.borderTopStyle)) o.bs = cs.borderTopStyle; return o;
}
const ink = cs => ({ ...(cs.textShadow && cs.textShadow !== 'none' ? { ts: cs.textShadow } : {}), ...(/text/.test(cs.webkitBackgroundClip || cs.backgroundClip || '') && /gradient/.test(cs.backgroundImage) ? { gt: cs.backgroundImage } : {}), ...(/underline/.test(cs.textDecorationLine) ? { ul: 1 } : {}) });
const W = innerWidth, els = [], doc = document.documentElement, MAX = 2200;
const hex = c => {
  if (/^(color|oklch|oklab|lab|lch|hsl|hwb)\(/.test(c || '')) { const q = KEY.cx ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true }); q.clearRect(0, 0, 1, 1); q.fillStyle = '#000'; q.fillStyle = c; q.fillRect(0, 0, 1, 1); const d = q.getImageData(0, 0, 1, 1).data; c = `rgba(${d[0]}, ${d[1]}, ${d[2]}, ${r2(d[3] / 255)})`; }
  const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+%?))?\)/.exec(c || '');
  if (!m) return c && c !== 'transparent' && !/^rgba?\(/.test(c) ? c : '';
  const a = m[4] == null ? 1 : parseFloat(m[4]) / (/%/.test(m[4]) ? 100 : 1);
  if (a < .03) return '';
  return a > .98 ? '#' + [1, 2, 3].map(i => Math.round(m[i]).toString(16).padStart(2, '0')).join('') : `rgba(${m[1]},${m[2]},${m[3]},${a})`;
};
const box = r => ({ x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) });
const INLINE = /^(A|B|BR|EM|I|SPAN|STRONG|U|SMALL|MARK|SUP|SUB|TIME|LABEL|FONT|WBR|CODE)$/;
const fam = s => CSS_ALL.faces.some(f => f.family === s.split(',')[0].replace(/["']/g, '').trim()) ? s.split(',')[0].replace(/["']/g, '').trim() : /monospace/.test(s) ? 'Menlo' : /(^|[\s,])serif\s*$/.test(s) ? 'Georgia' : s.split(',')[0].replace(/["']/g, '').trim().replace(/^-webkit-standard$/, 'Times New Roman').replace(/^(-apple-system|BlinkMacSystemFont|ui-sans-serif|sans-serif)$/, 'system-ui');
const lk = n => { const a = n.closest('a[href]'); if (!a) return ''; if (a.hash.length > 1 && a.href.split('#')[0] === location.href.split('#')[0]) return a.hash; return /^(https?|mailto|tel):/.test(a.href) ? a.href : ''; };
const corners = cs => { const k = ['TopLeft', 'TopRight', 'BottomRight', 'BottomLeft'].map(q => cs[`border${q}Radius`]); return new Set(k).size > 1 && !k.some(q => /%/.test(q)) ? { rr: k.map(q => parseFloat(q) || 0) } : {}; }, radius = (cs, w) => { const v = cs.borderTopLeftRadius; return Math.min(999, /%/.test(v) ? parseFloat(v) * w / 100 : parseFloat(v) || 0); };
const textStyle = cs => {
  const fs = parseFloat(cs.fontSize);
  return { size: Math.round(fs * 10) / 10, weight: +cs.fontWeight || 400, lh: cs.lineHeight === 'normal' ? 1.25 : Math.round(parseFloat(cs.lineHeight) / fs * 100) / 100, ls: Math.round((parseFloat(cs.letterSpacing) || 0) / fs * 1000) / 1000, color: hex(cs.color), font: fam(cs.fontFamily), align: { center: 'center', right: 'right', end: 'right' }[cs.textAlign] || 'left', it: cs.fontStyle === 'italic' ? 1 : undefined, vs: cs.fontVariationSettings && cs.fontVariationSettings !== 'normal' ? cs.fontVariationSettings : undefined };
};
const cased = (t, cs) => cs.textTransform === 'uppercase' ? t.toUpperCase() : t;
// Рамка картинкой или градиентом: берём её первый цвет.
const rim = (cs, side) => { const v = cs.borderImageSource; if (!v || v === 'none') return hex(cs[`border${side}Color`]); const m = /(?:rgba?|color|oklch|oklab|lab|lch)\([^)]*\)/.exec(v); return m ? hex(m[0]) : hex(cs[`border${side}Color`]); };
const edge = cs => { const w = parseFloat(cs.borderTopWidth) || 0, c = hex(cs.borderTopColor); return w && c && parseFloat(cs.borderLeftWidth) === w ? { bw: w, bc: c } : {}; };
const shadowOf = v => { if (!v || v === 'none') return ''; return v.split(/,(?![^(]*\))/).map(q => { const m = /^((?:rgba?|color|oklch|oklab|lab|lch)\([^)]*\)) (.*)$/.exec(q.trim()); return m ? `${m[2]} ${m[1]}` : ''; }).filter(Boolean).join(', '); };

const SVGP = ['fill', 'fill-opacity', 'fill-rule', 'clip-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-miterlimit', 'opacity', 'stop-color', 'stop-opacity', 'mix-blend-mode', 'paint-order', 'vector-effect', 'transform', 'transform-origin', 'transform-box', 'filter', 'mask', 'clip-path', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'visibility', 'display'];
const SVGD = { 'fill-opacity': '1', 'fill-rule': 'nonzero', 'clip-rule': 'nonzero', stroke: 'none', 'stroke-width': '1px', 'stroke-opacity': '1', 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'stroke-dasharray': 'none', 'stroke-dashoffset': '0px', 'stroke-miterlimit': '4', opacity: '1', 'stop-color': 'rgb(0, 0, 0)', 'stop-opacity': '1', 'mix-blend-mode': 'normal', 'paint-order': 'normal', 'vector-effect': 'none', transform: 'none', 'transform-box': 'view-box', filter: 'none', mask: 'none', 'clip-path': 'none', 'letter-spacing': 'normal', 'text-anchor': 'start', 'dominant-baseline': 'auto', visibility: 'visible', display: 'inline' };
function svgOf(n, cs) {
  if (n.querySelector('foreignObject')) return '';
  const c = n.cloneNode(true), a = [n, ...n.querySelectorAll('*')], b = [c, ...c.querySelectorAll('*')], anims = new Set();
  a.forEach((q, i) => {
    if (/^(script|style|title|desc|metadata)$/i.test(q.tagName)) return; const s = getComputedStyle(q), out = {}, shape = /^(path|circle|rect|polygon|polyline|line|ellipse|text|tspan|use|g|stop|image|svg)$/i.test(q.tagName), txt = /^(text|tspan)$/i.test(q.tagName);
    if (shape) for (const p of SVGP) { if (/^(font|letter|text-anchor|dominant)/.test(p) && !txt || /^stop/.test(p) && q.tagName !== 'stop' || q === n && /^(transform|opacity|filter|display|visibility|mask|clip-path)/.test(p) || p === 'transform-origin' && s.transform === 'none' && s.animationName === 'none') continue; let v = s.getPropertyValue(p); if (!v || v === SVGD[p] || p === 'fill' && q.tagName === 'g' && v === 'rgb(0, 0, 0)') continue; if (p === 'transform' && q.hasAttribute('transform')) continue; out[p] = v.replace(/url\("?[^")]*#([^")]+)"?\)/g, 'url(#$1)'); }
    // Движение внутри рисунка остаётся живым: переносим его вместе с рисунком.
    if (q !== n && s.animationName !== 'none' && CSS_ALL.keys[s.animationName.split(',')[0].trim()]) { const w = s.animationName.split(',')[0].trim(); anims.add(w); out.animation = `${w} ${s.animationDuration.split(',')[0]} ${s.animationTimingFunction.split(/,(?![^(]*\))/)[0]} ${s.animationDelay.split(',')[0]} ${s.animationIterationCount.split(',')[0]} ${s.animationDirection.split(',')[0]} both`; delete out.transform; }
    b[i].removeAttribute('class'); b[i].removeAttribute('style'); const st = Object.entries(out).map(([k, v]) => `${k}:${v}`).join(';'); if (st) b[i].setAttribute('style', st);
    for (const at of [...b[i].attributes]) if (/^(on|data-|aria-)/i.test(at.name)) b[i].removeAttribute(at.name);
  });
  for (const q of c.querySelectorAll('script,style,title,desc,metadata')) q.remove();
  // Иконки из общего спрайта, в том числе из отдельного файла, вставляем внутрь, иначе ссылка на них оборвётся.
  for (const u of c.querySelectorAll('use')) {
    const id = u.getAttribute('href') || u.getAttribute('xlink:href') || ''; let sym = id[0] === '#' && document.getElementById(id.slice(1));
    if (!sym && id.includes('#')) { const [f, h] = id.split('#'), t = SHEETS[new URL(f, location.href).href]; if (t) sym = new DOMParser().parseFromString(t, 'image/svg+xml').getElementById(h); }
    if (!sym) { u.remove(); continue; }
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); if (u.getAttribute('style')) g.setAttribute('style', u.getAttribute('style')); const x = u.getAttribute('x'), y = u.getAttribute('y'); if (+x || +y) g.setAttribute('transform', `translate(${+x || 0} ${+y || 0})`);
    for (const k of sym.tagName.toLowerCase() === 'symbol' ? sym.childNodes : [sym]) g.append(document.importNode(k, true));
    if (!c.getAttribute('viewBox') && sym.getAttribute('viewBox')) c.setAttribute('viewBox', sym.getAttribute('viewBox'));
    for (const q of g.querySelectorAll('[style],[class],script')) { if (q.tagName === 'script') q.remove(); else q.removeAttribute('class'); }
    u.replaceWith(g);
  }
  if (!c.querySelector('path,circle,rect,polygon,polyline,line,ellipse,text,image')) return '';
  // Градиенты, маски и вырезки из соседних рисунков забираем с собой.
  for (let k = 0; k < 3; k++) { const t = c.outerHTML, need = new Set([...t.matchAll(/url\(#([^)]+)\)/g)].map(m => m[1]).concat([...t.matchAll(/(?:xlink:)?href="#([^"]+)"/g)].map(m => m[1]))); let add = 0; for (const id of need) if (!c.querySelector('#' + CSS.escape(id))) { const q = document.getElementById(id); if (!q) continue; let d = c.querySelector('defs.sb'); if (!d) { d = document.createElementNS('http://www.w3.org/2000/svg', 'defs'); d.setAttribute('class', 'sb'); c.prepend(d); } d.append(q.cloneNode(true)); add++; } if (!add) break; }
  const r0 = n.getBoundingClientRect(), r = { width: n.clientWidth || r0.width, height: n.clientHeight || r0.height };
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (!c.getAttribute('viewBox')) c.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
  c.setAttribute('width', r.width); c.setAttribute('height', r.height); c.style.color = cs.color; if (cs.overflow === 'visible') c.style.overflow = 'visible';
  if (anims.size) { const st = document.createElementNS('http://www.w3.org/2000/svg', 'style'); st.textContent = [...anims].map(a => `@keyframes ${a}{${CSS_ALL.keys[a]}}`).join('') + '@media(prefers-reduced-motion:reduce){*{animation:none!important}}'; c.prepend(st); }
  const t = new XMLSerializer().serializeToString(c);
  return t.length < 600000 ? t : '';
}
// Все правила страницы: наведение, движение, шрифты, переменные.
const CSS_ALL = KEY.css ||= (() => {
  const o = { keys: {}, hover: [], faces: [], vars: {}, links: [], anims: {} }, seen = new Set();
  const go = (rules, base) => { for (const q of rules || []) {
    if (q.type === 7) { let b = ''; for (const k of q.cssRules) b += `${k.keyText}{${k.style.cssText}}`; if (b.length < 20000) o.keys[q.name] = b; }
    else if (q.type === 5) { const v = k => q.style.getPropertyValue(k), src = [...v('src').matchAll(/url\("?([^")]+)"?\)(?:\s*format\("?([^")]+)"?\))?/g)].map(m => ({ u: m[1], f: (m[2] || '') + m[1] })); const ok = src.filter(k => !/\.eot|embedded-opentype/i.test(k.f)), best = ok.find(k => /woff2/.test(k.f)) || ok.find(k => /woff|ttf|otf|truetype|opentype/i.test(k.f)); if (best) { let u = best.u; try { u = new URL(u, base || location.href).href; } catch { } o.faces.push({ family: v('font-family').replace(/["']/g, '').trim(), weight: (v('font-weight') || '400').replace('normal', '400').replace('bold', '700'), it: /italic|oblique/.test(v('font-style')) ? 1 : 0, src: u, range: v('unicode-range') || '' }); } }
    else if (q.type === 3) { const h = q.href && new URL(q.href, base || location.href).href; if (h && seen.has(h)) continue; seen.add(h); try { go(q.styleSheet.cssRules, h); } catch { far(h); } }
    else if (q.type === 4) { try { if (matchMedia(q.conditionText || q.media.mediaText).matches || /hover/.test(q.conditionText || '') && !/none/.test(q.conditionText)) go(q.cssRules, base); } catch { } }
    else if (q.selectorText !== undefined) {
      if (/:hover/.test(q.selectorText)) for (const sel of q.selectorText.split(/,(?![^(]*\))/)) if (/:hover/.test(sel) && !/::|:before|:after/.test(sel) && q.style?.length) o.hover.push([sel.trim(), q.style.cssText]);
      if (/^(:root|html)$/.test(q.selectorText.trim())) for (const p of q.style) if (/^--/.test(p)) o.vars[p] = q.style.getPropertyValue(p).trim();
      if (q.cssRules?.length) go(q.cssRules, base);
    } else if (q.cssRules) go(q.cssRules, base);
  } };
  const far = h => { const t = SHEETS[h]; if (!t) return; try { const s = new CSSStyleSheet(); for (const m of t.matchAll(/@import\s+(?:url\()?["']?([^"')\s;]+)/g)) { const u = new URL(m[1], h).href; if (!seen.has(u)) { seen.add(u); far(u); } } s.replaceSync(t); go(s.cssRules, h); } catch { } };
  for (const s of [...document.styleSheets, ...(document.adoptedStyleSheets || [])]) { if (s.ownerNode?.id === 'sb-still' || s.disabled) continue; if (s.media?.mediaText && !matchMedia(s.media.mediaText).matches) continue; try { go(s.cssRules, s.href); } catch { far(s.href); } }
  // Наборы шрифтов по подписке оставляем ссылкой: сами файлы копировать нельзя.
  for (const l of document.querySelectorAll('link[rel~=stylesheet][href]')) if (/use\.typekit\.net|fonts\.googleapis\.com|fast\.fonts\.net|cloud\.typography\.com|use\.fontawesome|p\.typekit/.test(l.href)) o.links.push(l.href);
  for (const f of o.faces) if (/typekit\.net|fonts\.net|typography\.com/.test(f.src)) f.paid = 1;
  return o;
})();
// Значок из шрифта рисуем картинкой: сам шрифт на готовый сайт не попадёт.
function glyph(ch, cs, g) {
  const fs = parseFloat(cs.fontSize) || 16, k = 4, w = Math.max(g.w, fs), h = Math.max(g.h, fs), c = document.createElement('canvas'), x = c.getContext('2d'); if (w * h > 160000) return null;
  c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); x.scale(k, k); x.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`; x.fillStyle = cs.color; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const m = x.measureText(ch), a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight; if (!(a + d > 1)) return null;
  x.fillText(ch, w / 2 + (l - r) / 2, h / 2 + (a - d) / 2); return { x: Math.round(g.x + (g.w - w) / 2), y: Math.round(g.y + (g.h - h) / 2), w: Math.round(w), h: Math.round(h), src: c.toDataURL('image/png') };
}
// Место значка до или после надписи.
function beside(n, side, w, h, p) {
  const q = document.createRange(); q.selectNodeContents(n); const L = [...q.getClientRects()].filter(r => r.width > 1); if (!L.length) return null; const t = box(side === '::before' ? L[0] : L.at(-1)), gap = parseFloat(getComputedStyle(n).columnGap) || 0;
  return { x: Math.round(side === '::before' ? t.x - w - (parseFloat(p.marginRight) || 0) - gap : t.x + t.w + (parseFloat(p.marginLeft) || 0) + gap), y: Math.round(t.y + (t.h - h) / 2), w: Math.round(w), h: Math.round(h) };
}
// Псевдоэлементы: значки, затемнения фото и декоративные плашки.
function pseudo(n, cs, g, side) {
  const p = getComputedStyle(n, side), t = p.content; if (!t || t === 'none' || t === 'normal' || p.display === 'none' || +p.opacity < .05) return;
  const ch = (/^"([\s\S]*)"$/.exec(t) || [])[1] || '';
  if ([...ch].length === 1 && ch.codePointAt(0) > 0x2000) { const fz = parseFloat(p.fontSize) || 16, bs = p.position !== 'absolute' && n.innerText?.trim() && beside(n, side, parseFloat(p.width) || fz, fz, p), q = glyph(ch, p, bs || (g.w >= 2 && g.h >= 2) ? bs || g : { ...g, w: parseFloat(p.fontSize), h: parseFloat(p.fontSize) }); if (q) els.push({ type: 'image', ...q, fit: 'contain', name: 'Значок', link: lk(n) }); return; }
  const mk = urlOf(p.maskImage || p.webkitMaskImage);
  if (!ch && p.position !== 'absolute' && /inline/.test(p.display) && n.childNodes.length) { const w = parseFloat(p.width), h = parseFloat(p.height), u = mk || urlOf(p.backgroundImage), q = u && w > 3 && h > 3 && beside(n, side, w, h, p); if (q) { els.push({ type: 'image', ...q, ...pic(u), ...(mk ? { tint: hex(p.backgroundColor) || hex(p.color) } : {}), fit: 'contain', link: lk(n) }); return; } }
  const w = parseFloat(p.width), h = parseFloat(p.height), url = mk || urlOf(p.backgroundImage), grad = /^(repeating-)?(linear|radial|conic)-gradient/.test(p.backgroundImage) ? p.backgroundImage : '', col = hex(p.backgroundColor);
  if (ch.trim() && p.position !== 'absolute' && side === '::before' && [...ch].length < 4 && g.w > 4) { const s = textStyle(p), q = n.childNodes.length && document.createRange(); let t = g; if (q) { q.selectNodeContents(n); const z = q.getClientRects()[0]; if (z) t = box(z); } els.push({ type: 'text', x: Math.round(t.x - (w > 0 ? w : s.size) - (parseFloat(p.marginRight) || 0)), y: t.y, w: Math.ceil((w || s.size) + 6), h: Math.round(s.lh * s.size), rows: 1, text: ch.trim(), ...s }); return; }
  const rimmed = edge(p), pad = rimmed.bw && p.boxSizing === 'content-box' ? rimmed.bw * 2 : 0;
  if (ch || !(w > 1 && h > .9) || !(url || grad || col || rimmed.bw) || p.position !== 'absolute') return;
  let c = n; while (c !== document.body && getComputedStyle(c).position === 'static') c = c.parentElement; const o = box(c.getBoundingClientRect()), tm = /^matrix\(([^)]+)\)/.exec(p.transform), mv = tm ? tm[1].split(',').map(Number) : [1, 0, 0, 1, 0, 0]; if (Math.abs(mv[1]) > .01 || Math.abs(mv[0]) < .03 || Math.abs(mv[3]) < .03) return;
  const q = { x: Math.round(o.x + (parseFloat(p.left) || 0) + mv[4]), y: Math.round(o.y + (parseFloat(p.top) || 0) + mv[5]), w: Math.round(w + pad), h: Math.max(1, Math.round(h + pad)), radius: radius(p, w), op: OP * +p.opacity < .99 ? Math.round(OP * p.opacity * 100) : undefined };
  const at0 = url && !mk && bgBox(p, q, url); if (at0) { els.push({ type: 'image', ...at0, op: q.op, ...pic(url), fit: 'fill', ...fx(p) }); return; }
  const tl = url && !mk && tileOf(p, q, url); if (tl) { if (col) els.push({ type: 'box', ...q, bg: col, ...fx(p) }); els.push({ type: 'image', ...q, ...pic(url), tile: tl, fit: 'fill', ...fx(p) }); return; }
  els.push(url ? { type: 'image', ...q, ...pic(url), ...(mk ? { tint: col || hex(p.color) } : {}), fit: mk || /contain/.test(p.backgroundSize) ? 'contain' : 'cover', ...fx(p) } : { type: 'box', ...q, bg: grad || col, ...rimmed, ...fx(p), ...(p.boxShadow !== 'none' ? { shadow: shadowOf(p.boxShadow) } : {}) });
}
// Разный вид внутри одной надписи: жирное слово, цветная часть, ссылка в абзаце.
function rich(n, cs, txt) {
  if (!n.children.length) return {}; const out = [], go = q => { for (const c of q.childNodes) { if (c.nodeType === 3) { const s = getComputedStyle(c.parentElement), d = { t: c.data.replace(/\s+/g, ' ') }; if (hex(s.color) !== hex(cs.color)) d.color = hex(s.color); if (s.fontWeight !== cs.fontWeight) d.weight = +s.fontWeight; if (s.fontStyle !== cs.fontStyle) d.it = s.fontStyle === 'italic' ? 1 : 0; const k = r2(parseFloat(s.fontSize) / parseFloat(cs.fontSize)); if (k !== 1) d.k = k; if (/^(super|sub)$/.test(s.verticalAlign) || c.parentElement.tagName === 'SUP') d.va = s.verticalAlign === 'sub' ? 'sub' : 'super'; if (fam(s.fontFamily) !== fam(cs.fontFamily)) d.font = fam(s.fontFamily); if (/underline/.test(s.textDecorationLine) && hex(s.textDecorationColor)) d.ul = 1; const l = c.parentElement.closest('a[href]'); if (l && n.contains(l) && l !== n) d.link = lk(l); if (/text/.test(s.webkitBackgroundClip || '') && /gradient/.test(s.backgroundImage)) { const g = /(?:rgba?|#)[^,)]*(?:,[^,)]*){0,3}\)?/.exec(s.backgroundImage); if (g) d.color = hex(g[0]) || d.color; } d.t = cased(d.t, s); out.push(d); } else if (c.tagName === 'BR') out.push({ t: '\n' }); else if (c.nodeType === 1 && getComputedStyle(c).display !== 'none') go(c); } }; go(n);
  const L = []; for (const q of out) { const z = L.at(-1), l = o => JSON.stringify({ ...o, t: 0 }); if (/\n$/.test(z?.t || '')) q.t = q.t.replace(/^ /, ''); if (q.t === '\n' && z) { z.t = z.t.replace(/ $/, '') + '\n'; continue; } if (z && / $/.test(z.t)) q.t = q.t.replace(/^ /, ''); if (!q.t) continue; if (z && l(z) === l(q)) z.t += q.t; else L.push(q); }
  if (L.length < 2) { if (L.length === 1) { const { t, link, k, ...o } = L[0]; return k ? { ...o, size: Math.round(parseFloat(cs.fontSize) * k * 10) / 10 } : o; } return {}; } L[0].t = L[0].t.trimStart(); L.at(-1).t = L.at(-1).t.trimEnd(); const text = L.map(q => q.t).join(''), z = v => v.replace(/\s+/g, '').toLowerCase(); return z(text) === z(txt) ? { rt: L.filter(q => q.t), text } : {};
}
// Фон, который сайт держит на месте при прокрутке, принадлежит своему блоку, а не первому экрану.
const away = (n, cs) => { if (cs.position !== 'fixed' || !n.parentElement || n.children.length > 2) return null; const g = box(n.getBoundingClientRect()), q = box(n.parentElement.getBoundingClientRect()); return g.h > innerHeight * .55 && g.w > W * .6 && q.y > innerHeight * .5 && q.h > 60 ? q : null; };
// Родитель с обрезкой прячет всё, что вышло за край: соседние слайды, лишнее у фотографий.
function cut(e, L, n) {
  if (e.rot || e.type === 'crop') return true;
  for (const { r, rad } of L) {
    const edge = r.x <= 1 && r.x + r.w >= W - 1 && e.x < 0 && e.x + e.w > W, l = edge ? 0 : r.x - e.x, t = r.y - e.y, R = edge ? 0 : e.x + e.w - r.x - r.w, B = e.y + e.h - r.y - r.h;
    if (l > e.w - 2 || R > e.w - 2 || t > e.h - 2 || B > e.h - 2) { if (Math.abs(r.w - e.w) < e.w * .3 && Math.abs(r.h - e.h) < e.h * .6 && getComputedStyle(n).transform !== 'none') { e.out = 1; continue; } return false; }
    if (e.type === 'text' || e.clip) continue;
    if (Math.max(l, t, R, B) > 3) e.clip = `inset(${[[t, e.h], [R, e.w], [B, e.h], [l, e.w]].map(([v, n]) => r2(Math.max(0, v) / (n || 1) * 100) + '%').join(' ')}${rad ? ` round ${rad}px` : ''})`;
    else if (rad && !e.radius && !e.rr && /image|box|video/.test(e.type)) { const near = (a, b) => a <= 2 && b <= 2, q = [near(-l, -t), near(-R, -t), near(-R, -B), near(-l, -B)].map(v => v ? rad : 0); if (q.every(Boolean)) e.radius = rad; else if (q.some(Boolean)) e.rr = q; }
  }
  return true;
}
// Порядок слоёв как в браузере: свой слой создают z-index, прозрачность, сдвиг и закрепление, дети живут внутри него.
function level(n, cs) {
  const pos = cs.position !== 'static', item = /flex|grid/.test(n.parentElement ? getComputedStyle(n.parentElement).display : ''), z = (pos || item) && cs.zIndex !== 'auto' ? +cs.zIndex || 0 : null, i = ++NO, q = n.getBoundingClientRect(), glued = cs.position === 'fixed' || cs.position === 'sticky' && q.top < 5 && q.width > innerWidth * .6;
  if (glued) { CTX = LAY = [[1e10 + (z || 0), i]]; return 1; }
  if (z !== null || cs.position === 'sticky' || +cs.opacity < 1 || cs.transform !== 'none' || cs.filter !== 'none' || cs.isolation === 'isolate' || cs.mixBlendMode !== 'normal' || cs.clipPath !== 'none' || cs.willChange === 'transform') { CTX = LAY = [...CTX, [z || .5, i]]; return 1; }
  if (pos) LAY = [...CTX, [.5, i]]; return 0;
}
function walk(n) {
  if (els.length >= MAX || n.nodeType !== 1) return;
  const cs = getComputedStyle(n), z0 = [CTX, LAY], o0 = OP, t0 = ROT, f0 = FIX, m0 = MIR, from = els.length, own = level(n, cs);
  if (burger(n, cs)) return; const far = away(n, cs), c0 = CLIPS, mine = cs.position === 'fixed' ? [] : cs.position === 'absolute' ? c0.filter(c => c.n.contains(n.offsetParent)) : c0;
  CLIPS = mine; if (cs.overflow !== 'visible' && n !== document.body && !/inline$/.test(cs.display)) { const r = box(n.getBoundingClientRect()); if (r.w > 4 && r.h > 4 && !(r.w > W * .9 && Math.abs(r.h - innerHeight) < 60 && n.scrollHeight > r.h * 1.4)) CLIPS = [...mine, { n, r, rad: Math.min(radius(cs, r.w), r.w / 2, r.h / 2) }]; }
  OP *= +cs.opacity; const mt = /^matrix\(([^)]+)\)/.exec(cs.transform); if (mt) { const q = mt[1].split(',').map(Number); const det = q[0] * q[3] - q[1] * q[2]; if (det < 0 && Math.abs(q[1]) < .01) MIR = q[0] < 0 ? [MIR[0] ^ 1, MIR[1]] : [MIR[0], MIR[1] ^ 1]; if ((Math.abs(q[1]) > .008 || q[0] < 0) && det > 0) ROT += Math.atan2(q[1], q[0]) * 180 / Math.PI; } { const q = /^(-?[\d.]+)(?: (-?[\d.]+))?/.exec(cs.scale || ''); if (q) MIR = [MIR[0] ^ (+q[1] < 0), MIR[1] ^ (+(q[2] ?? q[1]) < 0)]; } if (cs.position === 'fixed' && !far || cs.position === 'sticky' && n.getBoundingClientRect().top < 5 && n.getBoundingClientRect().width > innerWidth * .6) FIX = 1;
  walk1(n, far); let j = 0; const gone = new Set(); for (const e of els.slice(from)) { if (!e.k) { e.k = idOf(n) + ':' + e.type + j++; NODE.set(e, n); if (Math.abs(ROT) > .5 && e.type !== 'crop') { const c = [e.x + e.w / 2, e.y + e.h / 2], w = n.offsetWidth || n.clientWidth, h = n.offsetHeight || n.clientHeight; if (w && h && (e.type !== 'text' || !n.children.length)) { e.w = w; e.h = h; e.x = Math.round(c[0] - w / 2); e.y = Math.round(c[1] - h / 2); } e.rot = Math.round(ROT * 10) / 10; } if (FIX) e.fx = 1; if (/image|box/.test(e.type)) { if (MIR[0]) e.mx = 1; if (MIR[1]) e.my = 1; } if (mine.length && !cut(e, mine, n)) gone.add(e); } e.z ||= [...LAY, own && e.type !== 'text' && e.type !== 'button' ? [-1e9, 0] : [0, 0]]; e.op ??= OP < .99 ? Math.round(OP * 100) : undefined; }
  if (gone.size) for (let i = els.length; i-- > from;) if (gone.has(els[i])) { NODE.delete(els[i]); els.splice(i, 1); }
  [CTX, LAY] = z0; OP = o0; ROT = t0; FIX = f0; MIR = m0; CLIPS = c0;
}
// Слайды за краем карусели не разбираем: их фотографии забираем отдельно.
const SLIDER = /(^|[\s_-])(swiper(?!-slide)|slick-slider|slick-list|owl-carousel|carousel(?!-item)|splide(?!__slide)|glide(?!__slide)|flickity-(enabled|viewport)|keen-slider(?!__slide)|embla|slider)([\s_-]|$)/i;
// Строка короткого текста переносится там же, где на сайте: ширина не должна пустить на неё следующее слово.
function lineLimit(n, t) {
  const txt = n.textContent; if (txt.length > 160 || t.h < 20) return 1e6; const w = document.createTreeWalker(n, 4), L = []; let q;
  while ((q = w.nextNode())) for (const m of q.data.matchAll(/\S+/g)) { const r = document.createRange(); r.setStart(q, m.index); r.setEnd(q, m.index + m[0].length); const b = r.getBoundingClientRect(); if (b.width) L.push([b, r.startContainer]); }
  let lim = 1e6, from = L[0]?.[0].left; for (let i = 1; i < L.length; i++) { const a = L[i - 1][0], b = L[i][0]; if (b.top > a.top + a.height * .5) { lim = Math.min(lim, a.right - from + b.width + a.height * .1); from = b.left; } } return Math.floor(lim);
}
function walk1(n, far) {
  if (els.length >= MAX || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|HEAD)$/.test(n.tagName)) return;
  if (n.tagName === 'IFRAME') { if (FIX || /accounts\.google|recaptcha|hcaptcha|intercom|doubleclick/.test(n.src || '')) return; const y = /(?:youtube(?:-nocookie)?\.com\/embed\/|youtu\.be\/)([\w-]{11})/.exec(n.src || ''), q = box(n.getBoundingClientRect()); if (q.w > 120 && q.h > 80 && getComputedStyle(n).display !== 'none') els.push({ type: 'image', ...q, ...(y ? { src: `https://i.ytimg.com/vi/${y[1]}/hqdefault.jpg`, link: 'https://www.youtube.com/watch?v=' + y[1] } : { crop: crop(n) }), fit: 'cover' }); return; }
  const cs = getComputedStyle(n);
  if (cs.display === 'none' || +cs.opacity < .05) return;
  const g = far || box(n.getBoundingClientRect()), words = g.h < 1 && [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()), seen = cs.visibility !== 'hidden' && g.w >= 2 && (g.h >= 1 || words) && g.x < W - 2 && g.x + g.w > 2 && g.y + g.h > 0;
  if (cs.display !== 'contents' && cs.overflow !== 'visible' && (g.w < 2 || g.h < 2)) return;
  const bar = g.w > W * .8 && g.h < 160 && g.y < 260 && (/^(NAV|HEADER)$/.test(n.tagName) || !!n.querySelector('nav')); // шапка под полосой с объявлением
  if (cs.position === 'fixed' && !far && (g.y > 100 && !bar || g.h > innerHeight * .75 && +cs.zIndex > 0)) return; // всплывающие баннеры, чаты и заставки
  if (seen) {
    if (/url/.test(cs.clipPath || '') && !n.innerText?.trim() && g.w > 24 && g.h > 24) { els.push({ type: 'image', ...g, crop: crop(n), fit: 'cover', link: lk(n) }); return; } // вырезка сложной формы: берём готовый вид
    if (n.tagName === 'IMG') { const s = n.currentSrc || n.src; if (s) els.push({ type: 'image', ...g, ...pic(s), alt: n.alt || '', fit: cs.objectFit === 'contain' ? 'contain' : cs.objectFit === 'cover' ? 'cover' : 'fill', ...(/contain|cover/.test(cs.objectFit) ? posOf(cs.objectPosition, g) : {}), radius: radius(cs, g.w), ...corners(cs), ...edge(cs), ...fx(cs), shadow: shadowOf(cs.boxShadow), link: lk(n) }); return; }
    if (n.tagName === 'CANVAS') { if (g.w > 40 && g.h > 40) els.push({ type: 'image', ...g, crop: crop(n), fit: 'cover', radius: radius(cs, g.w), ...fx(cs) }); return; }
    if (n.tagName.toLowerCase() === 'svg') { const s = svgOf(n, cs); if (s) els.push({ type: 'image', ...g, svg: s, fit: /none/.test(n.getAttribute('preserveAspectRatio') || '') ? 'fill' : 'contain', ...fx(cs), link: lk(n) }); return; }
    if (n.tagName === 'VIDEO') { const v = n.currentSrc || n.src || n.querySelector('source')?.src || ''; els.push({ type: 'image', ...g, ...(n.poster ? { src: n.poster } : { crop: crop(n) }), ...(/^https?:/.test(v) ? { video: v } : {}), fit: cs.objectFit === 'contain' ? 'contain' : 'cover', radius: radius(cs, g.w), ...fx(cs) }); return; }
    const clipT = /text/.test(cs.webkitBackgroundClip || cs.backgroundClip || ''), img = clipT ? 'none' : cs.backgroundImage, url = urlOf(img), grad0 = /^(repeating-)?(linear|radial|conic)-gradient/.test(img) && !url ? layered(img).map((q, i) => { const z = cs.backgroundSize.split(',')[i] ?? cs.backgroundSize.split(',')[0], p = cs.backgroundPosition.split(',')[i] ?? '0% 0%', rp = (cs.backgroundRepeat.split(',')[i] ?? cs.backgroundRepeat.split(',')[0]).trim(); return z && z.trim() !== 'auto' ? `${q.trim()} ${p.trim()} / ${z.trim()}${rp === 'repeat' ? '' : ' ' + rp}` : q; }).join(', ') : '', col = hex(cs.backgroundColor), clips = cs.backgroundClip.split(',').map(q => q.trim()), glow = !!grad0 && parseFloat(cs.borderTopWidth) > 0 && clips.includes('padding-box') && clips.includes('border-box'), grad = glow ? layered(img).map((q, i) => `${q.trim()} ${clips[i] || clips[0]}`).join(', ') : grad0, bg = grad ? grad + (col ? ', ' + col : '') : col;
    const bw = parseFloat(cs.borderTopWidth) || 0, all = bw && parseFloat(cs.borderLeftWidth) === bw && (glow ? 'transparent' : rim(cs, 'Top'));
    const mk = urlOf(cs.maskImage || cs.webkitMaskImage); if (mk && col && !n.children.length) { els.push({ type: 'image', ...g, ...pic(mk), tint: col, fit: 'contain', link: lk(n) }); return; }
    if (cs.position === 'fixed' && g.y < 20 && g.w > W * .8 && g.h < 200 && !bg && !all) els.push({ type: 'box', ...g, bg: '' });
    const kids = [...n.children].filter(c => getComputedStyle(c).display !== 'none'), inline = kids.every(c => { const d = getComputedStyle(c).display; return INLINE.test(c.tagName) && d.startsWith('inline') || d === 'inline' && /^(H[1-6]|P|DIV)$/.test(c.tagName) && [...c.querySelectorAll('*')].every(x => INLINE.test(x.tagName)); }), mine = [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim()), own = mine || inline && kids.length > 1 && kids.every(c => getComputedStyle(c).display === 'inline' && c.textContent.trim()) && kids.slice(1).some(c => { const q = c.getClientRects(); return q.length > 1 && q[0].left > q[1].left + 4; });
    const small = url && bgBox(cs, g, url);
    if (/^(A|BUTTON)$/.test(n.tagName) && (bg || all) && inline && n.innerText.trim() && g.h < 110 && !mute(cs) && (!url || small)) {
      els.push({ type: 'button', ...g, text: cased(n.innerText.trim().replace(/\s+/g, ' '), cs), ...textStyle(cs), align: 'center', bg, radius: radius(cs, g.w), ...corners(cs), bw: all ? bw : 0, bc: all || '', shadow: shadowOf(cs.boxShadow), ...fx(cs), link: lk(n) });
      if (small) els.push({ type: 'image', ...small, ...pic(url), fit: 'fill', link: lk(n) }); pseudo(n, cs, g, '::before'); pseudo(n, cs, g, '::after'); for (const c of n.querySelectorAll('svg,img')) walk(c); return;
    }
    if (n !== document.body) {
      if (url) {
        if (col) els.push({ type: 'box', ...g, bg: col, radius: radius(cs, g.w), ...corners(cs) }); const at0 = bgBox(cs, g, url), tl = !at0 && tileOf(cs, g, url); els.push(tl ? { type: 'image', ...g, ...pic(url), tile: tl, fit: 'fill', radius: radius(cs, g.w), ...corners(cs), ...fx(cs), ...(n.tagName === 'A' ? { link: lk(n) } : {}) } : at0 ? { type: 'image', ...at0, ...pic(url), fit: 'fill', ...fx(cs), link: lk(n) } : { type: 'image', ...g, ...pic(url), fit: /contain/.test(cs.backgroundSize) ? 'contain' : 'cover', ...posOf(cs.backgroundPosition, g), radius: radius(cs, g.w), ...corners(cs), ...fx(cs), ...(n.tagName === 'A' ? { link: lk(n) } : {}) });
        const veil = img.split(/,\s*(?=(?:linear|radial)-gradient|url)/), at = veil.findIndex(q => /^url/.test(q)); // затемнение поверх фото
        for (const q of veil.slice(0, at).reverse()) els.push({ type: 'box', ...g, bg: q, radius: radius(cs, g.w) });
      }
      else if (bg || all) els.push({ type: 'box', ...g, bg, radius: radius(cs, g.w), ...corners(cs), bw: all ? bw : 0, bc: all || '', shadow: shadowOf(cs.boxShadow), ...fx(cs), link: n.tagName === 'A' ? lk(n) : '' });
      else if (cs.boxShadow !== 'none' || cs.backdropFilter && cs.backdropFilter !== 'none') els.push({ type: 'box', ...g, bg: '', radius: radius(cs, g.w), shadow: shadowOf(cs.boxShadow), ...fx(cs) });
    }
    if (!all && !/inline/.test(cs.display)) for (const [side, y] of [['Top', g.y], ['Bottom', g.y + g.h]]) {
      const t = parseFloat(cs[`border${side}Width`]) || 0, c = rim(cs, side);
      if (t && c && g.w > 20) els.push({ type: 'box', x: g.x, y: side === 'Top' ? y : Math.round(y - t), w: g.w, h: Math.max(1, Math.round(t)), bg: c });
    }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)) {
      const txt = n.tagName === 'SELECT' ? n.selectedOptions[0]?.text : n.value || n.placeholder; if (!txt || /^(hidden|checkbox|radio|range|color|file|password)$/.test(n.type)) return;
      const s = textStyle(cs), ph = getComputedStyle(n, '::placeholder'), pc = n.value ? '' : hex(ph.color), lh = Math.round(s.size * 1.4), area = n.tagName === 'TEXTAREA', pl = parseFloat(cs.paddingLeft) || 0; if (!n.value && n.tagName !== 'SELECT' && (!pc || +ph.opacity < .05)) return; if (/^(submit|button)$/.test(n.type)) { els.pop(); els.push({ type: 'button', ...g, text: txt, ...s, align: 'center', bg, radius: radius(cs, g.w), bw: all ? bw : 0, bc: all || '' }); return; }
      els.push({ type: 'text', x: Math.round(g.x + pl), y: Math.round(area ? g.y + (parseFloat(cs.paddingTop) || 0) : g.y + (g.h - lh) / 2), w: Math.round(g.w - pl * 2), h: lh, rows: 1, text: txt, ...s, lh: 1.4, weight: n.value ? s.weight : +ph.fontWeight || s.weight, color: pc || s.color }); return;
    }
    pseudo(n, cs, g, '::before');
    if (cs.display === 'list-item' && n.tagName !== 'SUMMARY' && cs.listStyleType !== 'none' && n.innerText.trim()) { const s = textStyle(cs), num = /decimal/.test(cs.listStyleType), t = document.createRange(); t.selectNodeContents(n); const z = t.getClientRects()[0]; if (z) { const q = box(z), i = [...n.parentElement.children].indexOf(n) + 1; els.push({ type: 'text', x: q.x - Math.round(s.size * 1.35), y: Math.round(q.y - Math.max(0, s.lh * s.size - q.h) / 2), w: Math.round(s.size * 1.3), h: Math.round(s.lh * s.size), rows: 1, text: num ? i + '.' : cs.listStyleType === 'circle' ? '◦' : cs.listStyleType === 'square' ? '▪' : '•', ...s, align: 'left' }); } }
    if (own && inline && !mute(cs)) {
      const ks = mine ? cs : getComputedStyle(kids[0]), range = document.createRange(); range.selectNodeContents(n);
      const t = inkBox(n) || box(range.getBoundingClientRect()), s = { ...textStyle(ks), align: textStyle(cs).align }, low = Math.min(...CLIPS.map(c => c.r.y + c.r.h)), part = t.y + t.h > low + s.size * .7 ? visibleText(n, low) : null; if (part) t.h = Math.max(s.size, part.bottom - t.y); const txt = part ? part.text : n.innerText.trim(), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
      if (txt && t.w > 1) {
        const rt = part ? {} : rich(n, ks, txt); if (!mine && rt.rt) { rt.rt.forEach((q, i, l) => { if (i && !/\s$/.test(l[i - 1].t) && !/^[\s.,:;!?)]/.test(q.t)) l[i - 1].t += ' '; }); rt.text = rt.rt.map(q => q.t).join(''); }
        if ((ks.lineHeight === 'normal' || s.lh < .5) && t.ch) s.lh = r2(t.ch / s.size); if (s.lh < .5) s.lh = 1.2; // строка нулевой высоты: надпись видна, а места не занимает
        const lim = lineLimit(n, t), wide = s.align !== 'left' && !/inline/.test(cs.display), lh = s.lh * s.size, gaps = /\n\s*\n/.test(txt), rows = t.n && !part && !gaps ? t.n : Math.max(1, Math.round(t.h / lh)), ty = t.ch ? t.top + (t.ch - lh) / 2 : t.y - Math.max(0, lh - t.h / rows) / 2, sp = wide && rows === 1 && g.w - pl - pr < t.w * 1.04 + 4 ? Math.ceil(t.w * .03 + 4) : 0;
        const full = g.w - pl - pr, wd = wide && rows > 1 && lim < full && lim > t.w ? Math.max(t.w + 2, Math.floor(lim)) : 0;
        els.push({ type: 'text', x: Math.round(wd ? g.x + pl + (full - wd) / (s.align === 'center' ? 2 : 1) : wide ? g.x + pl - (s.align === 'center' ? sp / 2 : sp) : t.x), y: Math.round(ty * 2) / 2, w: Math.ceil(wd || wide ? wd || full + sp : Math.max(t.w + 1, Math.min(lim, t.w + Math.max(4, t.w * .03)))), h: t.ch && rows === t.n ? Math.round(rows * lh) : t.h, rows, text: cased(txt, cs), ...s, ...ink(ks), ...rt, link: lk(n) || n.children.length === 1 && n.firstElementChild.tagName === 'A' && n.firstElementChild.innerText.trim() === txt && lk(n.firstElementChild) || '', tag: (/^H[1-3]$/.exec(n.tagName) || !mine && /^H[1-3]$/.exec(kids[0].tagName) || [''])[0].toLowerCase() });
      }
      pseudo(n, cs, g, '::after');
      return;
    }
    for (const c of mute(cs) ? [] : n.childNodes) if (c.nodeType === 3 && c.data.trim()) {
      const range = document.createRange(); range.selectNodeContents(c);
      const t = box(range.getBoundingClientRect());
      const s = textStyle(cs), R = [...range.getClientRects()].filter(r => r.width > .5), ch = R[0]?.height || t.h; if (cs.lineHeight === 'normal' || s.lh < .5) s.lh = r2(ch / s.size) || 1.2; const rows = Math.max(1, new Set(R.map(r => Math.round(r.top / 4))).size), lh = s.lh * s.size;
      if (t.w > 1) els.push({ type: 'text', x: t.x, y: Math.round((t.y + (ch - lh) / 2) * 2) / 2, w: Math.ceil(t.w * 1.03 + 4), h: Math.round(rows * lh), rows, text: cased(c.data.trim().replace(/\s+/g, ' '), cs), ...s, ...ink(cs), link: lk(n) });
    }
  }
  for (const c of (n.shadowRoot || n).children) walk(c);
  if (seen) pseudo(n, cs, g, '::after');
}
// ——— Жизнь страницы: появление, движение, наведение, слайды, закреплённая шапка ———
const tag = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = h * 33 ^ t.charCodeAt(i) | 0; return (h >>> 0).toString(36); };
async function life() {
  const still = document.getElementById('sb-still'), keys = {}, wait = ms => new Promise(r => setTimeout(r, ms)), list = els.filter(e => NODE.has(e)), sec = v => { v = (v || '0s').split(',')[0].trim(); return Math.round((/ms$/.test(v) ? parseFloat(v) / 1000 : parseFloat(v) || 0) * 100) / 100; }, ease = v => (v || 'ease').split(/,(?![^(]*\))/)[0].trim();
  const up = (n, f) => { for (let q = n, i = 0; q && q !== document.body && i < 14; q = q.parentElement, i++) { const r = f(q); if (r) return [q, r]; } return null; };
  if (still) still.disabled = true;
  const time = new Map(); for (const e of list) for (let q = NODE.get(e), i = 0; q && q !== document.body && i < 8 && !time.has(q); q = q.parentElement, i++) { const s = getComputedStyle(q); time.set(q, [Math.max(...s.transitionDuration.split(',').map(v => sec(v))), ease(s.transitionTimingFunction)]); }
  if (still) still.disabled = false;
  const AOS = a => /left/.test(a) && !/right/.test(a) ? (/fade-left|slide-left|flip-left/.test(a) ? 'from-right' : 'from-left') : /right/.test(a) ? (/fade-right|slide-right/.test(a) ? 'from-left' : 'from-right') : /zoom|scale|bounce-?in$|pop/.test(a) ? 'zoom' : /up|bottom|rise/.test(a) ? 'rise' : /fade|in/.test(a) ? 'fade' : '';
  for (const e of list) {
    const n = NODE.get(e);
    // Своё движение элемента и его родителей: появление и постоянное движение могут идти вместе.
    const M = []; if (e.w < innerWidth * 3) for (let q = n, i = 0; q && q !== document.body && i < 14; q = q.parentElement, i++) {
      const s = getComputedStyle(q); s.animationName.split(',').forEach((w, k) => { w = w.trim(); const at = f => { const L = s[f].split(/,(?![^(]*\))/); return L[k % L.length].trim(); }; if (w !== 'none' && CSS_ALL.keys[w] && sec(at('animationDuration')) > .05) M.push({ q, name: w.replace(/[^\w-]/g, ''), body: CSS_ALL.keys[w], n: at('animationIterationCount'), d: sec(at('animationDuration')), e: ease(at('animationTimingFunction')), dl: sec(at('animationDelay')), dir: at('animationDirection') }); });
      const m = q.getAttribute('data-sb-mo'); if (m) try { const o = JSON.parse(m); if (o.k === 'scrub') { if (!e.scrub) e.scrub = { q, p: o.p }; } else M.push({ q, js: 1, name: 'js-' + tag(o.b), body: o.b, n: o.k === 'loop' ? 'infinite' : '1', d: o.d || .8, e: o.e || 'linear', dl: o.dl || 0, dir: o.dir || 'normal' }); } catch { }
    }
    const put = (m, o) => {
      const { q } = m, s = getComputedStyle(q), r = q.getBoundingClientRect(), b = box(r), own = q === n && Math.abs(b.w - e.w) < 3; let name = m.name, body = m.body.replace(/var\((--[\w-]+)(?:,\s*([^)]+))?\)/g, (z, v, d) => s.getPropertyValue(v).trim() || d || '0');
      if (!own && /translate[^(]*\([^)]*%/.test(body)) { body = body.replace(/translate(X|Y|3d)?\(([^)]*)\)/g, (z, k, v) => `translate${k || ''}(${v.split(',').map((x, i) => /%/.test(x) ? r2(parseFloat(x) / 100 * (k === 'Y' || i === 1 ? q.offsetHeight || b.h : q.offsetWidth || b.w)) + 'px' : x.trim()).join(',')})`); name += '-' + (q.offsetWidth || b.w) + 'x' + (q.offsetHeight || b.h); }
      if (body !== m.body && own) name += '-' + tag(body); if (Object.keys(keys).length > 140 && !keys[name]) return false; keys[name] = body;
      Object.assign(o, { an: name, ad: m.d || .8, ae: m.e, adl: m.dl, at: m.n === 'infinite' ? 'loop' : m.js ? (e.y < innerHeight * .9 ? 'load' : 'scroll') : up(q, z => z.hasAttribute('data-sb-was')) || e.y > innerHeight ? 'scroll' : 'load' }); if (+m.n > 1) o.ac = +m.n; if (m.dir !== 'normal') o.adir = m.dir;
      const c = s.transformOrigin.split(' ').map(parseFloat); if (!own && /rotate|scale|skew/.test(body)) o.ao = `${Math.round(b.x + c[0] - e.x)}px ${Math.round(b.y + c[1] - e.y)}px`; else if (own && (Math.abs(c[0] - b.w / 2) > 2 || Math.abs(c[1] - b.h / 2) > 2)) o.ao = `${Math.round(c[0])}px ${Math.round(c[1])}px`; return true;
    };
    if (e.scrub) { e.scrub = e.scrub.p.map(q => [r2((q[0] - e.y) / innerHeight), ...q.slice(1)]); }
    const say = up(n, q => q.getAttribute('data-sb-words')) || (n.querySelector?.('[data-sb-words]') && e.type === 'text' ? [0, n.querySelector('[data-sb-words]').getAttribute('data-sb-words')] : null); if (say && e.type === 'text') { const o = JSON.parse(say[1]); if (e.text?.includes(o.w[0])) e.tw = o; }
    if (e.type === 'text' && (n.hasAttribute('data-sb-num') || n.querySelector?.('[data-sb-num]')) && /^\D{0,4}\d[\d\s,.]*\D{0,6}$/.test(e.text || '')) { const o = n.hasAttribute('data-sb-num') ? n : n.querySelector('[data-sb-num]'); if (e.text.length <= o.getAttribute('data-sb-num').length + 6) { e.an = 'count'; } }
    const In = M.find(m => m.n !== 'infinite'), Lo = M.find(m => m.n === 'infinite'); if (Lo && In) { const o = {}; if (put(Lo, o)) e.lp = o; } if (!e.an && (In || Lo) && put(In || Lo, e)) continue; if (e.an) continue;
    // Появление при прокрутке: сравниваем, каким блок был и каким стал.
    const w = up(n, q => q.getAttribute('data-aos') || q.getAttribute('data-sal') || q.getAttribute('data-scroll-animation') || (/(?:animate__|wow )\S*?((?:fade|zoom|slide|bounce|flip)[A-Za-z-]*)/.exec(q.className?.baseVal ?? q.className ?? '') || [])[1]);
    let an = w && AOS(String(w[1]).toLowerCase()), d = .8, dl = 0, es = '';
    if (w) { d = (+w[0].getAttribute('data-aos-duration') || +w[0].getAttribute('data-sal-duration') || 800) / 1000; dl = (+w[0].getAttribute('data-aos-delay') || +w[0].getAttribute('data-sal-delay') || 0) / 1000; }
    if (!an) { const z = up(n, q => q.hasAttribute('data-sb-was')); if (z) { const [o, tf, td, tl, tt, tr, sc] = JSON.parse(z[0].getAttribute('data-sb-was')), s = getComputedStyle(z[0]), M = v => { const m = /matrix\(([^)]+)\)/.exec(v || ''); return m ? m[1].split(',').map(Number) : [1, 0, 0, 1, 0, 0]; }, A = M(tf), B = M(s.transform), t = (tr && tr !== 'none' ? tr : '0 0').split(' ').map(parseFloat), dx = A[4] - B[4] + (t[0] || 0), dy = A[5] - B[5] + (t[1] || 0), k = A[0] / (B[0] || 1) * (parseFloat(sc) || 1); if (+o < .3 && +s.opacity > .6 || Math.abs(dx) + Math.abs(dy) > 8) { an = Math.abs(dx) > 8 && Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? 'from-left' : 'from-right') : k < .97 ? 'zoom' : dy > 3 ? 'rise' : dy < -3 ? 'drop' : 'fade'; d = Math.max(...td.split(',').map(sec)) || .8; dl = sec(tl); es = ease(tt); } } }
    if (an) Object.assign(e, { an, at: e.y < innerHeight * .9 ? 'load' : 'scroll', ad: Math.min(3, d), adl: Math.min(2, dl) }, es ? { ae: es } : {});
  }
  // Наведение: по-настоящему применяем правила страницы и смотрим, что изменилось.
  const T = new Map(); for (const [sel, css] of CSS_ALL.hover) try { const at = sel.lastIndexOf(':hover'), rest = sel.slice(at + 6), cut = /^[^\s>+~]*/.exec(rest)[0], trig = (sel.slice(0, at) + cut).replace(/:hover/g, '') || '*', all = sel.replace(/:hover/g, ''); if (/^\*?$/.test(trig.trim())) continue; for (const n of [...document.querySelectorAll(all.replace(/([\s>+~]|^)(?=$|[\s>+~])/g, '$1*') || '*')].slice(0, 300)) { const t = rest.length === cut.length ? n : n.closest(trig) || n.parentElement?.querySelector(trig); if (!t || t === document.body) continue; (T.get(t) || T.set(t, []).get(t)).push([n, css]); } } catch { }
  const inside = new Map(); for (const e of list) for (let q = NODE.get(e), i = 0; q && q !== document.body && i < 10; q = q.parentElement, i++) if (T.has(q)) (inside.get(q) || inside.set(q, []).get(q)).push(e);
  const look = e => { const n = NODE.get(e), s = getComputedStyle(n), r = n.getBoundingClientRect(); let o = 1; for (let q = n, i = 0; q && q !== document.body && i < 8; q = q.parentElement, i++) o *= +getComputedStyle(q).opacity; return { color: hex(s.color), bg: hex(s.backgroundColor), img: s.backgroundImage, bc: hex(s.borderTopColor), shadow: shadowOf(s.boxShadow), ul: /underline/.test(s.textDecorationLine) || !!up(n, q => q.tagName === 'A' && /underline/.test(getComputedStyle(q).textDecorationLine)) ? 1 : 0, op: Math.round(o * 100), flt: s.filter === 'none' ? '' : s.filter, r, rot: s.transform }; };
  let left = 260; const small = [...inside].filter(([, L]) => L.length <= 60).sort((a, b) => a[1].length - b[1].length);
  for (const [t, L] of small) {
    if (!left--) break; const R = T.get(t), a = L.map(look), old = new Map(); for (const [n, css] of R) { if (!old.has(n)) old.set(n, n.getAttribute('style')); const v = document.createElement('i').style; v.cssText = css; for (const p of v) if (!/^(transition|animation)/.test(p)) n.style.setProperty(p, v.getPropertyValue(p), 'important'); }
    const b = L.map(look); for (const [n, v] of old) v == null ? n.removeAttribute('style') : n.setAttribute('style', v);
    let any = 0; L.forEach((e, i) => { const A = a[i], B = b[i], h = {}; for (const f of e.type === 'text' ? ['color', 'ul', 'op', 'flt'] : e.type === 'image' ? ['shadow', 'op', 'flt'] : ['color', 'bg', 'bc', 'shadow', 'op', 'flt', 'ul']) if (A[f] !== B[f] && !(f === 'color' && e.type === 'box') && !(f === 'bc' && !e.bw)) h[f] = B[f] === '' ? { shadow: 'none', bg: 'transparent', flt: 'none' }[f] || B[f] : B[f]; if (A.img !== B.img && /gradient/.test(B.img)) h.bg = B.img; const k = A.r.width ? B.r.width / A.r.width : 1, dx = B.r.left + B.r.width / 2 - A.r.left - A.r.width / 2, dy = B.r.top + B.r.height / 2 - A.r.top - A.r.height / 2, tf = []; if (Math.abs(dx) > .6 || Math.abs(dy) > .6) if (Math.abs(dx) < 60 && Math.abs(dy) < 60) tf.push(`translate(${r2(dx)}px,${r2(dy)}px)`); const m = /matrix\(([^,]+),([^,]+)/.exec(B.rot), g = m && B.rot !== A.rot ? Math.atan2(+m[2], +m[1]) * 180 / Math.PI : 0; if (Math.abs(g) > .8) tf.push(`rotate(${r2(g)}deg)`); else if (Math.abs(k - 1) > .008 && k < 2 && k > .5 && Math.abs(B.r.height / (A.r.height || 1) - k) < .05) tf.push(`scale(${r2(k)})`); if (tf.length) h.tf = tf.join(' '); if (Object.keys(h).length) { e.hv = { ...h, ...e.hv }; any++; const c = time.get(NODE.get(e))?.[0] || time.get(t)?.[0] || 0; e.hd = Math.min(1.5, c || .01); e.he = time.get(NODE.get(e))?.[1] || 'ease'; } });
    if (any && L.length > 1) for (const e of L) e.hg ??= 'h' + idOf(t);
  }
  // Слайды: остальные фотографии карусели и её стрелки.
  let sl = 0; for (const c of document.querySelectorAll('[class*=swiper],[class*=slick],[class*=owl-],[class*=carousel],[class*=splide],[class*=glide],[class*=slider],[class*=slideshow],[class*=flickity]')) { if (!SLIDER.test(c.className?.baseVal ?? c.className) || c.closest('[data-sb-car]')) continue; const g = c.getBoundingClientRect(); if (g.width < innerWidth * .5 || g.height < 180) continue; const main = list.filter(e => e.type === 'image' && c.contains(NODE.get(e)) && e.w > g.width * .8 && (e.src || e.crop)).sort((a, b) => b.w * b.h - a.w * a.h)[0]; if (!main) continue; const S = [...c.querySelectorAll('*')].map(q => q.tagName === 'IMG' && (q.naturalWidth > 500 || q.dataset.src) ? q.currentSrc || q.src || q.dataset.src : urlOf(getComputedStyle(q).backgroundImage)).filter(u => u && !/^data:/.test(u)).map(u => new URL(u, location.href).href).filter((u, i, l) => l.indexOf(u) === i && u !== main.src).slice(0, 7); if (!S.length) continue; c.setAttribute('data-sb-car', 1); main.slideSrc = S; main.slider = 1; sl++; for (const e of list) { const n = NODE.get(e), z = up(n, q => c.contains(q) || c.parentElement?.contains(q) ? /(^|[\s_-])(next|prev(ious)?)([\s_-]|$)/i.exec((q.className?.baseVal ?? q.className ?? '') + ' ' + (q.getAttribute('aria-label') || '')) : 0); if (z) e.ctl = [/next/i.test(z[1][2]) ? 'next' : 'prev', 'hero']; } }
  // Шапка: закреплена ли она и как выглядит после прокрутки.
  const H = list.filter(e => e.fx && e.y < 140); if (H.length) { const a = H.map(look), x0 = scrollY; scrollTo(0, 700); dispatchEvent(new Event('scroll')); document.dispatchEvent(new Event('scroll')); await wait(350); const b = H.map(look); H.forEach((e, i) => { const A = a[i], B = b[i]; if (Math.abs(B.r.top - A.r.top) > 60) return; e.fix = 1; const h = {}; for (const f of e.type === 'text' ? ['color'] : e.type === 'image' ? ['flt'] : ['bg', 'bc', 'shadow', 'color']) if (A[f] !== B[f] && B[f] !== '') h[f] = B[f]; if (Object.keys(h).length) e.sc = h; }); scrollTo(0, x0); dispatchEvent(new Event('scroll')); await wait(200); }
  // Подпункты меню: спрятаны до наведения, но в разметке есть.
  const flat = t => (t || '').replace(/\s+/g, ' ').trim(), shut = n => { const r = n.getBoundingClientRect(); if (r.width < 4 || r.height < 4) return true; for (let q = n; q && q !== document.body; q = q.parentElement) { const s = getComputedStyle(q); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity < .1) return true; } return r.bottom < 0 || r.right < 0 || r.left > innerWidth; };
  const did = new Set(); for (const e of list) { if (e.type !== 'text' || e.y > 260) continue; const n = NODE.get(e), li = n.closest('li') || n.closest('[class*=dropdown],[class*=has-sub],[class*=menu-item]'); if (!li || did.has(li) || li.parentElement?.closest('li') || !li.closest('header,nav,[class*=header],[class*=nav],[class*=menu]')) continue; const t = flat(e.text), sub = [...li.querySelectorAll('a[href]')].filter(a => !a.contains(n) && !n.contains(a) && shut(a)).map(a => ({ t: flat(a.textContent), l: a.getAttribute('href')[0] === '#' ? a.getAttribute('href') : a.href })).filter((q, i, l) => q.t && q.t !== t && q.t.length < 70 && l.findIndex(z => z.t === q.t) === i).slice(0, 24); if (!sub.length) continue; did.add(li); e.sub = sub; if (!e.link) e.link = '#'; }
  // Вопросы и ответы: нажимаем на закрытую строку и забираем то, что под ней.
  let fold = 0; for (const h of [...document.querySelectorAll('summary,[aria-expanded=false][aria-controls],[data-bs-toggle=collapse],[data-toggle=collapse],[class*=accordion] button,[class*=accordion] [role=button],[class*=accordion__head],[class*=accordion-title],[class*=accordion-header],[class*=faq] button')].slice(0, 60)) {
    if (h.closest('header,nav,[data-sb-fold],form') || h.querySelector('[data-sb-fold]')) continue; const g = box(h.getBoundingClientRect()); if (g.w < 120 || g.h < 14 || g.h > 220) continue; const T = list.filter(e => e.type === 'text' && (h === NODE.get(e) || h.contains(NODE.get(e)))).sort((a, b) => b.text.length - a.text.length)[0]; if (!T || T.fold) continue;
    const D = h.closest('details'), id = h.getAttribute('aria-controls') || (h.getAttribute('data-bs-target') || h.getAttribute('data-target') || h.getAttribute('href') || '').replace(/^#/, ''), body = D ? D : id && document.getElementById(id) || h.nextElementSibling || h.parentElement?.nextElementSibling; if (!body || body.contains(h) && !D) continue;
    const own = D ? [...D.children].filter(q => q !== h && !q.contains(h)) : [body], text = own.map(q => { const c = q.cloneNode(true); for (const x of c.querySelectorAll('script,style,svg')) x.remove(); for (const x of c.querySelectorAll('p,li,br,div,h3,h4,h5')) x.before('\n'); return c.textContent.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(); }).join('\n').trim(), closed = D ? !D.open : own.every(q => shut(q) || q.getBoundingClientRect().height < 6); if (!closed || text.length < 3 || text.length > 3000) continue;
    const leaf = own[0].querySelector('p,li,span,div') || own[0], s = getComputedStyle(leaf), key = 'f' + idOf(h); h.setAttribute('data-sb-fold', 1); T.fold = { t: text, size: Math.round(parseFloat(s.fontSize) * 10) / 10, color: hex(s.color), weight: +s.fontWeight || 400, lh: Math.round((parseFloat(s.lineHeight) / parseFloat(s.fontSize) || 1.5) * 100) / 100, w: Math.round(Math.max(T.w, g.x + g.w - T.x - 24)) }; T.fk = key; fold++; for (const e of list) if (e !== T && h.contains(NODE.get(e)) || e.type === 'box' && NODE.get(e) === h) e.fk = key;
  }
  for (const e of els) delete e.fx; return { keys };
}
{ const U = new Set(); for (const n of document.body.querySelectorAll('*')) for (const sd of [undefined, '::before', '::after']) { const c = getComputedStyle(n, sd), u = urlOf(c.backgroundImage); if (u && !(u in NAT) && /auto/.test(c.backgroundSize) && !(/^auto( auto)?$/.test(c.backgroundSize) && /\.svg|image\/svg/.test(u) && !/width=/.test(svgData(u)))) U.add(u); if (U.size > 60) break; }
  await Promise.race([new Promise(q => setTimeout(q, 2500)), Promise.all([...U].map(u => new Promise(q => { const i = new Image(); i.onload = () => { if (i.naturalWidth) NAT[u] = [i.naturalWidth, i.naturalHeight]; q(); }; i.onerror = q; i.src = u; })))]); }
// Подписи только для чтения вслух на странице не видны: на время разбора убираем.
const MUTE = [...document.body.querySelectorAll('span,b,em,i,small,strong,div,p,sup')].filter(n => { if (!n.textContent.trim()) return false; const c = getComputedStyle(n); if (!n.children.length && /inline/.test(c.display) && /^rgba\(.*, 0\)$/.test(c.color) && c.backgroundImage === 'none' && !/text/.test(c.webkitBackgroundClip || '') && getComputedStyle(n.parentElement).backgroundImage === 'none') return true; if (n.offsetWidth > 2 && n.offsetHeight > 2) return false; return /absolute|fixed/.test(c.position) && c.display !== 'none' && c.overflow !== 'visible'; }).map(n => { const v = n.style.getPropertyValue('display'), i = n.style.getPropertyPriority('display'); n.style.setProperty('display', 'none', 'important'); return [n, v, i]; });
walk(document.body);
for (const [n, v, i] of MUTE) if (v) n.style.setProperty('display', v, i); else n.style.removeProperty('display');
// Запасная копия буквы или кнопки ждёт за краем рамки: вторая такая же уже на виду, значит эту не берём.
for (let i = els.length; i--;) { const e = els[i]; if (e.out && els.some(q => q !== e && !q.out && q.type === e.type && (q.text || '') === (e.text || '') && Math.abs(q.x - e.x) < 3 && Math.abs(q.w - e.w) < 4 && Math.abs(q.y - e.y) < e.h * 1.3)) { NODE.delete(e); els.splice(i, 1); } } for (const e of els) delete e.out;
const LIFE = FIRST ? await life() : null;
els.sort((a, b) => { for (let i = 0; ; i++) { const p = a.z[i], q = b.z[i]; if (!p || !q) return (p ? 1 : 0) - (q ? 1 : 0); if (p[0] !== q[0] || p[1] !== q[1]) return p[0] - q[0] || p[1] - q[1]; } }); for (const e of els) delete e.z; // закреплённая шапка лежит поверх первого экрана

// Блоки страницы: спускаемся по обёрткам, пока внутри один большой ребёнок.
const H = Math.max(doc.scrollHeight, document.body.scrollHeight);
const kids = n => [...n.children].filter(c => { const r = c.getBoundingClientRect(), s = getComputedStyle(c); return r.height >= 40 && r.width > W * .5 && s.display !== 'none' && s.position !== 'fixed'; });
if (KEY.parts) return JSON.stringify({ sections: KEY.parts.map(n => { const r = n ? n.getBoundingClientRect() : { top: -scrollY, height: 1 }; return r.height > 1 || !n ? { y: Math.max(0, Math.round(r.top + scrollY)), bg: bgOf(n || document.body) } : null; }), els: els.map(e => { delete e.fx; return e; }), menu: MENU, H });
const parts = [];
let root = document.body;
for (let i = 0; i < 12; i++) {
  const k = kids(root), big = k.find(c => c.getBoundingClientRect().height > H * .85);
  if (!big) break;
  parts.push(...k.filter(c => c !== big)); root = big;
}
const collect = (n, d) => { for (const c of kids(n)) { if (c.getBoundingClientRect().height > 1600 && d < 5 && kids(c).length > 1) collect(c, d + 1); else parts.push(c); } };
collect(root, 0);
const nameOf = n => (n.querySelector('h1,h2,h3')?.innerText || { HEADER: 'Шапка', FOOTER: 'Подвал', NAV: 'Меню' }[n.tagName] || (n.id || n.getAttribute('aria-label') || '').replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase())).trim().split('\n')[0].slice(0, 40);
const tops = parts.map(n => ({ y: Math.max(0, box(n.getBoundingClientRect()).y), bg: bgOf(n), name: nameOf(n), n })).sort((a, b) => a.y - b.y).filter((s, i, a) => !i || s.y - a[i - 1].y >= 40);
if (tops.length && tops[0].y < 40) tops[0].y = 0; else tops.unshift({ y: 0, bg: bgOf(document.body), name: '', n: null });
const sections = tops.slice(0, 40).map((s, i, a) => ({ ...s, h: Math.round((a[i + 1]?.y ?? H) - s.y) })).filter(s => s.h > 0);
// Якоря страницы: в каком блоке лежит место, куда ведёт ссылка.
const anchors = {}; for (const e of els) if (e.link?.[0] === '#' && !(e.link in anchors)) { let t; try { t = document.getElementById(decodeURIComponent(e.link.slice(1))); } catch { } const y = t && box(t.getBoundingClientRect()).y; anchors[e.link] = t ? Math.max(0, sections.findIndex(s => y >= s.y - 2 && y < s.y + s.h - 2)) : -1; }
KEY.parts = sections.map(s => s.n); for (const s of sections) delete s.n;
const F = new Set(els.flatMap(e => [e.font, ...(e.rt || []).map(q => q.font)]).filter(Boolean)), text = els.map(e => e.text || '').join(''), inR = r => !r || r.split(',').some(q => { const m = /U\+([0-9a-f?]+)(?:-([0-9a-f]+))?/i.exec(q); if (!m) return false; const a = parseInt(m[1].replace(/\?/g, '0'), 16), b = parseInt(m[2] || m[1].replace(/\?/g, 'f'), 16); return [...text].some(c => c.trim() && c.codePointAt(0) >= a && c.codePointAt(0) <= b); });
const faces = CSS_ALL.faces.filter(f => F.has(f.family) && !f.paid && inR(f.range)).filter((f, i, l) => l.findIndex(q => q.src === f.src && q.weight === f.weight) === i).slice(0, 40);
return JSON.stringify({ sections, els, anchors, keys: LIFE.keys, faces, links: CSS_ALL.links, vars: CSS_ALL.vars, paid: [...new Set(CSS_ALL.faces.filter(f => f.paid && F.has(f.family)).map(f => f.family))] });
