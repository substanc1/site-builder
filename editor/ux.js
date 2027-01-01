// Подсказки и быстрые действия: подсветка, панель блока, «+» между блоками, меню, проверка.
'use strict';

// ——— Подсветка и панель блока ———
const hov = $('#hov');
let hot = { el: null, sec: null }, drag = false;
const hotSec = () => P.sections.find(s => s.id === hot.sec && !secHid(s)) || P.sections.find(s => s.id === secSel && !secHid(s));
const nameOf = e => e.name || e.text?.split('\n')[0].slice(0, 40) || kindOf(e);
function drawHov() {
  if (drag || editing || !P.sections.length) { hov.innerHTML = ''; return; }
  const e = hot.el && !sel.includes(hot.el) && all().find(q => q.id === hot.el), s = hotSec(); let h = '';
  if (e && !isHid(e)) { const b = absBox(e); h += `<div class="hv" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px"><span>${esc(kindOf(eff(e, view)))}</span></div>`; }
  if (s) {
    const t = secTop(s), i = P.sections.indexOf(s), last = i === P.sections.length - 1;
    h += `<div class="plus" style="top:${t}px"><button data-plus="${i}" title="Добавить блок сюда" aria-label="Добавить блок выше">${icon('plus')}</button></div><div class="plus" style="top:${t + secH(s)}px"><button data-plus="${i + 1}" title="Добавить блок сюда" aria-label="Добавить блок ниже">${icon('plus')}</button></div>
      <div class="sbar" style="top:${t}px"><b>${esc(s.name)}</b><button data-sact="up" title="Поднять блок" ${i ? '' : 'disabled'}>${icon('up')}</button><button data-sact="down" title="Опустить блок" ${last ? 'disabled' : ''}>${icon('down')}</button><button data-sact="dup" title="Дублировать блок">${icon('copy')}</button><button data-sact="hide" title="Скрыть блок ${ON[view]}">${icon('eyeoff')}</button><button data-sact="more" title="Другие действия">${icon('more')}</button></div>`;
  }
  hov.innerHTML = h; hov.dataset.sec = s?.id || '';
}
viewEl.addEventListener('pointermove', ev => {
  if (ev.buttons || editing || ev.target.closest('#hov')) return;
  const p = toPage(ev), el = ev.target.closest('.e')?.dataset.id || null, s = p.y >= 0 && P.sections.find(q => p.y < secTop(q) + secH(q)), sec = s?.id || (p.y < 0 ? P.sections[0]?.id : null) || null;
  if (el === hot.el && sec === hot.sec) return; hot = { el, sec }; drawHov();
});
viewEl.addEventListener('pointerleave', () => { hot = { el: null, sec: null }; drawHov(); });
stage.addEventListener('pointerdown', ev => { if (!ev.target.closest('#hov')) { closePop(); drag = true; drawHov(); } }, true);
addEventListener('pointerup', () => { if (drag) { drag = false; setTimeout(drawHov); } }); addEventListener('pointercancel', () => { drag = false; });
new MutationObserver(drawHov).observe(ov, { childList: true }); // выделение и размеры меняются вместе с рамками

