// «Собрать сайт»: библиотека макетов и сборка страницы из блоков выбранного стиля.
'use strict';
const Make = (() => {
  const clone = o => JSON.parse(JSON.stringify(o)), lib = op => call('library', op), rnd = l => l[Math.floor(Math.random() * l.length)];
  let cards = []; const cache = new Map();
  async function refresh() { cards = (await lib({ op: 'list' })).map(t => { try { return JSON.parse(t); } catch { return null; } }).filter(c => c?.blocks); return cards; }
  async function site(id) { if (cache.has(id)) return cache.get(id); const p = JSON.parse(await lib({ op: 'get', id })); migrate(p); if (cache.size > 7) cache.delete(cache.keys().next().value); cache.set(id, p); return p; }

  // ——— Карточка макета ———
  // Рисунок, а не подложка или стрелка: в контуре есть кривые.
  const drawn = d => { const t = atob(d); return /<(circle|ellipse)/.test(t) && /<path/.test(t) || (t.match(/ d="[^"]*"/g) || []).some(q => (q.match(/[csqa]/gi) || []).length > 3); };
  const CLEAN = 30;
  // Блок можно переставить, если его слои не заходят на соседей и соседи не заходят на него.
  function alone(p, i) {
    return DEV.every(v => { const H = eff(p.sections[i], v).h; if (over(p.sections[i], v).bg === 'transparent' || v === 'd' && p.sections[i].bg === 'transparent') return false; return p.sections[i].els.every(e => { if (!shown(e, v)) return true; const g = eff(e, v); return g.y > -CLEAN && g.y + g.h < H + CLEAN; }); });
  }
  function card(p, id, style, thumb) {
    let y = 0; const blocks = p.sections.map((s, i) => { const b = { i, name: s.name, roles: s.roles || [], h: DEV.map(v => eff(s, v).h), y, ok: alone(p, i) }; y += s.h; return b; });
    const L = p.sections.flatMap(s => s.els), icons = new Map(), btn = new Map();
    for (const e of L) {
      const a = P_asset(p, e.asset); if (a?.mime === 'image/svg+xml' && a.data.length > 420 && !/arrow|prev|next|menu/i.test(a.name) && drawn(a.data) && e.w > 13 && e.w < 150 && e.h > 13 && e.h < 150 && a.data.length < 9000 && icons.size < 40) icons.set(a.data, { n: (e.alt || a.name).slice(0, 40), w: Math.round(e.w), h: Math.round(e.h), d: a.data });
      if (e.type === 'button') { const b = { bg: hex(p, e.bg), color: hex(p, e.color), radius: e.radius || 0, rr: e.rr, bw: e.bw || 0, bc: hex(p, e.bc), shadow: e.shadow, w: e.w, h: e.h, size: e.size, weight: e.weight, font: e.font, ls: e.ls, up: e.up }; const k = [b.bg, b.color, b.radius, b.bw, b.bc].join(); btn.has(k) || btn.size > 3 || btn.set(k, b); }
    }
    return { v: 1, id, name: p.name, style, H: y, thumb, blocks, theme: p.theme, head: p.head, font: p.font, icons: [...icons.values()], btn: [...btn.values()] };
  }
  const P_asset = (p, id) => p.assets[id], hex = (p, c) => c && c[0] === '@' ? p.theme[c.slice(1)] || '#000000' : c || '';

  // ——— Импорт по ссылкам ———
  let stop = false;
  async function add(list, step) {
    stop = false; const q = [...list.keys()];
    await Promise.all([0, 1, 2].map(async () => { while (q.length && !stop) { const i = q.shift(), l = list[i]; step(i, 'run'); try { const { p, thumb } = await XD.load(l), style = l.style || 'Simple', c = card(p, 'xd-' + l.id, style, thumb); await lib({ op: 'put', id: c.id, site: JSON.stringify(p), card: JSON.stringify(c) }); cache.delete(c.id); step(i, 'ok', `${c.blocks.length} ${c.blocks.length < 5 ? 'блока' : 'блоков'}, 3 экрана`); } catch (e) { step(i, 'err', String(e.message || e)); } } }));
    if (stop) q.forEach(i => step(i, 'wait')); await refresh();
  }

  // ——— Перекраска блока под основной макет ———
  const nums = c => { const m = /^rgba?\(([^)]+)\)/.exec(c || ''); return m && m[1].split(',').map(Number); }, toHex = l => '#' + l.slice(0, 3).map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  function mapper(from, to) {
    const keys = ['dark', 'accent', 'second', 'soft', 'ink', 'bg'].filter(k => XD.HEX.test(from[k] || '') && XD.HEX.test(to[k] || ''));
    const one = h => { h = h.toLowerCase(); if (h === '#ffffff' || h === '#000000') return h; let b = null, d = 48; for (const k of keys) { const q = XD.dist(h, from[k]); if (q < d) { d = q; b = k; } } if (!b) return XD.sat(h) < .12 ? h : null; const A = XD.rgbOf(h), F = XD.rgbOf(from[b]), T = XD.rgbOf(to[b]); return toHex(A.map((v, i) => T[i] + v - F[i])); };
    const css = c => { if (typeof c !== 'string' || c[0] === '@') return c; if (XD.HEX.test(c)) return one(c) || c; const n = nums(c); if (n) { const h = one(toHex(n)); return h ? `rgba(${XD.rgbOf(h).join(',')},${n[3] ?? 1})` : c; } return c.replace(/rgba?\([^)]+\)|#[0-9a-f]{6}/gi, q => css(q)); };
    return { css, svg: t => { const L = new Set((t.match(/#[0-9a-f]{6}/gi) || []).map(q => q.toLowerCase())); return L.size > 4 ? t : t.replace(/#[0-9a-f]{6}/gi, q => one(q) || q); } };
  }
  const measure = document.createElement('canvas').getContext('2d');
  const wide = e => { measure.font = `${e.it ? 'italic ' : ''}${num(e.weight, 400)} ${e.size}px ${fontCss(e.font)}`; return Math.max(1, ...(e.up ? e.text.toUpperCase() : e.text).split('\n').map(t => measure.measureText(t).width + num(e.ls) * e.size * t.length)); };
  function refont(e, src, dst, weights) {
    if (!e.text) return; const head = e.font === src.head.font && (e.size > 21 || !!src.head.font && src.head.font !== src.font), was = wide(e), on = DEV.map(v => [v, v === 'd' ? e : e.o?.[v]]).filter(q => q[1]?.w && (q[1].size || q[0] === 'd')), rows = o => { const q = { ...e, ...o }; return Math.max(1, Math.round(textHeight(q, q) / (q.size * num(q.lh, 1.4)))); }, had = on.map(q => rows(q[1])), t = head ? dst.head : { font: dst.font };
    const W = weights[t.font] || [400], want = head ? t.weight : num(e.weight, 400); e.font = t.font; e.weight = W.reduce((a, b) => Math.abs(b - want) < Math.abs(a - want) ? b : a);
    if (head) { t.it ? e.it = 1 : delete e.it; t.up ? e.up = 1 : delete e.up; t.fo ? e.fo = t.fo : delete e.fo; } else { delete e.it; delete e.up; delete e.fo; }
    const k = clamp(was / wide(e), .72, 1.12), z = o => { if (o.size) o.size = r1(o.size * k); }; z(e); for (const v of DEV) if (e.o?.[v]) { z(e.o[v]); delete e.o[v].font; delete e.o[v].weight; if (e.o[v].lh) e.o[v].lh = r1(e.o[v].lh / k * 100) / 100; } if (e.lh) e.lh = Math.round(e.lh / k * 1000) / 1000;
    // Строк не должно стать больше, а слово не должно вылезти за рамку ни на одном устройстве.
    on.forEach(([, o], i) => { const long = () => { const q = { ...e, ...o }; return had[i] === 1 ? wide(q) : wide({ ...q, text: q.text.split(/\s+/).join('\n') }); }; for (let j = 0; j < 14 && (rows(o) > had[i] || long() > o.w + 2); j++) o.size = r1(o.size * .97); });
  }
  // Текст на новом фоне должен читаться.
  function legible(s, theme, assets) {
    const val = c => { c = c && c[0] === '@' ? theme[c.slice(1)] : c; const n = nums(c); return XD.HEX.test(c || '') ? c : n && (n[3] ?? 1) > .75 ? toHex(n) : null; }, ratio = (a, b) => { const x = XD.lum(a), y = XD.lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    for (const [i, e] of s.els.entries()) if (e.type === 'text' || e.type === 'button') for (const v of DEV) {
      if (!shown(e, v)) continue; const g = eff(e, v), cx = g.x + g.w / 2, cy = g.y + g.h / 2; let bg = e.type === 'button' && g.bg ? val(g.bg) : undefined;
      for (let j = i - 1; j >= 0 && bg === undefined; j--) { const b = s.els[j], q = eff(b, v); if (!shown(b, v) || !(cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.h)) continue; if (b.type === 'image') bg = null; else if (b.type === 'box' && q.bg) bg = val(q.bg); }
      if (bg === undefined) bg = val(eff(s, v).bg); const c = val(g.color); if (!bg || !c || ratio(bg, c) >= 2.8) continue;
      const best = ratio(bg, '#ffffff') > ratio(bg, theme.ink) ? '#ffffff' : '@ink'; if (v === 'd') { e.color = best; } else own(e, v).color = best;
    }
    // Одноцветный значок того же тона, что и фон под ним, перекрашиваем в светлый или тёмный.
    const mono = {}, tone = id => id in mono ? mono[id] : mono[id] = (() => { const a = assets[id]; if (a?.mime !== 'image/svg+xml' || a.data.length > 90000) return null; const t = atob(a.data), L = [...new Set((t.match(/#[0-9a-f]{6}/gi) || []).map(q => q.toLowerCase()))]; return L.length === 1 ? { t, c: L[0] } : null; })(), made = {};
    for (const [i, e] of s.els.entries()) if (e.type === 'image' && e.asset) for (const v of DEV) {
      if (!shown(e, v)) continue; const g = eff(e, v), q0 = tone(g.asset); if (!q0 || g.h > 90 || num(g.op, 100) < 60) continue;
      const cx = g.x + Math.min(g.h, g.w) / 2, cy = g.y + g.h / 2; let bg;
      for (let j = i - 1; j >= 0 && bg === undefined; j--) { const b = s.els[j], q = eff(b, v); if (!shown(b, v) || !(cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.h)) continue; if (b.type === 'image') bg = null; else if (['box', 'button'].includes(b.type) && q.bg) bg = val(q.bg); }
      if (bg === undefined) bg = val(eff(s, v).bg); if (!bg || ratio(bg, q0.c) >= 1.7) continue;
      const to = ratio(bg, '#ffffff') > ratio(bg, val(theme.ink)) ? '#ffffff' : val(theme.ink), k = g.asset + to; if (!made[k]) { made[k] = uid(); assets[made[k]] = { ...assets[g.asset], data: btoa(q0.t.replace(/#[0-9a-f]{6}/gi, to)) }; }
      const was = g.asset; if (v === 'd') { for (const u of ['t', 'm']) if (shown(e, u) && !over(e, u).asset) own(e, u).asset = was; e.asset = made[k]; } else own(e, v).asset = made[k];
    }
  }

  // Блок из макета src становится частью сайта dst: новые имена, свои файлы, цвета и шрифты основного макета.
  function take(src, i, dst, same) {
    const s = clone(src.sections[i]), ids = {}, m = same ? null : mapper(src.theme, dst.theme), weights = {};
    for (const a of Object.values(dst.assets)) if (a.kind === 'font') (weights[a.family] ||= []).push(num(a.weight, 400));
    const asset = id => { if (!id || !src.assets[id]) return undefined; if (!ids[id]) { const a = { ...src.assets[id] }; if (m && a.mime === 'image/svg+xml') try { const t = decodeURIComponent(escape(atob(a.data))), n = m.svg(t); if (n !== t) a.data = btoa(unescape(encodeURIComponent(n))); } catch { } const key = Object.keys(dst.assets).find(k => dst.assets[k].data === a.data); ids[id] = key || uid(); dst.assets[ids[id]] ||= a; } return ids[id]; };
    const paint = o => { if (m) for (const k of ['color', 'bg', 'bc', 'shadow']) if (o[k]) o[k] = m.css(o[k]); if (o.asset) o.asset = asset(o.asset); };
    s.id = uid(); s.src = { id: src.id, i }; paint(s); for (const v of DEV) if (s.o?.[v]) { paint(s.o[v]); if (m && s.o[v].menu) for (const k of ['ink', 'bg']) if (s.o[v].menu[k]) s.o[v].menu[k] = m.css(s.o[v].menu[k]); if (!same && s.o[v].bg === 'transparent') s.o[v].bg = '@bg'; }
    if (!same && s.bg === 'transparent') s.bg = '@bg';
    for (const e of s.els) { e.id = uid(); paint(e); for (const v of DEV) if (e.o?.[v]) paint(e.o[v]); if (m) refont(e, src, dst, weights); }
    if (m) legible(s, dst.theme, dst.assets); return s;
  }

  // ——— Сборка ———
  const FIX = ['header', 'hero', 'footer'], main = b => b.roles.filter(r => !FIX.includes(r)), fits = (a, b) => { const x = main(a), y = main(b); return x.length > 0 && x[0] === y[0] && y.every(r => x.includes(r)) && !b.roles.some(r => FIX.includes(r)); };
  const others = (c, b, style) => cards.filter(q => q.style === style && q.id !== c.id).flatMap(q => q.blocks.filter(n => n.ok && fits(b, n)).map(n => ({ c: q, b: n })));
  const tone = (p, s) => { let c = s.bg; const big = s.els.find(e => e.type === 'box' && e.w > PAGE.d * .9 && e.h > s.h * .8 && e.bg); if (big) c = big.bg; c = hex(p, c); return XD.HEX.test(c) && XD.lum(c) < .2; };
  async function build(style, { mode = 'mix', design, avoid, step = () => { } } = {}) {
    const L = cards.filter(c => c.style === style); if (!L.length) throw new Error('В библиотеке нет макетов этого стиля');
    const free = L.filter(q => q.id !== avoid), rich = free.filter(q => mode !== 'mix' || q.blocks.filter(b => b.ok && main(b).length && !b.roles.some(r => FIX.includes(r))).length > 2), c = L.find(q => q.id === design) || rnd(rich.length ? rich : free.length ? free : L); step(0, c.name);
    const base = { ...await site(c.id), id: c.id }, p = { ...newProject(), name: 'Новый сайт ' + style, theme: { ...base.theme }, font: base.font, head: base.head, style, admin: { system: '', notes: '', kind: 'admin', fill: 1 }, skeleton: c.id }; await fontsOf(base);
    for (const [k, a] of Object.entries(base.assets)) if (a.kind === 'font') p.assets[k] = a;
    const used = new Set([c.id]), from = new Set([c.id]); let dark = 0;
    for (const b of c.blocks) {
      let pickd = null; if (mode === 'mix' && b.ok && main(b).length && !b.roles.some(r => FIX.includes(r))) { const O = others(c, b, style), fresh = O.filter(o => !used.has(o.c.id)); const l = fresh.length ? fresh : O; if (l.length && Math.random() < .8) pickd = rnd(l); }
      step(1, b.name); let s;
      if (pickd) { const src = { ...await site(pickd.c.id), id: pickd.c.id }; await fontsOf(src); s = take(src, pickd.b.i, p, false); if (tone(p, s) && p.sections.length && tone(p, p.sections.at(-1))) s = take(base, b.i, p, true); else { used.add(pickd.c.id); from.add(pickd.c.id); } } else s = take(base, b.i, p, true);
      if (tone(p, s)) dark++; p.sections.push(s);
    }
    p.from = [...from]; uniq(p); XD.title(p); return p;
  }
  // Якоря не повторяются, главный заголовок один.
  function uniq(p) { const seen = {}; let h = 0; for (const s of p.sections) { if (s.anchor) { seen[s.anchor] = (seen[s.anchor] || 0) + 1; if (seen[s.anchor] > 1) s.anchor += '-' + seen[s.anchor]; } for (const e of s.els) if (e.tag === 'h1' && h++) e.tag = 'h2'; } }
  // Шрифты макета нужны на экране до замера строк.
  const ready = new Set();
  async function fontsOf(p) { await Promise.all(Object.values(p.assets).filter(a => a.kind === 'font' && !ready.has(a.family + a.weight + a.italic)).map(async a => { try { const f = new FontFace(a.family, b64bytes(a.data).buffer, { weight: String(a.weight || 'normal'), style: a.italic ? 'italic' : 'normal' }); await f.load(); document.fonts.add(f); ready.add(a.family + a.weight + a.italic); } catch { } })); }
  // Варианты замены для блока готовой страницы.
  const cardOf = id => cards.find(c => c.id === id);
  function options(p, s) { const c = cardOf(s.src?.id), b = c?.blocks[s.src.i]; if (!b) return []; const L = cards.filter(q => q.style === c.style).flatMap(q => q.blocks.filter(n => q.id === p.skeleton ? main(n)[0] && main(n)[0] === main(b)[0] : n.ok && fits(b, n)).map(n => ({ c: q, b: n }))); return L.some(o => o.c.id === c.id && o.b.i === b.i) ? L : [{ c, b }, ...L]; }
  async function swap(p, k, id, i) { const src = { ...await site(id), id }; await fontsOf(src); p.sections[k] = take(src, i, p, id === p.skeleton); uniq(p); return p; }
  function clean(p) { const used = new Set(p.sections.flatMap(s => s.els.flatMap(e => [e.asset, ...DEV.map(v => over(e, v).asset)]))); for (const k of Object.keys(p.assets)) if (p.assets[k].kind !== 'font' && !used.has(k)) delete p.assets[k]; return p; }
  // Один блок из библиотеки в открытый сайт.
  async function insert(id, i, at) {
    const src = { ...await site(id), id }; await fontsOf(src); if (!P.sections.length) { P.theme = { ...src.theme }; P.font = src.font; P.head = src.head; }
    const own_ = P.head && P.theme.dark, s = take(src, i, P, !own_ || same(P.theme, src.theme));
    if (!own_) { const fix = o => { for (const k of ['color', 'bg', 'bc']) if (o[k]?.[0] === '@') o[k] = src.theme[o[k].slice(1)] || o[k]; }; fix(s); for (const v of DEV) if (s.o?.[v]) fix(s.o[v]); for (const e of s.els) { fix(e); for (const v of DEV) if (e.o?.[v]) fix(e.o[v]); } }
    addFonts(P, src, s); P.sections.splice(at ?? P.sections.length, 0, s); uniq(P); return s;
  }
  const same = (a, b) => ['bg', 'soft', 'dark', 'accent', 'ink'].every(k => a[k] === b[k]);
  function addFonts(p, src, s) { const need = new Set(s.els.map(e => e.font)); for (const a of Object.values(src.assets)) if (a.kind === 'font' && need.has(a.family) && !Object.values(p.assets).some(q => q.kind === 'font' && q.family === a.family && num(q.weight, 400) === num(a.weight, 400) && !!q.italic === !!a.italic)) p.assets[uid()] = a; }
  // Пара шрифтов из макета для всего открытого сайта.
  async function fontsTo(p, id) {
    const src = await site(id); await fontsOf(src); const L = p.sections.flatMap(s => s.els), was = p.head || { font: p.font }; for (const a of Object.values(src.assets)) if (a.kind === 'font' && !Object.values(p.assets).some(q => q.data === a.data)) p.assets[uid()] = a;
    const weights = {}; for (const a of Object.values(src.assets)) if (a.kind === 'font') (weights[a.family] ||= []).push(num(a.weight, 400));
    for (const e of L) if (e.text) { const f = e.font || p.font, from = { font: p.font, head: { font: e.size > 26 || f === was.font && was.font !== p.font ? f : '' } }; e.font = f; refont(e, from, { font: src.font, head: src.head }, weights); }
    p.font = src.font; p.head = { ...src.head };
  }
  return { refresh, add, card, build, options, swap, clean, insert, fontsTo, site, cardOf, get cards() { return cards; }, halt() { stop = true; } };
})();
