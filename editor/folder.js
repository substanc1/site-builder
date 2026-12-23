// «Моя папка»: программа сама находит макеты, картинки, стили и шрифты, которые лежат в папке, и ставит их в сайт.
'use strict';
const Mine = (() => {
  const DEF_ = { xd: 1, logo: 1, icons: 1, photos: 1, colors: 1, classes: 1, moves: 1, fonts: 1, motion: 'style', demo: 'auto', kits: [] };
  const S = { on: { ...DEF_ }, path: '', ready: false, files: [], css: { theme: {}, classes: [], anims: {} }, note: '', busy: false }, data = new Map(), key = f => f.path + '|' + f.time + '|' + f.size;
  const save = () => { FontBook.kits = S.on.kits; return call('folder', { op: 'save', text: JSON.stringify(S.on) }).catch(() => { }); };
  const read = async f => { const k = key(f); if (!data.has(k)) data.set(k, await call('folder', { op: 'read', path: f.path })); return data.get(k); };
  const textOf = b => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)); return new TextDecoder().decode(u); }, base = n => n.replace(/\.\w+$/, ''), of = (...k) => S.files.filter(f => k.includes(f.kind)), dir = f => f.path.split('/').slice(0, -1).join('/');
  const isLogo = f => /logo|лого|emblem|crest|герб|эмблем/i.test(f.name), isIcon = f => f.kind === 'svg' && !isLogo(f), isPhoto = f => f.kind === 'photo' && !isLogo(f) && !/icon|значок|иконк/i.test(f.name);
  const words = t => String(t || '').toLowerCase().replace(/&/g, ' and ').split(/[^a-zа-яё0-9]+/i).filter(q => q.length > 1 && !/^(icon|glyph|outline|значок|иконка|svg|the|and|of)$/.test(q)).map(q => q.replace(/(ies)$/, 'y').replace(/([^s])s$/, '$1'));

  // ——— Поиск ———
  let run = 0, again = false;
  async function scan() {
    if (S.busy) { again = true; return; } S.busy = true; const id = ++run;
    try {
      const r = await call('folder', { op: 'scan' }); if (id !== run) return; S.path = r.path; S.ready = r.ready; const had = new Set(S.files.map(key)); S.files = r.files; for (const k of data.keys()) if (!r.files.some(f => key(f) === k)) data.delete(k);
      await css(); await fonts(); if (S.on.xd) await designs(); const fresh = r.files.filter(f => !had.has(key(f))).length; if (fresh && had.size) toast(`В папке новое: файлов ${fresh}. ${S.on.auto ? '' : 'Они войдут в следующий собранный сайт.'}`, 5000);
    } catch (e) { S.note = 'Папка не читается: ' + (e.message || e); } finally { S.busy = false; if (again) { again = false; scan(); } else if (typeof MakeUI !== 'undefined') MakeUI.redraw(); }
  }
  async function css() {
    const T = {}, C = [], A = {}; for (const f of of('css')) { let t; try { t = textOf(await read(f)); } catch { continue; } Object.assign(T, themeOf(t)); for (const c of parseStyles(t)) { const o = C.find(q => q.name === c.name); o ? Object.assign(o.o, c.o) : C.push(c); } Object.assign(A, parseKeyframes(t)); for (const u of t.match(/https:\/\/(?:use\.typekit\.net|p\.typekit\.net|fonts\.googleapis\.com)\/[^\s"')<>]+/g) || []) await kit(u); }
    S.css = { theme: T, classes: C, anims: A };
  }
  // Цвета сайта из переменных :root. Имя переменной подсказывает, что это за цвет.
  function themeOf(t) {
    const out = {}, probe_ = document.createElement('i'), names = [['bg', /^(bg|background|page|фон)/], ['soft', /(soft|light|muted|surface|panel|card)/], ['ink', /^(ink|text|body|fg|foreground|font-color|текст)/], ['dark', /(dark|navy|footer|тёмн)/], ['accent', /(accent|primary|brand|main|акцент)/], ['second', /(second|gold|highlight)/]], hex = v => { probe_.style.color = ''; probe_.style.color = v; if (!probe_.style.color) return ''; document.body.append(probe_); const m = /(\d+), (\d+), (\d+)/.exec(getComputedStyle(probe_).color); probe_.remove(); return m ? '#' + [1, 2, 3].map(i => (+m[i]).toString(16).padStart(2, '0')).join('') : ''; };
    const V = {}; for (const m of t.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/--([\w-]+)\s*:\s*([^;}]+)/g)) V[m[1]] ??= m[2].trim();
    for (const n in V) { let v = V[n]; for (let i = 0; i < 4 && /var\(/.test(v); i++) v = v.replace(/var\(--([\w-]+)[^)]*\)/, (_, q) => V[q] || ''); const c = hex(v), s = n.replace(/^(color|clr|c)-/, '').toLowerCase(), k = names.find(q => q[1].test(s))?.[0]; if (c && k && !out[k]) out[k] = c; }
    return out;
  }
  async function fonts() {
    FontBook.own = {}; for (const f of of('font')) { if (!f.family) continue; try { const a = { kind: 'font', name: f.name, mime: MIME[f.name.split('.').pop().toLowerCase()] || 'font/ttf', family: f.family, weight: f.range || f.weight || 400, italic: f.italic ? 1 : 0, data: await read(f) }; await faceOn({ ...a, weight: String(a.weight) }); (FontBook.own[fontKey(f.family)] ||= []).push(a); FontBook.names[fontKey(f.family)] = f.family; } catch { f.bad = 1; } }
    for (const f of of('links')) for (const u of textOf(await read(f)).match(/https:\/\/(?:use\.typekit\.net|fonts\.googleapis\.com)\/[^\s"'<>]+/g) || []) await kit(u);
    FontBook.kits = S.on.kits;
  }
  // Ссылка на набор Adobe Fonts или Google Fonts. Имена шрифтов берём из самого набора.
  async function kit(u) {
    const m = /(https:\/\/(?:use\.typekit\.net\/[a-z0-9]+(?:\.css)?|fonts\.googleapis\.com\/css2?\?[^\s"'<>]+))/i.exec(u.replace(/&amp;/g, '&')); if (!m) throw new Error('Нужна ссылка вида https://use.typekit.net/abc1def.css или https://fonts.googleapis.com/css2?…'); const url = /typekit/.test(m[1]) && !/\.css$/.test(m[1]) ? m[1] + '.css' : m[1];
    const old = S.on.kits.find(k => k.url === url); if (old) { Object.assign(FontBook.names, old.names); await kitOn(url).catch(() => { }); return old; }
    const names = {}; if (/googleapis/.test(url)) for (const q of new URL(url).searchParams.getAll('family')) for (const n of q.split('|')) { const f = n.split(':')[0]; names[fontKey(f)] = f; }
    else { const r = (await call('fetch', { urls: [url] }))[url] || Object.values(await call('fetch', { urls: [url] }))[0], t = r?.data ? textOf(r.data) : ''; for (const q of t.matchAll(/font-family:\s*["']?([^"';}]+)/g)) names[fontKey(q[1])] = q[1].trim(); }
    if (!Object.keys(names).length) throw new Error('По этой ссылке шрифтов не видно'); await kitOn(url); Object.assign(FontBook.names, names); const k = { url, names }; S.on.kits = [...S.on.kits, k]; await save(); return k;
  }
  // Макеты: ссылки XD из текстовых файлов и готовые проекты программы.
  const styleOf_ = f => { const m = /(simple|traditional|spirited|contemporary|playful)/i.exec(f.path); return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : ''; };
  async function designs() {
    await Make.refresh(); const has = new Set(Make.every.map(c => c.id)), L = [], bad = new Set(S.on.failed || []);
    for (const f of of('links')) for (const l of XD.links(textOf(await read(f)))) if (!has.has('xd-' + l.id) && !bad.has(l.id) && !L.some(q => q.id === l.id)) L.push({ ...l, style: l.style || styleOf_(f) || 'Simple' });
    for (const f of of('project')) { const id = 'my-' + [...key(f)].reduce((h, c) => (h * 31 + c.codePointAt(0)) >>> 0, 7).toString(36); if (has.has(id)) continue; try { const p = JSON.parse(textOf(await read(f))); if (!p.sections?.length) continue; migrate(p); p.name = base(f.name); p.style ||= styleOf_(f) || 'Simple'; roles(p); for (const c of Make.every.filter(c => c.file === f.path)) await call('library', { op: 'del', id: c.id }); const c = { ...Make.card(p, id, p.style, sketch(p)), file: f.path }; await call('library', { op: 'put', id, site: JSON.stringify(p), card: JSON.stringify(c) }); } catch (e) { f.bad = 1; } }
    if (L.length) { toast(`Нашла в папке новых макетов: ${L.length}. Добавляю в библиотеку.`, 6000); await MakeUI.importList(L, true); const er = L.filter(l => l.st === 'err').map(l => l.id); if (er.length) { S.on.failed = [...bad, ...er]; await save(); } } else await Make.refresh();
  }
  const ROLE = [['footer', /footer|подвал|контакт/i], ['news', /news|новост|blog/i], ['events', /event|событ|calendar|афиш/i], ['about', /about|mission|vision|о нас|о школе|principal/i], ['stats', /stat|number|glance|цифр/i], ['links', /quick|links|ссылк/i], ['gallery', /gallery|photo|галере/i], ['video', /video|видео/i], ['partners', /partner|партн/i]];
  function roles(p) { p.sections.forEach((s, i) => { if (s.roles?.length) return; const t = s.name + ' ' + s.els.filter(e => e.type === 'text' && e.size > 21).map(e => e.text).join(' '), r = ROLE.filter(q => q[1].test(t)).map(q => q[0]); s.roles = i === 0 ? s.h < 240 && p.sections.length > 2 ? ['header'] : ['header', 'hero'] : i === 1 && p.sections[0].h < 240 && !r.length ? ['hero'] : i === p.sections.length - 1 && !r.length ? ['footer'] : r.slice(0, 2); }); p.head ||= { font: p.sections.flatMap(s => s.els).filter(e => e.type === 'text').sort((a, b) => b.size - a.size)[0]?.font || p.font, weight: 700 }; }
  // Своему проекту рисуем схему вместо снимка.
  function sketch(p) { const was = P; P = p; try { const k = 460 / PAGE.d, H = p.sections.reduce((n, s) => n + s.h, 0), c = document.createElement('canvas'); c.width = 460; c.height = Math.max(1, Math.round(H * k)); const g = c.getContext('2d'); let y = 0; for (const s of p.sections) { const f = v => { try { g.fillStyle = color(v); } catch { } }; f(s.bg || '@bg'); g.fillRect(0, y * k, 460, s.h * k); for (const e of s.els) { if (!shown(e, 'd')) continue; const X = e.x * k, Y = (y + e.y) * k, W = e.w * k, Q = e.h * k; if (e.type === 'text') { f(e.color || '@ink'); g.font = `${Math.max(3, e.size * k)}px system-ui`; g.fillText(String(e.text || '').split('\n')[0].slice(0, 60), X, Y + e.size * k, W); } else if (e.type === 'image' || e.type === 'video') { f('@soft'); g.fillRect(X, Y, W, Q); } else if (e.bg) { f(e.bg); g.fillRect(X, Y, W, Q); } } y += s.h; } return c.toDataURL('image/jpeg', .7).split(',')[1]; } finally { P = was; } }

  // ——— Подстановка в сайт ———
  async function asset(p, f) { const d = await read(f), old = Object.keys(p.assets).find(k => p.assets[k].data === d); if (old) return old; const id = uid(), a = { name: f.name, kind: 'image', mime: MIME[f.name.split('.').pop().toLowerCase()] || 'image/jpeg', data: d }, z = await imgSize(`data:${a.mime};base64,${d}`); if (!z) { f.bad = 1; return null; } [a.w, a.h] = z; p.assets[id] = a; return id; }
  const swapTo = (e, id, fit) => { e.asset = id; if (fit) e.fit = fit; for (const v of ['t', 'm']) if (e.o?.[v]) for (const k of ['asset', 'fx', 'fy', 'fz']) delete e.o[v][k]; for (const k of ['fx', 'fy', 'fz', 'slides', 'tint']) delete e[k]; };
  async function dress(p, only) {
    const did = { logo: 0, icons: 0, photos: 0, colors: 0, fonts: 0 }, O = S.on, A = id => p.assets[id], pic = e => e.type === 'image' && A(e.asset), svg = e => /svg/.test(A(e.asset)?.mime || ''), L = p.sections.flatMap((s, si) => only && s !== only ? [] : s.els.map(e => ({ e, s, si })));
    if (O.logo) { const G = S.files.filter(isLogo).filter(f => ['svg', 'photo'].includes(f.kind)), main = G.find(f => !/white|light|бел|dark|тёмн/i.test(f.name)) || G[0], light = G.find(f => /white|light|бел/i.test(f.name)); if (main) for (const { e, s } of L) if (pic(e) && (/^logo/i.test(A(e.asset).name) || /^logo/i.test(e.name))) { const bg = XD.HEX.test(s.bg) ? s.bg : p.theme[(s.bg || '').slice(1)], id = await asset(p, light && bg && XD.lum(bg) < .25 ? light : main); if (id) { swapTo(e, id, 'contain'); did.logo++; } } }
    if (O.icons) { const G = S.files.filter(isIcon).map(f => ({ f, w: words(base(f.name)) })).filter(q => q.w.length); if (G.length) for (const { e, s } of L) { if (!pic(e) || !svg(e) || e.ctl || e.w > 160 || e.h > 160 || e.w < 14 || /arrow|chevron|search|slick|logo/i.test(A(e.asset).name)) continue; const near = e.cd ? s.els.filter(q => q.cd && q.cd[0] === e.cd[0] && q.cd[1] === e.cd[1] && q.text).map(q => q.text) : [], own_ = words([e.alt, ...near].join(' ')), hit = G.map(g => ({ g, n: g.w.filter(w => own_.includes(w)).length / g.w.length })).sort((a, b) => b.n - a.n || b.g.w.length - a.g.w.length)[0]; if (hit?.n >= .6) { const id = await asset(p, hit.g.f); if (id) { swapTo(e, id, 'contain'); did.icons++; } } } }
    if (O.photos) { const G = S.files.filter(isPhoto), hero = G.filter(f => /hero|first|main|cover|глав|перв/i.test(f.name)), rest = G.filter(f => !hero.includes(f)); let i = 0; const slots_ = L.filter(({ e }) => pic(e) && !svg(e) && e.w > 90 && e.h > 60 && !/^logo/i.test(A(e.asset).name)), seen = new Map(); if (G.length) for (const { e, si } of slots_) { const was = e.asset; let f = seen.get(was); if (!f) { const wanted = words([e.alt, e.name].join(' ')), named = G.find(g => words(base(g.name)).some(w => w.length > 3 && wanted.includes(w))); f = si < 2 && e.w > PAGE.d * .5 && hero.length ? hero[0] : named || (rest.length ? rest : G)[i++ % (rest.length || G.length)]; seen.set(was, f); } const id = await asset(p, f); if (id) { swapTo(e, id, 'cover'); did.photos++; } } }
    if (O.colors && !only && Object.keys(S.css.theme).length) { Make.recolor(p, { ...p.theme, ...S.css.theme }); did.colors = Object.keys(S.css.theme).length; }
    if (O.classes) p.css = [...(p.css || []).filter(a => !S.css.classes.some(q => q.name === a.name)), ...S.css.classes]; if (O.classes) { const b = S.css.classes.find(c => /^(btn|button|cta)(-primary)?$/i.test(c.name)); if (b) for (const { e } of L) if (e.type === 'button' && (e.bg || e.bw) && e.cd?.[0] !== 'navigation-item') for (const k of ['bg', 'color', 'radius', 'bw', 'bc', 'shadow', 'up']) if (b.o[k] != null) { e[k] = b.o[k]; delete e.rr; for (const v of ['t', 'm']) if (e.o?.[v]) delete e.o[v][k]; }
      // Цвет надписи в .btn не указан: берём тот, что читается на новом фоне.
      const hex = c => c?.[0] === '@' ? p.theme[c.slice(1)] : c, g = hex(b?.o.bg);
      if (XD.HEX.test(g || '') && b.o.color == null) for (const { e } of L) if (e.type === 'button' && e.bg === b.o.bg) {
        const c = hex(e.color), k = q => { const x = XD.lum(q), y = XD.lum(g); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
        if (!XD.HEX.test(c || '') || k(c) < 4.5) { e.color = k('#ffffff') >= k('#15191c') ? '#ffffff' : '#15191c'; for (const v of ['t', 'm']) if (e.o?.[v]) delete e.o[v].color; }
      } }
    if (O.moves) p.anims = [...p.anims.filter(a => !(a.name in S.css.anims)), ...Object.entries(S.css.anims).map(([name, body]) => ({ name, body }))];
    if (O.fonts) { const need = new Set([p.font, ...L.map(q => q.e.font)].filter(Boolean)); for (const f of need) for (const a of FontBook.own[fontKey(f)] || []) if (!Object.values(p.assets).some(q => q.kind === 'font' && q.data === a.data)) { p.assets[uid()] = { ...a, weight: String(a.weight), family: f }; did.fonts++; } if (did.fonts) settleFonts(p); }
    return did;
  }
  const told = d => { const w = [d.logo && 'логотип', d.icons && `значков ${d.icons}`, d.photos && `фото ${d.photos}`, d.colors && `цветов ${d.colors}`, d.fonts && `шрифтов ${d.fonts}`].filter(Boolean); return w.length ? 'Из вашей папки: ' + w.join(', ') + '.' : ''; };

  // ——— Экран ———
  const TOG = [['xd', 'Макеты', 'Ссылки XD и проекты сразу идут в библиотеку'], ['logo', 'Логотип', 'Файл со словом logo в имени. Второй, со словом white, для тёмного фона'], ['icons', 'Значки', 'lunch-menu.svg встанет к ссылке Lunch Menu'], ['photos', 'Фото', 'hero.jpg на первый экран, остальные по порядку'], ['colors', 'Цвета из CSS', 'Переменные :root: --bg, --text, --primary, --dark'], ['classes', 'Кнопки и классы из CSS', 'Класс .btn сразу на все кнопки, остальные в наборах стилей'], ['moves', 'Анимации из CSS', 'Все @keyframes появятся в списке эффектов'], ['fonts', 'Шрифты', 'Ставятся там, где макет просит шрифт с таким именем']];
  const count = { xd: () => of('project').length + of('links').reduce((n, f) => n + (data.has(key(f)) ? XD.links(textOf(data.get(key(f)))).length : 0), 0), logo: () => S.files.filter(f => isLogo(f) && f.kind !== 'font').length, icons: () => S.files.filter(isIcon).length, photos: () => S.files.filter(isPhoto).length, colors: () => Object.keys(S.css.theme).length, classes: () => S.css.classes.length, moves: () => Object.keys(S.css.anims).length, fonts: () => of('font').filter(f => !f.bad).length };
  const seg = (k, o) => `<div class="seg" role="group">${Object.entries(o).map(([v, t]) => `<button data-mine="${k}" data-v="${v}" class="${S.on[k] === v ? 'on' : ''}" aria-pressed="${S.on[k] === v}">${t}</button>`).join('')}</div>`;
  function screen() {
    const bad = S.files.filter(f => f.bad), n = S.files.length;
    return `<section class="mk-in mine"><div class="mine-h"><div><h2 class="mk-h">Моя папка</h2><p class="mk-note">${S.ready ? `<code>${esc(S.path)}</code>${n ? `, найдено файлов: ${n}` : ', пока пусто'}` : 'Положите сюда свои макеты, логотип, значки, фото, CSS и шрифты. Программа сама их найдёт и поставит в каждый собранный сайт.'}</p></div><div class="mk-row"><button class="${S.ready ? '' : 'primary'}" data-mine="open">${icon('files')}<span>${S.ready ? 'Открыть папку' : 'Создать папку'}</span></button><button data-mine="choose"><span>Выбрать другую</span></button></div></div>
      ${S.note ? `<p class="mk-note">${esc(S.note)}</p>` : ''}${bad.length ? `<p class="mk-note">Не читаются: ${bad.map(f => esc(f.name)).join(', ')}</p>` : ''}
      <div class="mk-card"><h2 class="mk-h">Что подхватывать <span>работает само, папка проверяется постоянно</span></h2><div class="mine-l">${TOG.map(([k, t, d]) => { const c = count[k](); return `<label class="mine-i"><input type="checkbox" data-mt="${k}" ${S.on[k] ? 'checked' : ''}><span><b>${t}</b><small>${d}</small></span><i class="${c ? 'has' : ''}">${c || 'нет'}</i></label>`; }).join('')}</div>
        <div class="mk-row"><button data-mine="apply" ${P.sections.length && n ? '' : 'disabled'}>${icon('play')}<span>Поставить в открытый сайт</span></button><p class="mk-note" style="margin:0">Новые сайты получают это сразу. Отменить можно через ⌘Z.</p></div></div>
      <div class="mine-2"><div class="mk-card"><h2 class="mk-h">Движение <span>в макетах XD его нет, программа добавляет сама</span></h2>${seg('motion', { style: 'Как в стиле', calm: 'Спокойно', off: 'Без движения' })}<h2 class="mk-h" style="margin-top:18px">Встроенные примеры</h2>${seg('demo', { auto: 'Пока мало своих', always: 'Всегда', never: 'Не показывать' })}</div>
      <div class="mk-card"><h2 class="mk-h">Шрифты по ссылке <span>Adobe Fonts или Google Fonts</span></h2><div class="mk-row"><input id="minekit" type="url" placeholder="https://use.typekit.net/abc1def.css" aria-label="Ссылка на набор шрифтов"><button data-mine="kit"><span>Подключить</span></button></div><p class="mk-note">Шрифты Adobe нельзя скачать файлом. Создайте на fonts.adobe.com веб-проект и вставьте ссылку: сайт будет с настоящим шрифтом. Установленные на этом Mac шрифты берутся сами.</p>${S.on.kits.map((k, i) => `<div class="mine-k"><span>${Object.values(k.names).map(esc).join(', ')}</span><button data-mine="unkit" data-v="${i}" aria-label="Убрать набор" title="Убрать набор">×</button></div>`).join('')}</div></div></section>`;
  }
  const DO = {
    async open() { await call('folder', { op: 'open' }); await scan(); }, async choose() { if (await call('folder', { op: 'choose' })) { await save(); S.files = []; await scan(); } },
    async motion(v) { S.on.motion = v; await save(); }, async demo(v) { S.on.demo = v; Make.demo = v; await save(); await Make.refresh(); },
    async kit() { const i = document.querySelector('#minekit'), k = await kit(i.value.trim()); toast('Подключены шрифты: ' + Object.values(k.names).join(', '), 5000); draw(); }, async unkit(v) { S.on.kits = S.on.kits.filter((_, i) => i !== +v); await save(); toast('Набор убран. Он перестанет действовать после перезапуска программы.', 5000); },
    async apply() { const d = await dress(P); Make.clean(P); commit(); toast(told(d) || 'Подходящих мест для этих файлов на сайте не нашлось.', 5000); }
  };
  document.addEventListener('click', async e => { const b = e.target.closest?.('[data-mine]'); if (!b || b.disabled) return; try { await DO[b.dataset.mine](b.dataset.v); } catch (x) { toast(String(x.message || x), 6000); } MakeUI.redraw(); });
  document.addEventListener('change', async e => { const k = e.target.dataset?.mt; if (!k) return; S.on[k] = e.target.checked ? 1 : 0; await save(); if (k === 'xd' && S.on.xd) scan(); });
  async function start() { if (!native) return; try { const t = await call('folder', { op: 'settings' }); if (t) { const o = JSON.parse(t); delete o.folder; Object.assign(S.on, o); } } catch { } if (!Array.isArray(S.on.kits)) S.on.kits = []; S.set = true; if (enliven()) { lastSnap = docText(); render(); autosave(); } Make.demo = S.on.demo; Make.hide = S.on.hide || []; for (const k of S.on.kits) { Object.assign(FontBook.names, k.names); kitOn(k.url).then(() => render()).catch(() => { }); } FontBook.kits = S.on.kits; await scan(); }
  CMD.folder = () => scan();
  // Встроенный пример нельзя стереть с диска: он внутри программы. Поэтому прячем и умеем вернуть.
  async function hide(id) { S.on.hide = id ? [...new Set([...(S.on.hide || []), id])] : []; Make.hide = S.on.hide; await save(); await Make.refresh(); }
  return { screen, scan, dress, told, start, kit, S, roles, hide, sketch };
})();
Mine.start();
