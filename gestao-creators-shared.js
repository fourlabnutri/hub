/* ============================================================
   CREATORS-SHARED.JS — Programa FourLab Creators
   Etapas, metas semanais, esportes e mensagens padrão.
   Usado por lpcreators.html (público), creators.html (portal do creator)
   e programa-creators.html (equipe). Carregar depois do shared.js.
   ============================================================ */

const MIGRACAO_CREATORS = 'migrations/2026-10-11_creators_1_tabelas.sql até a parte 6';
const SITE_CREATORS = 'https://atleta.fourlabnutrition.com.br';
const LINK_PORTAL_CREATORS = SITE_CREATORS + '/creators';
const LINK_LP_CREATORS = SITE_CREATORS + '/lpcreators';
const DOMINIO_LOGIN_CREATORS = 'creators.fourlabnutri.internal';

const CREATOR_ESPORTES = [
  {id:'mtb', label:'MTB'}, {id:'ciclismo', label:'Ciclismo'}, {id:'corrida', label:'Corrida'},
  {id:'trail', label:'Trail'}, {id:'outro', label:'Outro'},
];
function esportesLabel(c){
  return (c.esportes||[]).map(e=> e==='outro' ? (c.esporte_outro ? c.esporte_outro : 'Outro') : (CREATOR_ESPORTES.find(x=>x.id===e)||{label:e}).label).join(' · ');
}

// Entregas mínimas por semana (iguais aos guias em PDF). A equipe marca semana a semana.
const CREATOR_ETAPAS = {
  contato: { label:'Contato recebido', curto:'Contato', ic:'email', bg:'#efebe6', fg:'var(--ink-2)' },
  etapa1: { label:'Etapa 01 · 30 dias', curto:'Etapa 01', nome:'Experiência', ic:'cadeado', bg:'#fde0ea', fg:'var(--pink)', dias:30, semanas:4,
    guia:'assets/creators/guia-etapa-01.pdf',
    kit:'1x Display Energy Gel + 1x Caixa Na.K+ Hidratação',
    metas:[ {key:'video', label:'Vídeo (TikTok e Instagram)', curto:'Vídeo', qtd:1}, {key:'stories', label:'Stories (TikTok e Instagram)', curto:'Stories', qtd:3} ] },
  etapa2: { label:'Etapa 02 · 60 dias', curto:'Etapa 02', nome:'Evolução', ic:'coracao', bg:'#fdebdc', fg:'var(--orange)', dias:60, semanas:8,
    guia:'assets/creators/guia-etapa-02.pdf',
    kit:'1x Display Energy Gel + 1x Energy Gel Refil 500g + 1x Squeeze FourLab Go + 2x Caixa Na.K+ Hidratação',
    metas:[ {key:'tiktok', label:'Vídeos TikTok (Carrinho Laranja)', curto:'TikTok', qtd:3}, {key:'instagram', label:'Vídeo Instagram', curto:'Instagram', qtd:1}, {key:'stories', label:'Stories (TikTok e Instagram)', curto:'Stories', qtd:3} ] },
  oficial: { label:'Creator Oficial', curto:'Oficial', ic:'raio', bg:'#f1e3f0', fg:'var(--purple)' },
  recusado: { label:'Não aprovado', curto:'Recusado', ic:'x', bg:'#f3eeee', fg:'var(--muted)' },
  encerrado: { label:'Encerrado', curto:'Encerrado', ic:'x', bg:'#f3eeee', fg:'var(--muted)' },
};
const CREATOR_FUNIL = ['contato','etapa1','etapa2','oficial'];
const CREATOR_ENVIO_STATUS = {
  preparando:{label:'Preparando', cor:'#b5680a', fundo:'#fff4c9'},
  enviado:{label:'Enviado', cor:'#1d4ed8', fundo:'#e3ecfd'},
  entregue:{label:'Entregue', cor:'var(--green)', fundo:'var(--green-soft)'},
};

function etapaInfo(id){ return CREATOR_ETAPAS[id] || CREATOR_ETAPAS.contato; }
function primeiroNome(nome){ return String(nome||'').trim().split(/\s+/)[0] || ''; }

// Dia atual da etapa (1..dias) e quantos faltam. null se a etapa não tem prazo.
function progressoEtapa(c){
  const et = etapaInfo(c.etapa);
  if(!et.dias || !c.etapa_inicio) return null;
  const inicio = new Date(c.etapa_inicio + 'T12:00:00');
  const dia = Math.floor((Date.now() - inicio) / 86400000) + 1;
  return { dia: Math.max(1, dia), dias: et.dias, faltam: et.dias - dia, semanaAtual: Math.min(et.semanas, Math.max(1, Math.ceil(dia / 7))),
    fim: new Date(inicio.getTime() + (et.dias - 1) * 86400000).toISOString().slice(0,10), vencida: dia > et.dias };
}
// Semana cumprida = todas as metas com a quantidade mínima
function semanaCumprida(etapaId, feito){
  const et = etapaInfo(etapaId); feito = feito || {};
  return !!et.metas && et.metas.every(m=> (Number(feito[m.key])||0) >= m.qtd);
}
function metasTexto(etapaId){
  const et = etapaInfo(etapaId);
  return (et.metas||[]).map(m=> `• ${m.qtd}x ${m.label} por semana`).join('\n');
}

