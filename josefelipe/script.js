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
 document.documentElement.style.setProperty('--header-h',header+'px');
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
const highlight=$('.scroll-highlight');if('IntersectionObserver' in window){const paint=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){highlight.classList.add('painted');paint.disconnect()}}},{threshold:.75});paint.observe(highlight)}else highlight.classList.add('painted');
document.querySelectorAll('img').forEach(img=>img.addEventListener('error',()=>{if(!img.dataset.fallback){img.dataset.fallback='true';img.src='/josefelipe/assets/jose-felipe-opt.jpeg'}}));
