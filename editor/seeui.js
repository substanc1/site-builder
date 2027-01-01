// Окно разбора картинки: выбрать детали и перенести на сайт или сохранить файлами.
'use strict';
const SeeUI = (() => {
  const box = document.createElement('div'); box.id = 'see'; box.hidden = true; document.body.append(box);
  const q = s => box.querySelector(s), KIND = { text: ['надпись', 'надписи', 'надписей'], button: ['кнопка', 'кнопки', 'кнопок'], box: ['плашка', 'плашки', 'плашек'], image: ['картинка', 'картинки', 'картинок'], area: ['рамка', 'рамки', 'рамок'] };
  const many = (n, [a, b, c]) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  let S = null, turn = 0, told = false;

  async function open(o) { // { name, data, mime, url, ref, auto, y }: auto сразу ставит всё блоками, y говорит, куда
    const my = ++turn, i = new Image(); i.src = `data:${o.mime};base64,${o.data}`; box.hidden = false; S = { name: o.name || 'Картинка', ref: o.ref, url: o.url, busy: 'Открываю картинку', pick: new Set(), z: 1 }; draw();
    try {
      await i.decode(); if (!i.naturalWidth) throw new Error('у картинки нет размера'); const cv = See.board(i.naturalWidth, i.naturalHeight), g = See.pen(cv); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(i, 0, 0);
      const r = await See.scan(cv, m => { if (my === turn) { S.busy = m; const b = q('.see-busy span'); if (b) b.textContent = m; } }); if (my !== turn) return; Object.assign(S, r, { cv, busy: '', width: See.widthOf(cv.width, cv.height, o.mime === 'image/png' ? See.density(o.data) : 1) }); if (o.auto) { S.busy = 'Ставлю на сайт'; return await toBlocks(S.blocks, o.y); } draw(); fitZoom();
      if (r.fast && !told) { told = true; toast('Точное чтение в macOS сейчас не отвечает, поэтому надписи прочитаны быстрым способом: проверьте их, русские буквы он не знает. Обычно помогает перезагрузка компьютера.', 12000); } else if (r.deaf) toast('Надписи прочитать не получилось: ' + r.deaf + '. Картинки и плашки найдены.', 9000);
    } catch (e) { if (my !== turn) return; close(); toast('Картинка не разобралась: ' + (e.message || e), 7000); }
  }
  const close = () => { turn++; S = null; box.hidden = true; box.innerHTML = ''; };
  const full = (i, o = {}) => ({ x: i.x / S.k, y: i.y / S.k, w: i.w / S.k, h: i.h / S.k, ...o }), site = () => S.width / S.W, chosen = () => [...S.items, ...(S.area ? [S.area] : [])].filter(i => S.pick.has(i.id));
  const within = b => S.items.filter(i => i !== b && i.id !== b.id && See.inside(i, b, .8) && See.area(i) < See.area(b) * 1.01);

  // ——— Из детали в элемент сайта ———
  const nameOf = i => i.type === 'image' ? (i.photo ? 'Фото' : 'Рисунок') : i.text ? i.text.replace(/\s+/g, ' ').slice(0, 40) : 'Плашка';
  async function picture(i, over = []) { // { mime, data, w, h }: рисунок в SVG, если контуры вышли точными, иначе PNG или JPG
    const f = full(i), c = See.crop(S.cv, f), solo = i.type !== 'area' && !i.photo && i.bed;
    const holes = over.filter(o => See.meet(o, i)).map(o => { const p = o.type === 'text' ? o.size * .18 : 2, r = full({ x: o.x - p, y: o.y - p, w: o.w + p * 2, h: o.h + p * 2 }); return { ...r, x: r.x - f.x, y: r.y - f.y }; }); if (holes.length) See.patch(c, holes);
    if (solo) { const v = await See.toSvg(c, i.bed); if (v && v.gap < (Math.max(i.w, i.h) > 160 ? .01 : .05) && v.svg.length < 90000) return { mime: 'image/svg+xml', ext: 'svg', data: btoa(v.svg), w: c.width, h: c.height }; return { mime: 'image/png', ext: 'png', data: See.b64(See.lift(c, i.bed)), w: c.width, h: c.height }; }
    return i.photo || i.type === 'area' ? { mime: 'image/jpeg', ext: 'jpg', data: See.b64(c, 'image/jpeg', .9), w: c.width, h: c.height } : { mime: 'image/png', ext: 'png', data: See.b64(c), w: c.width, h: c.height };
  }
  // Подобранный шрифт едет в проект файлом, чтобы сайт выглядел одинаково везде.
  const bring = f => { for (const w of [400, 700]) { const a = See.web.get(f + '|' + w); if (a && !Object.values(P.assets).some(q => q.kind === 'font' && q.family === f && (q.weight || 400) === w)) addAsset({ ...a }); } };
  async function elements(list, pool = list) {
    [...new Set(list.map(i => i.font).filter(Boolean))].forEach(bring); const k = site(), out = [], L = S.items.filter(i => list.includes(i)).concat(list.filter(i => i.type === 'area'));
    for (const [n, i] of L.entries()) {
      const g = { x: r1(i.x * k), y: r1(i.y * k), w: r1(i.w * k), h: r1(i.h * k), name: nameOf(i) }, skin = { bg: i.c && See.hex(i.c), radius: r1((i.r || 0) * k), ...(i.bw ? { bw: r1(Math.max(1, i.bw * k)), bc: See.hex(i.bc) } : {}), ...(i.shadow ? { shadow: i.shadow.replace(/-?[\d.]+px/g, v => r1(parseFloat(v) * k) + 'px') } : {}) };
      if (i.type === 'box') out.push({ type: 'box', ...g, ...skin });
      else if (i.type === 'button') out.push({ type: 'button', ...g, ...skin, text: i.text, size: r1(i.size * k), weight: i.weight, color: See.hex(i.color), font: i.font === P.font ? undefined : i.font });
      else if (i.type === 'text') {
        const size = Math.round(i.size * k * 2) / 2, lh = i.lh ? clamp(Math.round(i.lh * 100) / 100, .9, 2.4) : size > 30 ? 1.15 : 1.4, w = i.w * k, e = { type: 'text', ...g, text: i.text, size, weight: i.weight, lh, color: See.hex(i.color), align: i.align || 'left', font: i.font === P.font ? undefined : i.font };
        e.w = Math.ceil(w * 1.02 + size * .3); if (e.align === 'center') e.x = r1(i.x * k - (e.w - w) / 2); if (e.align === 'right') e.x = r1(i.x * k - (e.w - w)); refit(e, i.L.length); e.y = r1(i.base * k - size * (lh / 2 + .35)); if (i.under) Fit.beds.set(e, See.hex(i.under)); out.push(e);
      } else { const a = await picture(i, (i.type === 'area' ? [] : S.items.slice(S.items.indexOf(i) + 1)).filter(o => pool.includes(o) && o.type !== 'image' && o.type !== 'area')), asset = addAsset({ name: `${nameOf(i) === 'Фото' || i.type === 'area' ? 'photo' : 'icon'}-${n + 1}.${a.ext}`, kind: 'image', mime: a.mime, data: a.data, w: a.w, h: a.h }); out.push({ type: 'image', ...g, asset, radius: r1((i.r || 0) * k), fit: a.ext === 'jpg' ? 'cover' : 'contain' }); }
      if (out.at(-1).font === undefined) delete out.at(-1).font;
    }
    return out;
  }
  const working = async (t, f) => { if (S.work) return; S.work = 1; box.classList.add('work'); toast(t, 60000); await new Promise(r => setTimeout(r, 30)); try { await f(); } catch (e) { toast('Не получилось: ' + (e.message || e), 7000); } finally { if (S) S.work = 0; box.classList.remove('work'); } };
  const toSite = () => working('Переношу на сайт', async () => { const L = chosen(), E = await elements(L); if (view !== 'd') setView('d'); const made = addEls(E); autosave(); const s = secOf(made[0].id); toast(`На сайте: ${many(made.length, ['деталь', 'детали', 'деталей'])} в блоке «${s.name}». Можно выбрать ещё или закрыть окно.`, 5000); });
  // Пустой проект берёт цвета и шрифт со снимка, чтобы стиль сайта и описание в ZIP совпадали с тем, что видно.
  function dressUp(B) {
    const T = B.flatMap(b => b.items), most = L => { const n = {}; let best = ''; for (const [v, w] of L) if (v) { n[v] = (n[v] || 0) + w; if (!best || n[v] > n[best]) best = v; } return best; };
    const bg = most(B.map(b => [b.bg && See.hex(b.bg), b.h])), texts = T.filter(i => i.type === 'text'), ink = most(texts.map(i => [See.hex(i.color), i.text.length])), fill = most(T.filter(i => i.type === 'button' && i.c).map(i => [See.hex(i.c), 1])), soft = most(T.filter(i => i.type === 'box' && i.c && See.hex(i.c) !== bg).map(i => [See.hex(i.c), i.w * i.h])), font = most(texts.map(i => [i.font, i.text.length]));
    if (bg) P.theme = { ...P.theme, bg, soft: soft || bg, ink: ink || P.theme.ink, accent: fill || soft || P.theme.accent }; if (font) P.font = font;
  }
  const toBlocks = (B, y0) => working('Собираю блоки', async () => {
    if (!P.sections.length) dressUp(B); const k = site(), low = y0 == null ? null : P.sections.find(s => y0 < secTop(s) + secH(s) / 2), at = low ? P.sections.indexOf(low) : P.sections.length, pool = B.flatMap(b => b.items), mid = Math.max(0, Math.round((PAGE.d - S.width) / 2)); let n = 0;
    for (const b of B) { const L = await elements(b.items, pool), y = r1(b.y * k); for (const e of L) { e.y = r1(e.y - y); e.x = r1(e.x + mid); } const T = b.items.filter(i => i.text).sort((a, c) => c.size - a.size)[0]; const made = addSection({ h: Math.max(40, Math.round(b.h * k)), bg: See.hex(b.bg), els: L }, T ? T.text.replace(/\s+/g, ' ').slice(0, 36) : 'Блок ' + (P.sections.length + 1), at + B.indexOf(b)); made.shot = true; L.forEach((e, i) => { if (Fit.beds.has(e)) Fit.beds.set(made.els[i], Fit.beds.get(e)); }); n += L.length; }
    if (!P.sections.some(s => s.els.some(e => e.tag === 'h1'))) { const h = P.sections.slice(at, at + B.length).flatMap(s => s.els).filter(e => e.type === 'text').sort((a, b) => b.size - a.size)[0]; if (h) h.tag = 'h1'; }
    Fit.apply(P.sections.slice(at, at + B.length));
    // Соседние блоки одного снимка уже подогнаны друг к другу, стык сверяем только с тем, что было на сайте раньше.
    if (view !== 'd') setView('d'); if (B.length > 1) joints.push(...Make.seams({ sections: P.sections.slice(at, at + B.length) })); commit(); autosave(); const s = P.sections[at]; close(); render(); if (s) focusSec(s); toast(`Готово: ${many(B.length, ['блок', 'блока', 'блоков'])}, ${many(n, ['деталь', 'детали', 'деталей'])}. Тексты и картинки можно менять как обычно.`, 6000);
  });
  const safe = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40) || 'detal';
  // Надпись и плашку в SVG тоже переводим контурами: получится ровно то, что на картинке.
  const bedOf = i => i.type === 'text' ? i.under : i.bed || null;
  async function vector(i) { if (i.type === 'box') { const f = full(i), b = (i.bw || 0) / S.k, r = (i.r || 0) / S.k; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r1(f.w)} ${r1(f.h)}" width="${r1(f.w)}" height="${r1(f.h)}"><rect x="${r1(b / 2)}" y="${r1(b / 2)}" width="${r1(f.w - b)}" height="${r1(f.h - b)}" rx="${r1(Math.max(0, r - b / 2))}" fill="${See.hex(i.c)}"${b ? ` stroke="${See.hex(i.bc)}" stroke-width="${r1(b)}"` : ''}/></svg>`; } const c = See.crop(S.cv, full(i.type === 'text' ? { x: i.x - 2, y: i.y - 2, w: i.w + 4, h: i.h + 4 } : i)); return (await See.toSvg(c, bedOf(i)))?.svg; }
  const save = ext => working(ext === 'svg' ? 'Перевожу в контуры' : 'Готовлю картинки', async () => {
    const files = [], bad = [], seen = {}; for (const i of chosen()) { const base = safe(nameOf(i)), n = (seen[base] = (seen[base] || 0) + 1), name = (base + (n > 1 ? '-' + n : '')) + '.' + ext; if (ext === 'svg') { const v = i.photo ? null : await vector(i); if (v) files.push({ name, data: btoa(unescape(encodeURIComponent(v))) }); else bad.push(i); } else { const c = See.crop(S.cv, full(i)); files.push({ name, data: See.b64(bedOf(i) && !i.photo ? See.lift(c, bedOf(i)) : c) }); } }
    if (!files.length) return toast('Фото в SVG не переводится: это не рисунок из контуров. Сохраните его как PNG.', 7000); const r = await call('saveFiles', { files }); toast(r ? `Сохранено: ${r}.` + (bad.length ? ` Фото пропущены, их сохраните как PNG: ${bad.length}.` : '') : 'Сохранение отменено', 6000);
  });
  const cut = () => working('Вырезаю предмет', async () => { const i = chosen()[0], c = See.crop(S.cv, full(i)), d = await call('cut', { data: See.b64(c) }), k = site(), asset = addAsset({ name: 'bez-fona.png', kind: 'image', mime: 'image/png', data: d, w: c.width, h: c.height }); if (view !== 'd') setView('d'); addEls([{ type: 'image', name: 'Без фона', x: 0, y: 0, w: r1(i.w * k), h: r1(i.h * k), asset, radius: 0, fit: 'contain' }]); autosave(); toast('Предмет без фона стоит на сайте', 4000); });

  // ——— Экран ———
  function draw() {
    const top = q('.see-view')?.scrollTop || 0, left = q('.see-view')?.scrollLeft || 0;
    box.innerHTML = `<div class="see-top"><h1>Разбор картинки</h1><span class="see-name">${esc(S.name)}</span><span class="grow"></span>${S.busy ? '' : `<div class="seg"><button data-s="out" title="Мельче" aria-label="Мельче">${icon('minus')}</button><button data-s="fit" title="Вписать по ширине">Вписать</button><button data-s="in" title="Крупнее" aria-label="Крупнее">${icon('plus')}</button></div>`}<button data-s="close">Закрыть</button></div>
      <div class="see-main">${S.busy ? `<div class="see-busy"><i></i><span>${esc(S.busy)}</span></div>` : `<div class="see-view"><div class="see-page"><canvas></canvas><div class="see-over"></div></div></div><aside class="see-side"></aside>`}</div>`;
    if (S.busy) return; const c = q('canvas'); c.width = S.W; c.height = S.H; c.getContext('2d').drawImage(S.cv, 0, 0, S.W, S.H); q('.see-over').innerHTML = S.items.slice().sort((a, b) => See.area(b) - See.area(a)).map(i => `<button class="see-i k-${i.type}" data-i="${i.id}" aria-label="${esc(nameOf(i))}" style="left:${i.x / S.W * 100}%;top:${i.y / S.H * 100}%;width:${i.w / S.W * 100}%;height:${i.h / S.H * 100}%"></button>`).join('') + '<div class="see-area" hidden></div>'; zoomTo(S.z); mark(); q('.see-view').scrollTo(left, top);
  }
  function zoomTo(z) { S.z = clamp(z, .1, 4); const p = q('.see-page'); p.style.width = S.W * S.z + 'px'; p.style.height = S.H * S.z + 'px'; }
  const fitZoom = () => zoomTo(Math.min(S.W < 700 ? 2 : 1.2, (q('.see-view').clientWidth - 48) / S.W));
  function mark() { for (const b of box.querySelectorAll('.see-i')) { const on = S.pick.has(b.dataset.i); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } const a = q('.see-area'); a.hidden = !S.area; if (S.area) { const i = S.area; a.style.cssText = `left:${i.x / S.W * 100}%;top:${i.y / S.H * 100}%;width:${i.w / S.W * 100}%;height:${i.h / S.H * 100}%`; } side(); }
  function side() {
    const L = chosen(), one = L.length === 1 && L[0], n = {}; L.forEach(i => { n[i.type] = (n[i.type] || 0) + 1; }); const inn = S.area ? within(S.area) : [], had = q('.see-side').scrollTop, pics = L.some(i => i.photo || i.type === 'area'), all = k => S.items.filter(i => i.type === k);
    q('.see-side').innerHTML = `${L.length ? `<section><h3>Выбрано</h3>${one ? `<div class="see-pre"><canvas></canvas></div>` : ''}<p class="see-sum">${Object.keys(n).map(k => many(n[k], KIND[k])).join(', ')}</p>
      ${one?.text !== undefined ? `<label class="f"><span>Текст, можно поправить</span><textarea data-see="text">${esc(one.text)}</textarea></label>` : ''}
      ${S.area && one === S.area && inn.length ? `<button class="wide primary" data-s="inside">Взять то, что внутри: ${inn.length}</button><button class="wide" data-s="site">Поставить рамку одной картинкой</button>` : `<button class="wide primary" data-s="site">К нам на сайт</button>`}
      <div class="grid"><button data-s="png">Сохранить PNG</button><button data-s="svg" ${L.every(i => i.photo) ? 'disabled title="Фото состоит не из контуров, в SVG его не перевести"' : 'title="Рисунок, надпись или плашка контурами"'}>Сохранить SVG</button></div>${one && pics ? '<button class="wide" data-s="cut" title="Человек или предмет без фона сразу встанет на сайт">Вырезать предмет без фона</button>' : ''}<button class="wide see-quiet" data-s="none">Снять выделение</button></section>`
      : `<section><h3>Что взять</h3><p class="hint">Щёлкните по детали. С клавишей ⇧ можно выбрать несколько. Чтобы взять любой кусок, обведите его рамкой.</p></section>`}
      <section><h3>Весь снимок</h3><button class="wide${L.length ? '' : ' primary'}" data-s="all">Перенести блоками: ${S.blocks.length}</button><p class="hint">Каждый блок встанет в конец сайта: тексты текстами, кнопки кнопками.</p>${S.blocks.length > 1 ? `<div class="see-blocks">${S.blocks.map((b, i) => `<div><button data-b="${i}" title="Показать и выделить">${esc(String(b.items.filter(t => t.text).sort((a, c) => c.size - a.size)[0]?.text || 'Блок ' + (i + 1)).replace(/\s+/g, ' ').slice(0, 30))}</button><button data-one="${i}" title="Перенести этот блок">На сайт</button></div>`).join('')}</div>` : ''}</section>
      <section><h3>Выделить все</h3><div class="grid">${Object.entries({ text: 'Надписи', button: 'Кнопки', image: 'Картинки', box: 'Плашки' }).map(([k, t]) => `<button data-k="${k}" ${all(k).length ? '' : 'disabled'}>${t}: ${all(k).length}</button>`).join('')}</div><label class="f"><span>Ширина снимка на сайте, px</span><input type="number" data-see="width" min="100" max="3000" value="${S.width}"></label></section>`;
    q('.see-side').scrollTop = had; const c = q('.see-pre canvas'); if (c) { const f = full(one), k = Math.min(2, 480 / f.w, 260 / f.h); c.width = Math.max(1, f.w * k); c.height = Math.max(1, f.h * k); c.getContext('2d').drawImage(S.cv, f.x, f.y, f.w, f.h, 0, 0, c.width, c.height); }
  }
  // Плашку берём вместе с тем, что на ней лежит: получается целая карточка.
  function choose(i, more) { const L = i.type === 'box' ? [i, ...within(i)] : [i], on = more && S.pick.has(i.id); if (!more) { S.pick.clear(); S.area = null; } for (const e of L) on ? S.pick.delete(e.id) : S.pick.add(e.id); mark(); }
  const DO = { close, fit: fitZoom, in: () => zoomTo(S.z * 1.25), out: () => zoomTo(S.z / 1.25), site: toSite, png: () => save('png'), svg: () => save('svg'), cut, none: () => { S.pick.clear(); S.area = null; mark(); }, all: () => toBlocks(S.blocks), inside: () => { const L = within(S.area); S.area = null; S.pick = new Set(L.map(i => i.id)); mark(); } };
  box.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b || !S) return; ev.stopPropagation(); const d = b.dataset; if (S.work) return; if (d.s) DO[d.s](); else if (d.b) { const B = S.blocks[d.b]; S.area = null; S.pick = new Set(B.items.map(i => i.id)); mark(); q('.see-view').scrollTo({ top: B.y * S.z, behavior: 'smooth' }); } else if (d.one) toBlocks([S.blocks[d.one]]); else if (d.k) { S.area = null; S.pick = new Set(S.items.filter(i => i.type === d.k).map(i => i.id)); mark(); } else if (d.i && ev.detail === 0) choose(S.items.find(i => i.id === d.i), ev.shiftKey); });
  box.addEventListener('input', ev => { const d = ev.target.dataset.see; if (d === 'text') { const i = chosen()[0]; if (i) i.text = ev.target.value; } else if (d === 'width') { const v = +ev.target.value; if (v >= 100 && v <= 3000) S.width = v; } });
  box.addEventListener('pointerdown', ev => {
    const p = ev.target.closest('.see-page'); if (!p || ev.button || !S || S.work) return; ev.preventDefault(); const hit = ev.target.closest('.see-i'), at = e => { const r = p.getBoundingClientRect(); return [clamp((e.clientX - r.left) / S.z, 0, S.W), clamp((e.clientY - r.top) / S.z, 0, S.H)]; }, a = at(ev); let moved = false; p.setPointerCapture(ev.pointerId);
    const move = e => { const b = at(e); if (!moved && Math.hypot(b[0] - a[0], b[1] - a[1]) * S.z < 5) return; moved = true; S.area = { id: 'area', type: 'area', x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.max(1, Math.abs(a[0] - b[0])), h: Math.max(1, Math.abs(a[1] - b[1])) }; const i = S.area, el = q('.see-area'); el.hidden = false; el.style.cssText = `left:${i.x / S.W * 100}%;top:${i.y / S.H * 100}%;width:${i.w / S.W * 100}%;height:${i.h / S.H * 100}%`; };
    const up = () => { p.removeEventListener('pointermove', move); p.removeEventListener('pointerup', up); p.removeEventListener('pointercancel', up); if (!S) return; if (moved) { if (S.area.w < 6 || S.area.h < 6) S.area = null; S.pick = new Set(S.area ? ['area'] : []); mark(); } else if (hit) choose(S.items.find(i => i.id === hit.dataset.i), ev.shiftKey); else DO.none(); };
    p.addEventListener('pointermove', move); p.addEventListener('pointerup', up); p.addEventListener('pointercancel', up);
  });
  box.addEventListener('wheel', ev => { if (!(ev.ctrlKey || ev.metaKey) || !S || S.busy) return; ev.preventDefault(); const v = q('.see-view'), r = v.getBoundingClientRect(), x = (ev.clientX - r.left + v.scrollLeft) / S.z, y = (ev.clientY - r.top + v.scrollTop) / S.z; zoomTo(S.z * Math.exp(-ev.deltaY * .01)); v.scrollTo(x * S.z - ev.clientX + r.left, y * S.z - ev.clientY + r.top); }, { passive: false });
  addEventListener('keydown', e => { if (box.hidden || document.querySelector('dialog[open]')) return; if (e.key === 'Escape') { if (S.pick?.size) DO.none(); else close(); e.stopImmediatePropagation(); } else if (!/^(TEXTAREA|INPUT)$/.test(e.target.tagName) && !e.metaKey && !e.ctrlKey && !['Tab', 'Enter', ' '].includes(e.key)) e.stopImmediatePropagation(); }, true);
  // ——— Dribbble ———
  const note = f => { try { const u = new URL(f); return u.host + u.pathname; } catch { return ''; } };
  Object.assign(CMD, {
    say: t => toast(t, 6000), shelfOpen: on => Panes.narrow(on), shelfWait: () => toast('Беру картинку', 40000),
    shelfTake: a => { if (!$('#pv').hidden) CMD.closePreview(); const r = { id: uid(), name: a.name, url: '', from: note(a.from), note: '', asset: addAsset({ name: a.name, kind: 'ref', mime: a.mime, data: a.data }) }; P.refs.unshift(r); commit(); render(); open({ name: a.name, mime: a.mime, data: a.data, ref: r.id, auto: a.mode === 'site', y: a.y }); },
  });
  return { open, close, get state() { return S; }, choose, do: DO, elements };
})();
