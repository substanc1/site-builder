// Обновление программы: скачивает и ставит native, здесь только кнопка и сообщения.
'use strict';
for (const t of ['pointerdown', 'keydown', 'drop']) addEventListener(t, () => { window.touched = true; }, { capture: true, once: true });
CMD.say = t => toast(t, 6000);
CMD.updateReady = u => {
  const b = $('#upd'); b.hidden = false; b.title = u.notes || '';
  b.querySelector('span').textContent = `Обновить до ${u.version}`;
  if (!u.can) { b.dataset.cmd = 'updateHow'; b.querySelector('span').textContent = `Вышла версия ${u.version}`; }
};
CMD.update = async () => { toast('Обновляю и открываю снова. Проект сохранён.', 20000); await call('autosave', { text: JSON.stringify(P) }); call('update'); };
CMD.updateHow = () => ask('Перенесите программу в «Программы»', '<p>Сейчас она запущена не из папки «Программы», поэтому не может обновить себя сама. Закройте её, перетащите в «Программы» и откройте оттуда.</p>', 'Понятно', () => { });
CMD.updated = u => toast(`Программа обновлена до версии ${u.version}. ${u.notes || ''}`, 9000);
