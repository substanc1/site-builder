// Задание внутри ZIP: пошаговый план, карточка на каждый блок, таблица данных, сборщик и проверка.
// Расчёт на исполнителя, который ничего не додумывает: всё, что можно сделать программой, делает программа.
'use strict';
const cellOf = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' / '), short = (s, n = 60) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n).trim() + '…' : s; };
const NAMEV = { desktop: 'Компьютер', tablet: 'Планшет', phone: 'Телефон' }, WIDTH = { desktop: PAGE.d, tablet: PAGE.t, phone: PAGE.m };
const table = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map(r => `| ${r.join(' | ')} |`).join('\n')}`;
const cardOf = s => s.file.replace('sections/', 'blocks/').replace('.html', '.md');
// Высокий снимок режет Shots в native/main.swift, здесь те же числа.
const tilesOf = (s, k) => s[k] === 'hidden' ? [] : Array.from({ length: Math.max(1, Math.ceil(s[k].height * (k === 'phone' ? 2 : 1) / 2400)) }, (_, i) => `reference/${k}/${i ? s.shot.replace('.png', `-${i + 1}.png`) : s.shot}`);
// К какой ссылке относится подложка или фото карточки: адрес у них общий.
function hrefOwner(s, SL) {
  const own = s.els.filter(e => SL[e.id] && ['text', 'button'].includes(e.type) && href(e.link)), out = {}, mid = e => [e.x + e.w / 2, e.y + e.h / 2];
  for (const e of s.els) if (!own.includes(e) && ['box', 'image', 'video'].includes(e.type) && href(e.link)) { const [x, y] = mid(e), L = own.filter(o => href(o.link) === href(e.link)).sort((a, b) => Math.hypot(mid(a)[0] - x, mid(a)[1] - y) - Math.hypot(mid(b)[0] - x, mid(b)[1] - y)); if (L[0]) out[e.id] = SL[L[0].id]; }
  return out;
}
// Таблица данных: что сейчас стоит в каждом месте. Исполнитель меняет только значения.
function dataOf(plan, path) {
  const slotsOut = {}, q = P.sections.map(s => ({ s, maps: mapsOf(s) }));
  plan.forEach((s, i) => {
    for (const e of s.elements) { if (!e.slot || slotsOut[e.slot]) continue; const o = { block: `${i + 1}. ${s.name}` }, pic = DEV.map(v => e[KEY[v]]?.file).find(Boolean);
      if (e.type === 'image') { if (e.slides?.length) o.photos = [pic, ...e.slides]; else { o.photo = pic || ''; o.alt = e.alt || ''; } } else if (e.type === 'video') o.video = pic || ''; else { o.text = e.style.text || ''; if (e.type === 'form') o.fields = String(e.fields || '').split('\n').filter(Boolean); if (e.link) o.href = e.link; }
      slotsOut[e.slot] = o; }
    if (P.admin.fill) { const { s: sec, maps } = q[i], SL = slots(), L = [...drops(sec, maps).map(({ e, sub }) => [SL[e.id], sub]), ...menuItems(sec, maps).map(m => [SL[m.id], m.sub])]; for (const [base, sub] of L) if (base) sub.forEach((u, j) => { slotsOut[`${base}-sub-${j + 1}`] ||= { block: `${i + 1}. ${s.name}`, text: u.t, href: href(u.l) || '#' }; }); }
  });
  return { title: P.name, lang: lang(), files_url: '', colors: Object.fromEntries(Object.entries(P.theme).filter(([, v]) => HEX6.test(v))), slots: slotsOut, files: Object.fromEntries(Object.values(path).map(p => [p, ''])) };
}
const DOES = { text: 'текст', button: 'кнопка', image: 'картинка', video: 'видео', box: 'фигура', form: 'форма', html: 'вставка HTML', lottie: 'анимация Lottie' };
const ctlName = e => e.control ? ({ next: 'стрелка вперёд', prev: 'стрелка назад', pair: 'две стрелки листания', pause: 'кнопка паузы' })[e.control.action] || 'управление' : '';
const filesOfEl = e => [...new Set([...DEV.map(v => e[KEY[v]]?.file), ...(e.slides || [])].filter(Boolean))];
const whatIs = e => ctlName(e) || (e.type === 'text' && /^h\d$/.test(e.tag || '') ? 'заголовок' : DOES[e.type] || e.type) + (e.card ? `, карточка ${e.card.index}` : '');

function blockText(s, i, plan) {
  const vis = Object.keys(NAMEV), prev = plan[i - 1], next = plan[i + 1], slotted = s.elements.filter(e => e.slot), files = new Map(), n = {}; for (const e of s.elements) { n[e.type] = (n[e.type] || 0) + 1; for (const f of filesOfEl(e)) files.set(f, [...(files.get(f) || []), e.id]); }
  const only = s.elements.filter(e => vis.some(k => e[k] === 'hidden') && vis.some(k => e[k] !== 'hidden')), menu = vis.filter(k => s[k].menu), src = P.sections[i], beh = [];
  if (menu.length) beh.push(`Нажми кнопку с тремя полосками (${menu.map(k => NAMEV[k].toLowerCase()).join(' и ')}): открылась панель, видны пункты ${s[menu[0]].menu.links.map(l => `«${l.text}»`).join(', ')}. Крестик, фон и Esc закрывают её. Сравни с ${menu.map(k => `\`reference/${k}/menu-open.png\``).join(' и ')}.`);
  if (s.elements.some(e => e.control && e.control.action !== 'pause')) beh.push('Нажми стрелки: карточки или фото сменились, рамки остались на месте.');
  if (s.elements.some(e => e.control?.action === 'pause')) beh.push('Нажми паузу: фото перестали меняться сами.');
  if (src.els.some(e => e.cd && /^tabs?$/.test(e.cd[0]))) beh.push('Нажми каждую вкладку: она стала активной, содержимое сменилось.');
  if (src.els.some(e => e.fold)) beh.push('Нажми на вопрос: ответ раскрылся, всё ниже сдвинулось. Нажми ещё раз: закрылся.');
  if (src.els.some(e => e.an === 'count')) beh.push('Долистай до цифр: они набегают от нуля до значения в тексте.');
  if (src.els.some(e => e.an && e.an !== 'count' && !['loop', 'hover'].includes(whenOf(e)))) beh.push(`Долистай до блока: элементы плавно появились.${P.once ? '' : ' Уйди выше и вернись: появление сыграло снова.'}`);
  if (src.els.some(e => e.hv)) beh.push('Наведи мышь на карточки и кнопки: вид меняется.');
  const num1 = vis.map(k => `${NAMEV[k]}: ${s[k] === 'hidden' ? 'блока нет' : `ширина ${WIDTH[k]}, высота ${s[k].height}, фон \`${s[k].background}\`${s[k].sticky ? ', закреплён сверху' : ''}${s[k].menu ? `, кнопка меню x ${s[k].menu.x}, y ${s[k].menu.y}, ${s[k].menu.w}×${s[k].menu.h}, панель: фон \`${s[k].menu.panel.bg}\`, текст \`${s[k].menu.panel.ink}\`, размер ${s[k].menu.panel.size}, ширина ${s[k].menu.panel.width || 'весь экран'}` : ''}`}`);
  return `# Блок ${i + 1} из ${plan.length}: ${s.name}

${s.note ? `**Задача от пользователя:** ${s.note.replace(/\n/g, ' ')}\n\n` : ''}${table(['Что', 'Значение'], [
    ['Готовый код', `\`${s.file}\`. После сборки бери \`gotovo/paste/${s.file.split('/')[1]}\``],
    ['Где стоит', `${prev ? `сразу после блока «${cellOf(prev.name)}»` : 'первый на странице'}, ${next ? `перед блоком «${cellOf(next.name)}»` : 'последний на странице'}`],
    ['Как узнать в коде', `\`<section class="s" id="b-${s.id}">\``], ['Якорь для ссылок', `\`#${s.anchor}\``],
    ...vis.map(k => [`Снимок: ${NAMEV[k].toLowerCase()}`, tilesOf(s, k).map(f => `\`${f}\``).join(', ') || 'на этом устройстве блока нет'])])}

Внутри ${s.elements.length} элементов: ${Object.entries(n).map(([t, k]) => `${DOES[t] || t} × ${k}`).join(', ')}.

## Размеры блока

${bullets(num1)}

## Данные из админки