// ——— Всплывающие окна: библиотека и меню ———
function pop(html, x, y, cls = '') {
  closePop(); const d = document.createElement('div'); d.className = 'pop ' + cls; d.innerHTML = html; document.body.append(d);
  const r = d.getBoundingClientRect(); d.style.left = clamp(x, 8, innerWidth - r.width - 8) + 'px'; d.style.top = clamp(y, 8, Math.max(8, innerHeight - r.height - 8)) + 'px';
  d.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); return d;
}
function closePop() { document.querySelector('.pop')?.remove(); }
addEventListener('pointerdown', ev => { if (!ev.target.closest('.pop,[data-plus],[data-sact=more]')) closePop(); }, true);
viewEl.addEventListener('scroll', closePop, { passive: true }); addEventListener('blur', closePop);
document.addEventListener('keydown', ev => {
  const p = document.querySelector('.pop'); if (!p) return; const L = [...p.querySelectorAll('button:not(:disabled)')], i = L.indexOf(document.activeElement);
  if (ev.key === 'Escape') { closePop(); ev.stopImmediatePropagation(); } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') { ev.preventDefault(); ev.stopImmediatePropagation(); L[(i + (ev.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length]?.focus(); }
}, true);
function openLib(at, x, y) {
  const L = Object.keys(BLOCKS), where = at ? `после «${esc(P.sections[at - 1].name)}»` : 'в начало страницы';
  pop(`<h4>Добавить блок ${where}</h4><div class="lib">${L.map(k => `<button class="card" data-block="${k}" data-at="${at}">${thumb(BLOCKS[k](), 190)}<span class="cap">${k}</span></button>`).join('')}${P.presets.map((q, i) => q.section ? `<button class="card" data-preset="${i}" data-at="${at}">${thumb(q.section, 190)}<span class="cap">${esc(q.name)}</span></button>` : '').join('')}</div><button data-blank="${at}" class="wide">${icon('plus')}<span>Пустой блок</span></button>`, x, y, 'libpop');
}
const only = () => view !== 'd' && scope[view] === 'here';
let styleClip = null;
const LOOK = ['size', 'weight', 'lh', 'ls', 'color', 'bg', 'radius', 'bw', 'bc', 'shadow', 'op', 'align', 'font'];
function openMenu(x, y) {
  const one = sel.length === 1, s = P.sections.find(q => q.id === secSel), any = sel.length || s, L = [];
  const add = (label, key, act, on = true) => L.push(`<button data-menu="${act}" ${on ? '' : 'disabled'}><span>${label}</span><kbd>${key}</kbd></button>`), sep = () => L.push('<hr>');
  if (sel.length) {
    add('Копировать', '⌘C', 'copy'); add('Вставить', '⌘V', 'paste', clip.length); add('Дублировать', '⌘D', 'dup'); sep();
    add('Копировать вид', '', 'takeStyle', one); add('Применить вид', '', 'giveStyle', !!styleClip); sep();
    add('На передний план', '', 'front'); add('На задний план', '', 'back'); if (!one) add('Сгруппировать', '⌘G', 'group'); else if (els()[0].g) add('Разгруппировать', '⇧⌘G', 'ungroup'); add(els()[0].locked ? 'Открепить' : 'Закрепить на месте', '', 'lock'); sep();
    if (view !== 'd') add('Сделать как на компьютере', '', 'undiffAll', els().some(e => e.o?.[view]));
  } else if (s) { add('Поднять', '', 'up', P.sections[0] !== s); add('Опустить', '', 'down', P.sections.at(-1) !== s); add('Дублировать', '⌘D', 'dup'); add('Вставить сюда', '⌘V', 'paste', clip.length); sep(); if (view !== 'd' && over(s, view).baked) add('Расставить элементы заново', '', 'relayout'); }
  if (any) { if (one || s) add('Заметка для Claude', '', 'note'); add('Сохранить как пресет', '', 'mkpreset'); sep(); add(`Скрыть ${ON[view]}`, only() ? '⌫' : '', 'hideHere'); add('Удалить со всех устройств', only() ? '⇧⌫' : '⌫', 'delAll'); }
  else { add('Вставить', '⌘V', 'paste', clip.length); add('Просмотр сайта', '⌘P', 'preview', P.sections.length); }
  pop(L.join(''), x, y, 'menu');
}
const MENU = {
  copy: CMD.copy, paste: CMD.paste, dup: CMD.dup, front: CMD.front, back: CMD.back, group: CMD.group, ungroup: CMD.ungroup, preview: CMD.preview, mkpreset: mkPreset, relayout: ACT.relayout,
  up: () => moveSec(secSel, -1), down: () => moveSec(secSel, 1), delAll: () => CMD.del(true), hideHere: () => { for (const e of sel.length ? els() : P.sections.filter(s => s.id === secSel)) setShown(e, view, false); sel = []; secSel = null; commit(); render(); toast(`Скрыто ${ON[view]}. Вернуть можно на вкладке «Слои».`); },
  lock: () => { const on = !els()[0].locked; els().forEach(e => { e.locked = on; }); commit(); render(); },
  takeStyle: () => { const b = els()[0], e = eff(b, view); styleClip = { type: e.type, v: Object.fromEntries(LOOK.map(k => [k, k === 'size' ? geo(b).size ?? e.size : e[k]])) }; toast('Вид скопирован. Выберите другой элемент и нажмите «Применить вид».'); },
  giveStyle: () => { for (const e of els()) for (const k of LOOK) { const v = styleClip.v[k], t = ['size', 'weight', 'lh', 'ls', 'align', 'font', 'color']; if (t.includes(k) && (!['text', 'button', 'form'].includes(e.type) || !['text', 'button', 'form'].includes(styleClip.type))) continue; if (v !== undefined || e[k] !== undefined) put(e, k, v ?? DEF[k] ?? (typeof e[k] === 'number' ? 0 : '')); } els().forEach(fitText); commit(); render(); },
  undiffAll: () => { for (const e of els()) for (const k of Object.keys(e.o?.[view] || {})) if (!LOCAL.includes(k)) delete e.o[view][k]; commit(); render(); },
  note: () => { openG.note = true; inspector(); const t = $('#right [data-k=note],#right [data-k="S.note"]'); t?.focus(); t?.scrollIntoView({ block: 'center' }); }
};
stage.addEventListener('contextmenu', ev => {
  ev.preventDefault(); if (ev.target.closest('.empty') || editing) return; const n = ev.target.closest('.e'), s = ev.target.closest('.s');
  if (n) { if (!sel.includes(n.dataset.id)) { const e = all().find(q => q.id === n.dataset.id); sel = e.g ? all().filter(q => q.g === e.g).map(q => q.id) : [e.id]; secSel = null; render(); } } else { sel = []; secSel = s?.dataset.sec || null; render(); }
  openMenu(ev.clientX, ev.clientY);
});

