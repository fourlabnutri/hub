const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const themes=$$('[data-theme-choice]');
// /josefelipe/original abre direto na identidade original; a troca no topo mantém o endereço em dia.
const noOriginal=/\/original\/?$/.test(location.pathname);let theme='solar';try{theme=noOriginal?'original':localStorage.getItem('jfc-theme')||'solar'}catch{if(noOriginal)theme='original'}
function setTheme(t){document.documentElement.dataset.theme=t;themes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.themeChoice===t)));try{localStorage.setItem('jfc-theme',t)}catch{};try{const u=t==='original'?'/josefelipe/original':'/josefelipe';if(location.pathname.replace(/\/$/,'')!==u)history.replaceState(null,'',u+location.hash)}catch{};refreshOffer()}
themes.forEach(b=>b.addEventListener('click',()=>setTheme(b.dataset.themeChoice)));
const menu=$('.menu-button'),nav=$('#menu');menu.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open))});nav.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>{nav.classList.remove('open');menu.setAttribute('aria-expanded','false')}));
const offers={palestras:{title:'Ideias que chegam ao palco e continuam depois dele.',desc:'Experiências sobre liderança, inovação e performance para equipes que querem agir com mais intenção.',photo:'/josefelipe/assets/palestra-gramado.jpg',alt:'José Felipe no palco',link:'Conheça as palestras',color:'--accent'},cursos:{title:'Aprender com quem já viveu o desafio.',desc:'Empreendedorismo, liderança e decisões de negócio, pelo olhar de quem construiu empresas na prática.',photo:'/josefelipe/assets/curso-capa.jpg',alt:'José Felipe em uma apresentação',link:'Conheça os cursos',color:'--warm'},livro:{title:'Uma nova relação com o trabalho e com a vida.',desc:'Performance Consciente apresenta sete pilares para construir resultados com mais presença e intenção.',photo:'/josefelipe/assets/livro-frente.jpg',alt:'Capa do livro Performance Consciente',link:'Conheça o livro',color:'--soft'}};
let currentOffer='palestras';
function refreshOffer(){const o=offers[currentOffer]; const player=$('#offer-player');player.replaceChildren();player.hidden=true;$('#offer-photo').hidden=false;$('#offer-play').hidden=currentOffer==='livro';$('#offer-play').setAttribute('aria-label',currentOffer==='cursos'?'Assistir a uma conversa sobre empreendedorismo':'Reproduzir palestra');$('#offer-media').classList.toggle('book-preview',currentOffer==='livro');const fallback=$('#offer-video-link');fallback.hidden=currentOffer==='livro';fallback.href=currentOffer==='cursos'?'https://www.youtube.com/watch?v=eB3BnxmjMJo':'https://www.youtube.com/watch?v=O5_QGnakRf8';fallback.textContent=currentOffer==='cursos'?'Vídeo complementar: Fermentando Sonhos':'Assistir no YouTube';let panel=$('#offer-panel');panel.style.background='var('+o.color+')';panel.setAttribute('aria-labelledby','tab-'+currentOffer);$('#offer-photo').src=o.photo;$('#offer-photo').alt=o.alt;$('#offer-photo').style.objectFit='cover';$('#offer-photo').style.background=currentOffer==='livro'?'#25231e':'transparent';$('#offer-title').textContent=o.title;$('#offer-description').textContent=o.desc;$('#offer-link').href='#'+currentOffer;$('#offer-link').textContent=o.link;$$('.offer').forEach(b=>{let active=b.dataset.offer===currentOffer;b.classList.toggle('active',active);b.setAttribute('aria-selected',String(active));b.querySelector('.plus').textContent=active?'−':'+'})}
$$('.offer').forEach(b=>{b.addEventListener('click',()=>{currentOffer=b.dataset.offer;refreshOffer()});});
setTheme(['solar','original'].includes(theme)?theme:'solar');
// Natural scroll drives the desktop filmstrip; mobile uses regular vertical document flow.
const stage=$('.timeline-stage'),pin=$('.timeline-pin'),track=$('.timeline-track'),chapters=$$('.chapter'),meter=$('.timeline-meter i'),now=$('.timeline-now');
const horizontal=matchMedia('(min-width: 901px) and (min-height: 500px) and (prefers-reduced-motion: no-preference)');
let pending=false;
function updateJourney(){
 pending=false;
 const rect=stage.getBoundingClientRect();
 const header=$('.header').getBoundingClientRect().height;
 if(horizontal.matches){
  const distance=Math.max(1,stage.offsetHeight-pin.offsetHeight);
  const progress=Math.max(0,Math.min(1,(header-rect.top)/distance));
  const travel=track.scrollWidth-pin.clientWidth;
  track.style.transform='translate3d('+(-progress*travel)+'px,0,0)';
  const index=Math.round(progress*(chapters.length-1));
  now.textContent=chapters[index].dataset.year;
  meter.style.transform='scaleX('+progress+')';
  chapters.forEach((c,i)=>{const proximity=Math.max(0,1-Math.abs(progress*(chapters.length-1)-i));c.style.setProperty('--presence',proximity)});
 }else{
  track.style.transform='';
  chapters.forEach(c=>{const r=c.getBoundingClientRect();const proximity=Math.max(0,1-Math.abs((r.top+r.height/2)-innerHeight/2)/innerHeight);c.style.setProperty('--presence',proximity)});
 }
}
function queueJourney(){if(!pending){pending=true;requestAnimationFrame(updateJourney)}}
function sizeJourney(){
 const header=$('.header').getBoundingClientRect().height;
 document.documentElement.style.setProperty('--header-h',header+'px');document.documentElement.style.setProperty('--bar-h',$('.preview-bar').offsetHeight+'px');
 if(horizontal.matches){document.documentElement.classList.add('horizontal-journey');stage.style.height=(Math.round(innerHeight*.65)*(chapters.length-1)+pin.offsetHeight)+'px'}
 else{stage.style.height='';document.documentElement.classList.remove('horizontal-journey')}
 queueJourney();
}
addEventListener('scroll',queueJourney,{passive:true});addEventListener('resize',sizeJourney,{passive:true});if(horizontal.addEventListener)horizontal.addEventListener('change',sizeJourney);else horizontal.addListener(sizeJourney);sizeJourney();
if(document.fonts)document.fonts.ready.then(sizeJourney);
const reveals=$$('.section-lead,.about-copy,.family-copy,.book-grid>div:last-child,.course-grid>div,.media-grid,.contact-grid>div');
if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add('visible');observer.unobserve(entry.target)}}),{threshold:.08});
 reveals.forEach(el=>{el.classList.add('reveal');observer.observe(el)});
}
$$('[data-filter]').forEach(b=>b.addEventListener('click',()=>{$$('[data-filter]').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-pressed',String(x===b))});$$('.business').forEach(x=>x.hidden=b.dataset.filter!=='todos'&&x.dataset.category!==b.dataset.filter)}));
$$('[data-topic]').forEach(a=>a.addEventListener('click',()=>$('#contact-form select').value=a.dataset.topic));
$('#contact-form').addEventListener('submit',e=>{e.preventDefault();const status=$('#form-status');status.hidden=false;status.textContent='Simulação concluída. Em uma versão publicada para uso comercial, esta mensagem seria encaminhada à equipe do José Felipe. Nenhuma informação foi enviada.'});
function embedPlayer(target,url,title){const frame=document.createElement('iframe');frame.src=url;frame.title=title;frame.allow="autoplay; fullscreen; picture-in-picture; encrypted-media";frame.allowFullscreen=true;target.replaceChildren(frame);target.hidden=false;}
$('#offer-play').addEventListener('click',()=>{const player=$('#offer-player');$('#offer-play').hidden=true;$('#offer-photo').hidden=true;
 if(currentOffer==='cursos')embedPlayer(player,'https://www.youtube-nocookie.com/embed/eB3BnxmjMJo?autoplay=1&rel=0','Fermentando Sonhos — conversa sobre empreendedorismo');
 else embedPlayer(player,'https://www.youtube-nocookie.com/embed/O5_QGnakRf8?autoplay=1&rel=0','Palestra Performance Consciente no Gramado Summit');
});
$('#course-play').addEventListener('click',()=>{$('#course-play').hidden=true;embedPlayer($('#course-player'),'https://www.youtube-nocookie.com/embed/eB3BnxmjMJo?autoplay=1&rel=0','Fermentando Sonhos — conversa sobre empreendedorismo')});
const speakerInline=$('#speaker-inline'),speakerPlay=$('#speaker-play');
speakerPlay.addEventListener('click',()=>{speakerPlay.hidden=true;speakerInline.play().catch(()=>speakerPlay.hidden=false)});
speakerInline.addEventListener('play',()=>speakerPlay.hidden=true);
const marquee=$('.marquee-toggle');let paused=false;
marquee.addEventListener('click',()=>{paused=!paused;$('.logos-track').classList.toggle('paused',paused);marquee.setAttribute('aria-pressed',String(paused));marquee.textContent=paused?'Retomar':'Pausar';marquee.setAttribute('aria-label',paused?'Retomar carrossel':'Pausar carrossel')});
const highlight=$('.scroll-highlight');if('IntersectionObserver' in window)new IntersectionObserver(es=>es.forEach(e=>highlight.classList.toggle('painted',e.isIntersecting)),{threshold:.6,rootMargin:'-8% 0px -12% 0px'}).observe(highlight);else highlight.classList.add('painted');
document.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{if(!img.dataset.fallback){img.dataset.fallback='true';img.src='/josefelipe/assets/jose-felipe-opt.jpeg'}}));

// Logos: clicar mostra um resumo da empresa e segura o carrossel.
const logoInfo=$('#logo-info'),hint=logoInfo.innerHTML;let logoOn='';
$('.logos-track').addEventListener('click',e=>{const b=e.target.closest('.logo-btn');if(!b)return;const n=logoOn===b.dataset.nome?'':b.dataset.nome;logoOn=n;
 $$('.logo-btn').forEach(x=>x.classList.toggle('on',x.dataset.nome===n));$('.logos-track').classList.toggle('held',!!n);logoInfo.innerHTML=hint;
 if(n){const t=document.createElement('strong'),p=document.createElement('p');t.textContent=n;p.textContent=b.dataset.resumo;logoInfo.replaceChildren(t,p)}});

// Janelas: contexto de cada negócio e trecho do Crie o Impossível.
const biz=$('#biz'),film=$('#film'),cards=$$('.business');let bizAt=0;
function showBiz(i){bizAt=i;const c=cards[i],v=c.firstElementChild.cloneNode(true);$('#biz-photo').replaceChildren(v);$('#biz-tag').textContent=c.querySelector('.tag').textContent;$('#biz-title').textContent=c.querySelector('h3').textContent;$('#biz-text').innerHTML=c.querySelector('.biz-more').innerHTML;biz.querySelector('.sheet-body').scrollTop=0;if(!biz.open)biz.showModal()}
cards.forEach((c,i)=>c.addEventListener('click',()=>showBiz(i)));
$$('[data-step]').forEach(b=>b.addEventListener('click',()=>{const l=cards.map((c,i)=>i).filter(i=>!cards[i].hidden),k=l.indexOf(bizAt);showBiz(l[(k+Number(b.dataset.step)+l.length)%l.length])}));
[biz,film].forEach(d=>d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-close]'))d.close()}));
const clip=film.querySelector('video');$('#crie-play').addEventListener('click',()=>{film.showModal();const go=()=>{clip.currentTime=68};clip.readyState?go():clip.addEventListener('loadedmetadata',go,{once:true});clip.play().catch(()=>{})});film.addEventListener('close',()=>clip.pause());

// Projeto Canopus: a lista troca o vídeo da tela principal.
let canId=$('[data-video]').dataset.video;const canPlayer=$('#can-player'),canPlay=$('#can-play');
$$('[data-video]').forEach(b=>b.addEventListener('click',()=>{canId=b.dataset.video;$$('[data-video]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));canPlayer.replaceChildren();canPlayer.hidden=true;canPlay.hidden=false;const t=b.textContent.trim();$('#can-photo').src=b.querySelector('img').src;$('#can-title').textContent=t;$('#can-desc').textContent=b.dataset.desc;canPlay.setAttribute('aria-label','Assistir: '+t)}));
canPlay.addEventListener('click',()=>{canPlay.hidden=true;embedPlayer(canPlayer,'https://www.youtube-nocookie.com/embed/'+canId+'?autoplay=1&rel=0',$('#can-title').textContent)});

// Rolagem por temas. No computador, cada gesto leva à próxima tela; telas mais altas que a janela rolam por dentro antes de passar.
// No celular quem faz isso é o scroll-snap do CSS.
(()=>{
 const desk=matchMedia('(min-width: 901px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
 const root=document.documentElement;let moving=false,goal=null,raf=0,lastT=0,lastD=0,hold=false,acc=0,jumpAt=0,idle=0;
 const set=y=>scrollTo({top:y,behavior:'instant'});
 function pages(){
  const head=$('.header').offsetHeight,vh=innerHeight,max=root.scrollHeight-vh,out=[],top=e=>e.getBoundingClientRect().top+scrollY;
  $$('[data-page]').forEach(e=>{const s=e.classList.contains('hero')?0:Math.round(top(e)-head);out.push({s,e:(x=>x-s<26?s:x)(Math.round(top(e)+e.offsetHeight-vh))});
   if(e.parentElement===stage.parentElement&&horizontal.matches){out[out.length-1].e=s;const a=top(stage)-head,d=stage.offsetHeight-pin.offsetHeight;chapters.forEach((c,i)=>{const y=Math.round(a+d*i/(chapters.length-1));out.push({s:y,e:y})})}});
  const l=out[out.length-1];l.e=Math.max(l.s,max);return out.map(p=>({s:Math.min(p.s,max),e:Math.min(p.e,max)})).filter((p,i,a)=>!i||p.s-a[i-1].s>3);
 }
 const at=(P,y)=>{let i=0;P.forEach((p,k)=>{if(p.s<=y+3)i=k});return i};
 function go(y){cancelAnimationFrame(raf);goal=null;const a=scrollY,d=y-a,t0=performance.now(),ms=Math.min(900,Math.max(480,Math.abs(d)*.95));if(Math.abs(d)<2)return;moving=true;jumpAt=t0;
  const f=t=>{const k=Math.min(1,(t-t0)/ms),q=k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2;set(a+d*q);if(k<1)raf=requestAnimationFrame(f);else{moving=false;hold=true;acc=0}};raf=requestAnimationFrame(f)}
 function inner(y){goal=y;if(raf&&moving)return;cancelAnimationFrame(raf);const f=()=>{if(goal===null)return;const d=goal-scrollY;if(Math.abs(d)<1.2){set(goal);goal=null;return}set(scrollY+d*.28);raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)}
 function step(dir,size){const P=pages(),y=goal??scrollY,i=at(P,y),p=P[i];
  if(dir>0){if(p.e-y>3)return inner(Math.min(p.e,y+size));if(P[i+1])go(P[i+1].s)}
  else{if(y>p.e+3)return go(p.e);if(y-p.s>3)return inner(Math.max(p.s,y-size));if(P[i-1])go(P[i-1].e)}}
 const busy=()=>!desk.matches||document.querySelector('dialog[open]');
 addEventListener('wheel',e=>{if(busy()||e.ctrlKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;if(e.target.closest('textarea,select'))return;e.preventDefault();
  const d=e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?innerHeight:1);if(!d)return;const t=performance.now();
  const fresh=t-lastT>130||Math.sign(d)!==Math.sign(lastD)||(t-jumpAt>850&&Math.abs(d)>Math.abs(lastD)*1.5+6);lastT=t;lastD=d;
  if(moving)return;if(hold){if(!fresh)return;hold=false;acc=0}
  const P=pages(),y=goal??scrollY,p=P[at(P,y)],room=d>0?p.e-y:(y>p.e+3?0:y-p.s);
  if(room>3){step(Math.sign(d),Math.abs(d));if(Math.abs(d)>=room)hold=true;return}
  acc+=d;if(Math.abs(acc)>=24){acc=0;step(Math.sign(d),0)}
 },{passive:false});
 addEventListener('keydown',e=>{if(busy()||e.defaultPrevented||e.altKey||e.metaKey||e.ctrlKey||e.target.closest('input,textarea,select,video,[role=tablist]'))return;const k=e.key,space=k===' '&&!e.target.closest('button,a,summary');
  const dir=k==='ArrowDown'||k==='PageDown'||(space&&!e.shiftKey)?1:k==='ArrowUp'||k==='PageUp'||(space&&e.shiftKey)?-1:0;if(!dir)return;e.preventDefault();if(!moving)step(dir,k.startsWith('Arrow')?120:innerHeight*.8)});
 // links internos usam o mesmo movimento
 document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a||!desk.matches||e.metaKey||e.ctrlKey)return;const id=a.getAttribute('href').slice(1),el=id?document.getElementById(id):null;if(id&&!el)return;e.preventDefault();
  go(el?Math.min(root.scrollHeight-innerHeight,Math.max(0,Math.round(el.getBoundingClientRect().top+scrollY-$('.header').offsetHeight))):0);history.pushState(null,'',id?'#'+id:location.pathname);if(el){el.tabIndex=-1;el.focus({preventScroll:true})}});
 // barra de rolagem ou link: se parar entre duas telas, encaixa na mais próxima
 addEventListener('scroll',()=>{clearTimeout(idle);if(busy()||moving||goal!==null)return;idle=setTimeout(()=>{if(busy()||moving||goal!==null)return;const P=pages(),y=scrollY;if(P.some(p=>y>=p.s-3&&y<=p.e+3))return;let b=P[0].s;P.forEach(p=>[p.s,p.e].forEach(v=>{if(Math.abs(v-y)<Math.abs(b-y))b=v}));go(b)},260)},{passive:true});
})();
