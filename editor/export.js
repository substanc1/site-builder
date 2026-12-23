// Готовый сайт и ZIP, по которому другой Claude повторит его один в один.
'use strict';
// Размеры считаются от ширины экрана: внутри своего диапазона каждая раскладка сжимается целиком.
const U = n => `calc(${r1(n)} * var(--u))`;
const DEV = ['d', 't', 'm'], UMAX = { d: 1, t: 1.15, m: 1.2 }, KEY = { d: 'desktop', t: 'tablet', m: 'phone' };
const media = (v, css) => `@media${MEDIA[v]}{\n${css}}\n`;
const SITE_CSS = () => `html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}body{margin:0;overflow-x:clip;background:${color('@bg')}}
.s{position:relative;width:100%}.c{position:relative;height:100%;margin:0 auto}
${BASE_CSS}
.mn{display:none;position:absolute;top:100%;left:calc(50% - 50vw);width:100vw;box-sizing:border-box;box-shadow:0 18px 30px rgba(0,0,0,.12)}.mn.open{display:block}.mn a{display:block;color:inherit;text-decoration:none}
.e{margin:0}.ph{width:100%;height:100%;background:rgba(128,128,128,.18)}
${DEV.map(v => `@media${MEDIA[v]}{:root{--u:min(${UMAX[v]}px,calc(100vw / ${PAGE[v]}))}.c{width:calc(${PAGE[v]} * var(--u))}.e>.i[data-on]:not([data-on~=${KEY[v]}]){display:none!important}}`).join('\n')}
@media(prefers-reduced-motion:reduce){.e>.i{animation:none!important}html{scroll-behavior:auto}}`;
const SITE_JS = `document.documentElement.classList.add('js');
addEventListener('DOMContentLoaded',function(){
  document.querySelectorAll('.mb').forEach(function(b){var n=b.nextElementSibling;function set(o){n.classList.toggle('open',o);b.setAttribute('aria-expanded',o)}b.onclick=function(){set(!n.classList.contains('open'))};n.onclick=function(e){if(e.target.closest('a'))set(false)};addEventListener('keydown',function(e){if(e.key==='Escape')set(false)})});
  var io=new IntersectionObserver(function(list){list.forEach(function(x){if(x.isIntersecting){x.target.classList.add('on');io.unobserve(x.target)}})},{threshold:0.12});
  document.querySelectorAll('.e[data-seen]').forEach(function(e){io.observe(e)});
});`;
const autoTag = e => e.tag || (e.size >= 34 ? 'h2' : 'p');
const secAnchor = (s, i) => s.anchor || 'block-' + (i + 1);
const whenOf = e => LOOPS.includes(e.an) && !e.at ? 'loop' : e.at || 'scroll';
// Где элемент действительно виден: с учётом скрытых блоков и свёрнутого меню.
const seenOn = (s, e, maps) => DEV.filter(v => !over(s, v).hide && !maps[v].map[e.id].hide);
const mapsOf = s => Object.fromEntries(DEV.map(v => [v, layout(s, v)]));

