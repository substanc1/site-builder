'use strict';
const $ = s => document.querySelector(s), page = $('#page'), ov = $('#ov'), stage = $('#stage'), viewEl = $('#view');
const native = window.webkit?.messageHandlers?.native;
const call = (cmd, args = {}) => native ? native.postMessage({ cmd, ...args }) : Promise.reject(new Error('Доступно только в приложении для Mac'));
let view = 'd', zoom = .6, snapOn = true, tab = 'blocks', sel = [], secSel = null, lay = {}, clip = [], trace = null, busy = false;
// Куда идут правки: на компьютере по умолчанию на все устройства, на планшете и телефоне только на текущее.
const scope = { d: 'all', t: 'here', m: 'here' };
const urls = {}, captured = {}, undoS = [], redoS = [];
let lastSnap = '';

// ——— Вспомогательное ———
let toastT; function toast(t, ms = 3200) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
const b64bytes = b => Uint8Array.from(atob(b), c => c.charCodeAt(0));
const srcOf = id => { const a = P.assets[id]; if (!a) return ''; return urls[id] ||= URL.createObjectURL(new Blob([b64bytes(a.data)], { type: a.mime })); };
const readFile = (f, how) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r[how](f); });
const all = () => P.sections.flatMap(s => s.els);
const secOf = id => P.sections.find(s => s.els.some(e => e.id === id));
const els = () => sel.map(id => all().find(e => e.id === id)).filter(Boolean);
const secHid = s => !!over(s, view).hide;
const secH = s => secHid(s) ? 0 : view === 'd' ? s.h : lay[s.id].h;
const secTop = s => { let y = 0; for (const q of P.sections) { if (q === s) return y; y += secH(q); } return y; };
const geo = e => view === 'd' ? e : lay[secOf(e.id).id].map[e.id];
const isHid = e => e.hidden || (view === 'd' ? !!over(e, 'd').hide : !!geo(e).hide);
const absBox = e => { const g = geo(e); return { x: g.x, y: g.y + secTop(secOf(e.id)), w: g.w, h: g.h }; };
const typing = () => { const a = document.activeElement; return !!a && (a.isContentEditable || /^(TEXTAREA|SELECT)$/.test(a.tagName) || a.tagName === 'INPUT' && !/checkbox|range|color/.test(a.type)); };
window.isTyping = typing;
// Правка свойства с учётом устройства. Содержание вроде ссылки и описания всегда общее.
const SHARED = ['name', 'alt', 'link', 'tag', 'fields', 'html', 'note', 'g'], DEF = { op: 100, weight: 400, lh: 1.4, align: 'left', fit: 'cover', ad: .8, at: 'scroll', color: '@ink', fx: 50, fy: 50 };
function put(e, k, v) {
  if (SHARED.includes(k)) { e[k] = v; return; }
  if (view !== 'd') {
    if (GEO.includes(k)) bake(secOf(e.id), view);
    if (scope[view] === 'here' || LOCAL.includes(k)) own(e, view)[k] = v;
    else { e[k] = v; for (const w of ['t', 'm']) if (e.o?.[w]) delete e.o[w][k]; if (k === 'text') fitText(e); }
    return;
  }
  if (scope.d === 'here') for (const w of ['t', 'm']) { if (GEO.includes(k)) bake(secOf(e.id), w); else if (k === 'size') own(e, w).size ??= layout(secOf(e.id), w).map[e.id].size; else own(e, w)[k] ??= e[k] ?? DEF[k] ?? ''; }
  e[k] = v;
}
function putSec(s, k, v) {
  if (['name', 'anchor', 'note', 'menu'].includes(k)) { s[k] = v; return; }
  if (view !== 'd' && (scope[view] === 'here' || k === 'h')) { own(s, view)[k] = v; return; }
  if (view === 'd' && scope.d === 'here') for (const w of ['t', 'm']) own(s, w)[k] ??= k === 'h' ? layout(s, w).h : s[k] ?? '';
  if (view !== 'd') for (const w of ['t', 'm']) if (s.o?.[w]) delete s.o[w][k];
  s[k] = v;
}
// Показать или скрыть элемент либо блок на одном устройстве.
function setShown(e, v, on) {
  const s = secOf(e.id);
  if (s && on && v !== 'd' && layout(s, v).map[e.id].hide) { bake(s, v); const g = layout(s, v), w = Math.min(e.type === 'text' ? textWidth(eff(e, v)) : e.w, PAGE[v] - SIDE[v] * 2); Object.assign(own(e, v), { w, x: (PAGE[v] - w) / 2, y: Math.max(0, Math.round((g.h - g.map[e.id].h) / 2)) }); }
  if (on) { delete own(e, v).hide; e.hidden = false; } else own(e, v).hide = true;
}
const visibleOn = (e, v) => { const s = secOf(e.id); return s ? !layout(s, v).map[e.id].hide : !over(e, v).hide; };

// ——— История и автосохранение ———
const docText = () => { const { assets, saved, file, ...rest } = P; return JSON.stringify(rest); };
const hash = t => { let a = 5381, b = 52711; for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = a * 33 ^ c; b = b * 31 + c | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const isSaved = () => !!P.saved && P.saved === hash(docText());
let saveT;
let aside = false; // разбираем сайт в стороне, открытый проект не трогаем
// Блок вставили, перенесли, удалили или размножили: новые стыки подгоняются сразу. Стыки, которые уже были, не трогаем.
let joints = [];
function join() { const L = Make.seams(P); if (L.some(q => !joints.includes(q))) Make.settle(P, joints); joints = Make.seams(P); }
function commit() {
  if (aside) return; join(); retint(P);
  let t = docText(); if (t === lastSnap) return; if (lastSnap && scope[view] === 'here' && !P.own?.[view]) { P.own = { ...P.own, [view]: 1 }; t = docText(); }
  if (lastSnap) undoS.push(lastSnap); if (undoS.length > 150) undoS.shift();
  redoS.length = 0; lastSnap = t; autosave(); bar();
}
const later = () => { saveT = setTimeout(() => aside ? later() : autosave(), 1500); }; // сайт ещё разбирается в стороне
function autosave() { if (aside) return; clearTimeout(saveT); if (native) saveT = setTimeout(() => aside ? later() : call('autosave', { text: JSON.stringify(P) }).catch(e => toast('Автосохранение не удалось: ' + e.message)), 1500); }
function travel(from, to) { if (!from.length) return; to.push(docText()); lastSnap = from.pop(); P = { ...JSON.parse(lastSnap), assets: P.assets }; joints = Make.seams(P); const ids = new Set(all().map(e => e.id)); sel = sel.filter(i => ids.has(i)); if (!P.sections.some(s => s.id === secSel)) secSel = null; autosave(); render(); }
// Не открылся новый проект: на месте остаётся прежний.
function load(p) { const was = P; try { load_(p); } catch (e) { P = was; joints = Make.seams(P); lastSnap = docText(); render(); throw e; } }
function load_(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.sections) || !p.assets) throw new Error('Это не файл проекта');
  const okId = v => typeof v === 'string' && /^[\w-]+$/.test(v) && v !== '__proto__', okMime = v => /^[\w.+-]+\/[\w.+-]+$/.test(v || '');
  for (const [k, a] of Object.entries(p.assets)) if (!okId(k) || !okMime(a.mime) || !/^[A-Za-z0-9+/=]*$/.test(a.data || '')) throw new Error('В проекте повреждён файл');
  P = { ...newProject(), ...p }; migrate(P);
  P.anims = P.anims.map(a => ({ name: String(a.name).replace(/[^\w-]/g, ''), body: parseKeyframes(`@keyframes x{${a.body}}`).x || '' })).filter(a => a.name && a.body);
  for (const s of P.sections) { if (!okId(s.id)) s.id = uid(); s.els = (s.els || []).filter(e => TYPES[e.type]); for (const e of s.els) { if (!okId(e.id)) e.id = uid(); for (const k of ['x', 'y', 'w', 'h']) e[k] = num(e[k], 10); if (e.asset && !okId(e.asset)) delete e.asset; if (e.slides) e.slides = [].concat(e.slides).filter(okId); fixOver(e, okId); } fixOver(s, okId); }
  for (const k in urls) { URL.revokeObjectURL(urls[k]); delete urls[k]; }
  undoS.length = redoS.length = 0; sel = []; secSel = null; trace = null; loadFonts(); enliven();
  // Сайты, собранные до 1.4.4, стыков не проверяли.
  if (P.skeleton && !P.jv) { try { Make.settle(P); P.jv = 1; } catch (e) { console.error(e); } } joints = Make.seams(P); lastSnap = docText(); render(); fit();
}
// Сайты, собранные до появления движения, получают его при открытии. Ручные анимации остаются.
function enliven() { if (!P.skeleton || P.motion || typeof Mine === 'undefined' || !Mine.S.set) return false; const was = isSaved(); Make.alive(P, Mine.S.on.motion); if (was) P.saved = hash(docText()); return true; }
function fixOver(e, okId) { if (!e.o || typeof e.o !== 'object') { delete e.o; return; } const o = {}; for (const v of ['d', 't', 'm']) { const q = e.o[v]; if (!q || typeof q !== 'object') continue; for (const k of LOCAL) if (k in q && !Number.isFinite(q[k])) delete q[k]; if (q.asset && !okId(q.asset)) delete q.asset; o[v] = q; } e.o = o; }
function loadFonts() { const L = Object.values(P.assets).filter(a => a.kind === 'font'), cur = P; Promise.all(L.map(a => faceOn(a).catch(() => toast('Шрифт не читается: ' + a.name)))).then(() => { if (P !== cur && !L.some(a => Object.values(P.assets).includes(a))) return; settleFonts(P); all().forEach(fitText); render(); }); }

