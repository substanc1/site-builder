// Выполняется внутри страницы-примера: превращает её в плоский список слоёв.
// Одну страницу разбираем на трёх ширинах. Номер узла помогает узнать тот же элемент на другой ширине.
const KEY = window.__sb ||= { n: 0, m: new WeakMap(), parts: null }, idOf = n => { if (!KEY.m.has(n)) KEY.m.set(n, ++KEY.n); return KEY.m.get(n); };
let MENU = null;
const bgOf = n => { for (let q = n; q; q = q.parentElement) { const c = hex(getComputedStyle(q).backgroundColor); if (c && c[0] === '#') return c; } return '#ffffff'; };
const BURGER = /(^|[\s_-])(navbar-toggler|hamburger|burger|menu-(toggle|toggler|button|btn|icon|trigger)|(nav|mobile)-(toggle|toggler|trigger|button|btn))/i;
function burger(n, cs) {
  if (innerWidth > 1100 || MENU || !(BURGER.test((n.getAttribute('class') || '') + ' ' + n.id) || /^(A|BUTTON)$/.test(n.tagName) && /menu|меню|navigation/i.test(n.getAttribute('aria-label') || ''))) return false;
  const g = box(n.getBoundingClientRect()); if (cs.display === 'none' || cs.visibility === 'hidden' || g.w < 16 || g.h < 12 || g.w > 180 || g.h > 90 || g.y > 240) return false;
  const z = Math.max(36, Math.min(56, g.w, g.h)); MENU = { x: Math.round(g.w > z * 1.5 ? g.x + g.w - z : g.x + g.w / 2 - z / 2), y: Math.round(g.y + g.h / 2 - z / 2), w: z, h: z, bg: bgOf(n), ink: hex(cs.color) }; return true;
}
let Z = 0, OP = 1; // порядок слоёв и прозрачность родителей
const W = innerWidth, els = [], doc = document.documentElement, MAX = 700;
const hex = c => {
  const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+%?))?\)/.exec(c || '');
  if (!m) return c && c !== 'transparent' && !/^rgba?\(/.test(c) ? c : '';
  const a = m[4] == null ? 1 : parseFloat(m[4]) / (/%/.test(m[4]) ? 100 : 1);
  if (a < .03) return '';
  return a > .98 ? '#' + [1, 2, 3].map(i => Math.round(m[i]).toString(16).padStart(2, '0')).join('') : `rgba(${m[1]},${m[2]},${m[3]},${a})`;
};
const box = r => ({ x: Math.round(r.left + scrollX), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) });
const INLINE = /^(A|B|BR|EM|I|SPAN|STRONG|U|SMALL|MARK|SUP|SUB|TIME|LABEL|FONT|WBR|CODE)$/;
const fam = s => /monospace/.test(s) ? 'Menlo' : /(^|[\s,])serif\s*$/.test(s) ? 'Georgia' : s.split(',')[0].replace(/["']/g, '').trim().replace(/^(-apple-system|BlinkMacSystemFont|ui-sans-serif|sans-serif)$/, 'system-ui');
const lk = n => { const a = n.closest('a[href]'); if (!a) return ''; if (a.hash.length > 1 && a.href.split('#')[0] === location.href.split('#')[0]) return a.hash; return /^(https?|mailto|tel):/.test(a.href) ? a.href : ''; };
const radius = (cs, w) => { const v = cs.borderTopLeftRadius; return Math.min(999, /%/.test(v) ? parseFloat(v) * w / 100 : parseFloat(v) || 0); };
const textStyle = cs => {
  const fs = parseFloat(cs.fontSize);
  return { size: Math.round(fs * 10) / 10, weight: +cs.fontWeight || 400, lh: cs.lineHeight === 'normal' ? 1.25 : Math.round(parseFloat(cs.lineHeight) / fs * 100) / 100, ls: Math.round((parseFloat(cs.letterSpacing) || 0) / fs * 1000) / 1000, color: hex(cs.color), font: fam(cs.fontFamily), align: { center: 'center', right: 'right', end: 'right' }[cs.textAlign] || 'left', it: cs.fontStyle === 'italic' ? 1 : undefined };
};
const cased = (t, cs) => cs.textTransform === 'uppercase' ? t.toUpperCase() : t;
const edge = cs => { const w = parseFloat(cs.borderTopWidth) || 0, c = hex(cs.borderTopColor); return w && c && parseFloat(cs.borderLeftWidth) === w ? { bw: w, bc: c } : {}; };
const shadowOf = v => { if (!v || v === 'none') return ''; const m = /^(rgba?\([^)]*\)) (.*)$/.exec(v.split(/,(?![^(]*\))/)[0]); return m ? `${m[2]} ${m[1]}` : ''; };

function svgOf(n, cs) {
  if (n.querySelector('foreignObject,script')) return '';
  const c = n.cloneNode(true), a = [n, ...n.querySelectorAll('*')], b = [c, ...c.querySelectorAll('*')];
  a.forEach((q, i) => {
    const s = getComputedStyle(q);
    if (/^(path|circle|rect|polygon|polyline|line|ellipse|text)$/i.test(q.tagName)) { b[i].setAttribute('fill', s.fill); b[i].setAttribute('stroke', s.stroke); b[i].setAttribute('stroke-width', s.strokeWidth); }
    b[i].removeAttribute('style'); b[i].removeAttribute('class');
    for (const at of [...b[i].attributes]) if (/^on/i.test(at.name)) b[i].removeAttribute(at.name);
  });
  // Иконки из общего спрайта вставляем внутрь, иначе ссылка на них оборвётся.
  for (const u of c.querySelectorAll('use')) {
    const id = u.getAttribute('href') || u.getAttribute('xlink:href') || '', sym = id[0] === '#' && document.getElementById(id.slice(1));
    if (!sym) return '';
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), s = getComputedStyle(n);
    g.setAttribute('fill', s.fill); g.setAttribute('stroke', s.stroke);
    for (const k of sym.tagName.toLowerCase() === 'symbol' ? sym.childNodes : [sym]) g.append(k.cloneNode(true));
    if (!c.getAttribute('viewBox') && sym.getAttribute('viewBox')) c.setAttribute('viewBox', sym.getAttribute('viewBox'));
    u.replaceWith(g);
  }
  const r = n.getBoundingClientRect();
  c.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (!c.getAttribute('viewBox')) c.setAttribute('viewBox', `0 0 ${r.width} ${r.height}`);
  c.setAttribute('width', r.width); c.setAttribute('height', r.height); c.style.color = cs.color;
  const t = new XMLSerializer().serializeToString(c);
  return t.length < 60000 ? t : '';
}
// Значок из шрифта рисуем картинкой: сам шрифт на готовый сайт не попадёт.
function glyph(ch, cs, g) {
  const fs = parseFloat(cs.fontSize) || 16, k = 4, w = Math.max(g.w, fs), h = Math.max(g.h, fs), c = document.createElement('canvas'), x = c.getContext('2d'); if (w * h > 160000) return null;
  c.width = Math.ceil(w * k); c.height = Math.ceil(h * k); x.scale(k, k); x.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`; x.fillStyle = cs.color; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const m = x.measureText(ch), a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent, l = m.actualBoundingBoxLeft, r = m.actualBoundingBoxRight; if (!(a + d > 1)) return null;
  x.fillText(ch, w / 2 + (l - r) / 2, h / 2 + (a - d) / 2); return { x: Math.round(g.x + (g.w - w) / 2), y: Math.round(g.y + (g.h - h) / 2), w: Math.round(w), h: Math.round(h), src: c.toDataURL('image/png') };
}
// Псевдоэлементы: значки, затемнения фото и декоративные плашки.
function pseudo(n, cs, g, side) {
  const p = getComputedStyle(n, side), t = p.content; if (!t || t === 'none' || t === 'normal' || p.display === 'none' || +p.opacity < .05) return;
  const ch = (/^"([\s\S]*)"$/.exec(t) || [])[1] || '';
  if ([...ch].length === 1 && ch.codePointAt(0) > 0x2000) { const q = glyph(ch, p, g.w >= 2 && g.h >= 2 ? g : { ...g, w: parseFloat(p.fontSize), h: parseFloat(p.fontSize) }); if (q) els.push({ type: 'image', ...q, fit: 'contain', name: 'Значок', link: lk(n) }); return; }
  const w = parseFloat(p.width), h = parseFloat(p.height), url = /url\("?([^")]+)"?\)/.exec(p.backgroundImage), grad = /^(linear|radial)-gradient/.test(p.backgroundImage) ? p.backgroundImage : '', col = hex(p.backgroundColor);
  if (ch || !(w > 1 && h > .9) || !(url || grad || col) || p.position !== 'absolute') return;
  let c = n; while (c !== document.body && getComputedStyle(c).position === 'static') c = c.parentElement; const o = box(c.getBoundingClientRect()), tm = /^matrix\(([^)]+)\)/.exec(p.transform), mv = tm ? tm[1].split(',').map(Number) : [1, 0, 0, 1, 0, 0]; if (Math.abs(mv[1]) > .01) return;
  const q = { x: Math.round(o.x + (parseFloat(p.left) || 0) + mv[4]), y: Math.round(o.y + (parseFloat(p.top) || 0) + mv[5]), w: Math.round(w), h: Math.max(1, Math.round(h)), radius: radius(p, w), op: OP * +p.opacity < .99 ? Math.round(OP * p.opacity * 100) : undefined };
  els.push(url ? { type: 'image', ...q, src: new URL(url[1], location.href).href, fit: 'cover' } : { type: 'box', ...q, bg: grad || col });
}
function walk(n) {
  if (els.length >= MAX || n.nodeType !== 1) return;
  const cs = getComputedStyle(n), z0 = Z, o0 = OP, from = els.length, z = /fixed|sticky/.test(cs.position) ? 1000 : cs.position !== 'static' ? +cs.zIndex || 0 : 0;
  if (burger(n, cs)) return;
  if (!Z && z > 0) Z = z; OP *= +cs.opacity;
  walk1(n); let j = 0; for (const e of els.slice(from)) { e.k ??= idOf(n) + ':' + e.type + j++; e.z ??= Z; e.op ??= OP < .99 ? Math.round(OP * 100) : undefined; }
  Z = z0; OP = o0;
}
function walk1(n) {
  if (els.length >= MAX || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|IFRAME|HEAD)$/.test(n.tagName)) return;
  const cs = getComputedStyle(n);
  if (cs.display === 'none' || +cs.opacity < .05) return;
  const g = box(n.getBoundingClientRect()), seen = cs.visibility !== 'hidden' && g.w >= 2 && g.h >= 1 && g.x < W - 2 && g.x + g.w > 2 && g.y + g.h > 0;
  if (cs.display !== 'contents' && cs.overflow !== 'visible' && (g.w < 2 || g.h < 2)) return;
  if (cs.position === 'fixed' && g.y > 100) return; // всплывающие баннеры и чаты
  if (seen) {
    if (n.tagName === 'IMG') { const s = n.currentSrc || n.src; if (s) els.push({ type: 'image', ...g, src: s, alt: n.alt || '', fit: cs.objectFit === 'contain' ? 'contain' : 'cover', radius: radius(cs, g.w), ...edge(cs), link: lk(n) }); return; }
    if (n.tagName.toLowerCase() === 'svg') { const s = svgOf(n, cs); if (s) els.push({ type: 'image', ...g, svg: s, fit: 'contain', link: lk(n) }); return; }
    if (n.tagName === 'VIDEO') { if (n.poster) els.push({ type: 'image', ...g, src: n.poster, fit: 'cover', radius: radius(cs, g.w) }); return; }
    const img = cs.backgroundImage, url = /url\("?([^")]+)"?\)/.exec(img), grad = /^(linear|radial)-gradient/.test(img) && !url ? img : '', col = hex(cs.backgroundColor), bg = grad ? grad + (col ? ', ' + col : '') : col;
    const bw = parseFloat(cs.borderTopWidth) || 0, all = bw && parseFloat(cs.borderLeftWidth) === bw && hex(cs.borderTopColor);
    const inline = [...n.children].every(c => INLINE.test(c.tagName) && getComputedStyle(c).display.startsWith('inline')), own = [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim());
    if (/^(A|BUTTON)$/.test(n.tagName) && (bg || all) && inline && n.innerText.trim() && g.h < 110) {
      els.push({ type: 'button', ...g, text: cased(n.innerText.trim().replace(/\s+/g, ' '), cs), ...textStyle(cs), align: 'center', bg, radius: radius(cs, g.w), bw: all ? bw : 0, bc: all || '', link: lk(n) });
      return;
    }
    if (n !== document.body) {
      if (url) {
        els.push({ type: 'image', ...g, src: new URL(url[1], location.href).href, fit: 'cover', radius: radius(cs, g.w) });
        const veil = img.split(/,\s*(?=(?:linear|radial)-gradient|url)/), at = veil.findIndex(q => /^url/.test(q)); // затемнение поверх фото
        for (const q of veil.slice(0, at).reverse()) els.push({ type: 'box', ...g, bg: q, radius: radius(cs, g.w) });
      }
      else if (bg || all) els.push({ type: 'box', ...g, bg, radius: radius(cs, g.w), bw: all ? bw : 0, bc: all || '', shadow: shadowOf(cs.boxShadow) });
    }
    if (!all && !/inline/.test(cs.display)) for (const [side, y] of [['Top', g.y], ['Bottom', g.y + g.h]]) {
      const t = parseFloat(cs[`border${side}Width`]) || 0, c = hex(cs[`border${side}Color`]);
      if (t && c && g.w > 20) els.push({ type: 'box', x: g.x, y: side === 'Top' ? y : Math.round(y - t), w: g.w, h: Math.max(1, Math.round(t)), bg: c });
    }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)) {
      const txt = n.tagName === 'SELECT' ? n.selectedOptions[0]?.text : n.value || n.placeholder; if (!txt || /^(hidden|checkbox|radio|range|color|file|password)$/.test(n.type)) return;
      const s = textStyle(cs), ph = getComputedStyle(n, '::placeholder'), pc = n.value ? '' : hex(ph.color), lh = Math.round(s.size * 1.4), area = n.tagName === 'TEXTAREA', pl = parseFloat(cs.paddingLeft) || 0; if (!n.value && n.tagName !== 'SELECT' && (!pc || +ph.opacity < .05)) return; if (/^(submit|button)$/.test(n.type)) { els.pop(); els.push({ type: 'button', ...g, text: txt, ...s, align: 'center', bg, radius: radius(cs, g.w), bw: all ? bw : 0, bc: all || '' }); return; }
      els.push({ type: 'text', x: Math.round(g.x + pl), y: Math.round(area ? g.y + (parseFloat(cs.paddingTop) || 0) : g.y + (g.h - lh) / 2), w: Math.round(g.w - pl * 2), h: lh, rows: 1, text: txt, ...s, lh: 1.4, weight: n.value ? s.weight : +ph.fontWeight || s.weight, color: pc || s.color }); return;
    }
    pseudo(n, cs, g, '::before');
    if (own && inline) {
      const range = document.createRange(); range.selectNodeContents(n);
      const t = box(range.getBoundingClientRect()), s = textStyle(cs), txt = n.innerText.trim(), pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0;
      if (txt && t.w > 1) {
        const wide = s.align !== 'left' && !/inline/.test(cs.display), lh = s.lh * s.size, rows = Math.max(1, Math.round(t.h / lh));
        els.push({ type: 'text', x: Math.round(wide ? g.x + pl : t.x), y: Math.round(t.y - Math.max(0, lh - t.h / rows) / 2), w: Math.ceil(wide ? g.w - pl - pr : t.w + Math.max(4, t.w * .03)), h: t.h, rows, text: cased(txt, cs), ...s, link: lk(n), tag: /^H[1-3]$/.test(n.tagName) ? n.tagName.toLowerCase() : '' });
      }
      return;
    }
    for (const c of n.childNodes) if (c.nodeType === 3 && c.data.trim()) {
      const range = document.createRange(); range.selectNodeContents(c);
      const t = box(range.getBoundingClientRect());
      if (t.w > 1) els.push({ type: 'text', ...t, w: Math.ceil(t.w * 1.03 + 4), rows: Math.max(1, Math.round(t.h / (parseFloat(cs.fontSize) * 1.4))), text: cased(c.data.trim().replace(/\s+/g, ' '), cs), ...textStyle(cs), link: lk(n) });
    }
  }
  for (const c of (n.shadowRoot || n).children) walk(c);
  if (seen) pseudo(n, cs, g, '::after');
}
walk(document.body);
els.sort((a, b) => a.z - b.z); for (const e of els) delete e.z; // закреплённая шапка лежит поверх первого экрана

// Блоки страницы: спускаемся по обёрткам, пока внутри один большой ребёнок.
const H = Math.max(doc.scrollHeight, document.body.scrollHeight);
const kids = n => [...n.children].filter(c => { const r = c.getBoundingClientRect(), s = getComputedStyle(c); return r.height >= 40 && r.width > W * .5 && s.display !== 'none' && s.position !== 'fixed'; });
if (KEY.parts) return JSON.stringify({ sections: KEY.parts.map(n => { const r = n ? n.getBoundingClientRect() : { top: -scrollY, height: 1 }; return r.height > 1 || !n ? { y: Math.max(0, Math.round(r.top + scrollY)), bg: bgOf(n || document.body) } : null; }), els, menu: MENU, H });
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
return JSON.stringify({ sections, els, anchors });
