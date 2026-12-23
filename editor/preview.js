// Просмотр готового сайта на разных экранах.
'use strict';
const DEVICES = {
  d: [['Монитор', 1920, 1080], ['Ноутбук 15″', 1440, 900], ['Ноутбук 13″', 1280, 800]],
  t: [['iPad Pro 13″', 1032, 1376], ['iPad Air 11″', 820, 1180], ['iPad mini', 744, 1133], ['Android-планшет', 800, 1280]],
  m: [['iPhone Pro Max', 430, 932], ['iPhone', 393, 852], ['iPhone SE', 375, 667], ['Android', 360, 800]]
};
const viewFor = w => w > 1100.98 ? 'd' : w > 700.98 ? 't' : 'm';
const Preview = {
  mode: 'all', pick: { d: 1, t: 1, m: 1 }, turn: false, html: '',
  open(mode) { if (!P.sections.length) return toast('Сначала добавьте на сайт хотя бы один блок'); this.mode = mode || this.mode; this.html = buildSingle(); $('#pv').hidden = false; this.draw(); },
  close() { $('#pv').hidden = true; $('#pvbox').innerHTML = ''; this.html = ''; },
  frames() {
    if (this.mode === 'all') return ['d', 't', 'm'].map(v => DEVICES[v][this.pick[v]]);
    const [n, w, h] = DEVICES[this.mode][this.pick[this.mode]]; return [this.turn && this.mode !== 'd' ? [n, h, w] : [n, w, h]];
  },
  draw() {
    const m = this.mode;
    $('#pvtop').innerHTML = `<div class="seg">${[['all', 'Все сразу'], ...Object.entries(VIEWS)].map(([v, l]) => `<button data-pv="${v}" class="${m === v ? 'on' : ''}">${icon(v)}<span>${l}</span></button>`).join('')}</div>` +
      (m === 'all' ? '' : `<select id="pvdev" aria-label="Модель устройства">${DEVICES[m].map(([n, w, h], i) => `<option value="${i}" ${i === this.pick[m] ? 'selected' : ''}>${n}, ${w} × ${h}</option>`).join('')}</select>${m === 'd' ? '' : `<button data-pv="turn" class="${this.turn ? 'on' : ''}">${icon('rotate')}<span>Повернуть</span></button>`}`) +
      `<button data-pv="replay">${icon('play')}<span>Повторить анимации</span></button>`;
    const box = $('#pvbox'); box.innerHTML = ''; box.className = m;
    for (const [name, w, h] of this.frames()) {
      const v = viewFor(w), f = document.createElement('div'); f.className = 'dev dev-' + (w > 1180 ? 'd' : h > 1000 || w > 1000 ? 't' : v); f.dataset.w = w; f.dataset.h = h;
      f.innerHTML = `<div class="dev-body"><iframe sandbox="allow-scripts" title="${esc(name)}"></iframe></div><div class="dev-cap"><b>${esc(name)}</b><span>${w} × ${h}${v !== m && m !== 'all' ? ', раскладка: ' + VIEWS[v].toLowerCase() : ''}</span><button data-pv="edit" data-v="${v}">${icon('edit')}<span>Поправить</span></button></div>`;
      const fr = f.querySelector('iframe'); fr.style.width = w + 'px'; fr.style.height = h + 'px'; fr.srcdoc = this.html; box.append(f);
    }
    this.fit();
  },
  // Все устройства в одном масштабе, чтобы размеры можно было сравнить на глаз.
  fit() {
    const box = $('#pvbox'), L = [...box.children]; if (!L.length) return;
    const EDGE = 28, cap = 58, gap = 36, W = box.clientWidth - 48 - gap * (L.length - 1) - EDGE * L.length, H = box.clientHeight - 48 - cap - EDGE;
    const k = Math.min(1, W / L.reduce((s, f) => s + +f.dataset.w, 0), H / Math.max(...L.map(f => +f.dataset.h)));
    for (const f of L) { const b = f.querySelector('.dev-body'); b.style.width = f.dataset.w * k + 'px'; b.style.height = f.dataset.h * k + 'px'; f.querySelector('iframe').style.transform = `scale(${k})`; }
  },
  act(d) {
    if (d.pv === 'edit') { this.close(); return setView(d.v); }
    if (d.pv === 'turn') this.turn = !this.turn; else if (d.pv !== 'replay') this.mode = d.pv;
    this.draw();
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-pv]'); if (b) Preview.act(b.dataset); });
document.addEventListener('change', e => { if (e.target.id === 'pvdev') { Preview.pick[Preview.mode] = +e.target.value; Preview.draw(); } });
addEventListener('resize', () => { if (Preview.html) Preview.fit(); });