// ——— Отрисовка ———
const px = n => r1(n) + 'px';
function elHtml(e, s) {
  const g = geo(e), x = view === 'd' ? e : eff(e, view), hide = isHid(e);
  if (hide && !sel.includes(e.id)) return '';
  return `<div class="e t-${e.type}${e.locked ? ' locked' : ''}${hide ? ' ghost' : ''}" data-id="${e.id}" style="${esc(outerCss(x, g, px, view) + (ups[s.id]?.has(e.id) ? 'z-index:1' : ''))}"><div class="i" style="${esc(innerCss(x, g, px))}">${content(x, srcOf)}</div></div>`;
}
let ups = {};
function draw() {
  retint(P);
  lay = {}; ups = {}; for (const s of P.sections) { const l = layout(s, view); if (view !== 'd') lay[s.id] = l; ups[s.id] = lifted(s, view, l); }
  $('#kf').textContent = keyframes(new Set([...Object.keys(ANIMS), ...P.anims.map(a => a.name)]));
  stage.style.width = PAGE[view] + 'px'; page.style.background = color('@bg'); stage.dataset.device = view;
  page.innerHTML = P.sections.length ? P.sections.map(s => secHid(s) ? '' : `<div class="s${s.id === secSel ? ' sel' : ''}" data-sec="${s.id}" style="height:${secH(s)}px;background:${esc(color(eff(s, view).bg))}">${s.els.map(e => elHtml(e, s)).join('')}${lay[s.id]?.menu ? `<span class="mb" style="left:${lay[s.id].menu.x}px;top:${lay[s.id].menu.y}px;width:${lay[s.id].menu.w}px;height:${lay[s.id].menu.h}px;color:${inkOf(s, view, lay[s.id])}${lay[s.id].menu.chip ? `;background:${lay[s.id].menu.chip};border-radius:${lay[s.id].menu.cr || 0}px` : ''}${lay[s.id].menu.k ? `;--k:${lay[s.id].menu.k}` : ''}" title="Кнопка меню. Открывается в «Просмотре»">${BURGER}</span>` : ''}</div>`).join('') : emptyHtml();
  const tr = $('#trace'), on = trace && view === 'd' && P.assets[trace.asset]; tr.style.display = on ? 'block' : 'none'; if (on) { tr.src = srcOf(trace.asset); tr.style.opacity = trace.op; }
  size(); overlay();
}
const emptyHtml = () => `<div class="empty"><h2>С чего начнём?</h2><p>Возьмите готовую структуру, добавьте блоки слева или разберите сайт на вкладке «Примеры».</p>${native ? '<p><button class="primary big" data-cmd="make">Собрать сайт по стилю</button></p>' : ''}<div class="starts">${Object.keys(STARTERS).map(k => `<button data-start="${k}"><span class="mini"><span class="mini-in">${STARTERS[k].map(b => thumb(BLOCKS[b]())).join('')}</span></span><b>${k}</b><span>${STARTERS[k].length} ${STARTERS[k].length < 5 ? 'блока' : 'блоков'}</span></button>`).join('')}</div></div>`;
function render() { if (aside) return; draw(); panel(); inspector(); bar(); }
function size() { stage.style.transform = `scale(${zoom})`; stage.style.setProperty('--z', zoom); const h = page.offsetHeight; $('#sizer').style.cssText = `width:${PAGE[view] * zoom}px;height:${h * zoom + 40}px`; $('#zoom').textContent = Math.round(zoom * 100) + '%'; }
function bounds(list) { const b = list.map(absBox); if (!b.length) return null; const x = Math.min(...b.map(q => q.x)), y = Math.min(...b.map(q => q.y)); return { x, y, w: Math.max(...b.map(q => q.x + q.w)) - x, h: Math.max(...b.map(q => q.y + q.h)) - y }; }
const HD = { nw: [0, 0], n: [.5, 0], ne: [1, 0], e: [1, .5], se: [1, 1], s: [.5, 1], sw: [0, 1], w: [0, .5] };
function overlay(extra = '') {
  const L = els(), at = b => `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
  let h = P.sections.filter(s => !secHid(s)).map(s => `<div class="sr" data-sr="${s.id}" style="top:${secTop(s) + secH(s)}px"></div>`).join('') + L.map(e => `<div class="bx" style="${at(absBox(e))};rotate:${num(eff(e, view).rot)}deg"></div>`).join('');
  if (L.length === 1 && !L[0].locked) { const b = absBox(L[0]), t = L[0].type === 'text'; h += Object.entries(HD).filter(([k]) => !t || k === 'e' || k === 'w').map(([k, [a, c]]) => `<div class="hd" data-hd="${k}" style="left:${b.x + b.w * a}px;top:${b.y + b.h * c}px;cursor:${k}-resize"></div>`).join(''); }
  ov.innerHTML = h + extra;
}
function bar() {
  if (document.activeElement !== $('#pname')) $('#pname').value = P.name;
  const ok = isSaved(), st = $('#state'); st.hidden = !P.sections.length; st.classList.toggle('ok', ok); st.title = ok ? 'Все изменения уже в ZIP' : 'Работа не пропадёт: она хранится в программе. Чтобы изменения попали в ZIP, нажмите «Сохранить».'; st.textContent = ok ? 'Сохранено' : 'Есть изменения';
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === (Preview.html ? Preview.mode : view))); for (const v of ['d', 't', 'm']) { const b = $(`#views [data-view=${v}]`); b.classList.toggle('own', !!P.own?.[v]); b.title = `${VIEWS[v]} (${{ d: 1, t: 2, m: 3 }[v]})${P.own?.[v] ? '. Есть свои правки' : ''}`; }
  document.querySelectorAll('#mode button').forEach(b => { const on = (b.dataset.cmd === 'preview') === !!Preview.html; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  document.querySelectorAll('[data-snap]').forEach(b => b.classList.toggle('on', !!b.dataset.snap === snapOn));
  document.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
}
// При смене масштаба под курсором или в середине экрана остаётся то же место сайта.
function rescale(z, turn, at) {
  const v = viewEl.getBoundingClientRect(), y = at ? at.clientY - v.top : v.height / 2, x = at ? at.clientX - v.left : v.width / 2, q = page.getBoundingClientRect(), py = (v.top + y - q.top) / zoom, px = (v.left + x - q.left) / zoom, top = viewEl.scrollTop < 2;
  turn?.(); zoom = z(); size(); overlay(); if (top && !at) { viewEl.scrollLeft = 0; return; }
  const w = viewEl.getBoundingClientRect(), n = page.getBoundingClientRect(), k = at ? y : w.height / 2, j = at ? x : w.width / 2; viewEl.scrollTop += n.top + py * zoom - w.top - k; viewEl.scrollLeft += n.left + px * zoom - w.left - j;
}
function fit(turn) { rescale(() => clamp((viewEl.clientWidth - 48) / PAGE[view], .2, 1), typeof turn === 'function' ? turn : null); viewEl.scrollLeft = 0; }
function setZoom(z, at) { rescale(() => clamp(z, .15, 2), null, at); }

// ——— Левая панель ———
// Миниатюра блока рисуется теми же стилями, что и сам сайт, и сразу показывает текущую тему.
function thumb(sec, w = 228) {
  const k = w / PAGE.d, h = Math.max(24, Math.min(sec.h * k, 150));
  return `<span class="thumb" style="height:${r1(h)}px;background:${esc(color(sec.bg || '@bg'))}"><span class="thumb-in" style="width:${PAGE.d}px;height:${sec.h}px;transform:scale(${r1(k * 1000) / 1000})">${sec.els.filter(e => shown(e, 'd') && e.type !== 'html' && e.type !== 'form').map(e => `<span class="e t-${e.type}" style="${esc(outerCss(e, e, px, 'd'))}"><span class="i" style="${esc(innerCss(e, e, px))}">${e.type === 'image' && !P.assets[e.asset] ? '<span class="ph"></span>' : content(e, srcOf)}</span></span>`).join('')}</span></span>`;
}
const presetSec = q => { if (q.section) return q.section; const [x, w] = span(q.els), y = Math.min(...q.els.map(e => e.y)), h = Math.max(...q.els.map(e => e.y + e.h)) - y; return { h: h + 80, bg: '@bg', els: q.els.map(e => ({ ...e, x: e.x - x + (PAGE.d - w) / 2, y: e.y - y + 40 })) }; };
const refCard = r => `<div class="ref" data-ref="${r.id}">${P.assets[r.asset] ? `<img src="${srcOf(r.asset)}" alt="">` : ''}<b>${esc(r.name)}</b>${r.from ? `<p class="hint">Источник: ${esc(r.from)}</p>` : ''}
  <label class="f"><span>Что взять из примера</span><textarea data-refnote="${r.id}" placeholder="Например: шапку и сетку карточек">${esc(r.note)}</textarea></label>
  ${r.url && native ? `<button data-act="split" class="primary">Разобрать на слои</button>${r.lib && Make.cardOf(r.lib) ? '<p class="hint ok">Принят в макеты, участвует в сборке.</p>' : '<button data-act="accept" title="Блоки этого сайта начнут участвовать в сборке">Принять в макеты</button>'}` : ''}${P.assets[r.asset] ? `<button data-act="parts"${r.url ? '' : ' class="primary"'} title="Найдёт надписи, кнопки, фото и рисунки. Их можно перенести на сайт или сохранить">Разобрать картинку</button>` : ''}<button data-act="trace">${trace?.asset === r.asset ? 'Убрать подложку' : 'Подложить под холст'}</button><button data-act="delref">Удалить пример</button></div>`;
function panel() {
  const p = $('#panel'), top = p.scrollTop, A = Object.entries(P.assets).filter(([, a]) => a.kind !== 'ref');
  if (tab === 'blocks') p.innerHTML = `<h3>Элементы</h3><div class="grid els">${Object.keys(ELEMENTS).map(k => `<button data-el="${k}">${icon(k)}<span>${k}</span></button>`).join('')}</div>
    ${typeof MakeUI === 'object' ? MakeUI.side() : ''}<h3>Готовые блоки</h3><div class="lib">${Object.keys(BLOCKS).map(k => `<button class="card" data-block="${k}">${thumb(BLOCKS[k]())}<span class="cap">${k}</span></button>`).join('')}<button data-act="blank">${icon('plus')}<span>Пустой блок</span></button></div>
    <h3>Мои пресеты</h3>${P.presets.map((q, i) => `<div class="cardwrap"><button class="card" data-preset="${i}">${thumb(presetSec(q))}<span class="cap">${esc(q.name)}</span></button><button class="x" data-delpreset="${i}" title="Удалить пресет">×</button></div>`).join('') || '<p class="hint">Выделите элементы или блок и нажмите «Сохранить как пресет» справа.</p>'}
    <div class="grid"><button data-act="impreset">Загрузить</button><button data-act="expreset" ${P.presets.length ? '' : 'disabled'}>Выгрузить</button></div><p class="hint">Подходят пресеты из этого приложения (.json) и готовая вёрстка (.html).</p>`;
  if (tab === 'files') p.innerHTML = `<button class="primary wide" data-act="upload">Загрузить файлы</button><p class="hint">SVG, PNG, JPG, WebP, GIF, видео, шрифты, CSS с анимациями, Lottie. Можно перетащить прямо на холст.</p>
    ${A.length ? '' : '<p class="hint">Файлов пока нет.</p>'}<div class="assets">${A.map(([id, a]) => `<div class="as" draggable="true" data-asset="${id}" title="${esc(a.name)}">${a.kind === 'image' ? `<img src="${srcOf(id)}" alt="">` : a.kind === 'video' ? `<video src="${srcOf(id)}" muted></video>` : a.kind === 'font' ? `<span class="aa" style="${esc(`font:${a.italic ? 'italic ' : ''}${num(a.weight, 400)} 26px "${String(a.family || '').replace(/["\\]/g, '')}"`)}">Aa</span>` : ''}<b>${esc(a.name)}</b><button class="x" data-delasset="${id}" title="Удалить файл">×</button></div>`).join('')}</div>
    <h3>Мои анимации</h3>${P.anims.map(a => `<div class="row"><button data-anim="${esc(a.name)}">${esc(a.name)}</button><button class="fix" data-delanim="${esc(a.name)}" title="Удалить анимацию">×</button></div>`).join('') || '<p class="hint">Загрузите CSS-файл с @keyframes. Анимации появятся здесь и в свойствах элемента.</p>'}`;
  if (tab === 'refs') p.innerHTML = `<h3>Сайт по ссылке</h3><div class="row"><input id="refurl" placeholder="example.com" spellcheck="false"><button class="fix primary" data-act="capture" ${busy ? 'disabled' : ''}>${busy ? 'Снимаю…' : 'Снять'}</button></div>
    <p class="hint">Приложение откроет сайт, снимет его целиком и сможет разобрать на редактируемые слои. Чужие тексты, фото и логотипы потом замените своими.</p>${native ? `<h3>Dribbble</h3><div class="row"><input id="shelfq" placeholder="school website" spellcheck="false"><button class="fix primary" data-act="shelf">Найти</button></div><p class="hint">Откроется рядом с холстом, войти можно там же. Наведите на работу и нажмите «К нам на сайт» или перетащите её на холст. Чужие тексты, фото и логотипы потом замените своими.</p>` : ''}<h3>Картинка или скриншот</h3><button data-act="refshot" class="wide">Добавить скриншот</button><p class="hint">Программа найдёт на нём надписи, кнопки, фото и рисунки. Их можно перенести на сайт или сохранить в PNG и SVG.</p>
    ${trace ? `<label class="f"><span>Прозрачность подложки</span><input type="range" min="0.1" max="1" step="0.05" value="${trace.op}" id="traceop"></label>` : ''}${P.refs.map(refCard).join('')}`;
  if (tab === 'check') p.innerHTML = checkHtml();
  if (tab === 'layers') p.innerHTML = `<p class="hint">Глаз показывает и прячет слой только ${ON[view]}.</p>${view !== 'd' && P.sections.some(q => q.o?.[view] || q.els.some(e => e.o?.[view])) ? `<button data-cmd="resetDevice" class="wide">Сбросить все правки ${ON[view]}</button>` : ''}` + (P.sections.map(s => `<div class="item sec${secSel === s.id ? ' on' : ''}${secHid(s) ? ' off' : ''}" data-lsec="${s.id}"><span>${esc(s.name)}</span><button data-secup="${s.id}" title="Выше">${icon('up')}</button><button data-secdn="${s.id}" title="Ниже">${icon('down')}</button><button data-eye="${s.id}" title="Показать или скрыть ${ON[view]}">${icon(secHid(s) ? 'eyeoff' : 'eye')}</button></div>` +
    [...s.els].reverse().map(e => `<div class="item${sel.includes(e.id) ? ' on' : ''}${isHid(e) ? ' off' : ''}" data-lel="${e.id}">${icon(TYPES[e.type])}<span>${esc(e.name || e.text?.split('\n')[0] || TYPES[e.type])}</span>${view !== 'd' && diffs(e, view).length ? `<i class="own" title="Своя правка ${ON[view]}: ${diffs(e, view).map(k => LABELS[k]).join(', ')}"></i>` : ''}<button data-lock="${e.id}" title="Закрепить от случайного сдвига">${icon(e.locked ? 'lock' : 'unlock')}</button><button data-eye="${e.id}" title="Показать или скрыть ${ON[view]}">${icon(isHid(e) ? 'eyeoff' : 'eye')}</button></div>`).join('')).join('') || '<p class="hint">Слоёв пока нет. Добавьте блок на вкладке «Блоки».</p>');
  p.scrollTop = top;
}

// ——— Правая панель ———
// Поле, которое на этом устройстве отличается, получает кнопку сброса.
let marks = new Set();
const mark = k => marks.has(k) ? `<button type="button" class="rst" data-reset="${k}" title="Здесь своё значение. Вернуть как на компьютере" aria-label="Вернуть как на компьютере">${icon('undo')}</button>` : '';
const lab = (l, k) => `<span class="lb">${l}${mark(k)}</span>`, fc = k => marks.has(k) ? ' own' : '';
const F = {
  n: (l, k, v, a = '') => `<label class="f${fc(k)}">${lab(l, k)}<input type="number" data-k="${k}" value="${v === '' || v == null ? '' : r1(v)}" ${a}></label>`,
  t: (l, k, v, a = '') => `<label class="f${fc(k)}">${lab(l, k)}<input data-k="${k}" value="${esc(v)}" ${a}></label>`,
  a: (l, k, v, a = '') => `<label class="f${fc(k)}">${lab(l, k)}<textarea data-k="${k}" ${a}>${esc(v)}</textarea></label>`,
  s: (l, k, v, o) => `<label class="f${fc(k)}">${lab(l, k)}<select data-k="${k}">${v == null || v === '' || String(v) in o ? '' : `<option value="${esc(v)}" selected>${/^\d+$/.test(v) ? esc(v) : 'Как в исходнике'}</option>`}${Object.entries(o).map(([a, b]) => `<option value="${esc(a)}" ${String(v ?? '') === a ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`,
  k: (l, k, v) => `<label class="c"><input type="checkbox" data-k="${k}" ${v ? 'checked' : ''}>${l}${mark(k)}</label>`,
  c: (l, k, v, none) => `<div class="f${fc(k)}">${lab(l, k)}<div class="sw"><input type="color" aria-label="${l}" data-k="${k}" value="${/^#[0-9a-f]{6}$/i.test(color(v)) ? color(v) : '#ffffff'}">${['bg', 'soft', 'ink', 'accent'].map((t, i) => `<button data-sw="${k}" data-v="@${t}" class="${v === '@' + t ? 'on' : ''}" style="background:${color('@' + t)}" title="${['Фон', 'Фон блоков', 'Текст', 'Акцент'][i]}: цвет темы" aria-label="${['Фон', 'Фон блоков', 'Текст', 'Акцент'][i]}"></button>`).join('')}${none ? `<button class="none${v ? '' : ' on'}" data-sw="${k}" data-v="" title="Без цвета">×</button>` : ''}</div></div>`,
  g: (l, k, v, o) => `<div class="f${fc(k)}">${lab(l, k)}<div class="seg wide">${Object.entries(o).map(([a, [t, i]]) => `<button data-sw="${k}" data-v="${a}" class="${v === a ? 'on' : ''}" title="${t}" aria-label="${t}" aria-pressed="${v === a}">${ico(i)}</button>`).join('')}</div></div>`
};
// Свойства собраны в группы. Что человек открыл или закрыл, то и запоминаем.
const openG = (() => { const d = { content: true, look: true, pos: false, anim: false, more: false, note: false, task: true, theme: true, life: true }; try { return { ...d, ...JSON.parse(localStorage.getItem('groups') || '{}') }; } catch { return d; } })();
const group = (id, title, body, sum = '', keys = []) => `<details class="g" data-g="${id}" ${openG[id] ? 'open' : ''}><summary><span>${title}</span>${keys.some(k => marks.has(k)) ? '<i class="own" title="Здесь есть своя правка"></i>' : ''}<small>${esc(sum)}</small></summary><div class="gb">${body}</div></details>`;
$('#right').addEventListener('toggle', ev => { const g = ev.target.dataset?.g; if (!g || openG[g] === ev.target.open) return; openG[g] = ev.target.open; try { localStorage.setItem('groups', JSON.stringify(openG)); } catch { } }, true);
const AX = { left: ['Влево', '<path d="M2 3h14v1.6H2zM2 7h9v1.6H2zM2 11h14v1.6H2zM2 15h7v1.6H2z"/>'], center: ['По центру', '<path d="M2 3h14v1.6H2zM4.5 7h9v1.6h-9zM2 11h14v1.6H2zM5.5 15h7v1.6h-7z"/>'], right: ['Вправо', '<path d="M2 3h14v1.6H2zM7 7h9v1.6H7zM2 11h14v1.6H2zM9 15h7v1.6H9z"/>'] };
const focal = e => { const w = P.assets[e.asset]; return w ? `<div class="f${fc('fx')}">${lab('Что должно остаться в кадре', 'fx')}<div class="focal" title="Потяните точку на важное место"><img src="${srcOf(e.asset)}" alt=""><i style="left:${num(e.fx, 50)}%;top:${num(e.fy, 50)}%"></i></div></div>` : ''; };
const row = (...a) => `<div class="row fr">${a.join('')}</div>`;
const ico = d => `<svg viewBox="0 0 18 18" fill="currentColor">${d}</svg>`;
const LABELS = { text: 'текст', color: 'цвет', bg: 'фон', bc: 'цвет рамки', bw: 'рамка', font: 'шрифт', weight: 'толщина', lh: 'интерлиньяж', ls: 'разрядка', align: 'выравнивание', radius: 'скругление', op: 'прозрачность', rot: 'поворот', shadow: 'тень', an: 'анимация', at: 'запуск анимации', ad: 'длительность', adl: 'задержка', ae: 'характер анимации', asset: 'картинка', fit: 'заполнение', fx: 'кадр', fy: 'кадр', hv: 'наведение', mix: 'наложение', size: 'размер', sticky: 'закрепление', h: 'высота' };
const diffs = (e, v) => Object.keys(over(e, v)).filter(k => LABELS[k] && (e.type ? k !== 'h' && k !== 'size' : !(k === 'h' && over(e, v).baked)) && String(over(e, v)[k]) !== String(e[k] ?? DEF[k] ?? ''));
const OTHERS = { d: 'Планшет и телефон не изменятся', t: 'Компьютер и телефон не изменятся', m: 'Компьютер и планшет не изменятся' };
const scopeBox = () => { const here = scope[view] === 'here'; return `<div class="scope"><div class="seg" role="group" aria-label="Куда идёт правка"><button data-scope="here" class="${here ? 'on' : ''}" aria-pressed="${here}" title="${OTHERS[view]}">${icon(view)}<span>Только ${VIEWS[view].toLowerCase()}</span></button><button data-scope="all" class="${here ? '' : 'on'}" aria-pressed="${!here}" title="Компьютер, планшет и телефон">${icon('all')}<span>Везде</span></button></div><p class="hint">${here ? OTHERS[view] + '.' : view === 'd' ? 'Ручные правки планшета и телефона останутся.' : 'Место и размер всё равно меняются только здесь.'}</p></div>`; };
const visBox = e => `<div class="vis" role="group" aria-label="Где видно"><span class="vis-t" title="Где видно: компьютер, планшет, телефон">${icon('eye')}</span>${Object.keys(VIEWS).map(v => { const on = visibleOn(e, v); return `<button data-vis="${v}" class="${on ? 'on' : ''}${v === view ? ' cur' : ''}" title="${VIEWS[v]}: ${on ? 'видно. Нажмите, чтобы скрыть' : 'скрыто. Нажмите, чтобы показать'}" aria-label="${VIEWS[v]}" aria-pressed="${on}">${icon(v)}</button>`; }).join('')}</div>`;
// Задание попадает в промт внутри ZIP. Всё можно оставить пустым.
const JOBS = { repeat: 'Повторить сайт один в один', admin: 'Собрать в админке', into: 'Встроить в готовый проект' };
const taskBox = () => group('task', 'Задание для Claude', F.s('Что сделать', 'A.kind', P.admin.kind || 'repeat', JOBS) + F.k('Тексты, цвета, фото и ссылки берутся из админки по ID', 'A.fill', P.admin.fill) + F.t('Где', 'A.system', P.admin.system, 'placeholder="WordPress, Tilda, React…"') + F.a('Своими словами', 'A.notes', P.admin.notes, 'placeholder="Например: форму отправлять на почту"') + '<p class="hint">Попадёт в промт внутри ZIP.</p>');
const AL = { l: ['К левому полю', '<path d="M2 2h1.5v14H2zM5 4h9v4H5zM5 10h6v4H5z"/>'], cx: ['По центру сайта', '<path d="M8.25 1h1.5v16h-1.5zM3 4h12v4H3zM5 10h8v4H5z"/>'], r: ['К правому полю', '<path d="M14.5 2H16v14h-1.5zM4 4h9v4H4zM7 10h6v4H7z"/>'], t: ['К верху блока', '<path d="M2 2h14v1.5H2zM4 5h4v9H4zM10 5h4v6h-4z"/>'], cy: ['По центру блока', '<path d="M1 8.25h16v1.5H1zM4 3h4v12H4zM10 5h4v8h-4z"/>'], b: ['К низу блока', '<path d="M2 14.5h14V16H2zM4 4h4v9H4zM10 7h4v6h-4z"/>'] };
const kindOf = e => e.type === 'text' && (e.tag === 'h1' || e.size >= 34) ? 'Заголовок' : TYPES[e.type];
function inspector() {
  const R = $('#right'), L = els(), top = R.scrollTop, S = !L.length && P.sections.find(q => q.id === secSel); let h = '';
  marks = new Set(view !== 'd' && (L.length === 1 || S) ? diffs(L[0] || S, view).map(k => (S ? 'S.' : '') + k) : []); if (marks.has('fy')) marks.add('fx');
  if (L.length) {
    const b = L[0], g = geo(b), e = eff(b, view), one = L.length === 1, txt = ['text', 'button', 'form'].includes(e.type), pic = ['image', 'video'].includes(e.type);
    h = `<div class="ihead"><div class="ihr"><h3 class="ttl">${one ? icon(kindOf(e)) : ''}<span>${one ? kindOf(e) : 'Выбрано: ' + L.length}</span></h3>${one ? visBox(b) : ''}</div>${scopeBox()}</div>
      <div class="al" role="group" aria-label="Выравнивание на странице">${Object.entries(AL).map(([k, [t, d]]) => `<button data-al="${k}" title="${t}" aria-label="${t}">${ico(d)}</button>`).join('')}</div>`;
    if (!one) h += `<div class="grid"><button data-al="same">Выровнять между собой</button><button data-al="dist" ${L.length < 3 ? 'disabled' : ''}>Равные отступы</button><button data-cmd="group">Сгруппировать</button><button data-cmd="ungroup">Разгруппировать</button></div>`;
    let c = '';
    if (one) {
      if (e.type === 'text' || e.type === 'button') c += F.a('Текст', 'text', e.text);
      if (e.type === 'form') c += F.a('Поля, по одному в строке', 'fields', e.fields) + F.t('Надпись на кнопке', 'text', e.text);
      if (e.type === 'html') c += F.a('HTML-код', 'html', e.html);
      if (pic) c += `<button data-act="replace" class="wide">${icon('Картинка')}<span>${e.asset ? 'Заменить файл' : 'Выбрать файл'}</span></button>` + F.s('Как вписать', 'fit', e.fit || 'cover', { cover: 'Заполнить рамку', contain: 'Показать целиком', fill: 'Растянуть' }) + (e.type === 'image' && (e.fit || 'cover') === 'cover' ? focal(e) : '') + (e.type === 'image' ? F.t('Описание для незрячих и поиска', 'alt', e.alt) : '');
      if (!['form', 'html'].includes(e.type)) c += F.t('Ссылка', 'link', e.link, 'placeholder="https://… или #contacts" list="anchors"') + `<datalist id="anchors">${P.sections.filter(s => s.anchor).map(s => `<option value="#${esc(s.anchor)}">${esc(s.name)}</option>`).join('')}</datalist>`;
      { const s = secOf(e.id); if (s && isHead(s) && isNav(e)) c += F.a('Подпункты меню, по одному в строке', 'sub', subOf(b, s).map(q => q.t + (q.l && q.l !== '#' ? ' | ' + q.l : '')).join('\n'), 'placeholder="Название | ссылка"'); }
      if (e.tw) c += F.a('Сменяющиеся слова, по одному в строке', 'tw', e.tw.w.join('\n')); if (e.fold) c += F.a('Раскрывается по нажатию', 'fold', e.fold.t);
      if (e.type === 'text') c += F.s('Роль', 'tag', e.tag || '', { '': 'Автоматически', h1: 'Главный заголовок', h2: 'Заголовок', h3: 'Подзаголовок', p: 'Абзац' });
      h += group('content', 'Содержание', c, '', ['text', 'asset', 'fit', 'fx']);
    }
    h += group('look', 'Вид', (txt ? row(F.n('Размер', 'size', g.size ?? e.size, 'min="6"'), F.s('Толщина', 'weight', e.weight || 400, { 300: 'Тонкий', 400: 'Обычный', 500: 'Средний', 600: 'Полужирный', 700: 'Жирный', 900: 'Чёрный' })) + F.c('Цвет текста', 'color', e.color || '@ink') + (e.type === 'text' ? row(F.g('Выравнивание', 'align', e.align || 'left', AX), F.n('Межстрочный', 'lh', e.lh ?? 1.4, 'step="0.05"')) : '') + F.s('Шрифт', 'font', e.font || '', { '': 'Как у сайта', ...fontOpts() }) : '') +
      F.c('Фон', 'bg', e.bg, true) + row(F.n('Скругление', 'radius', e.radius || 0, 'min="0"'), F.n('Прозрачность, %', 'op', e.op ?? 100, 'min="0" max="100"')), '', ['color', 'weight', 'align', 'lh', 'font', 'bg', 'radius', 'op']);
    if (one) h += group('pos', 'Место и размер', row(F.n('Слева', 'x', g.x), F.n('Сверху', 'y', g.y)) + row(F.n('Ширина', 'w', g.w, 'min="1"'), F.n('Высота', 'h', g.h, e.type === 'text' ? 'disabled' : 'min="1"')), `${Math.round(g.w)} × ${Math.round(g.h)}`);
    h += group('anim', 'Анимация', F.s('Эффект', 'an', e.an, { '': 'Без анимации', ...Object.fromEntries([...Object.keys(ANIMS), ...P.anims.map(a => a.name)].map(n => [n, animLabel(n)])) }) + (e.an ? F.s('Когда', 'at', e.at || 'scroll', TRIGGERS) + row(F.n('Длится, с', 'ad', e.ad ?? .8, 'step="0.1" min="0.1"'), F.n('Задержка, с', 'adl', e.adl ?? 0, 'step="0.1" min="0"')) + F.s('Характер', 'ae', e.ae || Object.keys(EASES)[0], EASES) + `<button data-act="play" class="wide">${icon('play')}<span>Проиграть</span></button>` : ''), e.an ? animLabel(e.an) : 'нет', ['an', 'at', 'ad', 'adl', 'ae']);
    { const cur = JSON.stringify(e.hv || ''), k = !e.hv ? '' : Object.keys(MOVE).find(q => JSON.stringify(MOVE[q]) === cur) || 'own'; h += group('hover', 'При наведении', F.s('Что происходит', 'hv', k, { ...MOVES, ...(k === 'own' ? { own: 'Как в исходнике' } : {}) }), k ? MOVES[k] || 'своё' : 'нет', ['hv']); }
    h += group('more', 'Рамка, тень, порядок', row(F.n('Рамка', 'bw', e.bw || 0, 'min="0" step="0.5"'), F.n('Поворот, °', 'rot', e.rot || 0)) + (e.bw ? F.c('Цвет рамки', 'bc', e.bc || '@ink') : '') + F.s('Тень', 'shadow', e.shadow || '', SHADOWS) + F.s('Наложение', 'mix', e.mix || '', { '': 'Обычное', multiply: 'Умножение', screen: 'Осветление', overlay: 'Перекрытие', 'soft-light': 'Мягкий свет', luminosity: 'Яркость' }) + `<div class="grid"><button data-cmd="front">На передний план</button><button data-cmd="back">На задний план</button></div>`, '', ['bw', 'rot', 'bc', 'shadow', 'mix']);
    if (one) h += group('note', 'Заметка для Claude', F.a('Что здесь важно', 'note', b.note || ''), b.note ? 'есть' : '');
    h += `<div class="acts"><button data-cmd="dup">Дублировать</button><button data-act="mkpreset">В пресеты</button><button data-cmd="del">${view !== 'd' && scope[view] === 'here' ? 'Скрыть здесь' : 'Удалить'}</button></div>`;
  } else if (S) {
    const b = S, s = eff(b, view), m = view !== 'd' && (lay[b.id]?.menu || b.menu === false);
    h = `<div class="ihead"><div class="ihr"><h3 class="ttl">${icon('blocks')}<span>${esc(b.name)}</span></h3>${visBox(b)}</div>${scopeBox()}</div>` +
      group('look', 'Вид', F.c('Фон', 'S.bg', s.bg) + F.n('Высота', 'S.h', secH(b), 'min="20"') + F.k('Закрепить сверху при прокрутке', 'S.sticky', s.sticky) + (m ? F.k('Кнопка меню вместо ссылок', 'S.menu', b.menu !== false) : ''), '', ['S.bg', 'S.sticky', 'S.h']) +
      (view === 'd' ? '' : `<div class="auto"><p class="hint">${over(b, view).baked ? `Места элементов ${ON[view]} заданы вручную.` : 'Элементы расставлены автоматически. Подвиньте любой, и расстановка закрепится.'}</p>${over(b, view).baked ? '<button data-act="relayout" class="wide">Расставить заново</button>' : ''}</div>`) +
      group('content', 'Название и якорь', F.t('Название', 'S.name', s.name) + F.t('Якорь: на него ведут ссылки меню', 'S.anchor', s.anchor, 'placeholder="contacts"')) +
      group('note', 'Заметка для Claude', F.a('Что здесь важно', 'S.note', b.note || ''), b.note ? 'есть' : '') +
      `<div class="grid"><button data-secup="${s.id}">Выше</button><button data-secdn="${s.id}">Ниже</button></div><div class="acts"><button data-cmd="dup">Дублировать</button><button data-act="mkpreset">В пресеты</button><button data-cmd="del">${view !== 'd' && scope[view] === 'here' ? 'Скрыть здесь' : 'Удалить'}</button></div>`;
  } else h = `<p class="tip">${icon('edit')}<span>Нажмите на любой элемент сайта, и здесь появятся его настройки.</span></p>` + group('theme', 'Стиль сайта', '<div class="themes">' + Object.entries(THEMES).map(([k, t]) => `<button data-theme="${k}" class="${['bg', 'soft', 'ink', 'accent'].every(q => P.theme[q] === t[q]) ? 'on' : ''}" style="--b:${t.bg};--i:${t.ink};--a:${t.accent};--s:${t.soft}"><i></i>${k}</button>`).join('') + '</div>' +
    [['bg', 'Фон'], ['soft', 'Фон блоков и карточек'], ['ink', 'Текст'], ['accent', 'Акцент'], ...(P.theme.dark ? [['dark', 'Тёмный'], ['second', 'Второй акцент']] : [])].map(([k, l]) => `<label class="c"><input type="color" data-k="T.${k}" value="${color('@' + k)}">${l}</label>`).join('') + F.s('Шрифт сайта', 'P.font', P.font, fontOpts())) + group('life', 'Движение', (P.skeleton ? F.s('Анимации сайта', 'P.motion', P.motion || 'off', { style: 'Как в стиле', calm: 'Спокойные', off: 'Без анимаций' }) : '') + F.k('Повторять каждый раз, когда блок снова виден', 'P.again', !P.once)) + taskBox();
  R.innerHTML = h; R.scrollTop = top;
}
const fontOpts = () => Object.fromEntries([...FONTS, ...Object.values(P.assets).filter(a => a.kind === 'font').map(a => a.of || a.family)].map(f => [f, f === 'system-ui' ? 'Системный' : f]));

function applyField(t) {
  const k = t.dataset.k; if (!k) return; let v = t.type === 'checkbox' ? t.checked : t.value;
  if (t.type === 'number') { if (v === '') return; v = +v; if (t.min !== '') v = Math.max(+t.min, v); }
  if (k.startsWith('T.')) { P.theme = { ...P.theme, [k.slice(2)]: v }; draw(); return; }
  if (k.startsWith('A.')) { P.admin = { ...P.admin, [k.slice(2)]: v }; return; }
  if (k === 'P.font') { P.font = v; all().forEach(fitText); draw(); return; }
  if (k === 'P.again') { if (v) delete P.once; else P.once = 1; return; }
  if (k === 'P.motion') { Make.alive(P, v); draw(); return; }
  if (k === 'fold') { for (const e of els()) e.fold = { ...e.fold, t: v }; return; }
  if (k === 'tw') { const w = v.split('\n').map(q => q.trim()).filter(Boolean); if (w.length) for (const e of els()) { e.text = e.text.replace(e.tw.w[0], w[0]); e.tw = { ...e.tw, w }; } draw(); return; }
  if (k === 'sub') { const L = v.split('\n').map(q => q.split('|').map(x => x.trim())).filter(q => q[0]).map(([t, l]) => ({ t, l: l || '#' })); for (const e of els()) e.sub = L; return; }
  if (k.startsWith('S.')) { const f = k.slice(2); putSec(P.sections.find(q => q.id === secSel), f, f === 'anchor' ? v.replace(/[^\wа-яё-]/gi, '') : v); draw(); return; }
  if (k === 'hv') { if (v === 'own') return; v = v ? { ...MOVE[v] } : ''; }
  for (const e of els()) {
    if (k === 'hv' || k.length < 4 && /^a/.test(k)) delete e.am; put(e, k, v);
    if (k === 'an' && v) { const was = eff(e, view).at, at = LOOPS.includes(v) ? 'loop' : was && was !== 'loop' ? was : 'scroll'; put(e, 'at', at); if (at === 'loop') { put(e, 'ae', 'ease-in-out'); put(e, 'ad', v === 'spin' ? 8 : 3); } }
    fitText(e);
  }
  draw();
}
$('#right').addEventListener('input', ev => { if (ev.target.tagName !== 'SELECT') applyField(ev.target); });
$('#right').addEventListener('change', ev => { applyField(ev.target); commit(); if (ev.target.tagName === 'SELECT' || ev.target.type === 'checkbox') inspector(); if (ev.target.dataset.k === 'an') play(); });

function play() { for (const b of els()) { const e = eff(b, view); if (!e.an || e.an === 'count') continue; const n = page.querySelector(`[data-id="${e.id}"] .i`); if (!n) continue; n.style.animation = 'none'; n.offsetWidth; n.style.animation = animValue({ ...e, at: '' }); } }

// ——— Добавление ———
function centerSec() { const y = (viewEl.scrollTop + viewEl.clientHeight / 2) / zoom; return P.sections.find(s => y < secTop(s) + secH(s)) || P.sections.at(-1); }
function addSection(def, name, at) {
  const s = { id: uid(), name, h: def.h, bg: def.bg || '@bg', anchor: def.anchor || '', sticky: !!def.sticky, menu: def.menu, els: def.els.map(e => ({ ...e, id: uid() })) };
  if (def.o) s.o = JSON.parse(JSON.stringify(def.o)); for (const e of s.els) if (e.o) e.o = JSON.parse(JSON.stringify(e.o));
  s.els.forEach(fitText); P.sections.splice(at ?? P.sections.length, 0, s); return s;
}
// Меню шаблона ведёт на блоки, которые в нём действительно есть.
function fitMenu() {
  const goal = P.sections.filter(s => s.anchor && s.anchor !== 'contacts'), has = l => P.sections.some(s => '#' + s.anchor === l);
  for (const s of P.sections.filter(q => q.sticky)) {
    const L = s.els.filter(e => e.type === 'text' && /^#/.test(e.link || '')); if (L.every(e => has(e.link))) continue;
    L.forEach((e, i) => { const g = goal[i]; if (g) { e.text = g.name; e.link = '#' + g.anchor; } else s.els = s.els.filter(q => q !== e); });
  }
}
function addEls(list, pt) { // pt — точка на странице; без неё ставим в центр видимого блока
  if (!P.sections.length) addSection({ h: 640, els: [] }, 'Блок');
  if (view !== 'd') draw();
  const s = pt ? P.sections.find(q => pt.y < secTop(q) + secH(q)) || P.sections.at(-1) : P.sections.find(q => q.id === secSel) || centerSec();
  const x0 = Math.min(...list.map(e => e.x)), y0 = Math.min(...list.map(e => e.y)), w = Math.max(...list.map(e => e.x + e.w)) - x0, h = Math.max(...list.map(e => e.y + e.h)) - y0;
  const m = view !== 'd', dx = pt && !m ? pt.x - w / 2 : (PAGE.d - w) / 2, dy = pt && !m ? pt.y - secTop(s) - h / 2 : m ? s.h - h - 20 : Math.max(0, (s.h - h) / 2), groups = {};
  const made = list.map(e => ({ ...e, id: uid(), g: e.g ? groups[e.g] ||= uid() : undefined, x: Math.round(e.x - x0 + dx), y: Math.round(e.y - y0 + dy) }));
  for (const e of made) { if (e.o) { e.o = JSON.parse(JSON.stringify(e.o)); dropGeo(e); } fitText(e); }
  if (m) bake(s, view);
  s.els.push(...made); lay[s.id] = view === 'd' ? null : layout(s, view);
  if (m) {
    if (scope[view] === 'here') { for (const e of made) for (const v of ['d', 't', 'm']) if (v !== view) own(e, v).hide = true; toast(`Добавлено только ${ON[view]}. Остальные устройства включаются справа, в строке «Видно».`, 5000); }
    if (made.length === 1) { const e = made[0], g = geo(e), mid = pt || { x: PAGE[view] / 2, y: secTop(s) + clamp((viewEl.scrollTop + viewEl.clientHeight / 2) / zoom - secTop(s), g.h / 2, Math.max(g.h / 2, over(s, view).h - g.h / 2)) }; Object.assign(own(e, view), { x: r1(mid.x - g.w / 2), y: r1(Math.max(0, mid.y - secTop(s) - g.h / 2)), w: g.w, ...(e.type === 'text' ? {} : { h: g.h }) }); }
  }
  sel = made.map(e => e.id); secSel = null; commit(); render(); return made;
}
const imgSize = url => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth || 300, i.naturalHeight || 300]); i.onerror = () => ok(null); i.src = url; });
const MIME = { svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' };
async function addFile(f) {
  const ext = f.name.split('.').pop().toLowerCase();
  if (ext === 'css') { const t = await readFile(f, 'readAsText'), k = parseKeyframes(t), n = Object.keys(k), st = parseStyles(t); if (!n.length && !st.length) { toast('В файле нет ни стилей по классам, ни анимаций: ' + f.name); return; } P.anims = [...P.anims.filter(a => !k[a.name]), ...n.map(name => ({ name, body: k[name] }))]; P.css = [...(P.css || []).filter(a => !st.some(q => q.name === a.name)), ...st]; toast(`Добавлено стилей: ${st.length}, анимаций: ${n.length}. Стили лежат в «Собрать сайт», на вкладке «Наборы стилей».`, 5000); return; }
  if (ext === 'json') {
    const t = await readFile(f, 'readAsText'); let j; try { j = JSON.parse(t); } catch { toast('Файл не читается: ' + f.name); return; }
    if (j.kind === 'sitebuilder-presets') { importPresets(j); return; }
    if (!j.layers) { toast('Это не пресет и не Lottie: ' + f.name); return; }
    return addAsset({ name: f.name, kind: 'lottie', mime: 'application/json', data: await toB64(f), w: num(j.w, 300), h: num(j.h, 300) });
  }
  if (ext === 'html' || ext === 'htm') { P.presets.push({ name: f.name.replace(/\.html?$/i, ''), els: [{ type: 'html', name: f.name, x: 0, y: 0, w: 1200, h: 500, html: await readFile(f, 'readAsText') }] }); toast('Вёрстка добавлена в «Мои пресеты»'); return; }
  const mime = MIME[ext]; if (!mime) { toast('Такой формат не поддерживается: ' + f.name); return; }
  const kind = mime.split('/')[0], a = { name: f.name, kind, mime, data: await toB64(f) };
  if (kind === 'font') { a.family = f.name.replace(/\.\w+$/, '').replace(/[^\wа-яё -]/gi, ' ').trim(); const id = addAsset(a); loadFonts(); toast('Шрифт добавлен: ' + a.family); return id; }
  const id = addAsset(a);
  if (kind === 'image') { const s = await imgSize(srcOf(id)); if (!s) { delete P.assets[id]; toast('Картинка не читается: ' + f.name); return; } [a.w, a.h] = s; } else { a.w = 640; a.h = 360; }
  return id;
}
const toB64 = async f => (await readFile(f, 'readAsDataURL')).split(',')[1] || '';
function addAsset(a) { const id = uid(); P.assets[id] = a; return id; }
const placeable = id => ['image', 'video', 'lottie'].includes(P.assets[id]?.kind);
function assetEl(id) { const a = P.assets[id], k = Math.min(1, 520 / a.w); return { type: a.kind, asset: id, name: a.name, x: 0, y: 0, w: Math.max(24, Math.round(a.w * k)), h: Math.max(24, Math.round(a.h * k)), fit: a.mime === MIME.svg ? 'contain' : 'cover' }; }
async function addFiles(list, pt, target) {
  const ids = []; for (const f of list) try { const id = await addFile(f); if (id) ids.push(id); } catch (e) { toast('Не удалось загрузить ' + f.name); }
  const good = ids.filter(placeable);
  if (target && good.length && P.assets[good[0]].kind === target.type) { const id = good.shift(); put(target, 'asset', id); if (view === 'd') target.name = P.assets[id].name; }
  if (pt) good.forEach((id, i) => addEls([assetEl(id)], { x: pt.x + i * 24, y: pt.y + i * 24 }));
  autosave(); commit(); render();
}
function pick(accept, multiple, cb) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = multiple; i.style.display = 'none'; i.onchange = () => { cb([...i.files]); i.remove(); }; document.body.append(i); i.click(); }

