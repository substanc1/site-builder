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
  // Значок с двумя одинаковыми свойствами в <svg> браузер картинкой не показывает. Верное то, что стоит дальше: оно из самого значка.
  for (const a of Object.values(p.assets || {})) if (a.mime === 'image/svg+xml' && a.data?.length < 2e5) { try { const x = atob(a.data), y = x.replace(/<svg\b[^>]*>/, h => { const seen = {}, A = [...h.matchAll(/\s([\w:-]+)=("[^"]*"|'[^']*')/g)]; A.forEach((m, i) => { seen[m[1]] = i; }); return A.length === Object.keys(seen).length ? h : '<svg' + A.filter((m, i) => seen[m[1]] === i).map(m => m[0]).join('') + (/\/>$/.test(h) ? '/>' : '>'); }); if (y !== x) a.data = btoa(y); } catch { } }
  for (const s of [...p.sections, ...(p.presets || []).map(q => q.section || q)]) {
    if (s.mh) { own(s, 'm').h = s.mh; delete s.mh; }
    for (const e of s.els || []) { if (e.m && typeof e.m === 'object') e.o = { ...e.o, m: { ...e.m } }; delete e.m; }
    // Слайдер листает фото, а не узор или подложку: переносим его на самое крупное фото блока.
    for (const e of s.els || []) { const a = p.assets?.[e.asset]; if (!e.slider || !a || a.mime === 'image/jpeg') continue; const slides = e.slides || []; delete e.slider; delete e.slides;
      const to = s.els.filter(q => q.type === 'image' && !q.cd && !q.hidden && p.assets[q.asset]?.mime === 'image/jpeg' && q.w > 300 && q.h > 200).sort((q, z) => z.w * z.h - q.w * q.h)[0]; if (to && !to.slider) { to.slider = 1; const L = slides.filter(id => id !== to.asset); if (L.length) to.slides = L; } }
    sets(s); adopt(s, p); aim(s); alts(s, p);
  }
}
// Описания картинок для незрячих. Служебные имена групп макета (hero, links, footer) никому ничего не говорят:
// у логотипа это название школы рядом, у картинки-ссылки подпись рядом, украшение описания не имеет.
const GROUPNAME = /^(hero|header|footer|partners?|news|events?|stats|links?|about|photo|video|bg|group)$/i;
function alts(s, p) {
  const L = s.els || [], T = L.filter(e => e.type === 'text' && e.text?.trim()), one = t => t.replace(/\s+/g, ' ').trim(), at = p.sections.indexOf(s), edge = at === 0 || at === 1 || at === p.sections.length - 1;
  const gap = (a, b) => Math.hypot(Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w), Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h)), near = (e, A, d) => A.map(q => [gap(e, q), q]).filter(q => q[0] < d).sort((a, b) => a[0] - b[0])[0]?.[1];
  for (const e of L) { if (e.type !== 'image' || !e.alt) continue; const alt = one(e.alt), group = GROUPNAME.test(alt);
    if (/logo/i.test(e.name + ' ' + (p.assets?.[e.asset]?.name || '')) && Math.min(e.w, e.h) >= 45 && !/^partner/i.test(alt)) {
      if (!group && !T.some(q => one(q.text) === alt)) continue;
      const name = edge && near(e, T.filter(q => !q.link && q.size >= 20 && one(q.text).length < 70 && /\p{L}{3}/u.test(q.text)), 60); e.alt = name ? one(name.text) : edge ? 'School logo' : '';
    } else if (/search/i.test(p.assets?.[e.asset]?.name || '') && e.w < 90) e.alt = 'Search';
    else if (/^partner/i.test(alt)) e.alt = 'Partner logo';
    else if (group) { const q = e.link && near(e, L.filter(q => (q.type === 'text' || q.type === 'button') && q.text?.trim() && (!e.cd || !q.cd || q.cd[0] === e.cd[0] && q.cd[1] === e.cd[1])), 120); e.alt = q ? one(q.text).slice(0, 80) : e.link ? 'Link' : ''; }
  }
}
// Карточка другого вида (логотип на плашке вместо фото) стоит в ряду, но в набор не попала: на телефоне её было не увидеть.
// Находим её по месту и размеру подписей и ставим в набор на своё место. Плашка с логотипом становится одной картинкой.
function adopt(s, p) {
  const L = s.els || [], px = (a, b) => Math.abs(a - b), free = e => !e.cd && !e.ctl && !e.link && !e.hidden && shown(e, 'd');
  for (const k of new Set(L.filter(e => e.ctl?.[1] && e.ctl[0] !== 'pause').map(e => e.ctl[1]))) for (let go = 0; go < 4; go++) {
    const A = L.filter(e => e.cd?.[0] === k), ids = [...new Set(A.map(e => e.cd[1]))].sort((a, b) => a - b); if (ids.length < 2) break; let hit = null;
    for (const n of ids) {
      const R = A.filter(e => e.cd[1] === n && shown(e, 'd')), T = R.filter(e => e.type === 'text'), P_ = R.filter(e => e.type === 'image'), I = P_.length > 1 ? P_.filter(e => /^p/.test(e.cd[2])) : P_; if (T.length < 2 || I.length > 1 || P_.length && !I.length) continue;
      const like = (r, q) => q.type === 'text' && free(q) && ['t', 'm'].some(v => !shown(q, v)) && px(q.w, r.w) < r.w * .08 && px(q.size, r.size) < 2.5;
      for (const q of L.filter(q => like(T[0], q) && (px(q.x, T[0].x) > T[0].w * .6 || px(q.y, T[0].y) > 60))) {
        const dx = q.x - T[0].x, dy = q.y - T[0].y, rest = T.slice(1).map(r => L.find(z => z !== q && like(r, z) && px(z.x - r.x, dx) < 8 && px(z.y - r.y, dy) < 75)); if (rest.some(z => !z)) continue; const got = [[T[0], q], ...T.slice(1).map((r, i) => [r, rest[i]])]; let plate = null, mark = null;
        if (I.length) {
          const r = I[0], same = z => free(z) && px(z.x - r.x, dx) < 8 && px(z.y - r.y, dy) < 50 && px(z.w, r.w) < 10 && px(z.h, r.h) < 18, pic = L.find(z => z.type === 'image' && same(z));
          if (pic) got.push([r, pic]); else { plate = L.find(z => z.type === 'box' && same(z)); if (!plate) continue; const on = L.filter(z => z !== plate && free(z) && z.type === 'image' && z.x >= plate.x - 2 && z.y >= plate.y - 2 && z.x + z.w <= plate.x + plate.w + 2 && z.y + z.h <= plate.y + plate.h + 2); if (on.length !== 1) continue; mark = on[0]; got.push([r, plate]); }
        }
        hit = { got, plate, mark }; break;
      }
      if (hit) break;
    }
    if (!hit) break;
    const { got, plate, mark } = hit;
    if (plate) {
      const a = p.assets?.[mark.asset], bg = plate.bg?.[0] === '@' ? p.theme?.[plate.bg.slice(1)] : plate.bg; if (!a?.data || !/^#[0-9a-f]{6}$/i.test(bg || '')) break;
      const at = `x="${r1(mark.x - plate.x)}" y="${r1(mark.y - plate.y)}" width="${r1(mark.w)}" height="${r1(mark.h)}"`, id = uid(), svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${r1(plate.w)} ${r1(plate.h)}"><rect width="100%" height="100%" fill="${bg}"/><image ${at} href="data:${a.mime};base64,${a.data}"/></svg>`;
      p.assets[id] = { name: 'logo-card.svg', kind: 'image', mime: 'image/svg+xml', data: btoa(svg), w: Math.round(plate.w), h: Math.round(plate.h), ...(plate.bg[0] === '@' ? { tint: plate.bg.slice(1) } : {}) };
      for (const f of ['bg', 'bw', 'bc']) delete plate[f]; for (const v of ['t', 'm']) if (plate.o?.[v]) delete plate.o[v].bg; Object.assign(plate, { type: 'image', asset: id, fit: 'cover', alt: mark.alt || '' }); s.els = L.filter(z => z !== mark); L.splice(L.indexOf(mark), 1);
    }
    // Номера идут слева направо, как карточки стоят на компьютере. Если прежний порядок другой, новая карточка последняя.
    const spot = ids.map(n => A.filter(e => e.cd[1] === n && shown(e, 'd'))).map(C => C.length ? [Math.min(...C.map(e => e.y)), Math.min(...C.map(e => e.x))] : [1e9, 1e9]), me = [Math.min(...got.map(g => g[1].y)), Math.min(...got.map(g => g[1].x))], row = spot.every(q => px(q[0], me[0]) < 75) && spot.every((q, i) => !i || q[1] > spot[i - 1][1]), col = !row && spot.every((q, i) => px(q[0], me[0]) > 60 && (!i || q[0] > spot[i - 1][0] + 40)), at = row ? spot.filter(q => q[1] < me[1]).length : col ? spot.filter(q => q[0] < me[0]).length : ids.length;
    for (const e of A) { const i = ids.indexOf(e.cd[1]); e.cd = [k, i >= at ? i + 1 : i, ...e.cd.slice(2)]; } for (const [r, q] of got) q.cd = [k, at, ...r.cd.slice(2)];
  }
}
// Плашка под логотипом берёт цвет сайта. Сменился цвет сайта, меняется и она.
function retint(p) { for (const a of Object.values(p.assets || {})) { const c = a.tint && p.theme?.[a.tint]; if (!c || !/^#[0-9a-f]{6}$/i.test(c)) continue; const x = atob(a.data), y = x.replace(/(<rect width="100%" height="100%" fill=")#[0-9a-f]{6}/i, (_, h) => h + c); if (y !== x) a.data = btoa(y); } }
// Стрелки листают набор, у которого на этом экране есть спрятанные карточки, а не соседний, где видно всё.
function aim(s) {
  const L = s.els || [], sets_ = {}; for (const e of L) if (e.cd && !/^(tabs?|nav)/i.test(e.cd[0])) ((sets_[e.cd[0]] ||= {})[e.cd[1]] ||= []).push(e);
  const part = (k, v) => { const C = Object.values(sets_[k] || {}), on = C.filter(c => c.some(e => shown(e, v))); return on.length > 0 && on.length < C.length; }, driven = (k, v, but) => L.some(e => e !== but && e.ctl?.[1] === k && e.ctl[0] !== 'pause' && shown(e, v));
  for (const e of L.filter(e => /^(next|prev|pair)$/.test(e.ctl?.[0]) && sets_[e.ctl[1]])) {
    const V = ['d', 't', 'm'].filter(v => shown(e, v)); if (!V.length || V.some(v => part(e.ctl[1], v))) continue;
    const to = Object.keys(sets_).filter(k => k !== e.ctl[1] && V.some(v => part(k, v) && !L.some(q => q !== e && q.ctl?.[1] === k && q.ctl[0] === e.ctl[0] && shown(q, v)))); if (!to.length) continue;
    const v = V.find(v => to.some(k => part(k, v))), g = q => v === 'd' ? q : { ...q, ...over(q, v) }, a = g(e), far = k => Math.min(...Object.values(sets_[k]).flat().filter(q => shown(q, v)).map(q => { const b = g(q); return Math.hypot(Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w), Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h)); }));
    const best = to.sort((x, y) => far(x) - far(y))[0]; if (far(best) < 260) e.ctl = [e.ctl[0], best];
  }
}
// Стрелки листают только одинаковые карточки. Кнопки из разных мест и карточки другого вида в один набор не входят.
function sets(s) {
  const L = s.els || [], turn = e => e.ctl?.[1] && e.ctl[1] !== 'hero';
  for (const k of new Set(L.filter(turn).map(e => e.ctl[1]))) {
    const C = L.filter(e => turn(e) && e.ctl[1] === k), off = () => { for (const e of C) if (e.ctl[0] === 'pause' && L.some(q => q.slider)) e.ctl[1] = 'hero'; else delete e.ctl; };
    if (/^(but|bt|btn|button)s?\b/i.test(k) || C.every(e => e.ctl[0] === 'pause')) { off(); continue; }
    if (L.some(e => e.tabTo === k)) continue;
    // Карточка это элементы с одним номером. Если номер занят дважды, это две карточки из соседних групп: делим по расстоянию.
    const all = L.filter(e => e.cd?.[0] === k), D = all.filter(e => shown(e, 'd') && e.w), cards = [], join = (b, e) => [Math.min(b[0], e.x), Math.min(b[1], e.y), Math.max(b[2], e.x + e.w), Math.max(b[3], e.y + e.h)];
    for (const n of [...new Set(D.map(e => e.cd[1]))].sort((a, b) => a - b)) {
      const E = D.filter(e => e.cd[1] === n), twice = new Set(E.map(e => e.cd[2] + e.type)).size < E.length; let P = E.map(e => ({ n, e: [e], b: [e.x, e.y, e.x + e.w, e.y + e.h] }));
      if (!twice) P = [{ n, e: E, b: E.reduce(join, [1e9, 1e9, -1e9, -1e9]) }];
      else for (let go = true; go;) { go = false; for (let a = 0; a < P.length && !go; a++) for (let c = a + 1; c < P.length && !go; c++) { const u = P[a].b, w = P[c].b; if (u[0] < w[2] + 12 && w[0] < u[2] + 12 && u[1] < w[3] + 12 && w[1] < u[3] + 12) { P[a] = { n, e: [...P[a].e, ...P[c].e], b: [Math.min(u[0], w[0]), Math.min(u[1], w[1]), Math.max(u[2], w[2]), Math.max(u[3], w[3])] }; P.splice(c, 1); go = true; } } }
      cards.push(...P);
    }
    const near = (a, b, k) => Math.max(a, b) < Math.min(a, b) * k, G = []; for (const c of cards) { const w = c.b[2] - c.b[0], h = c.b[3] - c.b[1], g = G.find(g => near(g.w, w, 1.3) && near(g.h, h, 1.45)); if (g) g.c.push(c); else G.push({ w, h, c: [c] }); }
    const big = G.filter(g => g.c.length > 1); if (big.length < 2) continue;
    big.sort((a, b) => b.c.length - a.c.length).forEach((g, n) => { g.k = n ? `${k}-${n + 1}` : k; }); const far = (e, g) => Math.min(...g.c.map(({ b }) => Math.hypot(Math.max(0, b[0] - e.x - e.w, e.x - b[2]), Math.max(0, b[1] - e.y - e.h, e.y - b[3]))));
    for (const e of C) e.ctl = [e.ctl[0], big.slice().sort((a, b) => far(e, a) - far(e, b))[0].k];
    const same = (a, b) => a.type === b.type && a.cd[2] === b.cd[2] && (a.text || a.asset) === (b.text || b.asset), old = new Map(all.map(e => [e, e.cd]));
    for (const e of all) { const g = big.find(g => g.c.some(c => c.e.includes(e))) || !D.includes(e) && (big.find(g => g.c.some(c => c.n === old.get(e)[1] && c.e.some(q => same({ ...q, cd: old.get(q) }, e)))) || big.find(g => g.c.some(c => c.n === old.get(e)[1]))); if (g) e.cd = [g.k, g.c.findIndex(c => c.e.includes(e) || !D.includes(e) && c.n === old.get(e)[1]), ...old.get(e).slice(2)]; else delete e.cd; }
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
// Сначала настоящий шрифт: установленный, свой файл или подключённый по ссылке. Замена стоит за ним и видна, только если настоящего нет.
const FontBook = { kits: [], own: {}, names: {} };
const fontKey = f => String(f || '').toLowerCase().replace(/[^a-zа-яё0-9]/g, '');
const spareOf = f => Object.values(P.assets).find(a => a.kind === 'font' && a.of === f)?.family;
const fontCss = f => { f = cv(f || P.font).replace(/'/g, ''); if (f === 'system-ui') return "system-ui,-apple-system,'Segoe UI',Roboto,sans-serif"; const web = P.fontNames?.[f] || FontBook.names[fontKey(f)], sp = spareOf(f); return `'${f}',${web && web !== f ? `'${cv(web)}',` : ''}${sp ? `'${cv(sp)}',` : ''}${/mono/i.test(f) ? 'monospace' : 'system-ui,sans-serif'}`; };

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
  'ticker': ['Бегущая строка', 'to{transform:translateX(calc(-100%/var(--n,1)))}'],
  'float': ['Парение', '0%,100%{transform:translateY(0)}50%{transform:translateY(-16px)}'],
  'pulse': ['Пульс', '0%,100%{transform:scale(1)}50%{transform:scale(1.06)}'],
  'spin': ['Вращение', 'to{transform:rotate(360deg)}'],
  'count': ['Отсчёт чисел', ''],
  'sway': ['Покачивание', '0%,100%{transform:rotate(-4deg)}50%{transform:rotate(4deg)}']
};
// Файл шрифта подключаем через @font-face: только так замену можно подогнать по ширине к настоящему (size-adjust).
const faceCss = (a, url) => `@font-face{font-family:'${cv(a.family)}';${a.weight ? `font-weight:${/^\d+ \d+$/.test(a.weight) ? a.weight : num(a.weight, 400)};` : ''}${a.italic ? 'font-style:italic;' : ''}src:url("${url}");${a.adj ? `size-adjust:${num(a.adj, 100)}%;` : ''}${a.range ? `unicode-range:${cv(a.range)};` : ''}font-display:swap}`;
const FACES = new Map();
function faceOn(a) {
  const key = [a.family, a.weight, a.italic || 0, a.adj || 0, a.range || '', a.data.length].join('|'); if (FACES.has(key)) return FACES.get(key);
  const p = (async () => { const st = document.createElement('style'); st.textContent = faceCss(a, URL.createObjectURL(new Blob([Uint8Array.from(atob(a.data), c => c.charCodeAt(0))], { type: a.mime }))); document.head.append(st); const got = await document.fonts.load(`${a.italic ? 'italic ' : ''}${String(a.weight || 400).split(' ')[0]} 40px '${cv(a.family)}'`, a.sample || 'Hgй'); if (!got.length) throw new Error('Шрифт не читается: ' + a.name); return true; })();
  p.catch(() => FACES.delete(key)); FACES.set(key, p); return p;
}
// Есть ли шрифт на этом Mac или по подключённой ссылке: сравниваем ширину строки с двумя разными запасными.
const probe = document.createElement('canvas').getContext('2d');
const fontHere = f => { if (Object.values(P.assets).some(q => q.kind === 'font' && q.family === f && q.data)) return true; const n = [f, P.fontNames?.[f], FontBook.names[fontKey(f)]].filter(Boolean).map(q => `'${cv(q)}'`).join(','), w = b => { probe.font = `40px ${n},${b}`; return probe.measureText('Hamburgefonstiv 0123').width; }, z = b => { probe.font = `40px ${b}`; return probe.measureText('Hamburgefonstiv 0123').width; }; return Math.abs(w('monospace') - z('monospace')) > .5 && Math.abs(w('monospace') - w('serif')) < .5; };
// Насколько средняя линия шрифта выше середины строки. По ней строки встают на место, когда вместо замены появляется настоящий шрифт.
const fontMid = e => { probe.font = `${e.it ? 'italic ' : ''}${num(e.weight, 400)} 100px ${fontCss(e.font)}`; const q = probe.measureText('Hg'); return Math.round((q.fontBoundingBoxAscent - q.fontBoundingBoxDescent) / 2) / 100; };
function settleFonts(p) {
  if (!p.fm) return 0; let n = 0; const was = P; P = p; try { for (const e of p.sections.flatMap(s => s.els)) if (e.type === 'text' && !e.rot) { const k = [e.font, e.weight, e.it || 0].join('|'), a = p.fm[k]; if (a == null) continue; const b = p.fn?.[k] ?? fontMid(e), d = b - a; (p.fn ||= {})[k] = b; if (Math.abs(d) < .012) continue; e.y = r1(e.y + d * e.size); for (const v of ['t', 'm']) if (e.o?.[v]?.y != null) e.o[v].y = r1(e.o[v].y + d * (e.o[v].size || e.size)); n++; }
    if (p.fn) { Object.assign(p.fm, p.fn); delete p.fn; } } finally { P = was; } return n;
}
// Значения стилей из чужого CSS: разрешаем только свойства из списка.
const HOVER = { color: 'color', bg: 'background', bc: 'border-color', shadow: 'box-shadow', op: 'opacity', tf: 'transform', flt: 'filter', ul: 'text-decoration', ts: 'text-shadow', radius: 'border-radius' };
const hoverCss = (h, u) => Object.entries(HOVER).filter(([k]) => h[k] != null && h[k] !== '').map(([k, p]) => `${p}:${k === 'op' ? num(h.op, 100) / 100 : k === 'ul' ? (h.ul ? 'underline' : 'none') : k === 'radius' ? u(num(h.radius)) : ['color', 'bg', 'bc'].includes(k) ? color(h[k]) : cv(h[k])};`).join('');
const MOVES = { '': 'Ничего', light: 'Светлее', lift: 'Приподнять', zoom: 'Увеличить', line: 'Подчеркнуть', dim: 'Приглушить' };
const MOVE = { light: { flt: 'brightness(1.12)' }, lift: { tf: 'translateY(-4px)', shadow: '0 14px 30px rgba(0,0,0,.2)' }, zoom: { tf: 'scale(1.05)' }, line: { ul: 1 }, dim: { op: 70 } };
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
const animValue = e => e.an === 'count' ? 'none' : `sb-${cv(e.an)} ${num(e.ad, .8)}s ${cv(e.ae || 'cubic-bezier(.2,.7,.2,1)')} ${num(e.adl)}s ${e.at === 'loop' ? 'infinite' : num(e.ac, 1)} ${/^(reverse|alternate|alternate-reverse)$/.test(e.adir) ? e.adir : 'normal'} ${ANIMS[e.an] && e.an !== 'wipe' ? 'backwards' : 'both'}`;

const SHADOWS = { '': 'Нет', '0 2px 8px rgba(0,0,0,.12)': 'Лёгкая', '0 14px 40px rgba(0,0,0,.16)': 'Мягкая', '0 30px 80px rgba(0,0,0,.3)': 'Глубокая' };
const TYPES = { text: 'Текст', button: 'Кнопка', image: 'Картинка', box: 'Фигура', video: 'Видео', form: 'Форма', html: 'HTML', lottie: 'Lottie' };

const bleeds = (g, view) => g.x <= 0 && g.x + g.w >= PAGE[view];

// Надписи, кнопки и значки, которые заходят за нижний край блока, лежат поверх следующего. Крупные подложки и фото остаются под ним.
// Вместе с ними поднимается полоса, на которой они стоят, и всё, что лежит на поднятом: порядок внутри блока не меняется.
function lifted(s, v, l) {
  const out = new Set(), L = s.els.filter(e => l.map[e.id] && !l.map[e.id].hide && shown(e, v) && !e.fix).map(e => ({ e, g: l.map[e.id] })), hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1;
  const small = (e, g) => e.type === 'text' || e.type === 'button' || g.w <= PAGE[v] * .3 && g.h <= 340, below = g => g.y + g.h > l.h + 3;
  for (const { e, g } of L) if (below(g) && small(e, g)) out.add(e.id);
  if (!out.size) return out;
  L.forEach(({ e, g }, i) => { if (e.type === 'box' && !out.has(e.id) && below(g) && g.h <= 160 && L.slice(i + 1).some(q => q.e.type === 'text' && out.has(q.e.id) && hit(q.g, g))) out.add(e.id); });
  L.forEach(({ e, g }, i) => { if (!out.has(e.id) && (!below(g) || small(e, g)) && L.slice(0, i).some(q => out.has(q.e.id) && hit(q.g, g))) out.add(e.id); });
  return out;
}
function outerCss(e, g, u, view, web) {
  const full = web && !(e.type === 'image' && g.w > PAGE[view] * 1.05) && bleeds(g, view); // картинку шире экрана не ужимаем, лишнее обрежет блок
  return `left:${full ? 'calc(50% - 50vw)' : u(g.x)};top:${u(g.y)};width:${full ? '100vw' : u(g.w)};height:${e.type === 'text' ? 'auto' : u(g.h)};${web && e.type === 'text' && !e.rot ? `min-height:${u(g.h)};` : ''}` +
    (e.rot ? `rotate:${num(e.rot)}deg;` : '') + (e.mx || e.my ? `scale:${e.mx ? -1 : 1} ${e.my ? -1 : 1};` : '') + (e.mix ? `mix-blend-mode:${cv(e.mix)};` : '') + (num(e.op, 100) !== 100 ? `opacity:${num(e.op, 100) / 100};` : '');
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
  if (e.bw) s += `border:${u(num(e.bw))} ${/^(dashed|dotted|double)$/.test(e.bs) ? e.bs : 'solid'} ${color(e.bc || '@ink')};`;
  if (e.shadow) s += `box-shadow:${cv(e.shadow)};`;
  if (e.flt) s += `filter:${cv(e.flt)};`;
  if (e.bd) s += `-webkit-backdrop-filter:${cv(e.bd)};backdrop-filter:${cv(e.bd)};`;
  if (e.clip) s += `clip-path:${cv(e.clip)};`;
  if (e.ts) s += `text-shadow:${cv(e.ts)};`;
  if (e.gt) s += `background:${cv(e.gt)};-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;`;
  if (e.nw) s += `white-space:pre!important;width:max-content;--n:${num(e.nw, 1)};`;
  if (e.ao) s += `transform-origin:${cv(e.ao)};`;
  if (['text', 'button', 'form'].includes(e.type))
    s += `color:${color(e.color || '@ink')};font-family:${fontCss(e.font)};font-size:${u(g.size ?? e.size ?? 18)};font-weight:${num(e.weight, 400)};line-height:${num(e.lh, 1.4)};letter-spacing:${num(e.ls)}em;text-align:${cv(e.align || 'left')};` + axes(e, e.weight) + (e.it ? 'font-style:italic;' : '') + (e.up ? 'text-transform:uppercase;' : '') + (e.ul && !richOk(e) ? 'text-decoration:underline;' : '');
  return s;
}
// Надпись с разным видом частей: подчёркнутый телефон, жирное слово, ссылка внутри абзаца.
const richOk = e => Array.isArray(e.rt) && e.rt.map(q => q.t).join('') === e.text;
// Оси «переменного» шрифта: жирность берём из настройки надписи, остальное из исходника.
const axes = (e, w) => { const L = [...String(e.vs || '').matchAll(/["']([\w ]{4})["']\s+(-?[\d.]+)/g)]; return L.length ? `font-variation-settings:${L.map(([, t, v]) => `'${t}' ${t === 'wght' ? num(w, 400) : num(v)}`).join(',')};` : ''; };
const richHtml = (e, live) => e.rt.map(q => { const s = (q.color ? `color:${color(q.color)};` : '') + (q.weight ? `font-weight:${num(q.weight, 400)};${q.font ? '' : axes(e, q.weight)}` : '') + (q.it != null ? `font-style:${q.it ? 'italic' : 'normal'};` : '') + ((q.ul ?? e.ul) ? 'text-decoration:underline;' : '') + (q.up != null ? `text-transform:${q.up ? 'uppercase' : 'none'};` : '') + (q.k ? `font-size:${num(q.k, 1)}em;` : '') + (/^(super|sub)$/.test(q.va) ? `vertical-align:${q.va};line-height:0;` : '') + (q.font ? `font-family:${fontCss(q.font)};` : ''), l = live && !href(e.link) && href(q.link), t = l ? 'a' : 'span'; return s || l ? `<${t}${l ? ` href="${esc(l)}"` : ''} style="${esc(s)}${l && q.ul == null ? `text-decoration:${e.ul ? 'underline' : 'none'};` : ''}${l ? 'text-decoration-color:currentColor;' + (q.color ? '' : 'color:inherit') : ''}">${esc(q.t)}</${t}>` : esc(q.t); }).join('');
// Время и телефоны с дефисом не рвём на две строки.
const wholeHtml = t => String(t || '').split(/(\S*\d\S*-\S*\d\S*)/).map((q, i) => i % 2 && q.length < 24 ? `<span style="white-space:nowrap">${esc(q)}</span>` : esc(q)).join('');
// Содержимое элемента. src(assetId) возвращает адрес файла: blob в редакторе, путь или data: в экспорте.
function content(e, src, live) {
  const a = e.asset && P.assets[e.asset];
  const fit = `style="object-fit:${cv(e.fit || 'cover')}${e.fx != null || e.fy != null ? `;object-position:${num(e.fx, 50)}% ${num(e.fy, 50)}%` : ''}${num(e.fz, 1) > 1 ? `;transform:scale(${num(e.fz, 1)})` : ''}"`;
  switch (e.type) {
    case 'text': return richOk(e) ? richHtml(e, live) : e.nb ? wholeHtml(e.text) : esc(e.text);
    case 'button': return `<span>${esc(e.text)}</span>`;
    case 'image': return a ? `<img src="${src(e.asset)}" alt="${esc(e.alt || '')}" ${fit} draggable="false">` + (live ? (e.slides || []).filter(id => P.assets[id]).map(id => `<img class="sl" src="${src(id)}" alt="" style="object-fit:cover" draggable="false">`).join('') : '') : `<div class="ph">${live || e.w < 180 ? '' : 'Перетащите картинку сюда'}</div>`;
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
const BURGER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path class="a" d="M4 7h16"/><path class="b" d="M4 12h16"/><path class="c" d="M4 17h16"/></svg>';
const BASE_CSS = `.mb{position:absolute;display:grid;place-items:center;padding:0;border:0;background:none;cursor:pointer}.mb svg{width:calc(62%*var(--k,1));height:calc(62%*var(--k,1))}
.e{position:absolute;box-sizing:border-box}.e>.i{display:block;width:100%;height:100%;box-sizing:border-box;overflow:hidden;text-decoration:none}
.e.t-text>.i{white-space:pre-wrap;overflow-wrap:break-word;overflow:visible;height:auto}
.e.t-button>.i{display:flex;align-items:center;justify-content:center;text-align:center;border:0;padding:0;white-space:nowrap}
.e img.sl{position:absolute;inset:0;opacity:0;transition:opacity .8s}.e img.sl.on{opacity:1}
.e img,.e video,.e iframe{display:block;width:100%;height:100%;border:0}
.e form{display:flex;flex-direction:column;gap:12px;height:100%}.e form input{flex:1;min-height:0;width:100%;box-sizing:border-box;padding:0 16px;border:1px solid rgba(128,128,128,.45);border-radius:8px;font:inherit;background:#fff;color:#15191c}
.e form button{flex:1;min-height:0;border:0;border-radius:8px;font:inherit;font-weight:600;cursor:pointer}`;

// ——— Измерение текста ———
function textHeight(e, g) {
  const d = document.getElementById('measure');
  d.style.cssText = innerCss(e, g, n => n + 'px') + `position:absolute;visibility:hidden;left:-9999px;top:0;box-sizing:border-box;white-space:pre-wrap;overflow-wrap:break-word;width:${g.w}px`;
  if (richOk(e)) d.innerHTML = richHtml(e); else if (e.nb) d.innerHTML = wholeHtml(e.text); else d.textContent = (e.text || ' ') + (/\n$/.test(e.text || '') ? ' ' : '');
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
    if ((gap < 14 || (isHead(sec) || sec.sticky || P.sections[0] === sec) && midl.filter(e => e.link).length > 1) && sec.menu !== false && midl.some(e => e.link)) menu = { x: W - PAD - 42, y: (h - 42) / 2, w: 42, h: 42 };
    const rr = W - PAD - wide(z) - (menu ? 54 : 0);
    setRow(a, PAD, Math.min(wide(a), rr - PAD - 12)); setRow(z, rr, wide(z));
    if (midl.length && gap >= 14 && !menu) { const g = Math.min(gap, 32); let x = l + (rr - l - sum - g * (midl.length - 1)) / 2; midl.forEach((e, i) => { setRow(e, x, ws[i]); x += ws[i] + g; }); }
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
  if (v === 't' && so.baked && !menu && sec.menu !== false && (isHead(sec) || sec.roles && P.sections[0] === sec)) menu = tuck(sec, v, map);
  const ids = menu ? tucked(sec, map) : [];
  return { h: Math.round(so.baked ? Math.max(so.h ?? 0, h) : so.h ?? h), map, menu: ids.length || menu?.items?.length ? { ...menu, ids } : null };
}
// Закрепить места всех элементов блока на устройстве.
function bake(sec, v) {
  if (v === 'd' || over(sec, v).baked) return;
  const l = layout(sec, v);
  for (const e of sec.els) { const g = l.map[e.id], o = own(e, v); for (const k of LOCAL) if (g[k] != null && !(k === 'h' && e.type === 'text')) o[k] ??= r1(g[k]); if (g.hide && !e.hidden) o.hide = true; }
  Object.assign(own(sec, v), { h: l.h, baked: true, menu: l.menu ? (({ ids, ...m }) => m)(l.menu) : undefined });
}
const dropGeo = (e, v) => { for (const w of v ? [v] : ['t', 'm']) if (e.o?.[w]) for (const k of LOCAL) delete e.o[w][k]; };
