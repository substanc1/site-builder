// Меню сайта: кнопка-бургер, выезжающая панель, подпункты и выпадающие списки на компьютере.
'use strict';
const HEX6 = /^#[0-9a-f]{6}$/i, ratioOf = (a, b) => { const L = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; }, x = L(a), y = L(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
// Цвет, который точно читается на фоне: сначала пробуем родной.
const readable = (bg, ...want) => { if (!HEX6.test(bg)) return want.find(c => HEX6.test(c)) || '#111111'; const w = want.find(c => HEX6.test(c) && ratioOf(c, bg) >= 4.5); return w || (ratioOf('#ffffff', bg) >= ratioOf('#15191c', bg) ? '#ffffff' : '#15191c'); };
const ARROW = /chevron|caret|drop.?down|arrow.?down|раскр/i;
const isHead = s => !!s.roles?.includes('header');
// Знак «есть подпункты»: стрелочка рядом со ссылкой.
const chevronOf = (e, s) => s.els.find(q => q.type === 'image' && ARROW.test((q.name || '') + ' ' + (P.assets[q.asset]?.name || '')) && q.w < 60 && Math.abs(q.y + q.h / 2 - e.y - e.h / 2) < 16 && q.x - e.x - e.w > -14 && q.x - e.x - e.w < 44);
const isNav = e => !e.hidden && e.link && (e.type === 'text' || e.type === 'button') && (!e.part || e.part === 'header');
function subOf(e, s) {
  if (Array.isArray(e.sub)) return e.sub; if (!isHead(s) || !isNav(e) || !chevronOf(e, s)) return [];
  const ru = /[а-яё]/i.test(e.text || ''); return [1, 2, 3].map(i => ({ t: (ru ? 'Страница ' : 'Page ') + i, l: '#', ph: 1 }));
}
// Что лежит под точкой: цвет подложки или пусто, если там фото.
function underAt(s, v, map, x, y) {
  for (const b of [...s.els].reverse()) { const g = map[b.id], e = eff(b, v); if (b.hidden || g.hide || !['box', 'image', 'video'].includes(e.type) || x < g.x || x > g.x + g.w || y < g.y || y > g.y + g.h) continue; if (e.type !== 'box') { if (g.w > 120) return ''; continue; } const c = color(e.bg); if (HEX6.test(c) && num(e.op, 100) > 60) return c; }
  const c = color(eff(s, v).bg); return HEX6.test(c) ? c : '';
}
// На планшете строка ссылок сворачивается под кнопку вместе со своими подложками и стрелочками. Место кнопки: конец этой строки.
function tuck(s, v, map) {
  const on = e => !e.hidden && !map[e.id].hide, cy = g => g.y + g.h / 2, W = PAGE[v], rows = [];
  for (const e of s.els) if (on(e) && isNav(e)) { const g = map[e.id], r = rows.find(r => Math.abs(cy(map[r[0].id]) - cy(g)) < 14); if (r) r.push(e); else rows.push([e]); }
  const R = rows.sort((a, b) => b.length - a.length)[0]; if (!R || R.length < 4) return null;
  const G = R.map(e => map[e.id]), l = Math.min(...G.map(g => g.x)), r = Math.max(...G.map(g => g.x + g.w)), t = Math.min(...G.map(g => g.y)), b = Math.max(...G.map(g => g.y + g.h)), mid = (t + b) / 2;
  const go = s.els.filter(e => { if (!on(e)) return false; if (R.includes(e)) return true; const g = map[e.id], x = g.x + g.w / 2; return x > l - 20 && x < r + 34 && Math.abs(cy(g) - mid) < 16 && g.h < b - t + 34 && (e.type === 'box' && g.w < W * .5 || e.type === 'image' && g.w < 60); });
  const chip = go.map(e => eff(e, v)).find(e => e.type === 'box' && e.bg && map[e.id].h > 18 && HEX6.test(color(e.bg))), z = mid < 22 ? Math.max(32, Math.round(mid * 2)) : 44, y = Math.max(0, Math.round(mid - z / 2)); for (const e of go) map[e.id].hide = true;
  const end = Math.max(...go.map(e => map[e.id].x + map[e.id].w)), busy = x => s.els.some(e => { const g = map[e.id]; return on(e) && g.w < W * .6 && g.x < x + z + 6 && g.x + g.w > x - 6 && g.y < y + z - 4 && g.y + g.h > y + 4; });
  const x = [W - z - 14, end - z, (l + r - z) / 2, l].map(q => clamp(Math.round(q), 8, W - z - 8)).find(q => !busy(q)) ?? clamp(Math.round(end - z), 8, W - z - 8);
  return { x, y, w: z, h: z, ink: color(eff(R[0], v).color || '@ink'), auto: 1, ...(chip ? { chip: color(chip.bg), cr: num(chip.radius) } : {}) };
}
// Ссылки, которые на этом устройстве спрятаны под кнопку. То, что видно рядом, второй раз не пишем.
function tucked(s, map) {
  const flat = e => (e.text || '').replace(/\s+/g, ' ').trim().toLowerCase(), seen = new Set(s.els.filter(e => isNav(e) && !map[e.id].hide).map(flat)), L = [];
  for (const e of s.els.filter(e => isNav(e) && map[e.id].hide && flat(e))) if (!seen.has(flat(e))) { seen.add(flat(e)); L.push(e); }
  return L.sort((a, b) => (a.type === 'button') - (b.type === 'button') || (Math.abs(a.y - b.y) > 14 ? a.y - b.y : a.x - b.x)).map(e => e.id);
}
// Вид открытого меню: снятый с сайта или собранный из цветов шапки.
const SLIDE = { Simple: 'fade', Traditional: 'drop', Contemporary: 'right', Spirited: 'right', Playful: 'zoom' };
function panelOf(s, v, l) {
  const m = l.menu, p = m.panel || {}, first = s.els.find(e => e.id === m.ids[0]), under = m.chip || underAt(s, v, l.map, m.x + m.w / 2, m.y + m.h / 2), own = p.bg || under || color(P.theme.dark ? '@dark' : '@accent'), bg = HEX6.test(own) ? own : '#ffffff';
  return { bg, ink: readable(bg, p.ink, color(first?.color || '')), mark: readable(bg, color('@accent'), color('@second')), font: p.font || first?.font || P.head?.font || '', size: p.size || 21, weight: p.weight || first?.weight || 600, up: p.up ?? first?.up, ls: p.ls ?? first?.ls, align: p.align || 'left', mv: p.mv || SLIDE[P.style] || 'right', w: p.w || (v === 't' ? 400 : 0), x: p.x || 'right' };
}
const inkOf = (s, v, l) => { const m = l.menu, under = m.chip || underAt(s, v, l.map, m.x + m.w / 2, m.y + m.h / 2), want = color(m.ink || s.els.find(e => e.id === m.ids[0])?.color || '@ink'); return under && HEX6.test(want) && ratioOf(want, under) < 2 ? readable(under) : want; };
const MOVES_IN = { right: 'transform:translateX(100%)', left: 'transform:translateX(-100%)', drop: 'transform:translateY(-100%)', fade: 'opacity:0', zoom: 'opacity:0;transform:scale(.9)' };
const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>', DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
const MENU_CSS = `.mb{z-index:70;border-radius:8px;-webkit-tap-highlight-color:transparent}.mb path{transform-origin:12px 12px;transition:transform .3s ease,opacity .2s}.mb[aria-expanded=true] .a{transform:rotate(45deg) translateY(5px)}.mb[aria-expanded=true] .b{opacity:0}.mb[aria-expanded=true] .c{transform:rotate(-45deg) translateY(-5px)}
.mn{position:fixed;inset:0;z-index:92;box-sizing:border-box;display:flex;flex-direction:column;overflow:auto;overscroll-behavior:contain;padding:18px 22px 32px;visibility:hidden;transition:transform .42s cubic-bezier(.2,.8,.2,1),opacity .3s ease,visibility 0s .42s;box-shadow:0 0 60px rgba(0,0,0,.25)}
.mn.open{visibility:visible;transform:none;opacity:1;transition:transform .42s cubic-bezier(.2,.8,.2,1),opacity .3s ease,visibility 0s}
.mv{position:fixed;inset:0;z-index:91;background:rgba(0,0,0,.45);opacity:0;visibility:hidden;transition:opacity .3s,visibility 0s .3s}.mn.open+.mv{opacity:1;visibility:visible;transition:opacity .3s}
.mx{align-self:flex-end;flex:none;width:44px;height:44px;margin:0 -8px 8px 0;padding:9px;border:0;background:none;color:inherit;cursor:pointer;transition:transform .3s}.mx:hover{transform:rotate(90deg)}
.mi{border-bottom:1px solid color-mix(in srgb,currentColor 18%,transparent);opacity:0;translate:0 14px;transition:opacity .3s,translate .4s cubic-bezier(.2,.8,.2,1)}.mn.open .mi{opacity:1;translate:0 0;transition-delay:calc(.12s + var(--n)*.045s)}
.mr{display:flex;align-items:center}.mr>a{flex:1}.mn a{display:block;padding:.68em 0;color:inherit;text-decoration:none;transition:padding .25s,color .2s}@media(hover:hover){.mn .mi a:hover{padding-inline-start:.4em;color:var(--mk)}}
.mt{flex:none;width:48px;height:48px;padding:13px;border:0;background:none;color:inherit;cursor:pointer}.mt svg{transition:transform .3s}.mt[aria-expanded=true] svg{transform:rotate(180deg)}
.mu{display:grid;grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows .35s ease,visibility 0s .35s}.mu>div{overflow:hidden;min-height:0}.mu a{font-size:.82em;font-weight:400;padding:.5em 0 .5em .9em;opacity:.85}.mu a:last-child{padding-bottom:1em}.mu.open{grid-template-rows:1fr;visibility:visible;transition:grid-template-rows .35s ease}
.mi.bt{border:0;padding-top:14px}.mn .mi.bt a{padding:.7em 1.2em;border-radius:8px;text-align:center;background:var(--mk);color:var(--mb)}
.mn a:focus-visible,.mn button:focus-visible,.mb:focus-visible,.dd a:focus-visible{outline:2px solid currentColor;outline-offset:2px}html.mo{overflow:hidden}html[data-still] .mn,html[data-still] .mn *,html[data-still] .mv{transition:none!important}.s.mo{z-index:100!important}
.dd{position:absolute;z-index:80;min-width:200px;box-sizing:border-box;padding:8px 0;border-radius:6px;box-shadow:0 14px 40px rgba(0,0,0,.22);opacity:0;visibility:hidden;transform:translateY(10px);transition:opacity .2s,transform .28s cubic-bezier(.2,.8,.2,1),visibility 0s .28s}.dd.open{opacity:1;visibility:visible;transform:none;transition:opacity .2s,transform .28s cubic-bezier(.2,.8,.2,1)}
.dd::before{content:'';position:absolute;left:0;right:0;bottom:100%;height:14px}.dd a{display:block;padding:9px 18px;color:inherit;text-decoration:none;transition:background .15s,padding .2s;white-space:nowrap}.dd a:hover{background:color-mix(in srgb,currentColor 12%,transparent);padding-left:23px}
.e[data-dd]{cursor:pointer}
@media(prefers-reduced-motion:reduce){.mn,.mi,.mu,.mv,.dd,.mb path{transition:none!important}}`;
const MENU_JS = String.raw`  // Меню: кнопка открывает панель, стрелка раскрывает подпункты. Закрывается крестиком, фоном, ссылкой и клавишей Esc.
  document.querySelectorAll('.mb').forEach(function(b){var n=document.getElementById(b.getAttribute('aria-controls')),root=document.documentElement,sec=b.closest('.s');if(!n)return;
    function set(o){if(o===n.classList.contains('open'))return;n.classList.toggle('open',o);root.classList.toggle('mo',o);sec.classList.toggle('mo',o);b.setAttribute('aria-expanded',o);if(o){n.scrollTop=0;setTimeout(function(){n.querySelector('.mx').focus({preventScroll:true})},60)}else b.focus({preventScroll:true})}
    b.addEventListener('click',function(){set(!n.classList.contains('open'))});n.nextElementSibling.addEventListener('click',function(){set(false)});
    n.addEventListener('click',function(e){if(e.target.closest('.mx'))return set(false);var t=e.target.closest('.mt')||e.target.closest('a[href="#"]')&&e.target.closest('.mr')&&e.target.closest('.mr').querySelector('.mt');if(t){e.preventDefault();var u=t.parentNode.nextElementSibling,o=!u.classList.contains('open');n.querySelectorAll('.mu.open').forEach(function(q){q.classList.remove('open');q.previousElementSibling.querySelector('.mt').setAttribute('aria-expanded',false)});u.classList.toggle('open',o);t.setAttribute('aria-expanded',o);return}if(e.target.closest('a'))set(false)});
    addEventListener('keydown',function(e){if(!n.classList.contains('open'))return;if(e.key==='Escape')return set(false);if(e.key!=='Tab')return;var L=[].filter.call(n.querySelectorAll('a,button'),function(q){return getComputedStyle(q).visibility==='visible'}),a=L[0],z=L[L.length-1];if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus()}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus()}});
    addEventListener('resize',function(){if(getComputedStyle(b).display==='none')set(false)})});
  // Выпадающие списки в строке меню: наведение, нажатие и клавиатура.
  document.querySelectorAll('.dd').forEach(function(d){var T=[].slice.call(document.querySelectorAll('[data-dd="'+d.id+'"]')),t;
    function set(o){clearTimeout(t);if(o)document.querySelectorAll('.dd.open').forEach(function(q){if(q!==d)q.classList.remove('open')});d.classList.toggle('open',o);T.forEach(function(e){e.setAttribute('aria-expanded',o)});var r=d.getBoundingClientRect();if(o&&r.right>innerWidth-8)d.style.marginLeft=innerWidth-8-r.right+'px'}
    function later(){clearTimeout(t);t=setTimeout(function(){set(false)},180)}
    T.concat([d]).forEach(function(e){e.addEventListener('pointerenter',function(x){if(x.pointerType!=='touch')set(true)});e.addEventListener('pointerleave',function(x){if(x.pointerType!=='touch')later()});e.addEventListener('focusin',function(){if(e.matches(':focus-visible')||e.querySelector(':focus-visible'))set(true)});e.addEventListener('focusout',later)});
    T.forEach(function(e){e.addEventListener('click',function(x){var a=x.target.closest('a'),h=a&&a.getAttribute('href');if(!a||h==='#'||x.pointerType==='touch'&&!d.classList.contains('open')){x.preventDefault();set(x.pointerType==='touch'?!d.classList.contains('open'):true)}})});
    document.addEventListener('pointerdown',function(x){if(!d.contains(x.target)&&!T.some(function(e){return e.contains(x.target)}))set(false)});addEventListener('keydown',function(e){if(e.key==='Escape')set(false)})});
`;
// Пункты всех устройств в одной разметке, лишние на устройстве прячет CSS.
function menuItems(s, maps) {
  const own = DEV.map(v => maps[v].menu?.items).find(L => L?.length); if (own) return own.map((q, i) => ({ id: 'i' + i, t: q.t, l: q.l, sub: q.sub || [], btn: q.btn }));
  const ids = [...new Set(DEV.flatMap(v => maps[v].menu?.ids || []))]; return ids.map(id => s.els.find(e => e.id === id)).filter(Boolean).map(e => ({ id: e.id, t: e.text, l: e.link, sub: subOf(e, s), btn: e.type === 'button' }));
}
const aTag = (q, x = '') => `<a${x} href="${esc(href(q.l) || '#')}"${/^https?:/i.test(href(q.l)) ? ' target="_blank" rel="noopener"' : ''}>${esc(q.t)}</a>`;
function menuHtml(s, maps) {
  const L = menuItems(s, maps), SL = slots(), sub = (q, base) => q.sub.map((u, j) => aTag(u, base ? ` data-slot="${esc(base)}-sub-${j + 1}"` : '')).join(''); let h = '';
  if (L.length && DEV.some(v => maps[v].menu)) h += `\n<button class="mb" id="mb-${s.id}" type="button" aria-label="${say('Меню')}" aria-expanded="false" aria-controls="mn-${s.id}">${BURGER}</button><nav class="mn" id="mn-${s.id}" aria-label="${say('Меню')}"><button class="mx" type="button" aria-label="${say('Закрыть меню')}">${CLOSE}</button>${L.map((q, i) => `<div class="mi${q.btn ? ' bt' : ''}" data-for="${q.id}" style="--n:${i}"><div class="mr">${aTag(q, SL[q.id] ? ` data-slot="${esc(SL[q.id])}"` : '')}${q.sub.length ? `<button class="mt" type="button" aria-expanded="false" aria-label="${esc(q.t)}: ${say('подпункты')}">${DOWN}</button>` : ''}</div>${q.sub.length ? `<div class="mu"><div>${sub(q, SL[q.id])}</div></div>` : ''}</div>`).join('')}</nav><div class="mv"></div>`;
  return h + drops(s, maps).map(({ e, sub: u }) => `\n<div class="dd" id="dd-${e.id}">${sub({ sub: u }, SL[e.id])}</div>`).join('');
}
// Выпадающий список у каждой ссылки с подпунктами, которая видна строкой.
const drops = (s, maps) => s.els.filter(e => isNav(e) && DEV.some(v => !over(s, v).hide && !maps[v].map[e.id].hide)).map(e => ({ e, sub: subOf(e, s) })).filter(q => q.sub.length);
// Ссылка, её подложка и стрелочка открывают один список.
function dropFor(s, maps) {
  const out = {}; for (const { e } of drops(s, maps)) { out[e.id] = 'dd-' + e.id; const c = chevronOf(e, s); if (c) out[c.id] = 'dd-' + e.id; const b = chipOf(e, s); if (b) out[b.id] = 'dd-' + e.id; } return out;
}
const chipOf = (e, s) => s.els.find(q => q.type === 'box' && !q.hidden && q.w < e.w * 2.2 && q.h < e.h * 3 && q.x <= e.x + 1 && q.x + q.w >= e.x + e.w - 1 && q.y <= e.y + 2 && q.y + q.h >= e.y + e.h - 2);
function menuCss(s, v, maps) {
  const l = maps[v], q = eff(s, v); let css = '';
  if (DEV.some(w => maps[w].menu)) {
    if (!l.menu) css += `#mb-${s.id},#mn-${s.id},#mn-${s.id}+.mv{display:none!important}\n`;
    else { const m = l.menu, p = panelOf(s, v, l), has = new Set(m.items?.length ? menuItems(s, maps).map(i => i.id) : m.ids), side = p.w ? (p.x === 'left' ? `right:auto;width:min(100vw,${num(p.w)}px);` : `left:auto;width:min(100vw,${num(p.w)}px);`) : '';
      css += `#mb-${s.id}{left:${U(m.x)};top:${U(m.y)};width:${U(m.w)};height:${U(m.h)};color:${inkOf(s, v, l)}${m.chip ? `;background:${m.chip};border-radius:${U(m.cr || 0)}` : ''}${m.k ? ';--k:' + num(m.k, 1) : ''}}\n#mn-${s.id}{${side}background:${p.bg};color:${p.ink};--mk:${p.mark};--mb:${readable(p.mark, p.bg)};font-family:${fontCss(p.font)};font-size:${num(p.size, 21)}px;font-weight:${num(p.weight, 600)};line-height:1.3;${p.up ? 'text-transform:uppercase;' : ''}${p.ls ? `letter-spacing:${num(p.ls)}em;` : ''}text-align:${p.align === 'center' ? 'center' : 'left'}}\n#mn-${s.id}:not(.open){${MOVES_IN[p.mv] || MOVES_IN.fade}}\n${p.x === 'left' ? `#mn-${s.id} .mx{align-self:flex-start;margin:0 0 8px -8px}\n` : ''}${menuItems(s, maps).filter(i => !has.has(i.id)).map(i => `#mn-${s.id} [data-for=${i.id}]{display:none}\n`).join('')}`; }
  }
  for (const { e, sub } of drops(s, maps)) { const g = l.map[e.id]; if (g.hide) { css += `#dd-${e.id}{display:none}\n`; continue; } const b = chipOf(e, s), z = b && !l.map[b.id].hide ? l.map[b.id] : g, t = eff(e, v), x = z.x + z.w / 2, own = b && HEX6.test(color(b.bg)) ? color(b.bg) : underAt(s, v, l.map, x, z.y + z.h / 2) || '#ffffff'; css += `#dd-${e.id}{left:${U(z.x)};top:${U(z.y + z.h + 6)};background:${own};color:${readable(own, color(t.color || '@ink'))};font-family:${fontCss(t.font)};font-size:${U(clamp(num(g.size ?? t.size, 16) * .92, 13, 18))};min-width:max(170px,${U(z.w)})}\n`; }
  return css;
}
