// RNC (recebimento ou pedidos avariados): formulário (celular primeiro), registros e códigos de avaria. Fala com /api/rnc.
// O que muda entre os tipos (campos, colunas, CSV) vem de window.RNC_CFG, definido na página; sem ele, é o de recebimento.
(async () => {
  const C = window.RNC_CFG || {
    tipo: 'recebimento', pagina: 'rnc', maxFotos: 8, arquivo: 'rnc_recebimento',
    obrig: [['nf', 'o número da NF'], ['transportadora', 'a transportadora'], ['fornecedor', 'o nome do fornecedor'], ['item_nome', 'o nome do item'], ['item_codigo', 'o código do item'], ['codigo_avaria', 'o código da avaria'], ['descricao', 'a descrição da avaria']],
    campos: ['nf', 'transportadora', 'fornecedor', 'item_nome', 'item_codigo', 'codigo_avaria', 'descricao'],
    manter: ['nf', 'transportadora', 'fornecedor'], limpar: ['item_nome', 'item_codigo', 'descricao'],
    busca: ['nf', 'fornecedor', 'item_nome', 'item_codigo', 'transportadora', 'codigo_avaria', 'avaria_descricao'],
    colunas: [['Recebimento', r => dBR(r.data_recebimento)], ['NF', r => esc(r.nf)], ['Fornecedor', r => esc(r.fornecedor)], ['Item', r => `${esc(r.item_nome)} <span style="opacity:.55">(${esc(r.item_codigo)})</span>`]],
    detalhe: [['Data de recebimento', r => dBR(r.data_recebimento)], ['Número da NF', r => esc(r.nf)], ['Transportadora', r => esc(r.transportadora)], ['Fornecedor', r => esc(r.fornecedor)], ['Item', r => `${esc(r.item_nome)} (código ${esc(r.item_codigo)})`]],
    csv: [['Recebimento', r => dBR(r.data_recebimento)], ['NF', r => r.nf], ['Transportadora', r => r.transportadora], ['Fornecedor', r => r.fornecedor], ['Item', r => r.item_nome], ['Código do item', r => r.item_codigo]],
  };
  const u = await GESTAO.entrar('@' + C.pagina);
  if (!u) return;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dBR = iso => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—';
  const hoje = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const nRNC = n => 'RNC-' + String(n).padStart(4, '0');
  const nEst = n => 'EM-' + String(n).padStart(4, '0');
  const gravPill = g => g ? `<span class="r-pill" style="${g === 'Crítica' ? 'background:#fdecea;color:#c0392b' : g === 'Maior' ? 'background:#fff1e6;color:#b5680a' : ''}">${esc(g)}</span>` : '';
  const solPill = r => r.solucao ? `<span class="r-pill" style="background:var(--green-soft,#e4f6ea);color:var(--green,#1f8a4c)">${esc(r.solucao.solucao)}</span>` : '<span class="r-pill" style="background:#fff4c9;color:#8a6a00">Pendente</span>';

  const B = window.RNC_ADAPTER(C.tipo);
  if (B.aviso) { const a = document.createElement('div'); a.className = 'aviso'; a.style.cssText = 'background:#fff4c9;border:1px solid #f5e39a;color:#6b5200;border-radius:14px;padding:10px 14px;font-size:12.5px;margin-bottom:14px;max-width:880px'; a.textContent = B.aviso; $('.r-tabs').before(a); }

  // ---- abas ----
  let aba = 'nova';
  function mostrar(v) {
    aba = v;
    ['nova', 'lista', 'detalhe', 'codigos', ...(C.extras || [])].forEach(x => { $('#v-' + x).hidden = x !== v; });
    document.querySelectorAll('.r-tab').forEach(t => t.classList.toggle('on', t.dataset.v === (v === 'detalhe' ? 'lista' : v)));
    if (v === 'lista') carregarLista();
    if (v === 'codigos') carregarCodigos();
    window.scrollTo(0, 0);
  }
  document.querySelectorAll('.r-tab').forEach(t => t.onclick = () => mostrar(t.dataset.v));

  // ---- formulário ----
  const fotos = [];   // { blob, ext, url }
  // campos BPF (nível 1), iguais em todos os tipos: entram depois da descrição
  const GRAV = { 'Crítica': 'Risco à saúde do consumidor: avaliar recall', 'Maior': 'Não pode ser usado/vendido, sem risco à saúde', 'Menor': 'Embalagem/transporte sem afetar o produto' };
  $('#descricao').closest('label').insertAdjacentHTML('afterend', `
    <label class="r-f">Lote<input id="lote" autocomplete="off" autocapitalize="characters" placeholder="Lote da MP ou do produto acabado"></label>
    <label class="r-f">Gravidade<select id="gravidade"><option value="">Escolha…</option>${Object.entries(GRAV).map(([k, v]) => `<option value="${k}">${k} · ${v}</option>`).join('')}</select></label>
    <label class="r-f">Ação imediata<select id="acao_imediata"><option value="">Escolha…</option>${['Segregado/quarentena', 'Devolvido ao fornecedor', 'Reposto ao cliente', 'Reembolsado', 'Descartado', 'Sem ação necessária'].map(o => `<option>${o}</option>`).join('')}</select></label>
    <label class="r-f">Detalhe da ação<input id="tratativa" autocomplete="off" placeholder="Opcional"></label>
    <div class="r-f full" id="avCrit" hidden style="background:#fdecea;color:#c0392b;border-radius:12px;padding:10px 14px;font-weight:700">RNC crítica: ao salvar, o Hub abre um estudo de melhoria e avisa a RT e o Waldo por e-mail.</div>`);
  $('#gravidade').onchange = () => { $('#avCrit').hidden = $('#gravidade').value !== 'Crítica'; };
  C.obrig.push(['lote', 'o lote'], ['gravidade', 'a gravidade'], ['acao_imediata', 'a ação imediata']);
  C.campos.push('lote', 'gravidade', 'acao_imediata', 'tratativa');
  C.limpar.push('lote', 'gravidade', 'acao_imediata', 'tratativa');
  C.busca.push('lote');
  C.csv.push(['Lote', r => r.lote], ['Gravidade', r => r.gravidade], ['Ação imediata', r => r.acao_imediata], ['Detalhe da ação', r => r.tratativa], ['Estudo', r => r.estudo_numero ? nEst(r.estudo_numero) : '']);
  $('#data').value = hoje();
  async function carregarOpcoes() {
    try {
      const o = await B.opcoes(), atual = $('#codigo_avaria').value;
      $('#codigo_avaria').innerHTML = '<option value="">Escolha…</option>' + o.codigos.map(c => `<option value="${esc(c.codigo)}">${esc(c.codigo)} - ${esc(c.descricao)}</option>`).join('');
      $('#codigo_avaria').value = atual;
      if (o.podeGerenciar) $('#tabCodigos').hidden = false;
    } catch (e) { mostrarErro(e.message); }
  }
  await carregarOpcoes();

  function mostrarErro(m) { const e = $('#erro'); e.textContent = m; e.style.display = m ? 'block' : 'none'; if (m) e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }

  async function reduzir(file) {   // foto do celular tem vários MB: reduz para ~1600 px antes de enviar
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
      if (blob) return { blob, ext: 'jpg' };
    } catch (e) { /* formato que o navegador não lê (ex.: HEIC no Chrome): envia o original */ }
    return { blob: file, ext: ((file.name || '').split('.').pop() || 'jpg').toLowerCase() };
  }
  function desenharFotos() {
    $('#fotos').innerHTML = fotos.map((f, i) => `<div class="r-foto"><img src="${f.url}" alt=""><button type="button" data-i="${i}" aria-label="Remover foto">×</button></div>`).join('');
    $('#fotos').querySelectorAll('button').forEach(b => b.onclick = () => { URL.revokeObjectURL(fotos[b.dataset.i].url); fotos.splice(b.dataset.i, 1); desenharFotos(); });
  }
  async function addFotos(lista) {
    for (const file of lista) {
      if (fotos.length >= C.maxFotos) { mostrarErro(`O limite é de ${C.maxFotos} fotos por RNC.`); break; }
      const r = await reduzir(file); fotos.push({ ...r, url: URL.createObjectURL(r.blob) });
    }
    desenharFotos();
  }
  $('#btCamera').onclick = () => $('#inCamera').click();
  $('#btGaleria').onclick = () => $('#inGaleria').click();
  $('#inCamera').onchange = async e => { await addFotos([...e.target.files]); e.target.value = ''; };
  $('#inGaleria').onchange = async e => { await addFotos([...e.target.files]); e.target.value = ''; };

  $('#form').onsubmit = async ev => {
    ev.preventDefault(); mostrarErro('');
    const v = id => $('#' + id).value.trim();
    for (const [id, nome] of C.obrig) if (!v(id)) { mostrarErro('Preencha ' + nome + '.'); $('#' + id).focus(); return; }
    if (!v('data')) { mostrarErro('Informe a data de recebimento.'); return; }
    const btn = $('#enviar'); btn.disabled = true; const rotulo = btn.textContent;
    try {
      btn.textContent = fotos.length ? 'Enviando fotos…' : 'Salvando…';
      const dados = { data_recebimento: v('data') }; C.campos.forEach(k => { dados[k] = v(k); });
      const r = await B.criar(dados, fotos.map(f => ({ blob: f.blob, ext: f.ext })), (i, n) => { btn.textContent = `Enviando foto ${i} de ${n}…`; });
      sucesso(r.numero, r);
    } catch (e) { mostrarErro(e.message); }
    btn.disabled = false; btn.textContent = rotulo;
  };

  function sucesso(numero, r = {}) {
    $('#form').hidden = true;
    const ok = $('#ok'); ok.hidden = false;
    ok.innerHTML = `<h2>✔ ${nRNC(numero)} registrada</h2><div>O registro foi salvo com ${fotos.length} foto(s).</div>${r.estudo ? `<div style="margin-top:6px"><b>Estudo de melhoria ${nEst(r.estudo)} aberto.</b></div>` : ''}${r.aviso ? `<div style="margin-top:6px;color:#b5680a">Atenção: ${esc(r.aviso)}</div>` : ''}
      <div class="r-btns"><button class="r-btn main" id="outra">Registrar outra avaria da mesma NF</button><button class="r-btn sec" id="nova">Nova RNC</button></div>`;
    const limpar = manter => {
      C.manter.forEach(id => { if (!manter) $('#' + id).value = ''; });
      C.limpar.forEach(id => $('#' + id).value = '');
      $('#codigo_avaria').value = ''; if (!manter) $('#data').value = hoje();
      fotos.splice(0).forEach(f => URL.revokeObjectURL(f.url)); desenharFotos();
      ok.hidden = true; $('#form').hidden = false; mostrarErro(''); window.scrollTo(0, 0);
    };
    $('#outra').onclick = () => limpar(true); $('#nova').onclick = () => limpar(false);
    window.scrollTo(0, 0);
  }

  // ---- registros ----
  let registros = [];
  async function carregarLista() {
    $('#lista').innerHTML = `<tr><td colspan="${C.colunas.length + 4}" style="padding:18px">Carregando…</td></tr>`;
    try { registros = await B.listar(); desenharLista(); }
    catch (e) { $('#lista').innerHTML = `<tr><td colspan="${C.colunas.length + 4}" style="padding:18px">${esc(e.message)}</td></tr>`; }
  }
  function desenharLista() {
    const q = $('#busca').value.trim().toLowerCase();
    const L = registros.filter(r => !q || [nRNC(r.numero), ...C.busca.map(k => r[k])].join(' ').toLowerCase().includes(q));
    $('#lista').innerHTML = L.length ? L.map(r => `<tr class="lk" data-id="${r.id}"><td data-l="Nº"><b>${nRNC(r.numero)}</b></td>${C.colunas.map(([l, fn]) => `<td data-l="${l}">${fn(r)}</td>`).join('')}<td data-l="Avaria"><span class="r-pill">${esc(r.codigo_avaria)} · ${esc(r.avaria_descricao)}</span> ${gravPill(r.gravidade)}</td><td data-l="Solução">${solPill(r)}</td><td data-l="Fotos">${r.fotos}</td></tr>`).join('')
      : `<tr><td colspan="${C.colunas.length + 4}" style="padding:18px">Nenhuma RNC encontrada.</td></tr>`;
    $('#lista').querySelectorAll('tr.lk').forEach(tr => tr.onclick = () => abrirDetalhe(tr.dataset.id));
  }
  $('#busca').oninput = desenharLista;
  $('#btCsv').onclick = () => {
    const cab = ['RNC', ...C.csv.map(c => c[0]), 'Código da avaria', 'Avaria', 'Solução', 'Obs. da solução', 'Fotos', 'Registrado por', 'Registrado em'];
    const linhas = registros.map(r => [nRNC(r.numero), ...C.csv.map(c => c[1](r)), r.codigo_avaria, r.avaria_descricao, r.solucao ? r.solucao.solucao : 'Pendente', r.solucao ? r.solucao.observacao : '', r.fotos, r.registrado_por, new Date(r.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })]);
    const csv = '﻿' + [cab, ...linhas].map(l => l.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = C.arquivo + '_' + hoje() + '.csv'; a.click();
  };
  async function abrirDetalhe(id) {
    mostrar('detalhe'); $('#detalhe').innerHTML = 'Carregando…';
    try {
      const r = await B.detalhe(id);
      $('#detalhe').innerHTML = `<div class="r-btns no-print" style="margin-bottom:16px"><button class="r-btn sec" id="volta">← Voltar</button><button class="r-btn sec" onclick="window.print()">Imprimir / PDF</button></div>
        <h2 style="margin-bottom:12px">${nRNC(r.numero)}</h2>
        <dl>${C.detalhe.map(([l, fn]) => `<dt>${l}</dt><dd>${fn(r)}</dd>`).join('')}<dt>Código da avaria</dt><dd>${esc(r.codigo_avaria)} - ${esc(r.avaria_descricao)}</dd><dt>Descrição</dt><dd>${esc(r.descricao)}</dd>${r.observacao ? `<dt>Observação</dt><dd>${esc(r.observacao)}</dd>` : ''}
        <dt>Lote</dt><dd>${esc(r.lote || '—')}</dd><dt>Gravidade</dt><dd>${gravPill(r.gravidade) || '—'}</dd><dt>Ação imediata</dt><dd>${esc(r.acao_imediata || '—')}${r.tratativa ? ' · ' + esc(r.tratativa) : ''}</dd>
        <dt>Estudo de melhoria</dt><dd>${r.estudo_numero ? '<b>' + nEst(r.estudo_numero) + '</b>' : '—'}</dd>
        <dt>Registrado por</dt><dd>${esc(r.registrado_por)} em ${new Date(r.created_at).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</dd>
        <dt>Solução</dt><dd>${r.solucao ? `<b>${esc(r.solucao.solucao)}</b>${r.solucao.observacao ? ' · ' + esc(r.solucao.observacao) : ''}<br><span style="opacity:.6">${esc(r.solucao.registrado_por_nome)} em ${new Date(r.solucao.registrado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</span>` : '<span class="r-pill" style="background:#fff4c9;color:#8a6a00">Pendente</span>'}</dd></dl>
        ${r.opcoesSolucao ? `<div class="no-print" style="margin-top:14px;padding:14px;border:1px solid rgba(0,0,0,.1);border-radius:14px;background:rgba(255,255,255,.7)">
          <b style="display:block;margin-bottom:8px">${r.solucao ? 'Alterar solução' : 'Registrar solução'}</b>
          <select id="solSel" style="width:100%;padding:11px;border-radius:12px;border:1px solid rgba(0,0,0,.18);font:inherit;margin-bottom:8px"><option value="">Escolha a ação tomada…</option>${r.opcoesSolucao.map(o => `<option ${r.solucao && r.solucao.solucao === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
          <textarea id="solObs" placeholder="Detalhes (nº do novo pedido, valor ressarcido, crédito…)" maxlength="2000" style="width:100%;min-height:64px;padding:11px;border-radius:12px;border:1px solid rgba(0,0,0,.18);font:inherit;margin-bottom:8px">${esc(r.solucao ? r.solucao.observacao || '' : '')}</textarea>
          <button class="r-btn main" id="solOk">Salvar solução</button> <span id="solMsg" style="margin-left:8px;font-weight:700;font-size:13px"></span></div>` : ''}
        <h3 style="margin:18px 0 6px">Fotos (${r.fotos.length})</h3>${r.fotos.length ? '<div class="r-galeria">' + r.fotos.map(f => `<a href="${esc(f)}" target="_blank" rel="noopener"><img src="${esc(f)}" alt="Foto da avaria" loading="lazy"></a>`).join('') + '</div>' : '<div style="opacity:.6">Sem fotos.</div>'}`;
      $('#volta').onclick = () => mostrar('lista');
      const ok = $('#solOk'); if (ok) ok.onclick = async () => {
        const m = $('#solMsg'); ok.disabled = true; m.style.color = ''; m.textContent = 'Salvando…';
        try { await B.salvarSolucao(id, { solucao: $('#solSel').value, observacao: $('#solObs').value }); await carregarLista(); await abrirDetalhe(id); }
        catch (e) { ok.disabled = false; m.style.color = 'var(--red,#c0392b)'; m.textContent = e.message; }
      };
    } catch (e) { $('#detalhe').innerHTML = `<div class="r-btns no-print"><button class="r-btn sec" id="volta">← Voltar</button></div><p style="margin-top:12px">${esc(e.message)}</p>`; $('#volta').onclick = () => mostrar('lista'); }
  }

  // ---- códigos de avaria ----
  async function carregarCodigos(corpo) {
    try {
      const lista = corpo ? await B.salvarCodigo(corpo) : await B.codigos();
      if (corpo) carregarOpcoes();   // a lista do formulário acompanha
      $('#codigos').innerHTML = lista.map(c => `<div class="r-cod" data-c="${esc(c.codigo)}"><b>${esc(c.codigo)}</b><input type="text" value="${esc(c.descricao)}" class="d"><label class="ac" style="display:flex;gap:6px;align-items:center;font-size:13px"><input type="checkbox" class="a" ${c.ativo ? 'checked' : ''}> Ativo</label><div class="ac"><button class="r-btn sec s">Salvar</button></div></div>`).join('');
      $('#codigos').querySelectorAll('.r-cod').forEach(el => el.querySelector('.s').onclick = async () => {
        try { await carregarCodigos({ codigo: el.dataset.c, descricao: el.querySelector('.d').value, ativo: el.querySelector('.a').checked }); $('#erroCod').style.display = 'none'; }
        catch (e) { $('#erroCod').textContent = e.message; $('#erroCod').style.display = 'block'; }
      });
    } catch (e) { if (corpo) throw e; $('#codigos').textContent = e.message; }
  }
  $('#ncAdd').onclick = async () => {
    try { await carregarCodigos({ codigo: $('#ncCod').value, descricao: $('#ncDesc').value, ativo: true }); $('#ncCod').value = ''; $('#ncDesc').value = ''; $('#erroCod').style.display = 'none'; }
    catch (e) { $('#erroCod').textContent = e.message; $('#erroCod').style.display = 'block'; }
  };
  // códigos novos entram na lista do formulário na próxima abertura
})();
