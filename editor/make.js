// «Собрать сайт»: библиотека макетов и сборка страницы из блоков выбранного стиля.
'use strict';
const Make = (() => {
  const clone = o => JSON.parse(JSON.stringify(o)), lib = op => call('library', op), rnd = l => l[Math.floor(Math.random() * l.length)];
  let cards = [], every = []; const cache = new Map();
  // Встроенные примеры нужны, пока своих макетов в этом стиле мало. Настройка может показывать их всегда.
  let demo = 'auto', gone = [];
  async function refresh() { every = (await lib({ op: 'list' })).map(t => { try { return JSON.parse(t); } catch { return null; } }).filter(c => c?.blocks); const own_ = {}; for (const c of every) if (!c.demo) own_[c.style] = (own_[c.style] || 0) + 1; cards = every.filter(c => !gone.includes(c.id)).filter(c => !c.demo || demo === 'always' || demo !== 'never' && (own_[c.style] || 0) < 3); return cards; }
  // Шрифты примеров не лежат в программе: они берутся с Google Fonts при первом показе.
  async function hydrate(p) { await Promise.all(Object.entries(p.assets).map(async ([k, a]) => { if (!a.lazy) return; const f = await XD.font(a.sub || a.family, num(a.weight, 400), a.italic).catch(() => null); if (f?.data) { a.data = f.data; delete a.lazy; } else delete p.assets[k]; })); return p; }
  // Надпись чуть шире экрана (замена шрифта шире настоящего): уменьшаем, чтобы осталась целиком.
  function inpage(p) { for (const s of p.sections) for (const e of s.els) if (e.type === 'text' && !e.ctl && !e.lp && !e.rot) for (const v of DEV) { const o = v === 'd' ? e : e.o?.[v], W = PAGE[v]; if (!o?.size || !(o.w > 0) || !(o.x >= 0) || o.x > W * .35 || o.x + o.w <= W || o.w > W * 1.25) continue; const x = Math.min(o.x, SIDE[v]), k = Math.max(.75, Math.min(1, (W - x * 2) / o.w)); o.size = r1(o.size * k); o.w = r1(o.w * k); o.x = r1(Math.min(o.x, W - x - o.w)); } }
  // Забытая в макете надпись целиком под непрозрачной кнопкой или плашкой: не видна, но попала бы в ZIP и в чтение с экрана.
  function buried(p) {
    const solid = q => ['box', 'button'].includes(q.type) && !q.ctl && !q.hidden && !q.rot && num(q.op, 100) === 100 && num(q.radius) < 60 && /^(@|#[0-9a-f]{6}$)/i.test(q.bg || '');
    for (const s of p.sections) s.els.forEach((e, i) => { if (!['text', 'button'].includes(e.type) || e.ctl || e.hidden) return; for (const v of DEV) { const a = eff(e, v); if (!shown(e, v)) continue; if (s.els.slice(i + 1).some(q => { if (!solid(q) || !shown(q, v)) return false; const b = eff(q, v); return b.x <= a.x + 2 && b.y <= a.y + 2 && b.x + b.w >= a.x + a.w - 2 && b.y + b.h >= a.y + a.h - 2; })) ((e.o ||= {})[v] ||= {}).hide = true; } });
  }
  async function site(id) { if (cache.has(id)) return cache.get(id); const p = await hydrate(JSON.parse(await lib({ op: 'get', id }))); migrate(p); XD.tie(p); inpage(p); buried(p); if (cache.size > 7) cache.delete(cache.keys().next().value); cache.set(id, p); return p; }

  // ——— Карточка макета ———
  // Рисунок, а не подложка или стрелка: в контуре есть кривые.
  const drawn = d => { const t = atob(d); return /<(circle|ellipse)/.test(t) && /<path/.test(t) || (t.match(/ d="[^"]*"/g) || []).some(q => (q.match(/[csqa]/gi) || []).length > 3); };
  const CLEAN = 30;
  // Блок можно переставить, если его слои не заходят на соседей и соседи не заходят на него.
  function alone(p, i) {
    return DEV.every(v => { const H = eff(p.sections[i], v).h; if (over(p.sections[i], v).bg === 'transparent' || v === 'd' && p.sections[i].bg === 'transparent') return false; return p.sections[i].els.every(e => { if (!shown(e, v)) return true; const g = eff(e, v); return g.y > -CLEAN && g.y + g.h < H + CLEAN; }); });
  }
  // Ни один соседний блок не заходит на этот своими слоями: иначе после замены фото или кнопка соседа легли бы на чужой блок.
  function apart(p, i) {
    return alone(p, i) && DEV.every(v => { const H = p.sections.map(s => over(s, v).hide ? 0 : eff(s, v).h), at = k => H.slice(0, k).reduce((a, b) => a + b, 0), y0 = at(i), y1 = y0 + H[i];
      return p.sections.every((s, k) => k === i || over(s, v).hide || s.els.every(e => { if (e.fix || !shown(e, v)) return true; const g = eff(e, v), y = at(k) + g.y; return k < i ? y + g.h < y0 + CLEAN : y > y1 - CLEAN; })); });
  }
  // ——— Стыки ———
  // Соседи из одного макета подогнаны автором. Все остальные стыки подгоняем сами: блок вмещает всё своё и не заходит на чужое.
  const pair = (a, b) => a.id + '>' + b.id, native_ = (a, b) => !!a.src && !!b.src && a.src.id === b.src.id && b.src.i === a.src.i + 1;
  const seams = p => p.sections.slice(1).map((b, i) => pair(p.sections[i], b));
  function settle(p, keep = []) {
    const was = P, ok = new Set(keep); P = p; let n = 0;
    try { for (let i = 1; i < p.sections.length; i++) { const a = p.sections[i - 1], b = p.sections[i]; if (!ok.has(pair(a, b)) && !native_(a, b)) n += seam(p, a, b); } } finally { P = was; }
    return n;
  }
  function seam(p, a, b) {
    let n = 0; for (const v of DEV) {
      const live = s => { const l = layout(s, v); return [l, s.els.filter(e => shown(e, v) && !e.fix && l.map[e.id] && !l.map[e.id].hide).map(e => [e, l.map[e.id]])]; }, put = (o, k, x) => { if (v === 'd') o[k] = r1(x); else own(o, v)[k] = r1(x); };
      const wide = (e, g, h) => e.type !== 'text' && e.type !== 'button' && g.w >= PAGE[v] * .9 && g.y <= 2 && g.y + g.h >= h - 2;
      if (!over(a, v).hide) {
        const [l, L] = live(a), cap = Math.max(170, l.h * .45), low = L.filter(([, g]) => g.y + g.h > l.h + 1); let need = 0;
        for (const [e, g] of low) { const d = g.y + g.h - l.h; if (d <= cap) need = Math.max(need, d); else if (g.y >= l.h - 4) { if (v === 'd') { for (const u of ['t', 'm']) if (shown(e, u)) own(e, u).hide = false; own(e, 'd').hide = true; } else own(e, v).hide = true; n++; } }
        if (need) { for (const [e, g] of L) if (wide(e, g, l.h) && g.y + g.h < l.h + need) put(e, 'h', l.h + need - g.y); put(a, 'h', l.h + need); n++; }
      }
      if (!over(b, v).hide) {
        const [l, L] = live(b), up = Math.ceil(-Math.min(0, ...L.map(([, g]) => g.y)));
        if (up > 1 && up <= Math.max(170, l.h * .45)) { for (const [e, g] of L) if (wide(e, g, l.h) && g.y >= 0) put(e, 'h', g.h + up); else put(e, 'y', g.y + up); if (v !== 'd' && b.o?.[v]?.menu) b.o[v].menu.y += up; put(b, 'h', l.h + up); n++; }
        // Прозрачный блок показывал фон прежнего соседа.
        if (eff(b, v).bg === 'transparent') { put_(b, v, 'bg', '@bg'); n++; }
      }
    }
    if (n) legible(b, p.theme, p.assets); return n;
  }
  const put_ = (o, v, k, x) => { if (v === 'd') { for (const u of ['t', 'm']) if (over(o, u)[k] === undefined && o[k] !== undefined) own(o, u)[k] = o[k]; o[k] = x; } else own(o, v)[k] = x; };
  function card(p, id, style, thumb) {
    let y = 0; const blocks = p.sections.map((s, i) => { const b = { i, name: s.name, roles: s.roles || [], h: DEV.map(v => eff(s, v).h), y, ok: alone(p, i) }; y += s.h; return b; });
    const L = p.sections.flatMap(s => s.els), icons = new Map(), btn = new Map();
    for (const e of L) {
      const a = P_asset(p, e.asset); if (a?.mime === 'image/svg+xml' && a.data.length > 420 && !/arrow|prev|next|menu/i.test(a.name) && drawn(a.data) && e.w > 13 && e.w < 150 && e.h > 13 && e.h < 150 && a.data.length < 9000 && icons.size < 40) icons.set(a.data, { n: (e.alt || a.name).slice(0, 40), w: Math.round(e.w), h: Math.round(e.h), d: a.data });
      if (e.type === 'button') { const b = { bg: hex(p, e.bg), color: hex(p, e.color), radius: e.radius || 0, rr: e.rr, bw: e.bw || 0, bc: hex(p, e.bc), shadow: e.shadow, w: e.w, h: e.h, size: e.size, weight: e.weight, font: e.font, ls: e.ls, up: e.up }; const k = [b.bg, b.color, b.radius, b.bw, b.bc].join(); btn.has(k) || btn.size > 3 || btn.set(k, b); }
    }
    return { v: 2, id, name: p.name, style, H: y, thumb, blocks, theme: p.theme, head: p.head, font: p.font, icons: [...icons.values()], btn: [...btn.values()] };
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
    if (head) { t.it ? e.it = 1 : delete e.it; t.up ? e.up = 1 : delete e.up; } else { delete e.it; delete e.up; } delete e.fo; for (const q of Array.isArray(e.rt) ? e.rt : []) { delete q.weight; delete q.font; }
    const k = clamp(was / wide(e), .72, 1.12), z = o => { if (o.size) o.size = r1(o.size * k); }; z(e); for (const v of DEV) if (e.o?.[v]) { z(e.o[v]); delete e.o[v].font; delete e.o[v].weight; if (e.o[v].lh) e.o[v].lh = r1(e.o[v].lh / k * 100) / 100; } if (e.lh) e.lh = Math.round(e.lh / k * 1000) / 1000;
    // Строк не должно стать больше, а слово не должно вылезти за рамку ни на одном устройстве.
    on.forEach(([, o], i) => { const long = () => { const q = { ...e, ...o }; return had[i] === 1 ? wide(q) : wide({ ...q, text: q.text.split(/\s+/).join('\n') }); }; for (let j = 0; j < 14 && (rows(o) > had[i] || long() > o.w - .5); j++) o.size = r1(o.size * .97); });
  }
  // Одинаковые подписи после смены шрифта остаются одинаковыми: берём размер самой тесной из них.
  function refonts(L, from, dst, weights) {
    const G = {}; for (const e of L) { if (!e.text) continue; const k = [e.type, e.font, e.size, num(e.weight, 400), e.it || 0].join('|'); (G[k] ||= []).push(e); refont(e, from(e), dst, weights); }
    for (const g of Object.values(G)) for (const v of DEV) { const O = g.map(e => v === 'd' ? e : e.o?.[v]).filter(o => o?.size), lo = Math.min(...O.map(o => o.size)); if (O.length > 1) for (const o of O) if (o.size > lo && lo >= o.size * .86) { if (o.lh) o.lh = Math.round(o.lh * o.size / lo * 1000) / 1000; o.size = lo; } }
  }
  // Другие цвета для всего собранного сайта: переменные меняются сами, остальные оттенки сдвигаем вслед за ними.
  function recolor(p, to) {
    const m = mapper(p.theme, to), paint = o => { for (const k of ['color', 'bg', 'bc', 'shadow', 'flt', 'gt']) if (o[k]) o[k] = m.css(o[k]); };
    for (const a of Object.values(p.assets)) if (a.mime === 'image/svg+xml' && !/logo/i.test(a.name)) try { const t = decodeURIComponent(escape(atob(a.data))), n = m.svg(t); if (n !== t) a.data = btoa(unescape(encodeURIComponent(n))); } catch { }
    for (const s of p.sections) { for (const o of [s, ...DEV.map(v => s.o?.[v]).filter(Boolean)]) { paint(o); if (o.menu?.ink) o.menu.ink = m.css(o.menu.ink); if (o.menu?.bg) o.menu.bg = m.css(o.menu.bg); } for (const e of s.els) for (const o of [e, e.hv, ...(Array.isArray(e.rt) ? e.rt : []), ...DEV.map(v => e.o?.[v])]) if (o) paint(o); }
    p.theme = to; retint(p); for (const s of p.sections) legible(s, to, p.assets); return p;
  }
  // Текст на новом фоне должен читаться.
  function legible(s, theme, assets) {
    const val = c => { c = c && c[0] === '@' ? theme[c.slice(1)] : c; const n = nums(c); return XD.HEX.test(c || '') ? c : n && (n[3] ?? 1) > .75 ? toHex(n) : null; }, ratio = (a, b) => { const x = XD.lum(a), y = XD.lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    for (const [i, e] of s.els.entries()) if (e.type === 'text' || e.type === 'button') for (const v of DEV) {
      if (!shown(e, v)) continue; const g = eff(e, v), cx = g.x + g.w / 2, cy = g.y + g.h / 2; let bg = e.type === 'button' && g.bg ? val(g.bg) : undefined;
      for (let j = i - 1; j >= 0 && bg === undefined; j--) { const b = s.els[j], q = eff(b, v); if (!shown(b, v) || !(cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.h)) continue; if (b.type === 'image') bg = null; else if (b.type === 'box' && q.bg) bg = val(q.bg); }
      if (bg === undefined) bg = val(eff(s, v).bg); const c = val(g.color); if (!bg || !c || ratio(bg, c) >= ((g.size ?? 18) >= 24 || (g.size ?? 18) >= 18.6 && num(e.weight, 400) >= 700 ? 3 : 4.4)) continue; // порог WCAG AA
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
  // На время переноса текущим считаем новый сайт: иначе строки мерились бы без его шрифтов.
  function take(src, i, dst, same) { const was = P; P = { ...dst, assets: { ...src.assets, ...dst.assets }, fontNames: { ...src.fontNames, ...dst.fontNames } }; try { return move(src, i, dst, same); } finally { P = was; } }
  function move(src, i, dst, same) {
    const s = clone(src.sections[i]), ids = {}, m = same ? null : mapper(src.theme, dst.theme), weights = {};
    for (const a of Object.values(dst.assets)) if (a.kind === 'font') (weights[a.of || a.family] ||= []).push(num(a.weight, 400));
    const asset = id => { if (!id || !src.assets[id]) return undefined; if (!ids[id]) { const a = { ...src.assets[id] }; if (m && a.mime === 'image/svg+xml') try { const t = decodeURIComponent(escape(atob(a.data))), n = m.svg(t); if (n !== t) a.data = btoa(unescape(encodeURIComponent(n))); } catch { } const key = Object.keys(dst.assets).find(k => dst.assets[k].data === a.data); ids[id] = key || uid(); dst.assets[ids[id]] ||= a; } return ids[id]; };
    const paint = o => { if (m) for (const q of [o, o.hv, ...(Array.isArray(o.rt) ? o.rt : [])]) if (q) for (const k of ['color', 'bg', 'bc', 'shadow', 'flt', 'gt']) if (q[k]) q[k] = m.css(q[k]); if (o.asset) o.asset = asset(o.asset); if (o.slides) o.slides = o.slides.map(asset).filter(Boolean); };
    s.id = uid(); s.src = { id: src.id, i }; paint(s); for (const v of DEV) if (s.o?.[v]) { paint(s.o[v]); if (m && s.o[v].menu) for (const k of ['ink', 'bg']) if (s.o[v].menu[k]) s.o[v].menu[k] = m.css(s.o[v].menu[k]); if (m && s.o[v].menu?.panel) for (const k of ['ink', 'bg']) if (s.o[v].menu.panel[k]) s.o[v].menu.panel[k] = m.css(s.o[v].menu.panel[k]); if (!same && s.o[v].bg === 'transparent') s.o[v].bg = '@bg'; }
    if (!same && s.bg === 'transparent') s.bg = '@bg';
    for (const e of s.els) { e.id = uid(); paint(e); for (const v of DEV) if (e.o?.[v]) paint(e.o[v]); } if (m) refonts(s.els, () => src, dst, weights);
    // Вместе с блоком переезжает и его движение.
    for (const e of s.els) { if (m && e.fold?.color) e.fold.color = m.css(e.fold.color); for (const n of [e.an, e.lp?.an, ...DEV.map(v => e.o?.[v]?.an)]) { const a = n && !(dst.anims ||= []).some(q => q.name === n) && (src.anims || []).find(q => q.name === n); if (a) dst.anims.push({ ...a }); } }
    if (m) legible(s, dst.theme, dst.assets); return s;
  }

  // ——— Движение ———
  // В макетах движения нет, поэтому его задаёт стиль. Всё, что поставлено здесь, помечено am и снимается одним нажатием.
  const MOTION = { Simple: { an: 'fade', ad: .8, hv: 'light' }, Traditional: { an: 'fade', ad: 1.1, hv: 'light' }, Contemporary: { an: 'rise', ad: .8, hv: 'lift' }, Spirited: { an: 'side', ad: .7, hv: 'lift' }, Playful: { an: 'zoom', ad: .7, ae: 'cubic-bezier(.3,1.6,.5,1)', hv: 'zoom' } };
  function still(p) { for (const e of p.sections.flatMap(s => s.els)) if (e.am) { if (e.am & 1) for (const o of [e, ...DEV.map(v => e.o?.[v] || {})]) for (const k of ['an', 'at', 'ad', 'ae', 'adl', 'ao']) delete o[k]; if (e.am & 2) delete e.hv; delete e.am; } p.motion = 'off'; return p; }
  function alive(p, level = 'style') {
    still(p); if (level === 'off') return p; p.motion = level; const M = level === 'calm' ? { an: 'fade', ad: .8, hv: 'light' } : MOTION[p.style] || MOTION.Contemporary;
    p.sections.forEach((s, si) => {
      const first = si === 0, big = e => e.type !== 'text' && e.w > PAGE.d * .8, head = e => e.part === 'header' || e.fix || e.ctl || first && e.y < 130 || s.roles?.includes('header') && !s.roles.includes('hero');
      const unit = e => e.cd && !/^(navigation-item|tabs?)$/.test(e.cd[0]) ? e.cd[0] + ':' + e.cd[1] : '', boxes = {};
      for (const e of s.els) if (unit(e) && shown(e, 'd')) { const b = boxes[unit(e)] ||= [1e9, 1e9, -1e9, -1e9]; b[0] = Math.min(b[0], e.x); b[1] = Math.min(b[1], e.y); b[2] = Math.max(b[2], e.x + e.w); b[3] = Math.max(b[3], e.y + e.h); }
      for (const e of s.els) {
        if (!e.hv && (e.type === 'button' || e.type === 'image' && e.cd && e.hg && !/svg/.test(p.assets[e.asset]?.mime || ''))) { e.hv = e.type === 'button' ? { ...MOVE[M.hv] } : { tf: 'scale(1.06)' }; e.am = (e.am || 0) | 2; }
        if (e.nw > 2) { e.an = 'ticker'; e.at = 'loop'; e.ad = 12; e.ae = 'linear'; e.am = (e.am || 0) | 1; continue; }
        if (e.an || e.scrub || head(e) || big(e) || e.rot || e.mix || e.type === 'image' && !e.cd && e.w * e.h > PAGE.d * s.h * .5) continue; const u = unit(e); if (!u && e.type !== 'text' && e.type !== 'button' && e.type !== 'image') continue; if (!u && e.type === 'image' && e.w < 120) continue;
        if (e.type === 'text' && /^\D?\d[\d,.]*\s?[%+]?$/.test(e.text || '') && e.part === 'stats' && !/:/.test(e.text)) { e.an = 'count'; e.am = (e.am || 0) | 1; continue; }
        const b = u && boxes[u], side = (b ? b[0] + b[2] : e.x * 2 + e.w) / 2 < PAGE.d / 2; e.an = M.an === 'side' ? (side ? 'from-left' : 'from-right') : M.an; e.at = first ? 'load' : 'scroll'; e.ad = M.ad; if (M.ae) e.ae = M.ae; e.adl = r1((e.cd ? Math.min(4, e.cd[1]) : 0) * .08 + (first ? .1 : 0)); e.am = (e.am || 0) | 1;
        if (e.an === 'zoom' && b) for (const v of DEV) { if (!shown(e, v)) continue; const c = s.els.filter(q => unit(q) === u && shown(q, v)).map(q => eff(q, v)), x0 = Math.min(...c.map(q => q.x)), x1 = Math.max(...c.map(q => q.x + q.w)), y0 = Math.min(...c.map(q => q.y)), y1 = Math.max(...c.map(q => q.y + q.h)), g = eff(e, v), ao = `${Math.round(((x0 + x1) / 2 - g.x) / g.w * 100)}% ${Math.round(((y0 + y1) / 2 - g.y) / g.h * 100)}%`; if (v === 'd') e.ao = ao; else own(e, v).ao = ao; }
      }
    }); return p;
  }

  // ——— Сборка ———
  const FIX = ['header', 'hero', 'footer'], main = b => b.roles.filter(r => !FIX.includes(r)), fits = (a, b) => { const x = main(a), y = main(b); return x.length > 0 && x[0] === y[0] && y.every(r => x.includes(r)) && !b.roles.some(r => FIX.includes(r)); };
  const others = (c, b, style) => cards.filter(q => q.style === style && q.id !== c.id).flatMap(q => q.blocks.filter(n => n.ok && fits(b, n)).map(n => ({ c: q, b: n })));
  const tone = (p, s) => { let c = s.bg; const big = s.els.find(e => e.type === 'box' && e.w > PAGE.d * .9 && e.h > s.h * .8 && e.bg); if (big) c = big.bg; c = hex(p, c); return XD.HEX.test(c) && XD.lum(c) < .2; };
  async function build(style, { mode = 'mix', design, avoid, motion = 'style', step = () => { } } = {}) {
    const L = cards.filter(c => c.style === style); if (!L.length) throw new Error('В библиотеке нет макетов этого стиля');
    const free = L.filter(q => q.id !== avoid), rich = free.filter(q => mode !== 'mix' || q.blocks.filter(b => b.ok && main(b).length && !b.roles.some(r => FIX.includes(r))).length > 2), c = L.find(q => q.id === design) || rnd(rich.length ? rich : free.length ? free : L); step(0, c.name);
    const base = { ...await site(c.id), id: c.id }, p = { ...newProject(), name: 'Новый сайт ' + style, theme: { ...base.theme }, font: base.font, head: base.head, style, fm: { ...base.fm }, admin: { system: '', notes: '', kind: 'admin', fill: 1 }, skeleton: c.id }; await fontsOf(base);
    for (const [k, a] of Object.entries(base.assets)) if (a.kind === 'font') p.assets[k] = a;
    const used = new Set([c.id]), from = new Set([c.id]); let dark = 0;
    for (const b of c.blocks) {
      let pickd = null; if (mode === 'mix' && b.ok && apart(base, b.i) && main(b).length && !b.roles.some(r => FIX.includes(r))) { const O = others(c, b, style), fresh = O.filter(o => !used.has(o.c.id)); const l = fresh.length ? fresh : O; if (l.length && Math.random() < .8) pickd = rnd(l); }
      step(1, b.name); let s;
      if (pickd) { const src = { ...await site(pickd.c.id), id: pickd.c.id }; await fontsOf(src); s = take(src, pickd.b.i, p, false); if (tone(p, s) && p.sections.length && tone(p, p.sections.at(-1))) s = take(base, b.i, p, true); else { used.add(pickd.c.id); from.add(pickd.c.id); } } else s = take(base, b.i, p, true);
      if (tone(p, s)) dark++; p.sections.push(s);
    }
    settle(p); p.jv = 1; p.from = [...from]; uniq(p); XD.title(p); return alive(p, motion);
  }
  // Якоря не повторяются, главный заголовок один.
  function uniq(p) { const seen = {}; let h = 0; for (const s of p.sections) { if (s.anchor) { seen[s.anchor] = (seen[s.anchor] || 0) + 1; if (seen[s.anchor] > 1) s.anchor += '-' + seen[s.anchor]; } for (const e of s.els) if (e.tag === 'h1' && h++) e.tag = 'h2'; } }
  // Шрифты макета нужны на экране до замера строк.
  async function fontsOf(p) { await Promise.all(Object.values(p.assets).filter(a => a.kind === 'font').map(a => faceOn(a).catch(() => { }))); settleFonts(p); }
  // Варианты замены для блока готовой страницы.
  const cardOf = id => cards.find(c => c.id === id);
  function options(p, s) { const c = cardOf(s.src?.id), b = c?.blocks[s.src.i]; if (!b) return []; const L = cards.filter(q => q.style === c.style).flatMap(q => q.blocks.filter(n => q.id === p.skeleton ? main(n)[0] && main(n)[0] === main(b)[0] : n.ok && fits(b, n)).map(n => ({ c: q, b: n }))); return L.some(o => o.c.id === c.id && o.b.i === b.i) ? L : [{ c, b }, ...L]; }
  async function swap(p, k, id, i) { const src = { ...await site(id), id }, keep = seams(p); await fontsOf(src); p.sections[k] = take(src, i, p, id === p.skeleton); settle(p, keep); uniq(p); return alive(p, p.motion); }
  function clean(p) { const used = new Set(p.sections.flatMap(s => s.els.flatMap(e => [e.asset, ...(e.slides || []), ...DEV.map(v => over(e, v).asset)]))); for (const k of Object.keys(p.assets)) if (p.assets[k].kind !== 'font' && !used.has(k)) delete p.assets[k]; return p; }
  // Один блок из библиотеки в открытый сайт.
  async function insert(id, i, at) {
    const src = { ...await site(id), id }; await fontsOf(src); if (!P.sections.length) { P.theme = { ...src.theme }; P.font = src.font; P.head = src.head; }
    const own_ = P.head && P.theme.dark, s = take(src, i, P, !own_ || same(P.theme, src.theme));
    if (!own_) { const fix = o => { for (const k of ['color', 'bg', 'bc']) if (o[k]?.[0] === '@') o[k] = src.theme[o[k].slice(1)] || o[k]; }; fix(s); for (const v of DEV) if (s.o?.[v]) fix(s.o[v]); for (const e of s.els) { fix(e); for (const v of DEV) if (e.o?.[v]) fix(e.o[v]); } }
    addFonts(P, src, s); P.sections.splice(at ?? P.sections.length, 0, s); uniq(P); return s;
  }
  const same = (a, b) => ['bg', 'soft', 'dark', 'accent', 'ink'].every(k => a[k] === b[k]);
  function addFonts(p, src, s) { const need = new Set(s.els.map(e => e.font)); for (const a of Object.values(src.assets)) if (a.kind === 'font' && (need.has(a.family) || need.has(a.of)) && !Object.values(p.assets).some(q => q.kind === 'font' && q.family === a.family && num(q.weight, 400) === num(a.weight, 400) && !!q.italic === !!a.italic)) p.assets[uid()] = a; p.fm = { ...src.fm, ...p.fm }; }
  // Пара шрифтов из макета для всего открытого сайта.
  async function fontsTo(p, id) {
    const src = await site(id); await fontsOf(src); const L = p.sections.flatMap(s => s.els), was = p.head || { font: p.font }; for (const a of Object.values(src.assets)) if (a.kind === 'font' && !Object.values(p.assets).some(q => q.data === a.data)) p.assets[uid()] = a;
    const weights = {}; for (const a of Object.values(src.assets)) if (a.kind === 'font') (weights[a.of || a.family] ||= []).push(num(a.weight, 400));
    for (const e of L) if (e.text) e.font ||= p.font;
    for (const s of p.sections) refonts(s.els, e => ({ font: p.font, head: { font: e.size > 26 || e.font === was.font && was.font !== p.font ? e.font : '' } }), { font: src.font, head: src.head }, weights);
    p.font = src.font; p.head = { ...src.head }; p.fm = { ...src.fm, ...p.fm };
  }
  return { settle, seams, apart, alive, recolor, refresh, add, card, build, options, swap, clean, insert, fontsTo, site, cardOf, get cards() { return cards; }, get every() { return every; }, set demo(v) { demo = v; }, set hide(v) { gone = v || []; }, forget(id) { cache.delete(id); }, halt() { stop = true; } };
})();
