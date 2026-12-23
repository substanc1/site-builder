// Просмотр готового сайта на разных экранах.
'use strict';
const DEVICES = {
  d: [['Монитор', 1920, 1080], ['Ноутбук 15″', 1440, 900], ['Ноутбук 13″', 1280, 800]],
  t: [['iPad Pro 13″', 1032, 1376], ['iPad Air 11″', 820, 1180], ['iPad mini', 744, 1133], ['Android-планшет', 800, 1280]],
  m: [['iPhone Pro Max', 430, 932], ['iPhone', 393, 852], ['iPhone SE', 375, 667], ['Android', 360, 800]]
};
const viewFor = w => w > 1100.98 ? 'd' : w > 700.98 ? 't' : 'm';
// Страница стоит на ровном фоне в настоящую ширину экрана и на всю высоту окна, прокручивается внутри. Рамок телефонов нет.
const Preview = {
  mode: 'd', pick: { d: 1, t: 1, m: 1 }, turn: false, html: '', at: 0,
  open(mode) {
    if (!P.sections.length) return toast('Сначала добавьте на сайт хотя бы один блок'); const H = P.sections.reduce((n, s) => n + secH(s), 0) || 1; this.at = viewEl.scrollTop / zoom / H; this.mode = mode || view;
    this.html = buildSingle().replace('</body>', () => `<script>(function(){var k=0;addEventListener('message',function(e){if(e.source!==parent||typeof e.data!=='number')return;k=e.data;go()});function go(){scrollTo(0,k*document.documentElement.scrollHeight)}addEventListener('scroll',function(){parent.postMessage({sb:scrollY/document.documentElement.scrollHeight},'*')},{passive:true})})()</` + 'script></body>');
    $('#pv').hidden = false; document.body.classList.add('viewing'); this.draw(); bar();
  },
  close() { if (!this.html) return; $('#pv').hidden = true; $('#pvbox').innerHTML = ''; this.html = ''; document.body.classList.remove('viewing'); const v = this.mode; if (v !== 'all' && v !== view) setView(v); const H = P.sections.reduce((n, s) => n + secH(s), 0); viewEl.scrollTop = this.at * H * zoom; bar(); },
  show(v) { this.mode = v; this.draw(); bar(); },
  frames() {
    if (this.mode === 'all') return ['d', 't', 'm'].map(v => DEVICES[v][this.pick[v]]);
    const [n, w, h] = DEVICES[this.mode][this.pick[this.mode]]; return [this.turn && this.mode !== 'd' ? [n, h, w] : [n, w, h]];
  },
  draw() {
    const m = this.mode;
    $('#pvtop').innerHTML = (m === 'all' ? '<span>Компьютер, планшет и телефон рядом</span>' : `<select id="pvdev" aria-label="Размер экрана">${DEVICES[m].map(([n, w], i) => `<option value="${i}" ${i === this.pick[m] ? 'selected' : ''}>${n}, ${w} px</option>`).join('')}</select>${m === 'd' ? '' : `<button data-pv="turn" class="${this.turn ? 'on' : ''}">${icon('rotate')}<span>Повернуть</span></button>`}`) +
      `<span id="pvk"></span><span class="grow"></span><button data-pv="replay">${icon('play')}<span>Повторить анимации</span></button><button data-pv="all" class="${m === 'all' ? 'on' : ''}">${icon('all')}<span>Все три рядом</span></button>`;
    const box = $('#pvbox'); box.innerHTML = ''; box.className = m;
    for (const [name, w] of this.frames()) {
      const f = document.createElement('div'); f.className = 'dev'; f.dataset.w = w; f.innerHTML = `<iframe sandbox="allow-scripts" title="${esc(name)}"></iframe>`;
      const fr = f.firstChild; fr.style.width = w + 'px'; fr.onload = () => { fr.contentWindow?.postMessage(this.at, '*'); setTimeout(() => fr.contentWindow?.postMessage(this.at, '*'), 350); }; fr.srcdoc = this.html; box.append(f);
    }
    this.fit();
  },
  // Планшет и телефон показаны один к одному. Уменьшаем, только если экран не помещается по ширине.
  fit() {
    const box = $('#pvbox'), L = [...box.children]; if (!L.length) return;
    const k = Math.min(1, (box.clientWidth - (this.mode === 'd' ? 0 : 48) - 24 * (L.length - 1)) / L.reduce((s, f) => s + +f.dataset.w, 0)), H = box.clientHeight;
    for (const f of L) { f.style.width = f.dataset.w * k + 'px'; f.firstChild.style.height = H / k + 'px'; f.firstChild.style.transform = `scale(${k})`; }
    $('#pvk').textContent = k > .995 ? 'Масштаб 100%' : `Масштаб ${Math.round(k * 100)}%`;
  },
  act(d) {
    if (d.pv === 'turn') this.turn = !this.turn; else if (d.pv === 'all') this.mode = this.mode === 'all' ? view : 'all';
    this.draw(); bar();
  }
};
addEventListener('message', e => { if (Preview.html && typeof e.data?.sb === 'number' && [...document.querySelectorAll('#pvbox iframe')].some(f => f.contentWindow === e.source)) Preview.at = clamp(e.data.sb, 0, 1); });
document.addEventListener('click', e => { const b = e.target.closest('[data-pv]'); if (b) Preview.act(b.dataset); });
document.addEventListener('change', e => { if (e.target.id === 'pvdev') { Preview.pick[Preview.mode] = +e.target.value; Preview.draw(); } });
addEventListener('resize', () => { if (Preview.html) Preview.fit(); });