${slotted.length ? table(['Код места в `data.json`', 'Что это', 'Что стоит сейчас', 'Элемент'], [...new Map(slotted.map(e => [e.slot, e])).values()].map(e => [`\`${e.slot}\``, whatIs(e), e.style.text ? `«${cellOf(short(e.style.text))}»${e.link ? ` → \`${cellOf(e.link)}\`` : ''}` : filesOfEl(e).map(f => `\`${f}\``).join(', ') || 'пусто', slotted.filter(q => q.slot === e.slot).map(q => `\`#${q.id}\``).join(', ')])) + '\n\nЗначения меняй в `data.json`, а не в коде: `tools.py` сам поставит их во все нужные места.' : 'Нет. Блок переносится как есть.'}

## Файлы блока

${files.size ? table(['Файл', 'В каком элементе стоит'], [...files].map(([f, l]) => [`\`${f}\``, l.map(x => `\`#${x}\``).join(', ')])) : 'Картинок нет.'}

## Элементы и их места

Строки идут снизу вверх по слоям: чем ниже строка в таблице, тем ближе элемент к зрителю. В коде порядок такой же, не меняй его.
x и y считаются от левого верхнего угла блока, дальше ширина × высота, в пикселях макета.

${table(['Элемент', 'Что это', 'Содержимое', 'Компьютер', 'Планшет', 'Телефон'], s.elements.map(e => [`\`#${e.id}\``, whatIs(e), e.style.text ? `«${cellOf(short(e.style.text, 90))}»` : filesOfEl(e).map(f => `\`${f.split('/').pop()}\``).join(', ') || '', ...vis.map(k => posOf(e[k]))]))}
${only.length ? `\nНекоторые элементы видны не на всех устройствах. Это не ошибка, не удаляй их: ${only.slice(0, 40).map(e => `\`#${e.id}\``).join(', ')}${only.length > 40 ? ` и ещё ${only.length - 40}` : ''}.\n` : ''}
## Вид элементов

Всё это уже записано в готовом коде. Список нужен, чтобы сверить спорное место.

${bullets(s.elements.map(styleLine))}

## Проверь этот блок

${[`Порядок блоков правильный: ${prev ? `выше «${prev.name}»` : 'выше ничего нет'}, ${next ? `ниже «${next.name}»` : 'ниже ничего нет'}.`, ...vis.filter(k => s[k] !== 'hidden').map(k => `${NAMEV[k]}, ширина окна ${WIDTH[k]}: блок выглядит как на ${tilesOf(s, k).map(f => `\`${f}\``).join(', ')}.`), 'Все картинки загрузились, серых прямоугольников и значков битой картинки нет.', ...beh].map(t => `- [ ] ${t}`).join('\n')}
`;
}
const posOf = g => !g || g === 'hidden' ? 'не виден' : `x ${g.x}, y ${g.y}, ${g.w}×${g.h}${g.fontSize ? `, шрифт ${g.fontSize}` : ''}`;
const animText = a => a ? `${animLabel(a.name)}, ${TRIGGERS[a.when].toLowerCase()}, ${a.seconds} с${a.delay ? `, задержка ${a.delay} с` : ''}` : 'нет';
const STYLE_RU = { mirror: 'отражение', text: 'текст', color: 'цвет', fontFamily: 'шрифт', fontWeight: 'толщина', lineHeight: 'высота строки', letterSpacing: 'разрядка', textAlign: 'выравнивание', underline: 'подчёркивание', italic: 'курсив', uppercase: 'прописные', background: 'фон', radius: 'скругление', border: 'рамка', shadow: 'тень', opacity: 'прозрачность', rotate: 'поворот', objectFit: 'заполнение', objectPosition: 'кадр', animation: 'анимация', borderStyle: 'вид рамки', textShadow: 'тень текста', textGradient: 'градиент текста', filter: 'фильтр', backdrop: 'размытие под элементом', blend: 'наложение', clip: 'обрезка', singleLine: 'в одну строку', hover: 'при наведении', afterScroll: 'после прокрутки', fixedOnScreen: 'закреплён на экране', ranges: 'части текста' };
const styleText = (k, v) => k === 'animation' ? animText(v) : k === 'ranges' ? (v || []).map(q => `«${cellOf(q.t ?? q.text ?? '')}» ${Object.entries(q).filter(([f]) => !['t', 'text'].includes(f)).map(([f, x]) => `${f}: ${x}`).join(', ')}`).join('; ') || 'нет' : v == null ? 'нет' : cellOf(v);
const styleLine = e => `\`#${e.id}\`: ${[...Object.entries(e.style).filter(([k, v]) => v != null && k !== 'text' && !(k === 'fontFamily' && v === fontCss(''))).map(([k, v]) => `${STYLE_RU[k]} ${styleText(k, v)}`), e.tag && `тег ${e.tag}`, e.link && `ссылка ${e.link}`, e.card && `карточка ${e.card.index} набора ${e.card.set}`, ctlName(e), e.slides?.length && `слайды: ${e.slides.join(', ')}`, e.submenu && `подпункты: ${e.submenu.map(q => cellOf(q.text)).join(', ')}`, e.words && `слова по очереди: ${e.words.w.map(cellOf).join(', ')}`, e.answer && `ответ по нажатию «${cellOf(e.answer)}»`, e.onScroll && 'движется вслед за прокруткой', e.loop && `постоянно движется: ${animLabel(e.loop.name)}, ${e.loop.seconds} с`, e.alt && `описание «${cellOf(e.alt)}»`].filter(Boolean).join('; ') || 'без особых стилей'}${Object.keys(NAMEV).filter(k => e[k].changes).map(k => `. **${NAMEV[k]}, отличия:** ${Object.entries(e[k].changes).map(([f, v]) => `${STYLE_RU[f]} ${styleText(f, v)}`).join('; ')}`).join('')}`;

// Каждый файл и его место на странице.
function filesText(plan, path) {
  const at = {}; plan.forEach((s, i) => s.elements.forEach(e => filesOfEl(e).forEach(f => (at[f] ||= []).push(`блок ${i + 1} «${s.name}» \`#${e.id}\`${e.slot ? ` (\`${e.slot}\`)` : ''}`))));
  const rows = Object.entries(path).map(([id, f]) => { const a = P.assets[id], font = a.kind === 'font'; return [`\`${f}\``, font ? `шрифт «${cellOf(a.sub || a.family)}», ${num(a.weight, 400)}${a.of ? `, стоит вместо «${cellOf(a.of)}»` : ''}` : f.startsWith('assets/svg/') ? 'SVG' : f.startsWith('assets/video/') ? 'видео' : 'картинка', a.w && a.h ? `${Math.round(a.w)}×${Math.round(a.h)}` : '', font ? 'подключён в `style.css` правилом `@font-face`' : (at[f] || ['не используется']).slice(0, 6).join('; ') + ((at[f] || []).length > 6 ? ` и ещё ${at[f].length - 6}` : '')]; });
  return `# Куда идёт каждый файл\n\nВсего файлов в \`assets/\`: ${rows.length}. Загружай все, даже если картинка кажется лишней: часть видна только на телефоне или планшете.\nПереименовывать файлы нельзя: их имена записаны в коде.\n\n${table(['Файл', 'Что это', 'Размер', 'Где стоит'], rows)}\n`;
}
function dataText(data, plan) {
  const size = {}; for (const s of plan) for (const e of s.elements) if (e.slot && !size[e.slot]) { const on = Object.keys(NAMEV).filter(k => e[k] !== 'hidden'); size[e.slot] = on.length ? `${Math.round(e[on[0]].w)}×${Math.round(e[on[0]].h)}${on.length < 3 ? ', только ' + on.map(k => NAMEV[k].toLowerCase()).join(' и ') : ''}` : ''; }
  const kind = o => 'photos' in o ? 'фото слайдера' : 'photo' in o ? 'фото' : 'video' in o ? 'видео' : 'fields' in o ? 'форма: надпись на кнопке и поля' : 'href' in o ? 'текст и ссылка' : 'текст', now = o => o.text != null ? `«${cellOf(short(o.text))}»${o.href ? ` → \`${cellOf(o.href)}\`` : ''}` : [].concat(o.photos || o.photo || o.video || []).map(f => `\`${f.split('/').pop()}\``).join(', ') || 'пусто';
  const L = Object.entries(data.slots), B = [...new Set(L.map(([, o]) => o.block))];
  return `# Какие данные куда вставить

Таблица показывает все места сайта, куда приходят данные из админки. Мест: ${L.length}.
Сами значения меняются в файле \`data.json\`. Код места (первый столбец) не меняй.

## Как заполнять \`data.json\`

- **Текст.** Поменяй \`text\`. Перенос строки пиши как \`\\n\`. Кавычки внутри текста пиши как \`\\"\`.
- **Ссылка.** Поменяй \`href\`. Адрес можно полный (\`https://…\`) или внутренний (\`/news\`).
- **Фото.** В \`photo\` поставь адрес картинки (\`https://…\`) или положи файл в папку \`moi-foto\` рядом с \`data.json\` и напиши \`moi-foto/имя.jpg\`. В \`alt\` опиши одной фразой, что на фото. Не знаешь, что на фото: поставь \`"alt": ""\`.
- **Фото слайдера.** \`photos\` это список. Можно поставить больше или меньше фото, чем сейчас.
- **Форма.** \`text\` это надпись на кнопке, \`fields\` это список полей.
- **Видео.** В \`video\` поставь адрес файла mp4.
- **Цвета.** Раздел \`colors\`. Формат только такой: \`#1a2b3c\`. Программа заменит цвет везде, и в SVG тоже.
- **Название страницы и язык.** Поля \`title\` и \`lang\` в начале файла.
- **Лишний подпункт меню.** У мест с \`-sub-\` поставь \`"text": ""\`: программа уберёт подпункт, а если убраны все, то и стрелочку у ссылки.
- **Нет данных для места.** Не трогай его: останется заглушка, и программа внесёт её в список. Придумывать данные нельзя.
- Поле \`block\` это подсказка, где место находится. Его не меняй.

${B.map(b => `## ${b}\n\n${table(['Код места', 'Что нужно', 'Что стоит сейчас', 'Размер на экране'], L.filter(([, o]) => o.block === b).map(([k, o]) => [`\`${k}\``, kind(o), now(o), size[k] || (/-sub-/.test(k) ? 'подпункт меню' : '')]))}`).join('\n\n')}
`;
}
const spanText = plan => plan.map((s, i) => [i + 1, cellOf(s.name), `\`${cardOf(s)}\``, `\`${s.file}\``, ...Object.keys(NAMEV).map(k => s[k] === 'hidden' ? 'нет' : s[k].height)]);
function specText(plan) {
  return `# ТЗ: ${P.name}

Общие правила для всей страницы. Подробности каждого блока лежат в его карточке, в папке \`blocks/\`.

## Страница сверху вниз

${table(['№', 'Блок', 'Карточка', 'Код', 'Высота: компьютер', 'планшет', 'телефон'], spanText(plan))}

## Три устройства

Размеры в пикселях макета: компьютер ${PAGE.d}, планшет ${PAGE.t}, телефон ${PAGE.m}. x и y отсчитываются от левого верхнего угла блока, центр страницы: ${PAGE.d / 2}, ${PAGE.t / 2} и ${PAGE.m / 2}.

${table(['Устройство', 'Когда включается', 'Масштаб `--u`'], DEV.map(v => [VIEWS[v], `\`${MEDIA[v]}\``, `ширина экрана / ${PAGE[v]}, не больше ${UMAX[v]}`]))}