/* ---------- Mensagens padrão ----------
   O app cadastra estas na tabela creator_mensagens quando faltarem (a equipe edita na aba "Mensagens padrão").
   Ficam aqui e não no SQL porque o SQL Editor do Supabase cortava os textos longos na colagem. */
const MENSAGENS_PADRAO = [
  {"id": "aprovado_etapa1", "titulo": "Aprovado · Etapa 01 (30 dias)", "assunto": "Você foi aprovado no FourLab Creators! 🧡", "corpo": "Oi, {primeiro_nome}! Tudo bem? 🧡\n\nRecebemos seu formulário e ficamos muito felizes em confirmar sua entrada na *Etapa 01 do programa FourLab Creators*!\n\nA partir de agora começa o seu primeiro desafio: *Experimente: 30 dias*.\n\n📘 Seu guia da etapa: {link_guia}\n\n🔐 Seu acesso à Plataforma Creators:\n{link_portal}\nUsuário: {usuario}\nSenha: {senha}\n\nLá você acompanha suas entregas da semana, o envio do seu kit e o calendário de conteúdo.\n\nNos próximos dias enviamos seu kit (Display Energy Gel + Caixa Na.K+ Hidratação). Qualquer dúvida, é só responder por aqui.\n\nBons treinos!\nEquipe de Marketing FourLab", "ordem": 10},
  {"id": "recusado", "titulo": "Inscrição não aprovada", "assunto": "Sua inscrição no FourLab Creators", "corpo": "Oi, {primeiro_nome}! Tudo bem?\n\nMuito obrigado pelo interesse em fazer parte do *FourLab Creators* e pelo tempo dedicado ao formulário. 🧡\n\nAvaliamos seu perfil com carinho e, neste momento, ele não se encaixa no que buscamos para o programa. Isso não é um \"não\" pra sempre: seguimos acompanhando e novas turmas podem abrir.\n\nContinue com a gente nas redes: @fourlabnutri\n\nBons treinos!\nEquipe de Marketing FourLab", "ordem": 20},
  {"id": "kit_enviado", "titulo": "Kit enviado (com rastreio)", "assunto": "Seu kit FourLab está a caminho! 📦", "corpo": "Oi, {primeiro_nome}! 📦\n\nSeu kit FourLab Creators saiu pra entrega!\n\nItens: {itens_envio}\nCódigo de rastreio: {rastreio}\n\nVocê também acompanha o envio na Plataforma Creators: {link_portal}\n\nQuando chegar, já pode começar a criar. Bons treinos!\nEquipe de Marketing FourLab", "ordem": 30},
  {"id": "lembrete_semana", "titulo": "Lembrete das entregas da semana", "assunto": "Suas entregas da semana · FourLab Creators", "corpo": "Oi, {primeiro_nome}! Passando pra lembrar das suas entregas mínimas desta semana no FourLab Creators:\n\n{metas_etapa}\n\nLembre de usar #creatorFourLab e #FourLabNutri e de identificar a parceria. Qualquer dúvida, chama a gente!\n\nEquipe de Marketing FourLab", "ordem": 40},
  {"id": "aprovado_etapa2", "titulo": "Aprovado · Etapa 02 (60 dias)", "assunto": "Parabéns! Você avançou para a Etapa 02 🚀", "corpo": "Parabéns, {primeiro_nome}! 🚀\n\nVocê concluiu a *Etapa 01* e avançou para a *Etapa 02 · Evolução (60 dias)* do FourLab Creators.\n\nO foco agora é *conteúdo + comunidade + resultado*.\n\n📘 Seu guia da etapa: {link_guia}\n\nNesta fase você recebe: Display Energy Gel, Energy Gel Refil 500g, Squeeze FourLab Go, 2 Caixas Na.K+, cupom de 30% para uso pessoal e cupom de 10% para seus seguidores com comissão nas vendas.\n\n👉 Entre na Plataforma Creators e escolha o nome do seu cupom de 10%: {link_portal}\n\nBons treinos!\nEquipe de Marketing FourLab", "ordem": 50},
  {"id": "cupons_criados", "titulo": "Cupons criados (etapa 02)", "assunto": "Seus cupons FourLab estão ativos 🎟️", "corpo": "Oi, {primeiro_nome}! 🎟️\n\nSeus cupons já estão ativos no site fourlabnutri.com.br:\n\n• *{cupom_desconto}* · 10% OFF para seus seguidores (você ganha {comissao_pct}% de comissão nas vendas, paga ao final da etapa)\n• *{cupom_pessoal}* · 30% OFF para seu uso pessoal ({cupom_pessoal_usos} usos)\n\nLembrete: não publique preços, condições ou comissões sem confirmar com o time.\n\nEquipe de Marketing FourLab", "ordem": 60},
  {"id": "nao_avancou", "titulo": "Não avançou de etapa", "assunto": "Resultado da sua etapa no FourLab Creators", "corpo": "Oi, {primeiro_nome}! Tudo bem?\n\nObrigado por ter participado do FourLab Creators e por todo o conteúdo que você criou com a gente. 🧡\n\nDepois da avaliação do período, decidimos não seguir para a próxima etapa neste momento. Seguimos acompanhando seu trabalho e torcendo por você nos treinos e provas!\n\nEquipe de Marketing FourLab", "ordem": 70},
  {"id": "creator_oficial", "titulo": "Virou Creator Oficial", "assunto": "Você agora é um Creator Oficial FourLab! ⚡", "corpo": "{primeiro_nome}, você se tornou um *Creator Oficial FourLab*! ⚡\n\nDepois desses 90 dias, a parceria passa a ser recorrente: campanhas mensais, metas de conteúdo e vendas, bonificações por performance, lançamentos antecipados e recompensas exclusivas.\n\nEm breve você recebe as próximas orientações e seu novo acesso.\n\nBem-vindo ao time!\nEquipe de Marketing FourLab", "ordem": 80},
];