// ——— Пресеты ———
const strip = ({ id, ...e }) => e;
function mkPreset() {
  const L = els(), s = P.sections.find(q => q.id === secSel); if (!L.length && !s) return;
  ask('Сохранить как пресет', `<label class="f"><span>Название</span><input name="n" value="${esc(s && !L.length ? s.name : 'Мой пресет')}"></label>`, 'Сохранить', d => { const name = d.get('n').trim() || 'Мой пресет'; if (L.length) P.presets.push({ name, els: L.map(e => { const top = secTop(secOf(e.id)); return { ...strip(e), y: view === 'd' ? e.y + top : e.y }; }) }); else P.presets.push({ name, section: { h: s.h, bg: s.bg, sticky: s.sticky, menu: s.menu, anchor: s.anchor, o: s.o, els: s.els.map(strip) } }); tab = 'blocks'; commit(); render(); });
}
function exportPresets() { const assets = {}, anims = new Set(); for (const p of P.presets) for (const b of p.els || p.section.els) for (const v of ['d', 't', 'm']) { const e = eff(b, v); if (P.assets[e.asset]) assets[e.asset] = P.assets[e.asset]; if (e.an) anims.add(e.an); } saveText('presets.json', JSON.stringify({ kind: 'sitebuilder-presets', presets: P.presets, assets, anims: P.anims.filter(a => anims.has(a.name)) })); }
function importPresets(j) {
  migrate({ sections: (j.presets || []).map(p => p.section || p).filter(s => Array.isArray(s?.els)) });
  const map = {}; for (const [k, a] of Object.entries(j.assets || {})) if (/^[\w.+-]+\/[\w.+-]+$/.test(a.mime || '') && /^[A-Za-z0-9+/=]*$/.test(a.data || '')) map[k] = addAsset(a);
  for (const a of j.anims || []) { const b = parseKeyframes(`@keyframes x{${a.body}}`).x; if (b && /^[\w-]+$/.test(a.name) && !P.anims.some(q => q.name === a.name)) P.anims.push({ name: a.name, body: b }); }
  const okEl = e => e && TYPES[e.type] && ['x', 'y', 'w', 'h'].every(k => Number.isFinite(e[k])), fix = e => { const q = { ...e, asset: map[e.asset] }; fixOver(q, () => true); for (const v of ['t', 'm']) if (over(q, v).asset) q.o[v].asset = map[q.o[v].asset]; return q; }; let n = 0;
  for (const p of j.presets || []) { const s = p.section; if (s && Array.isArray(s.els)) P.presets.push({ name: String(p.name), section: { ...s, h: num(s.h, 600), els: s.els.filter(okEl).map(fix) } }); else if (Array.isArray(p.els) && p.els.some(okEl)) P.presets.push({ name: String(p.name), els: p.els.filter(okEl).map(fix) }); else continue; n++; }
  toast('Загружено пресетов: ' + n);
}
function usePreset(p, at) { if (p.section) { const i = P.sections.findIndex(s => s.id === secSel), s = addSection(p.section, p.name, at ?? (i < 0 ? undefined : i + 1)); focusSec(s); } else addEls(p.els); }
function focusSec(s) { sel = []; secSel = s.id; commit(); render(); viewEl.scrollTo({ top: secTop(s) * zoom - 40, behavior: 'smooth' }); }