Все размеры в коде записаны как \`calc(число * var(--u))\`. Число это пиксели макета. Переменную \`--u\` задаёт \`style.css\`.

## Цвета и шрифт

${table(['Имя в `data.json`', 'Цвет', 'Для чего'], Object.entries(P.theme).filter(([, v]) => /^#/.test(v)).map(([k, v]) => [`\`${k}\``, `\`${v}\``, ({ bg: 'фон страницы', soft: 'светлые подложки', ink: 'основной текст', accent: 'кнопки и акценты', dark: 'тёмные блоки', second: 'второй акцент' })[k] || '']))}

Шрифт сайта: \`${fontCss('')}\`.${otherColors()}
`;
}
// Проверка места каждого элемента прямо в браузере.
function checkText(plan) {
  const E = {}; P.sections.forEach(s => { const maps = mapsOf(s); for (const v of DEV) if (!over(s, v).hide) (E[KEY[v]] ||= []).push({ id: 'b-' + s.id, n: s.name, h: r1(layout(s, v).h), e: s.els.filter(e => seenOn(s, e, maps).includes(v)).map(e => { const g = maps[v].map[e.id], q = eff(e, v), full = /50vw/.test(outerCss(q, g, U, v, true)); return [e.id, r1(g.x), r1(g.y), r1(g.w), r1(g.h), (q.type === 'text' ? 't' : '') + (full ? 'f' : '') + (e.fix ? 'x' : ''), ['text', 'button'].includes(q.type) ? r1(g.size ?? q.size ?? 18) : 0, q.type === 'text' ? num(q.lh, 1.4) : 0, ['text', 'button'].includes(q.type) ? fontCss(q.font).split(',')[0].replace(/["']/g, '').trim() : '']; }) }); });
  return CHECK_JS.replace('/*DATA*/', () => JSON.stringify({ w: WIDTH, m: Object.fromEntries(DEV.map(v => [KEY[v], MEDIA[v]])), s: E, f: [...new Set(usedFonts().map(k => P.assets[k].sub ? P.assets[k].of + ' Fallback' : P.assets[k].family))].filter(Boolean) }));
}
const CHECK_JS = String.raw`// Сверяет готовую страницу с эталоном: место и размер каждого элемента, шрифты, картинки, порядок блоков.
// Как запустить: открой страницу, открой консоль браузера, вставь весь этот файл и нажми Enter.
// Нужны три запуска: ширина окна 1440, 834 и 390.
(function () {
  var D = /*DATA*/;
  var NAME = { desktop: 'Компьютер', tablet: 'Планшет', phone: 'Телефон' }, out = [], bad = 0;
  function err(what, fix) { bad++; if (bad <= 40) out.push('ОШИБКА ' + bad + '. ' + what + '\n   Что сделать: ' + fix); }
  var k = Object.keys(D.m).filter(function (k) { return matchMedia(D.m[k]).matches; })[0] || 'desktop', W = D.w[k];
  if (Math.abs(innerWidth - W) > 20) out.push('Ширина окна сейчас ' + innerWidth + '. Поставь ' + W + ' и запусти ещё раз: снимки сделаны на ней.');
  if (!document.documentElement.classList.contains('js')) err('Не работает script.js', 'подключи его один раз. Если вставляешь блоки по одному, самым первым вставь 00-common.html');
  var n = document.querySelectorAll('.s').length, u = parseFloat(getComputedStyle(document.querySelector('.c') || document.body).width) / W, last = null, seen = {};
  if (!n) err('На странице нет ни одного блока', 'вставь блоки из gotovo/paste по порядку номеров');
  D.s[k].forEach(function (s) {
    var S = document.querySelectorAll('[id="' + s.id + '"]'), b = S[0];
    if (!b) return err('Нет блока «' + s.n + '»', 'вставь его код, в нём есть id="' + s.id + '"');
    if (S.length > 1) err('Блок «' + s.n + '» стоит ' + S.length + ' раза', 'оставь один');
    if (last && !(last.b.compareDocumentPosition(b) & 4)) err('Блок «' + s.n + '» стоит выше блока «' + last.n + '»', 'поменяй их местами'); last = { b: b, n: s.n };
    if (Math.abs(b.offsetWidth - document.documentElement.clientWidth) > 20) err('Блок «' + s.n + '» шириной ' + b.offsetWidth + ', а окно ' + document.documentElement.clientWidth, 'админка вставила его в узкую колонку. Выбери шаблон во всю ширину или добавь в стили: .s{width:100vw;margin-left:calc(50% - 50vw)}');
    var h = b.offsetHeight / u; if (h < s.h - 3) err('Блок «' + s.n + '» ниже эталона: ' + Math.round(h) + ' вместо ' + s.h, 'проверь, что style.css подключён целиком'); else if (h > s.h + 3) out.push('Блок «' + s.n + '» выше на ' + Math.round(h - s.h) + ': так и должно быть, если настоящий текст длиннее заглушки.');
    s.e.forEach(function (q) {
      var e = document.getElementById(q[0]), f = q[5], T = '«' + s.n + '», элемент #' + q[0]; seen[q[0]] = 1;
      if (e && e.hidden) return; if (!e) return err(T + ' пропал', 'верни его из готового кода блока'); if (getComputedStyle(e).display === 'none') return err(T + ' не виден, а должен', 'не меняй стили display и @media');
      if (f.indexOf('x') >= 0) return; var x = e.offsetLeft / u, y = e.offsetTop / u, w = e.offsetWidth / u, d = [];
      if (f.indexOf('f') < 0) { if (Math.abs(x - q[1]) > 2) d.push('x ' + Math.round(x) + ' вместо ' + q[1]); if (Math.abs(w - q[3]) > 2) d.push('ширина ' + Math.round(w) + ' вместо ' + q[3]); }
      if (Math.abs(y - q[2]) > 2) d.push('y ' + Math.round(y) + ' вместо ' + q[2]);
      if (f.indexOf('t') < 0 && !e.style.height && Math.abs(e.offsetHeight / u - q[4]) > 2) d.push('высота ' + Math.round(e.offsetHeight / u) + ' вместо ' + q[4]);
      var i = [].filter.call(e.children, function (c) { return getComputedStyle(c).display !== 'none'; })[0]; if (q[6] && i && !e.dataset.fit) { var z = parseFloat(getComputedStyle(i).fontSize) / u; if (Math.abs(z - q[6]) > .6) d.push('шрифт ' + z.toFixed(1) + ' вместо ' + q[6]); var C = getComputedStyle(i), lh = parseFloat(C.lineHeight) / z / u; if (q[7] && Math.abs(lh - q[7]) > .06) d.push('высота строки ' + (lh ? lh.toFixed(2) : 'обычная') + ' вместо ' + q[7]); var ff = C.fontFamily.split(',')[0].replace(/["']/g, '').trim(); if (q[8] && ff.toLowerCase() !== q[8].toLowerCase()) d.push('шрифт «' + ff + '» вместо «' + q[8] + '»'); }
      if (d.length) err(T + ': ' + d.join(', '), 'стили админки перебили готовые. Верни код из gotovo и убери чужое правило для этого элемента');
    });
  });
  [].forEach.call(document.querySelectorAll('.s [id]'), function (e) { if (document.querySelectorAll('[id="' + e.id + '"]').length > 1 && !e.dblSeen) { e.dblSeen = 1; if (seen[e.id] === 1) { seen[e.id] = 2; err('Элемент #' + e.id + ' стоит на странице дважды', 'убери повтор'); } } });
  [].forEach.call(document.images, function (i) { if (i.closest('.s') && i.complete && !i.naturalWidth) err('Не загрузилась картинка ' + i.getAttribute('src'), 'загрузи этот файл и проверь files_url или files в data.json'); });
  if (document.fonts) D.f.forEach(function (f) { var L = []; document.fonts.forEach(function (x) { if (x.family.replace(/["']/g, '') === f) L.push(x.status); }); if (!L.length) err('Не подключён шрифт ' + f, 'в стилях должны быть правила @font-face из style.css'); else if (L.every(function (s) { return s === 'error'; })) err('Не загрузился файл шрифта ' + f, 'загрузи папку assets/fonts и проверь адрес'); });
  if (document.documentElement.scrollWidth > innerWidth + 1) err('Страница ездит вбок: ' + document.documentElement.scrollWidth + ' при окне ' + innerWidth, 'ищи элемент админки шире экрана, готовые блоки не меняй');
  if (bad > 40) out.push('И ещё ошибок: ' + (bad - 40) + '. Сначала исправь первые: остальные часто пропадают вместе с ними.');
  var t = NAME[k] + ', ширина ' + innerWidth + ': ' + (bad ? 'ошибок ' + bad : 'ВСЁ СОВПАЛО С ЭТАЛОНОМ') + (out.length ? '\n' + out.join('\n') : ''); console.log(t); return t;
})();
`;
// Сборщик и проверка внутри ZIP. Работает на обычном Python, без установки.
const TOOLS_PY = String.raw`#!/usr/bin/env python3
"""Собирает готовый сайт из эталона и data.json, потом проверяет его.

  python3 tools.py build            собрать папку gotovo
  python3 tools.py check            проверить gotovo/index.html
  python3 tools.py check ПУТЬ       проверить другой файл или адрес https://...

Ничего устанавливать не нужно. Файлы эталона программа не меняет.
"""
import html, json, os, re, shutil, sys, urllib.request

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(ROOT, 'gotovo')
sys.stdout.reconfigure(encoding='utf-8')


def read(*p):
    with open(os.path.join(ROOT, *p), encoding='utf-8') as f:
        return f.read()


def write(text, *p):
    p = os.path.join(OUT, *p)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8') as f:
        f.write(text)


def stop(text):
    print('СТОП. ' + text)
    sys.exit(1)


def load():
    try:
        d = json.loads(read('data.json'))
    except ValueError as e:
        stop('В data.json ошибка записи: %s. Чаще всего это лишняя или пропущенная запятая или кавычка внутри текста без \\ перед ней.' % e)
    base = json.loads(read('layout.json'))['data']
    for k in d.get('slots', {}):
        if k not in base['slots']:
            stop('В data.json есть место «%s», которого нет на сайте. Коды мест менять нельзя: возьми их из исходного data.json в архиве.' % k)
    for k, v in d.get('colors', {}).items():
        if not re.fullmatch(r'#[0-9a-fA-F]{6}', str(v)):
            stop('Цвет %s записан как «%s». Нужно шесть знаков после решётки, например #1a2b3c.' % (k, v))
    return d, base


def end_of(text, start, tag):
    """Конец элемента, который открывается в позиции start."""
    deep = 0
    for m in re.finditer(r'<(/?)%s\b[^>]*>' % tag, text[start:]):
        deep += -1 if m[1] else 1
        if deep == 0:
            return start + m.end()
    stop('В коде не закрыт тег <%s>.' % tag)


def attr(tag, name, value):
    value = html.escape(str(value), quote=True)
    if re.search(r'\s%s="[^"]*"' % name, tag):
        return re.sub(r'(\s%s=")[^"]*"' % name, lambda m: m[1] + value + '"', tag, count=1)
    return tag[:-1] + ' %s="%s">' % (name, value)


def out_link(tag, href):
    tag = re.sub(r'\s(target|rel)="[^"]*"', '', tag)
    return tag[:-1] + ' target="_blank" rel="noopener">' if re.match(r'https?:', href) else tag


def dress(body, text):
    """Новый текст с оформлением старого: подчёркнутая строка остаётся подчёркнутой, неразрывное время неразрывным."""
    lines, tag = [[]], ''
    for m in re.finditer(r'(<span\b[^>]*>)|(</span>)|([^<]+)|(<[^>]*>)', body):
        if m[1]:
            if tag:
                return html.escape(text, quote=False)
            tag = m[1]
        elif m[2]:
            tag = ''
        elif m[3]:
            for i, s in enumerate(m[3].split('\n')):
                if i:
                    lines.append([])
                if s:
                    lines[-1].append((tag, html.unescape(s)))
        else:
            return html.escape(text, quote=False)
    res = []
    for i, s in enumerate(text.split('\n')):
        runs = lines[i] if i < len(lines) else []
        on = [n for n, r in enumerate(runs) if r[0]]
        a = ''.join(r[1] for r in runs[:on[0]]) if on else ''
        b = ''.join(r[1] for r in runs[on[0] + 1:]) if on else ''
        if len(on) == 1 and s.startswith(a) and s.endswith(b) and len(s) > len(a) + len(b):
            mid = s[len(a):len(s) - len(b)]
            s = html.escape(a, quote=False) + runs[on[0]][0] + html.escape(mid, quote=False) + '</span>' + html.escape(b, quote=False)
        else:
            s = html.escape(s, quote=False)
        res.append(s)
    return '\n'.join(res)


def fill_one(el, new, old, up):
    """Один элемент с data-slot: меняем текст, ссылку, фото или видео."""
    if el.startswith('<a '):  # пункт меню
        if not new.get('text', '').strip():
            return ''
        head = el[:el.index('>') + 1]
        if 'href' in new:
            head = out_link(attr(head, 'href', new['href'] or '#'), new['href'] or '#')
        return head + html.escape(new.get('text', ''), quote=False) + '</a>'
    if 'fields' in new:  # форма
        form = '<form onsubmit="return false">' + ''.join('<input name="field%d" placeholder="%s" aria-label="%s">' % (i, html.escape(f), html.escape(f)) for i, f in enumerate(new['fields'], 1))
        el = re.sub(r'<form\b.*?(?=<button)', lambda m: form, el, flags=re.S)
        return re.sub(r'(<button[^>]*>)[^<]*', lambda m: m[1] + html.escape(new.get('text') or '', quote=False), el)
    res, pos = '', 0
    for m in re.finditer(r'<(a|span|div)\b[^>]*\sclass="i"[^>]*>|<(a|span|div)\sclass="i"[^>]*>', el):
        if m.start() < pos:
            continue
        tag, end = m[1] or m[2], end_of(el, m.start(), m[1] or m[2])
        head, body = m[0], el[m.end():end - len(tag) - 3]
        if 'text' in new and new['text'] != old.get('text'):
            keep = body[body.index('<span class="fd"'):] if '<span class="fd"' in body else ''
            t = html.escape(new['text'], quote=False)
            body = ('<span>%s</span>' % t if 't-button' in el[:el.index('>')] else dress(body[:len(body) - len(keep)], new['text'])) + keep
        if new.get('href') and new['href'] != old.get('href'):
            if tag != 'a':
                head, tag = '<a' + head[1 + len(tag):], 'a'
            head = out_link(attr(head, 'href', new['href']), new['href'])
        pics = new.get('photos') or ([new['photo']] if new.get('photo') else [])
        was = old.get('photos') or [old.get('photo')]
        if pics and (pics != was or new.get('alt') != old.get('alt')):
            img = re.search(r'<img [^>]*>', body)
            one = img[0] if img else '<img src="" alt="" style="object-fit:cover" draggable="false">'
            if pics != was:
                one = attr(one, 'src', up + pics[0] if not re.match(r'https?:', pics[0]) else pics[0])
            if new.get('alt'):
                one = attr(one, 'alt', new['alt'])
            if pics != was:
                more = ''.join('<img class="sl" src="%s" alt="" style="object-fit:cover" draggable="false">' % html.escape(p if re.match(r'https?:', p) else up + p) for p in pics[1:])
                body = one + more
            else:
                body = body.replace(img[0], one, 1) if img else one
        if new.get('video') and new['video'] != old.get('video'):
            src = new['video'] if re.match(r'https?:', new['video']) else up + new['video']
            v = re.search(r'<video [^>]*>', body)
            body = attr(v[0], 'src', src) + '</video>' if v else '<video src="%s" style="object-fit:cover" muted loop playsinline autoplay></video>' % html.escape(src)
        res += el[pos:m.start()] + head + body + '</%s>' % tag
        pos = end
    return res + el[pos:]


def fill(text, d, base, up):
    hits = [m for m in re.finditer(r'<(\w+)\b[^<>]*\sdata-slot="([^"]+)"[^<>]*>', text)]
    for m in reversed(hits):
        new, old = d['slots'].get(m[2]), base['slots'].get(m[2])
        if new and old and new != old:
            end = end_of(text, m.start(), m[1])
            text = text[:m.start()] + fill_one(text[m.start():end], new, old, up) + text[end:]
    for m in reversed([m for m in re.finditer(r'<(\w+)\b[^<>]*\sdata-href-of="([^"]+)"[^<>]*>', text)]):
        new, old = d['slots'].get(m[2]), base['slots'].get(m[2])
        if new and old and new.get('href') and new['href'] != old.get('href'):
            end = end_of(text, m.start(), m[1])
            part = re.sub(r'<a\b[^>]*>', lambda a: out_link(attr(a[0], 'href', new['href']), new['href']), text[m.start():end])
            text = text[:m.start()] + part + text[end:]
    # Описания для незрячих повторяют подпись рядом: меняем и их.
    # Всё за один проход, иначе новая подпись, равная старой соседней, поменяется второй раз.
    q = lambda v: html.escape(v, quote=True)
    names = {}
    for k, s in d['slots'].items():
        a, b = base['slots'][k].get('text') or '', s.get('text') or ''
        if a != b and len(a) > 2 and b:
            names.setdefault(q(a), q(b))
    if names:
        text = re.sub(r'(\s(?:alt|aria-label)=")(%s)(?=": |"|: )' % '|'.join(re.escape(a) for a in sorted(names, key=len, reverse=True)), lambda m: m[1] + names[m[2]], text)
    # Убраны все подпункты: убираем пустой список и прячем стрелочку.
    for name in re.findall(r'<div class="dd" id="([^"]+)"></div>', text):
        text = text.replace('\n<div class="dd" id="%s"></div>' % name, '')
        text = re.sub(r'(<div class="e t-image"[^>]*)(\sdata-dd="%s")' % re.escape(name), r'\1 hidden\2', text)
    return re.sub(r'<button class="mt"(?:(?!</button>).)*</button></div><div class="mu"><div></div></div>', '</div>', text, flags=re.S)


def painter(d, base):
    pairs = {}
    for k, v in base['colors'].items():
        new = d.get('colors', {}).get(k, v)
        if new.lower() != v.lower():
            if v.lower() in pairs and pairs[v.lower()] != new:
                print('Внимание: два цвета сайта были одинаковыми (%s), поставлен первый.' % v)
            pairs.setdefault(v.lower(), new)
    if not pairs:
        return lambda t: t
    rgb = lambda c: [int(c[i:i + 2], 16) for i in (1, 3, 5)]

    def one(m):  # цвет, который отличается от цвета сайта на волосок, это тот же цвет
        c = m[0].lower()
        for old, new in pairs.items():
            if c == old or c not in ('#ffffff', '#000000') and all(abs(a - b) < 5 for a, b in zip(rgb(c), rgb(old))):
                return new
        return m[0]
    return lambda t: re.sub(r'#[0-9a-fA-F]{6}(?![0-9a-fA-F])', one, t)


def build():
    d, base = load()
    names = base['files']
    shutil.rmtree(OUT, ignore_errors=True)
    paint = painter(d, base)
    shutil.copytree(os.path.join(ROOT, 'assets'), os.path.join(OUT, 'assets')) if os.path.isdir(os.path.join(ROOT, 'assets')) else None
    for folder, _, files in os.walk(os.path.join(OUT, 'assets')):
        for f in files:
            if f.endswith('.svg'):
                p = os.path.relpath(os.path.join(folder, f), OUT)
                write(paint(read(p)), p)
    # Свои фото из папки рядом кладём к остальным файлам.
    for k, s in d['slots'].items():
        for key in ('photo', 'photos', 'video'):
            v = s.get(key)
            if not v:
                continue
            fresh = []
            for p in v if isinstance(v, list) else [v]:
                if not re.match(r'https?:', p) and p not in names:
                    src = os.path.join(ROOT, p)
                    if not os.path.isfile(src):
                        stop('Место %s: нет файла «%s». Положи его рядом с data.json в папку moi-foto или поставь адрес https://...' % (k, p))
                    to = 'assets/images/' + k + '-' + re.sub(r'[^A-Za-z0-9._-]+', '-', os.path.basename(p))
                    os.makedirs(os.path.join(OUT, 'assets/images'), exist_ok=True)
                    shutil.copy(src, os.path.join(OUT, to))
                    p = to
                fresh.append(p)
            s[key] = fresh if isinstance(v, list) else fresh[0]

    host = d.get('files_url', '').strip()
    own = {k: v.strip() for k, v in d.get('files', {}).items() if v and v.strip()}
    swap = {}
    for k, v in list(own.items()):
        if re.match(r'(https?:)?/', v):
            continue
        src = os.path.join(ROOT, v)
        if not os.path.isfile(src):
            stop('Раздел files, %s: нет файла «%s».' % (k, v))
        swap[k] = 'assets/images/new-' + re.sub(r'[^A-Za-z0-9._-]+', '-', os.path.basename(v))
        os.makedirs(os.path.join(OUT, 'assets/images'), exist_ok=True)
        shutil.copy(src, os.path.join(OUT, swap[k]))
        del own[k]

    def urls(text, up):
        def one(m):
            p = swap.get(m[2], m[2])
            if p in own:
                return m[1] + own[p]
            return m[1] + (host.rstrip('/') + '/' + p[len('assets/'):] if host else up + p)
        return re.sub(r'(["\'(]|&quot;)%s(assets/[^"\')&]+)' % re.escape(up), one, text)

    def page(text, up):
        return urls(fill(paint(text), d, base, up), up)

    index = page(read('index.html'), '')
    index = re.sub(r'<title>.*?</title>', lambda m: '<title>%s</title>' % html.escape(d.get('title') or base['title'], quote=False), index, count=1, flags=re.S)
    index = re.sub(r'(<html[^>]*\slang=")[^"]*', lambda m: m[1] + html.escape(d.get('lang') or base['lang']), index, count=1)
    write(index, 'index.html')
    write(urls(paint(read('style.css')), ''), 'style.css')
    write(read('script.js'), 'script.js')
    parts = []
    for f in sorted(os.listdir(os.path.join(ROOT, 'sections'))):
        parts.append(page(read('sections', f), '../'))
        write(parts[-1], 'paste', f)
    write('\n'.join(parts), 'paste', 'all.html')

    left = [k for k, s in base['slots'].items() if d['slots'].get(k, s) == s]
    print('Собрано: папка gotovo.')
    print('Блоков: %d. Мест с данными: %d, заполнено: %d, осталось заглушек: %d.' % (len(parts) - 1, len(base['slots']), len(base['slots']) - len(left), len(left)))
    if left:
        print('Заглушки: ' + ', '.join(left))
    pale = [k for k, s in d['slots'].items() if (s.get('photo') or '') != (base['slots'][k].get('photo') or '') and s.get('alt') == base['slots'][k].get('alt')]
    if pale:
        print('Фото новые, а описание alt старое, исправь в data.json: ' + ', '.join(pale))
    print('Адрес файлов: ' + (host or 'рядом со страницей, папка assets') + ('. Отдельных адресов: %d.' % len(own) if own else ''))
    print('Дальше: python3 tools.py check')


def check(target):
    d, base = load()
    plan = json.loads(read('layout.json'))['sections']
    bad = []

    def err(what, fix):
        bad.append('ОШИБКА %d. %s\n   Что сделать: %s' % (len(bad) + 1, what, fix))

    web = bool(re.match(r'https?:', target))
    try:
        if web:
            with urllib.request.urlopen(urllib.request.Request(target, headers={'User-Agent': 'Mozilla/5.0'}), timeout=30) as r:
                t = r.read().decode('utf-8', 'replace')
        else:
            with open(target, encoding='utf-8') as f:
                t = f.read()
    except OSError as e:
        stop('Не открывается %s: %s' % (target, e))
    at = -1
    for i, s in enumerate(plan, 1):
        n = len(re.findall(r'<section[^>]*\sid="b-%s"' % s['id'], t))
        if n != 1:
            err('Блок %d «%s» найден %d раз, нужен 1' % (i, s['name'], n), 'вставь gotovo/paste/%s ровно один раз' % os.path.basename(s['file']))
            continue
        p = t.index('id="b-%s"' % s['id'])
        if p < at:
            err('Блок %d «%s» стоит не на своём месте' % (i, s['name']), 'расставь блоки по номерам из PROMPT.md')
        at = max(at, p)
        lost = [e['id'] for e in s['elements'] if not re.search(r'\sid="%s"' % e['id'], t)]
        if lost:
            err('В блоке %d «%s» пропали элементы: %s' % (i, s['name'], ', '.join('#' + x for x in lost[:12])), 'вставь код блока заново целиком, ничего не вырезая')
    css = 'style.css' in t or '--u:' in t
    if not css:
        err('Не подключены стили', 'подключи style.css или вставь первым gotovo/paste/00-common.html')
    n = len(re.findall(r'<script[^>]*src="[^"]*script\.js', t)) + t.count("classList.add('js')")
    if n != 1:
        err('Скрипт подключён %d раз, нужен 1' % n, 'оставь один: script.js или 00-common.html')
    if web or target.endswith('index.html'):
        if 'name="viewport"' not in t:
            err('Нет строки viewport, на телефоне сайт будет мелким', 'добавь в <head>: <meta name="viewport" content="width=device-width,initial-scale=1">')
    plain = html.unescape(re.sub(r'</?span\b[^>]*>', '', t))
    for k, s in base['slots'].items():
        now = d['slots'].get(k, s)
        if now != s and now.get('text') and now['text'] != s.get('text') and now['text'] not in plain:
            err('На странице нет текста для места %s' % k, 'запусти python3 tools.py build ещё раз и вставь свежий код')
    folder = os.path.dirname(os.path.abspath(target))
    if not web:
        texts = [t] + ([open(os.path.join(folder, 'style.css'), encoding='utf-8').read()] if os.path.isfile(os.path.join(folder, 'style.css')) and 'style.css' in t else [])
        for p in sorted({p for x in texts for p in re.findall(r'["\'(]((?:\.\./)?assets/[^"\')&]+)', x)}):
            if not os.path.isfile(os.path.join(folder, p)):
                err('Нет файла %s' % p, 'скопируй папку gotovo/assets рядом со страницей или заполни files_url в data.json')
    print('Проверяю: ' + target)
    print('\n'.join(bad) if bad else 'КОД В ПОРЯДКЕ: все блоки, элементы, стили, скрипт и файлы на месте.')
    print('Дальше: проверь места элементов в браузере, это файл check.js, шаг 5 в PROMPT.md.' if not bad else 'Исправь и запусти проверку ещё раз.')
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    a = sys.argv[1:]
    if a[:1] == ['build']:
        build()
    elif a[:1] == ['check']:
        check(a[1] if len(a) > 1 else os.path.join(OUT, 'index.html'))
    else:
        print(__doc__)
`;
// Главный файл задания. Порядок такой: что сделать, чего нельзя, шаги с проверкой после каждого, что делать при ошибке, форма отчёта.
function promptText(plan, refs, data, path) {
  const q = leftovers(), kind = GOAL[P.admin.kind] ? P.admin.kind : 'repeat', fill = !!P.admin.fill, N = plan.length, els = plan.reduce((n, s) => n + s.elements.length, 0), nFiles = Object.keys(data.files).length, S = Object.entries(data.slots);
  const list = (t, a) => a.length ? `\n${t}\n\n${bullets(a)}\n` : '';
  const notes = [...plan.filter(s => s.note).map(s => `**${s.name}**: ${s.note.replace(/\n/g, ' ')}`), ...plan.flatMap(s => s.elements.filter(e => e.note).map(e => `**${s.name}**, \`#${e.id}\`${e.style.text ? ` («${short(e.style.text, 50)}»)` : ''}: ${e.note.replace(/\n/g, ' ')}`))];
  const forms = plan.filter(s => s.elements.some(e => e.type === 'form')).map(s => s.name), menu = plan.some(s => Object.keys(NAMEV).some(k => s[k].menu)), first = plan[0], pasteOf = s => `gotovo/paste/${s.file.split('/')[1]}`;
  const eText = S.find(([, o]) => o.text && !o.href), eLink = S.find(([, o]) => o.href && !/-sub-/.test(o.text)), ePhoto = S.find(([, o]) => o.photo), j = o => JSON.stringify(o);
  const sample = [eText && [eText, { ...eText[1], text: 'Настоящий текст из админки' }], eLink && [eLink, { ...eLink[1], text: 'Настоящая ссылка', href: 'https://example.org/page' }], ePhoto && [ePhoto, { ...ePhoto[1], photo: 'https://example.org/photo.jpg', alt: 'Дети в классе' }]].filter(Boolean);
  // Логотип школы крупный. Мелкий значок со словом logo в имени это знак чужого сервиса, его не меняют.
  const big = new Set(plan.flatMap(s => s.elements.flatMap(e => Object.values(e).filter(g => g?.file && Math.min(g.w, g.h) >= 45).map(g => g.file))));
  const where = P.admin.system?.trim(), logos = fill ? Object.values(path).filter(f => /logo/i.test(f) && big.has(f)).slice(0, 8) : [];
  return `# Задание: ${P.name}

${GOAL[kind]()}

**Сайт уже свёрстан и полностью работает.** Он лежит в этом архиве. Твоя работа: ${fill ? 'поставить в него данные из админки и ' : ''}перенести готовые файлы на место. Рисовать и верстать заново ничего не нужно.

## Четыре правила

1. Бери готовый код и вставляй его целиком. Свой HTML и CSS вместо него не пиши.
2. Иди по шагам, по порядку. В конце каждого шага написано, что должно получиться. Не получилось: исправь и только потом иди дальше.
3. Ничего не улучшай, не упрощай, не переставляй и не переписывай. Дизайн утверждён.
4. Чего-то не знаешь или не хватает доступа: задай пользователю один короткий вопрос. Не угадывай и не придумывай.
${P.admin.notes?.trim() ? `\n## Пожелания пользователя\n\nОни важнее всего остального в этом файле.\n\n${P.admin.notes.trim()}\n` : ''}${notes.length ? `\n## Задачи по конкретным местам\n\n${bullets(notes)}\n` : ''}
## Чего нельзя делать

${table(['Нельзя', 'Почему'], [
    ['Менять \`id\`, \`class\` и всё, что начинается с \`data-\`', 'по ним работают стили, меню, листание и анимации'],
    ['Переписывать на Tailwind, Bootstrap, flex, grid или компоненты', 'места элементов собьются'],
    ['Округлять размеры и убирать \`calc(… * var(--u))\`', 'сайт перестанет подстраиваться под экран'],
    ['Удалять элементы, которых «не видно»', 'они видны на другом устройстве'],
    ['Менять порядок строк внутри блока', 'порядок строк это порядок слоёв, что-то окажется под картинкой'],
    ['Перерисовывать SVG, менять иконки и шрифты на похожие', 'нужны ровно эти файлы'],
    ['Подключать \`script.js\` или \`00-common.html\` дважды', 'лишний код, стили начнут спорить друг с другом'],
    ['Переименовывать файлы', 'их имена записаны в коде'],
    ['Делать сайт «по картинке» со снимков', 'снимки нужны только для сверки, точные числа уже в коде'],
    ['Придумывать тексты, отзывы, цифры, цены и контакты', 'на сайт попадёт неправда']])}

## Что лежит в архиве

${table(['Файл или папка', 'Что это', 'Когда нужно'], [
    ['\`PROMPT.md\`', 'это задание', 'сейчас'],
    fill && ['\`data.json\`', 'все тексты, ссылки, фото и цвета сайта. **Меняешь только этот файл**', 'шаг 2'],
    fill && ['\`DATA.md\`', 'таблица: какой код места за что отвечает и где находится', 'шаг 2'],
    ['\`tools.py\`', 'программа: сама собирает готовый сайт и проверяет его', 'шаги 3 и 5'],
    ['\`blocks/\`', 'карточка на каждый блок: снимки, файлы, размеры, проверка', 'шаги 4 и 5'],
    ['\`check.js\`', 'проверка в браузере: сверяет место каждого элемента с эталоном', 'шаг 5'],
    ['\`reference/\`', 'снимки, как должно выглядеть. Папки \`desktop\`, \`tablet\`, \`phone\`', 'шаг 5'],
    ['\`FILES.md\`', 'таблица: какой файл из \`assets/\` в каком месте стоит', 'если не хватает картинки'],
    ['\`TZ.md\`', 'общие размеры, три устройства, цвета', 'если нужна справка'],
    ['\`index.html\`, \`style.css\`, \`script.js\`', 'эталон: готовый сайт. Не меняй', 'открыть и посмотреть'],
    ['\`sections/\`', 'код каждого блока отдельно. Не меняй', 'его берёт \`tools.py\`'],
    ['\`assets/\`', `картинки, SVG, видео и шрифты, файлов: ${nFiles}`, 'шаг 4'],
    ['\`layout.json\`', 'те же данные для программ', 'читать не нужно'],
    refs.length && ['\`examples/\`', 'чужие сайты, на которые ориентировался пользователь. На сайт не ставить', 'по желанию'],
    ['\`project.sitebuilder\`', 'исходник для программы «Сборщик сайтов»', 'читать не нужно']].filter(Boolean))}

## Блоки сайта сверху вниз

Их ${N}. На странице они должны стоять ровно в этом порядке.

${table(['№', 'Блок', 'Что вставлять', 'Карточка', 'Снимок для сверки'], plan.map((s, i) => [i + 1, cellOf(s.name), `\`${pasteOf(s)}\``, `\`${cardOf(s)}\``, `\`${(tilesOf(s, 'desktop')[0] || tilesOf(s, 'phone')[0] || '')}\``]))}

Папка \`gotovo\` появится на шаге 3.
${refs.some(r => r.note?.trim()) ? `\n## Заметки пользователя к примерам\n\nПользователь отметил, что ему понравилось на чужих сайтах. Нужное он уже поставил на сайт сам. Сам ничего не добавляй. Если заметка расходится с сайтом, напиши об этом в отчёте.\n\n${table(['Пример', 'Файл', 'Что понравилось'], refs.filter(r => r.note?.trim()).map(r => [cellOf(r.name), r.file ? `\`${r.file}\`` : r.url || '', cellOf(r.note.trim().replace(/\s*\n\s*/g, '; '))]))}\n` : ''}
---

## Шаг 1. Посмотри, что должно получиться

1. Распакуй архив и зайди в его папку. Все команды ниже запускай из неё.
2. Открой снимки \`reference/desktop/page.png\`, \`reference/tablet/page.png\` и \`reference/phone/page.png\`. Это вся страница целиком, уменьшенная.
3. Открой карточку первого блока \`${cardOf(first)}\` и посмотри, как она устроена. Остальные такие же.
4. ${kind === 'repeat' && !where ? 'Если пользователь не сказал, куда ставить сайт, спроси об этом.' : `Выясни две вещи про ${where ? `«${where}»` : kind === 'into' ? 'проект пользователя' : 'админку пользователя'}. Первое: куда можно вставить HTML-код или загрузить файлы. Второе: как загружаются картинки и какой у них потом адрес. Не знаешь: спроси пользователя.`}

**Должно получиться:** ты знаешь, что блоков ${N}, и знаешь, куда будешь их ставить.

## Шаг 2. ${fill ? 'Впиши данные в `data.json`' : 'Проверь `data.json`'}

${fill ? `Пользователь даёт данные по кодам мест (ID). Каждый код есть в \`DATA.md\` и в \`data.json\`. Мест: ${S.length}.

1. Открой \`data.json\`. Найди в разделе \`slots\` нужный код.
2. Поменяй значение справа от двоеточия. Сам код и слово \`block\` не меняй.
3. Сделай так для каждого места, для которого есть данные. Места нет в данных: оставь как есть и напиши о нём в отчёте. В данных сказано, что такого пункта нет: для подпункта меню поставь \`"text": ""\`, про остальное спроси.
4. Если пользователь дал цвета, поменяй их в разделе \`colors\`.
5. Поставь название страницы в \`title\` и язык в \`lang\`. Если название вкладки задаёт админка, поставь его ещё и там.

Пример на местах этого сайта. Было:

\`\`\`json
${sample.map(([[k, o]]) => `"${k}": ${j(o)}`).join(',\n')}
\`\`\`

Стало:

\`\`\`json
${sample.map(([[k], o]) => `"${k}": ${j(o)}`).join(',\n')}
\`\`\`

Правила для данных:

- Одно место может стоять на сайте в нескольких точках: например, ссылка есть и в шапке, и в меню телефона. Меняешь её один раз, программа ставит везде.
${data.slots['school-name'] ? '- `school-name` это название школы. Оно тоже стоит в нескольких точках.\n' : ''}${S.some(([k]) => /^links-photo-/.test(k)) ? '- Номера у быстрых ссылок совпадают: фото `links-photo-2` относится к ссылке `links-link-2`.\n' : ''}${S.some(([k]) => /-sub-/.test(k)) ? '- Места с `-sub-` это подпункты меню. «Page 1» временное название, настоящие даст админка. Подпункта нет: поставь ему `"text": ""`.\n' : ''}- Новости, события и ссылки приходят списком: первая запись идёт в места с номером 1, вторая с номером 2 и так далее. Записей меньше, чем мест: лишние места не трогай и напиши о них в отчёте.
- Текст длиннее заглушки: не сокращай его. Скрипт сам займёт свободное место рядом, чуть уменьшит подпись или сделает блок выше. Подпись в меню или на кнопке длиннее заглушки в полтора раза и больше: поставь как есть и напиши о ней в отчёте.
- Фото другого размера: не обрезай его. Рамка обрежет сама.` : `Содержимое сайта уже настоящее, менять его не нужно. Поменяй только \`title\` (название страницы), если пользователь дал другое.`}
- Если картинки загружаются в админку, адрес их папки впиши в \`files_url\`, например \`"https://school.example/uploads/site/"\`. Если админка даёт каждой картинке свой адрес, впиши адреса по одному в раздел \`files\` справа от имени файла. Если файлы будут лежать рядом со страницей, оставь \`files_url\` пустым.

**Должно получиться:** ${fill ? 'в `data.json` стоят все данные, которые дал пользователь, и ни одного выдуманного.' : '`files_url` заполнен или осознанно оставлен пустым.'}

## Шаг 3. Собери сайт одной командой

\`\`\`
python3 tools.py build
python3 tools.py check
\`\`\`

Первая команда создаёт папку \`gotovo\`:

- \`gotovo/index.html\`, \`style.css\`, \`script.js\`, \`assets/\`: готовый сайт целиком;
- \`gotovo/paste/00-common.html\`: общие стили и скрипт для вставки в админку;
- \`gotovo/paste/01-….html\` и дальше: блоки по одному;
- \`gotovo/paste/all.html\`: всё вместе одним куском.

**Должно получиться:** первая команда пишет «Собрано» и «Блоков: ${N}», вторая пишет «КОД В ПОРЯДКЕ». Если написано «СТОП» или «ОШИБКА», там же сказано, что сделать.

Нет Python: скажи об этом пользователю. Без него в файлах \`sections/\` и \`index.html\` найди \`data-slot="код места"\` и поменяй текст, \`href\` или \`src\` внутри этого элемента вручную, во всех точках с этим кодом.

## Шаг 4. Поставь сайт на место

Выбери **одну** строку, первую подходящую:

${table(['Что умеет место, куда ставим', 'Способ'], [['Это сервер, хостинг или проект с кодом, туда можно положить файлы', '**А**'], ['Это админка, в ней есть блок «HTML», «Свой код», «Embed» или похожий', '**Б**'], ['Это админка, в ней только одно поле для HTML на всю страницу', '**В**'], ['HTML-код вставить нельзя совсем', '**Г**']])}

**Способ А. Файлы.**
1. Скопируй всё из папки \`gotovo\`, кроме \`paste\`: \`index.html\`, \`style.css\`, \`script.js\` и папку \`assets\` целиком.
2. ${kind === 'into' ? 'Сначала посмотри, как в проекте устроены страницы. Сделай новую страницу по его правилам, а внутрь положи содержимое `<body>` из `gotovo/index.html` без изменений.' : 'Если в проекте своя обёртка страницы, перенеси в неё содержимое `<body>` из `gotovo/index.html` без изменений.'}
3. Подключи \`style.css\` в \`<head>\` один раз и \`script.js\` один раз. Нет в \`<head>\` строки \`<meta name="viewport" content="width=device-width,initial-scale=1">\`: добавь.

Пользователь назвал готовую страницу или место на ней (например, метки в коде): новую страницу не делай. Вставь содержимое \`<body>\` ровно в это место, пункт 3 выполни тоже. Всё остальное на странице, вместе с \`<title>\`, оставь как было. Чужая полоса или шапка выше сайта сдвигает его вниз, это не ошибка: напиши о ней в отчёте.

**Способ Б. Блоки HTML в админке.**
1. Загрузи в админку все файлы из \`gotovo/assets\`. Впиши их адрес в \`data.json\` (\`files_url\` или \`files\`) и повтори шаг 3.
2. Создай черновик страницы. Шаблон выбери пустой, во всю ширину, без боковой колонки${plan.some(s => /шапк/i.test(s.name)) ? ', без шапки и подвала самой админки: на сайте они свои' : ''}.
3. Добавь первый HTML-блок и вставь в него весь \`gotovo/paste/00-common.html\`. Он ничего не показывает, это нормально.
4. Ниже добавь ещё ${N} HTML-блоков и вставь в них по одному файлу, строго по порядку:
${plan.map((s, i) => `   ${i + 1}. \`${pasteOf(s)}\`: ${s.name}`).join('\n')}
5. После каждой вставки сохрани и посмотри, что блок появился. Не появился: админка вырезала \`<style>\` или \`<script>\`. Скажи об этом пользователю.

**Способ В. Одно поле.**
1. Сделай пункты 1 и 2 из способа Б.
2. Вставь в поле весь файл \`gotovo/paste/all.html\`.

**Способ Г. HTML вставить нельзя.** Остановись и скажи пользователю: «В этой админке нельзя вставить свой код, поэтому точного совпадения не будет. Кто может включить HTML-блок или дать доступ к шаблону?» Не собирай похожий сайт из стандартных блоков без его согласия.

Работай в черновике. Публиковать и менять существующие страницы можно только после «да» от пользователя.

**Должно получиться:** на странице стоят все блоки, ${N} из ${N}, в правильном порядке.

## Шаг 5. Проверь

Делай все четыре проверки. Проверяй ту страницу, которую поставил, а не эталон.

**5.1. Код.** Если у страницы есть адрес или файл:

\`\`\`
python3 tools.py check https://адрес-страницы
\`\`\`

**5.2. Места элементов.** Открой страницу в браузере. Поставь ширину окна ровно ${PAGE.d}, вставь в консоль весь файл \`check.js\` и нажми Enter. Повтори на ширине ${PAGE.t} и ${PAGE.m}. Каждый раз должно быть «ВСЁ СОВПАЛО С ЭТАЛОНОМ». Файл не вставляется в консоль целиком: положи \`check.js\` рядом со страницей (в админке загрузи как обычный файл), выполни \`await fetch('адрес/check.js').then(r => r.text()).then(eval)\` и потом убери его. Результат вернётся текстом.

**5.3. Глазами.** Пройди карточки \`blocks/\` по порядку. На каждом устройстве сними блок и положи рядом со снимком из \`reference/\`. Сравнивай по одному блоку за раз: форму, цвета, картинки, переносы строк. Мелкие места увеличивай. Снимки телефона вдвое крупнее, чем на экране. На снимках анимация остановлена нарочно.${fill ? ' Настоящие тексты и фото отличаются от снимка, это правильно.' : ''}

**5.4. Руками.** Отметь в карточке каждого блока раздел «Проверь этот блок»: ${menu ? 'меню, ' : ''}стрелки, вкладки, появление при прокрутке, ссылки. При листании рамки карточек стоят на месте, меняется то, что внутри: это правильно.

Нет браузера: сделай 5.1 и честно напиши в отчёте, что 5.2, 5.3 и 5.4 не проверены.

**Должно получиться:** четыре проверки пройдены. Нашёл отличие: исправь по таблице ниже и повтори все проверки.

## Если что-то не так

${table(['Что видно', 'Почему', 'Что сделать'], [
    ['Всё съехало в кучу, стилей нет', 'не подключён \`style.css\` или \`00-common.html\`', 'подключи его первым'],
    ['Блоки узкие, по бокам пусто', 'админка вставила их в колонку', 'выбери шаблон во всю ширину или добавь в стили \`.s{width:100vw;margin-left:calc(50% - 50vw)}\`'],
    ['Вместо картинок пусто или значок', 'неверный адрес файлов', 'проверь \`files_url\` и \`files\` в \`data.json\`, повтори шаг 3 и вставь код заново'],
    ['Шрифт другой, переносы строк не те', 'не загрузились шрифты', 'загрузи \`assets/fonts\`, проверь адрес в \`@font-face\`'],
    ['Часть элементов не появляется', 'не работает скрипт', 'проверь, что \`script.js\` или \`00-common.html\` есть на странице, и посмотри ошибки в консоли'],
    ['На телефоне страница мелкая', 'нет строки viewport', 'добавь в \`<head>\`: \`<meta name="viewport" content="width=device-width,initial-scale=1">\`'],
    ['Цвет или размер текста не тот', 'стили админки сильнее готовых', 'найди чужое правило в инспекторе и отключи его для этого блока. Готовые числа не меняй'],
    ['Страница ездит вбок', 'элемент админки шире экрана', 'найди его и убери. Готовые блоки не обрезай'],
    ['Между блоками полоса', 'админка добавляет отступы', 'поставь отступы её блоков в 0'],
    fill && ['Блок стал выше, чем на снимке', 'настоящий текст длиннее', 'так и должно быть']].filter(Boolean))}

## Шаг 6. Напиши отчёт

Скопируй эту форму и заполни. Пиши честно: не проверял, так и напиши.

\`\`\`
Сайт: ${P.name}
Где стоит: (адрес или место)
Способ: А / Б / В

Блоки на месте: … из ${N}
Проверка кода (5.1): пройдена / нет / не делал, потому что …
Места элементов (5.2): компьютер …, планшет …, телефон …
Сверка со снимками (5.3): …
Нажатия и анимация (5.4): …
${fill ? `\nМест с данными заполнено: … из ${S.length}\nОстались заглушки: …\n` : ''}
Не совпало и почему: …
Вопросы к пользователю: …
\`\`\`

---

${behaviour()}## Важно

- Блоков ${N}, элементов ${els}, файлов ${nFiles}. Стало меньше: что-то потеряно.
${fill && S.some(([k]) => /button|link/.test(k)) ? '- Стрелки, поиск, пауза и точки под слайдером иногда нарисованы картинками. Листание, паузу и меню выполняет готовый скрипт. Поиск подключи к админке и сохрани вид. Если поиска там нет, оставь картинку и напиши об этом в отчёте.\n' : ''}${logos.length ? `- Логотип сейчас временный, из макета: ${logos.map(f => '\`' + f + '\`').join(', ')}. Пользователь дал свой: положи файл в папку \`moi-foto\` и в \`data.json\`, в разделе \`files\`, справа от имени старого файла напиши \`moi-foto/logo.svg\`. Старых файлов в одном месте несколько: логотип собран из частей, спроси пользователя, как быть. Не дал: оставь этот и спроси.\n` : ''}${forms.length ? `- Формы (${forms.join(', ')}) сейчас никуда не отправляются. Спроси, куда слать заявки.\n` : ''}${fontNote()}${list('Остались тексты-заготовки. Перенеси как есть и спроси, чем заменить:', counted(q.texts))}${list('Не хватает картинок, на их месте серый прямоугольник:', q.images)}${list('Программа заметила. Перенеси как в эталоне и спроси, что с этим делать:', counted(checks().filter(c => !['Текст из заготовки', 'Нет картинки', 'Куда слать заявки?'].includes(c.kind)).map(c => `${c.kind}. ${c.text}`)))}${list('Блоки разобраны с других сайтов. Спроси, чем заменить чужие тексты, фото и логотипы:', q.borrowed)}${list('Lottie-анимации, для них нужен плеер. Файл указан в атрибуте data-lottie:', q.lottie)}${refs.length ? `\n## Примеры\n\n${bullets(refs.map(r => `${r.name}${r.url ? ` (${r.url})` : ''}${r.file ? `, \`${r.file}\`` : ''}${r.note?.trim() ? ': ' + r.note.trim().replace(/\n/g, ' ') : ''}`))}\n` : ''}`;
}
