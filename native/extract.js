// Выполняется внутри страницы-примера: превращает её в плоский список слоёв.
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
const lk = n => { const a = n.closest('a[href]'); return a && /^(https?|mailto|tel):/.test(a.href) ? a.href : ''; };
const radius = (cs, w) => { const v = cs.borderTopLeftRadius; return Math.min(999, /%/.test(v) ? parseFloat(v) * w / 100 : parseFloat(v) || 0); };
const textStyle = cs => {
  const fs = parseFloat(cs.fontSize);
  return { size: Math.round(fs * 10) / 10, weight: +cs.fontWeight || 400, lh: cs.lineHeight === 'normal' ? 1.25 : Math.round(parseFloat(cs.lineHeight) / fs * 100) / 100, ls: Math.round((parseFloat(cs.letterSpacing) || 0) / fs * 1000) / 1000, color: hex(cs.color), font: fam(cs.fontFamily), align: { center: 'center', right: 'right', end: 'right' }[cs.textAlign] || 'left' };
};
const cased = (t, cs) => cs.textTransform === 'uppercase' ? t.toUpperCase() : t;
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
function walk(n) {
  if (els.length >= MAX || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|IFRAME|HEAD)$/.test(n.tagName)) return;
  const cs = getComputedStyle(n);
  if (cs.display === 'none' || +cs.opacity < .05) return;
  const g = box(n.getBoundingClientRect()), seen = cs.visibility !== 'hidden' && g.w >= 2 && g.h >= 1 && g.x < W - 2 && g.x + g.w > 2 && g.y + g.h > 0;
  if (cs.display !== 'contents' && cs.overflow !== 'visible' && (g.w < 2 || g.h < 2)) return;
  if (cs.position === 'fixed' && g.y > 100) return; // всплывающие баннеры и чаты
  if (seen) {
    if (n.tagName === 'IMG') { const s = n.currentSrc || n.src; if (s) els.push({ type: 'image', ...g, src: s, alt: n.alt || '', fit: cs.objectFit === 'contain' ? 'contain' : 'cover', radius: radius(cs, g.w), link: lk(n) }); return; }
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
      if (url) els.push({ type: 'image', ...g, src: new URL(url[1], location.href).href, fit: 'cover', radius: radius(cs, g.w) });
      else if (bg || all) els.push({ type: 'box', ...g, bg, radius: radius(cs, g.w), bw: all ? bw : 0, bc: all || '', shadow: shadowOf(cs.boxShadow) });
    }
    if (!all && !/inline/.test(cs.display)) for (const [side, y] of [['Top', g.y], ['Bottom', g.y + g.h]]) {
      const t = parseFloat(cs[`border${side}Width`]) || 0, c = hex(cs[`border${side}Color`]);
      if (t && c && g.w > 20) els.push({ type: 'box', x: g.x, y: side === 'Top' ? y : Math.round(y - t), w: g.w, h: Math.max(1, Math.round(t)), bg: c });
    }
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)) return;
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
}
walk(document.body);

// Блоки страницы: спускаемся по обёрткам, пока внутри один большой ребёнок.
const H = Math.max(doc.scrollHeight, document.body.scrollHeight);
const kids = n => [...n.children].filter(c => { const r = c.getBoundingClientRect(), s = getComputedStyle(c); return r.height >= 40 && r.width > W * .5 && s.display !== 'none' && s.position !== 'fixed'; });
const parts = [];
let root = document.body;
for (let i = 0; i < 12; i++) {
  const k = kids(root), big = k.find(c => c.getBoundingClientRect().height > H * .85);
  if (!big) break;
  parts.push(...k.filter(c => c !== big)); root = big;
}
const collect = (n, d) => { for (const c of kids(n)) { if (c.getBoundingClientRect().height > 1600 && d < 5 && kids(c).length > 1) collect(c, d + 1); else parts.push(c); } };
collect(root, 0);
const bgOf = n => { for (let q = n; q; q = q.parentElement) { const c = hex(getComputedStyle(q).backgroundColor); if (c && c[0] === '#') return c; } return '#ffffff'; };
const nameOf = n => (n.querySelector('h1,h2,h3')?.innerText || { HEADER: 'Шапка', FOOTER: 'Подвал', NAV: 'Меню' }[n.tagName] || '').trim().split('\n')[0].slice(0, 40);
const tops = parts.map(n => ({ y: Math.max(0, box(n.getBoundingClientRect()).y), bg: bgOf(n), name: nameOf(n) })).sort((a, b) => a.y - b.y).filter((s, i, a) => !i || s.y - a[i - 1].y >= 40);
if (tops.length && tops[0].y < 40) tops[0].y = 0; else tops.unshift({ y: 0, bg: bgOf(document.body), name: '' });
const sections = tops.slice(0, 40).map((s, i, a) => ({ ...s, h: Math.round((a[i + 1]?.y ?? H) - s.y) })).filter(s => s.h > 0);
return JSON.stringify({ sections, els });