/* ---------- Preenchimento das mensagens ---------- */
// Variáveis aceitas nos modelos: {nome} {primeiro_nome} {usuario} {senha} {link_portal} {link_guia} {link_lp}
// {itens_envio} {rastreio} {cupom_desconto} {cupom_pessoal} {cupom_pessoal_usos} {comissao_pct} {metas_etapa} {etapa}
const VARIAVEIS_MENSAGEM = ['primeiro_nome','nome','usuario','senha','link_portal','link_guia','link_lp','itens_envio','rastreio','cupom_desconto','cupom_pessoal','cupom_pessoal_usos','comissao_pct','metas_etapa','etapa'];
function preencherMensagem(texto, c, extra){
  extra = extra || {};
  const etapaGuia = extra.etapaGuia || (c.etapa === 'etapa2' ? 'etapa2' : 'etapa1');
  const vars = {
    nome: c.nome || '', primeiro_nome: primeiroNome(c.nome), usuario: c.username || extra.usuario || '',
    senha: extra.senha || '{senha}', link_portal: LINK_PORTAL_CREATORS, link_lp: LINK_LP_CREATORS,
    link_guia: SITE_CREATORS + '/' + etapaInfo(etapaGuia).guia,
    itens_envio: extra.itens || '', rastreio: extra.rastreio || '',
    cupom_desconto: c.cupom_desconto || '', cupom_pessoal: c.cupom_pessoal || '',
    cupom_pessoal_usos: c.cupom_pessoal_usos != null ? c.cupom_pessoal_usos : 6, comissao_pct: c.comissao_pct != null ? c.comissao_pct : 10,
    metas_etapa: metasTexto(c.etapa === 'etapa2' ? 'etapa2' : 'etapa1'), etapa: etapaInfo(c.etapa).label,
    ...extra.vars,
  };
  return String(texto||'').replace(/\{(\w+)\}/g, (m, k)=> k in vars ? String(vars[k]) : m);
}
// WhatsApp: número brasileiro sem DDI vira 55 + número
function linkWhatsApp(numero, texto){
  let d = String(numero||'').replace(/\D/g,'');
  if(d && !/^55\d{10,11}$/.test(d)) d = '55' + d;
  return `https://wa.me/${d}?text=${encodeURIComponent(texto||'')}`;
}
function linkEmail(email, assunto, texto){
  // e-mail não tem negrito do WhatsApp: tira os *asteriscos*
  const corpo = String(texto||'').replace(/\*([^*\n]+)\*/g, '$1');
  return `mailto:${encodeURIComponent(email||'')}?subject=${encodeURIComponent(assunto||'')}&body=${encodeURIComponent(corpo)}`;
}

/* ---------- Calendário do mês (portal do creator e equipe) ----------
   eventos: [{id, data, data_fim, titulo, tipo, cor?}] · ym = 'AAAA-MM'
   Devolve o HTML da grade; cada página estiliza as classes .cal-* do seu jeito.
   Botões: [data-cal-nav="-1|1"] troca o mês · [data-cal-dia="AAAA-MM-DD"] clicou no dia · [data-cal-ev="id"] clicou no evento. */