// ——— Проверка перед сохранением ———
function checks() {
  const out = [], add = (kind, text, e, s, v) => out.push({ kind, text, id: e?.id || s?.id, v: v || 'd' }), anchors = new Set(P.sections.flatMap((s, i) => [secAnchor(s, i), 'b-' + s.id]));
  const stock = new Set([...Object.values(BLOCKS).flatMap(f => f().els), ...Object.values(ELEMENTS).map(f => f())].map(e => e.text).filter(t => t && !NEUTRAL.includes(t)));
  let h1 = 0;
  for (const s of P.sections) {
    const maps = mapsOf(s);
    if (!s.els.length) add('Пустые блоки', s.name, null, s);
    for (const e of s.els) {
      const on = seenOn(s, e, maps), v0 = on[0], t = `${s.name}: ${nameOf(e)}`;
      if (!on.length) { if (!over(s, 'd').hide) add('Нигде не видно', t, e, s); continue; }
      if (e.type === 'text' && autoTag(e) === 'h1') h1++;
      if (stock.has(e.text)) add('Текст из заготовки', t, e, s, v0);
      if (['image', 'video'].includes(e.type)) { const q = on.find(v => !P.assets[eff(e, v).asset]); if (q) add('Нет картинки', `${s.name}: ${e.type === 'video' ? 'видео' : 'картинка'} ${Math.round(e.w)} × ${Math.round(e.h)}`, e, s, q); else if (e.type === 'image' && !e.alt && !(e.w < 90 && e.h < 90 && P.assets[e.asset]?.mime === MIME.svg)) add('Нет описания картинки', t, e, s, v0); }
      if (e.type === 'button' && !e.link) add('Кнопка никуда не ведёт', t, e, s, v0);
      if (/^#./.test(e.link || '') && !anchors.has(e.link.slice(1))) add('Ссылка на несуществующий блок', `${t} → ${e.link}`, e, s, v0);
      if (e.type === 'form') add('Куда слать заявки?', `${s.name}: напишите в заметке для Claude`, e.note || s.note || P.admin.notes ? null : e, s, v0), e.note || s.note || P.admin.notes ? out.pop() : 0;
      if (['text', 'button'].includes(e.type) && !e.ctl) for (const v of on) { const k = pale(e, v, maps[v].map[e.id].size ?? 18, behind(s, e, v, maps[v].map)); if (k) { add('Бледный текст', `${VIEWS[v]}. ${t}: контраст ${k.toFixed(1)}, нужно ${(maps[v].map[e.id].size ?? 18) >= 24 ? 3 : 4.5}`, e, s, v); break; } }
      if (!s.src) for (const v of on) { // блоки из макетов заходят за края намеренно
        const g = maps[v].map[e.id];
        if (!bleeds(g, v) && (g.x < -2 || g.x + g.w > PAGE[v] + 2)) add('Выходит за край экрана', `${VIEWS[v]}. ${t}`, e, s, v);
        else if (g.y + g.h > maps[v].h + 2 || g.y < -2) add('Выходит за край блока', `${VIEWS[v]}. ${t}`, e, s, v);
        if (v !== 'd' && e.type === 'text' && (g.size ?? 18) < 12) add('Слишком мелкий текст', `${VIEWS[v]}. ${t}: ${r1(g.size)}`, e, s, v);
      }
    }
    for (const v of DEV) { // тексты и кнопки, которые налезли друг на друга
      if (over(s, v).hide || s.src) continue; const L = s.els.filter(e => ['text', 'button', 'form'].includes(e.type) && !maps[v].map[e.id].hide), g = e => maps[v].map[e.id];
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = g(L[i]), b = g(L[j]), w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (w > 6 && h > 6) add('Налезают друг на друга', `${VIEWS[v]}. ${s.name}: ${nameOf(L[i])} и ${nameOf(L[j])}`, L[j], s, v); }
    }
  }
  if (P.sections.length && h1 !== 1) out.push({ kind: h1 ? 'Несколько главных заголовков' : 'Нет главного заголовка', text: h1 ? 'Оставьте роль «Главный заголовок» только одному' : 'Дайте одному заголовку роль «Главный заголовок»', id: (all().find(e => h1 ? e.tag === 'h1' : e.type === 'text' && e.size >= 34) || {}).id, v: 'd' });
  return out;
}
// Сплошной цвет под надписью. Фото, градиент и полупрозрачное не оцениваем: там решает глаз.
function behind(s, e, v, map) {
  if (e.type === 'button' && eff(e, v).bg) { const c = color(eff(e, v).bg); return HEX6.test(c) ? c : ''; }
  const g = map[e.id], x = g.x + g.w / 2, y = g.y + g.h / 2, solid = q => { const c = color(q.bg); return HEX6.test(c) && num(q.op, 100) > 90 ? c : ''; };
  for (let j = s.els.indexOf(e) - 1; j >= 0; j--) { const b = s.els[j], q = eff(b, v), r = map[b.id]; if (b.hidden || r.hide || x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue; if (['image', 'video', 'html'].includes(b.type)) return ''; if (b.type === 'box' && q.bg && q.bg !== 'transparent') return solid(q); }
  return solid(eff(s, v));
}
const pale = (e, v, size, bg) => { const c = color(eff(e, v).color || '@ink'); if (!HEX6.test(c) || !HEX6.test(bg)) return 0; const [a, b] = [XD.lum(c), XD.lum(bg)].sort((p, q) => q - p), k = (a + .05) / (b + .05); return k < (size >= 24 || size >= 18.6 && num(e.weight, 400) >= 700 ? 3 : 4.4) ? k : 0; };
const HARD = ['Налезают друг на друга', 'Выходит за край экрана', 'Выходит за край блока', 'Ссылка на несуществующий блок', 'Нет картинки', 'Слишком мелкий текст'];
function checkHtml() {
  if (!P.sections.length) return '<p class="hint">Здесь появится список того, что стоит поправить перед сохранением.</p>';
  const L = checks(), kinds = [...new Set(L.map(c => c.kind))].sort((a, b) => HARD.includes(b) - HARD.includes(a));
  if (!L.length) return `<div class="fine">${icon('check')}<b>Всё в порядке</b><p class="hint">Проверены тексты, картинки, ссылки и все три экрана.</p></div>`;
  return `<p class="hint">Нажмите на строку, и программа покажет это место. Сохранять можно и так: список попадёт в задание для Claude.</p>` + kinds.map(k => { const G = L.filter(c => c.kind === k); return `<details class="ck${HARD.includes(k) ? ' hard' : ''}" ${G.length < 6 || HARD.includes(k) ? 'open' : ''}><summary><span>${k}</span><small>${G.length}</small></summary>${G.map(c => `<button data-jump="${c.id || ''}" data-v="${c.v}">${esc(c.text)}</button>`).join('')}</details>`; }).join('');
}
let badgeT; const drawBar = bar;
bar = function () { drawBar(); clearTimeout(badgeT); badgeT = setTimeout(() => { const n = P.sections.length ? checks().filter(c => c.kind !== 'Текст из заготовки').length : 0, b = $('#badge'); b.textContent = n > 99 ? '99+' : n; b.hidden = !n; }, 400); };
function jump(id, v) {
  const e = all().find(q => q.id === id), s = e ? secOf(id) : P.sections.find(q => q.id === id); if (!s) return;
  if (v && v !== view) setView(v); sel = e ? [id] : []; secSel = e ? null : id; render();
  const b = e && !secHid(s) ? absBox(e) : { y: secTop(s), h: secH(s) }; viewEl.scrollTo({ top: Math.max(0, (b.y + b.h / 2) * zoom - viewEl.clientHeight / 2 + 44), behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
}

// ——— Клавиши ———
CMD.keys = () => ask('Как быстрее работать', `<div class="keys">${[['Двойной клик', 'править текст или заменить картинку'], ['Правая кнопка', 'все действия с элементом'], ['Стрелки', 'сдвинуть на 1 px, с ⇧ на 10'], ['⌘ при перетаскивании', 'на время выключить или включить прилипание'], ['⇧ и клик', 'выделить несколько'], ['1, 2, 3', 'компьютер, планшет, телефон'], ['⇧1 и ⇧2', 'весь сайт по ширине, крупно выделенное'], ['Пробел и мышь', 'двигать лист, как рукой'], ['⌫', 'удалить, на планшете и телефоне скрыть'], ['⌘Z, ⇧⌘Z', 'отменить, вернуть'], ['⌘D', 'дублировать'], ['⌘P', 'просмотр'], ['⌘[ и ⌘]', 'свернуть левую и правую панель'], ['⌘S', 'сохранить ZIP']].map(([k, t]) => `<kbd>${k}</kbd><span>${t}</span>`).join('')}</div>`, 'Понятно', () => { });
CMD.resetDevice = () => { const v = view; if (v === 'd') return; ask(`Сбросить правки ${ON[v]}?`, `<p>Все места, размеры, цвета и скрытые элементы ${ON[v]} вернутся к автоматическому виду. Другие устройства не изменятся. Отменить можно через ⌘Z.</p>`, 'Сбросить', () => { for (const s of P.sections) { if (s.o) delete s.o[v]; for (const e of s.els) if (e.o) delete e.o[v]; } commit(); render(); toast(`Правки ${ON[v]} сброшены`); }); };
document.addEventListener('keydown', ev => {
  if (typing() || $('#dlg').open || !$('#pv').hidden || ev.metaKey || ev.ctrlKey || ev.altKey || document.querySelector('.pop')) return;
  if (ev.shiftKey && ev.code === 'Digit1') return fit(), bar(); if (ev.shiftKey && ev.code === 'Digit2') return zoomTo();
  const v = { Digit1: 'd', Digit2: 't', Digit3: 'm' }[ev.code]; if (v) setView(v); else if (ev.key === '?') CMD.keys();
});

document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.plus) { ev.stopPropagation(); openLib(+d.plus, ev.clientX - 210, ev.clientY + 14); }
  else if (d.blank) { closePop(); focusSec(addSection({ h: 600, els: [] }, 'Блок', +d.blank)); }
  else if (d.jump != null) jump(d.jump, d.v);
  else if (d.menu) { closePop(); MENU[d.menu](); }
  else if (d.reset) { ev.preventDefault(); const k = d.reset.replace('S.', ''), e = els()[0] || P.sections.find(s => s.id === secSel); delete e.o[view][k]; if (k === 'fx') delete e.o[view].fy; commit(); render(); }
  else if (d.sact) { const id = hov.dataset.sec; sel = []; secSel = id; if (d.sact === 'more') { render(); return openMenu(ev.clientX, ev.clientY); } ({ up: MENU.up, down: MENU.down, dup: CMD.dup, hide: MENU.hideHere })[d.sact](); }
});
// Точка кадра на картинке
$('#right').addEventListener('pointerdown', ev => {
  const f = ev.target.closest('.focal'); if (!f) return; ev.preventDefault(); const dot = f.querySelector('i');
  const mv = e => { const r = f.querySelector('img').getBoundingClientRect(), x = Math.round(clamp((e.clientX - r.left) / r.width * 100, 0, 100)), y = Math.round(clamp((e.clientY - r.top) / r.height * 100, 0, 100)); dot.style.left = x + '%'; dot.style.top = y + '%'; for (const q of els()) { put(q, 'fx', x); put(q, 'fy', y); } draw(); };
  mv(ev); f.setPointerCapture(ev.pointerId); f.onpointermove = mv; f.onpointerup = f.onpointercancel = () => { f.onpointermove = f.onpointerup = f.onpointercancel = null; commit(); inspector(); };
});
bar();

