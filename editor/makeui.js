// Экран «Собрать сайт»: сборка по стилю, наборы стилей и библиотека макетов.
'use strict';
const MakeUI = (() => {
  const KEYS = { simple: 'Simple', trad: 'Traditional', spirit: 'Spirited', contemp: 'Contemporary', play: 'Playful' }, KEY_OF = Object.fromEntries(Object.entries(KEYS).map(q => q.reverse()));
  const ABOUT = { simple: 'Ровная сетка, много воздуха, один спокойный цвет', trad: 'Засечки, бежевый фон, тёмные полосы и золото', spirit: 'Жирные заглавные, эмблема, косые срезы', contemp: 'Наложения, пастель, большие скругления', play: 'Рукописный шрифт, волны и яркие ярлыки' };
  const SMP = k => `<span class="smp ${k}"><i class="ph"></i><b></b><span class="t">Школа</span><u></u><s></s>${{ trad: '<em></em>', play: '<em></em>', spirit: '', contemp: '', simple: '' }[k]}</span>`;
  const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? b : c, some = (n, ...w) => `${n} ${plural(n, ...w)}`;
  const S = { view: 'ready', style: 'simple', mode: 'mix', design: '', dev: 'all', n: 0, p: null, open: -1, f: '', list: [], back: 'ready' };
  const box = document.createElement('div'); box.id = 'mk'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Собрать сайт'); document.body.append(box);
  const el = q => box.querySelector(q), of = k => Make.cards.filter(c => c.style === KEYS[k]), cardName = c => c?.name || 'макет';
  let run = 0;

  // ——— Части экрана ———
  const styles = (small, on) => Object.keys(KEYS).map(k => { const n = of(k).length; return `<button class="style${k === on ? ' on' : ''}" data-style="${k}" aria-pressed="${k === on}" ${n ? '' : 'disabled'}>${SMP(k)}<span class="style-t">${KEYS[k]}<small>${n ? some(n, 'макет', 'макета', 'макетов') : 'нет макетов'}</small></span>${small ? '' : `<span class="style-d">${ABOUT[k]}</span>`}</button>`; }).join('');
  const crop = (c, b) => { const k = 100 * c.H / PAGE.d, h = b.h[0]; return `<span class="mini" style="padding-bottom:${r1(clamp(h / PAGE.d * 100, 12, 75))}%"><img alt="" src="data:image/jpeg;base64,${c.thumb}" style="top:${r1(-b.y / clamp(h, PAGE.d * .12, PAGE.d * .75) * 100)}%"></span>`; };
  const paste = go => `<div class="paste"><textarea class="mklinks" aria-label="Сообщение со ссылками на макеты" placeholder="Simple - Название школы (https://xd.adobe.com/view/…)&#10;Traditional - Название школы (https://xd.adobe.com/view/…)"></textarea><div class="mk-row"><p>Одна строка, один макет: <code>Стиль - Название (ссылка)</code>. Лишний текст вокруг не мешает.</p><button class="primary" data-mk="import">${icon('plus')}<span>Добавить макеты</span></button></div></div>`;
  const PARTS = [['hero', 'Шапка и первый экран'], ['about', 'О нас'], ['stats', 'Цифры'], ['news', 'Новости'], ['events', 'События'], ['links', 'Быстрые ссылки'], ['gallery', 'Галерея'], ['video', 'Видео'], ['partners', 'Партнёры'], ['footer', 'Подвал']];
  // Выбранный макет виден сразу: можно посмотреть и удалить, не уходя с экрана.
  const chosen = () => { const c = S.design && Make.cardOf(S.design); return c ? `<div class="chosen"><img alt="" src="data:image/jpeg;base64,${c.thumb}"><span><b>${esc(c.name)}</b><small>${c.demo ? 'встроенный пример, ' : ''}${some(c.blocks.length, 'блок', 'блока', 'блоков')}</small></span><button data-kill="${c.id}" class="danger">Удалить макет</button></div>` : ''; };
  function setup() {
    const L = of(S.style), n = r => L.filter(c => c.blocks.some(b => b.roles.includes(r))).length;
    return `<section class="mk-in" id="setup"><h2 class="mk-h"><b>1</b>Стиль <span>По макетам этого стиля программа соберёт страницу</span></h2><div class="styles" id="mkstyles" role="group" aria-label="Стиль сайта">${styles(false, S.style)}</div>
      <div class="setup"><div><h2 class="mk-h"><b>2</b>Как собирать</h2><div class="mk-card"><div class="mode" role="group" aria-label="Как собирать">${[['one', 'По одному макету', 'Весь сайт повторяет один макет из библиотеки'], ['mix', 'Смешать блоки', 'Шапка и подвал из одного макета, остальные блоки из разных']].map(([k, t, d]) => `<button data-mode="${k}" class="${S.mode === k ? 'on' : ''}" aria-pressed="${S.mode === k}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>
        <label class="pick"><span>${S.mode === 'one' ? 'Какой макет' : 'Основа'}</span><select id="mkdesign"><option value="">Любой из ${L.length}</option>${L.map(c => `<option value="${c.id}" ${c.id === S.design ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>${chosen()}
        <p class="mk-note">Шрифт заголовков и цвета берутся из макета, который дал шапку: так сайт выглядит цельным.</p></div></div>
      <div><h2 class="mk-h">Что войдёт <span>блоки из ${some(L.length, 'макета', 'макетов', 'макетов')} ${KEYS[S.style]}</span></h2><div class="mk-card"><ol class="parts">${PARTS.map(([r, t]) => [t, n(r)]).filter(q => q[1]).map(([t, k]) => `<li class="${k < L.length * .7 ? 'opt' : ''}"><b>${t}</b><small>${some(k, 'вариант', 'варианта', 'вариантов')}</small></li>`).join('')}</ol>
        <p class="mk-note">Собираются только блоки. Тексты, цвета, быстрые ссылки, фото и видео подставит админка по ID.</p></div></div></div></section>`;
  }
  function result() {
    const p = S.p, from = new Set(p.sections.map(s => s.src.id));
    return `<section class="res"><div class="res-w"><aside class="res-l"><header><h2>Сайт собран</h2><p class="mk-note" style="margin-top:4px">${p.style} · ${from.size > 1 ? `блоки из ${some(from.size, 'макета', 'макетов', 'макетов')}` : esc(cardName(Make.cardOf(p.skeleton)))} · вариант ${S.n}${S.did ? `<br>${esc(S.did)}` : ''}</p></header>
      <ol class="blocks" id="mkblocks">${p.sections.map((s, i) => { const o = Make.options(p, s), on = S.open === i; return `<li><div class="blk${on ? ' on' : ''}"><i>${i + 1}</i><span><b>${esc(s.name)}</b><small>${esc(cardName(Make.cardOf(s.src.id)))}</small></span>${o.length > 1 ? `<button data-swap="${i}" aria-expanded="${on}">${icon('swap')}<span>Заменить</span></button>` : ''}</div>${on ? `<div class="alts"><p>Тот же блок из других макетов ${p.style}. Шрифт и цвета подстроятся.</p><div>${o.map(q => `<button class="alt${q.c.id === s.src.id && q.b.i === s.src.i ? ' on' : ''}" data-alt="${q.c.id}:${q.b.i}" title="${esc(q.c.name)}">${crop(q.c, q.b)}${esc(q.c.name)}</button>`).join('')}</div></div>` : ''}</li>`; }).join('')}</ol>
      <div class="res-f"><button class="primary" data-mk="edit">${icon('edit')}<span>Открыть в редакторе</span></button><div class="mk-row"><button class="grow" data-mk="setup"><span>Настройки</span></button><button class="grow" data-mk="again">${icon('rotate')}<span>Другой вариант</span></button></div></div></aside>
      <div class="res-r"><div class="res-bar"><div class="seg" role="group" aria-label="Устройство">${[['all', 'Все сразу'], ...Object.entries(VIEWS)].map(([v, l]) => `<button data-dev="${v}" class="${S.dev === v ? 'on' : ''}">${l}</button>`).join('')}</div><span class="grow"></span><p>Сайт откроется для правки, когда нажмёте «Открыть в редакторе»</p></div><div class="devs" id="mkdevs"></div></div></div></section>`;
  }
  // Готовый сайт показываем тем же кодом, что уйдёт в архив.
  function html(p) { const was = P; try { P = p; return buildSingle(); } finally { P = was; } }
  let shot = '';
  function frames(fresh) {
    const D = el('#mkdevs'); if (!D) return; if (fresh || !shot) shot = html(S.p); const many = S.dev === 'all', R = many ? { d: [1440, 1240], t: [834, 1330], m: [390, 844] } : { d: [1440, 900], t: [834, 1140], m: [390, 823] }, L = S.dev === 'all' ? DEV : [S.dev];
    const W = D.clientWidth - 48 - 28 * (L.length - 1) - 16 * L.length, H = D.clientHeight - 74, wide = L.reduce((n, v) => n + (many ? { d: 540, t: 235, m: 150 }[v] : R[v][0]), 0);
    D.innerHTML = L.map(v => { const w0 = many ? { d: 540, t: 235, m: 150 }[v] : R[v][0], w = Math.min(w0 * W / wide, H * R[v][0] / R[v][1], R[v][0]), h = L.length > 1 ? w * R[v][1] / R[v][0] : H, k = w / R[v][0]; return `<figure class="dev ${v}"><div class="dev-b" style="width:${Math.round(w)}px;height:${Math.round(h)}px"><iframe sandbox="allow-scripts" title="${VIEWS[v]}" style="width:${R[v][0]}px;height:${Math.round(h / k)}px;transform:scale(${k})"></iframe></div><figcaption><b>${VIEWS[v]}</b>${PAGE[v]} px</figcaption></figure>`; }).join('');
    D.querySelectorAll('iframe').forEach(f => { f.srcdoc = shot; });
  }
  function kits() {
    const L = of(S.style), head = L.map(c => c.head.font), icons = kitIcons(); let last = S.last || '';
    return `<section class="mk-in kits"><div class="styles sm" role="group" aria-label="Стиль">${styles(true, S.style)}</div>
      <div class="kit-live" role="status">${icon('play')}<p><b>Нажатие сразу меняет открытый сайт.</b> <span id="kitlast">${esc(last)}</span></p><button data-mk="undo">${icon('undo')}<span>Отменить</span></button></div>
      <div class="kit-grid"><div class="kit-col">
        <div class="mk-card"><h2 class="mk-h">Цвета <span>применятся ко всему сайту</span></h2><div class="kit-pals">${L.map(c => `<button class="kit-pal" data-kit="palette" data-id="${c.id}" title="${esc(c.name)}"><span class="kit-sw">${['bg', 'soft', 'dark', 'accent', 'second', 'ink'].map(k => `<i style="background:${esc(cv(c.theme[k]))}"></i>`).join('')}</span><span class="kit-n">${esc(c.name)}</span></button>`).join('')}</div><p class="mk-note">Слева направо: фон, светлый, тёмный, акцент, второй акцент, текст.</p></div>
        <div class="mk-card"><h2 class="mk-h">Шрифты <span>заголовок и текст всего сайта</span></h2><div class="kit-fonts">${L.filter((c, i) => head.indexOf(c.head.font) === i).map(c => `<button class="kit-font" data-kit="fonts" data-id="${c.id}"><b style="font-family:'${esc(cv(c.head.font))}',system-ui;font-weight:${num(c.head.weight, 400)}${c.head.it ? ';font-style:italic' : ''}${c.head.up ? ';text-transform:uppercase' : ''}">Latest News</b><span style="font-family:'${esc(cv(c.font))}',system-ui">Welcome to our school</span><span class="kit-n">${esc(c.head.font)} + ${esc(c.font)}</span></button>`).join('')}</div></div>
        <div class="mk-card"><h2 class="mk-h">Кнопки <span>появится в выбранном блоке</span></h2><div class="kit-btns">${L.flatMap(c => c.btn.map((b, i) => `<button class="kit-btn" data-kit="button" data-id="${c.id}:${i}" title="${esc(c.name)}"><span class="bt" style="${esc(`border-radius:${b.rr ? b.rr.map(v => num(v) + 'px').join(' ') : num(b.radius) + 'px'};background:${cv(b.bg || 'transparent')};color:${cv(b.color)};border:${num(b.bw)}px solid ${cv(b.bc || 'transparent')}${b.up ? ';text-transform:uppercase' : ''}`)}">View More</span></button>`)).join('')}</div></div></div>
      <div class="kit-col"><div class="mk-card kit-icons"><h2 class="mk-h">Иконки SVG <span>${icons.length} из ${some(L.length, 'макета', 'макетов', 'макетов')} · нажмите, чтобы добавить на сайт</span></h2><div class="kit-icos">${icons.map((q, i) => `<button class="kit-ico" data-kit="icon" data-id="${i}" title="${esc(q.n)}" aria-label="${esc(q.n)}"><img loading="lazy" alt="" src="data:image/svg+xml;base64,${q.d}"></button>`).join('')}</div></div>
        <div class="mk-card"><h2 class="mk-h">Свои стили <span>${P.css?.length ? some(P.css.length, 'стиль', 'стиля', 'стилей') : 'из вашего CSS'}</span></h2><div class="mk-row"><button data-mk="css">${icon('files')}<span>Загрузить CSS-файл</span></button><p class="mk-note" style="margin:0">${sel.length ? 'Нажмите на стиль, он применится к выделенному элементу.' : 'Выделите элемент в редакторе, потом нажмите на стиль.'}</p></div><div class="kit-csss">${(P.css || []).map((c, i) => `<button class="kit-css" data-kit="css" data-id="${i}" ${sel.length ? '' : 'disabled'}>.${esc(c.name)}</button>`).join('')}</div></div></div></div></section>`;
  }
  function kitIcons() { const seen = new Set(), out = []; for (const c of of(S.style)) for (const q of c.icons) { if (seen.has(q.d)) continue; seen.add(q.d); out.push(q); } return out; }
  const progress = () => { const n = S.list.length, ok = S.list.filter(l => l.st === 'ok').length, er = S.list.filter(l => l.st === 'err').length; return `<div class="mk-card imp"><div class="imp-h"><b>${S.busy ? 'Добавляю макеты' : 'Макеты добавлены'}</b><div class="bar"><i style="width:${n ? (ok + er) / n * 100 : 0}%"></i></div><span>${ok} из ${n}${er ? ` · с ошибкой ${er}` : ''}</span>${S.busy ? '<button data-mk="halt">Остановить</button>' : er ? '<button data-mk="retry">Повторить ошибки</button>' : '<button data-mk="hidelist">Скрыть</button>'}</div><ul class="imp-l">${S.list.map(l => `<li class="${l.st || 'wait'}"><i></i><b>${esc((l.style || 'Simple') + ' · ' + (l.name || 'без названия'))}</b><small>${esc(l.msg || (l.st === 'run' ? 'скачиваю' : 'ждёт'))}</small></li>`).join('')}</ul></div>`; };
  // Макеты, разобранные прежними версиями: ссылка известна из номера.
  const old = () => Make.every.filter(c => !c.demo && (c.v || 1) < 2 && /^xd-[0-9a-f]{8}-[0-9a-f-]{20,}$/.test(c.id)), relink = c => ({ id: c.id.slice(3), url: 'https://xd.adobe.com/view/' + c.id.slice(3) + '/', name: c.name, style: c.style });
  function library() {
    if (!Make.cards.length && !S.list.length) return `<section class="mk-in"><h2 class="mk-h">Стиль <span>Появятся, когда в библиотеке будут макеты</span></h2><div class="styles">${styles(true, '')}</div><div class="mk-empty"><h2>В библиотеке пока нет макетов</h2><p>Вставьте сообщение со ссылками на макеты Adobe XD. Программа скачает их на этот компьютер и разберёт на блоки, цвета, шрифты и иконки.</p>${paste()}</div></section>`;
    return `<section class="mk-in">${S.list.length ? progress() : ''}${!S.busy && old().length ? `<div class="mk-card imp"><h2 class="mk-h">Обновите макеты <span>${some(old().length, 'макет скачан', 'макета скачаны', 'макетов скачаны')} прежней версией программы</span></h2><p>Скачаю их заново по тем же ссылкам. Появятся карусели, вкладки, наведение, градиенты и точные шрифты. Готовые сайты не изменятся.</p><p><button class="primary" data-mk="renew">Обновить макеты</button></p></div>` : ''}<div class="lib-bar"><div class="seg" role="group" aria-label="Стиль"><button data-f="" class="${S.f ? '' : 'on'}">Все<small>${Make.cards.length}</small></button>${Object.entries(KEYS).map(([k, n]) => `<button data-f="${k}" class="${S.f === k ? 'on' : ''}">${n}<small>${of(k).length}</small></button>`).join('')}</div><span class="grow"></span><button data-mk="paste">${icon('plus')}<span>Добавить макеты</span></button></div>
      ${S.paste ? `<div class="mk-card imp"><h2 class="mk-h">Добавить макеты</h2>${paste()}</div>` : ''}<div class="lib2">${Make.cards.filter(c => !S.f || c.style === KEYS[S.f]).map(c => `<div class="des"><button data-open="${c.id}" title="Собрать сайт по этому макету"><img loading="lazy" alt="" src="data:image/jpeg;base64,${c.thumb}"></button><div class="des-t"><span title="${esc(c.name)}">${esc(c.name)}</span>${c.name.includes(c.style) ? '' : `<small>${c.style}</small>`}</div><div class="des-d">${c.demo ? '<em>пример</em>' : ''}${some(c.blocks.length, 'блок', 'блока', 'блоков')}${c.demo ? '' : ', 3 экрана'}<button data-kill="${c.id}" title="Удалить макет" aria-label="Удалить макет ${esc(c.name)}">Удалить</button></div></div>`).join('')}</div>${Mine.S.on.hide?.length ? `<p class="mk-note" style="margin-top:16px">Удалено встроенных примеров: ${Mine.S.on.hide.length}. <button data-mk="unhide">Вернуть их</button></p>` : ''}</section>`;
  }
  const VIEWSET = { ready: setup, kits, library, result, mine: () => Mine.screen() };
  function draw() {
    if (box.hidden) return; const v = S.view, tab = ['kits', 'library', 'mine'].includes(v) ? v : 'ready', b = el('#mkbody'), top = b?.scrollTop || 0, was = b?.dataset.v; box.dataset.state = v;
    box.innerHTML = `<header id="mktop"><h1>Собрать сайт</h1><div class="seg" role="tablist">${[['ready', 'Сборка'], ['kits', 'Наборы стилей'], ['library', 'Библиотека макетов'], ['mine', 'Моя папка']].map(([k, t]) => `<button role="tab" data-go="${k}" class="${k === tab ? 'on' : ''}" aria-selected="${k === tab}">${t}${k === 'library' ? `<small>${Make.cards.length}</small>` : ''}</button>`).join('')}</div><span class="grow"></span><button data-mk="close">Закрыть</button></header>
      <div id="mkbody" data-v="${v}">${VIEWSET[v]()}</div>${v === 'ready' ? `<footer id="mkgo"><div class="go"><p><b>${KEYS[S.style]}</b> · ${some(of(S.style).length, 'макет', 'макета', 'макетов')} · ${S.mode === 'mix' ? 'блоки из разных макетов' : 'по одному макету'}</p><button class="primary" data-mk="build" ${S.busyBuild ? 'disabled' : ''}>${icon('play')}<span>${S.busyBuild ? 'Собираю…' : 'Собрать сайт'}</span></button></div></footer>` : ''}`;
    if (was === v) el('#mkbody').scrollTop = top; if (v === 'result') frames(); if (v === 'kits') fonts();
  }
  // Образцы шрифтов подгружаются по одному, чтобы экран открывался сразу.
  async function fonts() { const v = S.style; for (const c of of(S.style)) { if (S.view !== 'kits' || S.style !== v || box.hidden) return; await XD.font(c.head.font, num(c.head.weight, 400), c.head.it).catch(() => { }); } }

  async function open(view_) { box.hidden = false; await Make.refresh(); if (!of(S.style).length) S.style = Object.keys(KEYS).find(k => of(k).length) || 'simple'; S.view = view_ || (Make.cards.length ? S.p ? 'result' : 'ready' : 'library'); shot = ''; draw(); }
  function close() { box.hidden = true; box.innerHTML = ''; shot = ''; render(); }
  async function build() {
    if (S.busyBuild) return; const id = ++run; S.busyBuild = true; const from = S.view; if (from !== 'result') draw(); else box.classList.add('wait');
    try { const p = await Make.build(KEYS[S.style], { mode: S.mode, design: S.design || undefined, avoid: S.p?.skeleton, motion: Mine.S.on.motion }); if (id !== run) return; S.did = Mine.told(await Mine.dress(p)); S.p = Make.clean(p); S.n = from === 'result' ? S.n + 1 : 1; S.open = -1; S.view = 'result'; shot = ''; }
    catch (e) { toast('Не получилось собрать: ' + (e.message || e), 6000); }
    finally { S.busyBuild = false; box.classList.remove('wait'); draw(); }
  }
  function edit() {
    const go = () => { const p = S.p; S.p = null; close(); call('forget').catch(() => { }); load(p); autosave(); /* новый сайт: ZIP прошлого проекта не трогаем */ toast('Сайт открыт. Можно двигать, менять и сохранять в ZIP.', 5000); };
    P.sections.length && !isSaved() ? ask('Открыть собранный сайт?', '<p>Текущий проект закроется, несохранённые изменения в нём пропадут.</p>', 'Открыть', go) : go();
  }
  async function importList(list, quiet) {
    if (!list.length) return toast('Ссылок на макеты не видно. Нужны адреса вида https://xd.adobe.com/view/…', 5000);
    S.list = list; S.busy = true; S.paste = false; if (!quiet) S.view = 'library'; draw(); let t = 0;
    await Make.add(list, (i, st, msg) => { list[i].st = st; list[i].msg = msg; clearTimeout(t); t = setTimeout(draw, 120); }); clearTimeout(t); S.busy = false; draw(); panel();
  }
  const say = t => { S.last = t; commit(); draw(); };
  const KIT = {
    async palette(id) { const c = Make.cardOf(id); P.theme = { ...P.theme, ...c.theme }; say(`Палитра: ${c.name}.`); },
    async fonts(id) { const c = Make.cardOf(id); await Make.fontsTo(P, id); say(`Шрифты: ${c.head.font} + ${c.font}.`); },
    button(id) { const [c, i] = id.split(':'), { font, ...b } = Make.cardOf(c).btn[i]; addEls([{ type: 'button', name: 'Кнопка', text: 'View More', x: 0, y: 0, link: '#', ...b, lh: 1.2, align: 'center' }]); say('Кнопка добавлена.'); },
    icon(i) { const q = kitIcons()[i]; addEls([{ type: 'image', asset: addAsset({ name: (slug(q.n) || 'icon') + '.svg', kind: 'image', mime: 'image/svg+xml', data: q.d, w: q.w, h: q.h }), name: q.n, x: 0, y: 0, w: q.w, h: q.h, fit: 'contain' }]); say(`Иконка добавлена: ${q.n}.`); },
    css(i) { const c = P.css[i]; for (const e of els()) for (const [k, v] of Object.entries(c.o)) if (k !== 'size' && !['lh', 'ls', 'align', 'color', 'weight', 'it', 'up'].includes(k) || e.text) put(e, k, v); els().forEach(fitText); say(`Стиль .${c.name} применён.`); }
  };
  const ACTS = {
    close, build, edit, again: build, async unhide() { await Mine.hide(); draw(); }, setup() { S.view = 'ready'; draw(); }, undo() { CMD.undo(); S.last = 'Отменено.'; draw(); }, halt() { Make.halt(); }, hidelist() { S.list = []; draw(); }, paste() { S.paste = !S.paste; draw(); el('.mklinks')?.focus(); },
    import() { importList(XD.links(el('.mklinks').value)); }, renew() { importList(old().map(relink)); }, retry() { importList(S.list.filter(l => l.st === 'err')); }, css() { pick('.css', true, async f => { await addFiles(f); draw(); }); }
  };
  box.addEventListener('click', async ev => {
    const b = ev.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.mk) ACTS[d.mk](); else if (d.go) { S.view = d.go === 'ready' && S.p && S.view !== 'ready' ? 'result' : d.go; draw(); } else if (d.style) { S.style = d.style; S.design = ''; draw(); } else if (d.mode) { S.mode = d.mode; draw(); } else if (d.dev) { S.dev = d.dev; draw(); }
    else if (d.swap) { S.open = S.open === +d.swap ? -1 : +d.swap; const n = el('#mkblocks').scrollTop; draw(); el('#mkblocks').scrollTop = n; }
    else if (d.alt) { const [id, i] = d.alt.split(':'), n = el('#mkblocks').scrollTop; await Make.swap(S.p, S.open, id, +i); await Mine.dress(S.p, S.p.sections[S.open]); shot = ''; draw(); el('#mkblocks').scrollTop = n; }
    else if (d.kit) { try { await KIT[d.kit](d.id); } catch (e) { toast('Не получилось: ' + (e.message || e)); } } else if ('f' in d) { S.f = d.f; draw(); }
    else if (d.open) { const c = Make.cardOf(d.open); S.style = KEY_OF[c.style]; S.mode = 'one'; S.design = c.id; S.view = 'ready'; build(); }
    else if (d.kill) { const c = Make.cardOf(d.kill); ask('Удалить макет?', c.demo ? `<p>«${esc(c.name)}» больше не будет участвовать в сборке. Это встроенный пример, его можно вернуть внизу библиотеки.</p>` : `<p>«${esc(c.name)}» уйдёт в Корзину и больше не будет участвовать в сборке. Готовые сайты не изменятся.</p>`, 'Удалить', async () => { try { c.demo ? await Mine.hide(c.id) : await call('library', { op: 'del', id: c.id }); } catch (e) { return toast('Не удалилось: ' + (e.message || e)); } if (S.design === c.id) S.design = ''; await Make.refresh(); if (!of(S.style).length) S.style = Object.keys(KEYS).find(k => of(k).length) || 'simple'; for (const r of P.refs) if (r.lib === c.id) delete r.lib; draw(); panel(); toast('Макет удалён'); }); }
  });
  box.addEventListener('change', e => { if (e.target.id === 'mkdesign') { S.design = e.target.value; draw(); el('#mkdesign')?.focus(); } });
  addEventListener('resize', () => { if (!box.hidden && S.view === 'result') frames(); });
  addEventListener('keydown', e => { if (box.hidden || document.querySelector('dialog[open]')) return; if (e.key === 'Escape') { close(); e.stopImmediatePropagation(); } else if (!/^(TEXTAREA|INPUT|SELECT)$/.test(e.target.tagName) && !(e.metaKey || e.ctrlKey) && e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.stopImmediatePropagation(); }, true);

  // ——— Блоки из макетов на левой панели ———
  const F = { style: '', role: '', n: 12 }, RL = { hero: 'Первый экран', header: 'Шапка', about: 'О нас', news: 'Новости', events: 'События', links: 'Быстрые ссылки', stats: 'Цифры', gallery: 'Галерея', video: 'Видео', partners: 'Партнёры', cta: 'Призыв', map: 'Карта', footer: 'Подвал' };
  function side() {
    if (!Make.cards.length) return native ? `<h3>Из макетов XD</h3><button class="wide" data-cmd="make">Добавить макеты по ссылкам</button>` : '';
    const L = Make.cards.filter(c => !F.style || c.style === F.style).flatMap(c => c.blocks.filter(b => b.roles.length && (!F.role || b.roles.includes(F.role))).map(b => ({ c, b }))), opt = (o, v, all_) => `<option value="">${all_}</option>` + Object.entries(o).map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
    return `<h3>Из ваших макетов</h3><div class="row"><select data-ff="style" aria-label="Стиль">${opt(Object.fromEntries(Object.values(KEYS).map(k => [k, k])), F.style, 'Все стили')}</select><select data-ff="role" aria-label="Блок">${opt(RL, F.role, 'Все блоки')}</select></div><div class="lib fromlib">${L.slice(0, F.n).map(({ c, b }) => `<button class="card" data-libblock="${c.id}:${b.i}">${crop(c, b)}<span class="cap">${esc(b.name)}<small>${esc(c.name)}</small></span></button>`).join('')}</div>${L.length > F.n ? `<button class="wide" data-more>Показать ещё, осталось ${L.length - F.n}</button>` : ''}`;
  }
  $('#panel').addEventListener('change', e => { const k = e.target.dataset.ff; if (k) { F[k] = e.target.value; F.n = 12; panel(); } });
  $('#panel').addEventListener('click', async e => { const b = e.target.closest('[data-libblock],[data-more]'); if (!b) return; if ('more' in b.dataset) { F.n += 24; return panel(); } const [id, i] = b.dataset.libblock.split(':'), at = P.sections.findIndex(s => s.id === secSel); try { focusSec(await Make.insert(id, +i, at < 0 ? undefined : at + 1)); } catch (x) { toast('Блок не добавился: ' + (x.message || x)); } });
  if (native) Make.refresh().then(() => { if (tab === 'blocks') panel(); }).catch(() => { });
  return { open, close, side, state: S, box, importList, redraw() { if (!box.hidden && !box.contains(document.activeElement?.closest?.('input[type=url],textarea'))) draw(); } };
})();
CMD.make = () => MakeUI.open();

// ——— Стили из CSS ———
// Берём правила вида .имя { … } и переводим в настройки элемента.
function parseStyles(text) {
  const sheet = new CSSStyleSheet(), vars = {}, out = []; try { sheet.replaceSync(text.replace(/@import[^;]+;/g, '')); } catch { return out; }
  const rules = [...sheet.cssRules].filter(r => r.selectorText); for (const r of rules) if (/:root|^html|^body/.test(r.selectorText)) for (const k of r.style) if (k.startsWith('--')) vars[k] = r.style.getPropertyValue(k).trim();
  const val = (r, k) => { let v = r.style.getPropertyValue(k).trim(); for (let i = 0; i < 5 && /var\(/.test(v); i++) v = v.replace(/var\((--[\w-]+)(?:,\s*([^()]*))?\)/g, (_, n, d) => vars[n] || d || ''); return v; };
  const len = (v, em = 16) => { const m = /^(-?[\d.]+)(px|rem|em|pt|%)?$/.exec(v); return m ? +m[1] * ({ rem: 16, em, pt: 4 / 3 }[m[2]] || 1) : null; };
  const probe = document.createElement('i'), hex = v => { probe.style.color = ''; probe.style.color = v; document.body.append(probe); const c = probe.style.color && getComputedStyle(probe).color; probe.remove(); const m = /rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)/.exec(c || ''); return !m ? '' : m[4] === '0' ? '' : m[4] ? c : '#' + [1, 2, 3].map(i => (+m[i]).toString(16).padStart(2, '0')).join(''); };
  for (const r of rules) for (const s of r.selectorText.split(',')) {
    const m = /^\s*[a-z]*\.([\w-]+)\s*$/i.exec(s); if (!m) continue; const o = {}, size = len(val(r, 'font-size')), g = /(?:linear|radial)-gradient\([^;]*\)/.exec(val(r, 'background-image') || val(r, 'background'));
    const bg = g ? g[0] : hex(val(r, 'background-color') || val(r, 'background')); if (bg) o.bg = bg; const c = hex(val(r, 'color')); if (c) o.color = c;
    const rad = len(val(r, 'border-top-left-radius') || val(r, 'border-radius').split(' ')[0]); if (rad != null) o.radius = r1(rad); const bw = len(val(r, 'border-top-width') || (/([\d.]+px)/.exec(val(r, 'border')) || [])[1] || ''), bc = hex(val(r, 'border-top-color') || val(r, 'border').replace(/^.*?(solid|dashed|dotted)\s*/, '')); if (bw && !/none/.test(val(r, 'border-top-style'))) { o.bw = r1(bw); if (bc) o.bc = bc; }
    const sh = val(r, 'box-shadow'); if (sh && sh !== 'none') o.shadow = cv(sh); if (size) o.size = r1(size); const w = val(r, 'font-weight'); if (w) o.weight = { bold: 700, normal: 400 }[w] || num(w, 400); const ls = val(r, 'letter-spacing'), l = len(ls); if (l != null) o.ls = Math.round((/em$/.test(ls) && !/rem$/.test(ls) ? parseFloat(ls) : l / (size || 16)) * 1000) / 1000;
    const lh = val(r, 'line-height'); if (lh && lh !== 'normal') { const n = /^[\d.]+$/.test(lh) ? +lh : len(lh) / (size || 16); if (n > .5 && n < 4) o.lh = Math.round(n * 100) / 100; } const al = val(r, 'text-align'); if (['left', 'center', 'right'].includes(al)) o.align = al; if (val(r, 'text-transform') === 'uppercase') o.up = 1; if (/italic|oblique/.test(val(r, 'font-style'))) o.it = 1; const op = parseFloat(val(r, 'opacity')); if (op < 1) o.op = Math.round(op * 100);
    if (Object.keys(o).length) { const old = out.find(q => q.name === m[1]); old ? Object.assign(old.o, o) : out.push({ name: m[1], o }); }
  }
  return out;
}
render();