const CAL_TIPOS = { campanha:{label:'Campanha', cor:'#ff6a4d'}, data:{label:'Data', cor:'#ffb13d'}, prova:{label:'Prova', cor:'#c13cff'}, etapa:{label:'Sua etapa', cor:'#3ddc84'}, tema:{label:'Tema da semana', cor:'#ff3b6b'} };
const DIAS_SEMANA = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
function addDiasISO(iso, n){ const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0,10); }
function eventosDoDia(eventos, iso){ return eventos.filter(e=> e.data <= iso && (e.data_fim || e.data) >= iso); }
function calendarioMesHtml(eventos, ym, opts){
  opts = opts || {};
  const [a, m] = ym.split('-').map(Number), primeiro = new Date(a, m-1, 1, 12);
  const inicio = addDiasISO(`${ym}-01`, -primeiro.getDay());
  const hoje = todayISO();
  let celulas = '';
  for(let i = 0; i < 42; i++){
    const iso = addDiasISO(inicio, i);
    if(i === 35 && iso.slice(0,7) !== ym) break;          // 5 semanas bastam
    const evs = eventosDoDia(eventos, iso).filter(e=> e.tipo !== 'tema');
    celulas += `<div class="cal-day ${iso.slice(0,7)!==ym?'out':''} ${iso===hoje?'hoje':''} ${evs.length?'tem':''}" data-cal-dia="${iso}">
      <span class="cal-n">${Number(iso.slice(8))}</span>
      ${evs.slice(0, opts.max || 3).map(e=>{ const t = CAL_TIPOS[e.tipo] || CAL_TIPOS.data;
        return `<span class="cal-ev" data-cal-ev="${escHtml(e.id||'')}" style="--ev:${e.cor||t.cor};" title="${escHtml(e.titulo)}">${escHtml(e.titulo)}</span>`; }).join('')}
      ${evs.length > (opts.max || 3) ? `<span class="cal-mais">+${evs.length - (opts.max || 3)}</span>` : ''}
    </div>`;
  }
  return `<div class="cal">
    <div class="cal-head"><button class="cal-nav" data-cal-nav="-1" aria-label="Mês anterior">‹</button>
      <div class="cal-mes">${escHtml(fmtMonthLabel(ym))}</div>
      <button class="cal-nav" data-cal-nav="1" aria-label="Próximo mês">›</button></div>
    <div class="cal-grid">${DIAS_SEMANA.map(d=>`<div class="cal-dow">${d}</div>`).join('')}${celulas}</div>
    <div class="cal-leg">${Object.entries(CAL_TIPOS).filter(([k])=> k!=='tema' && (k!=='etapa' || opts.comEtapa)).map(([k,t])=>`<span><i style="background:${t.cor}"></i>${t.label}</span>`).join('')}</div>
  </div>`;
}

/* ---------- Ícones desenhados do Programa Creators (no lugar de emojis) ----------
   Traço fino, herdam a cor do texto (currentColor). Uso: ci('caixa') ou ci('caixa', 20). */
const CR_ICONES = {
  guia:'<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7"/>',
  caixa:'<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>',
  caminhao:'<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8z"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  relogio:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  chat:'<path d="M4 5h16v11H9l-5 4z"/>',
  alerta:'<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17h.01"/>',
  pin:'<path d="M9 3h6l-1 6 3 3H7l3-3zM12 12v9"/>',
  lampada:'<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.6.5 1.1 1.3 1.1 2.2h5c0-.9.5-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
  video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>',
  celular:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  parceria:'<path d="m3 12 4-4 5 2 5-2 4 4-7 7z"/><path d="m9 13 3 3"/>',
  email:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  raio:'<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  cadeado:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  coracao:'<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  brilho:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  chave:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3"/>',
  seta:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  seta_fora:'<path d="M7 17 17 7M8 7h9v9"/>',
  seta_desce:'<path d="M7 7l10 10M17 8v9H8"/>',
  ferramenta:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>',
  filme:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  imagens:'<rect x="3" y="5" width="15" height="13" rx="2"/><path d="M21 8v12H7"/><path d="m3 15 4-4 4 4 3-3 4 4"/>',
  camera:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  musica:'<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  porcento:'<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  play:'<rect x="3" y="5" width="18" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>',
};
function ci(nome, tam){
  tam = tam || 16;
  return `<svg class="ci" viewBox="0 0 24 24" width="${tam}" height="${tam}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-0.18em; flex:none;">${CR_ICONES[nome] || CR_ICONES.brilho}</svg>`;
}
// ícone de cada tipo de sugestão de conteúdo
const CR_ICONE_SUGESTAO = { reels:'filme', stories:'celular', carrossel:'imagens', post:'camera', tiktok:'musica', outro:'brilho' };
function iconeSugestao(tipo){ return ci(CR_ICONE_SUGESTAO[tipo] || 'brilho'); }

/* ---------- Pauta do mês (calendário de conteúdos) ----------
   Cada mês tem um cabeçalho (creator_pauta_mes) e os temas da semana (creator_calendario, tipo "tema").
   PAUTAS_PADRAO: pautas já prontas; a equipe importa com um clique e edita depois no app. */
