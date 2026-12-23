// Модель сайта, стили, анимации и раскладка для телефона. Общая часть редактора и экспорта.
'use strict';
const PAGE = { d: 1440, t: 834, m: 390 };              // ширина макета
const SIDE = { d: 120, t: 40, m: 20 };                 // поля контентной области
const VIEWS = { d: 'Компьютер', t: 'Планшет', m: 'Телефон' };
const ON = { d: 'на компьютере', t: 'на планшете', m: 'на телефоне' };
// Диапазоны не пересекаются: у каждого устройства свой полный набор стилей.
const MEDIA = { d: '(min-width:1101px)', t: '(min-width:701px) and (max-width:1100.98px)', m: '(max-width:700.98px)' };

// Правки для отдельного устройства лежат в o: { t: {...}, m: {...} }, всё остальное общее.
const GEO = ['x', 'y', 'w', 'h'], LOCAL = [...GEO, 'size'];
const over = (e, v) => e.o?.[v] || {};
const own = (e, v) => { e.o ||= {}; return e.o[v] ||= {}; };
const eff = (e, v) => ({ ...e, ...over(e, v) });
const shown = (e, v) => !e.hidden && !over(e, v).hide;
// Проекты первой версии хранили телефон в m и mh.
function migrate(p) {
  for (const s of [...p.sections, ...(p.presets || []).map(q => q.section || q)]) {
    if (s.mh) { own(s, 'm').h = s.mh; delete s.mh; }
    for (const e of s.els || []) { if (e.m && typeof e.m === 'object') e.o = { ...e.o, m: { ...e.m } }; delete e.m; }
  }
}
const uid = () => 'e' + Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const r1 = n => Math.round(n * 10) / 10;

const THEMES = {
  'Графит': { bg: '#ffffff', soft: '#f3f2ee', ink: '#17171a', accent: '#0c6b52' },
  'Ночь': { bg: '#0e1116', soft: '#181d26', ink: '#eef1f5', accent: '#c6f04d' },
  'Глина': { bg: '#fbf6ef', soft: '#f1e6d8', ink: '#2a1d17', accent: '#a8401c' },
  'Лаванда': { bg: '#fbfaff', soft: '#ece7fb', ink: '#1e1936', accent: '#5a3fd0' },
  'Лимон': { bg: '#fffdf3', soft: '#fbf1b4', ink: '#1a1a12', accent: '#f2c200' }
};
const FONTS = ['system-ui', 'Helvetica Neue', 'Avenir Next', 'Arial', 'Verdana', 'Trebuchet MS', 'Georgia', 'Times New Roman', 'Courier New'];

function newProject() {
  return { v: 1, name: 'Новый сайт', theme: { ...THEMES['Графит'] }, font: 'system-ui', sections: [], assets: {}, anims: [], presets: [], refs: [], admin: { system: '', notes: '' } };
}
let P = newProject();