// ——— Примеры: снимок сайта и разбор на слои ———
async function capture(url, show) {
  url = String(url || '').trim(); url = href(/^[\w-]+(\.[\w-]+)+/i.test(url) ? 'https://' + url : url); if (!/^https?:/i.test(url)) return toast('Введите адрес сайта, например school.com');
  if (/^https:\/\/xd\.adobe\.com\/view\//.test(url)) return toast('Это макет Adobe XD. Добавьте его в разделе «Собрать сайт».', 6000);
  busy = true; panel(); toast(show ? 'Откройте нужную страницу и нажмите «Скопировать эту страницу»' : 'Открываю сайт, это займёт до минуты', 90000);
  try {
    const r = await call('capture', { url, show: !!show });
    const asset = addAsset({ name: r.title || url, kind: 'ref', mime: 'image/jpeg', data: r.shot }), old = P.refs.find(q => q.url === url);
    const ref = old || { id: uid(), url, note: '' }; Object.assign(ref, { asset, name: r.title || url }); if (!old) P.refs.unshift(ref);
    captured[ref.id] = r; commit(); toast('Пример добавлен'); return ref;
  } catch (e) {
    const m = String(e.message || e); if (/STOP$/.test(m)) return toast('Отменено'); toast('Сайт не скопировался: ' + m.replace('LOCK ', ''), 8000);
    if (!show && !/адреса нет|нет интернета|лежит файл|404/.test(m)) ask('Открыть сайт в окне?', `<p>Программа не смогла скопировать его сама: ${esc(m.replace('LOCK ', ''))}. Откройте его обычным окном, войдите или пройдите проверку, если сайт её просит, и нажмите «Скопировать эту страницу».</p>`, 'Открыть', () => capture(url, true).then(r => r && split(r)));
  } finally { busy = false; render(); }
}
// Шрифта с чужого сайта обычно нет, и строки выходят длиннее. Подгоняем ширину и размер под исходное число строк.
function refit(e, rows) {
  const lines = () => Math.round(textHeight(e, e) / (e.size * e.lh)), want = Math.max(rows || 1, e.text.split('\n').length), x = e.x, w = e.w;
  for (let i = 0; i < 8 && lines() > want; i++) {
    if (want === 1) { e.w = Math.ceil(e.w * 1.06 + 2); if (e.align === 'center') e.x = x - (e.w - w) / 2; if (e.align === 'right') e.x = x - (e.w - w); }
    else e.size = r1(e.size * .97);
  }
}
const FONTS_SYS = /^(system-ui|Georgia|Menlo|Arial|Helvetica|Helvetica Neue|Times|Times New Roman|Verdana|Courier New|Segoe UI|BlinkMacSystemFont)$/i;
// Одноцветный значок-маска: красим сам рисунок.
// Повторяющийся фон становится одной SVG-картинкой: плитка та же, а размер блока может меняться.
function tiled(id, t) {
  const a = P.assets[id], S = '12000', r2 = n => Math.round(n * 100) / 100, key = JSON.stringify([id, t]), old = Object.entries(P.assets).find(q => q[1].tile === key); if (old) return old[0]; if (!a?.data) return id;
  const v = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="100%" height="100%"><defs><pattern id="p" patternUnits="userSpaceOnUse" width="${t.w}" height="${t.h}"><image width="${t.w}" height="${t.h}" preserveAspectRatio="none" xlink:href="data:${a.mime};base64,${a.data}"/></pattern></defs><svg x="${t.x[0]}%" y="${t.y[0]}%" overflow="visible"><g transform="translate(${r2(t.x[1] - t.x[0] / 100 * t.w)} ${r2(t.y[1] - t.y[0] / 100 * t.h)})"><rect x="${t.rx ? r2(-Math.ceil(6000 / t.w) * t.w) : 0}" y="${t.ry ? r2(-Math.ceil(6000 / t.h) * t.h) : 0}" width="${t.rx ? S : t.w}" height="${t.ry ? S : t.h}" fill="url(#p)"/></g></svg></svg>`;
  return addAsset({ name: a.name.replace(/\.\w+$/, '') + '-tile.svg', kind: 'image', mime: 'image/svg+xml', data: btoa(unescape(encodeURIComponent(v))), w: a.w, h: a.h, tile: key });
}
function inked(id, c) { const a = P.assets[id]; if (!/svg/.test(a.mime)) return id; const t = decodeURIComponent(escape(atob(a.data))).replace(/<svg\b[^>]*>/, h => h.replace(/<svg\b/, `<svg${/\scolor=/.test(h) ? '' : ` color="${c}"`}${/\sfill=/.test(h) ? '' : ` fill="${c}"`}`)).replace(/(fill|stroke)="(?!none)[^"]*"/g, `$1="${c}"`); return addAsset({ ...a, data: btoa(unescape(encodeURIComponent(t))) }); }
const kitOn = u => new Promise((ok, no) => { if (!okLink(u) || document.querySelector(`link[href="${CSS.escape(u)}"]`)) return ok(); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = u; l.onload = () => document.fonts.ready.then(ok); l.onerror = no; document.head.append(l); setTimeout(ok, 6000); });
async function split(ref) {
  const r = captured[ref.id]; if (!r) { const again = await capture(ref.url); return again && split(again); }
  const d = JSON.parse(r.layers), L = { t: r.layers_t && JSON.parse(r.layers_t), m: r.layers_m && JSON.parse(r.layers_m) }, every = [d, L.t, L.m].flatMap(q => q?.els || []), ids = {}, before = P.sections.length, vids = {}, opened = Object.fromEntries(['t', 'm'].filter(v => r['menu_' + v]).map(v => [v, JSON.parse(r['menu_' + v])])); for (const [a, b] of [['t', 'm'], ['m', 't']]) if (opened[b]?.panel && !opened[a]?.panel) opened[a] = opened[b];
  for (const e of every) { if (e.crop) { const c = r.crops?.[e.crop]; if (c) e.src = 'crop:' + e.crop; delete e.crop; } }
  for (const v of ['t', 'm']) for (const e of L[v]?.els || []) if (/^crop:/.test(e.src || '') && r.crops[e.src.slice(5) + '@' + v]) e.src += '@' + v;
  for (const [k, c] of Object.entries(r.crops || {})) if (every.some(e => e.src === 'crop:' + k)) { const id = addAsset({ name: 'Сцена.jpg', kind: 'image', mime: 'image/jpeg', data: c }), s = await imgSize(srcOf(id)); if (s) { [P.assets[id].w, P.assets[id].h] = s; ids['crop:' + k] = id; } else delete P.assets[id]; }
  for (const u of new Set(every.map(e => e.src).filter(u => /^data:image\/png;base64,/.test(u || '')))) { const id = addAsset({ name: 'icon.png', kind: 'image', mime: 'image/png', data: u.split(',')[1] }), s = await imgSize(srcOf(id)); if (s) { [P.assets[id].w, P.assets[id].h] = s; ids[u] = id; } else delete P.assets[id]; }
  const need = [...new Set(every.flatMap(e => [e.src, ...(e.slideSrc || [])]).filter(u => u && !(u in ids) && !/^crop:/.test(u)))].slice(0, 240), clips = [...new Set(every.map(e => e.video).filter(Boolean))].slice(0, 2), faces = (d.faces || []).map(f => f.src); toast('Загружаю картинки примера', 60000);
  const parts = []; for (let i = 0; i < need.length; i += 120) parts.push(need.slice(i, i + 120)); const got = await Promise.all([...parts, clips, faces].map(urls => urls.length ? call('fetch', { urls, referer: r.url || ref.url }) : {})), files = Object.assign({}, ...got.slice(0, parts.length)), vf = got.at(-2), ff = got.at(-1);
  for (const [u, f] of Object.entries(vf)) if (/^video\//.test(f.mime)) vids[u] = addAsset({ name: decodeURIComponent(u.split(/[?#]/)[0].split('/').pop() || 'video.mp4').slice(0, 60), kind: 'video', mime: f.mime, data: f.data });
  // Собственные шрифты сайта: те же файлы, поэтому буквы и переносы совпадают.
  const mine = new Set(); for (const f of d.faces || []) { const q = ff[f.src]; if (!q || !/^(font|application)\//.test(q.mime)) continue; const a = { kind: 'font', name: decodeURIComponent(f.src.split(/[?#]/)[0].split('/').pop()).slice(0, 60), mime: q.mime, family: f.family, weight: f.weight, italic: f.it, range: f.range, data: q.data, site: 1 }; try { await faceOn(a); if (!Object.values(P.assets).some(z => z.kind === 'font' && z.data === a.data && z.weight === a.weight)) addAsset(a); mine.add(f.family); } catch (e) { } }
  if (d.links?.length) { P.links = [...new Set([...(P.links || []), ...d.links])]; await Promise.all(d.links.map(u => kitOn(u).catch(() => { }))); for (const f of new Set(every.map(e => e.font).filter(Boolean))) if (fontHere(f)) mine.add(f); }
  // Имя движения на сайте может совпасть с нашим эффектом: своё не подменяем.
  for (const n of Object.keys(d.keys || {})) if (ANIMS[n]) { d.keys['site-' + n] = d.keys[n]; delete d.keys[n]; for (const e of d.els) { if (e.an === n && e.ae !== undefined) e.an = 'site-' + n; if (e.lp?.an === n) e.lp.an = 'site-' + n; } }
  for (const [n, body] of Object.entries(d.keys || {})) { const b = parseKeyframes(`@keyframes x{${body}}`).x; if (b && !P.anims.some(a => a.name === n)) P.anims.push({ name: n, body: b, site: 1 }); }
  for (const [u, f] of Object.entries(files)) { const id = addAsset({ name: decodeURIComponent(u.split(/[?#]/)[0].split('/').pop() || 'image').slice(0, 60), kind: 'image', mime: f.mime, data: f.data }); const s = await imgSize(srcOf(id)); if (s) { [P.assets[id].w, P.assets[id].h] = s; ids[u] = id; } else delete P.assets[id]; }
  // Свободные шрифты сайта кладём в проект, тогда строки ложатся так же.
  const have = new Set(Object.values(P.assets).filter(a => a.kind === 'font').map(a => [a.family, a.weight, a.italic || 0].join('|'))), want = new Map(every.filter(e => e.font && !FONTS_SYS.test(e.font) && !mine.has(e.font)).map(e => [[e.font, e.weight, e.it || 0].join('|'), e]));
  await Promise.all([...want].slice(0, 14).filter(q => !have.has(q[0])).map(async ([, e]) => { const f = await XD.font(e.font, e.weight, e.it); if (f && !Object.values(P.assets).some(a => a.kind === 'font' && a.name === f.name)) addAsset({ ...f }); }));
  const svgs = {}, make = (e0, y) => {
    const { src, svg, rows, k, video, slideSrc, tint, crop, pos, tile, ...e } = e0; if (pos) [e.fx, e.fy] = pos; if (e.an && !ANIMS[e.an] && !P.anims.some(a => a.name === e.an)) delete e.an; if (e.lp && !P.anims.some(a => a.name === e.lp.an)) delete e.lp; for (const f in e) if (e[f] == null) delete e[f]; if (e.type === 'text') refit(e, rows);
    if (svg) e.asset = svgs[svg] ||= addAsset({ name: 'icon.svg', kind: 'image', mime: MIME.svg, data: btoa(unescape(encodeURIComponent(svg))), w: e.w, h: e.h }); else if (src) e.asset = ids[src]; if (tint && e.asset) e.asset = inked(e.asset, tint); if (tile && e.asset) e.asset = tiled(e.asset, tile); if (video && vids[video]) { e.type = 'video'; e.asset = vids[video]; } if (slideSrc) { e.slides = slideSrc.map(u => ids[u]).filter(Boolean); if (!e.slides.length) { delete e.slides; delete e.slider; } }
    if (e.link?.[0] === '#') { const i = d.anchors?.[e.link] ?? -1; e.link = i >= 0 ? '#' + mark(i) : ''; }
    return TYPES[e.type] && (e.type !== 'image' || e.asset) ? { ...e, y: r1(e.y - y) } : null;
  };
  const names = {}, mark = i => names[i] ||= (() => { const l = Object.keys(d.anchors).find(q => d.anchors[q] === i).slice(1).replace(/[^\wа-яё-]/gi, ''); return P.sections.some(s => s.anchor === l) || !l ? l + uid() : l; })();
  const defs = d.sections.map(s => ({ h: s.h, bg: s.bg, els: [], o: {}, name: s.name })), byKey = new Map(), inSec = (L, e) => { const c = e.y + Math.min(e.h, 40) / 2; let r = 0; L.forEach((s, i) => { if (s && c >= s.y) r = i; }); return r; };
  for (const e of d.els) { const i = inSec(d.sections, e), el = make(e, d.sections[i].y); if (el) { defs[i].els.push(el); if (e.k) byKey.set(e.k, [i, el]); } }
  // Места на планшете и телефоне снимаем с самого сайта. Чего там нет, то скрыто, а новое показано только там.
  for (const v of ['t', 'm']) if (L[v]) {
    // Основа блока на узком экране может быть скрыта (меню свёрнуто), а сам блок виден: находим его по слоям.
    L[v].sections.forEach((s, i, all) => { if (s) return; const own = L[v].els.filter(e => byKey.get(e.k)?.[0] === i && e.h > 8 && e.w > PAGE[v] * .5); if (!own.length) return; const y = Math.min(...own.map(e => e.y)), lo = all.slice(0, i).filter(Boolean).at(-1)?.y ?? 0, hi = all.slice(i + 1).find(Boolean)?.y ?? L[v].H; if (y >= lo && y < hi - 8 && !(y === lo && i)) all[i] = { y, bg: defs[i].bg }; });
    let y = 0; const X = L[v], S = X.sections.map(s => s && (y = Math.max(y, s.y), { ...s, y })), put = new Set(), at = {};
    defs.forEach((s, i) => { const next = S.slice(i + 1).find(Boolean)?.y ?? X.H; if (!S[i] || next - S[i].y < 2) s.o[v] = { hide: true, baked: true, h: 1 }; else s.o[v] = { h: next - S[i].y, baked: true, ...(S[i].bg !== s.bg ? { bg: S[i].bg } : {}) }; });
    const over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    for (const [n, e] of X.els.entries()) {
      let [i, el] = byKey.get(e.k) || []; if (el && !S[i]) continue; i ??= inSec(S, e); const q = make(e, S[i]?.y || 0); if (!q) continue;
      if (!el) { el = q; for (const u of ['d', 't', 'm']) if (u !== v && !(v === 'm' && u === 't')) own(el, u).hide = true; if (v === 'm') own(el, 't').hide = true; const up = X.els.slice(n + 1).filter(z => byKey.get(z.k)?.[0] === i && over(z, e)).map(z => defs[i].els.indexOf(byKey.get(z.k)[1])); defs[i].els.splice(Math.min((at[i] ?? -1) + 1, ...up), 0, el); if (v === 't') byKey.set(e.k, [i, el]); }
      const w = own(el, v); delete w.hide; for (const f of GEO) w[f] = q[f]; if (q.size) w.size = q.size;
      for (const f of ['weight', 'lh', 'ls', 'color', 'bg', 'radius', 'bw', 'bc', 'shadow', 'op', 'align', 'text', 'clip', 'fit', 'fx', 'fy']) if (String(q[f] ?? DEF[f] ?? '') !== String(el[f] ?? DEF[f] ?? '')) w[f] = q[f] ?? DEF[f] ?? (['radius', 'bw', 'ls'].includes(f) ? 0 : '');
      if (/^crop:/.test(e.src || '') && q.asset && q.asset !== el.asset) w.asset = q.asset;
      put.add(el); at[i] = Math.max(at[i] ?? -1, defs[i].els.indexOf(el));
    }
    for (const s of defs) for (const e of s.els) if (!put.has(e)) Object.assign(own(e, v), { x: 0, y: 0, w: Math.min(e.w, PAGE[v]), h: e.h, hide: true }, e.size ? { size: e.size } : {});
    const i = X.menu ? inSec(S, X.menu) : -1; if (i >= 0 && (opened[v] || defs[i].els.some(e => e.type === 'text' && e.link && e.o?.[v]?.hide))) defs[i].o[v].menu = { ...X.menu, ...opened[v], y: r1(X.menu.y - S[i].y) };
  }
  // Что есть только на узком экране и лежит в закреплённой шапке, закреплено вместе с ней.
  for (const s of defs) for (const v of ['t', 'm']) { const on = s.els.filter(e => shown(e, v)).map(e => [e, eff(e, v)]), F = on.filter(q => q[0].fix).map(q => q[1]); if (!F.length) continue; const lo = Math.min(...F.map(g => g.y)), hi = Math.max(...F.map(g => g.y + g.h)); for (const [e, g] of on) if (!e.fix && e.o?.d?.hide && g.y >= lo - 1 && g.y + g.h <= hi + 1) e.fix = 1; }
  let n = 0; const tall = Math.max(0, ...(defs.find(s => s.els.length)?.els || []).filter(e => e.type === 'text').map(e => e.size));
  if (![...P.sections.flatMap(s => s.els), ...defs.flatMap(s => s.els)].some(e => e.tag === 'h1')) { const h = defs.find(s => s.els.length)?.els.find(e => e.type === 'text' && e.size === tall); if (h) h.tag = 'h1'; }
  defs.forEach((s, i) => { n += s.els.length; if (names[i]) s.anchor = names[i]; if (s.els.length || s.h > 60) addSection(s, s.name || 'Блок ' + (P.sections.length + 1)).from = ref.url; });
  if (aside) return P; joints = Make.seams(P); commit(); render(); toast(`Готово: блоков ${P.sections.length - before}, элементов ${n}`); const s = P.sections[before]; if (s) focusSec(s);
}

// Чужой или свой сайт по ссылке становится макетом для сборки, но только по кнопке.
function guess(p) {
  const T = looks(p.sections).filter(e => e.type === 'text'), H = T.filter(e => e.size >= 26), part = (L, f) => L.length ? L.filter(f).length / L.length : 0, box = p.sections.flatMap(s => s.els).filter(e => ['box', 'button', 'image'].includes(e.type) && e.w > 60 && e.h > 30);
  if (part(H, e => /(serif|playfair|merriweather|garamond|georgia|times|lora|baskerville|libre|cormorant|crimson)/i.test(e.font || '') && !/sans/i.test(e.font || '')) > .4) return 'Traditional'; if (part(H, e => e.up || e.text === e.text.toUpperCase() && /[a-zа-я]/i.test(e.text)) > .5) return 'Spirited'; if (part(box, e => num(e.radius) > 22) > .3) return 'Contemporary'; return 'Simple';
}
// Цвета сайта раскладываем по ролям: тогда блок перекрасится под другой макет.
function tones(p) {
  const n = {}, put = (k, c, w) => { c = String(c || '').toLowerCase(); if (XD.HEX.test(c)) ((n[k] ||= {})[c] = (n[k][c] || 0) + w); }, best = (k, f = () => 1) => Object.entries(n[k] || {}).filter(q => f(q[0])).sort((a, b) => b[1] - a[1])[0]?.[0];
  for (const s of p.sections) { put('bg', s.bg, PAGE.d * s.h); for (const e of s.els) { if (!shown(e, 'd')) continue; if (e.type === 'text') { put('ink', e.color, e.text.length); put('hue', e.color, 400 * e.text.length); } else if (e.bg) { put(e.w > PAGE.d * .8 ? 'bg' : 'soft', e.bg, e.w * e.h); put('hue', e.bg, e.w * e.h); } } }
  const bg = best('bg', c => XD.lum(c) > .7) || best('bg') || '#ffffff', hue = c => XD.sat(c) > .3 && XD.lum(c) < .85, accent = best('hue', hue) || best('ink') || '#0c6b52';
  p.theme = { bg, ink: best('ink', c => ratioOf(c, bg) > 4) || '#17171a', soft: best('soft', c => XD.lum(c) > .6 && c !== bg) || '#f3f2ee', accent, dark: best('bg', c => XD.lum(c) < .15) || best('soft', c => XD.lum(c) < .1) || '#17171a', second: best('hue', c => hue(c) && XD.dist(c, accent) > 80) || accent };
  const F = {}; for (const e of p.sections.flatMap(s => s.els)) if (e.type === 'text' && e.font) F[e.font] = (F[e.font] || 0) + e.text.length; p.font = Object.entries(F).sort((a, b) => b[1] - a[1])[0]?.[0] || p.font;
}
async function small(b64) { const i = new Image(); i.src = 'data:image/jpeg;base64,' + b64; await i.decode(); const c = document.createElement('canvas'), k = 460 / i.width; c.width = 460; c.height = Math.min(4000, Math.round(i.height * k)); c.getContext('2d').drawImage(i, 0, 0, 460, i.height * k); return c.toDataURL('image/jpeg', .72).split(',')[1]; }
async function accept(ref) {
  if (busy || aside) return; if (!captured[ref.id] && !(ref = await capture(ref.url))) return;
  const work = async fd => {
    const was = P, d = $('#dlg'), keep = [sel, secSel]; let p, r = captured[ref.id]; const stop = e => e.preventDefault();
    setTimeout(() => { if (aside && !d.open) { d.onclose = null; d.innerHTML = '<h2>Добавляю в макеты</h2><p>Разбираю сайт на блоки. Это займёт до минуты, открытый проект не изменится.</p>'; d.addEventListener('cancel', stop); d.showModal(); } }, 60);
    try { P = newProject(); aside = true; p = await split(ref); if (!p?.sections?.length) throw new Error('на странице не нашлось блоков'); } catch (e) { p = null; toast('Не получилось: ' + (e.message || e), 7000); } finally { P = was; aside = false; [sel, secSel] = keep; d.removeEventListener('cancel', stop); if (d.open) d.close(); loadFonts(); }
    if (!p) return; const style = fd.get('style') === 'auto' ? guess(p) : fd.get('style'); p.name = String(fd.get('name') || '').trim() || ref.name; p.style = style; p.refs = []; tones(p); Mine.roles(p);
    const id = 'web-' + hash(ref.url), c = { ...Make.card(p, id, style, await small(r.shot)), url: ref.url }; await call('library', { op: 'put', id, site: JSON.stringify(p), card: JSON.stringify(c) }); Make.forget(id); await Make.refresh(); ref.lib = id; commit(); panel(); toast(`Макет принят: ${style}, блоков ${c.blocks.length}. Он уже участвует в сборке.`, 6000);
  };
  ask('Принять сайт в макеты?', `<p>Блоки этого сайта начнут участвовать в сборке. Убрать макет можно в библиотеке.</p><label class="f"><span>Название</span><input name="name" value="${esc(ref.name)}"></label><label class="f"><span>Стиль</span><select name="style"><option value="auto">Определить самой программе</option>${['Simple', 'Traditional', 'Spirited', 'Contemporary', 'Playful'].map(s => `<option>${s}</option>`).join('')}</select></label>`, 'Принять', work);
}

// ——— Действия ———
function ask(title, body, ok, cb) { const d = $('#dlg'); d.innerHTML = `<form method="dialog"><h2>${title}</h2>${body}<div class="end">${ok === 'Понятно' ? '' : '<button value="no" formnovalidate>Отмена</button>'}<button value="yes" class="primary">${ok}</button></div></form>`; const f = d.querySelector('form'); f.querySelectorAll('input').forEach(i => i.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); d.close('yes'); } }); d.returnValue = ''; d.onclose = () => { if (d.returnValue === 'yes') cb(new FormData(f)); }; d.showModal(); (f.querySelector('input,textarea,select') || f.querySelector('.primary')).focus(); }
function align(how) {
  const L = els(); if (!L.length) return; const m = SIDE[view], W = PAGE[view]; if (view !== 'd') { L.forEach(e => bake(secOf(e.id), view)); draw(); }
  if (how === 'same' || how === 'dist') {
    const B = L.map(e => [e, absBox(e)]), a = bounds(L), horiz = a.w >= a.h;
    if (how === 'same') for (const [e, b] of B) horiz ? put(e, 'y', geo(e).y + a.y + a.h / 2 - b.y - b.h / 2) : put(e, 'x', a.x + a.w / 2 - b.w / 2);
    else { const p = horiz ? 'x' : 'y', s = horiz ? 'w' : 'h'; B.sort((q, w) => q[1][p] - w[1][p]); const gap = (a[s] - B.reduce((t, q) => t + q[1][s], 0)) / (B.length - 1); let c = a[p]; for (const [e, b] of B) { put(e, p, geo(e)[p] + c - b[p]); c += b[s] + gap; } }
  } else { const a = bounds(L), s = secOf(L[0].id), t = secTop(s), H = secH(s), dx = { l: m - a.x, cx: W / 2 - a.x - a.w / 2, r: W - m - a.x - a.w }[how], dy = { t: t - a.y, cy: t + H / 2 - a.y - a.h / 2, b: t + H - a.y - a.h }[how]; for (const e of L) { const g = geo(e), x = g.x, y = g.y; if (dx != null) put(e, 'x', x + dx); if (dy != null) put(e, 'y', y + dy); } }
  commit(); render();
}
function moveSec(id, d) { const i = P.sections.findIndex(s => s.id === id), j = i + d; if (j < 0 || j >= P.sections.length) return; const [s] = P.sections.splice(i, 1); P.sections.splice(j, 0, s); commit(); render(); }
function z(front) { for (const s of P.sections) { const a = s.els.filter(e => sel.includes(e.id)), b = s.els.filter(e => !sel.includes(e.id)); if (a.length) s.els = front ? [...b, ...a] : [...a, ...b]; } commit(); render(); }
const fileName = () => P.name.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'site';
async function saveText(name, text) { if (native) { const p = await call('saveText', { name, text }); if (p) toast('Сохранено'); } else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text])); a.download = name; a.click(); } }
const CMD = {
  undo: () => travel(undoS, redoS), redo: () => travel(redoS, undoS), zoomIn: () => setZoom(zoom * 1.2), zoomOut: () => setZoom(zoom / 1.2), zoomFit: () => fit(),
  theme: () => native?.postMessage({ cmd: 'theme', v: matchMedia('(prefers-color-scheme:dark)').matches ? 'light' : 'dark' }), light: () => native.postMessage({ cmd: 'theme', v: 'light' }), dark: () => native.postMessage({ cmd: 'theme', v: 'dark' }), auto: () => native.postMessage({ cmd: 'theme', v: 'auto' }),
  preview: () => Preview.html ? Preview.close() : Preview.open(), closePreview: () => Preview.close(), side: () => fit(() => document.body.classList.toggle('noside')),
  save: () => savePackage(false), saveAs: () => savePackage(true), copyPrompt: async () => { await call('clipboard', { text: ASK_CLAUDE }); toast('Запрос скопирован. Вставьте его в чат Claude вместе с ZIP.'); },
  open: async () => { const t = await call('open'); if (t) { CMD.openText(t); P.saved = hash(docText()); bar(); } }, openText: t => { try { load(JSON.parse(t)); autosave(); return true; } catch (e) { toast('Файл не открылся: ' + e.message, 9000); return false; } },
  new: () => ask('Начать новый проект?', '<p>Несохранённые изменения текущего проекта пропадут.</p>', 'Начать новый', () => { call('forget').catch(() => { }); load(newProject()); autosave(); }),
  selectAll: () => { const s = P.sections.find(q => q.id === (secSel || (sel[0] && secOf(sel[0]).id))) || centerSec(); if (s) { sel = s.els.filter(e => !e.locked && !isHid(e)).map(e => e.id); secSel = null; render(); } },
  copy: () => { clip = JSON.parse(JSON.stringify(els())); }, cut: () => { CMD.copy(); CMD.del(); },
  paste: () => { if (clip.length) { const m = addEls(clip); if (view === 'd') m.forEach((e, i) => { e.x = clip[i].x + 24; e.y = clip[i].y + 24; }); clip = JSON.parse(JSON.stringify(m)); commit(); render(); } },
  dup: () => { if (sel.length) { CMD.copy(); CMD.paste(); } else if (secSel) { const i = P.sections.findIndex(s => s.id === secSel), s = P.sections[i]; focusSec(addSection(JSON.parse(JSON.stringify({ ...s, anchor: '' })), s.name + ' копия', i + 1)); } },
  del: everywhere => {
    if (!sel.length && !secSel) return;
    if (view !== 'd' && scope[view] === 'here' && everywhere !== true) { // на планшете и телефоне удаление только прячет
      const list = sel.length ? els() : P.sections.filter(s => s.id === secSel), name = sel.length ? 'Элемент скрыт' : 'Блок скрыт';
      list.forEach(e => setShown(e, view, false)); sel = []; secSel = null; commit(); render(); return toast(`${name} только ${ON[view]}. Вернуть можно на вкладке «Слои».`, 4500);
    }
    if (sel.length) for (const s of P.sections) s.els = s.els.filter(e => !sel.includes(e.id)); else P.sections = P.sections.filter(s => s.id !== secSel); sel = []; secSel = null; commit(); render();
  },
  group: () => { const g = uid(); els().forEach(e => e.g = g); commit(); toast('Сгруппировано'); }, ungroup: () => { els().forEach(e => delete e.g); commit(); toast('Разгруппировано'); },
  front: () => z(true), back: () => z(false)
};
window.cmd = (n, a) => CMD[n]?.(a);
const ACT = {
  blank: () => focusSec(addSection({ h: 600, els: [] }, 'Блок')), upload: () => pick('.svg,.css,.json,.html,.woff,.woff2,.ttf,.otf,image/*,video/*', true, f => addFiles(f)), impreset: () => pick('.json,.html,.htm', true, f => addFiles(f)), expreset: exportPresets, mkpreset: mkPreset, play,
  replace: () => { const e = els()[0]; pick(e.type + '/*', false, f => addFiles(f, null, e)); }, 
  undiff: () => { for (const e of sel.length ? els() : P.sections.filter(s => s.id === secSel)) for (const k of diffs(e, view)) delete own(e, view)[k]; commit(); render(); },
  relayout: () => { const s = P.sections.find(q => q.id === secSel); s.els.forEach(e => { dropGeo(e, view); if (e.o?.[view]) delete e.o[view].hide; }); const o = own(s, view); delete o.h; delete o.baked; if (s.shot) Fit.apply([s], [view]); commit(); render(); },
  shelf: () => call('shelf', { q: $('#shelfq').value.trim() }), capture: () => capture($('#refurl').value), refshot: () => pick('image/*', true, async fs => { for (const f of fs) P.refs.unshift({ id: uid(), name: f.name, url: '', note: '', asset: addAsset({ name: f.name, kind: 'ref', mime: MIME[f.name.split('.').pop().toLowerCase()] || 'image/png', data: await toB64(f) }) }); commit(); render(); if (fs.length === 1) ACT.parts(P.refs[0]); }), parts: r => { const a = P.assets[r.asset]; if (a) SeeUI.open({ name: r.name, mime: a.mime, data: a.data, url: r.url, ref: r.id }); },
  split: r => split(r), accept: r => accept(r), trace: r => { trace = trace?.asset === r.asset ? null : { asset: r.asset, op: .4 }; render(); }, delref: r => { P.refs = P.refs.filter(q => q !== r); if (trace?.asset === r.asset) trace = null; commit(); render(); }
};
document.addEventListener('click', ev => {
  const b = ev.target.closest('button,[data-lsec],[data-lel],.as'); if (!b) return; const d = b.dataset;
  if (d.cmd) CMD[d.cmd](); else if (d.view) setView(d.view); else if (d.scope) { scope[view] = d.scope; inspector(); } else if (d.vis) { const e = els()[0] || P.sections.find(s => s.id === secSel); setShown(e, d.vis, !visibleOn(e, d.vis)); commit(); render(); } else if ('snap' in d) { snapOn = !!d.snap; bar(); } else if (d.tab) { tab = d.tab; if (Panes.shut('L')) Panes.toggle('L'); panel(); bar(); } 
  else if (d.start) { STARTERS[d.start].forEach(k => addSection(BLOCKS[k](), k)); fitMenu(); commit(); render(); }
  else if (d.el) addEls([ELEMENTS[d.el]()]); else if (d.block) { const i = P.sections.findIndex(s => s.id === secSel), at = d.at ? +d.at : i < 0 ? undefined : i + 1; closePop(); focusSec(addSection(BLOCKS[d.block](), d.block, at)); }
  else if (d.preset) { closePop(); usePreset(P.presets[d.preset], d.at ? +d.at : null); } else if (d.delpreset) { P.presets.splice(d.delpreset, 1); commit(); panel(); }
  else if (d.delasset) { if (all().some(e => [e.asset, over(e, 'd').asset, over(e, 't').asset, over(e, 'm').asset].includes(d.delasset))) toast('Файл используется на сайте. Сначала уберите его с холста.'); else { delete P.assets[d.delasset]; autosave(); panel(); } }
  else if (d.asset) { if (placeable(d.asset)) addEls([assetEl(d.asset)]); }
  else if (d.anim) { if (!sel.length) return toast('Сначала выберите элемент на холсте'); els().forEach(e => { put(e, 'an', d.anim); if (!eff(e, view).at) put(e, 'at', 'scroll'); }); commit(); render(); play(); }
  else if (d.delanim) { P.anims = P.anims.filter(a => a.name !== d.delanim); all().forEach(e => { if (e.an === d.delanim) delete e.an; for (const v of ['t', 'm']) if (over(e, v).an === d.delanim) e.o[v].an = ''; }); commit(); render(); }
  else if (d.al) align(d.al); else if (d.sw) { if (d.sw.startsWith('S.')) putSec(P.sections.find(s => s.id === secSel), d.sw.slice(2), d.v); else els().forEach(e => put(e, d.sw, d.v)); commit(); render(); }
  else if (d.theme) { const T = THEMES[d.theme]; P.theme = { ...T, ...(P.theme.dark ? { dark: T.ink, second: T.accent } : {}) }; commit(); render(); } else if (d.secup) moveSec(d.secup, -1); else if (d.secdn) moveSec(d.secdn, 1);
  else if (d.lock) { const e = all().find(q => q.id === d.lock); e.locked = !e.locked; commit(); render(); } else if (d.eye) { const e = all().find(q => q.id === d.eye) || P.sections.find(q => q.id === d.eye); setShown(e, view, secOf(e.id) ? isHid(e) : secHid(e)); commit(); render(); }
  else if (d.lsec) { sel = []; secSel = d.lsec; render(); } else if (d.lel) { sel = ev.shiftKey ? [...new Set([...sel, d.lel])] : [d.lel]; secSel = null; render(); }
  else if (d.act) { const r = P.refs.find(q => q.id === b.closest('[data-ref]')?.dataset.ref); ACT[d.act](r); }
});
$('#pname').addEventListener('input', e => { P.name = e.target.value; }); $('#pname').addEventListener('change', commit);
$('#panel').addEventListener('input', e => { if (e.target.id === 'traceop') { trace.op = +e.target.value; $('#trace').style.opacity = trace.op; } const n = e.target.dataset.refnote; if (n) P.refs.find(r => r.id === n).note = e.target.value; });
$('#panel').addEventListener('change', commit); $('#panel').addEventListener('keydown', e => { if (e.target.id === 'refurl' && e.key === 'Enter') ACT.capture(); });

// Переключение устройства: остаёмся на том же блоке страницы.
function setView(v) {
  if (Preview.html) return Preview.show(v); const y = viewEl.scrollTop / zoom, s = P.sections.length && view !== v ? P.sections.find(q => y < secTop(q) + secH(q)) : null, part = s ? (y - secTop(s)) / (secH(s) || 1) : 0;
  view = v; render(); fit(); if (s) viewEl.scrollTop = (secTop(s) + part * secH(s)) * zoom;
}
// ——— Мышь ———
const toPage = ev => { const r = stage.getBoundingClientRect(); return { x: (ev.clientX - r.left) / zoom, y: (ev.clientY - r.top) / zoom }; };
function snapLines(skip) {
  const W = PAGE[view], m = SIDE[view], X = [[W / 2, 5, 'a'], [0, 1, 'e'], [W, 1, 'e'], [m, 1, 'e'], [W - m, 1, 'e']], Y = [], r = viewEl.getBoundingClientRect(), s0 = stage.getBoundingClientRect(), a = (r.top - s0.top) / zoom, b = (r.bottom - s0.top) / zoom;
  for (const s of P.sections) { const t = secTop(s), h = secH(s); if (!h || t + h < a || t > b) continue; Y.push([t, 1, 'e'], [t + h, 1, 'e'], [t + h / 2, 3, 'a']); for (const e of s.els) if (!skip.includes(e.id) && !isHid(e)) { const q = absBox(e); X.push([q.x, 0, 'e'], [q.x + q.w, 0, 'e'], [q.x + q.w / 2, 0, 'c']); Y.push([q.y, 0, 'e'], [q.y + q.h, 0, 'e'], [q.y + q.h / 2, 0, 'c']); } }
  return { X, Y };
}
function best(lines, pts) { const T = 7 / zoom; let r = null; for (const [l, pr, kind] of lines) for (const [p, k] of pts) { if (kind !== 'a' && kind !== k) continue; const d = l - p, bias = kind === 'a' && k === 'e' ? 0 : pr; if (Math.abs(d) <= T + bias && (!r || Math.abs(d) - bias < r.s)) r = { d, l, s: Math.abs(d) - bias }; } return r; }
const guide = (x, y) => (x ? `<div class="gd" style="left:${x.l}px;top:0;width:${1 / zoom}px;height:${page.offsetHeight}px"></div>` : '') + (y ? `<div class="gd" style="top:${y.l}px;left:0;height:${1 / zoom}px;width:100%"></div>` : '');
let editing = null;
stage.addEventListener('pointerdown', ev => {
  if (ev.button || ev.target.closest('.empty') || ev.target.isContentEditable) return; endEdit(); document.activeElement?.blur?.();
  const p0 = toPage(ev), hd = ev.target.dataset.hd, sr = ev.target.dataset.sr, n = ev.target.closest('.e');
  if (hd) return dragResize(ev, hd, p0);
  if (sr) { const s = P.sections.find(q => q.id === sr), h0 = secH(s); return track(ev, e => { const h = Math.max(20, Math.round(h0 + toPage(e).y - p0.y)); putSec(s, 'h', h); draw(); }); }
  if (n) {
    const id = n.dataset.id, e = all().find(q => q.id === id), grp = e.g ? all().filter(q => q.g === e.g).map(q => q.id) : [id];
    if (ev.shiftKey) sel = sel.includes(id) ? sel.filter(i => !grp.includes(i)) : [...new Set([...sel, ...grp])]; else if (!sel.includes(id)) sel = grp;
    secSel = null; if (view !== 'd') draw(); else overlay(); inspector(); if (tab === 'layers') panel(); if (sel.includes(id)) dragMove(ev, p0); return;
  }
  const sEl = ev.target.closest('.s'), old = ev.shiftKey ? [...sel] : []; sel = old; secSel = sEl && !old.length ? sEl.dataset.sec : null; render();
  track(ev, e => { const p = toPage(e), b = { x: Math.min(p.x, p0.x), y: Math.min(p.y, p0.y), w: Math.abs(p.x - p0.x), h: Math.abs(p.y - p0.y) }; const hit = all().filter(q => !q.locked && !isHid(q) && !secHid(secOf(q.id))).filter(q => { const a = absBox(q); return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y && !(a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h); }).map(q => q.id); sel = [...new Set([...old, ...hit])]; secSel = null; page.querySelector('.s.sel')?.classList.remove('sel'); overlay(`<div class="mq" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"></div>`); });
});
function track(ev, move, done) {
  let on = false; const id = ev.pointerId, mv = e => { if (e.pointerId !== id) return; if (!on && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 3) return; on = true; move(e); };
  const up = e => { if (e.pointerId !== id) return; removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); if (on) { done?.(e); commit(); render(); } };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function paintSel() { for (const e of els()) { const n = page.querySelector(`[data-id="${e.id}"]`), g = geo(e); if (n) { n.style.left = px(g.x); n.style.top = px(g.y); n.style.width = px(g.w); if (e.type !== 'text') n.style.height = px(g.h); } } }
