// Работает внутри страницы с самого её начала и записывает движение, которое делают скрипты: GSAP, Framer Motion, свои обработчики прокрутки, печатающийся текст.
// Итог по сигналу «sb-mo» складывается в атрибуты элементов, оттуда его читает разбор страницы.
(() => {
  const T0 = performance.now(), now = () => performance.now() - T0, R = new Map(), W = new Map(), X = new Map(), r2 = v => Math.round(v * 100) / 100; let phase = [], pinned = null, off = false;
  // Кадры: окно невидимо, поэтому ведём их сами. Тяжёлые сцены замедляем, чтобы они не заняли всё время.
  let busy = 0, frames = 0; window.requestAnimationFrame = f => setTimeout(() => { const a = performance.now(); try { f(a); } finally { busy = busy * .9 + (performance.now() - a) * .1; frames++; } }, busy > 14 || frames > 60000 ? 400 : 16); window.cancelAnimationFrame = clearTimeout;
  const looks = (t, first) => { if (!t || !t.getBoundingClientRect || t.hasAttribute('data-sb-was')) return; try { const s = getComputedStyle(t); t.setAttribute('data-sb-was', JSON.stringify([s.opacity, s.transform, s.transitionDuration, s.transitionDelay, s.transitionTimingFunction, s.translate, s.scale])); } catch { } };
  window.IntersectionObserver = class { constructor(f) { this.f = f; } observe(t) { if (!t || !t.getBoundingClientRect) return; looks(t); setTimeout(() => { const r = t.getBoundingClientRect(); try { this.f([{ isIntersecting: true, intersectionRatio: 1, target: t, boundingClientRect: r, intersectionRect: r, rootBounds: null, time: performance.now() }], this); } catch { } }, 60); } unobserve() { } disconnect() { } takeRecords() { return []; } };
  const PROPS = ['opacity', 'transform', 'translate', 'scale', 'rotate', 'filter', 'clipPath'], pick = s => PROPS.map(p => s[p] || ''), probe = document.createElement('i');
  // Каждая запись: время, прокрутка, семь свойств.
  function mark(n, old) {
    if (!n.style || off) return; let L = R.get(n); if (!L) { if (R.size > 1500) return; L = []; if (old != null) { probe.style.cssText = old; L.push([now() - .1, scrollY, ...pick(probe.style)]); } else { const s = getComputedStyle(n); L.push([now() - .1, scrollY, s.opacity, s.transform === 'none' ? '' : s.transform, '', '', '', '', '']); } R.set(n, L); }
    const v = pick(n.style), z = L[L.length - 1]; if (v.every((q, i) => q === z[i + 2]) || L.length > 1400) return; if (now() - z[0] > 250) L.push([now() - .1, scrollY, ...z.slice(2)]); L.push([now(), scrollY, ...v]);
  }
  // Меняющийся текст: печать, смена слов, счётчики.
  function words(n) { if (off) return; const t = (n.textContent || '').trim(); if (t.length > 160) return; let L = X.get(n); if (!L) { if (X.size > 400) return; X.set(n, L = []); } if (L.length < 1200 && (!L.length || L[L.length - 1][1] !== t)) L.push([now(), t]); }
  const leaf = n => { n = n.nodeType === 3 ? n.parentElement : n; return n && !/^(SCRIPT|STYLE|HEAD|TITLE|BODY|HTML|TEXTAREA|OPTION)$/.test(n.tagName) && n.childElementCount < 40 ? n : null; };
  const see = l => { for (const m of l) { if (m.type === 'attributes') mark(m.target, m.oldValue || ''); else { const n = leaf(m.target); if (!n) continue; if (!X.has(n) && m.type === 'characterData') { X.set(n, [[now() - .1, String(m.oldValue || '').trim()]]); } if (m.type === 'childList' && [...m.addedNodes, ...m.removedNodes].some(q => q.nodeType === 1 && q.tagName !== 'BR' && q.tagName !== 'SPAN')) continue; words(n); } } };
  const mo = new MutationObserver(see); mo.observe(document, { subtree: true, childList: true, characterData: true, characterDataOldValue: true, attributes: true, attributeFilter: ['style'], attributeOldValue: true });
  // Web Animations: ключевые кадры известны точно.
  const add = (n, kf, t, src) => { try { if (!n || !kf || !kf.length || off) return; const L = W.get(n) || []; if (L.length > 30) return; L.push({ at: now(), y: scrollY, kf, t, src }); W.set(n, L); } catch { } };
  const anim = Element.prototype.animate; if (anim) Element.prototype.animate = function (k, o) { const a = anim.call(this, k, o); try { add(this, a.effect.getKeyframes(), a.effect.getTiming(), 'js'); } catch { } return a; };
  document.addEventListener('transitionrun', e => { const n = e.target; if (!n.getAnimations || e.pseudoElement || !/opacity|transform|translate|scale|rotate|filter|clip-path/.test(e.propertyName)) return; for (const a of n.getAnimations()) if (a.transitionProperty === e.propertyName) add(n, a.effect.getKeyframes(), a.effect.getTiming(), 'css'); }, true);

  // ——— Итоги ———
  const px = (v, n) => String(v || '').replace(/translate(X|Y|3d)?\(([^)]*)\)/gi, (m, k, a) => `translate${k || ''}(${a.split(',').map((q, i) => /%/.test(q) ? parseFloat(q) / 100 * (k === 'Y' || i === 1 ? n.offsetHeight : n.offsetWidth) + 'px' : /v[wh]/.test(q) ? parseFloat(q) / 100 * (/vw/.test(q) ? innerWidth : innerHeight) + 'px' : /r?em/.test(q) ? parseFloat(q) * 16 + 'px' : q.trim()).join(',')})`);
  function state(v, n) {
    const [op, tf, tl, sc, ro, fl, cl] = v, o = { o: op === '' || op == null ? 1 : +op, x: 0, y: 0, a: 0, s: 1, sy: 1, b: 0, c: cl && cl !== 'none' ? cl : '' };
    try { if (tf && tf !== 'none') { const m = new DOMMatrixReadOnly(px(tf, n)); o.x = m.m41; o.y = m.m42; const k = Math.hypot(m.a, m.b); o.a = Math.atan2(m.b, m.a) * 180 / Math.PI; o.s = r2(k * 100) / 100; o.sy = k ? (m.a * m.d - m.b * m.c) / k : 1; const q = /rotate(?:Z)?\((-?[\d.]+)(deg|turn|rad)/.exec(tf); if (q) o.a = +q[1] * { deg: 1, turn: 360, rad: 180 / Math.PI }[q[2]]; } } catch { }
    if (tl && tl !== 'none') { const q = px(`translate(${tl.trim().split(/\s+/).slice(0, 2).join(',')})`, n).match(/-?[\d.]+(?=px)/g) || []; o.x += +q[0] || 0; o.y += +q[1] || 0; } if (sc && sc !== 'none') { const q = sc.split(/\s+/).map(x => /%/.test(x) ? parseFloat(x) / 100 : +x); o.s *= q[0]; o.sy *= q[1] ?? q[0]; } if (ro && ro !== 'none') o.a += parseFloat(ro) * (/turn/.test(ro) ? 360 : /rad/.test(ro) && !/grad/.test(ro) ? 180 / Math.PI : 1) || 0; const b = /blur\(([\d.]+)px/.exec(fl || ''); if (b) o.b = +b[1]; return o;
  }
  const far = (a, b) => Math.abs(a.o - b.o) * 100 + Math.hypot(a.x - b.x, a.y - b.y) + Math.abs(a.a - b.a) + Math.abs(a.s - b.s) * 100 + Math.abs(a.sy - b.sy) * 100 + Math.abs(a.b - b.b) * 4 + (a.c !== b.c ? 30 : 0), KEYS = ['o', 'x', 'y', 'a', 's', 'sy', 'b'];
  const rel = (q, z) => ({ o: q.o, x: q.x - z.x, y: q.y - z.y, a: q.a - z.a, s: z.s ? q.s / z.s : q.s, sy: z.sy ? q.sy / z.sy : q.sy, b: q.b, c: q.c }), mix = (a, b, k) => { const o = { c: a.c }; for (const f of KEYS) o[f] = a[f] + (b[f] - a[f]) * k; return o; };
  const css = q => { const t = []; if (Math.abs(q.x) > .3 || Math.abs(q.y) > .3) t.push(`translate(${r2(q.x)}px,${r2(q.y)}px)`); if (Math.abs(q.a) > .2) t.push(`rotate(${r2(q.a)}deg)`); if (Math.abs(q.s - 1) > .004 || Math.abs(q.sy - 1) > .004) t.push(`scale(${r2(q.s * 100) / 100},${r2(q.sy * 100) / 100})`); return t.join(' ') || 'none'; };
  const fits = (P, f, d) => P.some(q => f === 'c' ? q.c : Math.abs(q[f] - d) > (f === 'o' ? .03 : f[0] === 's' ? .004 : .3));
  // Оставляем только те кадры, без которых движение исказится.
  function thin(L, max) { let P = [0, L.length - 1]; while (P.length < max) { let best = 0, at = -1; for (let i = 0; i + 1 < P.length; i++) { const a = L[P[i]], b = L[P[i + 1]]; for (let j = P[i] + 1; j < P[i + 1]; j++) { const d = far(L[j][1], mix(a[1], b[1], (L[j][0] - a[0]) / (b[0] - a[0] || 1))); if (d > best) { best = d; at = j; } } } if (best < 1.2) break; P.push(at); P.sort((a, b) => a - b); } return P.map(i => L[i]); }
  const body = L => { const S = L.map(q => q[1]), a = L[0][0], d = L[L.length - 1][0] - a || 1, mv = ['x', 'y', 'a'].some(f => fits(S, f, 0)) || fits(S, 's', 1) || fits(S, 'sy', 1), op = fits(S, 'o', 1), bl = fits(S, 'b', 0), cl = fits(S, 'c'); return L.map(([t, q]) => `${r2((t - a) / d * 100)}%{${mv ? `transform:${css(q)};` : ''}${op ? `opacity:${r2(q.o)};` : ''}${bl ? `filter:blur(${r2(q.b)}px);` : ''}${cl ? `clip-path:${q.c || 'inset(0)'};` : ''}}`).join(''); };
  // Подготовка перед движением (элемент спрятали заранее и ждут) в само движение не входит.
  function trim(L) { while (L.length > 2 && (far(L[0][1], L[1][1]) < 1.5 || L[1][0] - L[0][0] < 24 && far(L[0][1], L[1][1]) > 8)) L = L.slice(1); return L; }
  function judge(n, L) {
    const S = L.map(q => [q[0], state(q.slice(2), n), q[1]]); for (let i = 1; i < S.length; i++) { const d = S[i][1].a - S[i - 1][1].a; if (Math.abs(d) > 180) S[i][1].a -= Math.round(d / 360) * 360; }
    const [i0, i1] = phase, z = S[S.length - 1][1], calm = S.filter(q => q[0] >= i0 && q[0] <= i1);
    // Крутится само по себе, пока страницу никто не трогает: это постоянное движение.
    if (calm.length > 24 && i1 - calm[calm.length - 1][0] < 500 && calm[calm.length - 1][0] - calm[0][0] > 2500 && !calm.some((q, i) => i && q[0] - calm[i - 1][0] > 700)) {
      const a = calm[0], b = calm[calm.length - 1], span = b[0] - a[0], at = t => { let i = calm.findIndex(q => q[0] >= t); if (i <= 0) return calm[i < 0 ? calm.length - 1 : 0][1]; const p = calm[i - 1], q = calm[i]; return mix(p[1], q[1], (t - p[0]) / (q[0] - p[0] || 1)); };
      const turn = b[1].a - a[1].a; if (Math.abs(turn) > 20 && calm.every((q, i) => !i || (q[1].a - calm[i - 1][1].a) * turn >= -.01)) return { k: 'loop', d: r2(Math.min(60, 360 / Math.abs(turn) * span / 1000)), e: 'linear', b: `from{transform:none}to{transform:rotate(${turn > 0 ? 360 : -360}deg)}` };
      const size = Math.max(...KEYS.map(f => 0), ...calm.map(q => far(q[1], a[1]))); if (size < 1.5) return null; let T = 0; for (let t = 400; t < span * .75; t += 40) { let e = 0, m = 0; for (let u = 0; u < span - t; u += 60) { e += far(at(a[0] + u), at(a[0] + u + t)); m++; } if (m > 8 && e / m < size * .05) { T = t; break; } }
      const run = ['x', 'y'].find(f => Math.abs(b[1][f] - a[1][f]) > 15 && calm.every((q, i) => !i || (q[1][f] - calm[i - 1][1][f]) * (b[1][f] - a[1][f]) >= -.01)); if (!T && run) { const v = (b[1][run] - a[1][run]) / span, len = (run === 'x' ? n.scrollWidth : n.scrollHeight) / 2; return { k: 'loop', d: r2(len / Math.abs(v) / 1000), e: 'linear', b: `from{transform:none}to{transform:translate${run.toUpperCase()}(${v < 0 ? -r2(len) : r2(len)}px)}` }; }
      const P = calm.filter(q => q[0] <= a[0] + (T || span)).map(q => [q[0], rel(q[1], { ...z, x: 0, y: 0, a: 0, s: 1, sy: 1 })]); return { k: 'loop', d: r2((T || span) / 1000), e: 'linear', dir: T ? '' : 'alternate', b: body(thin(P, 12)) };
    }
    // Двигается вместе с прокруткой: запоминаем, при какой прокрутке какой вид.
    const Y = new Map(); for (const q of S) Y.set(q[2], q[1]); const ys = [...Y.keys()].sort((a, b) => a - b), dist = ys.reduce((s, y, i) => s + (i ? far(Y.get(y), Y.get(ys[i - 1])) : 0), 0), moved = ys.filter((y, i) => i && far(Y.get(y), Y.get(ys[i - 1])) > .8).length;
    const back = S[S.length - 1][2] <= ys[0] && ys.length > 1; if (moved > 3 && dist > 12 && (back && S.length / ys.length < 4 || moved > 9)) { const base = Y.get(ys[0]), P = thin(ys.map(y => [y, rel(Y.get(y), { ...base, x: 0, y: 0, a: 0, s: 1, sy: 1 })]), 8); return { k: 'scrub', p: P.map(([y, q]) => [Math.round(y), r2(q.x), r2(q.y), r2(q.a), r2(q.s), r2(q.o)]) }; }
    // Обычное появление: от первого вида до того, что остался.
    if (back) { while (S.length > 2 && S[S.length - 1][2] <= ys[0]) S.pop(); return S.length > 2 ? appear(n, S) : null; } return appear(n, S);
  }
  function appear(n, S) {
    const z = S[S.length - 1][1];
    const i = S.findIndex(q => far(q[1], z) > 3); if (i < 0) return null; let j = S.length - 1; while (j > i + 1 && far(S[j - 1][1], z) < .5) j--; let from = S.slice(i, j + 1); for (let k = from.length - 1; k > 0; k--) if (from[k][0] - from[k - 1][0] > 900) { from = from.slice(k - 1); from[0] = [from[1][0] - 16, from[0][1]]; break; } if (far(from[0][1], z) < 3 || z.o < .2 && from[0][1].o >= z.o) return null;
    const c = getComputedStyle(n), sec = v => Math.max(...String(v).split(',').map(q => parseFloat(q) * (/ms/.test(q) ? 1 : 1000) || 0)), tr = from.length <= 3 ? sec(c.transitionDuration) : 0, L2 = tr ? [[0, rel(from[0][1], z)], [tr, rel(z, z)]] : trim(thin(from.map(q => [q[0], rel(q[1], z)]), 7));
    const d1 = L2[L2.length - 1][0] - L2[0][0]; if (!tr && d1 < 60) return null; return { k: 'in', d: r2(Math.min(4000, tr || d1) / 1000), t: tr ? from[0][0] : L2[0][0], e: tr ? c.transitionTimingFunction.split(/,(?![^(]*\))/)[0] : 'linear', b: body(L2) };
  }
  function known(n, L) {
    const loop = L.find(q => q.t.iterations === Infinity), end = getComputedStyle(n), F = q => { const K = q.kf.map(k => [(k.computedOffset ?? k.offset ?? 0) * 1000, state(PROPS.map(p => k[p] ?? ''), n), k.easing]); return K; };
    const of = (q, k) => { const K = F(q), z = k === 'loop' ? { x: 0, y: 0, a: 0, s: 1, sy: 1 } : K[K.length - 1][1]; return body(K.map(([t, v]) => [t, rel(v, z)])); }, e = q => { const v = q.t.easing && q.t.easing !== 'linear' ? q.t.easing : q.kf[0]?.easing || 'linear'; return v; };
    if (loop) return { k: 'loop', d: r2(+loop.t.duration / 1000) || 1, dl: r2(Math.max(0, loop.t.delay || 0) / 1000), e: e(loop), dir: loop.t.direction === 'normal' ? '' : loop.t.direction, b: of(loop, 'loop') };
    // Свойства одного появления сайт часто запускает по отдельности: собираем их вместе.
    const g = L.filter(q => q.at - L[0].at < 700), one = {}; for (const q of g) { const K = F(q); if (K.length < 2 || far(K[0][1], K[K.length - 1][1]) < 3) continue; const end = K[K.length - 1][1]; for (const f of [...KEYS, 'c']) if (K[0][1][f] !== end[f]) one[f] = [K[0][1][f], end[f]]; one.q = !one.q || q.t.duration > one.q.t.duration ? q : one.q; } if (!one.q) return null;
    if (g.length === 1) { const K = F(one.q); if (K[K.length - 1][1].o < .2) return null; return { k: 'in', d: r2(+one.q.t.duration / 1000), dl: r2(Math.max(0, one.q.t.delay || 0) / 1000), t: one.q.at, e: e(one.q), b: of(one.q, 'in') }; }
    const a = { o: 1, x: 0, y: 0, a: 0, s: 1, sy: 1, b: 0, c: '' }, z = { ...a }; for (const f of [...KEYS, 'c']) if (one[f]) [a[f], z[f]] = one[f]; if (z.o < .2) return null; return { k: 'in', d: r2(+one.q.t.duration / 1000), dl: r2(Math.max(0, one.q.t.delay || 0) / 1000), t: one.q.at, e: e(one.q), b: body([[0, rel(a, z)], [1000, rel(z, z)]]) };
  }
  function lines(n, L) {
    if (L.length < 4 || !n.isConnected) return; const V = L.map(q => q[1]), num = V.map(v => /^\D{0,3}\d[\d\s,.]*\D{0,4}$/.test(v) && !/:/.test(v) ? +v.replace(/[^\d]/g, '') : NaN);
    if (num.filter(v => v >= 0).length > V.length * .9) { const up = num.every((v, i) => !i || !(v < num[i - 1])); if (up && L[L.length - 1][0] - L[0][0] < 8000 && num[num.length - 1] > num[0]) n.setAttribute('data-sb-num', V[V.length - 1]); return; }
    const pre = (a, b) => a.startsWith(b) || b.startsWith(a), typed = V.filter((v, i) => i && pre(v, V[i - 1]) && Math.abs(v.length - V[i - 1].length) < 3).length > V.length * .7; let out = typed ? V.filter((v, i) => v.length > 2 && v.length > (V[i - 1] ?? '').length && i + 1 < V.length && v.length > V[i + 1].length) : V.filter(v => v.length > 1); out = [...new Set(out)]; if (typed && !out.length) { const m = V.reduce((a, b) => b.length > a.length ? b : a, ''); if (m.length > 3) out = [m]; } if (!out.length || !typed && out.length < 2 || out.length > 14 || out.every(v => /^[\d\s:.,%+$\/-]*$/.test(v))) return;
    const gap = L.map((q, i) => i ? q[0] - L[i - 1][0] : 0).slice(1).sort((a, b) => a - b), ms = Math.round(gap[gap.length >> 1]); if (!typed && ms < 600) return; n.setAttribute('data-sb-words', JSON.stringify({ w: out, k: typed ? 'type' : 'swap', ms: Math.max(typed ? 30 : 800, Math.min(8000, ms)), hold: typed ? Math.round(Math.min(5000, Math.max(600, gap[gap.length - 1]))) : 0 })); (pinned ||= []).push([n, out[0]]);
  }
  addEventListener('sb-idle', e => { phase[phase.length] = now(); });
  // Дальше страницу разбирают: запоминаем найденное и держим меняющийся текст на первом слове.
  addEventListener('sb-mo', () => {
    if (off) return; see(mo.takeRecords()); mo.disconnect(); off = true; if (!phase.length) phase = [0, 0]; const all = [];
    for (const [n, L] of X) try { lines(n, L); } catch { }
    for (const n of new Set([...W.keys(), ...R.keys()])) { if (!n.isConnected || n === document.body || n === document.documentElement) continue; let q = null; try { q = W.has(n) && known(n, W.get(n)) || R.has(n) && judge(n, R.get(n)); } catch { } if (q && (q.b || q.p)) all.push([n, q]); }
    // Задержка внутри одной волны: соседи появляются друг за другом.
    const I = all.filter(q => q[1].k === 'in').sort((a, b) => a[1].t - b[1].t); let w = 0, last = -1e9; for (const [, q] of I) { if (q.t - last > 350 || q.t - w > 2500) w = q.t; last = q.t; q.dl = r2(Math.min(2.5, (q.dl || 0) + (q.t - w) / 1000)); delete q.t; }
    for (const [n, q] of all) n.setAttribute('data-sb-mo', JSON.stringify(q));
    // Сайт спрятал блок обратно, когда страницу вернули наверх. На странице он есть, поэтому показываем.
    for (const [n, q] of all) { if (q.k !== 'in' || +getComputedStyle(n).opacity > .15) continue; const a = W.get(n), b = R.get(n), z = a ? a[a.length - 1] : { at: b[b.length - 1][0], y: b[b.length - 1][1] }; if (z.at < (phase[1] || 0) || z.y > 40) continue; for (const [k, v] of [['opacity', '1'], ['transform', 'none'], ['translate', 'none'], ['scale', 'none'], ['visibility', 'visible']]) n.style.setProperty(k, v, 'important'); }
    if (pinned) { const hold = () => { for (const [n, t] of pinned) if (n.textContent.trim() !== t) n.textContent = t; }; hold(); new MutationObserver(hold).observe(document.documentElement, { subtree: true, childList: true, characterData: true }); }
  });
})();
