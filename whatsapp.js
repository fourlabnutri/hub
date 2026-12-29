// Caixa de entrada do WhatsApp (schema "whatsapp_hub" do Supabase do Hub). Ver docs/whatsapp-hub.md.
// Leitura e tempo real: direto no Supabase com a sessão do usuário (só SELECT). Escrita e arquivos: /api/whatsapp (chave service no servidor).

// Usadas só se a tabela whatsapp.respostas_rapidas ainda não existir (SQL 016). Com a tabela, edite pela tela (botão ⚡).
const RAPIDAS_PADRAO = [
  { atalho: 'entrega', titulo: 'Verificando entrega', texto: 'Olá! Já estamos verificando com a transportadora o que aconteceu com o seu pedido. Assim que tivermos retorno, avisamos por aqui.' },
  { atalho: 'boleto', titulo: '2ª via do boleto', texto: 'Olá! Segue o link da 2ª via do boleto: ' },
  { atalho: 'caminho', titulo: 'Pedido a caminho', texto: 'Seu pedido já está a caminho. Você pode acompanhar pelo código de rastreio que enviamos.' },
  { atalho: 'pago', titulo: 'Pagamento confirmado', texto: 'Recebemos a confirmação do pagamento, obrigado! Qualquer dúvida, é só chamar.' },
  { atalho: 'fim', titulo: 'Encerrar atendimento', texto: 'Ficamos à disposição. Obrigado pelo contato!' },
];