function setGeo(e, o) { for (const k in o) { put(e, k, r1(o[k])); if (view !== 'd') geo(e)[k] = r1(o[k]); } }
function dragMove(ev, p0) {
  const L = els().filter(e => !e.locked); if (!L.length) return; let ready = view === 'd'; const st = L.map(e => ({ e, x: geo(e).x, y: geo(e).y })), b0 = bounds(L), lines = snapLines(sel);
  track(ev, e => {
    if (!ready) { ready = true; for (const q of L) bake(secOf(q.id), view); draw(); }
    const p = toPage(e); let dx = p.x - p0.x, dy = p.y - p0.y, gx, gy; if (e.shiftKey) Math.abs(dx) > Math.abs(dy) ? dy = 0 : dx = 0;
    if (snapOn !== e.metaKey) { const x = b0.x + dx, y = b0.y + dy; gx = best(lines.X, [[x + b0.w / 2, 'c'], [x, 'e'], [x + b0.w, 'e']]); gy = best(lines.Y, [[y + b0.h / 2, 'c'], [y, 'e'], [y + b0.h, 'e']]); if (gx) dx += gx.d; if (gy) dy += gy.d; }
    for (const s of st) setGeo(s.e, { x: s.x + dx, y: s.y + dy }); paintSel(); overlay(guide(gx, gy) + `<div class="tag" style="left:${b0.x + dx}px;top:${b0.y + dy + b0.h + 6 / zoom}px">${Math.round(b0.x + dx)} × ${Math.round(b0.y + dy - secTop(secOf(L[0].id)))}</div>`);
  }, () => {
    if (view !== 'd') { // блок у элемента общий для всех устройств; если вышли за низ, блок подрастает
      for (const e of L) { const s = secOf(e.id), g = geo(e), end = Math.round(g.y + g.h + 20); if (end > secH(s)) { putSec(s, 'h', end); lay[s.id].h = end; } } return;
    }
    const b = bounds(L), c = b.y + b.h / 2, to = P.sections.find(s => c < secTop(s) + s.h) || P.sections.at(-1);
    for (const e of L) { const from = secOf(e.id); if (from !== to) { e.y = r1(e.y + secTop(from) - secTop(to)); from.els = from.els.filter(q => q !== e); to.els.push(e); dropGeo(e); } }
  });
}
function dragResize(ev, hd, p0) {
  if (view !== 'd') { bake(secOf(sel[0]), view); draw(); }
  const e = els()[0], g0 = { ...geo(e) }, t = secTop(secOf(e.id)), lines = snapLines([e.id]), ratio = g0.w / g0.h;
  track(ev, m => {
    const p = toPage(m); let l = g0.x, r = g0.x + g0.w, a = g0.y, b = g0.y + g0.h, gx, gy; const dx = p.x - p0.x, dy = p.y - p0.y, sn = snapOn !== m.metaKey;
    if (hd.includes('w')) { l += dx; if (sn && (gx = best(lines.X, [[l, 'e']]))) l += gx.d; l = Math.min(l, r - 4); } if (hd.includes('e')) { r += dx; if (sn && (gx = best(lines.X, [[r, 'e']]))) r += gx.d; r = Math.max(r, l + 4); }
    if (hd.includes('n')) { a += dy; if (sn && (gy = best(lines.Y, [[a + t, 'e']]))) a += gy.d; a = Math.min(a, b - 2); } if (hd.includes('s')) { b += dy; if (sn && (gy = best(lines.Y, [[b + t, 'e']]))) b += gy.d; b = Math.max(b, a + 2); }
    if (m.shiftKey && hd.length === 2) { const h = (r - l) / ratio; hd.includes('n') ? a = b - h : b = a + h; gy = null; }
    setGeo(e, { x: l, y: a, w: r - l, h: b - a }); if (e.type === 'text') { if (view !== 'd') geo(e).h = textHeight(eff(e, view), geo(e)); else fitText(e); } paintSel(); overlay(guide(gx, gy));
  });
}
// Правка текста прямо на холсте
stage.addEventListener('dblclick', ev => {
  const n = ev.target.closest('.e'); if (!n) return; const e = all().find(q => q.id === n.dataset.id); sel = [e.id]; secSel = null; overlay(); inspector();
  if (e.type === 'image' || e.type === 'video') return ACT.replace(); if (e.type !== 'text' && e.type !== 'button') return;
  const t = e.type === 'text' ? n.querySelector('.i') : n.querySelector('.i span'); t.contentEditable = 'plaintext-only'; t.focus(); getSelection().selectAllChildren(t); editing = { e, t };
  t.oninput = () => { put(e, 'text', t.innerText.replace(/\n$/, '')); fitText(e); if (view !== 'd') lay[secOf(e.id).id] = layout(secOf(e.id), view); overlay(); }; t.onblur = endEdit; t.onkeydown = k => { if (k.key === 'Escape') t.blur(); k.stopPropagation(); };
});
function endEdit() { if (!editing) return; const { t } = editing; editing = null; t.onblur = null; t.contentEditable = 'false'; commit(); render(); }
viewEl.addEventListener('wheel', ev => { if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); setZoom(zoom * Math.exp(-ev.deltaY * .01), ev); } }, { passive: false });
// Перетаскивание файлов из Finder и из панели
document.addEventListener('dragstart', ev => { const a = ev.target.closest?.('.as'); if (a) ev.dataTransfer.setData('text/x-asset', a.dataset.asset); else ev.preventDefault(); });
document.addEventListener('dragover', ev => ev.preventDefault());
document.addEventListener('drop', ev => {
  ev.preventDefault(); const onStage = ev.target.closest?.('#view'), pt = onStage && P.sections.length ? toPage(ev) : onStage ? { x: PAGE.d / 2, y: 320 } : null, id = ev.dataTransfer.getData('text/x-asset');
  if (ev.dataTransfer.getData('text/plain') === 'sitebuilder-shelf') return call('shelfDrop', P.sections.length && pt ? { y: pt.y } : {});
  const n = ev.target.closest?.('.e'), hit = n && all().find(e => e.id === n.dataset.id), target = hit && ['image', 'video'].includes(hit.type) && !eff(hit, view).asset ? hit : null;
  if (P.assets[id]) { if (!placeable(id)) return; if (target && P.assets[id].kind === target.type) { put(target, 'asset', id); commit(); render(); } else if (pt) addEls([assetEl(id)], pt); } else if (ev.dataTransfer.files.length) addFiles([...ev.dataTransfer.files], pt, target);
});
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && !$('#pv').hidden && !$('#dlg').open) return CMD.closePreview(); if (typing() || $('#dlg').open || !$('#pv').hidden) return; const c = ev.metaKey || ev.ctrlKey, k = ev.key;
  if (c && !native) { const n = { KeyZ: ev.shiftKey ? 'redo' : 'undo', KeyC: 'copy', KeyV: 'paste', KeyX: 'cut', KeyD: 'dup', KeyA: 'selectAll', KeyS: 'save', KeyG: ev.shiftKey ? 'ungroup' : 'group' }[ev.code]; if (n) { ev.preventDefault(); CMD[n](); } return; }
  if (c) return; if (k === 'Backspace' || k === 'Delete') { ev.preventDefault(); return CMD.del(ev.shiftKey); } if (k === 'Escape') { sel = []; secSel = null; return render(); }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k]; if (d && sel.length && !/BUTTON|INPUT/.test(document.activeElement.tagName)) { ev.preventDefault(); const s = ev.shiftKey ? 10 : 1; for (const e of els()) { const g = geo(e), x = g.x, y = g.y; if (d[0]) put(e, 'x', x + d[0] * s); if (d[1]) put(e, 'y', y + d[1] * s); } commit(); render(); }
});
$('#theme').innerHTML = `<span class="to-dark">${icon('moon')}Тёмная</span><span class="to-light">${icon('sun')}Светлая</span>`; $('#base').textContent = BASE_CSS; document.querySelectorAll('[data-ico]').forEach(b => b.insertAdjacentHTML('afterbegin', icon(b.dataset.ico))); render(); fit(); lastSnap = docText();
// loaded разрешает записывать автосохранение: до него в P лежит пустой проект.
// Ждём все части программы: ответ приходит быстро, и раньше проект иногда открывался до загрузки make.js.
// Не открылся: native откладывает файл в сторону, чтобы автосохранение его не затёрло.
if (native) addEventListener('DOMContentLoaded', () => call('ready').then(async t => { const bad = !!t && !CMD.openText(t); await call('loaded', { bad }); window.loaded = true; }));
