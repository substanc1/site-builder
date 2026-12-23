// Готовый сайт и ZIP, по которому другой Claude повторит его один в один.
'use strict';
// Размеры считаются от ширины экрана: внутри своего диапазона каждая раскладка сжимается целиком.
const U = n => `calc(${r1(n)} * var(--u))`;
const DEV = ['d', 't', 'm'], UMAX = { d: 1, t: 1.15, m: 1.2 }, KEY = { d: 'desktop', t: 'tablet', m: 'phone' };
const media = (v, css) => `@media${MEDIA[v]}{\n${css}}\n`;
const SITE_CSS = () => `html{scroll-behavior:smooth;-webkit-print-color-adjust:exact;print-color-adjust:exact;-webkit-text-size-adjust:100%}body{margin:0;overflow-x:clip;background:${color('@bg')}}
.s{position:relative;width:100%;overflow-x:clip}.c{position:relative;height:100%;margin:0 auto}
${BASE_CSS}
${MENU_CSS}
.fd{display:grid;grid-template-rows:0fr;visibility:hidden;text-align:left;white-space:pre-line;transition:grid-template-rows .35s ease,visibility 0s .35s}.fd>span{overflow:hidden;min-height:0}.fd>span::before{content:'';display:block;height:.7em}.fd.open{grid-template-rows:1fr;visibility:visible;transition:grid-template-rows .35s ease}[data-fold]{cursor:pointer}[data-fold].t-image>.i{transition:rotate .3s}[data-fold].t-image.up>.i{rotate:180deg}.sld .e{transition:translate .35s ease,height .35s ease}.sld .s{transition:height .35s ease}.cur{border-right:.06em solid;margin-left:.04em;animation:cur 1s steps(2) infinite}@keyframes cur{50%{border-color:transparent}}
.e{margin:0}.ph{width:100%;height:100%;background:rgba(128,128,128,.18)}
${DEV.map(v => `@media${MEDIA[v]}{:root{--u:min(${UMAX[v]}px,calc(100vw / ${PAGE[v]}))}.c{width:calc(${PAGE[v]} * var(--u))}.e>.i[data-on]:not([data-on~=${KEY[v]}]){display:none!important}}`).join('\n')}
.e[data-ctl],.e[data-tab]{cursor:pointer}.e[data-ctl]:focus-visible,.e[data-tab]:focus-visible{outline:2px solid currentColor;outline-offset:2px}.e[data-car]>.i{transition:opacity .22s}.e.sw>.i{opacity:0!important}
@media(prefers-reduced-motion:reduce){.e>.i{animation:none!important;transition:none!important}html{scroll-behavior:auto}}`;
const SITE_JS = () => String.raw`document.documentElement.classList.add('js');
addEventListener('DOMContentLoaded',function(){
${MENU_JS}  var root=document.documentElement,still=root.dataset.still,calm=matchMedia('(prefers-reduced-motion:reduce)').matches,once='once' in root.dataset;
  function all(q,r){return [].slice.call((r||document).querySelectorAll(q))}
  // Следит за элементом: enter вызывается, когда он показался, leave, когда целиком ушёл с экрана. Поэтому появление играет каждый раз.
  function watch(L,part,enter,leave){if(!('IntersectionObserver' in window)){L.forEach(enter);return}var io,see=function(l){l.forEach(function(x){var r=x.intersectionRatio,e=x.target;if(!x.isIntersecting){if(e.seenNow&&!once){e.seenNow=0;leave(e)}}else if(!e.seenNow&&(r>=part||x.intersectionRect.height>innerHeight*.3)){e.seenNow=1;enter(e)}})},T=[0,part/2,part,.5,.8];try{io=new IntersectionObserver(see,{root:document,threshold:T})}catch(e){io=new IntersectionObserver(see,{threshold:T})}L.forEach(function(e){io.observe(e)})}
  // Начинаем, когда страница и шрифты готовы: иначе первый экран отыграет раньше, чем его увидят.
  var go,ready=new Promise(function(r){go=r});if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){requestAnimationFrame(function(){requestAnimationFrame(go)})});setTimeout(go,1200);
  if(still)all('.e[data-seen]').forEach(function(e){e.classList.add('on')});else ready.then(function(){watch(all('.e[data-seen]'),.12,function(e){e.classList.add('on')},function(e){e.classList.remove('on');all('.i',e).forEach(function(i){i.style.animation='none';i.offsetWidth;i.style.animation=''})})});
  // Если настоящий текст длиннее, растёт его карточка и сдвигается то, что под ней. Соседняя колонка стоит на месте.
  function grow(){document.querySelectorAll('.s').forEach(function(s){
    var E=[].slice.call(s.querySelectorAll('.e'));s.style.height='';E.forEach(function(e){e.style.translate='';e.style.height=''});
    var W=s.offsetWidth,H=s.offsetHeight,add=0;
    E=E.filter(function(e){return e.offsetParent}).map(function(e){var q={e:e,x:e.offsetLeft,w:e.offsetWidth,a:e.offsetTop,h:e.offsetHeight,t:e.classList.contains('t-text'),down:0,more:0,s:0,d:0};
      if(q.t){var i=[].filter.call(e.children,function(n){return n.offsetHeight})[0],p=parseFloat(getComputedStyle(e).minHeight)||0;if(i&&p){var l=parseFloat(getComputedStyle(i).lineHeight)||20;q.h=p;if(i.offsetHeight-p>l*0.5)q.d=i.offsetHeight-p}}
      q.box=e.classList.contains('t-box')||e.classList.contains('t-image');return q});
    E.filter(function(q){return q.d}).sort(function(a,b){return a.a+a.h-b.a-b.h}).forEach(function(q){
      var d=q.d-q.s,b=q.a+q.h;if(d<=1){q.h=q.h+q.d;return}
      function holds(o){return o!==q&&o.box&&o.a<=q.a+1&&o.a+o.h>=b-1&&o.x<=q.x+1&&o.x+o.w>=q.x+q.w-1}
      var back=E.filter(holds),card=back.filter(function(o){return o.w<W*0.7}).sort(function(m,n){return m.w*m.h-n.w*n.h})[0];
      var row=card?E.filter(function(o){return o.box&&Math.abs(o.a-card.a)<3&&Math.abs(o.h-card.h)<3&&o.w<W*0.7}):[],R=row.concat([q]);
      function col(o){return R.some(function(r){return o.x<r.x+r.w-1&&r.x<o.x+o.w-1})}
      var rest=E.filter(function(o){return o!==q&&back.indexOf(o)<0&&row.indexOf(o)<0}),line=Infinity;
      rest.map(function(o){return o.a}).filter(function(y){return y>=b-2}).sort(function(m,n){return m-n}).some(function(y){if(rest.concat(row).some(function(o){return o.a<y-1&&o.a+o.h>y+1}))return false;var near=rest.filter(function(o){return !col(o)});if(near.some(function(m){var z=m.a+m.h;return z<=y+1&&z>y-34&&m.a>=q.a-m.h-4&&near.some(function(n){return n.a>=y-1&&n.a<z+34&&n.x<m.x+m.w-1&&m.x<n.x+n.w-1})}))return false;line=y;return true});
      var mine=b,other=0;rest.concat(row).forEach(function(o){if(o.a>=line-1)return;var z=o.a+o.h;if(row.indexOf(o)>=0||col(o)&&o.a>=q.a-1)mine=Math.max(mine,z);else other=Math.max(other,z)});
      var all=mine>=other-1?d:Math.max(0,mine+d-other);
      row.forEach(function(r){E.forEach(function(o){if(o!==q&&o.t&&o.a>=r.a-1&&o.a+o.h<=r.a+r.h+1&&o.x>=r.x-1&&o.x+o.w<=r.x+r.w+1&&o.a<b-2)o.s=Math.max(o.s,d)})});
      rest.forEach(function(o){if(o.a>=line-1){o.a+=all;o.down+=all}else if(o.a>=b-2&&col(o)){o.a+=d;o.down+=d}});
      back.concat(row.filter(function(o){return back.indexOf(o)<0})).forEach(function(o){var g=row.indexOf(o)>=0||o===card?d:o.a+o.h>=Math.min(line,H)-1||o.w>=W*0.7?all:d;o.h+=g;o.more+=g});
      q.h+=d;add+=all});
    E.forEach(function(o){if(o.down)o.e.style.translate='0 '+o.down+'px';if(o.more)o.e.style.height=o.h+'px'});if(add)s.style.height=H+add+'px'})}
  // Вопросы и ответы: ответ раскрывается, всё ниже плавно сдвигается.
  all('.fd').forEach(function(f){var k=f.closest('.e').dataset.fold,T=all('[data-fold="'+k+'"]'),h=f.closest('.i');h.setAttribute('role','button');h.tabIndex=0;h.setAttribute('aria-expanded','false');
    function flip(){var o=!f.classList.contains('open');root.classList.add('sld');f.style.transition='none';f.classList.toggle('open',o);f.offsetHeight;grow();f.classList.toggle('open',!o);f.offsetHeight;f.style.transition='';f.classList.toggle('open',o);h.setAttribute('aria-expanded',o);T.forEach(function(e){e.classList.toggle('up',o)});clearTimeout(flip.t);flip.t=setTimeout(function(){root.classList.remove('sld')},500)}
    T.forEach(function(e){e.addEventListener('click',function(x){if(x.target.closest('.fd'))return;x.preventDefault();flip()})});h.addEventListener('keydown',function(x){if(x.key==='Enter'||x.key===' '){x.preventDefault();flip()}})});
  // Сменяющиеся слова: печатаются по буквам или меняются целиком.
  if(!still&&!calm)all('[data-words]').forEach(function(e){var o=JSON.parse(e.dataset.words),n,w=o.w,box,i=0;var t=document.createTreeWalker(e,4);while(n=t.nextNode())if(n.data.indexOf(w[0])>=0&&n.parentNode.closest('.i').offsetWidth)break;if(!n)return;n=n.splitText(n.data.indexOf(w[0]));n.splitText(w[0].length);box=document.createElement('span');n.parentNode.replaceChild(box,n);box.appendChild(n);
    if(o.k==='type'){box.className='cur';var c=w[0].length,back=w.length>1,dir=-1;if(!back){c=0;dir=1}(function step(){var s=w[i];box.textContent=s.slice(0,c)||'\u200b';if(dir>0&&c>=s.length){if(!back&&once)return;dir=-1;return setTimeout(step,o.hold||1500)}if(dir<0&&c<=0){dir=1;i=(i+1)%w.length;return setTimeout(step,300)}c+=dir;setTimeout(step,dir<0?o.ms*.6:o.ms)})()}
    else{box.style.cssText='display:inline-block;transition:opacity .3s,transform .3s';setInterval(function(){box.style.opacity=0;box.style.transform='translateY(-.4em)';setTimeout(function(){i=(i+1)%w.length;box.textContent=w[i];box.style.transition='none';box.style.transform='translateY(.4em)';box.offsetWidth;box.style.transition='opacity .3s,transform .3s';box.style.opacity=1;box.style.transform='none'},300)},Math.max(1200,o.ms))}});
  // Движение вслед за прокруткой: вид элемента зависит от того, где он сейчас на экране.
  (function(){if(still||calm)return;var L=all('[data-scrub]').map(function(e){return{e:e,p:JSON.parse(e.dataset.scrub)}}),q=0;if(!L.length)return;function top(e){var y=0;for(;e;e=e.offsetParent)y+=e.offsetTop;return y}
    function draw(){q=0;L.forEach(function(o){var k=(scrollY-o.y)/innerHeight,p=o.p,i=1;while(i<p.length-1&&p[i][0]<k)i++;var a=p[i-1],b=p[i],t=Math.max(0,Math.min(1,(k-a[0])/(b[0]-a[0]||1))),v=a.map(function(x,j){return x+(b[j]-x)*t});[].forEach.call(o.e.children,function(s){s=s.style;s.translate='calc('+v[1]+'*var(--u)) calc('+v[2]+'*var(--u))';s.rotate=v[3]+'deg';s.scale=v[4];if(!o.e.hasAttribute('data-seen'))s.opacity=v[5]})})}
    function size(){L.forEach(function(o){o.y=top(o.e)});draw()}size();addEventListener('resize',size);addEventListener('load',size);addEventListener('scroll',function(){if(!q)q=requestAnimationFrame(draw)},{passive:true})})();
  // Наведение на карточку меняет все её части сразу.
  all('[data-h]').forEach(function(e){function t(o){all('[data-h="'+e.dataset.h+'"]').forEach(function(q){q.classList.toggle('hov',o)})}e.addEventListener('mouseenter',function(){t(true)});e.addEventListener('mouseleave',function(){t(false)})});
  // Карусели: место карточек не меняется, меняется их содержимое. Работает и там, где на экране видна одна карточка.
  var CAR={};
  function car(k){if(CAR[k])return CAR[k];var one=document.querySelector('[data-slider="'+k+'"]');
    if(one){var pics=all('img.sl',one),n=pics.length+1,at=0;return CAR[k]={n:n,go:function(d){at=(at+d+n)%n;pics.forEach(function(p,i){p.classList.toggle('on',i===at-1)})}}}
    var L=all('[data-car="'+k+'"]'),m={},n=0,at=0;L.forEach(function(e){var i=+e.dataset.i,p=e.dataset.p;n=Math.max(n,i+1);m[p]=m[p]||[];(m[p][i]=m[p][i]||[]).push(e)});
    function read(e){var i=[].filter.call(e.children,function(c){return c.classList.contains('i')})[0];return i?{h:i.innerHTML,l:i.getAttribute('href')}:null}
    var P=Object.keys(m).map(function(p){var c=[];for(var i=0;i<n;i++)c.push(m[p][i]?read(m[p][i][0]):null);return{els:m[p],c:c}}).filter(function(q){return q.c.every(Boolean)});
    return CAR[k]={n:P.length?n:0,go:function(d){if(!P.length)return;at=(at+d%n+n)%n;L.forEach(function(e){e.classList.add('sw')});setTimeout(function(){P.forEach(function(q){q.els.forEach(function(list,i){(list||[]).forEach(function(e){var c=q.c[(i+at)%n];[].forEach.call(e.children,function(x){if(!x.classList.contains('i'))return;x.innerHTML=c.h;if(c.l!=null&&x.tagName==='A')x.setAttribute('href',c.l)})})})});L.forEach(function(e){e.classList.remove('sw')});grow()},calm?0:220)}}}
  function press(e,f,name){e.setAttribute('role','button');e.tabIndex=0;if(name)e.setAttribute('aria-label',name);e.addEventListener('click',function(x){x.preventDefault();var b=e.getBoundingClientRect();f(x.clientX&&x.clientX<b.left+b.width/2?-1:1)});e.addEventListener('keydown',function(x){if(e.dataset.ctl==='pair'&&(x.key==='ArrowLeft'||x.key==='ArrowRight')){f(x.key==='ArrowLeft'?-1:1);return}if(x.key==='Enter'||x.key===' '){x.preventDefault();f()}})}
  var run={};
  all('[data-ctl]').forEach(function(e){var c=e.dataset.ctl,k=e.dataset.to;if(c==='pause'){if(!(k in run))run[k]=true;press(e,function(){run[k]=!run[k]},'Пауза')}else if(c==='pair'){press(e,function(d){run[k]=false;car(k).go(d||1)},'Листать')}else press(e,function(){run[k]=false;car(k).go(c==='next'?1:-1)},c==='next'?'Вперёд':'Назад')});
  all('[data-slider]').forEach(function(e){if(all('img.sl',e).length&&!(e.dataset.slider in run))run[e.dataset.slider]=true});
  if(!still&&!calm)Object.keys(run).forEach(function(k){setInterval(function(){if(run[k]&&!document.hidden)car(k).go(1)},5000)});
  // Вкладки: выбранная получает вид активной, карточки под ней листаются.
  var TAB={};all('[data-tab]').forEach(function(e){(TAB[e.dataset.tab]=TAB[e.dataset.tab]||[]).push(e)});
  Object.keys(TAB).forEach(function(k){var L=TAB[k],F=['color','backgroundColor','borderColor','textDecorationLine','boxShadow'],cur=+(L[0].dataset.on||0);function look(e){var c=getComputedStyle(e.firstElementChild),o={};F.forEach(function(f){o[f]=c[f]});return o}
    L.forEach(function(e){press(e,function(){var i=+e.dataset.i;if(i===cur)return;L.forEach(function(q){if(+q.dataset.i!==i)return;var a=L.filter(function(z){return +z.dataset.i===cur&&z.dataset.p===q.dataset.p})[0];if(!a)return;var x=look(a),y=look(q);F.forEach(function(f){q.firstElementChild.style[f]=x[f];a.firstElementChild.style[f]=y[f]})});if(e.dataset.to)car(e.dataset.to).go(i-cur);cur=i})})});
  // Цифры набегают, когда до них долистали.
  function count(e){var i=[].filter.call(e.children,function(n){return n.classList.contains('i')&&n.offsetWidth})[0]||e.firstElementChild,t=i.textContent,m=/^(\D*)(\d[\d,. ]*)(.*)$/.exec(t);if(!m||/:/.test(t)||/^0\d$/.test(t.trim())||still||calm)return;var raw=m[2].replace(/[ ,.]+$/,''),tail=m[2].slice(raw.length)+m[3],end=+raw.replace(/[^\d]/g,''),b=performance.now(),d=1400,run=e.run=(e.run||0)+1;if(!end)return;e.stop=function(){e.run++;i.textContent=t;e.stop=0};(function step(){if(e.run!==run)return;var k=Math.min(1,(performance.now()-b)/d),v=String(Math.round(end*(1-Math.pow(1-k,3))));if(k<1){i.textContent=m[1]+(/[, .]/.test(raw)?v.replace(/\B(?=(\d{3})+$)/g,(/[, .]/.exec(raw)||[','])[0]):v)+tail;setTimeout(step,30)}else{i.textContent=t;e.stop=0}})()}
  ready.then(function(){watch(all('[data-count]'),.5,count,function(e){if(e.stop)e.stop()})});
  // Шапка сайта меняет вид после прокрутки.
  function top(){document.documentElement.classList.toggle('scr',scrollY>40)}if(document.querySelector('[data-scr]')){top();addEventListener('scroll',top,{passive:true})}
  grow();addEventListener('load',grow);addEventListener('resize',grow);if(document.fonts)document.fonts.ready.then(grow);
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
    let css = `#b-${s.id}{height:${U(l.h)};background:${color(q.bg)}${q.sticky ? ';position:sticky;top:0;z-index:50' : ''}}\n`;
    css += menuCss(s, v, maps); const up = lifted(s, v, l);
    if (s === P.sections.filter(n => !over(n, v).hide).at(-1) && P.sections.length > 1) css += `#b-${s.id}{overflow:clip}\n`;
    for (const b of s.els) {
      const on = seenOn(s, b, maps), g = l.map[b.id], id = '#' + b.id, e = eff(b, v);
      if (!on.length) continue;
      if (!on.includes(v)) { css += `${id}{display:none}\n`; continue; }
      const at = e.an && e.an !== 'count' && whenOf(e), z = e.type === 'image' && /scale/.test(e.hv?.tf || '') ? '>img' : '';
      css += `${id}{${outerCss(e, g, U, v, true)}${up.has(b.id) ? 'z-index:1' : ''}}\n${id}>.i{${innerCss(e, g, U)}${at && at !== 'hover' ? `animation:${animValue({ ...e, at })};` : ''}${e.hv && !z ? `transition:all ${num(e.hd, .25)}s ${cv(e.he || 'ease')};` : ''}}\n`;
      if (e.hv) { css += z ? `${id}>.i>img{transition:transform ${num(e.hd, .4)}s ease}\n@media(hover:hover){${id}:hover>.i>img,${id}.hov>.i>img{transform:${cv(e.hv.tf)}}}\n` : `@media(hover:hover){${id}:hover>.i,${id}.hov>.i{${hoverCss(e.hv, U)}}}\n`; }
      if (e.sc) css += `${id}>.i{transition:all .3s}\n.scr ${id}>.i{${hoverCss(e.sc, U)}}\n`;
      if (e.lp?.an) css += `${id}{animation:${animValue({ ...e.lp, at: 'loop' })}${e.lp.ao ? `;transform-origin:${cv(e.lp.ao)}` : ''}}\n`;
      if (e.fix) css += `html:not([data-still]) ${id}{position:fixed;z-index:60;left:calc(50vw + ${U(g.x - PAGE[v] / 2)});top:${U(g.y)}}\n`;
      if (at === 'hover') css += `${id}:hover>.i{animation:${animValue(e)}}\n`;
      if (at === 'scroll' || at === 'load') css += `.js ${id}:not(.on)>.i{animation-play-state:paused}\n`;
    }
    return media(v, css);
  }).join('');
}
// Ответ под вопросом: свёрнут, раскрывается нажатием.
const foldHtml = e => e.fold?.t ? `<span class="fd" style="width:${U(num(e.fold.w, e.w))};font-size:${U(num(e.fold.size, 16))};color:${color(e.fold.color || '@ink')};font-weight:${num(e.fold.weight, 400)};line-height:${num(e.fold.lh, 1.5)}"><span>${esc(e.fold.t)}</span></span>` : '';
function secHtml(s, i, src, live) {
  const maps = mapsOf(s), SL = slots(), DD = dropFor(s, maps);
  return `<section class="s" id="b-${s.id}"><span id="${esc(secAnchor(s, i))}"></span><div class="c">\n` + s.els.map(e => {
    const on = seenOn(s, e, maps); if (!on.length) return '';
    const tag = e.type === 'text' ? autoTag(e) : 'div', l = !['form', 'html'].includes(e.type) && href(e.link);
    const name = l ? 'a' : e.type === 'text' ? 'span' : 'div', attrs = l ? `${e.type === 'box' || e.type === 'image' && e.cd ? ' tabindex="-1" aria-hidden="true"' : ''} href="${esc(l)}"${/^https?:/i.test(l) ? ' target="_blank" rel="noopener"' : ''}` : '';
    // Если текст или картинка на устройствах разные, в разметке лежат все варианты, CSS показывает нужный.
    const kinds = new Map(); for (const v of on) { const c = content(eff(e, v), src, live); kinds.set(c, [...(kinds.get(c) || []), KEY[v]]); }
    const seen = on.some(v => { const q = eff(e, v); return q.an && q.an !== 'count' && ['scroll', 'load'].includes(whenOf(q)); }), key = k => `${s.id}-${k}`, act = (e.ctl?.[1] ? ` data-ctl="${esc(e.ctl[0])}" data-to="${esc(key(e.ctl[1]))}"` : '') + (e.cd ? /^tabs?$/.test(e.cd[0]) ? ` data-tab="${esc(key(e.cd[0]))}" data-i="${num(e.cd[1])}" data-p="${esc(e.cd[2])}"${e.tabTo ? ` data-to="${esc(key(e.tabTo))}"` : ''}${e.tabOn != null ? ` data-on="${num(e.tabOn)}"` : ''}` : ` data-car="${esc(key(e.cd[0]))}" data-i="${num(e.cd[1])}" data-p="${esc(e.cd[2])}"` : '') + (e.slider ? ` data-slider="${esc(key('hero'))}"` : '') + (e.hg ? ` data-h="${esc(key(e.hg))}"` : '') + (on.some(v => eff(e, v).an === 'count') ? ' data-count' : '') + (e.sc ? ' data-scr' : '') + (e.fix ? ' data-fix' : '') + (e.scrub ? ` data-scrub="${esc(JSON.stringify(e.scrub.map(q => q.map(n => num(n)))))}"` : '') + (e.tw?.w?.length ? ` data-words="${esc(JSON.stringify({ w: e.tw.w, k: e.tw.k, ms: num(e.tw.ms, 90), hold: num(e.tw.hold, 1500) }))}"` : '') + (e.fk ? ` data-fold="${esc(key(e.fk))}"` : '') + (DD[e.id] ? ` data-dd="${DD[e.id]}" aria-haspopup="true" aria-expanded="false"` : '');
    return `<${tag} class="e t-${e.type}" id="${e.id}"${SL[e.id] ? ` data-slot="${SL[e.id]}"` : ''}${seen ? ' data-seen' : ''}${act}>${[...kinds].map(([c, k]) => `<${name} class="i"${kinds.size > 1 ? ` data-on="${k.join(' ')}"` : ''}${attrs}>${c}${foldHtml(e)}</${name}>`).join('')}</${tag}>`;
  }).filter(Boolean).join('\n') + menuHtml(s, maps) + '\n</div></section>';
}
// Элементы вместе с тем, как они выглядят на каждом устройстве, где видны.
const looks = secs => secs.flatMap(s => { const maps = mapsOf(s); return s.els.flatMap(e => seenOn(s, e, maps).map(v => eff(e, v))); });
const usedAnims = secs => new Set(looks(secs).flatMap(e => [e.an !== 'count' && e.an, e.lp?.an]).filter(Boolean));
const usedFonts = () => { const f = new Set([P.font, ...looks(P.sections).flatMap(e => [e.font, ...(Array.isArray(e.rt) ? e.rt.map(q => q.font) : [])])]); return Object.keys(P.assets).filter(k => P.assets[k].kind === 'font' && (f.has(P.assets[k].family) || f.has(P.assets[k].of))); };
const fontFaces = src => usedFonts().map(id => faceCss(P.assets[id], src(id))).join('\n');
// Подключённые наборы шрифтов: Adobe Fonts или Google. Сами файлы в архив не попадают, стоит ссылка, как на обычном сайте.
const okLink = u => /^https:\/\/[\w.-]+\/[^\s"'<>]*$/.test(u || '');
const fontLinks = () => { const f = new Set([P.font, ...looks(P.sections).map(e => e.font)].map(fontKey)), L = FontBook.kits.filter(k => Object.entries(k.names || {}).some(([a]) => f.has(a))).map(k => k.url); return [...new Set([...(P.links || []), ...L])].filter(okLink).map(u => `<link rel="stylesheet" href="${esc(u)}">\n`).join(''); };
// Язык страницы: каких букв в текстах больше.
const lang = () => { const t = all().map(e => e.text || '').join(''), n = re => (t.match(re) || []).length; return n(/[a-z]/gi) > n(/[а-яё]/gi) ? 'en' : 'ru'; };
const shell = (head, body) => `<!DOCTYPE html>\n<html${P.once ? ' data-once' : ''} lang="${lang()}">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${esc(P.name)}</title>\n${head}\n</head>\n<body>\n${body}\n</body>\n</html>\n`;
const dataSrc = id => { const a = P.assets[id]; return a ? `data:${a.mime};base64,${a.data}` : ''; };
function buildSingle() {
  const css = [fontFaces(dataSrc), SITE_CSS(), keyframes(usedAnims(P.sections)), ...P.sections.map(secCss)].join('\n');
  return shell(`${fontLinks()}<style>${css}</style><script>${SITE_JS()}<\/script>`, P.sections.map((s, i) => secHtml(s, i, dataSrc, 'preview')).join('\n'));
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
// Места для данных из админки: у каждого текста, фото, видео и ссылки свой понятный код.
function slots() {
  const out = {}; if (!P.admin.fill) return out; const count = {}, flat = t => (t || '').replace(/\s+/g, ' ').trim().toLowerCase();
  // Название школы стоит в шапке, на первом экране и в подвале: это одно место.
  const ends = [P.sections.slice(0, 2), P.sections.slice(-1)].map(l => new Set(l.flatMap(s => s.els).filter(e => e.type === 'text' && !e.link && e.size > 17).map(e => flat(e.text)))), school = P.sections.length > 2 ? [...ends[0]].filter(t => ends[1].has(t)) : [];
  P.sections.forEach((s, i) => { const role = s.roles?.find(r => !['header', 'footer'].includes(r)) || s.roles?.[0] || slug(s.anchor || '') || 'block-' + (i + 1), known = []; for (const e of s.els) {
    const a = P.assets[e.asset], kind = e.type === 'text' ? /^[\d$%.,:\s]+$/.test(e.text || '') ? 'number' : /^h[1-6]$/.test(e.tag || '') ? 'title' : e.link ? 'link' : 'text' : e.type === 'button' ? 'button' : e.type === 'video' ? 'video' : e.type === 'image' && a?.mime !== 'image/svg+xml' ? 'photo' : '';
    if (!kind) continue; if (e.type === 'text' && school.includes(flat(e.text))) { out[e.id] = 'school-name'; continue; } const on = DEV.filter(v => shown(e, v) && !over(s, v).hide), key = e.text ? e.text.replace(/\s+/g, ' ').trim().toLowerCase() : e.asset;
    // Тот же текст или фото, нарисованные отдельно для другого устройства, это одно место.
    const twin = known.find(q => q.key === key && !q.on.some(v => on.includes(v))); if (twin) { out[e.id] = twin.slot; twin.on.push(...on); continue; }
    const k = `${e.part || role}-${kind}`; count[k] = (count[k] || 0) + 1; out[e.id] = `${k}-${count[k]}`; known.push({ key, on, slot: out[e.id] });
  }
    // Фото быстрой ссылки получает номер той ссылки, у которой стоит.
    const mid = e => [e.x + e.w / 2, e.y + e.h / 2], links = s.els.filter(e => /^links-link-/.test(out[e.id]) && shown(e, 'd')), pics = s.els.filter(e => /^links-photo-/.test(out[e.id]) && shown(e, 'd'));
    if (links.length > 1 && pics.length === links.length) { const near = pics.map(p => { const [x, y] = mid(p); return links.map(l => [Math.hypot(mid(l)[0] - x, mid(l)[1] - y), l]).sort((a, b) => a[0] - b[0])[0][1]; }); if (new Set(near).size === links.length) { const to = Object.fromEntries(pics.map((p, j) => [out[p.id], out[near[j].id].replace('link-', 'photo-')])); for (const e of s.els) if (to[out[e.id]]) out[e.id] = to[out[e.id]]; } }
  });
  return out;
}
const DIRS = { font: 'fonts', video: 'video', lottie: 'lottie' };
const styleOf = e => {
  const t = ['text', 'button', 'form'].includes(e.type), a = e.an && { name: e.an, when: whenOf(e), seconds: num(e.ad, .8), delay: num(e.adl), easing: e.ae || Object.keys(EASES)[0] };
  return {
    text: e.text, color: t ? color(e.color || '@ink') : undefined, fontFamily: t ? fontCss(e.font) : undefined, fontWeight: t ? num(e.weight, 400) : undefined, lineHeight: t ? num(e.lh, 1.4) : undefined, letterSpacing: t && e.ls ? num(e.ls) + 'em' : undefined, textAlign: t ? e.align || 'left' : undefined, underline: t && e.ul ? 'да' : undefined, italic: t && e.it ? 'да' : undefined, uppercase: t && e.up ? 'да' : undefined,
    background: e.bg ? color(e.bg) : undefined, mirror: e.mx || e.my ? [e.mx && 'horizontal', e.my && 'vertical'].filter(Boolean).join(' ') : undefined, radius: num(e.radius) || undefined, border: e.bw ? `${num(e.bw)}px solid ${color(e.bc || '@ink')}` : undefined, shadow: e.shadow || undefined, opacity: num(e.op, 100) !== 100 ? num(e.op, 100) / 100 : undefined, rotate: num(e.rot) || undefined, objectFit: ['image', 'video'].includes(e.type) ? e.fit || 'cover' : undefined, objectPosition: e.fx != null || e.fy != null ? `${num(e.fx, 50)}% ${num(e.fy, 50)}%` : undefined, animation: a || undefined,
    borderStyle: e.bw && e.bs || undefined, textShadow: e.ts || undefined, fontAxes: axes(e, e.weight).replace(/^[^:]*:|;$/g, '') || undefined, textGradient: e.gt || undefined, filter: e.flt || undefined, backdrop: e.bd || undefined, blend: e.mix || undefined, clip: e.clip || undefined, singleLine: e.nw ? 'да' : undefined, hover: e.hv ? hoverCss(e.hv, n => n + 'px').replace(/;+$/, '') : undefined, afterScroll: e.sc ? hoverCss(e.sc, n => n + 'px').replace(/;+$/, '') : undefined, fixedOnScreen: e.fix ? 'да' : undefined,
    ranges: richOk(e) ? e.rt.filter(q => Object.keys(q).length > 1).map(q => ({ ...q, ...(q.color ? { color: color(q.color) } : {}) })) : undefined
  };
};
function buildPackage() {
  const SL = slots();
  const files = [], path = {};
  let n = 0;
  for (const id of new Set([...looks(P.sections).flatMap(e => [e.asset, ...(e.slides || [])]), ...usedFonts()])) {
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
    { path: 'index.html', text: shell(fontLinks() + '<link rel="stylesheet" href="style.css">\n<script src="script.js"></script>', P.sections.map((s, i) => secHtml(s, i, src(''), true)).join('\n')) },
    { path: 'style.css', text: [fontFaces(src('')), SITE_CSS(), keyframes(usedAnims(P.sections)), ...P.sections.map(s => `/* ${s.name.replace(/\*\//g, '')} */\n` + secCss(s))].join('\n') },
    { path: 'script.js', text: SITE_JS() });
  const plan = P.sections.map((s, i) => {
    const maps = mapsOf(s), base = `${nn(i + 1)}-${slug(s.name) || 'block'}`, file = `sections/${base}.html`;
    files.push({ path: file, text: `<!-- ${s.name.replace(/--/g, '-')}. Общие стили и скрипт: style.css и script.js -->\n<style>\n${keyframes(usedAnims([s]))}\n${secCss(s)}</style>\n${secHtml(s, i, src('../'), true)}\n` });
    return {
      id: s.id, name: s.name, file, shot: base + '.png', anchor: secAnchor(s, i), note: s.note?.trim() || undefined,
      ...Object.fromEntries(DEV.map(v => [KEY[v], over(s, v).hide ? 'hidden' : { height: maps[v].h, background: color(eff(s, v).bg), sticky: !!eff(s, v).sticky, menu: maps[v].menu ? { ...maps[v].menu, links: (maps[v].menu.items?.length ? maps[v].menu.items.map(q => ({ text: q.t, link: href(q.l) || '#', sub: q.sub?.map(u => u.t) })) : maps[v].menu.ids.map(id => { const e = s.els.find(q => q.id === id), u = subOf(e, s); return { text: e.text, link: href(e.link), sub: u.length ? u.map(q => q.t) : undefined }; })), panel: panelOf(s, v, maps[v]) } : undefined }])),
      elements: s.els.map(e => {
        const on = seenOn(s, e, maps); if (!on.length) return null;
        const main = styleOf(eff(e, on[0])), out = { id: e.id, type: e.type, name: e.name, tag: e.type === 'text' ? autoTag(e) : undefined, slot: SL[e.id], fields: e.fields, alt: e.alt, link: href(e.link) || undefined, note: e.note?.trim() || undefined, card: e.cd ? { set: e.cd[0], index: e.cd[1] + 1, part: e.cd[2] } : undefined, control: e.ctl ? { action: e.ctl[0], set: e.ctl[1] } : undefined, slides: e.slides?.map(k => path[k]).filter(Boolean), hoverGroup: e.hg, submenu: isNav(e) && subOf(e, s).length ? subOf(e, s).map(q => ({ text: q.t, link: href(q.l) || '#' })) : undefined, words: e.tw, answer: e.fold?.t, onScroll: e.scrub, loop: e.lp ? { name: e.lp.an, seconds: num(e.lp.ad, 1), easing: e.lp.ae } : undefined, style: main };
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
    // Файлы уже лежат в assets/, второй раз внутрь проекта их не кладём: архив легче на треть.
    { path: 'project.sitebuilder', text: JSON.stringify({ ...P, assets: Object.fromEntries(Object.entries(P.assets).map(([k, a]) => [k, path[k] ? { ...a, data: undefined, file: path[k] } : a])) }) });
  return files;
}
const bullets = a => a.map(x => '- ' + x).join('\n');
const counted = a => [...new Set(a)].map(x => { const n = a.filter(y => y === x).length; return n > 1 ? `${x}, мест: ${n}` : x; });
const GOAL = {
  repeat: () => `Повтори этот сайт один в один${P.admin.system?.trim() ? `. Где: ${P.admin.system.trim()}` : ''}.`,
  admin: () => `Собери этот сайт один в один в админке: ${P.admin.system?.trim() || 'какой именно, спроси у пользователя'}.`,
  into: () => `Встрой этот сайт один в один в готовый проект: ${P.admin.system?.trim() || 'какой именно, спроси у пользователя'}. Сначала изучи, как проект устроен, и следуй его правилам.`
};
// Платные шрифты макета в архив не кладём, но называем: в админке они могут быть подключены.
function fontNote() {
  const used = usedFonts().map(k => P.assets[k]).filter(a => a.of), m = new Map(used.map(a => [a.of, a.sub || a.family])), on = new Set(FontBook.kits.flatMap(k => Object.keys(k.names || {}))), L = [...m].filter(([f]) => !on.has(fontKey(f)));
  return L.length ? `- Платные шрифты макета в архив не положены: ${L.map(([a, b]) => `${a} (пока показывается ${b})`).join(', ')}. В CSS настоящий шрифт стоит первым, а похожий подогнан к нему по ширине. Подключи настоящий в админке, и он встанет сам, переносы строк не изменятся. Подогнанный файл не убирай.\n` : '';
}
// Что на сайте двигается и нажимается: второму Claude видно, что переносить и где это работает.
function behaviour() {
  const E = P.sections.flatMap(s => s.els.map(e => ({ s, e }))), names = f => [...new Set(E.filter(q => f(q.e)).map(q => q.s.name))].join(', '), L = [], add = (f, t) => { const n = names(f); if (n) L.push(`${t} Блоки: ${n}.`); };
  add(e => e.an && e.an !== 'count' && whenOf(e) !== 'loop' && whenOf(e) !== 'hover', `**Появление.** Элементы появляются, когда до них долистали. ${P.once ? 'Каждый играет один раз.' : 'Когда элемент целиком ушёл с экрана и показался снова, появление играет заново. Так и задумано: не отключай наблюдение после первого показа.'} Ключевые кадры лежат в \`style.css\`, место помечено \`data-seen\`, класс \`on\` ставит и снимает \`script.js\`. Старт первого экрана ждёт загрузки шрифтов.`);
  add(e => e.an && whenOf(e) === 'loop' || e.lp, '**Постоянное движение.** Анимация идёт по кругу, в том числе бегущая строка. Если у элемента есть и появление, и постоянное движение, второе стоит на внешней обёртке `.e`, а первое на вложенной `.i`.');
  add(e => e.scrub, '**Движение вслед за прокруткой** (параллакс и похожее). В `data-scrub` лежит список точек: положение элемента на экране в долях высоты окна, сдвиг x и y, поворот, масштаб, прозрачность. Между точками вид меняется плавно.');
  add(e => e.tw, '**Сменяющиеся слова.** В `data-words` список слов `w`, способ `k` (`type` печатает по буквам, `swap` меняет целиком), скорость `ms` и пауза `hold` в миллисекундах.');
  add(e => e.fold, '**Вопросы и ответы.** Строка с `data-fold` раскрывает вложенный ответ `.fd`, всё ниже плавно сдвигается, стрелка поворачивается.');
  add(e => e.an === 'count', '**Счётчики.** Число набегает от нуля, атрибут `data-count`. Конечный текст в разметке уже верный.');
  add(e => e.hv || e.an && whenOf(e) === 'hover', '**Наведение.** Правила `:hover` и `.hov` в `style.css`. Части одной карточки с общим `data-h` меняются вместе.');
  add(e => e.ctl && e.ctl[1], '**Листание.** Стрелки и пауза отмечены `data-ctl`, карточки `data-car`, картинки первого экрана `data-slider`. Новую карточку добавляй в тот же набор со следующим `data-i`.');
  add(e => e.cd && /^tabs?$/.test(e.cd[0]), '**Вкладки.** Отмечены `data-tab`, выбранная получает вид активной.');
  add(e => e.sc, '**Шапка после прокрутки** меняет вид: класс `scr` на `<html>`.'); add(e => e.fix, '**Закреплено на экране** при прокрутке, атрибут `data-fix`.');
  const M = P.sections.filter(s => !over(s, 't').hide && layout(s, 't').menu || !over(s, 'm').hide && layout(s, 'm').menu);
  if (M.length) L.unshift(`**Меню на планшете и телефоне.** Вместо строки ссылок стоит кнопка \`.mb\`. Нажатие открывает панель \`.mn\` поверх страницы: она выезжает, пункты появляются друг за другом, три полоски складываются в крестик, фон темнеет, страница под панелью не прокручивается. Закрывают крестик, нажатие на фон, клавиша Esc и переход по пункту. Подпункты раскрываются стрелкой \`.mt\`. Вид открытой панели: \`reference/tablet/menu-open.png\` и \`reference/phone/menu-open.png\`. Блоки: ${M.map(s => s.name).join(', ')}.`);
  const D = P.sections.filter(s => drops(s, mapsOf(s)).length); if (D.length) L.splice(M.length ? 1 : 0, 0, `**Выпадающие списки.** Ссылка с \`data-dd\` открывает список \`.dd\` при наведении, нажатии и с клавиатуры.${P.admin.fill ? ' Подпункты вида «Page 1» временные: настоящие приходят из админки, места отмечены `data-slot` вида `header-link-2-sub-1`. Если подпунктов нет, убери и список, и стрелочку у ссылки.' : ''} Блоки: ${D.map(s => s.name).join(', ')}.`);
  return L.length ? `## Как сайт себя ведёт\n\nВсё это уже работает в эталоне: открой \`index.html\` и попробуй. Перенеси вместе с \`script.js\`, не заменяй своими эффектами.\n\n${bullets(L)}\n- Если в системе включено «Уменьшить движение», анимации отключаются. На снимках в \`reference/\` движение остановлено нарочно.\n\n` : '';
}
function promptText(plan, refs) {
  const q = leftovers(), kind = GOAL[P.admin.kind] ? P.admin.kind : 'repeat', list = (t, a) => a.length ? `\n${t}\n\n${bullets(a)}\n` : '';
  const notes = [...plan.filter(s => s.note).map(s => `**${s.name}**: ${s.note.replace(/\n/g, ' ')}`), ...plan.flatMap(s => s.elements.filter(e => e.note).map(e => `**${s.name}**, \`#${e.id}\`${e.style.text ? ` («${e.style.text.split('\n')[0].slice(0, 50)}»)` : ''}: ${e.note.replace(/\n/g, ' ')}`))];
  const forms = plan.filter(s => s.elements.some(e => e.type === 'form')).map(s => s.name);
  return `# Задание: ${P.name}

${GOAL[kind]()}

Дизайн готов и утверждён. Ничего не улучшай, не переставляй и не переписывай: результат должен совпасть с эталоном на компьютере, планшете и телефоне.
${P.admin.fill ? `
## Что берётся из админки

Архив задаёт блоки: раскладку, размеры, отступы, формы, рамки, фоны и поведение на трёх устройствах. Это повтори точно.
Содержимое приходит из админки по ID: тексты, цвета, фото, видео, быстрые ссылки, новости и события. В архиве на их месте заглушки.

- Каждое такое место отмечено атрибутом \`data-slot\` в HTML, полем \`slot\` в \`layout.json\` и кодом в \`TZ.md\`, например \`news-photo-1\`. Подставь туда данные из админки по ID, которые дал пользователь.
- Если для места нет ID, оставь заглушку и перечисли такие места в конце. Сам данные не придумывай.
- Цвета сайта собраны в \`layout.json\`, поле \`theme\`. Цвета из админки ставь вместо них во всех местах, где они использованы, в том числе внутри SVG.
- Фото из админки вписывай в ту же рамку: размер, форму, скругление и способ заполнения не меняй.
- Если настоящий текст длиннее заглушки, блок растёт вниз, а шрифт и ширина остаются прежними. Это уже делает \`script.js\`: он сдвигает всё, что ниже, и растит подложку. Ничего переделывать не нужно.
- Место \`school-name\` встречается несколько раз: это название школы, подставь его везде.
${Object.values(slots()).some(v => /^links-photo-/.test(v)) ? '- У быстрых ссылок номера совпадают: \`links-photo-2\` относится к \`links-link-2\`.\n' : ''}- Карточка быстрой ссылки нажимается целиком: ссылка повторена на её подложке и картинке. Адрес из админки ставь на все части карточки.
- Заголовок страницы, язык и описания картинок тоже возьми из админки, если они там есть.
- Форму SVG не перерисовывай. Меняй в них только цвета темы${otherColors() ? '. Цвета вне темы перечислены в \`TZ.md\`, их оставь' : ''}.
- Стрелки, поиск, пауза, точки под слайдером, а иногда и кнопка меню нарисованы картинками. Листание, паузу и меню уже выполняет \`script.js\`. Поиск и видео подключи к админке и сохрани вид, а если их там нет, оставь картинку и перечисли такие места в конце.
- Если новости, события или ссылки приходят списком, бери за образец первую карточку и шаг между карточками. Если приходят по одной, заполняй места по номерам.
` : ''}${P.admin.notes?.trim() ? `\n## Пожелания пользователя\n\n${P.admin.notes.trim()}\n` : ''}${notes.length ? `\n## Задачи по конкретным местам\n\n${bullets(notes)}\n` : ''}
## Что в архиве

- \`index.html\`, \`style.css\`, \`script.js\`: готовый рабочий сайт. Это эталон.
- \`reference/desktop\`, \`reference/tablet\`, \`reference/phone\`: снимки эталона, каждый блок отдельно, телефон вдвое крупнее. Высокий блок разрезан сверху вниз: \`02-news.png\`, продолжение \`02-news-2.png\`, \`02-news-3.png\`. Если файла \`.png\` нет, рядом лежит такой же \`.jpg\`. \`page.png\` это уменьшенная страница целиком, по ней видно только порядок блоков.
- Числа бери из \`style.css\`, \`layout.json\` и \`TZ.md\`, а не на глаз со снимка. Снимки нужны для сверки.
- \`TZ.md\`: описание каждого блока с размерами на трёх устройствах.
- \`layout.json\`: те же данные для программы, со всеми стилями.
- \`sections/\`: код каждого блока отдельно. Пути к файлам начинаются с \`../assets/\`.
- \`assets/\`: SVG, картинки, видео и шрифты.
${refs.length ? '- `examples/`: чужие сайты, на которые ориентировался пользователь. Это не материалы для сайта.\n' : ''}- \`project.sitebuilder\`: исходник для программы «Сборщик сайтов». Читать его не нужно.

${behaviour()}## Порядок работы

1. Прочитай \`TZ.md\` и посмотри снимки в \`reference/\`.
2. ${kind === 'admin' ? 'Проверь, что умеет админка. Если есть редактируемые блоки, собери тексты и картинки в них. Если точного вида так не добиться, вставляй код из `sections/`.' : kind === 'into' ? 'Перенеси блоки на компоненты и стили проекта, сохранив вид. Если компонент проекта выглядит иначе, прав эталон.' : 'Бери за основу готовый код из архива. Если нужна другая технология, перенеси его, сохранив вид.'}
3. Подключи файлы из \`assets/\` как есть, SVG не перерисовывай.
4. Подключи \`style.css\` и \`script.js\` один раз на страницу. Все размеры зависят от переменной \`--u\`, без неё раскладка рассыплется.
5. Открой результат на ширине 1440, 834 и 390, сними каждый блок тем же размером и сравни со снимком из \`reference/\` по одному блоку за раз. Мелкие места увеличивай. Запиши отличия, исправь, сними снова и так до совпадения. В конце приложи свои снимки трёх устройств.
${kind === 'repeat' ? '' : '6. Работай в черновике. Перед публикацией и изменением существующих страниц спроси пользователя.\n'}
## Когда работа принята

- Порядок, размеры и места элементов совпадают с эталоном на всех трёх ширинах, расхождение не больше 2 px.${P.admin.fill ? ' Исключение: блок, который вырос под настоящий текст.' : ''}
- ${P.admin.fill ? 'Там, где данных из админки ещё нет, тексты совпадают с эталоном дословно. Цвета' : 'Тексты совпадают дословно, цвета'}, шрифты, скругления и тени те же.
- То, что скрыто или изменено только на одном устройстве, скрыто или изменено только там.
- Анимации, наведение, листание и вкладки работают так же и запускаются в тот же момент. Прокрути страницу вниз, вверх и снова вниз: ${P.once ? 'появление играет один раз' : 'появление должно сыграть каждый раз'}. Ссылки ведут туда же.
- Меню открывается и закрывается на планшете и телефоне, все пункты видны и читаются.
- Нет горизонтальной прокрутки.
- В конце перечисли, что совпало, а что не удалось повторить и почему.

## Важно

- Не придумывай отзывы, цифры, цены и контакты.
${forms.length ? `- Формы (${forms.join(', ')}) сейчас никуда не отправляются. Спроси, куда слать заявки.\n` : ''}${fontNote()}${list('Остались тексты-заготовки. Перенеси как есть и спроси, чем заменить:', counted(q.texts))}${list('Не хватает картинок, на их месте серый прямоугольник:', q.images)}${list('Программа заметила. Перенеси как в эталоне и спроси, что с этим делать:', counted(checks().filter(c => !['Текст из заготовки', 'Нет картинки', 'Куда слать заявки?'].includes(c.kind)).map(c => `${c.kind}. ${c.text}`)))}${list('Блоки разобраны с других сайтов. Спроси, чем заменить чужие тексты, фото и логотипы:', q.borrowed)}${list('Lottie-анимации, для них нужен плеер. Файл указан в атрибуте data-lottie:', q.lottie)}${refs.length ? `\n## Примеры\n\n${bullets(refs.map(r => `${r.name}${r.url ? ` (${r.url})` : ''}${r.file ? `, \`${r.file}\`` : ''}${r.note?.trim() ? ': ' + r.note.trim().replace(/\n/g, ' ') : ''}`))}\n` : ''}`;
}
// Цвета, которые записаны в макете напрямую и от темы не зависят.
function otherColors() {
  if (!P.admin.fill) return ''; const T = new Set(Object.values(P.theme).map(v => String(v).toLowerCase())), n = {}, put = c => { c = c.toLowerCase(); if (!T.has(c) && !['#ffffff', '#000000'].includes(c)) n[c] = (n[c] || 0) + 1; };
  for (const e of looks(P.sections)) { for (const k of ['color', 'bg', 'bc']) (String(e[k] || '').match(/#[0-9a-f]{6}/gi) || []).forEach(put); const a = P.assets[e.asset]; if (a?.mime === 'image/svg+xml' && a.data.length < 40000) [...new Set(atob(a.data).match(/#[0-9a-f]{6}/gi) || [])].forEach(put); }
  const L = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 14).map(q => `\`${q[0]}\``); return L.length ? ` Цвета вне темы, от админки не зависят: ${L.join(', ')}.` : '';
}
function specText(plan) {
  const cell = s => String(s).replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' / '), NAMES = Object.fromEntries(DEV.map(v => [KEY[v], VIEWS[v]]));
  const pos = g => g === 'hidden' ? 'скрыт' : `x ${g.x}, y ${g.y}, ${g.w}×${g.h}${g.fontSize ? `, шрифт ${g.fontSize}` : ''}`;
  const anim = a => a ? `${animLabel(a.name)}, ${TRIGGERS[a.when].toLowerCase()}, ${a.seconds} с${a.delay ? `, задержка ${a.delay} с` : ''}` : 'нет';
  const show = (k, v) => k === 'animation' ? anim(v) : k === 'ranges' ? (v || []).map(q => `«${cell(q.t ?? q.text ?? '')}» ${Object.entries(q).filter(([f]) => !['t', 'text'].includes(f)).map(([f, x]) => `${f}: ${x}`).join(', ')}`).join('; ') || 'нет' : v == null ? 'нет' : cell(v);
  const RU = { mirror: 'отражение', text: 'текст', color: 'цвет', fontFamily: 'шрифт', fontWeight: 'толщина', lineHeight: 'высота строки', letterSpacing: 'разрядка', textAlign: 'выравнивание', underline: 'подчёркивание', italic: 'курсив', uppercase: 'прописные', background: 'фон', radius: 'скругление', border: 'рамка', shadow: 'тень', opacity: 'прозрачность', rotate: 'поворот', objectFit: 'заполнение', objectPosition: 'кадр', animation: 'анимация', borderStyle: 'вид рамки', textShadow: 'тень текста', textGradient: 'градиент текста', filter: 'фильтр', backdrop: 'размытие под элементом', blend: 'наложение', clip: 'обрезка', singleLine: 'в одну строку', hover: 'при наведении', afterScroll: 'после прокрутки', fixedOnScreen: 'закреплён на экране', ranges: 'части текста' };
  return `# ТЗ: ${P.name}

Размеры в пикселях макета: компьютер ${PAGE.d}, планшет ${PAGE.t}, телефон ${PAGE.m}. x и y отсчитываются от левого верхнего угла блока, центр страницы: ${PAGE.d / 2}, ${PAGE.t / 2} и ${PAGE.m / 2}.

| Устройство | Когда включается | Масштаб |
|---|---|---|
${DEV.map(v => `| ${VIEWS[v]} | \`${MEDIA[v]}\` | ширина экрана / ${PAGE[v]}, не больше ${UMAX[v]} |`).join('\n')}

Цвета сайта: ${Object.entries(P.theme).filter(([, v]) => /^#/.test(v)).map(([k, v]) => `${k} \`${v}\``).join(', ')}. Шрифт сайта: \`${fontCss('')}\`.${otherColors()}

${plan.map((s, i) => `## ${i + 1}. ${s.name}

Код: \`${s.file}\`. Снимок: \`reference/<устройство>/${s.shot}\`. Якорь: \`#${s.anchor}\`.${s.note ? `\nЗадача: ${s.note.replace(/\n/g, ' ')}` : ''}

${bullets(Object.keys(NAMES).map(k => `${NAMES[k]}: ${s[k] === 'hidden' ? 'блок скрыт' : `высота ${s[k].height}, фон \`${s[k].background}\`${s[k].sticky ? ', закреплён сверху' : ''}${s[k].menu ? `, кнопка меню x ${s[k].menu.x}, y ${s[k].menu.y}, ${s[k].menu.w}×${s[k].menu.h}, под ней: ${s[k].menu.links.map(l => l.text + (l.sub ? ` (${l.sub.join(', ')})` : '')).join(', ')}, панель: фон \`${s[k].menu.panel.bg}\`, текст \`${s[k].menu.panel.ink}\`, размер ${s[k].menu.panel.size}, ширина ${s[k].menu.panel.w || 'весь экран'}, появление: ${({ right: 'справа', left: 'слева', drop: 'сверху', fade: 'плавно', zoom: 'с увеличением' })[s[k].menu.panel.mv]} (вид открытого меню: \`reference/${k}/menu-open.png\`)` : ''}`}`))}

| Элемент | Компьютер | Планшет | Телефон |
|---|---|---|---|
${s.elements.map(e => `| \`#${e.id}\` ${TYPES[e.type].toLowerCase()}${e.slot ? ` \`${e.slot}\`` : ''}${e.style.text ? ` «${cell(e.style.text)}»` : ''} | ${pos(e.desktop)} | ${pos(e.tablet)} | ${pos(e.phone)} |`).join('\n')}

${bullets(s.elements.map(e => `\`#${e.id}\`: ${[...Object.entries(e.style).filter(([k, v]) => v != null && k !== 'text' && !(k === 'fontFamily' && v === fontCss(''))).map(([k, v]) => `${RU[k]} ${show(k, v)}`), e.tag && `тег ${e.tag}`, e.link && `ссылка ${e.link}`, e.card && `карточка ${e.card.index} набора ${e.card.set}`, e.control && `управление: ${({ next: 'вперёд', prev: 'назад', pause: 'пауза' })[e.control.action] || e.control.action}`, e.slides?.length && `слайды: ${e.slides.join(', ')}`, e.submenu && `подпункты: ${e.submenu.map(q => cell(q.text)).join(', ')}`, e.words && `слова по очереди: ${e.words.w.map(cell).join(', ')}`, e.answer && `ответ по нажатию «${cell(e.answer)}»`, e.onScroll && 'движется вслед за прокруткой', e.loop && `постоянно движется: ${animLabel(e.loop.name)}, ${e.loop.seconds} с`, e.alt && `описание «${cell(e.alt)}»`].filter(Boolean).join('; ') || 'без особых стилей'}${Object.keys(NAMES).filter(k => e[k].changes).map(k => `. **${NAMES[k]}, отличия:** ${Object.entries(e[k].changes).map(([f, v]) => `${RU[f]} ${show(f, v)}`).join('; ')}`).join('')}`))}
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
    toast(`Сохранено: ${r.name}. ` + (r.first ? 'Приложите этот файл в чат Claude и напишите: «Выполни PROMPT.md».' : 'Сайт, картинки и промт обновлены.') + (left ? ` На вкладке «Проверка» замечаний: ${left}.` : '') + (r.size > 30e6 ? ` Архив ${Math.round(r.size / 1e6)} МБ: Claude в организации может не принять больше 30. Уменьшите видео или фото.` : ''), r.first || r.size > 30e6 ? 9000 : 4000);
  } catch (e) { P.saved = was; bar(); toast('Не получилось сохранить: ' + (e.message || e), 7000); }
  finally { saving = false; }
}