(async () => {
  const sessao = typeof GESTAO !== 'undefined' ? await GESTAO.entrar('@whatsapp') : null;
  if (typeof GESTAO !== 'undefined' && !sessao) return;
  const EMAIL = sessao && sessao.user ? sessao.user.email : '';
  const hub = window.supabase.createClient(HUB_CONFIG.SUPABASE_URL, HUB_CONFIG.SUPABASE_ANON_KEY);
  const db = hub.schema('whatsapp_hub');
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const token = async () => (await hub.auth.getSession()).data.session.access_token;
  async function api(acao, corpo = {}) {
    const r = await fetch('/api/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await token() }, body: JSON.stringify({ acao, ...corpo }) });
    const j = await r.json().catch(() => ({ erro: 'resposta inválida' })); if (!r.ok) throw new Error(j.erro || 'erro ' + r.status); return j;
  }
  const falhaDb = e => /schema|whatsapp/i.test(e.message || '') ? 'O schema "whatsapp_hub" não está liberado na API do Supabase (Project Settings › API › Exposed schemas).' : (e.message || 'Falha ao ler o banco.');

  // ---------- ícones ----------
  const sv = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const IC = {
    mic: sv('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
    env: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3.4 20.4 21 12 3.4 3.6l-.1 6.5L15 12l-11.7 1.9z"/></svg>',
    clipe: sv('<path d="m21 11-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5"/>'),
    raio: sv('<path d="M13 3 4 14h7l-1 7 9-11h-7z"/>'),
    foto: sv('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>'),
    doc: sv('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
    volta: sv('<path d="m15 18-6-6 6-6"/>', 2.4), baixo: sv('<path d="m6 9 6 6 6-6"/>', 2.4), x: sv('<path d="M18 6 6 18M6 6l12 12"/>', 2.2),
    ok: sv('<path d="M20 6 9 17l-5-5"/>', 2.6), reab: sv('<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>'), dl: sv('<path d="M12 4v12m-5-5 5 5 5-5M5 20h14"/>'),
    som: sv('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>'), mudo: sv('<path d="M11 5 6 9H3v6h3l5 4z"/><path d="m22 9-6 6M16 9l6 6"/>'),
    aviso: sv('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'),
    robo: sv('<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M9 14h.01M15 14h.01"/>'), relogio: sv('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
    play: '<svg viewBox="0 0 48 48" width="54" height="54"><circle cx="24" cy="24" r="23" fill="rgba(0,0,0,.45)"/><path d="M19 15v18l15-9z" fill="#fff"/></svg>',
    cima: sv('<path d="m15 18-6-6 6-6"/>', 2.4), tag: sv('<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/>'),
    lapis: sv('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'), lixo: sv('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  };
  const TK1 = '<svg class="tk" viewBox="0 0 16 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m1.5 5.8 3.2 3.2L11 2"/></svg>';
  const TK2 = c => `<svg class="tk ${c}" viewBox="0 0 16 11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="m1 5.8 3.2 3.2L10.5 2M7.6 8.4l.6.6L14.5 2"/></svg>`;

  // ---------- formatação ----------
  const TZ = 'America/Sao_Paulo';
  const diaDe = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ });
  const hm = iso => new Date(iso).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  const hoje = () => diaDe(Date.now()), ontem = () => diaDe(Date.now() - 864e5);
  const quando = iso => !iso ? '' : diaDe(iso) === hoje() ? hm(iso) : diaDe(iso) === ontem() ? 'Ontem' : new Date(iso).toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit' });
  const rotDia = d => d === hoje() ? 'Hoje' : d === ontem() ? 'Ontem' : new Date(d + 'T12:00:00Z').toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
  const fmtFone = t => { const d = String(t || ''); const m = d.match(/^55(\d{2})(\d{4,5})(\d{4})$/); return m ? `+55 (${m[1]}) ${m[2]}-${m[3]}` : d; };
  const nomeDe = c => (c && c.nome) || fmtFone(c && c.telefone);
  const ini = c => ((c && c.nome) || '').split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || '#';
  const CORES = [['#f6a15b', '#e96709'], ['#c86aa8', '#8a1668'], ['#5fc28a', '#1fa855'], ['#6aa8e8', '#2b6fc4'], ['#f08a8a', '#d24646'], ['#b59cf0', '#7a54d8'], ['#f2c14e', '#d99a00']];
  const avatar = (c, cls = '') => { let h = 0; for (const ch of String(c && c.telefone)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const [a, b] = CORES[h % CORES.length];
    return `<span class="av ${cls}" aria-hidden="true" style="background:linear-gradient(135deg,${a},${b})">${esc(ini(c))}</span>`; };
  const tam = n => !n ? '' : n < 1048576 ? Math.max(1, Math.round(n / 1024)) + ' KB' : (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const MIDIA = { image: 'Foto', video: 'Vídeo', audio: 'Áudio', voice: 'Áudio', document: 'Documento', sticker: 'Figurinha', location: 'Localização', contacts: 'Contato' };
  const COR_EXT = { pdf: '#e2463f', doc: '#2b6fc4', docx: '#2b6fc4', xls: '#1f8f4e', xlsx: '#1f8f4e', csv: '#1f8f4e', zip: '#8a7f78', ppt: '#e9850c', pptx: '#e9850c' };
  const extDe = n => (String(n || '').match(/\.([a-z0-9]{1,6})$/i) || [, 'arq'])[1].toLowerCase();

  // ---------- avisos (toast) ----------
  function toast(txt, erro) {
    const t = document.createElement('div'); t.className = 'toast vidro' + (erro ? ' erro' : ''); t.innerHTML = `<i>${erro ? '!' : IC.ok}</i>${esc(txt)}`;
    $('#toasts').appendChild(t); setTimeout(() => t.remove(), 3300);
  }

  // ---------- estado ----------
  const CONV = new Map();
  let fil = 'ag', busca = '', atual = null, MSG = [], temMaisMsg = false, temMaisConv = false, nAg = 0, carregandoAnt = false;
  let som = localStorage.getItem('wa-som') !== '0', RAP = RAPIDAS_PADRAO.slice(), rapNoBanco = false;
  let ETAPAS = [], ETIQ = [], crmOk = false, vista = 'lista', MODELOS = [], modOk = false;
  const CE = new Map(), fEt = new Set();    // CE: telefone -> Set(etiqueta_id) · fEt: etiquetas filtradas
  const cor = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#8a7f78';
  const etapaDe = c => ETAPAS.find(e => e.id === c.etapa_id) || ETAPAS.find(e => e.padrao) || ETAPAS[0];
  const etsDe = tel => [...(CE.get(tel) || [])].map(id => ETIQ.find(e => e.id === id)).filter(Boolean);
  const chipsEt = tel => etsDe(tel).map(e => `<span class="et" style="background:${cor(e.cor)}">${esc(e.nome)}</span>`).join('');
  const passaEt = c => !fEt.size || [...fEt].some(id => (CE.get(c.telefone) || new Set()).has(id));
  const naFila = c => !c.atendido;
  const ordem = (a, b) => (naFila(b) - naFila(a)) || String(b.ultima_msg_em || '').localeCompare(String(a.ultima_msg_em || ''));

  // ---------- respostas rápidas ----------
  async function carregarRapidas() {
    const r = await db.from('respostas_rapidas').select('*').eq('ativo', true).order('ordem').order('atalho');
    if (!r.error) { RAP = r.data; rapNoBanco = true; }
  }

  async function carregarModelos() {
    const r = await db.from('modelos').select('*').order('titulo');
    modOk = !r.error; MODELOS = r.error ? [] : r.data;
  }
  const nVars = m => m ? Math.max(0, ...[...m.texto.matchAll(/\{\{(\d+)\}\}/g)].map(x => +x[1])) : 0;

  // ---------- chamar contato (rodapé da lista) ----------
  let sugL = [], sugSel = 0, tSug;
  const digitos = t => String(t || '').replace(/\D/g, '');
  function fecharSug() { $('#sug').hidden = true; sugL = []; }
  async function sugerir() {
    const t = $('#qc').value.trim(); if (!t) return fecharSug();
    const dig = digitos(t), limpo = t.replace(/[,()%*\\]/g, ' ');
    let L = [...CONV.values()].filter(c => (c.nome || '').toLowerCase().includes(t.toLowerCase()) || (dig.length >= 3 && c.telefone.includes(dig)));
    if (L.length < 8) { const r = await db.from('conversas').select('*').or(`nome.ilike.%${limpo}%` + (dig.length >= 3 ? `,telefone.ilike.%${dig}%` : '')).limit(8);
      if (!r.error) r.data.forEach(c => { if (!L.some(x => x.telefone === c.telefone)) L.push(c); }); }
    if ($('#qc').value.trim() !== t) return;
    sugL = L.slice(0, 8).map(c => ({ c }));
    if (dig.length >= 10 && !L.some(c => c.telefone.endsWith(dig))) sugL.unshift({ novo: dig.length <= 11 ? '55' + dig : dig });
    sugL.push({ abrir: true }); sugSel = 0;
    $('#sug').innerHTML = sugL.map((x, i) => x.c ? `<button type="button" role="option" data-i="${i}" class="${i ? '' : 'sel'}">${avatar(x.c, 's')}<span class="n"><b>${esc(nomeDe(x.c))}</b><small>${esc(fmtFone(x.c.telefone))}${janela(x.c) > 0 ? ' · dentro das 24h' : ''}</small></span></button>`
      : x.novo ? `<button type="button" role="option" data-i="${i}" class="${i ? '' : 'sel'}"><span class="novo-c">${IC.env}</span><span class="n"><b>Chamar ${esc(fmtFone(x.novo))}</b><small>Novo contato · com modelo da Meta</small></span></button>`
      : `<button type="button" role="option" data-i="${i}" class="${i ? '' : 'sel'}"><span class="novo-c" style="background:var(--ink)">+</span><span class="n"><b>Nova conversa</b><small>Digitar telefone e escolher o modelo</small></span></button>`).join('');
    $('#sug').hidden = false;
  }
  function usarSug(x) {
    if (!x) return; const t = $('#qc').value.trim(); fecharSug(); $('#qc').value = '';
    if (x.c) { if (vista === 'quadro') setVista('lista'); CONV.has(x.c.telefone) || CONV.set(x.c.telefone, x.c); abrir(x.c.telefone); }
    else novaConversa(x.novo ? { telefone: x.novo } : digitos(t).length >= 8 ? { telefone: digitos(t) } : { nome: t });
  }
  $('#qc').oninput = () => { clearTimeout(tSug); tSug = setTimeout(sugerir, 200); };
  $('#qc').onkeydown = e => {
    if (e.key === 'Escape') return fecharSug();
    if (e.key === 'Enter') { e.preventDefault(); if (sugL.length) usarSug(sugL[sugSel]); else novaConversa(digitos($('#qc').value).length >= 8 ? { telefone: digitos($('#qc').value) } : {}); return; }
    if (!sugL.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return; e.preventDefault();
    sugSel = (sugSel + (e.key === 'ArrowDown' ? 1 : -1) + sugL.length) % sugL.length;
    $('#sug').querySelectorAll('[data-i]').forEach((b, i) => b.classList.toggle('sel', i === sugSel));
  };
  $('#sug').onmousedown = e => e.preventDefault();
  $('#sug').onclick = e => { const b = e.target.closest('[data-i]'); if (b) usarSug(sugL[+b.dataset.i]); };
  $('#qc').onblur = () => setTimeout(fecharSug, 150);
  $('#nova').onclick = () => { const t = $('#qc').value.trim(); fecharSug(); $('#qc').value = ''; novaConversa(digitos(t).length >= 8 ? { telefone: digitos(t) } : t ? { nome: t } : {}); };

  // nova conversa / modelo fora das 24h
  function novaConversa(pre = {}) {
    const v = document.createElement('div'); v.className = 'veu'; document.body.appendChild(v);
    let mid = MODELOS[0] && MODELOS[0].id, vals = [];
    const mod = () => MODELOS.find(m => m.id === mid);
    const corpo = () => { const m = mod(); return m ? esc(m.texto).replace(/\{\{(\d+)\}\}/g, (_, i) => vals[i - 1] ? `<b>${esc(vals[i - 1])}</b>` : `<span style="color:var(--orange);font-weight:800">{{${i}}}</span>`) : ''; };
    const prev = () => { const m = mod(); return m ? `<small class="av-m">Prévia</small><div class="b out tpl"><span class="tg">${IC.robo}Modelo · ${esc(m.nome)}</span>${corpo()}<span class="mt">agora</span></div>` : ''; };
    const pinta = () => {
      const m = mod(), n = nVars(m), c = pre.fixo ? CONV.get(pre.telefone) : null;
      v.innerHTML = `<div class="folha vidro" role="dialog" aria-label="Nova conversa"><div class="folha-h"><h2>${pre.fixo ? 'Enviar modelo para ' + esc(nomeDe(c || pre)) : 'Nova conversa'}</h2><button class="ico" type="button" id="fx" aria-label="Fechar">${IC.x}</button></div>
        <div class="folha-c">${!modOk ? `<div class="jan fora">${IC.aviso}Rode o SQL 018 no Supabase do Hub para usar os modelos.</div>`
          : !MODELOS.length ? `<div class="jan fora">${IC.aviso}Nenhum modelo cadastrado. Cadastre os modelos aprovados na Meta em Configurar.</div>` : ''}
          ${pre.fixo ? '' : `<label class="campo">Telefone (com DDD)<input id="nt" inputmode="tel" placeholder="(11) 99999-0000" value="${esc(pre.telefone ? fmtFone(pre.telefone) : '')}"></label>
          <label class="campo">Nome do cliente<input id="nn" maxlength="80" placeholder="Opcional" value="${esc(pre.nome || '')}"></label>`}
          ${MODELOS.length ? `<label class="campo">Modelo aprovado<select id="nm">${MODELOS.map(x => `<option value="${x.id}" ${x.id === mid ? 'selected' : ''}>${esc(x.titulo)}</option>`).join('')}</select></label>
          ${n ? `<div class="vars">${Array.from({ length: n }, (_, i) => `<label class="campo">Campo {{${i + 1}}}<input data-v="${i}" maxlength="300" value="${esc(vals[i] || '')}"></label>`).join('')}</div>` : ''}
          <div class="prev-b" id="pv">${prev()}</div>` : ''}
          <div class="err" id="nerr" hidden></div></div>
        <div class="folha-r"><button class="pil" type="button" id="nc">Cancelar</button>${MODELOS.length ? `<button class="pil ok" type="button" id="ne">${IC.env.replace('<svg', '<svg width="16"')}Enviar modelo</button>` : `<button class="pil ok" type="button" id="ncfg">Cadastrar modelo</button>`}</div></div>`;
      const fecha = () => v.remove();
      $('#fx').onclick = $('#nc').onclick = fecha; v.onclick = e => { if (e.target === v) fecha(); };
      const cf = $('#ncfg'); if (cf) cf.onclick = () => { fecha(); configurar('modelos'); };
      const nm = $('#nm'); if (nm) nm.onchange = () => { mid = +nm.value; vals = []; pinta(); };
      v.querySelectorAll('[data-v]').forEach(i => i.oninput = () => { vals[+i.dataset.v] = i.value; $('#pv').innerHTML = prev(); });
      const ne = $('#ne'); if (ne) ne.onclick = async () => {
        const tel = pre.fixo ? pre.telefone : digitos($('#nt').value), nome = pre.fixo ? '' : $('#nn').value.trim(), err = $('#nerr');
        ne.disabled = true; err.hidden = true;
        try {
          const { mensagem, telefone } = await api('modelo', { telefone: tel, nome, modelo_id: mid, params: vals.slice(0, nVars(mod())) });
          fecha(); toast('Modelo enviado');
          if (!CONV.has(telefone)) CONV.set(telefone, { telefone, nome: nome || null, atendido: true, atendente: EMAIL, nao_lidas: 0, ultimo_texto: mensagem.texto, ultima_msg_em: mensagem.criado_em });
          if (vista === 'quadro') setVista('lista');
          if (atual === telefone) { if (!MSG.some(x => x.id === mensagem.id)) { MSG.push(mensagem); acrescentar(mensagem); } } else abrir(telefone);
          desenharLista();
        } catch (e) { err.textContent = e.message; err.hidden = false; ne.disabled = false; }
      };
      setTimeout(() => { const f = $('#nt') && !$('#nt').value ? $('#nt') : v.querySelector('[data-v]'); if (f) f.focus(); }, 60);
    };
    pinta();
  }

  async function carregarCrm() {
    const [a, b, c] = await Promise.all([db.from('etapas').select('*').order('ordem').order('id'), db.from('etiquetas').select('*').order('nome'), db.from('conversa_etiquetas').select('telefone,etiqueta_id')]);
    crmOk = !a.error; ETAPAS = a.error ? [] : a.data; ETIQ = b.error ? [] : b.data;
    CE.clear(); if (!c.error) c.data.forEach(x => { if (!CE.has(x.telefone)) CE.set(x.telefone, new Set()); CE.get(x.telefone).add(x.etiqueta_id); });
    [...fEt].forEach(id => { if (!ETIQ.some(e => e.id === id)) fEt.delete(id); });
    desenharEts(); desenharLista(); desenharContexto();
  }
  function desenharEts() {
    const el = $('#ets'); el.hidden = !ETIQ.length;
    el.innerHTML = ETIQ.map(e => `<button type="button" data-e="${e.id}" class="${fEt.has(e.id) ? 'on' : ''}" style="--c:${cor(e.cor)}" aria-pressed="${fEt.has(e.id)}">${esc(e.nome)}</button>`).join('');
  }
  $('#ets').onclick = e => { const b = e.target.closest('[data-e]'); if (!b) return; const id = +b.dataset.e; fEt.has(id) ? fEt.delete(id) : fEt.add(id); desenharEts(); desenharLista(true); };

  // ---------- lista ----------
  const PAG = 100;
  function consultaConversas() {
    let q = db.from('conversas').select('*').order('atendido', { ascending: true }).order('ultima_msg_em', { ascending: false, nullsFirst: false });
    const t = busca.replace(/[,()%*\\]/g, ' ').trim(), dig = t.replace(/\D/g, '');
    if (t) q = q.or(`nome.ilike.%${t}%` + (dig.length >= 3 ? `,telefone.ilike.%${dig}%` : ''));
    return q;
  }
  async function carregarConversas(mais) {
    const de = mais ? CONV.size : 0, r = await consultaConversas().range(de, de + PAG - 1);
    if (r.error) { $('#lista').innerHTML = `<div class="vazio">${IC.aviso}${esc(falhaDb(r.error))}</div>`; return; }
    if (!mais) CONV.clear();
    r.data.forEach(c => CONV.set(c.telefone, c)); temMaisConv = r.data.length === PAG;
    desenharLista(true);
  }
  async function contarAguardando() {
    const r = await db.from('conversas').select('telefone', { count: 'exact', head: true }).eq('atendido', false);
    if (!r.error) { nAg = r.count || 0; mostrarContador(); }
  }
  let piscando = null;
  function mostrarContador() {
    $('#nAg').textContent = nAg; $('#nAg').hidden = !nAg;
    if (!piscando) document.title = (nAg ? `(${nAg}) ` : '') + 'WPP • Logística e Pagamento · FourLab';
    const a = document.querySelector('.nav-btn[href="whatsapp.html"] .label');
    if (a) { let s = a.querySelector('.ag'); if (!s) { s = document.createElement('span'); s.className = 'ag'; s.style.marginLeft = '6px'; a.appendChild(s); } s.textContent = nAg; s.hidden = !nAg; }
  }
  const previa = c => { const t = c.ultimo_texto || ''; const m = t.match(/^\[(imagem|image|vídeo|video|áudio|audio|documento|document)\]/i);
    return m ? `${/ima/i.test(m[1]) ? IC.foto : IC.doc}<em>${esc(t.replace(m[0], '').trim() || ({ imagem: 'Foto', image: 'Foto' }[m[1].toLowerCase()] || m[1][0].toUpperCase() + m[1].slice(1)))}</em>` : `<em>${esc(t)}</em>`; };
  function desenharLista(anima) {
    const L = [...CONV.values()].filter(c => (fil === 'todas' || naFila(c)) && passaEt(c)).sort(ordem);
    $('#lista').innerHTML = L.length ? L.map((c, i) => `<button type="button" class="cv ${c.telefone === atual ? 'on' : ''} ${c.nao_lidas ? 'nl' : ''}" data-t="${esc(c.telefone)}" style="${anima ? `animation-delay:${Math.min(i, 12) * 25}ms` : 'animation:none'}">
        ${avatar(c)}<span class="n"><b>${esc(nomeDe(c))}</b><span>${previa(c)}</span>${etsDe(c.telefone).length ? `<span class="ets-l">${chipsEt(c.telefone)}</span>` : ''}</span>
        <span class="r"><small>${quando(c.ultima_msg_em)}</small><span style="display:flex;gap:5px;align-items:center">${naFila(c) ? '<span class="ag">Aguardando</span>' : ''}${c.nao_lidas ? `<span class="nl-b" aria-label="${c.nao_lidas} não lidas">${c.nao_lidas}</span>` : ''}</span></span></button>`).join('')
      + (temMaisConv ? '<button type="button" class="mais" id="maisConv">Carregar mais conversas</button>' : '')
      : `<div class="vazio">${IC.ok}${busca ? 'Nada encontrado.' : fEt.size ? 'Nenhum cliente com essa etiqueta.' : fil === 'ag' ? 'Ninguém aguardando. Tudo em dia!' : 'Nenhuma conversa ainda.'}</div>`;
    const m = $('#maisConv'); if (m) m.onclick = () => carregarConversas(true);
    desenharQuadro();
  }
  $('#lista').addEventListener('click', e => { const b = e.target.closest('.cv'); if (b) abrir(b.dataset.t); });
  document.querySelectorAll('#fl button').forEach((b, i) => b.onclick = () => { fil = b.dataset.f; $('#fl').classList.toggle('b2', i === 1); document.querySelectorAll('#fl button').forEach(x => x.classList.toggle('on', x === b)); desenharLista(true); });
  let tBusca; $('#q').oninput = e => { clearTimeout(tBusca); tBusca = setTimeout(() => { busca = e.target.value; carregarConversas(); }, 250); };

  // ---------- quadro do CRM ----------
  function desenharQuadro() {
    const q = $('#quadro'); if (vista !== 'quadro') return;
    if (!ETAPAS.length) { q.innerHTML = `<div class="vazio">${IC.aviso}${crmOk ? 'Nenhuma coluna. Crie em Configurar › Colunas do CRM.' : 'Rode o SQL 017 no Supabase do Hub para ativar o quadro.'}</div>`; return; }
    const L = [...CONV.values()].filter(passaEt).sort(ordem), x = q.scrollLeft;
    q.innerHTML = ETAPAS.map((e, k) => { const cs = L.filter(c => etapaDe(c) === e);
      return `<div class="col" data-etapa="${e.id}" style="animation-delay:${k * 40}ms"><div class="col-h"><i style="background:${cor(e.cor)}"></i><span>${esc(e.nome)}</span><small>${cs.length}</small></div>
        <div class="col-l">${cs.map(c => `<div class="card" draggable="true" data-t="${esc(c.telefone)}" tabindex="0" role="button" aria-label="Abrir conversa com ${esc(nomeDe(c))}">${avatar(c, 's')}<div class="n"><b>${esc(nomeDe(c))}</b><span>${previa(c)}</span></div>
          <div class="r">${quando(c.ultima_msg_em)}${c.nao_lidas ? `<span class="nl-b">${c.nao_lidas}</span>` : ''}</div><div class="cd-e">${naFila(c) ? '<span class="ag">Aguardando</span>' : ''}${chipsEt(c.telefone)}</div></div>`).join('') || '<div class="col-v">Arraste um cliente para cá</div>'}</div></div>`; }).join('')
      + `<button class="col-mais" type="button" id="qCfg">${IC.lapis}Editar colunas</button>`;
    q.scrollLeft = x; $('#qCfg').onclick = () => configurar('etapas');
  }
  let arrasta = null;
  const Q = $('#quadro');
  Q.addEventListener('dragstart', e => { const c = e.target.closest('.card'); if (!c) return; arrasta = c.dataset.t; c.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', arrasta); });
  Q.addEventListener('dragend', () => { arrasta = null; Q.querySelectorAll('.drag,.over').forEach(x => x.classList.remove('drag', 'over')); });
  Q.addEventListener('dragover', e => { const col = e.target.closest('.col'); if (!col || !arrasta) return; e.preventDefault(); Q.querySelectorAll('.over').forEach(x => x !== col && x.classList.remove('over')); col.classList.add('over'); });
  Q.addEventListener('drop', e => { const col = e.target.closest('.col'); if (!col || !arrasta) return; e.preventDefault(); const t = arrasta; arrasta = null; moverEtapa(t, +col.dataset.etapa); });
  Q.addEventListener('click', e => { const c = e.target.closest('.card'); if (c) { setVista('lista'); abrir(c.dataset.t); } });
  Q.addEventListener('keydown', e => { const c = e.target.closest('.card'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); c.click(); } });
  async function moverEtapa(tel, id) {
    const c = CONV.get(tel); if (!c || (etapaDe(c) || {}).id === id) return;
    const ant = c.etapa_id; c.etapa_id = id; desenharQuadro(); if (tel === atual) desenharContexto();
    try { await api('etapa', { telefone: tel, etapa_id: id }); toast('Movido para ' + ((ETAPAS.find(e => e.id === id) || {}).nome || '')); }
    catch (e) { c.etapa_id = ant; desenharQuadro(); if (tel === atual) desenharContexto(); toast(e.message, true); }
  }
  async function etiquetar(tel, id) {
    const s = CE.get(tel) || new Set(); CE.set(tel, s); const on = !s.has(id); on ? s.add(id) : s.delete(id);
    desenharContexto(); desenharLista();
    try { await api('etiquetar', { telefone: tel, etiqueta_id: id, on }); }
    catch (e) { on ? s.delete(id) : s.add(id); desenharContexto(); desenharLista(); toast(e.message, true); }
  }
  function setVista(v) {
    vista = v; localStorage.setItem('wa-vista', v);
    $('#wa').classList.toggle('q', v === 'quadro'); $('#quadro').hidden = v !== 'quadro';
    $('#vq').classList.toggle('on', v === 'quadro'); $('#vq').title = v === 'quadro' ? 'Voltar às conversas' : 'Quadro do CRM';
    if (v === 'quadro') $('#wa').classList.remove('abre', 'info');
    desenharQuadro();
  }
  $('#vq').onclick = () => setVista(vista === 'quadro' ? 'lista' : 'quadro');

  // ---------- mídia: links assinados sob demanda ----------
  const URLS = new Map();   // path -> {url, ate}
  async function hidratar(raiz) {
    const els = [...(raiz || document).querySelectorAll('[data-p]:not([data-ok])')]; if (!els.length) return;
    const falta = [...new Set(els.map(e => e.dataset.p).filter(p => !(URLS.get(p) && URLS.get(p).ate > Date.now())))];
    if (falta.length) { try { const { urls } = await api('midia', { paths: falta }); Object.entries(urls).forEach(([p, u]) => URLS.set(p, { url: u, ate: Date.now() + 12 * 60e3 })); } catch (e) { return; } }
    els.forEach(el => { const u = URLS.get(el.dataset.p); if (!u) return; el.dataset.ok = 1; pôr(el, u.url); });
  }
  function pôr(el, url) {
    if (el.tagName === 'A') { el.href = url; return; }
    el.addEventListener(el.tagName === 'IMG' ? 'load' : 'loadeddata', () => { el.classList.add('ok'); el.parentElement.classList.add('ok'); }, { once: true });
    // link vencido: pede outro uma vez; se ainda assim não abrir, oferece o download
    el.onerror = async () => {
      if (!el.isConnected) return; const p = el.dataset.p, b = el.closest('.b'), m = b && MSG.find(x => String(x.id) === b.dataset.id);
      if (!el.dataset.re) { el.dataset.re = 1; URLS.delete(p); delete el.dataset.ok; await hidratar(el.parentElement); if (el.tagName === 'AUDIO') el.play().catch(() => {}); return; }
      if (m) { const alvo = el.closest('.md-img') || el; alvo.outerHTML = cartao(m); hidratar(b); }
    };
    el.src = url;
  }

  // ---------- conversa ----------
  const PAGM = 50;
  let pronta = null;   // telefone cuja conversa já terminou de carregar
  const ultimas = tel => db.from('mensagens').select('*').eq('telefone', tel).order('criado_em', { ascending: false }).order('id', { ascending: false }).limit(PAGM);
  async function abrir(tel) {
    if (atual === tel) { $('#wa').classList.add('abre'); return; }
    pararGravacao(); atual = tel; pronta = null; MSG = []; $('#wa').classList.add('abre'); desenharLista(); montarConversa();
    $('#ms').innerHTML = '<div class="vazio" style="margin:auto"><span class="rel"></span></div>';
    const r = await ultimas(tel);
    if (atual !== tel) return;
    if (r.error) { $('#ms').innerHTML = `<div class="vazio">${esc(falhaDb(r.error))}</div>`; return; }
    MSG = r.data.reverse(); temMaisMsg = r.data.length === PAGM; pronta = tel;
    desenharTudo(); $('#ms').scrollTop = $('#ms').scrollHeight; marcarLida(tel); $('#txt').focus({ preventScroll: true });
  }
  async function anteriores() {
    if (carregandoAnt || !temMaisMsg || !MSG.length) return; carregandoAnt = true;
    const tel = atual, el = $('#ms'), h0 = el.scrollHeight;
    const r = await db.from('mensagens').select('*').eq('telefone', tel).lt('criado_em', MSG[0].criado_em).order('criado_em', { ascending: false }).limit(PAGM);
    carregandoAnt = false; if (r.error || atual !== tel) return;
    MSG = r.data.reverse().concat(MSG); temMaisMsg = r.data.length === PAGM;
    desenharTudo(); el.scrollTop = el.scrollHeight - h0;
  }
  let tLida;
  function marcarLida(tel) {
    const c = CONV.get(tel); if (c && c.nao_lidas) { c.nao_lidas = 0; desenharLista(); }
    clearTimeout(tLida); tLida = setTimeout(() => api('lida', { telefone: tel }).catch(() => {}), 300);
  }
  const janela = c => { const u = c && c.ultima_entrada_em ? Date.parse(c.ultima_entrada_em) : 0; return u ? 24 * 3600e3 - (Date.now() - u) : -1; };
  function subtitulo(c) {
    if (c.atendido) return 'Atendido' + (c.atendente ? ' por ' + esc(String(c.atendente).split('@')[0]) : '');
    const u = c.ultima_entrada_em ? Math.round((Date.now() - Date.parse(c.ultima_entrada_em)) / 60e3) : null;
    return 'Aguardando resposta' + (u != null ? ` há ${u < 60 ? u + ' min' : Math.floor(u / 60) + ' h'}` : '');
  }
  function montarConversa() {
    const c = CONV.get(atual) || { telefone: atual };
    $('#cx').innerHTML = `<div class="cx-h"><button class="ico volta" type="button" id="volta" aria-label="Voltar para a lista">${IC.volta}</button>
        ${avatar(c, 'p')}<div class="n"><b>${esc(nomeDe(c))}</b><small id="sub">${subtitulo(c)}</small></div>
        <button class="ico" type="button" id="info" title="Etapa e etiquetas" aria-label="Etapa e etiquetas">${IC.tag}</button>
        <button class="pil ${c.atendido ? '' : 'ok'}" type="button" id="atd">${c.atendido ? IC.reab + 'Reabrir' : IC.ok + 'Atendido'}</button></div>
      <div class="ms" id="ms" tabindex="0" aria-live="polite"></div>
      <button class="novas vidro" id="novas" type="button" hidden aria-label="Ir para as novas mensagens">${IC.baixo}<b class="nl-b" id="nNovas">1</b></button>
      <div class="rodape"><div class="jan" id="jan"></div>
        <div class="cmp"><div class="caixa vidro" id="caixa">
          <button class="ico" type="button" id="clip" title="Anexar" aria-label="Anexar arquivo">${IC.clipe}</button>
          <textarea id="txt" rows="1" maxlength="4000" placeholder="Mensagem" aria-label="Mensagem"></textarea>
          <button class="ico" type="button" id="raio" title="Respostas rápidas" aria-label="Respostas rápidas">${IC.raio}</button></div>
        <button class="env" id="env" type="button" aria-label="Enviar" disabled>${IC.env}</button>
        <button class="env mic" id="mic" type="button" title="Gravar áudio" aria-label="Gravar áudio">${IC.mic}</button></div>
        <div class="err" id="err" hidden></div></div>`;
    $('#volta').onclick = () => { pararGravacao(); $('#wa').classList.remove('abre'); setTimeout(() => { atual = null; desenharLista(); desenharContexto(); }, 300); };
    $('#atd').onclick = () => atender(!c.atendido);
    $('#info').onclick = () => $('#wa').classList.toggle('info');
    const t = $('#txt'); t.oninput = () => { cresce(); slash(); $('#env').disabled = !t.value.trim() || t.disabled; };
    t.onkeydown = teclado; t.onpaste = e => { const f = [...(e.clipboardData || {}).files || []]; if (f.length) { e.preventDefault(); prever(f); } };
    $('#env').onclick = enviar; $('#clip').onclick = menuAnexo; $('#mic').onclick = gravarAudio; $('#raio').onclick = () => abrirRapidas('', true);
    const ms = $('#ms'); ms.onscroll = () => { if (ms.scrollTop < 80) anteriores(); if (noFim()) { $('#novas').hidden = true; novas = 0; } };
    $('#novas').onclick = () => { ms.scrollTo({ top: ms.scrollHeight, behavior: 'smooth' }); };
    ms.addEventListener('click', cliqueMsg);
    const cx = $('#cx'); let n = 0;
    cx.ondragenter = e => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); if (n++ === 0 && !$('#txt').disabled) cx.insertAdjacentHTML('beforeend', '<div class="solta" id="solta">Solte para enviar</div>'); };
    cx.ondragover = e => e.preventDefault();
    cx.ondragleave = () => { if (--n <= 0) { n = 0; const s = $('#solta'); if (s) s.remove(); } };
    cx.ondrop = e => { e.preventDefault(); n = 0; const s = $('#solta'); if (s) s.remove(); if (!$('#txt').disabled && e.dataTransfer.files.length) prever([...e.dataTransfer.files]); };
    atualizarJanela(); desenharContexto();
  }
  async function atender(v) {
    const c = CONV.get(atual); if (!c) return; const b = $('#atd'); b.disabled = true;
    try { await api('atendido', { telefone: c.telefone, atendido: v }); c.atendido = v; c.atendente = v ? EMAIL : null;
      toast(v ? 'Conversa marcada como atendida' : 'Conversa reaberta'); atualizarCabecalho(); desenharLista(); contarAguardando(); desenharContexto(); }
    catch (e) { toast(e.message, true); } b.disabled = false;
  }
  function atualizarCabecalho() {
    const c = CONV.get(atual); if (!c || !$('#atd')) return;
    $('#sub').innerHTML = subtitulo(c); const b = $('#atd'); b.className = 'pil' + (c.atendido ? '' : ' ok'); b.innerHTML = c.atendido ? IC.reab + 'Reabrir' : IC.ok + 'Atendido'; b.onclick = () => atender(!c.atendido);
  }
  function cresce() { const t = $('#txt'); t.style.height = 'auto'; t.style.height = Math.min(170, t.scrollHeight) + 'px'; }
  function atualizarJanela() {
    const el = $('#jan'); if (!el) return; const ms = janela(CONV.get(atual)), fora = ms <= 0;
    el.className = 'jan' + (fora ? ' fora' : ms < 3 * 3600e3 ? ' perto' : '');
    el.innerHTML = fora ? IC.aviso + '<span>Passou de 24h desde a última mensagem do cliente: só dá para enviar um modelo aprovado.</span><button class="pil ok" type="button" id="envMod">Enviar modelo</button>' : `${IC.relogio}Responder em até ${Math.floor(ms / 3600e3)}h${String(Math.floor(ms % 3600e3 / 60e3)).padStart(2, '0')}`;
    $('#txt').disabled = $('#clip').disabled = $('#raio').disabled = fora; $('#mic').disabled = fora || !!$('#mic .rel'); $('#env').disabled = fora || !$('#txt').value.trim();
    $('#caixa').style.opacity = fora ? .6 : 1; if (fora && grav && grav.cancelar) { pararGravacao(); erroEnvio('A janela de 24h acabou e a gravação foi descartada.'); }
    const em = $('#envMod'); if (em) em.onclick = () => novaConversa({ telefone: atual, fixo: true });
    const s = $('#sub'), c = CONV.get(atual); if (s && c) s.innerHTML = subtitulo(c);
  }
  setInterval(atualizarJanela, 30e3);

  // ---------- bolhas ----------
  // arquivo de cliente não é confiável: SVG e HTML nunca abrem na página, só baixam
  const tipoVis = m => /svg|html|xml$/i.test(m.midia_mime || '') && !/openxml/.test(m.midia_mime) || /^(svg|html?|xml)$/.test(extDe(m.midia_nome || m.midia_path)) ? 'document' : m.tipo;
  function semArquivo(m) {
    const n = esc(MIDIA[m.tipo] || m.tipo);
    if (m.erro) return `<span class="sem-arq">${n}: arquivo não disponível<small>${esc(m.erro)}</small></span>`;
    if (m.direcao === 'entrada' && Date.now() - Date.parse(m.criado_em) < 10 * 60e3) return `<span class="sem-arq carr"><span class="rel"></span>${n}: carregando arquivo…</span>`;
    return `<span class="sem-arq">${n}<small>O arquivo ainda não foi salvo no Hub; veja no celular da empresa.</small></span>`;
  }
  function midiaHtml(m) {
    const t = tipoVis(m), url = m._url, p = m.midia_path, src = url ? `src="${url}" class="ok"` : '', dp = p && !url ? `data-p="${esc(p)}"` : '';
    const prog = m._prog != null ? `<span class="up"><svg class="anel" viewBox="0 0 50 50"><circle class="f" cx="25" cy="25" r="20"/><circle class="p" cx="25" cy="25" r="20" stroke-dasharray="125.7" stroke-dashoffset="${125.7 * (1 - m._prog)}"/></svg></span>` : '';
    if (!p && !url) return t && t !== 'text' && t !== 'template' && !m.template ? semArquivo(m) : '';
    if (t === 'image' || t === 'sticker') return `<button type="button" class="md-img ${url ? 'ok' : ''}" data-ver="${esc(p || '')}" ${url ? `data-url="${url}"` : ''} aria-label="Ver foto"><img alt="Foto" ${src} ${dp}>${prog}</button>`;
    if (t === 'video') return `<button type="button" class="md-img ${url ? 'ok' : ''}" aria-label="Ver vídeo"><video muted preload="metadata" playsinline ${src} ${dp}></video>${prog || `<span class="play">${IC.play}</span>`}</button>`;
    if (t === 'audio' || t === 'voice') return `<audio controls preload="none" ${url ? `src="${url}"` : ''} ${dp}></audio>`;
    return cartao(m);
  }
  function cartao(m) {
    const url = m._url, p = m.midia_path, dp = p && !url ? `data-p="${esc(p)}"` : '', ext = extDe(m.midia_nome || p);
    return `<a class="doc" target="_blank" rel="noopener" ${url ? `href="${url}"` : ''} ${dp} download="${esc(m.midia_nome || 'arquivo')}"><span class="ext" style="background:${COR_EXT[ext] || '#6d6466'}">${esc(ext.toUpperCase().slice(0, 4))}</span>
      <span><b>${esc(m.midia_nome || 'Documento')}</b><small>${[ext.toUpperCase(), tam(m.midia_tamanho)].filter(Boolean).join(' · ')}</small></span><span class="dl">${m._prog != null ? '<span class="rel"></span>' : IC.dl}</span></a>`;
  }
  function estado(m) {
    if (m.direcao !== 'saida') return '';
    if (m.status === 'falhou') return `<span class="falhou" title="${esc(m.erro || 'Falhou')}">${IC.aviso.replace('<svg', '<svg width="13" height="13"')}</span>`;
    if (m.status === 'pendente' || m.status === 'enviando') return '<span class="rel" title="Enviando" style="color:rgba(40,60,50,.5)"></span>';
    if (m.status === 'enviada') return TK1;
    return TK2(m.status === 'lida' ? 'lida' : '');
  }
  const marca = m => `${m._url ? '' : m.midia_path || ''}|${m.erro || ''}`;
  function bolha(m, ant, novo) {
    const out = m.direcao === 'saida', tpl = !!m.template, cont = ant && ant.direcao === m.direcao && !!ant.template === tpl && ant.criado_em && m.criado_em && diaDe(ant.criado_em) === diaDe(m.criado_em) && Date.parse(m.criado_em) - Date.parse(ant.criado_em) < 5 * 60e3 && ant.autor === m.autor;
    const mid = midiaHtml(m), txt = m.texto && !(m.tipo !== 'text' && !tpl && /^\[[^\]]{1,24}\]$/.test(m.texto)) ? esc(m.texto) : '';
    const el = document.createElement('div');
    el.className = `b ${out ? 'out' : 'in'} ${tpl ? 'tpl' : ''} ${m.status === 'falhou' ? 'falha' : ''} ${cont ? 'cont' : ''} ${novo ? 'novo' : ''}`; el.dataset.id = m.id; el.dataset.s = marca(m);
    el.innerHTML = `${tpl ? `<span class="tg">${IC.robo}${m.autor ? 'Modelo' : 'Aviso automático'} · ${esc(m.template)}</span>` : ''}${out && !tpl && !cont && m.autor && m.autor !== EMAIL ? `<span class="au">${esc(String(m.autor).split('@')[0])}</span>` : ''}${mid}${txt}<span class="mt">${m.criado_em ? hm(m.criado_em) : ''}${estado(m)}</span>${m.status === 'falhou' && m.erro ? `<small class="mot">${esc(m.erro)}</small>` : ''}${m.status === 'falhou' && !tpl ? `<button class="re" type="button" data-id="${m.id}">Tentar de novo</button>` : ''}`;
    return el;
  }
  const noFim = () => { const el = $('#ms'); return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 90; };
  function chipDia(d) { const e = document.createElement('div'); e.className = 'dia'; e.dataset.dia = d; e.textContent = rotDia(d); return e; }
  function desenharTudo() {
    const el = $('#ms'); if (!el) return; el.innerHTML = '';
    if (temMaisMsg) { const b = document.createElement('button'); b.className = 'mais'; b.textContent = 'Carregar anteriores'; b.onclick = anteriores; el.appendChild(b); }
    let d = '', ant = null;
    for (const m of MSG) { const dd = m.criado_em ? diaDe(m.criado_em) : hoje(); if (dd !== d) { d = dd; el.appendChild(chipDia(dd)); ant = null; } el.appendChild(bolha(m, ant)); ant = m; }
    if (!MSG.length) el.innerHTML = `<div class="vazio">${IC.raio}Nenhuma mensagem nesta conversa.</div>`;
    hidratar(el); desenharContexto();
  }
  let novas = 0;
  function acrescentar(m) {
    const el = $('#ms'); if (!el) return; const fim = noFim(), ant = MSG[MSG.length - 2];
    if (el.querySelector('.vazio')) el.innerHTML = '';
    const dd = m.criado_em ? diaDe(m.criado_em) : hoje(), dias = el.querySelectorAll('.dia');
    if (!dias.length || dias[dias.length - 1].dataset.dia !== dd) el.appendChild(chipDia(dd));
    el.appendChild(bolha(m, ant && diaDe(ant.criado_em || Date.now()) === dd ? ant : null, true)); hidratar(el);
    if (fim || m.direcao === 'saida') el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    else { novas++; $('#nNovas').textContent = novas; $('#novas').hidden = false; }
  }
  function trocar(m) {
    const el = document.querySelector(`.b[data-id="${CSS.escape(String(m.id))}"]`); if (!el) return;
    if (el.dataset.s !== marca(m)) {   // chegou o arquivo ou o motivo da falha: refaz a bolha
      const k = MSG.findIndex(x => x.id === m.id), fim = noFim(), n = bolha(m, MSG[k - 1]); el.replaceWith(n); hidratar(n); desenharContexto(); if (fim) $('#ms').scrollTop = $('#ms').scrollHeight; return; }
    const i = MSG.findIndex(x => x.id === m.id), velho = el.querySelector('.tk'), antes = velho ? velho.getAttribute('class') : '';
    // só o rodapé muda (status): troca sem refazer a mídia, para não reiniciar vídeo/áudio
    const mt = el.querySelector('.mt'); if (mt) mt.innerHTML = `${m.criado_em ? hm(m.criado_em) : ''}${estado(m)}`;
    el.classList.toggle('falha', m.status === 'falhou');
    if (m.status === 'falhou' && !el.querySelector('.re') && !m.template) el.insertAdjacentHTML('beforeend', `<button class="re" type="button" data-id="${m.id}">Tentar de novo</button>`);
    const tk = el.querySelector('.tk'); if (tk && tk.getAttribute('class') !== antes) tk.classList.add('vira');
    if (i >= 0 && m.midia_path && !el.querySelector('[data-p],[data-ok],img[src],video[src],a[href]')) { const n = bolha(m, MSG[i - 1]); el.replaceWith(n); hidratar(n); }
  }
  function cliqueMsg(e) {
    const r = e.target.closest('.re'); if (r) return tentar(Number(r.dataset.id));
    const md = e.target.closest('.md-img, .doc'); if (!md) return; e.preventDefault();
    const b = md.closest('.b'), m = b && MSG.find(x => String(x.id) === b.dataset.id); if (m) ver(m);
  }
  // visualizador: foto, vídeo, áudio, PDF; outros arquivos mostram o cartão. Sempre com "Baixar".
  async function urlDe(m) {
    if (m._url) return m._url; const g = () => { const u = URLS.get(m.midia_path); return u && u.ate > Date.now() ? u.url : null; };
    if (!g()) { try { const { urls } = await api('midia', { paths: [m.midia_path] }); Object.entries(urls).forEach(([p, u]) => URLS.set(p, { url: u, ate: Date.now() + 12 * 60e3 })); } catch (e) {} }
    return g();
  }
  async function baixar(url, nome) {
    try { const b = await (await fetch(url)).blob(), u = URL.createObjectURL(b), a = document.createElement('a');
      a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 5e3); toast('Download iniciado'); }
    catch (e) { window.open(url, '_blank', 'noopener'); }
  }
  async function ver(m) {
    const url = await urlDe(m); if (!url) return toast('Não foi possível abrir o arquivo. Tente de novo.', true);
    const t = tipoVis(m), ext = extDe(m.midia_nome || m.midia_path), nome = m.midia_nome || ({ image: 'foto', video: 'video', audio: 'audio' }[t] || 'arquivo') + (ext !== 'arq' ? '.' + ext : '');
    const u = esc(url), pdf = ext === 'pdf' && !/html|svg|xml/.test(m.midia_mime || '');
    const corpo = t === 'image' || t === 'sticker' ? `<img src="${u}" alt="">` : t === 'video' ? `<video src="${u}" controls autoplay playsinline></video>`
      : t === 'audio' || t === 'voice' ? `<audio src="${u}" controls autoplay></audio>` : pdf ? `<iframe title="${esc(nome)}"></iframe>`
      : `<div class="doc"><span class="ext" style="background:${COR_EXT[ext] || '#6d6466'}">${esc(ext.toUpperCase().slice(0, 4))}</span><span><b>${esc(nome)}</b><small>Sem pré-visualização · ${esc(tam(m.midia_tamanho) || ext.toUpperCase())}</small></span></div>`;
    const d = document.createElement('div'); d.className = 'luz'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', nome);
    d.innerHTML = `<div class="luz-h vidro"><span class="n"><b>${esc(nome)}</b><small>${[m.direcao === 'entrada' ? 'Recebido' : 'Enviado', m.criado_em ? quando(m.criado_em) + (diaDe(m.criado_em) === hoje() ? '' : ' ' + hm(m.criado_em)) : '', tam(m.midia_tamanho)].filter(Boolean).join(' · ')}</small></span>
      <button class="pil ok" type="button" data-b>${IC.dl}Baixar</button><button class="ico" type="button" data-x aria-label="Fechar">${IC.x}</button></div>
      <div class="luz-c">${corpo}</div>${m.texto ? `<div class="luz-leg">${esc(m.texto)}</div>` : ''}`;
    const k = e => { if (e.key === 'Escape') fechar(); };
    const fechar = () => { removeEventListener('keydown', k); d.classList.add('sai'); setTimeout(() => d.remove(), 200); if (blobPdf) URL.revokeObjectURL(blobPdf); };
    let blobPdf = null;
    d.onclick = e => { if (e.target.closest('[data-b]')) return baixar(url, nome); if (e.target.closest('[data-x]') || e.target === d || e.target.classList.contains('luz-c')) fechar(); };
    addEventListener('keydown', k); document.body.appendChild(d); d.querySelector('[data-b]').focus();
    // o tipo é fixado em PDF: o navegador nunca interpreta o arquivo do cliente como página
    if (pdf && d.querySelector('iframe')) try { const b = await (await fetch(url)).blob(); blobPdf = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); d.querySelector('iframe').src = blobPdf; } catch (e) { toast('Não foi possível mostrar o PDF. Use Baixar.', true); }
  }

  // ---------- envio de texto ----------
  function erroEnvio(m) { const e = $('#err'); if (e) { e.textContent = m; e.hidden = !m; } }
  async function enviar() {
    if (fecharPop()) {}
    const t = $('#txt'), texto = t.value.trim(); if (!texto || t.disabled) return;
    erroEnvio(''); const tel = atual, tmp = { id: 'tmp' + Date.now(), telefone: tel, direcao: 'saida', tipo: 'text', texto, status: 'enviando', autor: EMAIL, criado_em: new Date().toISOString(), _tmp: true };
    MSG.push(tmp); acrescentar(tmp); t.value = ''; cresce(); $('#env').disabled = true;
    const env = $('#env'); env.classList.remove('vai'); void env.offsetWidth; env.classList.add('vai');
    try { const { mensagem } = await api('responder', { telefone: tel, texto }); confirmar(tmp, mensagem, tel); }
    catch (e) { desfazer(tmp, tel); if (atual === tel) { t.value = texto; cresce(); $('#env').disabled = false; erroEnvio(e.message); } toast(e.message, true); }
  }
  function confirmar(tmp, m, tel) {
    const c = CONV.get(tel);
    if (c && !c.atendido) { c.atendido = true; c.atendente = EMAIL; desenharLista(); contarAguardando(); if (atual === tel) atualizarCabecalho(); }
    if (atual !== tel) return;
    const i = MSG.indexOf(tmp), el = document.querySelector(`.b[data-id="${tmp.id}"]`);
    if (MSG.some(x => x.id === m.id)) { if (i >= 0) MSG.splice(i, 1); if (el) el.remove(); return; }
    const novo = Object.assign({}, m, tmp._url ? { _url: tmp._url } : {}); if (i >= 0) MSG[i] = novo; if (el) el.dataset.id = m.id; trocar(novo);
  }
  function desfazer(tmp, tel) { if (atual !== tel) return; const i = MSG.indexOf(tmp); if (i >= 0) MSG.splice(i, 1); const el = document.querySelector(`.b[data-id="${tmp.id}"]`); if (el) { el.style.transition = 'opacity .3s, transform .3s'; el.style.opacity = 0; el.style.transform = 'scale(.9)'; setTimeout(() => el.remove(), 300); } }
  async function tentar(id) {
    try { const { mensagem } = await api('tentar', { id }); toast('Reenviando…'); if (mensagem.telefone === atual && !MSG.some(m => m.id === mensagem.id)) { MSG.push(mensagem); acrescentar(mensagem); } }
    catch (e) { toast(e.message, true); }
  }

  // ---------- anexos ----------
  function fecharPop() { const p = document.querySelector('.pop'); if (p) { p.remove(); return true; } return false; }
  function menuAnexo() {
    if (fecharPop()) return;
    $('#caixa').insertAdjacentHTML('beforeend', `<div class="pop vidro" role="menu"><button type="button" data-a="m" role="menuitem"><span class="bol" style="background:linear-gradient(135deg,#6aa8e8,#2b6fc4)">${IC.foto}</span>Fotos, vídeos e áudios</button><button type="button" data-a="d" role="menuitem"><span class="bol" style="background:linear-gradient(135deg,#b59cf0,#7a54d8)">${IC.doc}</span>Documento</button></div>`);
    document.querySelector('.pop').onclick = e => { const b = e.target.closest('button'); if (!b) return; fecharPop(); (b.dataset.a === 'm' ? $('#inMidia') : $('#inDoc')).click(); };
  }
  $('#inMidia').onchange = $('#inDoc').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) prever(f); };
  async function prever(files) {
    const tel = atual, F = [], erros = []; erroEnvio(''); const aviso = setTimeout(() => toast('Preparando arquivo…'), 500);
    for (const f of files.slice(0, 10)) { try { const r = await WAMidia.preparar(f); F.push({ ...r, url: URL.createObjectURL(r.f), leg: '' }); } catch (e) { erros.push(`${f.name}: ${e.message}`); } }
    clearTimeout(aviso); if (atual !== tel) return;
    if (erros.length) { erroEnvio(erros.join(' ')); if (F.length) toast(erros.length + (erros.length > 1 ? ' arquivos recusados' : ' arquivo recusado'), true); }
    if (!F.length) return; let i = 0;
    const v = document.createElement('div'); v.className = 'veu'; document.body.appendChild(v);
    const pinta = () => {
      const a = F[i], cont = a.tipo === 'image' ? `<img src="${a.url}" alt="">` : a.tipo === 'video' ? `<video src="${a.url}" controls playsinline></video>` : a.tipo === 'audio' ? `<audio src="${a.url}" controls></audio>` : midiaHtml({ tipo: 'document', _url: a.url, midia_nome: a.f.name, midia_tamanho: a.f.size });
      v.innerHTML = `<div class="folha vidro" role="dialog" aria-label="Enviar arquivos"><div class="folha-h"><h2>Enviar para ${esc(nomeDe(CONV.get(atual)))}</h2><button class="ico" type="button" id="fx" aria-label="Fechar">${IC.x}</button></div>
        <div class="folha-c"><div class="prev">${cont}</div>
        ${F.length > 1 ? `<div class="miniaturas">${F.map((x, j) => `<button type="button" data-j="${j}" class="${j === i ? 'on' : ''}">${x.tipo === 'image' ? `<img src="${x.url}" alt="">` : esc(extDe(x.f.name).toUpperCase())}</button>`).join('')}</div>` : ''}
 <label class="campo" ${a.tipo === 'audio' ? 'hidden style="display:none"' : ''}>Legenda<input id="leg" maxlength="1024" placeholder="Opcional" value="${esc(a.leg)}"></label></div>
        <div class="folha-r"><button class="pil" type="button" id="fc">Cancelar</button><button class="pil ok" type="button" id="fe">${IC.env.replace('<svg', '<svg width="16"')}Enviar ${F.length > 1 ? F.length + ' arquivos' : ''}</button></div></div>`;
      const fecha = () => { v.remove(); F.forEach(x => !x.usado && URL.revokeObjectURL(x.url)); };
      $('#fx').onclick = $('#fc').onclick = fecha; v.onclick = e => { if (e.target === v) fecha(); };
      $('#leg').oninput = e => { a.leg = e.target.value; }; $('#leg').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('#fe').click(); } };
      v.querySelectorAll('[data-j]').forEach(b => b.onclick = () => { i = +b.dataset.j; pinta(); });
      $('#fe').onclick = () => { v.remove(); F.forEach(x => { x.usado = true; enviarArquivo(x); }); };
      setTimeout(() => $('#leg').focus(), 50);
    };
    pinta();
  }
  function subir(path, tokenUp, file, prog) {
    return new Promise((ok, ko) => {
      const x = new XMLHttpRequest(), fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', file);
      x.open('PUT', `${HUB_CONFIG.SUPABASE_URL}/storage/v1/object/upload/sign/whatsapp-midia/${path}?token=${encodeURIComponent(tokenUp)}`);
      x.setRequestHeader('x-upsert', 'false');
      x.upload.onprogress = e => e.lengthComputable && prog(e.loaded / e.total);
      x.onload = () => x.status < 300 ? ok() : ko(new Error('Falha ao subir o arquivo (' + x.status + ').'));
      x.onerror = () => ko(new Error('Sem conexão ao subir o arquivo.')); x.send(fd);
    });
  }
  async function enviarArquivo(a) {
    const tel = atual, mime = a.f.type; if (!tel) return;
    const tmp = { id: 'tmp' + Date.now() + Math.random().toString(36).slice(2, 6), telefone: tel, direcao: 'saida', tipo: a.tipo, texto: a.leg.trim() || null, status: 'enviando', autor: EMAIL, criado_em: new Date().toISOString(),
      midia_nome: a.f.name, midia_mime: mime, midia_tamanho: a.f.size, _url: a.url, _prog: 0, _tmp: true };
    MSG.push(tmp); acrescentar(tmp);
    const anel = () => document.querySelector(`.b[data-id="${tmp.id}"] .anel .p`);
    try {
      const up = await api('upload', { mime, tamanho: a.f.size, nome: a.f.name });
      await subir(up.path, up.token, a.f, p => { const c = anel(); if (c) c.style.strokeDashoffset = 125.7 * (1 - p); });
      const { mensagem } = await api('responder', { telefone: tel, texto: tmp.texto || '', midia: { path: up.path, nome: a.f.name, mime, tamanho: a.f.size } });
      const el = document.querySelector(`.b[data-id="${tmp.id}"]`); if (el) { const u = el.querySelector('.up'); if (u) u.remove(); const r = el.querySelector('.dl .rel'); if (r) r.outerHTML = IC.dl; }
      delete tmp._prog; confirmar(tmp, mensagem, tel); toast({ document: 'Documento enviado', video: 'Vídeo enviado', audio: 'Áudio enviado' }[a.tipo] || 'Foto enviada');
    } catch (e) { desfazer(tmp, tel); if (atual === tel) erroEnvio(e.message); toast(e.message, true); return false; }
  }

  // ---------- áudio gravado na tela ----------
  const MAX_GRAV = 300;   // segundos
  let grav = null;
  const relogio = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  // mostra a barra no lugar do campo de texto (o que estava digitado continua lá)
  function barraAudio(html) {
    const cmp = document.querySelector('.cmp'), cx = $('#caixa'), velha = cx.querySelector('.grv'); if (velha) velha.remove();
    cmp.classList.toggle('gravando', !!html); if (html) cx.insertAdjacentHTML('beforeend', `<div class="grv">${html}</div>`);
  }
  async function gravarAudio() {
    if (grav) return; const tel = atual, meu = grav = {}, mic = $('#mic'); erroEnvio(''); fecharPop();
    mic.disabled = true; mic.innerHTML = '<span class="rel"></span>';
    let r, falha; try { r = await WAMidia.gravar(); } catch (e) { falha = e; }
    mic.innerHTML = IC.mic; mic.disabled = false;
    if (falha) { if (grav === meu) grav = null; if (atual === tel) erroEnvio(falha.message); return; }
    if (atual !== tel || grav !== meu) { r.cancelar(); if (grav === meu) grav = null; return; }
    const t0 = Date.now(); let fim = false;
    barraAudio(`<i></i><span id="gt" role="timer">0:00</span><small id="gs">Gravando</small><button class="pil" type="button" id="gx">Cancelar</button><button class="pil ok" type="button" id="gp">Parar</button>`);
    const rel = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000), falta = MAX_GRAV - s; $('#gt').textContent = relogio(s);
      if (falta <= 30) { $('#gs').textContent = `Restam ${Math.max(0, falta)} s`; $('#gs').className = 'perto'; } if (falta <= 0) parar(); }, 250);
    const sai = () => { fim = true; clearInterval(rel); if (grav === meu) grav = null; };
    meu.cancelar = () => { if (fim) return; sai(); r.cancelar(); barraAudio(''); };
    const parar = async () => {
      if (fim) return; if (Date.now() - t0 < 1000) { meu.cancelar(); erroEnvio('Gravação muito curta. Grave por pelo menos 1 segundo.'); return; }
      fim = true; clearInterval(rel); $('#gp').disabled = $('#gx').disabled = true;
      try { const a = await r.parar(); if (grav === meu) { grav = null; if (atual === tel) ouvirAudio({ ...a, url: URL.createObjectURL(a.f), leg: '' }); } }
      catch (e) { if (grav === meu) { grav = null; if (atual === tel) { barraAudio(''); erroEnvio(e.message); } } }
      finally { fim = true; }
    };
    $('#gx').onclick = meu.cancelar; $('#gp').onclick = parar; $('#gp').focus();
  }
  // ouvir antes de enviar: nada sai sem o clique em Enviar
  function ouvirAudio(a) {
    const tel = atual, meu = grav = {};
    barraAudio(`<audio controls src="${a.url}"></audio><button class="pil" type="button" id="gx">Descartar</button><button class="pil ok" type="button" id="ge">Enviar</button>`);
    const sai = () => { if (grav === meu) grav = null; barraAudio(''); };
    meu.cancelar = () => { sai(); URL.revokeObjectURL(a.url); };
    $('#gx').onclick = meu.cancelar;
    $('#ge').onclick = async () => { sai(); if (await enviarArquivo(a) === false && atual === tel && !grav) ouvirAudio(a); };   // se o envio falhar, a gravação volta
    $('#ge').focus();
  }
  const pararGravacao = () => { if (!grav) return; if (grav.cancelar) grav.cancelar(); grav = null; };

  // ---------- respostas rápidas: "/" ----------
  let rapSel = 0, rapLista = [], rapToken = null;
  function slash() {
    const t = $('#txt'), antes = t.value.slice(0, t.selectionStart), m = antes.match(/(^|\s)\/([\w-]*)$/);
    if (!m) { if (rapToken) { rapToken = null; fecharPop(); } return; }
    rapToken = { ini: antes.length - m[2].length - 1, fim: t.selectionStart }; abrirRapidas(m[2].toLowerCase());
  }
  function abrirRapidas(q, botao) {
    if (botao && document.querySelector('.pop.rap')) return fecharPop();
    const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    rapLista = RAP.filter(r => !q || r.atalho.startsWith(q) || norm(r.titulo).includes(norm(q))).sort((a, b) => (b.atalho.startsWith(q)) - (a.atalho.startsWith(q)));
    rapSel = 0; const velho = document.querySelector('.pop'); if (velho) velho.remove();
    if (!rapLista.length && !botao) return;
    $('#caixa').insertAdjacentHTML('beforeend', `<div class="pop rap vidro" role="listbox" aria-label="Respostas rápidas"><div class="cab"><span>Respostas rápidas</span><a id="rapCfg">Editar</a></div>
      ${rapLista.map((r, j) => `<button type="button" role="option" data-j="${j}" class="${j === 0 ? 'sel' : ''}"><span class="at">/${esc(r.atalho)}</span><span class="tx"><b>${esc(r.titulo)}</b><small>${esc(r.texto)}</small></span></button>`).join('') || '<div class="vazio" style="padding:14px">Nenhuma resposta.</div>'}</div>`);
    const p = document.querySelector('.pop.rap'); p.onmousedown = e => e.preventDefault();
    p.onclick = e => { if (e.target.id === 'rapCfg') { fecharPop(); return configurar('rapidas'); } const b = e.target.closest('[data-j]'); if (b) usarRapida(rapLista[+b.dataset.j]); };
  }
  function usarRapida(r) {
    const t = $('#txt'); if (!r) return;
    if (rapToken) { t.value = t.value.slice(0, rapToken.ini) + r.texto + t.value.slice(rapToken.fim); const pos = rapToken.ini + r.texto.length; t.setSelectionRange(pos, pos); }
    else { const p = t.selectionStart || t.value.length; t.value = t.value.slice(0, p) + r.texto + t.value.slice(p); t.setSelectionRange(p + r.texto.length, p + r.texto.length); }
    rapToken = null; fecharPop(); t.focus(); cresce(); $('#env').disabled = !t.value.trim();
  }
  function teclado(e) {
    const p = document.querySelector('.pop.rap');
    if (p && rapLista.length && ['ArrowDown', 'ArrowUp', 'Enter', 'Tab'].includes(e.key)) {
      e.preventDefault();
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { rapSel = (rapSel + (e.key === 'ArrowDown' ? 1 : -1) + rapLista.length) % rapLista.length; p.querySelectorAll('[data-j]').forEach((b, j) => b.classList.toggle('sel', j === rapSel)); p.querySelector('.sel').scrollIntoView({ block: 'nearest' }); }
      else usarRapida(rapLista[rapSel]);
      return;
    }
    if (e.key === 'Escape' && fecharPop()) { rapToken = null; return; }
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); enviar(); }
  }
  document.addEventListener('mousedown', e => { if (!e.target.closest('.pop, #clip, #raio')) { fecharPop(); rapToken = null; } });

  // ---------- configurar: respostas rápidas, colunas do CRM, etiquetas ----------
  const PALETA = ['#e96709', '#d24646', '#c8338a', '#7a54d8', '#2b6fc4', '#1fa855', '#d99a00', '#8a7f78'];
  const ABAS = { rapidas: 'Respostas rápidas', modelos: 'Modelos da Meta', etapas: 'Colunas do CRM', etiquetas: 'Etiquetas' };
  function configurar(aba) {
    if (typeof aba !== 'string' || !ABAS[aba]) aba = 'rapidas';
    const v = document.createElement('div'); v.className = 'veu'; document.body.appendChild(v); let ed = null;
    const lista = () => aba === 'rapidas' ? RAP : aba === 'modelos' ? MODELOS : aba === 'etapas' ? ETAPAS : ETIQ;
    const ok = () => aba === 'rapidas' ? rapNoBanco : aba === 'modelos' ? modOk : crmOk;
    const conta = r => aba === 'etapas' ? [...CONV.values()].filter(c => etapaDe(c) === r).length + ' conversas' : [...CE.values()].filter(x => x.has(r.id)).length + ' clientes';
    const linha = r => aba === 'modelos' ? `<span class="at">${esc(r.idioma)}</span><span class="tx"><b>${esc(r.titulo)}</b><small>${esc(r.nome)} · ${esc(r.texto)}</small></span>` : aba === 'rapidas' ? `<span class="at">/${esc(r.atalho)}</span><span class="tx"><b>${esc(r.titulo)}</b><small>${esc(r.texto)}</small></span>`
      : `<span class="at"><i class="bol-c" style="background:${cor(r.cor)}"></i></span><span class="tx"><b>${esc(r.nome)}</b><small>${aba === 'etapas' && r.padrao ? 'Etapa inicial · ' : ''}${conta(r)}</small></span>`;
    const form = () => aba === 'modelos'
      ? `<div class="jan">${IC.aviso}Copie o nome e o texto exatamente como estão aprovados no WhatsApp Manager da Meta. Use {{1}}, {{2}}… nos campos variáveis.</div>
         <label class="campo">Nome no Hub<input id="mt" maxlength="80" placeholder="Aviso de atraso" value="${esc(ed.titulo || '')}"></label>
         <label class="campo">Nome do modelo na Meta<input id="mn" maxlength="512" placeholder="aviso_atraso" value="${esc(ed.nome || '')}" autocapitalize="off" spellcheck="false"></label>
         <label class="campo">Idioma<input id="mi" maxlength="5" value="${esc(ed.idioma || 'pt_BR')}"></label>
         <label class="campo">Texto<textarea id="mx" maxlength="1024" placeholder="Olá {{1}}, tudo bem? Aqui é da FourLab…">${esc(ed.texto || '')}</textarea></label>`
      : aba === 'rapidas'
      ? `<label class="campo">Atalho<span class="pref"><span>/</span><input id="ra" maxlength="30" placeholder="boleto" value="${esc(ed.atalho || '')}" autocapitalize="off" spellcheck="false"></span></label>
         <label class="campo">Nome<input id="rt" maxlength="80" placeholder="2ª via do boleto" value="${esc(ed.titulo || '')}"></label>
         <label class="campo">Mensagem<textarea id="rx" maxlength="4000">${esc(ed.texto || '')}</textarea></label>`
      : `<label class="campo">Nome<input id="fn" maxlength="40" placeholder="${aba === 'etapas' ? 'Em atendimento' : 'Lojista'}" value="${esc(ed.nome || '')}"></label>
         <div class="campo">Cor<div class="cores">${PALETA.map(c => `<button type="button" data-cor="${c}" class="${c === ed.cor ? 'on' : ''}" style="background:${c}" aria-label="Cor ${c}"></button>`).join('')}<input type="color" id="fcor" value="${cor(ed.cor)}" aria-label="Outra cor"></div></div>
         ${aba === 'etapas' ? `<label class="chk"><input type="checkbox" id="fp" ${ed.padrao ? 'checked' : ''}>Etapa inicial (conversa nova entra nesta coluna)</label>` : ''}`;
    const salvar = () => aba === 'modelos' ? api('modeloSalvar', { id: ed.id, titulo: $('#mt').value, nome: $('#mn').value, idioma: $('#mi').value, texto: $('#mx').value }) : aba === 'rapidas'
      ? api('rapidaSalvar', { id: ed.id, atalho: $('#ra').value, titulo: $('#rt').value, texto: $('#rx').value, ordem: ed.ordem || RAP.length + 1 })
      : api(aba === 'etapas' ? 'etapaSalvar' : 'etiquetaSalvar', { id: ed.id, nome: $('#fn').value, cor: ed.cor, padrao: aba === 'etapas' ? $('#fp').checked : undefined, ordem: ed.ordem != null ? ed.ordem : lista().length + 1 });
    const recarregar = async () => { await (aba === 'rapidas' ? carregarRapidas() : aba === 'modelos' ? carregarModelos() : carregarCrm()); desenharQuadro(); };
    const pinta = () => {
      const novo = { rapidas: 'Nova resposta', modelos: 'Novo modelo', etapas: 'Nova coluna', etiquetas: 'Nova etiqueta' }[aba];
      v.innerHTML = `<div class="folha vidro" role="dialog" aria-label="Configurar"><div class="folha-h"><h2>Configurar</h2><button class="ico" type="button" id="fx" aria-label="Fechar">${IC.x}</button></div>
        <div class="abas" role="tablist">${Object.entries(ABAS).map(([k, n]) => `<button type="button" role="tab" data-aba="${k}" class="${k === aba ? 'on' : ''}" aria-selected="${k === aba}">${n}</button>`).join('')}</div>
        <div class="folha-c">${!ok() ? `<div class="jan fora">${IC.aviso}Rode o SQL ${aba === 'rapidas' ? '016' : aba === 'modelos' ? '018' : '017'} no Supabase do Hub para editar aqui.</div>` : ''}
        ${ed ? form() + '<div class="err" id="rerr" hidden></div>'
          : lista().map((r, k) => `<div class="rl" style="animation-delay:${k * 30}ms">${linha(r)}<span class="acoes">${aba === 'etapas' ? `<button class="ico" type="button" data-up="${k}" ${k ? '' : 'disabled'} title="Mover para a esquerda" aria-label="Mover para a esquerda">${IC.cima}</button>` : ''}
            <button class="ico" type="button" data-e="${k}" aria-label="Editar">${IC.lapis}</button>${r.id ? `<button class="ico" type="button" data-d="${k}" aria-label="Excluir">${IC.lixo}</button>` : ''}</span></div>`).join('') || '<div class="vazio">Nada cadastrado ainda.</div>'}</div>
        <div class="folha-r">${ed ? `<button class="pil" type="button" id="rc">Voltar</button><button class="pil ok" type="button" id="rs" ${ok() ? '' : 'disabled'}>${IC.ok}Salvar</button>`
          : `<button class="pil ok" type="button" id="rn" ${ok() ? '' : 'disabled'}>+ ${novo}</button>`}</div></div>`;
      $('#fx').onclick = () => v.remove(); v.onclick = e => { if (e.target === v) v.remove(); };
      v.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; ed = null; pinta(); });
      if (ed) {
        const mn = $('#mn'); if (mn) mn.oninput = e => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''); };
        const ra = $('#ra'); if (ra) ra.oninput = e => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ''); };
        v.querySelectorAll('[data-cor]').forEach(b => b.onclick = () => { ed.cor = b.dataset.cor; v.querySelectorAll('[data-cor]').forEach(x => x.classList.toggle('on', x === b)); $('#fcor').value = ed.cor; });
        const fc = $('#fcor'); if (fc) fc.oninput = e => { ed.cor = e.target.value; v.querySelectorAll('[data-cor]').forEach(x => x.classList.remove('on')); };
        $('#rc').onclick = () => { ed = null; pinta(); };
        $('#rs').onclick = async () => { const b = $('#rs'); b.disabled = true;
          try { await salvar(); await recarregar(); ed = null; pinta(); toast('Salvo'); }
          catch (e) { const r = $('#rerr'); r.textContent = e.message; r.hidden = false; b.disabled = false; } };
        setTimeout(() => { const f = $('#ra') || $('#fn') || $('#mt'); if (f) f.focus(); }, 50);
      } else {
        const n = $('#rn'); if (n) n.onclick = () => { ed = aba === 'rapidas' || aba === 'modelos' ? {} : { cor: PALETA[lista().length % PALETA.length] }; pinta(); };
        v.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { ed = { ...lista()[+b.dataset.e] }; pinta(); });
        v.querySelectorAll('[data-up]').forEach(b => b.onclick = async () => { const k = +b.dataset.up, ids = ETAPAS.map(e => e.id); [ids[k - 1], ids[k]] = [ids[k], ids[k - 1]];
          try { await api('etapaOrdem', { ids }); await recarregar(); pinta(); } catch (e) { toast(e.message, true); } });
        v.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { const r = lista()[+b.dataset.d];
          const msg = aba === 'modelos' ? `Excluir o modelo "${r.titulo}" do Hub? (Na Meta ele continua.)` : aba === 'rapidas' ? `Excluir a resposta /${r.atalho}?` : aba === 'etapas' ? `Excluir a coluna "${r.nome}"? As conversas dela voltam para a etapa inicial.` : `Excluir a etiqueta "${r.nome}"? Ela sai de todos os clientes.`;
          if (!confirm(msg)) return;
          try { await api(aba === 'modelos' ? 'modeloExcluir' : aba === 'rapidas' ? 'rapidaExcluir' : aba === 'etapas' ? 'etapaExcluir' : 'etiquetaExcluir', { id: r.id }); await recarregar(); pinta(); toast('Excluído'); } catch (e) { toast(e.message, true); } });
      }
    };
    pinta();
  }
  $('#cfg').onclick = () => configurar('rapidas');

  // ---------- contexto do cliente ----------
  function desenharContexto() {
    const c = CONV.get(atual), el = $('#ctx'); if (!el) return;
    if (!c) { el.innerHTML = ''; return; }
    const fotos = MSG.filter(m => (m.tipo === 'image') && (m.midia_path || m._url)).slice(-9).reverse();
    el.innerHTML = `<button class="ico fecha-ctx" type="button" data-fx aria-label="Fechar">${IC.x}</button><div class="top">${avatar(c)}<b>${esc(nomeDe(c))}</b><small>${esc(fmtFone(c.telefone))}</small></div>
      <dl><div><dt>Situação</dt><dd>${c.atendido ? 'Atendido' + (c.atendente ? ' por ' + esc(c.atendente) : '') : 'Aguardando resposta'}</dd></div>
      <div><dt>Última mensagem do cliente</dt><dd>${c.ultima_entrada_em ? quando(c.ultima_entrada_em) + (diaDe(c.ultima_entrada_em) === hoje() ? '' : ' · ' + hm(c.ultima_entrada_em)) : '—'}</dd></div></dl>
      ${ETAPAS.length ? `<h4>Etapa</h4><div class="etapas">${ETAPAS.map(e => `<button type="button" data-et="${e.id}" class="${etapaDe(c) === e ? 'on' : ''}" style="--c:${cor(e.cor)}">${esc(e.nome)}</button>`).join('')}</div>` : ''}
      ${crmOk ? `<h4>Etiquetas <a data-cfg="etiquetas">Gerenciar</a></h4><div class="ets">${ETIQ.map(e => `<button type="button" data-tg="${e.id}" class="${(CE.get(c.telefone) || new Set()).has(e.id) ? 'on' : ''}" style="--c:${cor(e.cor)}">${esc(e.nome)}</button>`).join('') || '<small>Nenhuma etiqueta cadastrada.</small>'}</div>` : ''}
      ${fotos.length ? `<h4>Fotos</h4><div class="galeria">${fotos.map(m => `<button type="button" data-id="${esc(m.id)}"><img alt="" ${m._url ? `src="${m._url}"` : `data-p="${esc(m.midia_path)}"`}></button>`).join('')}</div>` : ''}
      <div class="pend">Pedido de atraso e cobranças do cliente vão aparecer aqui quando as tabelas tiverem o telefone para ligar a conversa.</div>`;
    el.onclick = e => {
      const x = e.target.closest('[data-fx]'); if (x) return $('#wa').classList.remove('info');
      const et = e.target.closest('[data-et]'); if (et) return moverEtapa(c.telefone, +et.dataset.et);
      const tg = e.target.closest('[data-tg]'); if (tg) return etiquetar(c.telefone, +tg.dataset.tg);
      if (e.target.closest('[data-cfg]')) return configurar('etiquetas');
      const g = e.target.closest('[data-id]'); if (g) { const m = MSG.find(y => String(y.id) === g.dataset.id); if (m) ver(m); }
    };
    hidratar(el);
  }

  // ---------- tempo real e notificações ----------
  let ctxAudio = null;
  function bip() {
    if (!som) return;
    try { ctxAudio = ctxAudio || new (window.AudioContext || window.webkitAudioContext)(); const t0 = ctxAudio.currentTime;
      [[880, 0], [1320, .09]].forEach(([f, d]) => { const o = ctxAudio.createOscillator(), g = ctxAudio.createGain(); o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(.0001, t0 + d); g.gain.exponentialRampToValueAtTime(.12, t0 + d + .02); g.gain.exponentialRampToValueAtTime(.0001, t0 + d + .22);
        o.connect(g); g.connect(ctxAudio.destination); o.start(t0 + d); o.stop(t0 + d + .24); }); } catch (e) {}
  }
  function avisar(c) {
    bip(); if (!document.hidden || piscando) return; let alt = false;
    piscando = setInterval(() => { alt = !alt; document.title = alt ? `💬 ${nomeDe(c || {})}` : (nAg ? `(${nAg}) ` : '') + 'WPP • Logística e Pagamento · FourLab'; }, 1000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { clearInterval(piscando); piscando = null; mostrarContador(); if (atual) marcarLida(atual); } });
  const mostrarSom = () => { $('#som').innerHTML = som ? IC.som : IC.mudo; $('#som').title = som ? 'Som ligado' : 'Som desligado'; $('#som').setAttribute('aria-label', $('#som').title); $('#som').classList.toggle('on', !som); };
  $('#som').onclick = () => { som = !som; localStorage.setItem('wa-som', som ? '1' : '0'); mostrarSom(); toast(som ? 'Som ligado' : 'Som desligado'); if (som) bip(); }; mostrarSom();

  let tCont, tLista;
  function onConversa(p) {
    const c = p.new; if (!c || !c.telefone) return;
    const velha = CONV.get(c.telefone);
    if (velha && Date.parse(c.atualizado_em) < Date.parse(velha.atualizado_em)) return;   // leitura atrasada não desfaz o que já está na tela
    if (velha || !busca) CONV.set(c.telefone, Object.assign(velha || {}, c));
    if (c.telefone === atual && c.nao_lidas && !document.hidden) marcarLida(atual);
    clearTimeout(tLista); tLista = setTimeout(() => desenharLista(), 60); clearTimeout(tCont); tCont = setTimeout(contarAguardando, 400);
    if (c.telefone === atual) { atualizarCabecalho(); atualizarJanela(); desenharContexto(); }
  }
  function onMensagem(p) {
    const m = p.new; if (!m || !m.telefone) return;
    if (p.eventType === 'INSERT' && m.direcao === 'entrada' && !p.busca) avisarUma(m.telefone, m.criado_em);
    if (m.telefone !== atual) return;
    const i = MSG.findIndex(x => x.id === m.id);
    if (i >= 0) { MSG[i] = Object.assign(MSG[i], m); trocar(MSG[i]); return; }
    if (p.eventType !== 'INSERT') return;
    // nossa própria resposta chegando pelo realtime antes da rota responder
    const t = m.direcao === 'saida' ? MSG.findIndex(x => x._tmp && x._prog == null && (x.texto || '') === (m.texto || '') && !m.midia_path) : -1;
    if (t >= 0) { const tmp = MSG[t]; MSG[t] = m; const el = document.querySelector(`.b[data-id="${tmp.id}"]`); if (el) el.dataset.id = m.id; trocar(m); return; }
    if (m.direcao === 'saida' && m.midia_path && MSG.some(x => x._tmp && x.midia_nome === m.midia_nome)) return;   // arquivo nosso: a confirmação vem da rota
    MSG.push(m); acrescentar(m);
    if (m.direcao === 'entrada' && !document.hidden) marcarLida(atual);
  }
  // um aviso por mensagem, venha ela do tempo real ou da busca
  const AVISADO = new Map();
  function avisarUma(tel, iso) {
    const t = Date.parse(iso) || 0; if (t <= (AVISADO.get(tel) || 0) + 1000) return;
    AVISADO.set(tel, t); avisar(CONV.get(tel) || { telefone: tel });
  }

  // O canal precisa entrar com o token do usuário: sem ele conecta como anônimo e o RLS descarta os eventos sem dar erro.
  let canal = null, tokRt = null, vivo = false, rtOk = false, tCanal, ligando = false;
  const rede = ok => { $('#net').hidden = ok; };
  async function tokenRt() {
    const { data } = await hub.auth.getSession(), tk = data && data.session && data.session.access_token;
    if (tk && tk !== tokRt) { tokRt = tk; await hub.realtime.setAuth(tk); }
    return tk;
  }
  async function ligarCanal() {
    clearTimeout(tCanal); if (ligando) return; ligando = true;
    try {
      if (canal) { const velho = canal; canal = null; await hub.removeChannel(velho); }
      if (!await tokenRt()) { rede(false); tCanal = setTimeout(ligarCanal, 5000); return; }
      const ouvir = f => p => { rtOk = true; f(p); };
      const este = canal = hub.channel('whatsapp-hub-' + Date.now())
        .on('postgres_changes', { event: '*', schema: 'whatsapp_hub', table: 'conversas' }, ouvir(onConversa))
        .on('postgres_changes', { event: '*', schema: 'whatsapp_hub', table: 'mensagens' }, ouvir(onMensagem))
        .on('postgres_changes', { event: '*', schema: 'whatsapp_hub', table: 'conversa_etiquetas' }, p => {
          const x = p.eventType === 'DELETE' ? p.old : p.new; if (!x || !x.telefone) return;
          const s = CE.get(x.telefone) || new Set(); CE.set(x.telefone, s);
          p.eventType === 'DELETE' ? s.delete(x.etiqueta_id) : s.add(x.etiqueta_id);
          desenharLista(); if (x.telefone === atual) desenharContexto();
        });
      este.subscribe((st, e) => {
        if (este !== canal) return;
        vivo = st === 'SUBSCRIBED'; rede(vivo);
        if (vivo) { clearTimeout(tCanal); sincronizar(); }
        else { rtOk = false; console.warn('WhatsApp, tempo real:', st, e && e.message ? e.message : ''); clearTimeout(tCanal); tCanal = setTimeout(ligarCanal, 5000); }
      });
    } catch (e) { rede(false); tCanal = setTimeout(ligarCanal, 5000); }
    finally { ligando = false; }
  }
  hub.auth.onAuthStateChange(() => { setTimeout(() => tokenRt().catch(() => {}), 0); });

  // ---------- busca de segurança: pega o que o tempo real não trouxe ----------
  const BASE = ['nome', 'ultimo_texto', 'ultima_msg_em', 'ultima_entrada_em', 'nao_lidas', 'atendido', 'atendente', 'etapa_id'];
  let sinc = false, tSinc;
  async function sincronizar() {
    if (sinc) return; sinc = true;
    try {
      await tokenRt();
      const tel = atual, b = busca;
      const [rc, rm] = await Promise.all([consultaConversas().range(0, PAG - 1), tel && pronta === tel ? ultimas(tel) : null]);
      if (rc.error) throw rc.error;
      if (b === busca) rc.data.forEach(c => {
        const v = CONV.get(c.telefone); if (v && !BASE.some(k => (v[k] ?? null) !== (c[k] ?? null))) return;
        const nova = c.ultima_entrada_em && (!v || Date.parse(c.ultima_entrada_em) > (Date.parse(v.ultima_entrada_em) || 0));
        if (nova) rtOk = false;
        onConversa({ new: c }); if (nova && c.nao_lidas) avisarUma(c.telefone, c.ultima_entrada_em);
      });
      if (rm && !rm.error && tel === atual && pronta === tel) juntar(rm.data.reverse());
      if (vivo) rede(true);
    } catch (e) { rede(false); }
    finally { sinc = false; agendar(); }
  }
  // compara as últimas 50 por id e status; não repete mensagem nem mexe no texto digitado
  function juntar(L) {
    const reais = MSG.filter(x => !x._tmp), ids = new Set(reais.map(x => x.id)), ult = reais.length ? reais[reais.length - 1].criado_em : '';
    if (L.length === PAGM && !L.some(m => ids.has(m.id))) {   // ficou longe demais: recomeça das últimas
      const fim = noFim(); MSG = L.concat(MSG.filter(x => x._tmp)); temMaisMsg = true; desenharTudo(); if (fim) $('#ms').scrollTop = $('#ms').scrollHeight; return; }
    let meio = false;
    for (const m of L) {
      const v = MSG.find(x => x.id === m.id);
      if (v) { if (v.status !== m.status || v.erro !== m.erro || v.midia_path !== m.midia_path) onMensagem({ eventType: 'UPDATE', new: m }); }
      else if (Date.parse(m.criado_em) >= (Date.parse(ult) || 0)) onMensagem({ eventType: 'INSERT', new: m, busca: true });
      else if (L.length === PAGM || !temMaisMsg || m.criado_em > MSG[0].criado_em) { MSG.push(m); meio = true; }
    }
    if (meio) { const el = $('#ms'), y = el.scrollTop, h = el.scrollHeight, fim = noFim();
      MSG.sort((a, b) => Date.parse(a.criado_em) - Date.parse(b.criado_em)); desenharTudo(); el.scrollTop = fim ? el.scrollHeight : y + el.scrollHeight - h; }
  }
  // até o tempo real entregar o primeiro evento (ou se ele falhar), busca a cada 4 s; depois, a cada 20 s
  function agendar() { clearTimeout(tSinc); tSinc = setTimeout(sincronizar, document.hidden || (vivo && rtOk) ? 20e3 : 4e3); }
  const voltar = () => { if (!vivo) ligarCanal(); sincronizar(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden) voltar(); });
  addEventListener('online', voltar); addEventListener('offline', () => rede(false));

  addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('.veu,.luz,.pop') && atual && innerWidth <= 860) $('#volta').click(); });
  await Promise.all([carregarConversas(), contarAguardando(), carregarRapidas(), carregarCrm(), carregarModelos()]);
  ligarCanal(); agendar();
  setVista(localStorage.getItem('wa-vista') === 'quadro' ? 'quadro' : 'lista');
})();
