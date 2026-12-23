// Проверка перед выпуском: собирает сайт, правит его на разных устройствах, сохраняет ZIP и открывает обратно.
const bad = [], ok = (name, v) => { if (!v) bad.push(name); }, $q = s => document.querySelector(s), S = n => P.sections.find(s => s.name === n);
window.onerror = m => { bad.push('ошибка: ' + m); };
await native.postMessage({ cmd: 'forget' });
for (const k of Object.keys(BLOCKS)) { // каждый готовый блок помещается на всех экранах
  P = newProject(); view = 'd'; sel = []; secSel = null; const s = addSection(BLOCKS[k](), k); render();
  for (const c of checks()) if (HARD.includes(c.kind) && c.kind !== 'Нет картинки' && c.kind !== 'Ссылка на несуществующий блок') bad.push(`блок ${k}: ${c.kind}. ${c.text}`);
}
for (const k of Object.keys(STARTERS)) { load(newProject()); $q(`[data-start="${k}"]`).click(); for (const c of checks()) if (HARD.includes(c.kind) && c.kind !== 'Нет картинки') bad.push(`шаблон ${k}: ${c.kind}. ${c.text}`); }
load(newProject()); $q('[data-start="Лендинг"]').click(); P.name = 'Проверка'; commit();
let h = all().find(e => e.tag === 'h1');
setView('t'); sel = [h.id]; put(h, 'color', '#c02020'); put(h, 'text', 'Только планшет'); commit(); render();
ok('правка только на планшете', eff(h, 't').color === '#c02020' && h.color !== '#c02020' && eff(h, 'm').text !== 'Только планшет');
$q('[data-reset=color]').click(); ok('сброс поля', eff(h, 't').color === h.color);
setView('m'); const x = h.x; setGeo(h, { x: 40 }); draw(); commit(); ok('место только на телефоне', geo(h).x === 40 && h.x === x);
CMD.undo(); h = all().find(e => e.tag === 'h1'); ok('отмена', layout(secOf(h.id), 'm').map[h.id].x !== 40);
ok('кнопка меню на телефоне', !!layout(S('Шапка'), 'm').menu);
setView('d'); openLib(1, 100, 100); $q('.libpop [data-block]').click(); ok('вставка между блоками', P.sections.length === STARTERS['Лендинг'].length + 1); CMD.undo();
P.assets.a1 = { name: 'лого.svg', mime: 'image/svg+xml', kind: 'image', w: 10, h: 10, data: btoa('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5"/></svg>') };
addEls([assetEl('a1')]); const n = all().length;
await savePackage(false); ok('ZIP: ' + $q('#toast').textContent, isSaved() && P.file === 'proverka.zip');
const back = JSON.parse(await native.postMessage({ cmd: 'open', name: 'proverka.zip' })); load(back); ok('открытие ZIP', all().length === n && P.name === 'Проверка' && isSaved());
Preview.open('all'); ok('просмотр', document.querySelectorAll('.dev').length === 3); Preview.close();
return bad.length ? 'ОШИБКИ\n' + [...new Set(bad)].join('\n') : 'OK';