// ——— Боковые панели: ширина и сворачивание, всё запоминается ———
const Panes = (() => {
  const LIM = { L: { min: 304, max: 620, def: 324, off: 62 }, R: { min: 264, max: 520, def: 268, off: 0 } }, MID = 400, st = { L: 324, R: 268, sL: false, sR: false }, B = document.body; let aside = false; // пока рядом открыт Dribbble, панели свёрнуты
  try { const o = JSON.parse(localStorage.getItem('panes')) || {}; for (const k of 'LR') { if (o[k] > 0) st[k] = clamp(o[k], LIM[k].min, LIM[k].max); st['s' + k] = !!o['s' + k]; } } catch { }
  const save = () => { try { localStorage.setItem('panes', JSON.stringify(st)); } catch { } };
  // В узком окне панели уступают место сайту, но выбранная ширина остаётся в памяти.
  function apply() {
    const sL = st.sL || aside, sR = st.sR || aside; let l = sL ? LIM.L.off : st.L, r = sR ? 0 : st.R, over = l + r + MID - innerWidth;
    if (over > 0 && !sL) { const c = Math.min(over, l - LIM.L.min); l -= c; over -= c; } if (over > 0 && !sR) r -= Math.min(over, r - LIM.R.min);
    B.style.setProperty('--wl', l + 'px'); B.style.setProperty('--wr', r + 'px'); B.classList.toggle('shutL', sL); B.classList.toggle('shutR', sR);
    const w = l - 87, n = Math.max(1, Math.floor((w + 8) / 208)); B.style.setProperty('--cols', n); B.style.setProperty('--tz', Math.max(.5, ((w - (n - 1) * 8) / n - 8) / 228).toFixed(4));
    for (const k of 'LR') { const g = $('#grip' + k), b = g.firstElementChild, t = ((k === 'L' ? sL : sR) ? 'Показать ' : 'Свернуть ') + (k === 'L' ? 'левую' : 'правую') + ' панель'; b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-expanded', !(k === 'L' ? sL : sR)); g.setAttribute('aria-valuenow', Math.round(k === 'L' ? l : r)); }
  }
  const width = (k, w) => { const L = LIM[k]; st['s' + k] = w < L.min * .65; if (!st['s' + k]) st[k] = Math.round(clamp(w, L.min, L.max)); apply(); };
  const toggle = k => { if (aside) { aside = false; st.sL = k !== 'L'; st.sR = k !== 'R'; } else st['s' + k] = !st['s' + k]; apply(); save(); };
  for (const k of 'LR') {
    const g = $('#grip' + k); g.firstElementChild.innerHTML = icon('back');
    g.addEventListener('pointerdown', ev => {
      if (ev.button || ev.target.closest('button')) return; ev.preventDefault(); g.setPointerCapture(ev.pointerId); g.classList.add('on'); B.classList.add('sizing');
      const was = st[k], from = $(k === 'L' ? '#left' : '#right').getBoundingClientRect().width, x = ev.clientX, mv = e => width(k, from + (k === 'L' ? e.clientX - x : x - e.clientX));
      const end = () => { g.removeEventListener('pointermove', mv); g.classList.remove('on'); B.classList.remove('sizing'); if (st['s' + k]) st[k] = was; save(); };
      g.addEventListener('pointermove', mv); g.addEventListener('lostpointercapture', end, { once: true });
    });
    g.addEventListener('dblclick', ev => { if (ev.target.closest('button')) return; width(k, LIM[k].def); save(); });
    g.addEventListener('keydown', ev => { const d = { ArrowLeft: -16, ArrowRight: 16 }[ev.key]; if (!d || ev.target !== g) return; ev.preventDefault(); ev.stopPropagation(); if (st['s' + k]) toggle(k); else { st[k] = clamp(st[k] + (k === 'L' ? d : -d), LIM[k].min, LIM[k].max); apply(); save(); } });
  }
  // Сайт был вписан по ширине, значит вписываем его и в новое место. Свой масштаб не трогаем.
  let last = viewEl.clientWidth; new ResizeObserver(() => { const w = viewEl.clientWidth; if (w < 100 || w === last) return; const z = clamp((last - 48) / PAGE[view], .2, 1), was = last; last = w; if (was < 100 || Math.abs(zoom - z) < .003) { fit(); bar(); } else overlay(); }).observe(viewEl);
  addEventListener('resize', apply); apply();
  let had = null; const narrow = on => { if (on && !aside) { had = [st.sL, st.sR]; aside = true; } else if (!on && had) { aside = false; [st.sL, st.sR] = had; had = null; save(); } apply(); };
  return { narrow, toggle, width, shut: k => st['s' + k], st };
})();
// К выделенному: элементы или блок целиком, посередине поля.
function zoomTo() {
  const L = sel.map(i => page.querySelector(`[data-id="${i}"]`) || document.getElementById(i)).filter(Boolean), s = P.sections.find(q => q.id === secSel), n = L.length ? L : s ? [page.querySelector(`[data-sec="${s.id}"]`)].filter(Boolean) : []; if (!n.length) return;
  const box = () => { const R = n.map(q => q.getBoundingClientRect()); return { l: Math.min(...R.map(r => r.left)), t: Math.min(...R.map(r => r.top)), r: Math.max(...R.map(r => r.right)), b: Math.max(...R.map(r => r.bottom)) }; };
  let b = box(); setZoom(clamp(zoom * Math.min((viewEl.clientWidth - 80) / (b.r - b.l), (viewEl.clientHeight - 80) / (b.b - b.t)), .15, 2)); b = box(); const v = viewEl.getBoundingClientRect();
  viewEl.scrollLeft += (b.l + b.r) / 2 - v.left - viewEl.clientWidth / 2; viewEl.scrollTop += (b.t + b.b) / 2 - v.top - viewEl.clientHeight / 2; bar();
}
// Пробел или средняя кнопка мыши: лист двигается за курсором.
{ let space = false; const set = v => { space = v; document.body.classList.toggle('hand', v); };
  document.addEventListener('keydown', ev => { if (ev.code !== 'Space' || ev.metaKey || ev.ctrlKey || typing() || $('#dlg').open || !$('#pv').hidden || !$('#mk').hidden || /BUTTON|SUMMARY|INPUT/.test(document.activeElement?.tagName || '')) return; ev.preventDefault(); if (!ev.repeat) set(true); });
  addEventListener('keyup', ev => { if (ev.code === 'Space') set(false); }); addEventListener('blur', () => set(false));
  viewEl.addEventListener('pointerdown', ev => { if (!(space && ev.button === 0) && ev.button !== 1) return; ev.preventDefault(); ev.stopImmediatePropagation(); const x = ev.clientX, y = ev.clientY, l = viewEl.scrollLeft, t = viewEl.scrollTop, mv = e => { viewEl.scrollLeft = l - e.clientX + x; viewEl.scrollTop = t - e.clientY + y; }, up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); document.body.classList.remove('grab'); }; document.body.classList.add('grab'); addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up); }, true); }
CMD.paneL = () => Panes.toggle('L'); CMD.paneR = () => Panes.toggle('R');