const PAUTAS_PADRAO = {
  '2026-12': {
    mes: { ym:'2026-12', titulo:'Calendário de sugestões para creators · Dezembro',
      objetivo:'Conectar os produtos FourLab aos principais assuntos de dezembro: calor, treinos longos, férias, festas de fim de ano e preparação para novos desafios.',
      frequencia:'1 vídeo por semana · 3 stories por semana',
      orientacoes:'Os temas são sugestões e podem ser adaptados livremente.\nCada creator deve buscar uma abordagem própria, evitando conteúdos repetitivos.\nO produto deve aparecer conectado a uma situação real de uso.\nPriorizar autenticidade, boa comunicação e experiências pessoais.\nEvitar apenas mostrar a embalagem sem contextualizar.\nSempre que possível, incluir uma chamada para ação.\nMarcar o perfil da FourLab e utilizar link ou cupom quando disponível.',
      pdf_url:'assets/creators/calendario-2026-12.pdf' },
    temas: [
      { data:'2026-12-01', data_fim:'2026-12-06', titulo:'Calor e hidratação', produto:'Na.K+ Hidratação',
        caminhos:'Como o creator está adaptando os treinos ao calor.\nA importância de organizar a hidratação durante a atividade.\nComo o Na.K+ faz parte da rotina de treinos.\nHidratação antes, durante ou depois da atividade.\nUma experiência pessoal com treinos em dias quentes.',
        stories:'Mostrar o clima, o local ou o início do treino.\nCompartilhar uma rotina de hidratação ou o preparo do produto.\nFazer uma pergunta, enquete ou direcionar para conhecer o Na.K+.' },
      { data:'2026-12-07', data_fim:'2026-12-13', titulo:'Energia para treinos longos', produto:'Energy Gel',
        caminhos:'O que o creator leva para um treino de maior duração.\nComo organiza sua estratégia de energia.\nQuando costuma utilizar o Energy Gel.\nA praticidade de transportar e consumir o produto.\nA importância de testar a estratégia durante os treinos.',
        stories:'Mostrar a preparação e os itens que vão para o treino.\nApresentar o Energy Gel ou compartilhar uma dica pessoal.\nInteragir com os seguidores sobre o uso de gel durante treinos.' },
      { data:'2026-12-14', data_fim:'2026-12-20', titulo:'Treinos nas férias', produto:'Na.K+ e Energy Gel',
        caminhos:'Como manter algum movimento durante as férias.\nTreinar em viagens ou em lugares diferentes.\nO que o creator leva para treinar fora de casa.\nComo adapta horários e intensidade nessa época.\nEquilíbrio entre treino, descanso e lazer.',
        stories:'Mostrar o destino ou o local escolhido para treinar.\nCompartilhar a rotina da viagem ou os produtos na mochila.\nPerguntar aos seguidores se eles treinam durante as férias.' },
      { data:'2026-12-21', data_fim:'2026-12-27', titulo:'Natal, equilíbrio e rotina', produto:'Na.K+ ou Energy Gel',
        caminhos:'Como conciliar treinos e compromissos de fim de ano.\nUm treino especial antes ou depois do Natal.\nComo manter o movimento sem abrir mão do descanso.\nCuidados com hidratação durante os dias quentes.\nUma mensagem de Natal conectada ao esporte e à saúde.',
        stories:'Mostrar um momento da rotina de Natal.\nCompartilhar uma caminhada, treino ou atividade leve.\nInteragir com a comunidade e desejar boas festas.' },
      { data:'2026-12-28', data_fim:'2026-12-31', titulo:'Retrospectiva e novos objetivos', produto:'Na.K+ e Energy Gel',
        caminhos:'Principais treinos, provas ou conquistas do ano.\nO que o creator aprendeu ao longo da temporada.\nMetas e desafios para 2027.\nComo pretende organizar melhor os treinos e a suplementação.\nUma mensagem de motivação para o início do novo ano.',
        stories:'Compartilhar a maior conquista esportiva do ano.\nAbrir uma caixa de perguntas sobre metas para 2027.\nMostrar um objetivo pessoal ou convidar o público a compartilhar o seu.' },
    ],
  },
};
const linhasDe = (t)=> String(t||'').split('\n').map(l=> l.replace(/^[-•]\s*/,'').trim()).filter(Boolean);
function temasDoMes(calendario, ym){ return calendario.filter(e=> e.tipo==='tema' && (e.data.slice(0,7)===ym || (e.data_fim||e.data).slice(0,7)===ym)).sort((a,b)=> a.data.localeCompare(b.data)); }
function temaDoDia(calendario, iso){ return calendario.find(e=> e.tipo==='tema' && e.data <= iso && (e.data_fim||e.data) >= iso) || null; }
function periodoCurto(e){ const d = (x)=> x.slice(8,10) + '/' + x.slice(5,7); return e.data_fim && e.data_fim !== e.data ? `${d(e.data).slice(0,2)} a ${d(e.data_fim)}` : d(e.data); }

