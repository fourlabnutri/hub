// Quadros: kanban interno da equipe. Tudo passa por /api/gestao?m=quadros (servidor). Ver docs/quadros.md.
// Tempo real: depois de gravar, a tela avisa as outras pelo canal "quadros-hub" só com o id do quadro, e elas recarregam.
(async () => {
  const sessao = await GESTAO.entrar('@quadros'); if (!sessao) return;
  const hub = window.supabase.createClient(HUB_CONFIG.SUPABASE_URL, HUB_CONFIG.SUPABASE_ANON_KEY);
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const links = s => esc(s).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
  const cor = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#8a7f78';
  const sv = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const IC = {
    x: sv('<path d="M18 6 6 18M6 6l12 12"/>'), volta: sv('<path d="m15 18-6-6 6-6"/>'), vai: sv('<path d="m9 18 6-6-6-6"/>'), lupa: sv('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'), filtro: sv('<path d="M3 5h18l-7 8v6l-4-2v-4z"/>'),
    cfg: sv('<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'), cx: sv('<rect x="3" y="4" width="18" height="5" rx="1"/><path d="M5 9v11h14V9M10 13h4"/>'), cal: sv('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>'), kb: sv('<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="13" rx="1.5"/>'),
    txt: sv('<path d="M4 6h16M4 12h16M4 18h10"/>'), ck: sv('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/>'), cm: sv('<path d="M4 19.5 5.3 16A8 8 0 1 1 8 18.7z"/>'), clip: sv('<path d="m21 11-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5"/>'),
    lixo: sv('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'), dl: sv('<path d="M12 4v12m-5-5 5 5 5-5M5 20h14"/>'), dup: sv('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>'), link: sv('<path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/>'), hist: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  };
  const PALETA = ['#e96709', '#d24646', '#c8338a', '#7a54d8', '#2b6fc4', '#1fa855', '#d99a00', '#8a7f78'];
  const TZ = 'America/Sao_Paulo', dia = d => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ }), hoje = () => dia(Date.now());
  const dm = d => d.slice(8, 10) + '/' + d.slice(5, 7) + (d.slice(0, 4) === hoje().slice(0, 4) ? '' : '/' + d.slice(2, 4));
  const quando = t => new Date(t).toLocaleString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const tam = n => !n ? '' : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const ext = n => (String(n || '').match(/\.([a-z0-9]{1,6})$/i) || [, 'arq'])[1].toUpperCase();
  const tela = $('#tela');

  function toast(t, e) { const d = document.createElement('div'); d.className = 'toast' + (e ? ' erro' : ''); d.textContent = t; $('#toasts').appendChild(d); setTimeout(() => d.remove(), e ? 5000 : 2600); }
  const LE = new Set(['inicio', 'abrir', 'cartao', 'arquivados', 'upload']);
  async function api(acao, corpo = {}) {
    const { data } = await hub.auth.getSession(); if (!data.session) { location.href = 'login.html'; throw new Error('Sessão expirada.'); }
    let r; try { r = await fetch('/api/gestao?m=quadros', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ acao, ...corpo }) }); }
    catch (e) { throw new Error('Sem conexão. Nada foi salvo.'); }
    const j = await r.json().catch(() => ({ erro: 'Resposta inválida do servidor.' })); if (!r.ok) throw new Error(j.erro || 'Erro ' + r.status);
    if (!LE.has(acao)) avisar();
    return j;
  }
  // roda uma gravação, mostra o erro se falhar e recarrega a tela nos dois casos
  async function grava(acao, corpo, msg) {
    try { const r = await api(acao, corpo); if (msg) toast(msg); await atualizar(); return r; }
    catch (e) { toast(e.message, true); await atualizar().catch(() => {}); return null; }
  }

  // ---------- estado ----------
  let QUADROS = [], PESSOAS = [], EU = null, Q = null, K = null;      // Q = quadro aberto · K = cartão aberto
  let vista = 'quadro', mes = hoje().slice(0, 7), novo = null, editando = false, arr = null, pend = false, mostraFiltro = false, editDesc = false, pedido = 0;
  const F = { t: '', et: new Set(), mb: new Set(), pz: '' };
  const pessoa = i => PESSOAS.find(p => p.id === i);
  const avatar = i => { const p = pessoa(i), n = p ? p.nome : '?'; let h = 0; for (const c of String(i)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return `<span class="av" title="${esc(n)}" style="background:${['#a8480a', '#8a1668', '#1b7a43', '#2b5fa8', '#b03a3a', '#6543b8'][h % 6]}">${esc(n.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase())}</span>`; };
  const listas = () => Q.listas.filter(l => !l.arquivado);
  const daLista = l => Q.cartoes.filter(c => c.lista_id === l).sort((a, b) => a.ordem - b.ordem || (a.id < b.id ? -1 : 1));
  const sitPrazo = c => !c.prazo ? '' : c.concluido ? 'fe' : c.prazo < hoje() ? 'atr' : c.prazo === hoje() ? 'hj' : '';
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function passa(c) {
    if (F.t && !norm(c.titulo).includes(norm(F.t))) return false;
    if (F.et.size && !c.etiquetas.some(e => F.et.has(e))) return false;
    if (F.mb.size && !c.membros.some(m => F.mb.has(m))) return false;
    if (F.pz === 'atr') return sitPrazo(c) === 'atr'; if (F.pz === 'sem') return !c.prazo;
    if (F.pz === '7') return !!c.prazo && !c.concluido && c.prazo >= hoje() && c.prazo <= dia(Date.now() + 7 * 864e5);
    return true;
  }
  const nFiltros = () => F.et.size + F.mb.size + (F.pz ? 1 : 0);

  // ---------- carregar ----------
  const marcaUrl = () => history.replaceState(null, '', Q ? `#q=${Q.quadro.id}${K ? '&c=' + K.cartao.id : ''}` : location.pathname);
  async function inicio() { const r = await api('inicio'); QUADROS = r.quadros; PESSOAS = r.pessoas; EU = r.eu; }
  async function abrirQuadro(id, cid) {
    const n = ++pedido, r = await api('abrir', { id }); if (n !== pedido) return;
    if (!Q || Q.quadro.id !== id) { F.t = ''; F.pz = ''; F.et.clear(); F.mb.clear(); novo = null; }
    Q = r; document.title = `${r.quadro.nome} · Quadros`; marcaUrl(); desenhar(); if (cid) await abrirCartao(cid);
  }
  async function atualizar() {
    if (!Q) { await inicio(); return desenhar(); }
    const id = Q.quadro.id, n = ++pedido, k = K && K.cartao.id;
    const [r, c] = await Promise.all([api('abrir', { id }), k ? api('cartao', { id: k }).catch(() => null) : null]);
    if (n !== pedido || !Q || Q.quadro.id !== id) return;
    Q = r; desenhar();
    if (k && K && K.cartao.id === k) { if (c) { K = c; pintaCartao(); } else { fecharCartao(); toast('Este cartão foi excluído.', true); } }
  }
  function sair() { Q = null; K = null; ++pedido; document.title = 'Quadros · FourLab'; marcaUrl(); atualizar().catch(e => toast(e.message, true)); }

  // ---------- desenhar ----------
  function desenhar() {
    if (arr || editando) { pend = true; return; } pend = false;
    if (!Q) return telaInicio();
    const foco = document.activeElement && document.activeElement.id, sel = foco === 'busca' && $('#busca').selectionStart, rol = {}; $$('.col-l').forEach(x => { rol[x.dataset.l] = x.scrollTop; }); const px = ($('.pista') || {}).scrollLeft || 0;
    const q = Q.quadro, nf = nFiltros();
    tela.innerHTML = `<header class="barra vidro"><button class="ico" type="button" data-a="sair" aria-label="Todos os quadros" title="Todos os quadros">${IC.volta}</button><h1><i style="background:${cor(q.cor)}"></i><span>${esc(q.nome)}</span></h1>
        <label class="busca">${IC.lupa}<input id="busca" type="search" placeholder="Buscar cartão" aria-label="Buscar cartão" value="${esc(F.t)}"></label>
        <button class="pil" type="button" data-a="filtro" aria-expanded="${mostraFiltro}">${IC.filtro}Filtros${nf ? ` (${nf})` : ''}</button>
        <button class="ico" type="button" data-a="vista" title="${vista === 'quadro' ? 'Ver calendário' : 'Ver quadro'}" aria-label="${vista === 'quadro' ? 'Ver calendário' : 'Ver quadro'}">${vista === 'quadro' ? IC.cal : IC.kb}</button>
        <button class="ico" type="button" data-a="arquivo" title="Arquivados" aria-label="Arquivados">${IC.cx}</button><button class="ico" type="button" data-a="config" title="Configurar quadro" aria-label="Configurar quadro">${IC.cfg}</button></header>
      ${mostraFiltro ? `<div class="filtros vidro"><div>${[['atr', 'Atrasados', '#c0392b'], ['7', 'Próximos 7 dias', '#b97f00'], ['sem', 'Sem prazo', '#6d6466']].map(([v, n, c]) => `<button class="ch ${F.pz === v ? 'on' : ''}" type="button" data-fp="${v}" style="--c:${c}" aria-pressed="${F.pz === v}">${n}</button>`).join('')}</div>
        <div>${Q.etiquetas.map(e => `<button class="ch ${F.et.has(e.id) ? 'on' : ''}" type="button" data-fe="${e.id}" style="--c:${cor(e.cor)}" aria-pressed="${F.et.has(e.id)}">${esc(e.nome)}</button>`).join('')}</div>
        <div>${PESSOAS.map(p => `<button class="ch ${F.mb.has(p.id) ? 'on' : ''}" type="button" data-fm="${p.id}" style="--c:#731b58" aria-pressed="${F.mb.has(p.id)}">${esc(p.id === EU.id ? 'Meus cartões' : p.nome)}</button>`).join('')}</div>${nf ? '<button class="pil" type="button" data-a="limpa">Limpar</button>' : ''}</div>` : ''}
      ${vista === 'quadro' ? quadroHtml() : calHtml()}`;
    $$('.col-l').forEach(x => { x.scrollTop = rol[x.dataset.l] || 0; }); if ($('.pista')) $('.pista').scrollLeft = px;
    if (foco === 'busca') { $('#busca').focus(); $('#busca').setSelectionRange(sel, sel); } else if (foco === 'novoT' && $('#novoT')) { const t = $('#novoT'); t.focus(); t.setSelectionRange(t.value.length, t.value.length); }
  }
  function telaInicio() {
    const at = QUADROS.filter(q => !q.arquivado), ar = QUADROS.filter(q => q.arquivado);
    tela.innerHTML = `<header class="barra vidro"><h1><span>Quadros</span></h1><button class="pil ok" type="button" data-a="novoQuadro">+ Novo quadro</button></header>
      <div class="grade">${at.map((q, i) => `<button type="button" class="qd vidro" data-q="${q.id}" style="--c:${cor(q.cor)};animation-delay:${i * 35}ms"><span class="bl"></span><b>${esc(q.nome)}</b></button>`).join('')}
      ${at.length ? '' : '<button type="button" class="qd vidro novo" data-a="novoQuadro">+ Criar o primeiro quadro</button>'}
      ${ar.map(q => `<div class="qd vidro" style="--c:#b8aea8;cursor:default"><b>${esc(q.nome)}</b><small>Arquivado</small><span class="ac"><button class="pil" type="button" data-rq="${q.id}">Restaurar</button><button class="ico m" type="button" data-xq="${q.id}" aria-label="Excluir ${esc(q.nome)}">${IC.lixo}</button></span></div>`).join('')}</div>`;
  }
  function cartaoHtml(c) {
    const et = c.etiquetas.map(i => Q.etiquetas.find(e => e.id === i)).filter(Boolean), pz = sitPrazo(c), url = c.capa && Q.urls[c.capa];
    const meta = [c.prazo ? `<span class="pz ${pz}" title="${{ atr: 'Atrasado', hj: 'Vence hoje', fe: 'Concluído' }[pz] || 'Prazo'}">${IC.hist}${dm(c.prazo)}</span>` : '', c.tem_descricao ? `<span title="Tem descrição">${IC.txt}</span>` : '', c.n_coment ? `<span title="Comentários">${IC.cm}${c.n_coment}</span>` : '', c.n_anexos ? `<span title="Anexos">${IC.clip}${c.n_anexos}</span>` : '',
      c.n_itens ? `<span class="ck ${c.n_feitos === c.n_itens ? 'fe' : ''}" title="Checklist">${IC.ck}${c.n_feitos}/${c.n_itens}</span>` : '', c.membros.length ? `<span class="mb">${c.membros.slice(0, 4).map(avatar).join('')}</span>` : ''].join('');
    return `<article class="card ${c.concluido ? 'feito' : ''}" draggable="true" tabindex="0" role="button" data-c="${c.id}" aria-label="${esc(c.titulo)}">${url ? `<img class="cp" src="${esc(url)}" alt="" loading="lazy" draggable="false">` : c.capa && c.capa[0] === '#' ? `<div class="cp" style="background:${cor(c.capa)}"></div>` : ''}
      <div class="in">${et.length ? `<div class="ets">${et.map(e => `<span class="et" style="background:${cor(e.cor)}">${esc(e.nome)}</span>`).join('')}</div>` : ''}<b>${esc(c.titulo)}</b>${meta ? `<div class="mt">${meta}</div>` : ''}</div></article>`;
  }
  function quadroHtml() {
    const filtrando = F.t || nFiltros();
    return `<div class="pista">${listas().map(l => { const todos = daLista(l.id), v = todos.filter(passa);
      return `<section class="col vidro" data-col="${l.id}" aria-label="${esc(l.nome)}"><div class="col-h" draggable="true"><i style="background:${cor(l.cor)}"></i><button class="nm" type="button" data-nm="${l.id}" title="Renomear">${esc(l.nome)}</button><small>${filtrando ? v.length + '/' : ''}${todos.length}</small><button class="ico m" type="button" data-al="${l.id}" title="Arquivar lista" aria-label="Arquivar lista ${esc(l.nome)}">${IC.cx}</button></div>
        <div class="col-l" data-l="${l.id}">${v.map(cartaoHtml).join('')}</div>
        <div class="col-r">${novo && novo.l === l.id ? `<div class="novo"><textarea id="novoT" maxlength="300" placeholder="Título do cartão" aria-label="Título do cartão">${esc(novo.t)}</textarea><div><button class="pil ok" type="button" data-a="novoOk">Adicionar</button><button class="ico" type="button" data-a="novoX" aria-label="Cancelar">${IC.x}</button></div></div>` : `<button class="mais" type="button" data-nc="${l.id}">+ Adicionar cartão</button>`}</div></section>`; }).join('')}
      <section class="col vidro" style="flex-basis:220px"><button class="mais" type="button" data-a="novaLista" style="padding:14px">+ Adicionar lista</button></section></div>`;
  }
  function calHtml() {
    const [a, m] = mes.split('-').map(Number), ini = new Date(Date.UTC(a, m - 1, 1)), n = new Date(Date.UTC(a, m, 0)).getUTCDate(), sem = ini.getUTCDay(), tot = Math.ceil((sem + n) / 7) * 7, vis = new Set(listas().map(l => l.id));
    const C = Q.cartoes.filter(c => c.prazo && vis.has(c.lista_id) && passa(c));
    return `<div class="cal vidro"><div class="cal-h"><button class="ico" type="button" data-mes="-1" aria-label="Mês anterior">${IC.volta}</button><b>${ini.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' })}</b><button class="ico" type="button" data-mes="1" aria-label="Próximo mês">${IC.vai}</button><button class="pil" type="button" data-mes="0">Hoje</button></div>
      <div class="cal-g">${['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => `<div class="ds" style="align-self:end">${d}</div>`).join('')}${Array.from({ length: tot }, (_, i) => { const d = new Date(Date.UTC(a, m - 1, i - sem + 1)).toISOString().slice(0, 10);
        return `<div class="dia ${d.slice(0, 7) === mes ? '' : 'fora'} ${d === hoje() ? 'hj' : ''}" data-d="${d}"><small>${+d.slice(8)}</small>${C.filter(c => c.prazo === d).map(c => `<button type="button" draggable="true" data-c="${c.id}" class="${c.concluido ? 'feito' : ''}" title="${esc(c.titulo)}" style="--c:${sitPrazo(c) === 'atr' ? '#c0392b' : cor((Q.listas.find(l => l.id === c.lista_id) || {}).cor)}">${esc(c.titulo)}</button>`).join('')}</div>`; }).join('')}</div></div>`;
  }

  // ---------- cliques ----------
  const A = {
    sair, novoQuadro: () => folhaQuadro(), filtro() { mostraFiltro = !mostraFiltro; desenhar(); }, vista() { vista = vista === 'quadro' ? 'calendario' : 'quadro'; desenhar(); }, arquivo: verArquivo, config: configurar,
    limpa() { F.et.clear(); F.mb.clear(); F.pz = ''; desenhar(); }, novoX() { novo = null; desenhar(); }, novoOk: criarCartao,
    novaLista() { const n = prompt('Nome da lista'); if (n && n.trim()) grava('listaCriar', { quadro_id: Q.quadro.id, nome: n, cor: PALETA[Q.listas.length % 8] }); },
  };
  const alterna = (s, v) => { s.has(v) ? s.delete(v) : s.add(v); desenhar(); };
  async function criarCartao() {
    const t = $('#novoT'), titulo = t && t.value.trim(); if (!titulo || t.disabled) return; const l = novo.l; t.disabled = true;
    try { const { cartao } = await api('cartaoCriar', { lista_id: l, titulo }); Q.cartoes.push({ ...cartao, n_itens: 0, n_feitos: 0, n_coment: 0, n_anexos: 0 }); novo = { l, t: '' }; desenhar(); $('#novoT').focus(); const cl = $(`.col-l[data-l="${l}"]`); cl.scrollTop = cl.scrollHeight; }
    catch (e) { t.disabled = false; toast(e.message, true); }
  }
  tela.addEventListener('click', e => {
    const b = e.target.closest('button,[data-c]'); if (!b) return; const d = b.dataset;
    if (d.a) A[d.a]();
    else if (d.c) abrirCartao(d.c);
    else if (d.q) abrirQuadro(d.q).catch(x => toast(x.message, true));
    else if (d.rq) grava('quadroSalvar', { id: d.rq, arquivado: false }, 'Quadro restaurado');
    else if (d.xq) { const q = QUADROS.find(x => x.id === d.xq); if (confirm(`Excluir o quadro "${q.nome}" com todos os cartões e anexos? Não dá para desfazer.`)) grava('quadroExcluir', { id: d.xq }, 'Quadro excluído'); }
    else if (d.fp) { F.pz = F.pz === d.fp ? '' : d.fp; desenhar(); } else if (d.fe) alterna(F.et, d.fe); else if (d.fm) alterna(F.mb, d.fm);
    else if (d.nc) { novo = { l: d.nc, t: '' }; desenhar(); $('#novoT').focus(); }
    else if (d.al) { const l = Q.listas.find(x => x.id === d.al); if (confirm(`Arquivar a lista "${l.nome}"? Os cartões dela saem do quadro e voltam se você restaurar a lista.`)) grava('listaSalvar', { id: d.al, arquivado: true }, 'Lista arquivada'); }
    else if (d.nm) renomearLista(b);
    else if (d.mes) { const [a, m] = mes.split('-').map(Number); mes = d.mes === '0' ? hoje().slice(0, 7) : new Date(Date.UTC(a, m - 1 + +d.mes, 1)).toISOString().slice(0, 7); desenhar(); }
  });
  tela.addEventListener('input', e => { if (e.target.id === 'busca') { F.t = e.target.value; desenhar(); } else if (e.target.id === 'novoT') novo.t = e.target.value; });
  tela.addEventListener('keydown', e => {
    if (e.target.id === 'novoT') { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); criarCartao(); } else if (e.key === 'Escape') A.novoX(); }
    else if (e.target.matches('.card') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrirCartao(e.target.dataset.c); }
  });
  function renomearLista(b) {
    const l = Q.listas.find(x => x.id === b.dataset.nm), i = document.createElement('input'); i.value = l.nome; i.maxLength = 80; i.setAttribute('aria-label', 'Nome da lista'); b.closest('.col-h').draggable = false; b.replaceWith(i); editando = true; i.focus(); i.select();
    let fim = false; const ok = salva => { if (fim) return; fim = true; editando = false; const n = i.value.trim(); if (salva && n && n !== l.nome) { l.nome = n; desenhar(); grava('listaSalvar', { id: l.id, nome: n }); } else desenhar(); };
    i.onblur = () => ok(true); i.onkeydown = e => { if (e.key === 'Enter') ok(true); if (e.key === 'Escape') ok(false); };
  }

  // ---------- arrastar ----------
  const marca = document.createElement('div'); marca.className = 'marca';
  const limpaAlvo = () => { marca.remove(); $$('.alvo').forEach(x => x.classList.remove('alvo')); };
  tela.addEventListener('dragstart', e => {
    const c = e.target.closest('[data-c]'), h = e.target.closest('.col-h'); if (!c && !h) return;
    arr = c ? { tipo: 'cartao', id: c.dataset.c } : { tipo: 'lista', id: h.closest('.col').dataset.col }; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', arr.id); const el = c || h.closest('.col'); setTimeout(() => el.classList.add('arr'));
  });
  tela.addEventListener('dragover', e => {
    if (!arr) return; const p = $('.pista'); if (p) { const r = p.getBoundingClientRect(); if (e.clientX > r.right - 60) p.scrollLeft += 14; else if (e.clientX < r.left + 60) p.scrollLeft -= 14; }
    const d = e.target.closest('.dia'), col = e.target.closest('.col[data-col]');
    if (d && arr.tipo === 'cartao') { e.preventDefault(); limpaAlvo(); d.classList.add('alvo'); return; }
    if (!col) return; e.preventDefault();
    if (arr.tipo === 'lista') { limpaAlvo(); col.classList.add('alvo'); return; }
    $$('.alvo').forEach(x => x.classList.remove('alvo')); const cl = $('.col-l', col), alvo = $$('.card:not(.arr)', cl).find(x => { const r = x.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; }); cl.insertBefore(marca, alvo || null);
    const r = cl.getBoundingClientRect(); if (e.clientY > r.bottom - 40) cl.scrollTop += 10; else if (e.clientY < r.top + 40) cl.scrollTop -= 10;
  });
  tela.addEventListener('dragend', () => { arr = null; limpaAlvo(); $$('.arr').forEach(x => x.classList.remove('arr')); if (pend) desenhar(); });
  tela.addEventListener('drop', e => {
    if (!arr) return; e.preventDefault(); const a = arr, d = e.target.closest('.dia'), col = e.target.closest('.col[data-col]'); arr = null;
    if (d && a.tipo === 'cartao') { limpaAlvo(); const c = Q.cartoes.find(x => x.id === a.id); if (!c || c.prazo === d.dataset.d) return desenhar(); c.prazo = d.dataset.d; desenhar(); return grava('cartaoSalvar', { id: a.id, prazo: d.dataset.d }); }
    if (!col) { limpaAlvo(); return desenhar(); }
    if (a.tipo === 'lista') { limpaAlvo(); const L = listas().map(l => l.id), de = L.indexOf(a.id), pa = L.indexOf(col.dataset.col); if (de === pa) return desenhar(); L.splice(de, 1); L.splice(pa, 0, a.id); return posicionar('listas', Q.listas.find(l => l.id === a.id), L.map(i => Q.listas.find(l => l.id === i))); }
    const prox = marca.isConnected ? marca.nextElementSibling : null, antes = prox && prox.dataset.c !== a.id ? prox.dataset.c : prox && prox.nextElementSibling ? prox.nextElementSibling.dataset.c : null, lid = col.dataset.col; limpaAlvo();
    moverPara(a.id, lid, antes);
  });
  function moverPara(cid, lid, antes) {
    const c = Q.cartoes.find(x => x.id === cid); if (!c) return desenhar(); const L = daLista(lid).filter(x => x.id !== cid), i = antes ? L.findIndex(x => x.id === antes) : -1; L.splice(i < 0 ? L.length : i, 0, c); posicionar('cartoes', c, L, lid);
  }
  // nova posição = meio entre os vizinhos; sem espaço, renumera a lista inteira
  async function posicionar(tipo, x, L, lid) {
    const i = L.indexOf(x), p = L[i - 1], n = L[i + 1], o = p && n ? (p.ordem + n.ordem) / 2 : p ? p.ordem + 1024 : n ? n.ordem - 1024 : 1024, aperto = p && n && n.ordem - p.ordem < 0.01;
    if (aperto) L.forEach((y, k) => { y.ordem = (k + 1) * 1024; }); else x.ordem = o;
    const ordem = x.ordem; if (lid) x.lista_id = lid; else Q.listas.sort((a, b) => a.ordem - b.ordem); desenhar();
    try { if (aperto) await api('renumerar', { tipo, ids: L.map(y => y.id) }); await api(tipo === 'listas' ? 'listaSalvar' : 'cartaoMover', { id: x.id, ordem, lista_id: lid }); }
    catch (e) { toast(e.message, true); atualizar().catch(() => {}); }
  }

  // ---------- folhas ----------
  function folha(titulo, pinta) {
    const antes = document.activeElement, v = document.createElement('div'); v.className = 'veu'; v.innerHTML = `<div class="folha vidro abre" role="dialog" aria-modal="true" aria-label="${esc(titulo)}"><div class="folha-h"><h2>${esc(titulo)}</h2><button class="ico" type="button" data-fx aria-label="Fechar">${IC.x}</button></div><div class="folha-c"></div></div>`;
    document.body.appendChild(v); const fecha = () => { v.remove(); if (antes && antes.isConnected) antes.focus(); }; v.addEventListener('mousedown', e => { if (e.target === v) fecha(); }); v.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); fecha(); } }); $('[data-fx]', v).onclick = fecha; pinta($('.folha-c', v), fecha, v); return v;
  }
  const coresHtml = s => `<div class="cores">${PALETA.map(c => `<button type="button" data-cor="${c}" class="${c === s ? 'on' : ''}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}<input type="color" value="${cor(s)}" aria-label="Outra cor"></div>`;
  const ligaCores = (r, fn) => { $$('[data-cor]', r).forEach(b => b.onclick = () => { $$('[data-cor]', r).forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.cor); }); $('.cores input', r).onchange = e => { $$('[data-cor]', r).forEach(x => x.classList.remove('on')); fn(e.target.value); }; };
  function folhaQuadro() {
    folha('Novo quadro', (r, fecha) => { let c = PALETA[QUADROS.length % 8];
      r.innerHTML = `<form><label class="campo">Nome<input name="n" maxlength="80" required placeholder="Lançamento de janeiro"></label><div class="campo">Cor${coresHtml(c)}</div><div class="err" role="alert"></div><div class="folha-r" style="padding:0"><button class="pil ok" type="submit">Criar quadro</button></div></form>`;
      ligaCores(r, x => { c = x; }); const f = $('form', r); f.n.focus();
      f.onsubmit = async e => { e.preventDefault(); const b = $('[type=submit]', f); b.disabled = true; try { const { quadro } = await api('quadroCriar', { nome: f.n.value, cor: c }); fecha(); await abrirQuadro(quadro.id); } catch (x) { $('.err', r).textContent = x.message; b.disabled = false; } }; });
  }
  function configurar() {
    folha('Configurar quadro', (r, fecha) => {
      const pinta = () => { const q = Q.quadro;
        r.innerHTML = `<label class="campo">Nome do quadro<input id="cn" maxlength="80" value="${esc(q.nome)}"></label><div class="campo" id="cc">Cor${coresHtml(q.cor)}</div>
          <h3 class="s">Listas</h3>${listas().map(l => `<div class="ln"><input type="color" data-lc="${l.id}" value="${cor(l.cor)}" aria-label="Cor de ${esc(l.nome)}"><input class="ent" data-ln="${l.id}" maxlength="80" value="${esc(l.nome)}" aria-label="Nome da lista"></div>`).join('')}
          <h3 class="s">Etiquetas</h3>${Q.etiquetas.map(e => `<div class="ln"><input type="color" data-ec="${e.id}" value="${cor(e.cor)}" aria-label="Cor de ${esc(e.nome)}"><input class="ent" data-en="${e.id}" maxlength="40" value="${esc(e.nome)}" aria-label="Nome da etiqueta"><button class="ico m" type="button" data-ex="${e.id}" aria-label="Excluir ${esc(e.nome)}">${IC.lixo}</button></div>`).join('')}
          <div class="ln"><input type="color" id="nec" value="${PALETA[Q.etiquetas.length % 8]}" aria-label="Cor da nova etiqueta"><input class="ent" id="nen" maxlength="40" placeholder="Nova etiqueta" aria-label="Nova etiqueta"><button class="pil ok" type="button" id="neb">Criar</button></div>
          <div class="folha-r" style="padding:14px 0 0"><button class="pil" type="button" id="aq">${IC.cx}Arquivar quadro</button></div>`;
        const s = async (a, c) => { if (await grava(a, c, 'Salvo')) pinta(); };
        $('#cn', r).onchange = e => s('quadroSalvar', { id: q.id, nome: e.target.value }); ligaCores($('#cc', r), c => s('quadroSalvar', { id: q.id, cor: c }));
        $$('[data-ln]', r).forEach(i => i.onchange = () => s('listaSalvar', { id: i.dataset.ln, nome: i.value })); $$('[data-lc]', r).forEach(i => i.onchange = () => s('listaSalvar', { id: i.dataset.lc, cor: i.value }));
        const et = i => s('etiquetaSalvar', { id: i, nome: $(`[data-en="${i}"]`, r).value, cor: $(`[data-ec="${i}"]`, r).value }); $$('[data-en]', r).forEach(i => i.onchange = () => et(i.dataset.en)); $$('[data-ec]', r).forEach(i => i.onchange = () => et(i.dataset.ec));
        $$('[data-ex]', r).forEach(b => b.onclick = () => { const e = Q.etiquetas.find(x => x.id === b.dataset.ex); if (confirm(`Excluir a etiqueta "${e.nome}"? Ela sai de todos os cartões.`)) { F.et.delete(e.id); s('etiquetaExcluir', { id: e.id }); } });
        const cria = () => { const n = $('#nen', r).value.trim(); if (n) s('etiquetaSalvar', { quadro_id: q.id, nome: n, cor: $('#nec', r).value }); }; $('#neb', r).onclick = cria; $('#nen', r).onkeydown = e => { if (e.key === 'Enter') cria(); };
        $('#aq', r).onclick = async () => { if (!confirm(`Arquivar o quadro "${q.nome}"? Dá para restaurar na tela de quadros.`)) return; try { await api('quadroSalvar', { id: q.id, arquivado: true }); fecha(); sair(); } catch (e) { toast(e.message, true); } }; };
      pinta(); });
  }
  function verArquivo() {
    folha('Arquivados', async r => { r.innerHTML = '<div class="vazio">Carregando…</div>'; const qid = Q.quadro.id;
      const pinta = async () => { let cs; try { cs = (await api('arquivados', { id: qid })).cartoes; } catch (e) { r.innerHTML = `<div class="vazio">${esc(e.message)}</div>`; return; } const ls = Q.listas.filter(l => l.arquivado);
        r.innerHTML = (ls.length ? `<h3 class="s" style="margin-top:0">Listas</h3>${ls.map(l => `<div class="ln"><span class="t">${esc(l.nome)}</span><button class="pil" type="button" data-rl="${l.id}">Restaurar</button></div>`).join('')}` : '') + (cs.length ? `<h3 class="s">Cartões</h3>${cs.map(c => `<div class="ln"><span class="t">${esc(c.titulo)}<small>${esc((Q.listas.find(l => l.id === c.lista_id) || {}).nome || '')}</small></span><button class="pil" type="button" data-rc="${c.id}">Restaurar</button><button class="ico m" type="button" data-xc="${c.id}" aria-label="Excluir ${esc(c.titulo)}">${IC.lixo}</button></div>`).join('')}` : '') || '<div class="vazio">Nada arquivado.</div>';
        $$('[data-rl]', r).forEach(b => b.onclick = async () => { await grava('listaSalvar', { id: b.dataset.rl, arquivado: false }, 'Lista restaurada'); pinta(); }); $$('[data-rc]', r).forEach(b => b.onclick = async () => { await grava('cartaoSalvar', { id: b.dataset.rc, arquivado: false }, 'Cartão restaurado'); pinta(); });
        $$('[data-xc]', r).forEach(b => b.onclick = async () => { if (confirm('Excluir este cartão e os anexos dele? Não dá para desfazer.')) { await grava('cartaoExcluir', { id: b.dataset.xc }, 'Cartão excluído'); pinta(); } }); };
      await pinta(); });
  }

  // ---------- cartão aberto ----------
  let VC = null, voltaFoco = null;
  async function abrirCartao(id) {
    try { const r = await api('cartao', { id }); if (!Q || r.cartao.quadro_id !== Q.quadro.id) return; voltaFoco = id; fecharCartao(); K = r; editDesc = false; } catch (e) { return toast(e.message, true); }
    VC = document.createElement('div'); VC.className = 'veu'; VC.innerHTML = '<div class="folha vidro gr abre" role="dialog" aria-modal="true" aria-label="Cartão" tabindex="-1"></div>'; document.body.appendChild(VC); marcaUrl(); pintaCartao(); VC.firstChild.focus({ preventScroll: true });
    VC.addEventListener('mousedown', e => { if (e.target === VC) tentaFechar(); }); VC.addEventListener('click', cliqueCartao); VC.addEventListener('change', mudaCartao); VC.addEventListener('keydown', teclaCartao);
    VC.addEventListener('input', e => { if (e.target.matches('.tit')) crescer(e.target); }); VC.addEventListener('paste', e => { const f = [...e.clipboardData.files]; if (f.length) { e.preventDefault(); subirTodos(f); } });
    VC.addEventListener('dragover', e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); if (!$('.solta', VC)) VC.firstChild.insertAdjacentHTML('beforeend', '<div class="solta">Solte para anexar</div>'); });
    VC.addEventListener('dragleave', e => { if (!VC || VC.contains(e.relatedTarget)) return; const s = $('.solta', VC); if (s) s.remove(); }); VC.addEventListener('drop', e => { if (!e.dataTransfer.files.length) return; e.preventDefault(); const s = $('.solta', VC); if (s) s.remove(); subirTodos([...e.dataTransfer.files]); });
  }
  const sujo = () => VC && $$('[data-r]', VC).some(x => x.value.trim() !== x.defaultValue.trim());
  function tentaFechar() { const a = document.activeElement; if (a && VC.contains(a) && a.matches('.tit,[data-it]')) a.blur(); if (sujo() && !confirm('Há texto que não foi salvo. Fechar mesmo assim?')) return; fecharCartao(); }
  function fecharCartao() { if (!VC) { K = null; return; } VC.remove(); VC = null; K = null; marcaUrl(); const c = voltaFoco && $(`.card[data-c="${voltaFoco}"]`); if (c) c.focus({ preventScroll: true }); }
  const crescer = t => { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  function pintaCartao() {
    if (!VC || !K) return; const f = VC.firstChild, at = document.activeElement, guarda = {}, rol = ($('.folha-c', f) || {}).scrollTop || 0; let foco = null;
    $$('[data-r],[data-it],.tit', f).forEach(x => { const k = x.dataset.r || x.dataset.it || 'tit'; if (x.value !== x.defaultValue) guarda[k] = x.value; if (x === at) foco = [k, x.selectionStart, x.selectionEnd]; });
    const { cartao: c, checklists, comentarios, anexos, atividades, urls } = K, capa = c.capa && c.capa[0] === '#' ? `<div class="capa cor" style="background:${cor(c.capa)}"></div>` : c.capa && urls[c.capa] ? `<div class="capa"><img src="${esc(urls[c.capa])}" alt=""></div>` : '';
    f.classList.toggle('abre', !f.children.length);
    f.innerHTML = `${capa}<div class="folha-h"><button class="ch ${c.concluido ? 'on' : ''}" type="button" data-k="feito" style="--c:#0f7a3d" aria-pressed="${c.concluido}">${c.concluido ? 'Concluído' : 'Marcar como concluído'}</button>${c.arquivado ? '<b>Arquivado</b>' : ''}<button class="ico" type="button" data-k="fecha" aria-label="Fechar" style="margin-left:auto">${IC.x}</button></div>
      <div class="folha-c"><div class="cz"><div><textarea class="tit" rows="1" maxlength="300" aria-label="Título">${esc(c.titulo)}</textarea>
        <h3 class="s">${IC.txt}Descrição${c.descricao && !editDesc ? '<button class="pil fim" type="button" data-k="desc">Editar</button>' : ''}</h3>
        ${c.descricao && !editDesc ? `<div class="desc">${links(c.descricao)}</div>` : `<textarea class="ent" data-r="desc" rows="4" maxlength="20000" placeholder="Detalhes, referências, links" aria-label="Descrição">${esc(c.descricao || '')}</textarea><div style="display:flex;gap:6px;margin-top:6px"><button class="pil ok" type="button" data-k="descOk">Salvar</button>${editDesc ? '<button class="pil" type="button" data-k="descX">Cancelar</button>' : ''}</div>`}
        ${checklists.map(k => { const n = k.itens.length, d = k.itens.filter(i => i.feito).length, p = n ? Math.round(d / n * 100) : 0;
          return `<h3 class="s">${IC.ck}${esc(k.nome)}<small>${d}/${n}</small><button class="ico m fim" type="button" data-kx="${k.id}" aria-label="Excluir checklist ${esc(k.nome)}">${IC.lixo}</button></h3><div class="prog ${p === 100 ? 'fe' : ''}"><i style="width:${p}%"></i></div>
          ${k.itens.map(i => `<div class="it ${i.feito ? 'fe' : ''}"><input type="checkbox" data-if="${i.id}" ${i.feito ? 'checked' : ''} aria-label="${esc(i.texto)}"><input type="text" data-it="${i.id}" maxlength="500" value="${esc(i.texto)}" aria-label="Editar item"><button class="ico m" type="button" data-ix="${i.id}" aria-label="Excluir item">${IC.x}</button></div>`).join('')}
          <input class="ent" data-r="it-${k.id}" data-ni="${k.id}" maxlength="500" placeholder="Adicionar item e Enter" aria-label="Novo item em ${esc(k.nome)}">`; }).join('')}
        ${anexos.length ? `<h3 class="s">${IC.clip}Anexos</h3>${anexos.map(a => { const img = /^image\//.test(a.mime || ''); return `<div class="ln ax"><button class="mn" type="button" data-av="${a.id}" aria-label="Ver ${esc(a.nome)}">${img && urls[a.path] ? `<img src="${esc(urls[a.path])}" alt="">` : esc(ext(a.nome))}</button><span class="t">${esc(a.nome)}<small>${[tam(a.tamanho), a.criado_por, quando(a.criado_em)].filter(Boolean).map(esc).join(' · ')}</small></span>${img ? `<button class="pil" type="button" data-ac="${esc(a.path)}">${c.capa === a.path ? 'Tirar capa' : 'Capa'}</button>` : ''}<button class="ico m" type="button" data-ad="${a.id}" aria-label="Baixar ${esc(a.nome)}">${IC.dl}</button><button class="ico m" type="button" data-ax="${a.id}" aria-label="Excluir ${esc(a.nome)}">${IC.lixo}</button></div>`; }).join('')}` : ''}
        <h3 class="s">${IC.cm}Comentários</h3><textarea class="ent" data-r="com" rows="2" maxlength="5000" placeholder="Escreva um comentário" aria-label="Comentário"></textarea><button class="pil ok" type="button" data-k="comOk" style="margin-top:6px">Comentar</button>
        ${comentarios.map(m => `<div class="cm">${avatar(m.autor)}<div class="tx"><small><b>${esc(m.autor_nome)}</b> · ${quando(m.criado_em)}</small><p>${links(m.texto)}</p>${m.autor === EU.id ? `<button class="lk" type="button" data-me="${m.id}">Editar</button><button class="lk" type="button" data-mx="${m.id}">Excluir</button>` : ''}</div></div>`).join('')}
        <h3 class="s">${IC.hist}Histórico</h3><div class="hist">${atividades.map(h => `<p><b>${esc(h.autor_nome)}</b> ${esc(h.texto)} · ${quando(h.criado_em)}</p>`).join('')}</div></div>
      <aside class="cz-l"><label class="campo">Lista<select data-s="lista">${Q.listas.filter(l => !l.arquivado || l.id === c.lista_id).map(l => `<option value="${l.id}" ${l.id === c.lista_id ? 'selected' : ''}>${esc(l.nome)}</option>`).join('')}</select></label>
        <div class="grupo"><h4>Responsáveis</h4><div class="fx">${PESSOAS.map(p => `<button class="ch ${c.membros.includes(p.id) ? 'on' : ''}" type="button" data-m="${p.id}" style="--c:#731b58" aria-pressed="${c.membros.includes(p.id)}">${esc(p.nome)}</button>`).join('')}</div></div>
        <div class="grupo"><h4>Etiquetas</h4><div class="fx">${Q.etiquetas.map(e => `<button class="ch ${c.etiquetas.includes(e.id) ? 'on' : ''}" type="button" data-e="${e.id}" style="--c:${cor(e.cor)}" aria-pressed="${c.etiquetas.includes(e.id)}">${esc(e.nome)}</button>`).join('') || '<small>Crie em Configurar quadro.</small>'}</div></div>
        <label class="campo">Início<input type="date" data-s="inicio" value="${c.inicio || ''}"></label><label class="campo">Prazo<input type="date" data-s="prazo" value="${c.prazo || ''}"></label>
        <div class="grupo"><h4>Capa</h4><div class="cores">${PALETA.map(x => `<button type="button" data-cp="${x}" class="${c.capa === x ? 'on' : ''}" style="background:${x}" aria-label="Capa ${x}"></button>`).join('')}</div></div>
        <div class="ac"><button class="pil" type="button" data-k="chk">${IC.ck}Novo checklist</button><button class="pil" type="button" data-k="anexo">${IC.clip}Anexar arquivo</button><button class="pil" type="button" data-k="dup">${IC.dup}Duplicar</button><button class="pil" type="button" data-k="link">${IC.link}Copiar link</button><button class="pil" type="button" data-k="outro">${IC.vai}Mover para outro quadro</button><button class="pil" type="button" data-k="arq">${IC.cx}${c.arquivado ? 'Restaurar' : 'Arquivar'}</button></div></aside></div></div>`;
    $$('[data-r],[data-it],.tit', f).forEach(x => { const k = x.dataset.r || x.dataset.it || 'tit'; if (k in guarda) x.value = guarda[k]; if (foco && foco[0] === k) { x.focus({ preventScroll: true }); try { x.setSelectionRange(foco[1], foco[2]); } catch (e) {} } });
    crescer($('.tit', f)); $('.folha-c', f).scrollTop = rol;
  }
  // mostra a mudança na hora; se a gravação falhar, grava() recarrega e volta ao que está salvo
  function ja(muda) { muda(); ++pedido; const c = Q.cartoes.find(x => x.id === K.cartao.id); if (c) { c.concluido = K.cartao.concluido; c.etiquetas = K.cartao.etiquetas; c.membros = K.cartao.membros; } desenhar(); pintaCartao(); }
  const limpaCampo = k => { const x = $(`[data-r="${k}"]`, VC); if (x) x.value = x.defaultValue; };
  async function cliqueCartao(e) {
    const b = e.target.closest('button'); if (!b || !K) return; const d = b.dataset, id = K.cartao.id, c = K.cartao, v = k => $(`[data-r="${k}"]`, VC).value.trim();
    if (d.k === 'fecha') return tentaFechar();
    if (d.k === 'feito') return ja(() => { c.concluido = !c.concluido; }) || grava('cartaoSalvar', { id, concluido: c.concluido });
    if (d.k === 'desc') { editDesc = true; pintaCartao(); return $('[data-r="desc"]', VC).focus(); }
    if (d.k === 'descX') { limpaCampo('desc'); editDesc = false; return pintaCartao(); }
    if (d.k === 'descOk') { b.disabled = true; try { const r = await api('cartaoSalvar', { id, descricao: v('desc') }); if (!K) return; K.cartao = r.cartao; limpaCampo('desc'); editDesc = false; pintaCartao(); await atualizar(); } catch (x) { b.disabled = false; toast(x.message, true); } return; }
    if (d.k === 'comOk') { const t = v('com'); if (!t) return; b.disabled = true; try { await api('comentar', { cartao_id: id, texto: t }); if (VC) limpaCampo('com'); await atualizar(); } catch (x) { b.disabled = false; toast(x.message, true); } return; }
    if (d.k === 'chk') { const n = prompt('Nome do checklist', 'Checklist'); if (n && n.trim()) { const r = await grava('checklistCriar', { cartao_id: id, nome: n }); const i = r && VC && $(`[data-ni="${r.checklist.id}"]`, VC); if (i) i.focus(); } return; }
    if (d.k === 'anexo') return $('#arq').click();
    if (d.k === 'dup') return grava('cartaoDuplicar', { id }, 'Cartão duplicado');
    if (d.k === 'link') { try { await navigator.clipboard.writeText(location.href); toast('Link copiado'); } catch (x) { prompt('Copie o link', location.href); } return; }
    if (d.k === 'outro') return outroQuadro(c);
    if (d.k === 'arq') { if (c.arquivado) return grava('cartaoSalvar', { id, arquivado: false }, 'Cartão restaurado'); if (sujo() && !confirm('Há texto que não foi salvo. Arquivar mesmo assim?')) return; try { await api('cartaoSalvar', { id, arquivado: true }); fecharCartao(); toast('Cartão arquivado'); await atualizar(); } catch (x) { toast(x.message, true); } return; }
    if (d.m || d.e) { const campo = d.m ? 'membros' : 'etiquetas', val = d.m || d.e, on = !c[campo].includes(val); ja(() => { c[campo] = on ? [...c[campo], val] : c[campo].filter(x => x !== val); }); return grava('cartaoMarcar', { id, campo, valor: val, on }); }
    if (d.cp) return grava('cartaoSalvar', { id, capa: c.capa === d.cp ? null : d.cp });
    if (d.ac) return grava('cartaoSalvar', { id, capa: c.capa === d.ac ? null : d.ac });
    if (d.kx) { if (confirm('Excluir este checklist e os itens?')) grava('checklistExcluir', { id: d.kx }); return; }
    if (d.ix) return grava('itemExcluir', { id: d.ix });
    const an = K.anexos.find(a => a.id === (d.av || d.ad || d.ax)); if (an) { if (d.av) return ver(an); if (d.ad) return baixar(K.urls[an.path], an.nome); if (confirm(`Excluir o anexo "${an.nome}"?`)) grava('anexoExcluir', { id: an.id }, 'Anexo excluído'); return; }
    const cm = K.comentarios.find(m => m.id === (d.me || d.mx)); if (cm) { if (d.mx) { if (confirm('Excluir este comentário?')) grava('comentarioExcluir', { id: cm.id }); return; }
      folha('Editar comentário', (r, fecha) => { r.innerHTML = `<textarea class="ent" rows="5" maxlength="5000" aria-label="Comentário">${esc(cm.texto)}</textarea><div class="folha-r" style="padding:12px 0 0"><button class="pil ok" type="button">Salvar</button></div>`; $('textarea', r).focus(); $('button', r).onclick = async () => { if (await grava('comentarioSalvar', { id: cm.id, texto: $('textarea', r).value }, 'Salvo')) fecha(); }; }); }
  }
  function mudaCartao(e) {
    const t = e.target, id = K && K.cartao.id; if (!id) return;
    if (t.dataset.s === 'lista') grava('cartaoMover', { id, lista_id: t.value }, 'Cartão movido');
    else if (t.dataset.s) grava('cartaoSalvar', { id, [t.dataset.s]: t.value || null });
    else if (t.dataset.if) { ja(() => { K.checklists.forEach(k => k.itens.forEach(i => { if (i.id === t.dataset.if) i.feito = t.checked; })); }); grava('itemSalvar', { id: t.dataset.if, feito: t.checked }); }
    else if (t.dataset.it) { const n = t.value.trim(); if (!n) { t.value = t.defaultValue; return; } t.defaultValue = t.value = n; grava('itemSalvar', { id: t.dataset.it, texto: n }); }
    else if (t.matches('.tit')) { const n = t.value.replace(/\s+/g, ' ').trim(); if (!n) { t.value = t.defaultValue; return; } t.defaultValue = t.value = n; grava('cartaoSalvar', { id, titulo: n }); }
  }
  async function teclaCartao(e) {
    const t = e.target;
    if (e.key === 'Escape') { e.stopPropagation(); return tentaFechar(); }
    if (e.key !== 'Enter' || e.isComposing) return;
    if (t.matches('.tit,[data-it]')) { e.preventDefault(); t.blur(); }
    else if (t.dataset.r === 'com' && (e.metaKey || e.ctrlKey)) $('[data-k="comOk"]', VC).click();
    else if (t.dataset.ni) { e.preventDefault(); const x = t.value.trim(); if (!x) return; t.value = ''; try { await api('itemCriar', { checklist_id: t.dataset.ni, texto: x }); await atualizar(); } catch (er) { const n = VC && $(`[data-ni="${t.dataset.ni}"]`, VC); if (n && !n.value) n.value = x; toast(er.message, true); } }
  }
  function outroQuadro(c) {
    folha('Mover para outro quadro', async (r, fecha) => { r.innerHTML = '<div class="vazio">Carregando…</div>'; try { await inicio(); } catch (e) { r.innerHTML = `<div class="vazio">${esc(e.message)}</div>`; return; }
      const qs = QUADROS.filter(q => !q.arquivado && q.id !== c.quadro_id); if (!qs.length) { r.innerHTML = '<div class="vazio">Não há outro quadro.</div>'; return; }
      r.innerHTML = `<label class="campo">Quadro<select id="oq">${qs.map(q => `<option value="${q.id}">${esc(q.nome)}</option>`).join('')}</select></label><label class="campo">Lista<select id="ol"></select></label><p style="font-size:12.5px">As etiquetas são de cada quadro e não vão junto.</p><div class="folha-r" style="padding:12px 0 0"><button class="pil ok" type="button" id="ob" disabled>Mover</button></div>`;
      const ls = async () => { const b = $('#ob', r), v = $('#oq', r).value; b.disabled = true; try { const d = await api('abrir', { id: v }); if ($('#oq', r).value !== v) return; const L = d.listas.filter(l => !l.arquivado); $('#ol', r).innerHTML = L.map(l => `<option value="${l.id}">${esc(l.nome)}</option>`).join(''); b.disabled = !L.length; } catch (e) { toast(e.message, true); } }; $('#oq', r).onchange = ls; ls();
      $('#ob', r).onclick = async () => { const dest = $('#oq', r).value; try { await api('cartaoMover', { id: c.id, lista_id: $('#ol', r).value }); avisar(dest); fecha(); fecharCartao(); toast('Cartão movido'); await atualizar(); } catch (e) { toast(e.message, true); } }; });
  }

  // ---------- anexos ----------
  $('#arq').onchange = e => { const f = [...e.target.files]; e.target.value = ''; subirTodos(f); };
  async function subirTodos(fs) {
    if (!K) return; const id = K.cartao.id; let n = 0;
    for (const f of fs) { toast(`Enviando ${f.name}…`);
      try { const up = await api('upload', { cartao_id: id, nome: f.name, tamanho: f.size }), r = await hub.storage.from('quadros-anexos').uploadToSignedUrl(up.path, up.token, f, { contentType: f.type || 'application/octet-stream' }); if (r.error) throw new Error('Falha ao subir o arquivo.'); await api('anexar', { cartao_id: id, path: up.path, nome: f.name, mime: f.type, tamanho: f.size }); n++; }
      catch (e) { toast(`${f.name}: ${e.message}`, true); } }
    if (n) { toast(n > 1 ? `${n} arquivos anexados` : 'Arquivo anexado'); await atualizar().catch(e => toast(e.message, true)); }
  }
  async function baixar(url, nome) {
    if (!url) return toast('Não foi possível abrir o arquivo.', true);
    try { const r = await fetch(url); if (!r.ok) throw 0; const u = URL.createObjectURL(await r.blob()), a = document.createElement('a'); a.href = u; a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5e3); } catch (e) { window.open(url, '_blank', 'noopener'); }
  }
  function ver(a) {
    const url = K.urls[a.path]; if (!url) return toast('Não foi possível abrir o arquivo.', true); const u = esc(url), m = a.mime || '';
    const d = document.createElement('div'); d.className = 'luz'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', a.nome);
    d.innerHTML = `<div class="luz-h"><b>${esc(a.nome)}</b><button class="pil ok" type="button" data-b>${IC.dl}Baixar</button><button class="ico" type="button" data-x aria-label="Fechar">${IC.x}</button></div><div class="luz-c">${/^image\//.test(m) ? `<img src="${u}" alt="">` : /^video\//.test(m) ? `<video src="${u}" controls autoplay playsinline></video>` : /^audio\//.test(m) ? `<audio src="${u}" controls></audio>` : m === 'application/pdf' ? `<iframe src="${u}" title="${esc(a.nome)}"></iframe>` : 'Este tipo de arquivo não tem prévia.'}</div>`;
    const antes = document.activeElement, fecha = () => { d.remove(); if (antes && antes.isConnected) antes.focus(); }; d.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); fecha(); } }; d.onclick = e => { if (e.target.closest('[data-b]')) baixar(url, a.nome); else if (e.target.closest('[data-x]') || e.target.matches('.luz-c')) fecha(); }; document.body.appendChild(d); $('[data-b]', d).focus();
  }

  // ---------- tempo real ----------
  let tR, pronto = false; const recarga = () => { clearTimeout(tR); tR = setTimeout(() => atualizar().catch(() => {}), 350); };
  const canal = hub.channel('quadros-hub').on('broadcast', { event: 'mudou' }, ({ payload }) => { if (!Q || (payload && payload.q === Q.quadro.id)) recarga(); }).subscribe(s => { if (s === 'SUBSCRIBED') { if (pronto) recarga(); pronto = true; } });
  function avisar(q) { try { canal.send({ type: 'broadcast', event: 'mudou', payload: { q: q || (Q && Q.quadro.id) || null } }); } catch (e) {} }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) recarga(); });

  try { await inicio(); const h = new URLSearchParams(location.hash.slice(1)); if (h.get('q')) { try { await abrirQuadro(h.get('q'), h.get('c')); } catch (e) { toast(e.message, true); Q = null; marcaUrl(); desenhar(); } } else desenhar(); }
  catch (e) { tela.innerHTML = `<div class="vazio">${esc(e.message)}</div>`; }
})();