function secCss(s) {
  const maps = mapsOf(s);
  return DEV.map(v => {
    const q = eff(s, v), l = maps[v];
    if (over(s, v).hide) return media(v, `#b-${s.id}{display:none}\n`);
    let css = `#b-${s.id}{height:${U(l.h)};background:${color(q.bg)}${q.sticky ? ';position:sticky;top:0;z-index:50' : l.menu ? ';z-index:50' : ''}}\n`;
    if (DEV.some(w => maps[w].menu)) css += l.menu ? `#mb-${s.id}{left:${U(l.menu.x)};top:${U(l.menu.y)};width:${U(l.menu.w)};height:${U(l.menu.h)};color:${menuInk(s, l.menu)}}\n#mn-${s.id}{background:${color(q.bg)};color:${menuInk(s, l.menu)};font-family:${fontCss('')};font-size:${U(18)};padding:${U(8)} 0 ${U(16)}}\n#mn-${s.id} a{padding:${U(12)} calc(50vw - ${U(PAGE[v] / 2 - SIDE[v])})}\n${s.els.filter(e => e.link && !l.menu.ids.includes(e.id)).map(e => `#mn-${s.id} [data-for=${e.id}]{display:none}\n`).join('')}` : `#mb-${s.id},#mn-${s.id}{display:none!important}\n`;
    for (const b of s.els) {
      const on = seenOn(s, b, maps), g = l.map[b.id], id = '#' + b.id, e = eff(b, v);
      if (!on.length) continue;
      if (!on.includes(v)) { css += `${id}{display:none}\n`; continue; }
      const at = e.an && whenOf(e);
      css += `${id}{${outerCss(e, g, U, v, true)}}\n${id}>.i{${innerCss(e, g, U)}${at && at !== 'hover' ? `animation:${animValue({ ...e, at })}` : ''}}\n`;
      if (at === 'hover') css += `${id}:hover>.i{animation:${animValue(e)}}\n`;
      if (at === 'scroll') css += `.js ${id}:not(.on)>.i{animation-play-state:paused}\n`;
    }
    return media(v, css);
  }).join('');
}
function menuHtml(s, maps) {
  const ids = [...new Set(DEV.flatMap(v => maps[v].menu?.ids || []))]; if (!ids.length) return '';
  return `\n<button class="mb" id="mb-${s.id}" type="button" aria-label="Меню" aria-expanded="false" aria-controls="mn-${s.id}">${BURGER}</button><nav class="mn" id="mn-${s.id}">${s.els.filter(e => ids.includes(e.id)).map(e => `<a data-for="${e.id}" href="${esc(href(e.link) || '#')}">${esc(e.text)}</a>`).join('')}</nav>`;
}
function secHtml(s, i, src, live) {
  const maps = mapsOf(s);
  return `<section class="s" id="b-${s.id}"><span id="${esc(secAnchor(s, i))}"></span><div class="c">\n` + s.els.map(e => {
    const on = seenOn(s, e, maps); if (!on.length) return '';
    const tag = e.type === 'text' ? autoTag(e) : 'div', l = !['form', 'html'].includes(e.type) && href(e.link);
    const name = l ? 'a' : e.type === 'text' ? 'span' : 'div', attrs = l ? ` href="${esc(l)}"${/^https?:/i.test(l) ? ' target="_blank" rel="noopener"' : ''}` : '';
    // Если текст или картинка на устройствах разные, в разметке лежат все варианты, CSS показывает нужный.
    const kinds = new Map(); for (const v of on) { const c = content(eff(e, v), src, live); kinds.set(c, [...(kinds.get(c) || []), KEY[v]]); }
    const seen = on.some(v => { const q = eff(e, v); return q.an && whenOf(q) === 'scroll'; });
    return `<${tag} class="e t-${e.type}" id="${e.id}"${seen ? ' data-seen' : ''}>${[...kinds].map(([c, k]) => `<${name} class="i"${kinds.size > 1 ? ` data-on="${k.join(' ')}"` : ''}${attrs}>${c}</${name}>`).join('')}</${tag}>`;
  }).filter(Boolean).join('\n') + menuHtml(s, maps) + '\n</div></section>';
}
// Элементы вместе с тем, как они выглядят на каждом устройстве, где видны.
const looks = secs => secs.flatMap(s => { const maps = mapsOf(s); return s.els.flatMap(e => seenOn(s, e, maps).map(v => eff(e, v))); });
const usedAnims = secs => new Set(looks(secs).filter(e => e.an).map(e => e.an));
const usedFonts = () => { const f = new Set([P.font, ...looks(P.sections).map(e => e.font)]); return Object.keys(P.assets).filter(k => P.assets[k].kind === 'font' && f.has(P.assets[k].family)); };
const fontFaces = src => usedFonts().map(id => `@font-face{font-family:'${cv(P.assets[id].family)}';src:url("${src(id)}");font-display:swap}`).join('\n');
const shell = (head, body) => `<!DOCTYPE html>\n<html lang="ru">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${esc(P.name)}</title>\n${head}\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
const dataSrc = id => { const a = P.assets[id]; return a ? `data:${a.mime};base64,${a.data}` : ''; };
function buildSingle() {
  const css = [fontFaces(dataSrc), SITE_CSS(), keyframes(usedAnims(P.sections)), ...P.sections.map(secCss)].join('\n');
  return shell(`<style>${css}</style><script>${SITE_JS}<\/script>`, P.sections.map((s, i) => secHtml(s, i, dataSrc, 'preview')).join('\n'));
}

const LAT = { а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya' };
const slug = s => String(s).toLowerCase().replace(/[а-яё]/g, c => LAT[c]).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const EXT = { 'image/svg+xml': 'svg', 'image/jpeg': 'jpg', 'video/quicktime': 'mov', 'application/json': 'json' };
const extOf = a => EXT[a.mime] || slug(a.mime.split('/')[1]) || 'bin';
const nn = i => String(i).padStart(2, '0');

// Что ещё осталось от заготовок и примеров: показываем и пользователю, и второму Claude.
const NEUTRAL = ['РАБОТЫ', 'ЭТАПЫ', 'ОТЗЫВ', 'Как мы работаем', 'ПРЕИМУЩЕСТВА', 'О НАС', 'ЦЕНЫ', 'ВОПРОСЫ', 'КОНТАКТЫ', 'О нас', 'Услуги', 'Цены', 'Отправить', 'Связаться', 'Подробнее', 'Частые вопросы', 'Стоимость', 'Наши работы', 'Выбрать', 'Начать', 'Базовый', 'Основной', 'Полный', 'Оставить заявку', 'Почему выбирают нас', 'Познакомиться', 'Расскажите о задаче'];
function leftovers() {
  const stock = new Set([...Object.values(BLOCKS).flatMap(f => f().els), ...Object.values(ELEMENTS).map(f => f())].map(e => e.text).filter(t => t && !NEUTRAL.includes(t)));
  const live = P.sections.flatMap(s => { const maps = mapsOf(s); return s.els.map(e => [s, e, seenOn(s, e, maps)]).filter(x => x[2].length); });
  return {
    texts: live.filter(([, e]) => stock.has(e.text)).map(([s, e]) => `${s.name}: «${e.text.split('\n')[0]}»`),
    images: live.filter(([, e, on]) => ['image', 'video'].includes(e.type) && on.some(v => !P.assets[eff(e, v).asset])).map(([s, e]) => `${s.name}: \`#${e.id}\`, ${Math.round(e.w)}×${Math.round(e.h)}`),
    borrowed: P.sections.filter(s => s.from).map(s => `${s.name}: ${s.from}`),
    lottie: live.filter(([, e]) => e.type === 'lottie').map(([s, e]) => `${s.name}: ${P.assets[e.asset]?.name}`)
  };
}
const DIRS = { font: 'fonts', video: 'video', lottie: 'lottie' };
const styleOf = e => {
  const t = ['text', 'button', 'form'].includes(e.type), a = e.an && { name: e.an, when: whenOf(e), seconds: num(e.ad, .8), delay: num(e.adl), easing: e.ae || Object.keys(EASES)[0] };
  return {
    text: e.text, color: t ? color(e.color || '@ink') : undefined, fontFamily: t ? fontCss(e.font) : undefined, fontWeight: t ? num(e.weight, 400) : undefined, lineHeight: t ? num(e.lh, 1.4) : undefined, letterSpacing: t && e.ls ? num(e.ls) + 'em' : undefined, textAlign: t ? e.align || 'left' : undefined,
    background: e.bg ? color(e.bg) : undefined, radius: num(e.radius) || undefined, border: e.bw ? `${num(e.bw)}px solid ${color(e.bc || '@ink')}` : undefined, shadow: e.shadow || undefined, opacity: num(e.op, 100) !== 100 ? num(e.op, 100) / 100 : undefined, rotate: num(e.rot) || undefined, objectFit: ['image', 'video'].includes(e.type) ? e.fit || 'cover' : undefined, objectPosition: e.fx != null || e.fy != null ? `${num(e.fx, 50)}% ${num(e.fy, 50)}%` : undefined, animation: a || undefined
  };
};
function buildPackage() {
  const files = [], path = {};
  let n = 0;
  for (const id of new Set([...looks(P.sections).map(e => e.asset), ...usedFonts()])) {
    const a = P.assets[id]; if (!a) continue;
    path[id] = `assets/${a.mime === 'image/svg+xml' ? 'svg' : DIRS[a.kind] || 'images'}/${nn(++n)}-${slug(a.name.replace(/\.\w+$/, '')) || 'file'}.${extOf(a)}`;
    files.push({ path: path[id], data: a.data });
  }
  const refs = P.refs.map((r, i) => {
    const a = P.assets[r.asset], p = a ? `examples/${nn(i + 1)}-${slug(r.name) || 'ref'}.${extOf(a)}` : '';
    if (a) files.push({ path: p, data: a.data });
    return { name: r.name, url: r.url, note: r.note, file: p };
  });
  const src = pre => id => path[id] ? pre + path[id] : '';
  files.push(
    { path: 'index.html', text: shell('<link rel="stylesheet" href="style.css">\n<script src="script.js"></script>', P.sections.map((s, i) => secHtml(s, i, src(''), true)).join('\n')) },
    { path: 'style.css', text: [fontFaces(src('')), SITE_CSS(), keyframes(usedAnims(P.sections)), ...P.sections.map(s => `/* ${s.name.replace(/\*\//g, '')} */\n` + secCss(s))].join('\n') },
    { path: 'script.js', text: SITE_JS });
  const plan = P.sections.map((s, i) => {
    const maps = mapsOf(s), base = `${nn(i + 1)}-${slug(s.name) || 'block'}`, file = `sections/${base}.html`;
    files.push({ path: file, text: `<!-- ${s.name.replace(/--/g, '-')}. Общие стили и скрипт: style.css и script.js -->\n<style>\n${keyframes(usedAnims([s]))}\n${secCss(s)}</style>\n${secHtml(s, i, src('../'), true)}\n` });
    return {
      id: s.id, name: s.name, file, shot: base + '.png', anchor: secAnchor(s, i), note: s.note?.trim() || undefined,
      ...Object.fromEntries(DEV.map(v => [KEY[v], over(s, v).hide ? 'hidden' : { height: maps[v].h, background: color(eff(s, v).bg), sticky: !!eff(s, v).sticky, menu: maps[v].menu ? { ...maps[v].menu, links: maps[v].menu.ids.map(id => { const e = s.els.find(q => q.id === id); return { text: e.text, link: href(e.link) }; }) } : undefined }])),
      elements: s.els.map(e => {
        const on = seenOn(s, e, maps); if (!on.length) return null;
        const main = styleOf(eff(e, on[0])), out = { id: e.id, type: e.type, name: e.name, tag: e.type === 'text' ? autoTag(e) : undefined, fields: e.fields, alt: e.alt, link: href(e.link) || undefined, note: e.note?.trim() || undefined, style: main };
        for (const v of DEV) {
          if (!on.includes(v)) { out[KEY[v]] = 'hidden'; continue; }
          const q = eff(e, v), g = maps[v].map[e.id], st = styleOf(q), diff = Object.fromEntries(Object.keys(st).filter(k => JSON.stringify(st[k]) !== JSON.stringify(main[k])).map(k => [k, st[k] ?? null]));
          out[KEY[v]] = { x: r1(g.x), y: r1(g.y), w: r1(g.w), h: r1(g.h), fontSize: main.fontFamily ? r1(g.size ?? q.size ?? 18) : undefined, file: path[q.asset], changes: Object.keys(diff).length ? diff : undefined };
        }
        return out;
      }).filter(Boolean)
    };
  });
  files.push(
    { path: 'layout.json', text: JSON.stringify({ name: P.name, widths: { desktop: PAGE.d, tablet: PAGE.t, phone: PAGE.m }, media: { desktop: MEDIA.d, tablet: MEDIA.t, phone: MEDIA.m }, theme: P.theme, font: fontCss(''), sections: plan }, null, 2) },
    { path: 'PROMPT.md', text: promptText(plan, refs) }, { path: 'TZ.md', text: specText(plan) },
    { path: 'CLAUDE.md', text: 'Задание лежит в файле PROMPT.md. Прочитай его целиком и выполни.\n' },
    { path: 'project.sitebuilder', text: JSON.stringify(P) });
  return files;
}
const bullets = a => a.map(x => '- ' + x).join('\n');
const counted = a => [...new Set(a)].map(x => { const n = a.filter(y => y === x).length; return n > 1 ? `${x}, мест: ${n}` : x; });
const GOAL = {
  repeat: () => `Повтори этот сайт один в один${P.admin.system?.trim() ? `. Где: ${P.admin.system.trim()}` : ''}.`,
  admin: () => `Собери этот сайт один в один в админке: ${P.admin.system?.trim() || 'какой именно, спроси у пользователя'}.`,
  into: () => `Встрой этот сайт один в один в готовый проект: ${P.admin.system?.trim() || 'какой именно, спроси у пользователя'}. Сначала изучи, как проект устроен, и следуй его правилам.`
};
function promptText(plan, refs) {
  const q = leftovers(), kind = GOAL[P.admin.kind] ? P.admin.kind : 'repeat', list = (t, a) => a.length ? `\n${t}\n\n${bullets(a)}\n` : '';
  const notes = [...plan.filter(s => s.note).map(s => `**${s.name}**: ${s.note.replace(/\n/g, ' ')}`), ...plan.flatMap(s => s.elements.filter(e => e.note).map(e => `**${s.name}**, \`#${e.id}\`${e.style.text ? ` («${e.style.text.split('\n')[0].slice(0, 50)}»)` : ''}: ${e.note.replace(/\n/g, ' ')}`))];
  const forms = plan.filter(s => s.elements.some(e => e.type === 'form')).map(s => s.name);
  return `# Задание: ${P.name}

${GOAL[kind]()}

Дизайн готов и утверждён. Ничего не улучшай, не переставляй и не переписывай: результат должен совпасть с эталоном на компьютере, планшете и телефоне.
${P.admin.notes?.trim() ? `\n## Пожелания пользователя\n\n${P.admin.notes.trim()}\n` : ''}${notes.length ? `\n## Задачи по конкретным местам\n\n${bullets(notes)}\n` : ''}
## Что в архиве

- \`index.html\`, \`style.css\`, \`script.js\`: готовый рабочий сайт. Это эталон.
- \`reference/desktop\`, \`reference/tablet\`, \`reference/phone\`: снимки эталона, страница целиком (\`page.png\`) и каждый блок отдельно.
- \`TZ.md\`: описание каждого блока с размерами на трёх устройствах.
- \`layout.json\`: те же данные для программы, со всеми стилями.
- \`sections/\`: код каждого блока отдельно. Пути к файлам начинаются с \`../assets/\`.
- \`assets/\`: SVG, картинки, видео и шрифты.
${refs.length ? '- `examples/`: чужие сайты, на которые ориентировался пользователь. Это не материалы для сайта.\n' : ''}- \`project.sitebuilder\`: исходник для программы «Сборщик сайтов». Читать его не нужно.

## Порядок работы

1. Прочитай \`TZ.md\` и посмотри снимки в \`reference/\`.
2. ${kind === 'admin' ? 'Проверь, что умеет админка. Если есть редактируемые блоки, собери тексты и картинки в них. Если точного вида так не добиться, вставляй код из `sections/`.' : kind === 'into' ? 'Перенеси блоки на компоненты и стили проекта, сохранив вид. Если компонент проекта выглядит иначе, прав эталон.' : 'Бери за основу готовый код из архива. Если нужна другая технология, перенеси его, сохранив вид.'}
3. Подключи файлы из \`assets/\` как есть, SVG не перерисовывай.
4. Подключи \`style.css\` и \`script.js\` один раз на страницу. Все размеры зависят от переменной \`--u\`, без неё раскладка рассыплется.
5. Открой результат на ширине 1440, 834 и 390, сними каждый блок и сравни со снимком из \`reference/\`. Исправляй, пока не совпадёт.
${kind === 'repeat' ? '' : '6. Работай в черновике. Перед публикацией и изменением существующих страниц спроси пользователя.\n'}
## Когда работа принята

- Порядок, размеры и места элементов совпадают с эталоном на всех трёх ширинах, расхождение не больше 2 px.
- Тексты совпадают дословно, цвета, шрифты, скругления и тени те же.
- То, что скрыто или изменено только на одном устройстве, скрыто или изменено только там.
- Анимации те же и запускаются в тот же момент. Ссылки ведут туда же.
- Нет горизонтальной прокрутки.
- В конце перечисли, что совпало, а что не удалось повторить и почему.

## Важно

- Не придумывай отзывы, цифры, цены и контакты.
${forms.length ? `- Формы (${forms.join(', ')}) сейчас никуда не отправляются. Спроси, куда слать заявки.\n` : ''}${list('Остались тексты-заготовки. Перенеси как есть и спроси, чем заменить:', counted(q.texts))}${list('Не хватает картинок, на их месте серый прямоугольник:', q.images)}${list('Программа заметила. Перенеси как в эталоне и спроси, что с этим делать:', counted(checks().filter(c => !['Текст из заготовки', 'Нет картинки', 'Куда слать заявки?'].includes(c.kind)).map(c => `${c.kind}. ${c.text}`)))}${list('Блоки разобраны с других сайтов. Спроси, чем заменить чужие тексты, фото и логотипы:', q.borrowed)}${list('Lottie-анимации, для них нужен плеер. Файл указан в атрибуте data-lottie:', q.lottie)}${refs.length ? `\n## Примеры\n\n${bullets(refs.map(r => `${r.name}${r.url ? ` (${r.url})` : ''}${r.file ? `, \`${r.file}\`` : ''}${r.note?.trim() ? ': ' + r.note.trim().replace(/\n/g, ' ') : ''}`))}\n` : ''}`;
}
function specText(plan) {
  const cell = s => String(s).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' / '), NAMES = Object.fromEntries(DEV.map(v => [KEY[v], VIEWS[v]]));
  const pos = g => g === 'hidden' ? 'скрыт' : `x ${g.x}, y ${g.y}, ${g.w}×${g.h}${g.fontSize ? `, шрифт ${g.fontSize}` : ''}`;
  const anim = a => a ? `${animLabel(a.name)}, ${TRIGGERS[a.when].toLowerCase()}, ${a.seconds} с${a.delay ? `, задержка ${a.delay} с` : ''}` : 'нет';
  const show = (k, v) => k === 'animation' ? anim(v) : v == null ? 'нет' : cell(v);
  const RU = { text: 'текст', color: 'цвет', fontFamily: 'шрифт', fontWeight: 'толщина', lineHeight: 'высота строки', letterSpacing: 'разрядка', textAlign: 'выравнивание', background: 'фон', radius: 'скругление', border: 'рамка', shadow: 'тень', opacity: 'прозрачность', rotate: 'поворот', objectFit: 'заполнение', objectPosition: 'кадр', animation: 'анимация' };
  return `# ТЗ: ${P.name}

Размеры в пикселях макета: компьютер ${PAGE.d}, планшет ${PAGE.t}, телефон ${PAGE.m}. x и y отсчитываются от левого верхнего угла блока, центр страницы: ${PAGE.d / 2}, ${PAGE.t / 2} и ${PAGE.m / 2}.

| Устройство | Когда включается | Масштаб |
|---|---|---|
${DEV.map(v => `| ${VIEWS[v]} | \`${MEDIA[v]}\` | ширина экрана / ${PAGE[v]}, не больше ${UMAX[v]} |`).join('\n')}