/* ---------- Relatório de acompanhamento ---------- */
const STATUS_REL = {
  completa:{label:'Completa', cor:'#1f9d63', fundo:'#e3f6ec'}, parcial:{label:'Parcial', cor:'#d98a0b', fundo:'#fff3dc'},
  pendente:{label:'Pendente', cor:'#e0475f', fundo:'#fde6ea'}, iniciar:{label:'A iniciar', cor:'#7b5cc4', fundo:'#efe9fb'},
  compensacao:{label:'Compensação', cor:'#7b5cc4', fundo:'#efe9fb'},
};
// Vídeos x stories da semana: na Etapa 02 os vídeos de TikTok e Instagram somam juntos
function contagemSemana(etapa, feito){
  const et = etapaInfo(etapa); feito = feito || {}; let v = 0, vm = 0, s = 0, sm = 0;
  (et.metas||[]).forEach(m=>{ const f = Math.min(Number(feito[m.key])||0, m.qtd); if(m.key==='stories'){ s += f; sm += m.qtd; } else { v += f; vm += m.qtd; } });
  return { v, vm, s, sm };
}
// Status automático: a iniciar (kit não chegou) · completa · parcial · pendente
function statusAutomatico(etapa, feito, kitRecebido){
  if(!kitRecebido) return 'iniciar';
  const c = contagemSemana(etapa, feito), tot = c.v + c.s;
  return tot === 0 ? 'pendente' : (c.v >= c.vm && c.s >= c.sm) ? 'completa' : 'parcial';
}

/* ---------- Sugestões de conteúdo prontas (pauta de dezembro/2026) ----------
   Entram sozinhas em sugestoes_conteudo como "Só creators" e publicadas (a equipe edita/despublica na tela Sugestões).
   Seguem o manual: experiência real, sem prometer resultado, chamada pra ação e identificação da parceria. */
