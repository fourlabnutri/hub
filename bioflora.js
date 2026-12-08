// Bioflora: registro de matéria-prima transferida e produção feita para a Bioflora (para cobrança). Fala com /api/lab (ações bio*).
(async () => {
  if (typeof GESTAO !== 'undefined' && !(await GESTAO.entrar('@bioflora'))) return;
  const hub = window.supabase.createClient(HUB_CONFIG.SUPABASE_URL, HUB_CONFIG.SUPABASE_ANON_KEY);
  async function api(acao, corpo = {}) {
    const { data } = await hub.auth.getSession();
    const r = await fetch('/api/lab', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ acao, ...corpo }) });
    const j = await r.json().catch(() => ({ erro: 'resposta inválida' })); if (!r.ok) throw new Error(j.erro || 'erro ' + r.status); return j;
  }
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dBR = iso => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—';
  const N = v => v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  const BRL = v => 'R$ ' + (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const HOJE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  $('#tData').value = $('#pData').value = HOJE; $('#hMes').value = HOJE.slice(0, 7);

  function mostrar(a) { ['transf', 'prod', 'hist'].forEach(x => $('#s-' + x).hidden = x !== a); $('#okBox').hidden = true;
    document.querySelectorAll('#abas button').forEach(b => b.classList.toggle('on', b.dataset.a === a)); if (a === 'hist') carregar(); }
  document.querySelectorAll('#abas button').forEach(b => b.onclick = () => mostrar(b.dataset.a));

  async function enviar(tipo, campos, errId, btnId, limpar) {
    const e = $(errId), bt = $(btnId); e.hidden = true; bt.disabled = true;
    try {
      await api('bioSalvar', { tipo, ...campos });
      limpar.forEach(id => $(id).value = '');
      $('#okBox').innerHTML = `<h2>${tipo === 'producao' ? 'Produção registrada' : 'Transferência registrada'}</h2><div>${esc(campos.produto)} · ${esc(campos.quantidade)} ${esc(campos.unidade)}</div>`;
      $('#okBox').hidden = false;
    } catch (x) { e.textContent = x.message; e.hidden = false; }
    bt.disabled = false;
  }
  $('#fT').onsubmit = ev => { ev.preventDefault(); enviar('transferencia', { data: $('#tData').value, lote: $('#tLote').value, produto: $('#tProd').value, quantidade: $('#tQtd').value, unidade: $('#tUn').value,
    data_fabricacao: $('#tFab').value, data_validade: $('#tVal').value, nota_fiscal: $('#tNf').value, fornecedor: $('#tForn').value, valor_unitario: $('#tVu').value, observacao: $('#tObs').value },
    '#tErro', '#tOk', ['#tLote', '#tProd', '#tQtd', '#tFab', '#tVal', '#tNf', '#tForn', '#tVu', '#tObs']); };
  $('#fP').onsubmit = ev => { ev.preventDefault(); enviar('producao', { data: $('#pData').value, lote: $('#pLote').value, produto: $('#pProd').value, quantidade: $('#pQtd').value, unidade: $('#pUn').value,
    valor_unitario: $('#pVu').value, observacao: $('#pObs').value }, '#pErro', '#pOk', ['#pLote', '#pProd', '#pQtd', '#pVu', '#pObs']); };

  let H = { transferencias: [], producao: [] };
  const total = r => r.valor_unitario != null ? r.valor_unitario * r.quantidade : null;
  async function carregar() {
    $('#hLista').innerHTML = '<div class="empty">Carregando…</div>';
    try { H = await api('bioListar', { mes: $('#hMes').value }); desenhar(); } catch (e) { $('#hLista').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }
  function desenhar() {
    const L = [...H.transferencias.map(r => ({ ...r, tp: 'MP' })), ...H.producao.map(r => ({ ...r, tp: 'Produção' }))].sort((a, b) => String(b.data).localeCompare(a.data));
    const vT = H.transferencias.reduce((s, r) => s + (total(r) || 0), 0), vP = H.producao.reduce((s, r) => s + (total(r) || 0), 0);
    $('#hTot').innerHTML = `<b>${H.transferencias.length}</b> transferências · ${BRL(vT)} &nbsp; <b>${H.producao.length}</b> produções · ${BRL(vP)} &nbsp; <b>Total ${BRL(vT + vP)}</b>`;
    $('#hLista').innerHTML = L.length ? `<div class="rl b cab"><span>Data</span><span>Tipo</span><span>Produto</span><span>Quantidade</span><span>Valor</span><span>Lote · NF</span></div>` +
      L.map(r => `<div class="rl b"><span>${dBR(r.data)}</span><span class="pill">${r.tp}</span><span><b>${esc(r.produto)}</b><small>${esc(r.registrado_por_nome || '')}${r.observacao ? ' · ' + esc(r.observacao) : ''}</small></span><span>${N(r.quantidade)} ${esc(r.unidade || '')}</span><span>${total(r) != null ? BRL(total(r)) : '—'}</span><span>${esc(r.lote || '—')}${r.nota_fiscal ? ' · NF ' + esc(r.nota_fiscal) : ''}</span></div>`).join('')
      : '<div class="empty">Nada registrado neste mês.</div>';
  }
  $('#hMes').onchange = carregar;
  $('#hCsv').onclick = () => {
    const cab = ['Tipo', 'Data', 'Lote', 'Produto', 'Quantidade', 'Unidade', 'Fabricação', 'Validade', 'Nota fiscal', 'Fornecedor', 'Valor unitário', 'Valor total', 'Observação', 'Registrado por'];
    const n = v => v == null ? '' : String(v).replace('.', ',');
    const rows = [...H.transferencias.map(r => ['Transferência de MP', r]), ...H.producao.map(r => ['Produção', r])].map(([t, r]) => [t, dBR(r.data), r.lote, r.produto, n(r.quantidade), r.unidade,
      r.data_fabricacao ? dBR(r.data_fabricacao) : '', r.data_validade ? dBR(r.data_validade) : '', r.nota_fiscal, r.fornecedor, n(r.valor_unitario), n(total(r)), r.observacao, r.registrado_por_nome]);
    const txt = '﻿' + [cab, ...rows].map(l => l.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = 'bioflora_' + $('#hMes').value + '.csv'; a.click();
  };
})();