// Значения из файлов проекта попадают в CSS, поэтому всё лишнее вырезаем.
const cv = v => String(v ?? '').replace(/[<>{};"\\]/g, '').replace(/url\s*\(/gi, '').replace(/\/\*/g, '');
const num = (v, d = 0) => Number.isFinite(+v) ? +v : d;
const color = v => { v = String(v ?? ''); return v === '@on' ? onAccent() : v[0] === '@' ? cv(P.theme[v.slice(1)] || '#000') : cv(v); };
const href = v => { v = String(v ?? '').trim(); return /^(https?:|mailto:|tel:|#|\/|\.\/)/i.test(v) ? v : v && !/^[a-z][a-z0-9+.-]*:/i.test(v) ? 'https://' + v : ''; };
const fontCss = f => { f = cv(f || P.font).replace(/'/g, ''); return f === 'system-ui' ? "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif" : `'${f}',system-ui,sans-serif`; };

const ANIMS = {
  'fade': ['Появление', 'from{opacity:0}'],
  'rise': ['Снизу вверх', 'from{opacity:0;transform:translateY(60px)}'],
  'drop': ['Сверху вниз', 'from{opacity:0;transform:translateY(-60px)}'],
  'from-left': ['Слева', 'from{opacity:0;transform:translateX(-90px)}'],
  'from-right': ['Справа', 'from{opacity:0;transform:translateX(90px)}'],
  'zoom': ['Увеличение', 'from{opacity:0;transform:scale(.8)}'],
  'blur': ['Из размытия', 'from{opacity:0;filter:blur(18px)}'],
  'flip': ['Переворот', 'from{opacity:0;transform:perspective(900px) rotateX(70deg)}'],
  'wipe': ['Шторка', 'from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}'],
  'float': ['Парение', '0%,100%{transform:translateY(0)}50%{transform:translateY(-16px)}'],
  'pulse': ['Пульс', '0%,100%{transform:scale(1)}50%{transform:scale(1.06)}'],
  'spin': ['Вращение', 'to{transform:rotate(360deg)}'],
  'sway': ['Покачивание', '0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}']
};
const LOOPS = ['float', 'pulse', 'spin', 'sway'];
const TRIGGERS = { scroll: 'При прокрутке', load: 'При загрузке', hover: 'При наведении', loop: 'Постоянно' };
const EASES = { 'cubic-bezier(.2,.7,.2,1)': 'Мягко', 'ease-in-out': 'Плавно', 'linear': 'Равномерно', 'cubic-bezier(.3,1.6,.5,1)': 'С отскоком' };

// Из загруженного CSS берём только блоки @keyframes: остальное могло бы сломать страницу.
function parseKeyframes(css) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out = {}, re = /@(-webkit-)?keyframes\s+["']?([\w-]+)["']?\s*\{/g;
  let m;
  while ((m = re.exec(css))) {
    let depth = 1, i = re.lastIndex;
    while (i < css.length && depth) { if (css[i] === '{') depth++; else if (css[i] === '}') depth--; i++; }
    if (depth) break;
    const body = css.slice(re.lastIndex, i - 1).replace(/</g, '').replace(/url\s*\([^)]*\)/gi, 'none').trim();
    if (!m[1] || !out[m[2]]) out[m[2]] = body;
    re.lastIndex = i;
  }
  return out;
}
const animBody = n => ANIMS[n]?.[1] ?? P.anims.find(a => a.name === n)?.body;
const animLabel = n => ANIMS[n]?.[0] ?? n;
const keyframes = names => [...names].filter(animBody).map(n => `@keyframes sb-${cv(n)}{${animBody(n)}}`).join('\n');
const animValue = e => `sb-${cv(e.an)} ${num(e.ad, .8)}s ${cv(e.ae || 'cubic-bezier(.2,.7,.2,1)')} ${num(e.adl)}s ${e.at === 'loop' ? 'infinite' : 'both'}`;

const SHADOWS = { '': 'Нет', '0 2px 8px rgba(0,0,0,.12)': 'Лёгкая', '0 14px 40px rgba(0,0,0,.16)': 'Мягкая', '0 30px 80px rgba(0,0,0,.3)': 'Глубокая' };
const TYPES = { text: 'Текст', button: 'Кнопка', image: 'Картинка', box: 'Фигура', video: 'Видео', form: 'Форма', html: 'HTML', lottie: 'Lottie' };

const bleeds = (g, view) => g.x <= 0 && g.x + g.w >= PAGE[view];

function outerCss(e, g, u, view, web) {
  const full = web && bleeds(g, view);
  return `left:${full ? 'calc(50% - 50vw)' : u(g.x)};top:${u(g.y)};width:${full ? '100vw' : u(g.w)};height:${e.type === 'text' ? 'auto' : u(g.h)};${web && e.type === 'text' && !e.rot ? `min-height:${u(g.h)};` : ''}` +
    (e.rot ? `rotate:${num(e.rot)}deg;` : '') + (num(e.op, 100) !== 100 ? `opacity:${num(e.op, 100) / 100};` : '');
}
// Фигурная рамка картинки: контур из макета растягивается вместе с элементом.
function maskCss(m) {
  if (!m || !/^[\d\s.,eE+\-MmLlHhVvCcSsQqTtAaZz]+$/.test(m.d || '')) return '';
  const v = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${num(m.w, 1)} ${num(m.h, 1)}' preserveAspectRatio='none'><path fill-rule='evenodd' d='${m.d}'/></svg>`).replace(/'/g, '%27')}") 0 0/100% 100% no-repeat`;
  return `-webkit-mask:${v};mask:${v};`;
}
function innerCss(e, g, u) {
  let s = `border-radius:${e.rr ? e.rr.slice(0, 4).map(r => u(num(r))).join(' ') : u(num(e.radius))};` + maskCss(e.mask);
  if (e.bg) s += `background:${color(e.bg)};`;
  if (e.bw) s += `border:${u(num(e.bw))} solid ${color(e.bc || '@ink')};`;
  if (e.shadow) s += `box-shadow:${cv(e.shadow)};`;
  if (['text', 'button', 'form'].includes(e.type))
    s += `color:${color(e.color || '@ink')};font-family:${fontCss(e.font)};font-size:${u(g.size ?? e.size ?? 18)};font-weight:${num(e.weight, 400)};line-height:${num(e.lh, 1.4)};letter-spacing:${num(e.ls)}em;text-align:${cv(e.align || 'left')};` + (e.it ? 'font-style:italic;' : '') + (e.up ? 'text-transform:uppercase;' : '') + (e.ul ? 'text-decoration:underline;' : '');
  return s;
}
// Содержимое элемента. src(assetId) возвращает адрес файла: blob в редакторе, путь или data: в экспорте.
function content(e, src, live) {
  const a = e.asset && P.assets[e.asset];
  const fit = `style="object-fit:${cv(e.fit || 'cover')}${e.fx != null || e.fy != null ? `;object-position:${num(e.fx, 50)}% ${num(e.fy, 50)}%` : ''}"`;
  switch (e.type) {
    case 'text': return esc(e.text);
    case 'button': return `<span>${esc(e.text)}</span>`;
    case 'image': return a ? `<img src="${src(e.asset)}" alt="${esc(e.alt || '')}" ${fit} draggable="false">` : `<div class="ph">${live || e.w < 180 ? '' : 'Перетащите картинку сюда'}</div>`;
    case 'video': return a ? `<video src="${src(e.asset)}" ${fit} muted loop playsinline ${live ? 'autoplay' : 'preload="metadata"'}></video>` : '<div class="ph">Видео</div>';
    case 'lottie': return `<div class="ph" data-lottie="${a ? src(e.asset) : ''}">${live === true ? '' : 'Lottie: ' + esc(a?.name || '')}</div>`;
    case 'html': return `<iframe sandbox="allow-scripts" title="${esc(e.name || 'HTML')}" srcdoc="${esc(e.html || '')}"></iframe>`;
    case 'form': return `<form onsubmit="return false">${String(e.fields || '').split('\n').filter(Boolean).map((f, i) => `<input name="field${i + 1}" placeholder="${esc(f)}" aria-label="${esc(f)}"${live ? '' : ' tabindex="-1"'}>`).join('')}<button style="background:${color('@accent')};color:${onAccent()}">${esc(e.text || 'Отправить')}</button></form>`;
  }
  return '';
}
function onAccent() {
  const m = /^#(..)(..)(..)/.exec(P.theme.accent); if (!m) return '#fff';
  const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b > .3 ? '#111111' : '#ffffff';
}
// Стили содержимого, одинаковые в редакторе и на готовом сайте.
const BURGER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
const menuInk = (s, m) => m.ink ? color(m.ink) : color(s.els.find(e => e.id === m.ids[0]).color || '@ink');
const BASE_CSS = `.mb{position:absolute;display:grid;place-items:center;padding:0;border:0;background:none;cursor:pointer}.mb svg{width:62%;height:62%}
.e{position:absolute;box-sizing:border-box}.e>.i{display:block;width:100%;height:100%;box-sizing:border-box;overflow:hidden;text-decoration:none}
.e.t-text>.i{white-space:pre-wrap;overflow-wrap:break-word;overflow:visible;height:auto}
.e.t-button>.i{display:flex;align-items:center;justify-content:center;text-align:center;border:0;padding:0;white-space:nowrap}
.e img,.e video,.e iframe{display:block;width:100%;height:100%;border:0}
.e form{display:flex;flex-direction:column;gap:12px;height:100%}.e form input{flex:1;min-height:0;width:100%;box-sizing:border-box;padding:0 16px;border:1px solid rgba(128,128,128,.45);border-radius:8px;font:inherit;background:#fff;color:#15191c}
.e form button{flex:1;min-height:0;border:0;border-radius:8px;font:inherit;font-weight:600;cursor:pointer}`;

// ——— Измерение текста ———
function textHeight(e, g) {
  const d = document.getElementById('measure');
  d.style.cssText = innerCss(e, g, n => n + 'px') + `position:absolute;visibility:hidden;left:-9999px;top:0;box-sizing:border-box;white-space:pre-wrap;overflow-wrap:break-word;width:${g.w}px`;
  d.textContent = (e.text || ' ') + (/\n$/.test(e.text || '') ? ' ' : '');
  return Math.ceil(d.getBoundingClientRect().height);
}
const fitText = e => { if (e.type === 'text') e.h = textHeight(e, e); };

// ——— Раскладка блока на устройстве ———
// Сначала авторасстановка: карточки остаются целыми, колонки сужаются или встают друг под друга.
// После первой ручной правки места всех элементов блока закрепляются (baked) и сами больше не двигаются.
function cut(list, pos, size) {
  const s = [...list].sort((a, b) => a[pos] - b[pos]), out = [];
  let end = -Infinity, start = -Infinity;
  for (const e of s) {
    if (e[pos] >= end - 2 && e[pos] > start + .5) { out.push([e]); start = e[pos]; } else out[out.length - 1].push(e);
    end = Math.max(end, e[pos] + e[size]);
  }
  return out;
}
const span = l => { const a = Math.min(...l.map(e => e.x)), b = Math.max(...l.map(e => e.x + e.w)); return [a, b - a]; };
const textWidth = e => { const d = document.getElementById('measure'); d.style.cssText = innerCss(e, e, n => n + 'px') + 'position:absolute;visibility:hidden;left:-9999px;top:0;white-space:pre;width:max-content'; d.textContent = e.text || ' '; return Math.ceil(d.getBoundingClientRect().width) + 2; };

function layout(sec, v) {
  if (v === 'd') return { h: sec.h, map: Object.fromEntries(sec.els.map(e => [e.id, { x: e.x, y: e.y, w: e.w, h: e.h, size: e.size, hide: !shown(e, 'd') }])) };
  const W = PAGE[v], PAD = SIDE[v], GAP = v === 't' ? 24 : 18, tab = v === 't', map = {}, so = over(sec, v);
  const live = sec.els.filter(e => shown(e, v)), placed = so.baked ? live.filter(e => over(e, v).x != null) : [], list = live.filter(e => !placed.includes(e));
  const kids = new Map(list.map(e => [e.id, []])), root = [], area = e => e.w * e.h;
  list.forEach((e, i) => {
    let best = null;
    for (let j = 0; j < i; j++) {
      const b = list[j], cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      if (['box', 'image', 'video'].includes(b.type) && area(b) > area(e) * 1.05 && cx > b.x && cx < b.x + b.w && cy > b.y && cy < b.y + b.h && (!best || area(b) < area(best))) best = b;
    }
    (best ? kids.get(best.id) : root).push(e);
  });
  const fs = s => tab ? (s > 30 ? Math.round(clamp(s * .78, 28, 64)) : Math.max(15, s)) : s > 30 ? Math.round(clamp(s * .6, 28, 42)) : Math.max(14, s);
  // По центру встаёт и то, что стояло в центрированном ряду, даже если соседа на этом устройстве скрыли.
  const xFor = (e, w, x, avail, par) => {
    const mid = par ? par.x + par.w / 2 : PAGE.d / 2, near = c => Math.abs(c - mid) < 12;
    const row = sec.els.filter(q => q.type === e.type && q.y < e.y + e.h && q.y + q.h > e.y && (!par || (q.x >= par.x && q.x + q.w <= par.x + par.w))), [l, rw] = span(row);
    return near(e.x + e.w / 2) || (e.type === 'button' && near(l + rw / 2)) ? x + (avail - w) / 2 : x;
  };
  const height = (e, g) => textHeight({ ...eff(e, v) }, { ...g, size: over(e, v).size ?? g.size });
  function put(e, x, y, w, par) {
    const ks = kids.get(e.id), full = bleeds(e, 'd');
    let g;
    if (e.type === 'text') { const nw = tab ? Math.min(e.w, w) : w; g = { x: tab ? xFor(e, nw, x, w, par) : x, y, w: nw, size: fs(e.size ?? 18) }; g.h = height(e, g); }
    else if (ks.length) {
      const bx = full ? 0 : x, bw = full ? W : w, p = full ? PAD : tab ? 24 : 20;
      g = { x: bx, y, w: bw }; g.h = flow(ks, bx + p, y + (full && tab ? 48 : 24), bw - p * 2, e) + (full && tab ? 48 : 24) - GAP - y;
    } else if (full) g = { x: 0, y, w: W, h: Math.min(e.h, tab ? 560 : 420) };
    else if (e.type === 'button' || e.h <= 6) { const nw = Math.min(e.w, w); g = { x: xFor(e, nw, x, w, par), y, w: nw, h: e.h, size: e.size }; }
    else if (e.type === 'form' || e.type === 'html') { const nw = tab ? Math.min(Math.max(e.w, 480), w) : w; g = { x: xFor(e, nw, x, w, par), y, w: nw, h: e.h, size: e.size }; }
    else { const nw = !tab && e.w > 260 ? w : Math.min(e.w, w); g = { x: xFor(e, nw, x, w, par), y, w: nw, h: Math.round(e.h * nw / e.w) }; }
    map[e.id] = g;
    return y + g.h + GAP;
  }
  const deep = l => l.flatMap(e => [e, ...deep(kids.get(e.id))]);
  // Колонки рядом: ширина пропорциональна макету, короткая колонка остаётся по центру, карточки равной высоты.
  function side(cols, xs, ws, y) {
    const ends = cols.map((c, i) => flow(c, xs[i], y, ws[i], { x: span(c)[0], w: span(c)[1] })), H = Math.max(...ends);
    const mid = c => (Math.min(...c.map(e => e.y)) + Math.max(...c.map(e => e.y + e.h))) / 2, all = mid(cols.flat());
    if (cols.every(c => c.length === 1 && kids.get(c[0].id).length)) cols.forEach(c => { map[c[0].id].h = H - GAP - y; });
    else cols.forEach((c, i) => { if (H - ends[i] > 8 && Math.abs(mid(c) - all) < 40 && cols.some(q => Math.abs(Math.min(...q.map(e => e.y)) - Math.min(...c.map(e => e.y))) > 4)) for (const e of deep(c)) map[e.id].y += (H - ends[i]) / 2; });
    return H;
  }
  function flow(items, x, y, w, par) {
    const bands = [];
    for (const b of cut(items, 'y', 'h')) {
      const cols = cut(b, 'x', 'w'), prev = bands[bands.length - 1];
      const same = prev && cols.length > 1 && prev.cols.length === cols.length && cols.every((c, i) => { const [l] = span(c), [pl, pw] = span(prev.cols[i]); return l >= pl - 20 && l < pl + pw; });
      // Список справа от заголовка продолжается в своей колонке, а не под заголовком.
      // Пояснение под заголовком остаётся с ним, даже если справа стоит кнопка.
      const under = !same && prev && cols.length === 1 && prev.cols.length === 2 && prev.cols[1].every(e => e.type === 'button') && prev.cols[0].every(e => e.type === 'text') && cols[0].every(e => e.type === 'text') && span(cols[0])[0] < span(prev.cols[1])[0];
      const [cl, cw] = span(cols[0]), next = under ? prev.cols[0] : !same && prev && prev.cols.length > 1 && cols.length === 1 ? prev.cols.slice(1).find(c => { const [pl, pw] = span(c); return cl >= pl - 20 && cl + cw <= pl + pw + 20; }) : null;
      if (same) cols.forEach((c, i) => prev.cols[i].push(...c)); else if (next) next.push(...cols[0]); else bands.push({ cols });
    }
    let [L, T] = span(items); if (!par) { const R = Math.max(L + T, PAGE.d - SIDE.d); L = Math.min(L, SIDE.d); T = R - L; }
    const k = Math.min(1, w / T);
    for (const { cols } of bands) {
      if (cols.length === 1) { for (const e of cols[0].sort((a, b) => a.y - b.y)) y = put(e, x, y, w, par); continue; }
      const flat = cols.map(c => c[0]), total = flat.reduce((s, e) => s + e.w, 0) + 12 * (flat.length - 1);
      const leaves = cols.every(c => c.length === 1 && !kids.get(c[0].id).length && c[0].type !== 'text' && c[0].type !== 'form');
      const [bl, bw] = span(flat), centered = Math.abs(bl + bw / 2 - (par ? par.x + par.w / 2 : PAGE.d / 2)) < 20;
      if (leaves && total <= w) {
        let cx = centered ? x + (w - total) / 2 : x, h = 0;
        for (const e of flat) { map[e.id] = { x: cx, y, w: e.w, h: e.h, size: e.size }; cx += e.w + 12; h = Math.max(h, e.h); }
        y += h + GAP; continue;
      }
      if (tab) {
        const sp = cols.map(span), need = c => c.some(e => e.type === 'form') ? 280 : c.some(e => e.type === 'text' || kids.get(e.id).length) ? 190 : 90;
        if (sp.every(([, cw], i) => cw * k >= Math.min(need(cols[i]), cw))) { y = side(cols, sp.map(([cx]) => x + (cx - L) * k), sp.map(([, cw]) => cw * k), y); continue; }
        if (cols.length > 2) { const cw = (w - GAP) / 2; for (let i = 0; i < cols.length; i += 2) y = side(cols.slice(i, i + 2), [x, x + cw + GAP], [cw, cw], y); continue; }
      }
      for (const c of cols) {
        y = flow(c, x, y, w, par);
        if (leaves && centered) { const g = map[c[0].id]; g.x = x + (w - g.w) / 2; }
      }
    }
    return y;
  }
  let h, menu = so.baked && sec.menu !== false ? so.menu : null;
  const row = root.filter(e => !bleeds(e, 'd')).sort((a, b) => a.x - b.x);
  if (!so.baked && sec.h <= 130 && root.length > 2 && row.length > 1) { // узкая шапка: логотип слева, кнопка справа, меню между ними, если помещается
    h = tab ? 76 : 64;
    const size = e => tab ? Math.min(e.size || 16, 24) : Math.min(e.size || 16, e === row[0] ? 22 : 15);
    const wide = e => e.type === 'text' ? Math.min(textWidth({ ...eff(e, v), size: size(e) }), tab ? 260 : 180) : Math.min(e.w, tab ? 170 : 150);
    const setRow = (e, x, w) => { const g = { x, w, size: size(e), h: e.type === 'text' ? 0 : Math.min(e.h, tab ? 46 : 42) }; if (e.type === 'text') g.h = height(e, g); g.y = (h - g.h) / 2; map[e.id] = g; };
    for (const e of root) if (bleeds(e, 'd')) map[e.id] = { x: 0, y: 0, w: W, h };
    const a = row[0], z = row[row.length - 1], midl = row.slice(1, -1), ws = midl.map(wide), sum = ws.reduce((q, w) => q + w, 0), l = PAD + wide(a), gap = (W - PAD - wide(z) - l - sum) / (midl.length + 1);
    // Меню не помещается: ссылки уходят под кнопку-бургер справа.
    if (gap < 14 && sec.menu !== false && midl.some(e => e.link)) menu = { x: W - PAD - 42, y: (h - 42) / 2, w: 42, h: 42 };
    const rr = W - PAD - wide(z) - (menu ? 54 : 0);
    setRow(a, PAD, Math.min(wide(a), rr - PAD - 12)); setRow(z, rr, wide(z));
    if (midl.length && gap >= 14) { const g = Math.min(gap, 32); let x = l + (rr - l - sum - g * (midl.length - 1)) / 2; midl.forEach((e, i) => { setRow(e, x, ws[i]); x += ws[i] + g; }); }
    else for (const e of midl) for (const q of deep([e])) map[q.id] = { x: PAD, y: 8, w: Math.min(q.w, 120), h: q.h, size: size(q), hide: true };
  } else {
    const only = !so.baked && root.length === 1 && bleeds(root[0], 'd'), base = tab ? 64 : 48;
    const top = so.baked ? Math.max(0, ...placed.map(e => { const o = over(e, v); return o.y + (e.type === 'text' ? height(e, o) : o.h ?? e.h); })) + GAP : only ? 0 : base;
    const end = root.length ? flow(root, PAD, top, W - PAD * 2, null) : top;
    h = so.baked ? (root.length ? end + 10 : 0) : only ? end - GAP : root.length ? end - GAP + base : Math.min(sec.h, 300);
  }
  for (const e of sec.els) {
    const o = over(e, v), g = map[e.id] = { ...(map[e.id] || { x: PAD, y: 20, w: Math.min(e.w, W - PAD * 2), h: e.h, size: fs(e.size ?? 18) }) };
    for (const q of LOCAL) if (o[q] != null) g[q] = o[q];
    if (o.hide != null) g.hide = o.hide; if (e.hidden) g.hide = true;
    if (e.type === 'text') g.h = height(e, g);
  }
  // Под бургером лежат скрытые на этом устройстве ссылки этого блока.
  const ids = menu ? sec.els.filter(e => !e.hidden && e.link && e.type === 'text' && map[e.id].hide).map(e => e.id) : [];
  return { h: Math.round(so.baked ? Math.max(so.h ?? 0, h) : so.h ?? h), map, menu: ids.length ? { ...menu, ids } : null };
}
// Закрепить места всех элементов блока на устройстве.
function bake(sec, v) {
  if (v === 'd' || over(sec, v).baked) return;
  const l = layout(sec, v);
  for (const e of sec.els) { const g = l.map[e.id], o = own(e, v); for (const k of LOCAL) if (g[k] != null && !(k === 'h' && e.type === 'text')) o[k] ??= r1(g[k]); if (g.hide && !e.hidden) o.hide = true; }
  Object.assign(own(sec, v), { h: l.h, baked: true, menu: l.menu ? { x: l.menu.x, y: l.menu.y, w: l.menu.w, h: l.menu.h } : undefined });
}
const dropGeo = (e, v) => { for (const w of v ? [v] : ['t', 'm']) if (e.o?.[w]) for (const k of LOCAL) delete e.o[w][k]; };