const AUTOR_SUGESTOES_DEZ = 'Programa Creators · pauta dez/2026';
const FECHO = '\n\n**Na legenda:** marque @fourlabnutri, use #creatorFourLab #FourLabNutri e identifique a parceria.';
// Cada passo: texto = o que fazer + exemplo pronto (o que filmar, texto na tela, fala) · dica = como gravar
const passoSug = (fazer, filmar, tela, fala, dica)=> ({ texto:`${fazer}\nFilme: ${filmar}${tela ? `\nTexto na tela: "${tela}"` : ''}${fala ? `\nFala: "${fala}"` : ''}`, dica: dica || '' });
const SUGESTOES_PADRAO = [
  { titulo:'Meu treino no calor: como eu me hidrato', tipo:'reels', produto:'Na.K+ Hidratação', dificuldade:'facil', fixada:true,
    objetivo:'Semana 01 · Calor e hidratação. Por quê: dezembro é o mês mais quente de treino e todo mundo sofre com isso. Mostrar como VOCÊ se organiza gera identificação e coloca o Na.K+ numa situação real. Duração: 20 a 40s.',
    roteiro:'**Gancho (0-3s):** comece pelo problema, não pelo produto.\n**Meio:** a sua rotina real de hidratação no dia quente.\n**Final:** uma dica sua + pergunta pra comunidade.\n**Evite:** "esse produto melhora seu rendimento". Prefira: "é assim que eu me organizo".'+FECHO,
    passos:[ passoSug('Abra mostrando o calor.', 'termômetro do carro, relógio marcando 32°C ou você suando no início do treino', '32°C e treino marcado', 'Treinar nesse calor sem planejar a hidratação? Comigo não.', 'Primeiros 3 segundos decidem se a pessoa fica: comece em movimento'),
      passoSug('Mostre o preparo do Na.K+.', 'a mão colocando o sachê/medida na garrafa e agitando', 'Minha garrafa de hoje', 'Antes de sair eu já deixo o Na.K+ pronto na garrafa.', 'Embalagem visível por 2s, sem filtro que mude as cores'),
      passoSug('Mostre o uso durante o treino.', 'você bebendo numa parada ou no pedal/corrida', 'No meio do treino', 'Nos dias quentes eu bebo aos pouquinhos, não espero a sede chegar.', 'Plano mais aberto mostrando o lugar do treino'),
      passoSug('Feche com dica + pergunta.', 'você pós-treino, falando pra câmera', 'E você?', 'Essa é a minha estratégia pro calor. Como você se hidrata? Me conta aqui embaixo.', 'Coloque legenda: muita gente assiste sem som') ] },
  { titulo:'Stories: minha rotina de hidratação de hoje', tipo:'stories', produto:'Na.K+ Hidratação', dificuldade:'facil',
    objetivo:'Semana 01 · 3 stories simples, gravados no próprio dia de treino. Por quê: stories são bastidor; não precisa produção, precisa ser real. O último puxa interação (enquete), que aumenta o alcance dos próximos stories.',
    roteiro:'Grave tudo no mesmo dia, em sequência, como um "diário" do treino. Use os recursos do Instagram (enquete, música, localização).'+FECHO,
    passos:[ passoSug('Story 1 · contexto do dia.', 'céu/sol ou o local do treino, câmera na mão', 'Hoje o treino é no forno 🔥', 'Bom dia! Hoje vai ser quente, então já vou contar como eu me preparo.', 'Use o adesivo de localização ou de temperatura'),
      passoSug('Story 2 · o produto em uso.', 'o preparo do Na.K+ ou a garrafa na bike/cinto', 'Na.K+ na garrafa ✔', 'Esse aqui vai comigo em todo treino no calor.', 'Marque @fourlabnutri neste story'),
      passoSug('Story 3 · interação.', 'selfie pós-treino ou a garrafa vazia', 'Você planeja sua hidratação?', '', 'Adesivo de enquete: "Sempre" / "Às vezes" / "Nunca pensei nisso"') ] },
  { titulo:'O que levo para um treino longo', tipo:'reels', produto:'Energy Gel', dificuldade:'facil', fixada:true,
    objetivo:'Semana 02 · Energia para treinos longos. Por quê: "o que tem na minha mochila" é um dos formatos que mais prendem atenção, e coloca o gel no meio de itens reais, sem cara de propaganda. Duração: 30 a 45s.',
    roteiro:'**Gancho:** a duração do treino ("4 horas de pedal").\n**Meio:** item por item, rápido.\n**Destaque:** quando você usa o gel (a sua estratégia).\n**Final:** pergunta "o que não pode faltar no seu longão?".'+FECHO,
    passos:[ passoSug('Gancho com a duração.', 'mesa com tudo espalhado, câmera de cima', 'Tudo que vai comigo em 4h de pedal', 'Treino longo hoje. Bora ver o que vai comigo?', 'Grave de cima (flat lay), com luz de janela'),
      passoSug('Item por item.', 'sua mão pegando cada item: capacete, câmara, garrafas, géis', '', 'Câmara reserva, duas garrafas, e os géis…', 'Cortes rápidos, 1 a 2s por item'),
      passoSug('A sua estratégia com o gel.', 'close no Energy Gel indo pro bolso da camisa', 'Minha estratégia', 'Eu costumo tomar um gel a cada [X] minutos no longão. Isso eu testei nos treinos, não invento no dia da prova.', 'Fale só do que você realmente faz'),
      passoSug('Saída + pergunta.', 'você saindo pro treino', 'E no seu longão?', 'O que não pode faltar no seu treino longo? Comenta aí.', '') ] },
  { titulo:'TikTok: gel na prática, sem enrolação', tipo:'tiktok', produto:'Energy Gel', dificuldade:'facil',
    objetivo:'Semana 02 · Vídeo curto (15 a 25s) mostrando o uso real do gel no meio do treino. Por quê: no TikTok o que funciona é ver o produto sendo usado de verdade. Na Etapa 02, direcione para o Carrinho Laranja.',
    roteiro:'Abra já em movimento, sem introdução. Mostre abrir e consumir em poucos segundos (a praticidade é a mensagem). Feche falando o sabor preferido.\n**Não diga** que o gel melhora performance: conte o momento em que você usa.'+FECHO,
    passos:[ passoSug('Em movimento.', 'câmera no guidão/peito ou alguém filmando você correndo', 'Km 40 e o gel entra em cena', '', 'Comece no meio da ação'),
      passoSug('Uso do gel.', 'você tirando do bolso, abrindo e consumindo sem parar muito', 'Abre, toma, segue', 'Uso sempre nesse ponto do treino, quando sei que ainda falta bastante.', 'Close na embalagem por 2s'),
      passoSug('Sabor + chamada.', 'você falando pra câmera depois', 'Qual sabor você levaria?', 'Meu preferido é o [sabor]. Link no carrinho laranja.', 'Na Etapa 02, ative o Carrinho Laranja') ] },
  { titulo:'Treino nas férias: o que vai na mala', tipo:'carrossel', produto:'Na.K+ e Energy Gel', dificuldade:'facil',
    objetivo:'Semana 03 · Treinos nas férias. Por quê: em dezembro muita gente viaja e acha que vai "perder tudo". Mostrar como você mantém o movimento leve, sem neura, gera muito salvamento e compartilhamento.',
    roteiro:'5 slides com fotos suas (podem ser do celular). Pouco texto por slide, letra grande. A legenda complementa com a sua experiência.'+FECHO,
    passos:[ passoSug('Slide 1 · capa.', 'foto sua no destino de viagem, de bike/tênis', 'Férias sem parar de treinar (nem de descansar)', '', 'Capa com rosto e texto grande'),
      passoSug('Slide 2 · o lugar.', 'paisagem ou trilha onde você vai treinar', 'Meu treino de férias: [lugar]', '', ''),
      passoSug('Slide 3 · a mala de treino.', 'mala aberta com roupa, tênis, Na.K+ e géis', 'Não fica em casa: Na.K+ e Energy Gel', '', 'Produtos visíveis e com a marca de frente'),
      passoSug('Slide 4 · como você adapta.', 'foto treinando cedo ou no fim do dia', 'Treino mais curto, cedo e sem cobrança', '', ''),
      passoSug('Slide 5 · pergunta.', 'foto descansando / curtindo', 'Você treina nas férias? Comenta 👇', '', 'Termine sempre com pergunta') ] },
  { titulo:'Natal ativo: um treino leve antes da ceia', tipo:'reels', produto:'Na.K+ ou Energy Gel', dificuldade:'facil',
    objetivo:'Semana 04 · Natal, equilíbrio e rotina. Por quê: conteúdo leve e de família, que mostra que treinar não é obrigação. Gera conexão e é ótimo para desejar boas festas à comunidade. Duração: 20 a 30s.',
    roteiro:'Tom leve e afetivo. Pode ser com família, amigos ou o pet. O produto aparece de forma natural (garrafa na bike, gel no bolso), sem fala de venda.'+FECHO,
    passos:[ passoSug('Abertura do dia 24.', 'você saindo de casa com gorro de Natal ou a família junto', 'Dia 24 também é dia de se mexer', 'Antes da ceia, um treininho leve pra começar bem.', ''),
      passoSug('Treino leve + hidratação.', 'trecho do pedal/corrida e uma parada pra beber', 'Calor de dezembro: hidratação em dia', '', 'Mostre o Na.K+ na garrafa'),
      passoSug('Mensagem de boas festas.', 'você ou o grupo falando pra câmera', 'Boas festas! 🎄', 'Que o próximo ano venha com muito treino, saúde e equilíbrio. Boas festas!', 'Legende a fala') ] },
  { titulo:'Minha retrospectiva esportiva de 2026', tipo:'carrossel', produto:'Na.K+ e Energy Gel', dificuldade:'medio', fixada:true,
    objetivo:'Semana 05 · Retrospectiva e novos objetivos. Por quê: fim de ano é o momento em que todo mundo posta retrospectiva; é um dos conteúdos com mais comentários. Mostre conquistas, aprendizados e metas.',
    roteiro:'6 slides com as suas fotos do ano. Seja verdadeiro: dá pra contar também o que não deu certo. O produto entra só no slide da rotina.'+FECHO,
    passos:[ passoSug('Slide 1 · capa.', 'sua melhor foto do ano', 'Meu 2026 em treinos', '', ''),
      passoSug('Slide 2 · momento marcante.', 'foto da prova ou treino mais especial', 'A prova que eu não esqueço: [nome]', '', ''),
      passoSug('Slide 3 · aprendizado.', 'foto sua treinando', 'O que eu aprendi: [ex.: constância > intensidade]', '', 'Uma frase só, curta'),
      passoSug('Slide 4 · a rotina.', 'foto da garrafa com Na.K+ ou do gel no treino', 'O que entrou na minha rotina: hidratação e energia planejadas', '', 'Sem prometer resultado'),
      passoSug('Slide 5 · metas.', 'foto olhando pra frente / estrada', 'Metas pra 2027: [prova, distância...]', '', ''),
      passoSug('Slide 6 · pergunta.', 'foto sua sorrindo', 'E a sua meta pra 2027? Comenta 👇', '', '') ] },
  { titulo:'Stories: caixa de perguntas sobre metas 2027', tipo:'stories', produto:'', dificuldade:'facil',
    objetivo:'Semana 05 · Fechar o ano conversando com a comunidade. Por quê: a caixa de perguntas gera respostas que viram mais stories (conteúdo pronto pra você) e aproxima o público.',
    roteiro:'Poste o story 1 e 2 no mesmo dia. No dia seguinte, responda 3 a 5 perguntas (story 3) e conte a sua meta.'+FECHO,
    passos:[ passoSug('Story 1 · conquista do ano.', 'foto ou vídeo da sua maior conquista', 'Minha maior conquista de 2026 🏆', 'Esse foi o momento do meu ano no esporte.', ''),
      passoSug('Story 2 · caixa de perguntas.', 'selfie ou foto de treino', 'Qual sua meta pra 2027?', '', 'Adesivo "caixa de perguntas"'),
      passoSug('Story 3 · respostas.', 'responda as perguntas com print + sua fala', 'Respondendo vocês', 'Muita gente quer fazer a primeira prova! A minha meta é [meta], e vou me organizar assim…', 'Marque @fourlabnutri se falar da sua rotina com os produtos') ] },
];
