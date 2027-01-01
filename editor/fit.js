'use strict';
// Раскладка блоков, снятых с картинки, на планшете и телефоне. У снимка есть только вид для компьютера,
// поэтому части, лежащие друг на друге, держатся вместе и уменьшаются целиком, а отдельные встают рядом или друг под друга.
const Fit = (() => {
  const area = a => Math.max(0, a.w) * Math.max(0, a.h), R = a => a.x + a.w, B = a => a.y + a.h;
  const meet = (a, b) => Math.max(0, Math.min(R(a), R(b)) - Math.max(a.x, b.x)) * Math.max(0, Math.min(B(a), B(b)) - Math.max(a.y, b.y));
  const gapOf = (a, b) => Math.max(a.x - R(b), b.x - R(a), a.y - B(b), b.y - B(a));
  const frame = L => { const x = Math.min(...L.map(a => a.x)), y = Math.min(...L.map(a => a.y)); return { x, y, w: Math.max(...L.map(R)) - x, h: Math.max(...L.map(B)) - y }; };
  const beds = new WeakMap(); // цвет под надписью на снимке
  const isText = n => n.e.type === 'text', solid = n => n.e.type === 'box' || n.e.type === 'image';

  // Кто на ком лежит: у каждого элемента хозяин, самая маленькая плашка или картинка под ним.
  function tree(els) {
    const N = els.map(e => ({ e, x: e.x, y: e.y, w: e.w, h: e.h, kids: [] })), root = [];
    N.forEach((n, i) => { let p = null; for (let j = 0; j < N.length; j++) { const q = N[j]; if (j === i || !solid(q) || area(q) < area(n) * 1.15 || (j > i && solid(n)) || meet(q, n) < area(n) * .85) continue; if (!p || area(q) < area(p)) p = q; } n.up = p; (p ? p.kids : root).push(n); });
    return root;
  }
  const deep = n => [n, ...n.kids.flatMap(deep)], all = c => c.list.flatMap(deep);
  // Куски одного рисунка: перекрываются или касаются. Надписи между собой не склеиваются.
  function clusters(L) {
    const tiny = a => !isText(a) && a.e.type !== 'button' && (Math.min(a.w, a.h) < 16 || Math.min(a.w, a.h) < 40 && area(a) < 2600), C = L.filter(n => !tiny(n)).map(n => [n]), lone = [];
    const glue = (a, b) => { const m = meet(a, b); if (isText(a) && isText(b)) return false; if (isText(a) || isText(b)) return m > area(isText(a) ? a : b) * .6; return m > (Math.min(area(a), area(b)) || 1) * .25; };
    for (let go = true; go;) { go = false; for (let i = 0; i < C.length && !go; i++) for (let j = i + 1; j < C.length && !go; j++) if (C[i].some(a => C[j].some(b => glue(a, b)))) { C[i].push(...C.splice(j, 1)[0]); go = true; } }
    for (const n of L.filter(tiny)) { const q = C.filter(c => c.some(a => !isText(a) && (gapOf(a, n) < 5))).sort((a, b) => Math.max(...b.map(k => meet(k, n))) - Math.max(...a.map(k => meet(k, n))))[0]; if (q) q.push(n); else lone.push([n]); }
    for (let go = true; go;) { go = false; for (let i = 0; i < lone.length && !go; i++) for (let j = i + 1; j < lone.length && !go; j++) if (lone[i].some(a => lone[j].some(b => gapOf(a, b) < 24))) { lone[i].push(...lone.splice(j, 1)[0]); go = true; } }
    C.push(...lone);
    return C.map(list => ({ list, ...frame(list) }));
  }
  // Разрез по пустым полосам. Небольшой нахлёст соседей разрезу не мешает.
  function cut(C, p, s, ease) {
    const L = [...C].sort((a, b) => a[p] - b[p]), out = []; let end = -Infinity;
    for (const c of L) { const g = out.at(-1), t = g ? Math.min(c[s], Math.max(...g.map(q => q[s]))) * ease : 0; if (!g || c[p] >= end - Math.max(2, t)) out.push([c]); else g.push(c); end = Math.max(end, c[p] + c[s]); }
    return out;
  }
  const cols = C => { let r = cut(C, 'x', 'w', 0); return r.length > 1 ? r : cut(C, 'x', 'w', .45); };
  function rows(C) {
    const out = []; for (const r of cut(C, 'y', 'h', .12)) {
      const a = out.at(-1), A = a && cols(a), K = A && A.length > 1 && cols(r), fa = a && frame(a), fr = frame(r), card = q => q.some(c => c.list.some(n => n.kids.length > 1)), heads = q => q.every(c => c.list.every(n => isText(n) || n.e.type === 'button'));
      // Подписи под рядом картинок остаются каждая со своей картинкой.
      if (K && K.length === A.length && fr.y - B(fa) < 60 && !card(r) && !(heads(a) && !heads(r)) && K.every((q, i) => { const u = frame(q), w = frame(A[i]); return Math.min(R(u), R(w)) - Math.max(u.x, w.x) > Math.min(u.w, w.w) * .6; })) a.push(...r); else out.push(r);
    } return out;
  }

  function run(sec, v, first) {
    const W = PAGE[v], tab = v === 't', PAD = tab ? 36 : 20, map = new Map(), hide = new Set(), loose = new Set(); let menu = null;
    const fs = (s, k) => s > 22 ? clamp(Math.round(s * Math.max(k, tab ? .68 : .56)), Math.min(s, 20), tab ? 60 : 36) : Math.round(Math.max(Math.min(s, 14), s * k) * 2) / 2;
    const tall = (e, w, size) => textHeight({ ...e, size }, { ...e, w, size }), lineW = (e, size) => Math.ceil(textWidth({ ...e, size }));
    const put = (n, x, y, w, h, size) => map.set(n.e, { x, y, w, h, size });
    const round = n => n && n.e.type === 'box' && n.w < 190 && Math.abs(n.w - n.h) < n.w * .12 && (n.e.radius || 0) > n.w * .35;
    const oneLine = n => n.h < (n.e.size || 16) * 2;
    const ideal = n => isText(n) ? Math.min(n.w, oneLine(n) ? n.w : 1e9) : n.w;

    // Кусок целиком: ширина сжимается, надписи не мельче читаемого, и всё под выросшей надписью опускается.
    function rigid(c, x, y, k) {
      const N = all(c), T = N.filter(isText).map(n => ({ n, x: n.x, y: n.y, w: n.w, h: n.h })), steps = [];
      for (const band of cut(T, 'y', 'h', .2)) { let add = 0; for (const col of cut(band, 'x', 'w', .1)) { let s = 0; for (const t of col) { const e = t.n.e, size = round(t.n.up) ? e.size * k : e.size > 22 ? Math.round(Math.max(Math.min(e.size, 18), e.size * k)) : fs(e.size, k); let w = t.w * k; if (round(t.n.up)) { t.size = Math.round(size * 2) / 2; t.nw = w; t.nh = Math.min(tall(e, w, t.size), t.h * k); continue; } if (oneLine(t.n)) { const need = lineW(e, size) + 2, host = t.n.up, room = host ? Math.min(t.w * k + 1e4, (R(host) - t.x) * k - 6) : (R(c) - t.x) * k; w = Math.max(w, Math.min(need, Math.max(w, room))); } t.size = size; t.nw = w; t.nh = tall(e, w, size); s += Math.max(0, t.nh - t.h * k); } add = Math.max(add, s); } const f = frame(band); if (add > 1) steps.push({ y: f.y, b: B(f), add }); }
      const Y = q => y + (q - c.y) * k + steps.reduce((s, t) => s + (q >= t.b - 2 ? t.add : q > t.y ? t.add * (q - t.y) / (t.b - t.y) : 0), 0);
      for (const n of N) {
        const t = T.find(t => t.n === n), nx = x + (n.x - c.x) * k;
        if (t) { const al = n.e.align, d = t.nw - n.w * k; put(n, al === 'center' ? nx - d / 2 : al === 'right' ? nx - d : nx, Y(n.y), t.nw, t.nh, t.size); }
        else { const grow = !round(n) && solid(n) && deep(n).some(isText) || n.h > 200 && n.e.type === 'box'; put(n, nx, Y(n.y), n.w * k, grow ? Y(B(n)) - Y(n.y) : n.h * k, n.e.size && Math.max(12, n.e.size * k)); }
      }
      return Y(B(c));
    }
    const corner = (n, h) => n.w < 46 && n.h < 46 && !isText(n) && Math.min(Math.abs(n.x - h.x), Math.abs(R(n) - R(h))) < 12 && Math.min(Math.abs(n.y - h.y), Math.abs(B(n) - B(h))) < 12;
    // Станет ли тесно, если просто уменьшить кусок: надписи вырастают относительно места или налезают на соседей.
    function tight(c, k) {
      if (k < .5) return true; if (tab && c.list.some(n => n.e.type === 'image' && n.w > PAGE.d * .9 && n.h > 200)) return false; const T = all(c).filter(isText); let more = 0;
      for (const n of T) { if (round(n.up)) { if (n.e.size * k < 11) return true; continue; } const size = n.e.size > 22 ? Math.max(Math.min(n.e.size, 18), n.e.size * k) : fs(n.e.size, k); if (oneLine(n)) { const wide = lineW(n.e, size), next = T.filter(q => q !== n && q.x > n.x && Math.min(B(q), B(n)) - Math.max(q.y, n.y) > 4).map(q => q.x), room = (Math.min(n.up ? R(n.up) : R(c), ...next) - n.x) * k; if (wide > room + 2 && n.e.align !== 'center' || wide > (n.up ? n.up.w : c.w) * k) return true; } else { const th = tall(n.e, n.w * k, size); if (th > n.h * k * 1.6) return true; more = Math.max(more, th - n.h * k); } }
      return more > 90;
    }
    // Надписи, под которыми только фото: когда фото лежит иначе, им нужна своя подложка.
    const bare = (host, L) => { for (const n of L.flatMap(deep)) if (isText(n)) { let u = n.up; while (u && u !== host && u.e.type !== 'box') u = u.up; if (!u || u === host) loose.add(n); } };
    // Один кусок в отведённой ширине.
    function piece(c, x, y, w, P) {
      const N = all(c), texts = N.filter(isText), host = c.list.find(n => n.kids.length && area(n) > area(c) * .8), wide = c.w > W - PAD * 2 + 1;
      if (c.list.length === 1 && isText(c.list[0])) {
        const n = c.list[0], size = fs(n.e.size, tab ? .8 : .6), nw = oneLine(n) ? Math.min(w, Math.max(lineW(n.e, size) + 4, n.e.align ? 0 : 0)) : Math.min(w, Math.max(n.w, tab ? n.w : w)), nx = at(c, x, w, nw, P); const h = tall(n.e, nw, size); put(n, nx, y, nw, h, size); return y + h;
      }
      // Большая плашка с несколькими частями: плашка становится подложкой, части внутри раскладываются заново.
      const kk = (host && host.w >= PAGE.d * .97 ? W : w) / c.w;
      if (host && texts.length && c.w > w * (tab ? 1.2 : 1.6) && c.w > (tab ? 760 : 560) && tight(c, kk)) {
        const full = host.w >= PAGE.d * .97, hx = full ? 0 : x, hw = full ? W : w, inner = host.kids.concat(c.list.filter(n => n !== host && !corner(n, host))), f = frame(inner), px = full ? PAD : clamp((f.x - host.x) * .5, 14, 28), pt = clamp((f.y - host.y) * .7, 16, 48), pb = clamp((B(host) - B(f)) * .7, 16, 48), end = Math.max(place(clusters(inner), hx + px, y + pt, hw - px * 2, host) + pb, host.e.type === 'image' ? y + Math.min(host.h, host.h * hw / host.w) : 0);
        put(host, hx, y, hw, end - y);
        if (host.e.type === 'image') bare(host, inner);
        for (const n of c.list) if (n !== host && !inner.includes(n)) for (const q of deep(n)) { const s = clamp(hw / host.w, .5, 1), rx = q.x + q.w / 2 > host.x + host.w / 2, by = q.y + q.h / 2 > host.y + host.h / 2; put(q, rx ? hx + hw - (R(host) - q.x) * s : hx + (q.x - host.x) * s, by ? end - (B(host) - q.y) * s : y + (q.y - host.y) * s, q.w * s, q.h * s, q.e.size && fs(q.e.size, s)); }
        return end;
      }
      const edge = c.w >= PAGE.d * .97 && c.list.length === 1, aw = edge ? W : w, k = Math.min(1, aw / c.w), nx = edge ? 0 : at(c, x, w, c.w * k, P);
      if (edge && c.list.some(solid) && !texts.length && c.h < 120) { for (const n of N) put(n, n.x * W / PAGE.d, y + (n.y - c.y), n.w * W / PAGE.d, n.h, n.e.size); return y + c.h; }
      return rigid(c, nx, y, k);
    }
    // Место по ширине: что стояло по центру, стоит по центру, что справа, остаётся справа на планшете.
    const at = (c, x, w, nw, P) => { const l = c.x - P.x, r = R(P) - R(c); if (nw >= w - 1) return x; if (Math.abs(l - r) < Math.max(24, P.w * .04)) return x + (w - nw) / 2; return l > r * 1.6 && tab && l > P.w * .4 ? x + w - nw : x; };
    const need = C => { const N = C.flatMap(all), T = N.filter(isText); const own_ = C.some(c => c.list.some(n => n.kids.length > 1 && n.kids.some(isText))); if (!T.length) return Math.min(tab ? 90 : 60, frame(C).w * .4); const long = T.some(n => !oneLine(n) && n.h > 50); return Math.min(frame(C).w, Math.max(long ? tab ? 210 : 250 : 0, own_ ? Math.min(frame(C).w * .8, tab ? 150 : 230) : 0, ...T.filter(oneLine).map(n => Math.min(tab ? 200 : 170, lineW(n.e, fs(n.e.size, tab ? .7 : .6)) + (n.x - frame(C).x) * .75)))); };
    function place(C, x, y, w, P, cap = 0) {
      const S = rows(C); let low = null;
      for (const [i, row] of S.entries()) {
        const f = frame(row), rw = w - (i ? 0 : cap); if (low != null) { const g = f.y - low; y += g < 6 ? Math.max(0, g) : clamp(g * (tab ? .75 : .6), 8, tab ? 48 : 36); } low = B(f); y = line(row, x, y, rw, P);
      }
      return y;
    }
    function line(row, x, y, w, P) {
      if (row.length === 1) return piece(row[0], x, y, w, P);
      const K = cols(row), f = frame(row);
      if (K.length < 2) {
        const S = rows(row); if (S.length > 1) return place(row, x, y, w, P);
        // Надпись заходит на картинку: сначала картинка, под ней надписи.
        for (const c of [...row].sort((a, b) => a.list.some(isText) - b.list.some(isText) || a.y - b.y)) y = piece(c, x, y, w, P) + (tab ? 20 : 16); return y - (tab ? 20 : 16);
      }
      const F = K.map(frame), small = K.every(q => q.length === 1 && !all(q[0]).some(n => isText(n) && !oneLine(n))), real = K.map((q, i) => q.length === 1 && q[0].list.length === 1 && isText(q[0].list[0]) ? Math.min(F[i].w, lineW(q[0].list[0].e, fs(q[0].list[0].e.size, tab ? .8 : .6)) + 4) : first && y < 60 && F[i].h > (tab ? 84 : 60) && !all(q[0]).some(isText) ? F[i].w * (tab ? 84 : 60) / F[i].h : F[i].w), sum = real.reduce((a, b) => a + b, 0), gaps = F.slice(1).map((q, i) => Math.max(0, q.x - R(F[i])));
      // Мелочь, которая помещается в натуральную величину: кнопки, значки, логотип с названием.
      if (small && sum + gaps.reduce((s, g) => s + Math.min(g, 10), 0) <= w) {
        const spare = w - sum, want = gaps.map(g => Math.min(g, tab ? 40 : 24)), tot = want.reduce((a, b) => a + b, 0), z = tot > spare ? spare / tot : 1, used = sum + tot * z, mid = Math.abs(f.x + f.w / 2 - P.x - P.w / 2) < P.w * .05 && f.w < P.w * .8 && Math.max(0, ...gaps) < P.w * .25; let cx = mid ? x + (w - used) / 2 : x; const ends = [], far = gaps.findIndex(g => g > P.w * .25), H = []; 
        K.forEach((q, i) => { if (i && i - 1 === far && !mid) cx = Math.max(cx, x + w - real.slice(i).reduce((a, b) => a + b, 0) - want.slice(i).reduce((a, b) => a + b * z, 0)); const e = piece(q[0], cx, y, real[i], { ...F[i] }); H.push(e - y); ends.push(q[0]); cx += real[i] + (want[i] || 0) * z; });
        const top = Math.max(...H); ends.forEach((c, i) => { const d = (top - H[i]) * clamp((F[i].y + F[i].h / 2 - f.y) / f.h, 0, 1); if (d > .5) for (const n of all(c)) { const g = map.get(n.e); g.y += d; } }); return y + top;
      }
      const soft_ = q => q[0].list.length === 1 && isText(q[0].list[0]) && q[0].list[0].e.size > 20 && /\s/.test(q[0].list[0].e.text);
      if (small && !tab && K.length > 1 && real.every((q, i) => q < w || soft_(K[i]))) {
        const lines = [], full_ = menu && y < 60 ? w + 56 : w; let left = 0; K.forEach((q, i) => { const txt = soft_(q), g = 12; if (lines.length && (left - g >= real[i] || txt && left - g > 130)) { lines.at(-1).push(i); left -= g + Math.min(real[i], left - g); } else { left = (lines.length ? full_ : w) - real[i]; lines.push([i]); } });
        if (lines.length < K.length) { for (const l of lines) { let cx = x; const H = []; l.forEach((i, j) => { const nw = Math.min(real[i], x + (l === lines[0] ? w : full_) - cx), e = piece(K[i][0], cx, y, nw, F[i]); H.push(e - y); cx += nw + 12; }); const top = Math.max(...H); l.forEach((i, j) => { const d = (top - H[j]) / 2; if (d > .5) for (const n of all(K[i][0])) map.get(n.e).y += d; }); y += top + 12; } return y - 12; }
      }
      const k = Math.min(1, w / f.w), ns = K.map(need);
      if (F.every((q, i) => q.w * k >= ns[i] - 2)) return side(K, F, F.map(q => x + (q.x - f.x) * k + (w - f.w * k) / 2 * +(Math.abs(f.x + f.w / 2 - P.x - P.w / 2) < 30)), F.map(q => q.w * k), y);
      // Не помещаются все: по нескольку в ряд, иначе друг под друга.
      const arrow = q => q.every(c => c.w < 90 && !all(c).some(isText)); if (K.length > 2 && (arrow(K[0]) || arrow(K.at(-1)))) { const A = K.filter((q, i) => (i === 0 || i === K.length - 1) && arrow(q)), M = K.filter(q => !A.includes(q)), g = tab ? 20 : 16; y = line(M.flat(), x, y, w, P) + g; let ax = x + (w - A.reduce((s, q) => s + frame(q).w, 0) - 12 * (A.length - 1)) / 2, hi = y; for (const q of A) { const a = frame(q); hi = Math.max(hi, place(q, ax, y, a.w, a)); ax += a.w + 12; } return hi; }
      const g = tab ? 24 : 16, max = Math.max(...ns), per = Math.min(K.length - 1, Math.floor((w + g) / (max + g)));
      if (per > 1) { const cw = (w - g * (per - 1)) / per; for (let i = 0; i < K.length; i += per) { const q = K.slice(i, i + per), sh = (w - cw * q.length - g * (q.length - 1)) / 2 * (K.length > per); y = side(q, F.slice(i, i + per), q.map((_, j) => x + sh + j * (cw + g)), q.map(() => cw), y) + g; } return y - g; }
      for (const q of K) y = place(q, x, y, w, K.length > 2 ? frame(q) : P) + g; return y - g;
    }
    // Колонки рядом. Короткая колонка держит своё место по высоте относительно соседей.
    function side(K, F, xs, ws, y) {
      const top = Math.min(...F.map(q => q.y)), low = Math.max(...F.map(B)), ends = K.map((q, i) => place(q, xs[i], y, ws[i], F[i])), H = Math.max(...ends) - y;
      K.forEach((q, i) => { const free = H - (ends[i] - y), a = F[i].y - top, b = low - B(F[i]), d = a + b > 8 ? free * a / (a + b) : 0; if (d > .5) for (const c of q) for (const n of all(c)) map.get(n.e).y += d; });
      return y + H;
    }

    let root = tree(sec.els), top = 0; const bed = root.filter(n => root.length === 1 && n.w >= PAGE.d * .97 && n.h >= sec.h * .9 && n.kids.length);
    if (first) { // строка ссылок уходит под кнопку меню
      const nav = navOf(sec); if (nav) { const gone = new Set(nav); const go = n => gone.has(n.e) || (n.kids.length && !isText(n) && deep(n).slice(1).every(q => gone.has(q.e))); for (const n of root.flatMap(deep)) if (go(n)) { if (n.e.type === 'image' && n.h > 60) n.e.fit = 'cover'; else hide.add(n.e); } root = tree(sec.els.filter(e => !hide.has(e))); menu = 1; }
    }
    const whole = { list: root, ...(root.length ? frame(root) : {}) }, kw = W / PAGE.d, drawn = n => !isText(n) && n.e.type !== 'button' && !deep(n).some(isText);
    // Рваный край и полоски у верха и низа блока остаются у края и тянутся по ширине.
    const rim = bed.length ? [] : root.filter(n => drawn(n) && n.h < 70 && (n.y < 6 && B(n) < 76 || B(n) > sec.h - 6 && n.y > sec.h - 76) && (n.w > 300 || root.filter(q => q !== n && drawn(q) && q.h < 70 && Math.abs(q.y - n.y) < 40).length > 3)), low = rim.filter(n => n.y > sec.h / 2), high = rim.filter(n => !low.includes(n));
    let C = clusters(root.filter(n => !bed.includes(n) && !rim.includes(n)));
    // Бледный рисунок под надписью не занимает места: стоит там же, где стоял.
    const decor = C.filter(c => c.list.every(n => drawn(n) && n.e.type === 'image' && n.e.fit === 'contain') && C.some(q => q !== c && q.list.some(n => isText(n) && meet(n, c) > 40 && n.y < B(c) - 4 && c.y < B(n) - 4))); C = C.filter(c => !decor.includes(c));
    const f = C.length ? frame(C) : { x: 0, y: 0, w: PAGE.d, h: sec.h }, full = { x: 0, y: 0, w: PAGE.d, h: sec.h };
    const soft = q => q < 4 ? Math.max(0, q) : clamp(q * (tab ? .75 : .6), 8, tab ? 56 : 40), rimH = L => L.length ? frame(L).h * .7 : 0, lead = first && menu ? 16 : Math.max(soft(f.y), rimH(high) + (high.length ? 12 : 0)); let h;
    if (bed.length) { const n = bed[0], K = clusters(n.kids), g = frame(K), t = soft(g.y - n.y), photo = n.e.type === 'image'; if (!tight({ list: [n], x: n.x, y: n.y, w: n.w, h: n.h }, kw)) h = rigid({ list: [n], x: n.x, y: n.y, w: n.w, h: n.h }, 0, 0, kw); else { h = Math.max(place(K, PAD, t, W - PAD * 2, n) + soft(B(n) - B(g)), photo ? Math.min(n.h, n.h * kw) : 0); put(n, 0, 0, W, h); if (photo) bare(n, n.kids); } }
    else if (tab && !first && root.some(n => n.w > PAGE.d * .9) && !tight(whole, kw)) h = rigid({ ...whole, x: 0, y: 0, w: PAGE.d, h: sec.h }, 0, 0, kw);
    else {
      h = C.length ? place(C, PAD, lead, W - PAD * 2, full, menu ? 56 : 0) + Math.max(soft(sec.h - B(f)), rimH(low) + (low.length ? 12 : 0)) : sec.h * (rim.length ? .7 : 1);
      for (const n of rim.flatMap(deep)) { const s = .7, b = B(n) > sec.h / 2; put(n, n.x * kw, b ? h - (sec.h - n.y) * s : n.y * s, n.w * kw + .5, n.h * s); if (n.e.type === 'image') own(n.e, v).fit = 'fill'; }
      for (const c of decor) { const s = tab ? .7 : .55, cx = clamp((c.x + c.w / 2) * kw, c.w * s / 2, W - c.w * s / 2), cy = (c.y + c.h / 2) / sec.h * h; for (const n of c.list.flatMap(deep)) put(n, cx + (n.x - c.x - c.w / 2) * s, cy + (n.y - c.y - c.h / 2) * s, n.w * s, n.h * s); }
    }
    if (menu) { const r = [...map.values()].filter(g => g.y < 60 && g.h < 150), c = r.length ? Math.min(...r.map(g => g.y)) + Math.min(60, Math.max(...r.map(g => g.h))) / 2 : 37; menu = { x: W - PAD - 44, y: Math.max(8, Math.round(c - 22)), w: 44, h: 44 }; h = Math.max(h, 76); }
    const lit = h => { const q = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); return (q[0] * .3 + q[1] * .59 + q[2] * .11) / 255; };
    for (const n of loose) { const bed = beds.get(n.e), c = color(n.e.color || '@ink'); if (!bed || !/^#[0-9a-f]{6}$/i.test(c)) continue; const o = own(n.e, v); if (lit(c) < .5) { if (lit(bed) > .45) { o.bg = bed; o.shadow = `0 0 0 6px ${bed}`; } } else o.ts = '0 1px 8px rgba(0,0,0,.75)'; }
    // Записываем так же, как ручную правку на устройстве: дальше всё можно двигать.
    const so = own(sec, v); so.h = Math.max(1, Math.round(h)); so.baked = true; if (menu) so.menu = menu; else delete so.menu;
    for (const e of sec.els) { const o = own(e, v), g = map.get(e) || { x: PAD, y: 8, w: Math.min(e.w, 120), h: e.h, size: e.size }; for (const q of ['x', 'y', 'w', 'h', 'size']) if (g[q] != null && !(q === 'h' && e.type === 'text')) o[q] = r1(g[q]); if (hide.has(e)) o.hide = true; if (e.radius > 4 && g.w < e.w - 1) o.radius = r1(e.radius * clamp(g.w / e.w, .4, 1)); }
  }
  // Меню: четыре и больше коротких надписей в одну строку вверху первого блока и значки между ними.
  function navOf(sec) {
    const T = sec.els.filter(e => e.type === 'text' && e.size <= 24 && e.y < 260 && !/\n/.test(e.text) && e.text.trim().length > 1 && e.text.length < 34);
    let best = []; for (const t of T) { const m = t.y + t.size * .7, L = T.filter(q => Math.abs(q.y + q.size * .7 - m) < 9 && Math.abs(q.size - t.size) < 4); if (L.length > best.length) best = L; }
    if (best.length < 4) return null; const f = frame(best); return [...best, ...sec.els.filter(e => e.type === 'image' && e.w < 26 && e.h < 26 && e.y > f.y - 6 && B(e) < B(f) + 6 && e.x > f.x && e.x < R(f) + 40)];
  }
  // Если блок разложить не вышло, у него остаётся обычная раскладка программы.
  function apply(list, views = ['t', 'm']) {
    for (const s of list) {
      const first = P.sections[0] === s, nav = first && navOf(s); if (nav) for (const e of nav) if (e.type === 'text' && !e.link) e.link = '#';
      for (const v of views) try { run(s, v, first); } catch (e) { Fit.fail = String(e.message || e) + ' ' + (e.stack || ''); if (s.o) delete s.o[v]; for (const q of s.els) if (q.o) delete q.o[v]; }
    }
  }
  return { apply, navOf, beds };
})();