Цвета сайта: ${Object.entries(P.theme).filter(([, v]) => /^#/.test(v)).map(([k, v]) => `${k} \`${v}\``).join(', ')}. Шрифт сайта: \`${fontCss('')}\`.

${plan.map((s, i) => `## ${i + 1}. ${s.name}

Код: \`${s.file}\`. Снимок: \`reference/<устройство>/${s.shot}\`. Якорь: \`#${s.anchor}\`.${s.note ? `\nЗадача: ${s.note.replace(/\n/g, ' ')}` : ''}

${bullets(Object.keys(NAMES).map(k => `${NAMES[k]}: ${s[k] === 'hidden' ? 'блок скрыт' : `высота ${s[k].height}, фон \`${s[k].background}\`${s[k].sticky ? ', закреплён сверху' : ''}${s[k].menu ? `, кнопка меню x ${s[k].menu.x}, y ${s[k].menu.y}, ${s[k].menu.w}×${s[k].menu.h}, под ней: ${s[k].menu.links.map(l => l.text).join(', ')} (вид открытого меню: \`reference/${k}/menu-open.png\`)` : ''}`}`))}

| Элемент | Компьютер | Планшет | Телефон |
|---|---|---|---|
${s.elements.map(e => `| \`#${e.id}\` ${TYPES[e.type].toLowerCase()}${e.style.text ? ` «${cell(e.style.text)}»` : ''} | ${pos(e.desktop)} | ${pos(e.tablet)} | ${pos(e.phone)} |`).join('\n')}

${bullets(s.elements.map(e => `\`#${e.id}\`: ${[...Object.entries(e.style).filter(([k, v]) => v != null && k !== 'text' && !(k === 'fontFamily' && v === fontCss(''))).map(([k, v]) => `${RU[k]} ${show(k, v)}`), e.tag && `тег ${e.tag}`, e.link && `ссылка ${e.link}`, e.alt && `описание «${cell(e.alt)}»`].filter(Boolean).join('; ') || 'без особых стилей'}${Object.keys(NAMES).filter(k => e[k].changes).map(k => `. **${NAMES[k]}, отличия:** ${Object.entries(e[k].changes).map(([f, v]) => `${RU[f]} ${show(f, v)}`).join('; ')}`).join('')}`))}
`).join('\n')}`;
}
// Кнопка «Сохранить»: весь сайт, исходник и промт собираются в один ZIP прямо на этом Mac.
const ASK_CLAUDE = 'Во вложении ZIP с сайтом. Распакуй его, прочитай PROMPT.md и выполни задание целиком. Результат должен совпасть с эталоном на компьютере, планшете и телефоне.';
let saving = false;
async function savePackage(as) {
  if (saving) return;
  if (!P.sections.length) return toast('Сначала добавьте на сайт хотя бы один блок');
  saving = true; toast('Собираю ZIP…', 60000); const was = P.saved; P.saved = hash(docText());
  try {
    const r = await call('package', { name: (slug(P.name) || 'site') + '.zip', as: !!as, files: buildPackage() });
    if (!r) { P.saved = was; bar(); return toast('Сохранение отменено'); }
    P.file = r.name; autosave(); bar(); const left = checks().filter(c => c.kind !== 'Текст из заготовки').length;
    toast(`Сохранено: ${r.name}. ` + (r.first ? 'Приложите этот файл в чат Claude и напишите: «Выполни PROMPT.md».' : 'Сайт, картинки и промт обновлены.') + (left ? ` На вкладке «Проверка» замечаний: ${left}.` : ''), r.first ? 9000 : 4000);
  } catch (e) { P.saved = was; bar(); toast('Не получилось сохранить: ' + (e.message || e), 7000); }
  finally { saving = false; }
}
