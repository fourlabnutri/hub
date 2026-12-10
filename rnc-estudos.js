// Estudos de melhoria (nível 2 da RNC): causa raiz 6M, ações, prazo, eficácia e aprovação da RT. Fala com /api/rnc, tipo 'estudos'.
(async () => {
  if (typeof GESTAO !== 'undefined' && !(await GESTAO.entrar('@rnc-estudos'))) return;
  const hub = window.supabase.createClient(HUB_CONFIG.SUPABASE_URL, HUB_CONFIG.SUPABASE_ANON_KEY);
  async function api(acao, corpo = {}) {
    const { data } = await hub.auth.getSession();
    const r = await fetch('/api/rnc', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ acao, tipo: 'estudos', ...corpo }) });
    const j = await r.json().catch(() => ({ erro: 'resposta inválida' })); if (!r.ok) throw new Error(j.erro || 'erro ' + r.status); return j;
  }
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dBR = iso => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—';
  const nEst = n => 'EM-' + String(n).padStart(4, '0'), nRnc = n => 'RNC-' + String(n).padStart(4, '0');
  const HOJE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const stCls = s => 'st-' + String(s).split(' ')[0];
  let D = { estudos: [], rncs: [], opcoes: { status: [], m6: [], tipos: {} } }, atual = null, sel = new Set(), rt = null;

  const rotRnc = r => `${nRnc(r.numero)} · ${D.opcoes.tipos[r.tipo] || r.tipo} · ${esc(r.codigo_avaria)} ${esc(r.avaria_descricao)} · ${esc(r.produto_nome || r.item_nome || '')}${r.lote ? ' · lote ' + esc(r.lote) : ''}`;
  const rncDe = id => D.rncs.find(r => r.id === id);

  async function carregar() {
    $('#lista').innerHTML = '<div class="empty">Carregando…</div>';
    try {
      D = await api('listar');
      $('#fSt').innerHTML = '<option value="">Todos</option>' + D.opcoes.status.map(s => `<option>${s}</option>`).join('');
      $('#status').innerHTML = D.opcoes.status.map(s => `<option>${s}</option>`).join('');
      $('#m6').innerHTML = '<option value="">Escolha…</option>' + D.opcoes.m6.map(s => `<option>${s}</option>`).join('');
      desenhar();
    } catch (e) { $('#lista').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }
  const filtrados = () => D.estudos.filter(e => !$('#fSt').value || e.status === $('#fSt').value);
  function desenhar() {
    const L = filtrados(), abertos = D.estudos.filter(e => e.status !== 'encerrado'), venc = abertos.filter(e => e.prazo && e.prazo < HOJE).length;
    $('#tot').innerHTML = `<b>${abertos.length}</b> em aberto · <b${venc ? ' style="color:var(--orange)"' : ''}>${venc}</b> com prazo vencido`;
    $('#lista').innerHTML = L.length ? `<div class="est cab"><span>Nº</span><span>Motivo</span><span>RNCs</span><span>Status</span><span>Prazo</span><span>Responsável</span></div>` +
      L.map(e => `<div class="est" data-id="${e.id}"><b>${nEst(e.numero)}</b><span><span class="pill ${e.motivo_abertura === 'Crítica' ? 'crit' : ''}">${esc(e.motivo_abertura)}</span></span>
        <span>${e.rnc_ids.map(id => { const r = rncDe(id); return r ? nRnc(r.numero) : '?'; }).join(', ')}<small>${esc(e.causa_raiz_6m || '')}${e.causa_raiz ? ' · ' + esc(e.causa_raiz.slice(0, 80)) : ''}</small></span>
        <span><span class="pill ${stCls(e.status)}">${esc(e.status)}</span></span><span${e.prazo && e.prazo < HOJE && e.status !== 'encerrado' ? ' style="color:var(--orange);font-weight:800"' : ''}>${dBR(e.prazo)}</span><span>${esc(e.responsavel || '—')}</span></div>`).join('')
      : '<div class="empty">Nenhum estudo.</div>';
    document.querySelectorAll('.est[data-id]').forEach(el => el.onclick = () => abrir(D.estudos.find(e => e.id === el.dataset.id)));
  }
  $('#fSt').onchange = desenhar;

  function desenharRncs() {
    const q = $('#bRnc').value.trim().toLowerCase();
    const L = D.rncs.filter(r => sel.has(r.id) || !q || rotRnc(r).toLowerCase().includes(q));
    $('#rncs').innerHTML = L.map(r => `<label><input type="checkbox" value="${r.id}" ${sel.has(r.id) ? 'checked' : ''}>${rotRnc(r)}</label>`).join('') || '<div class="empty">Nenhuma RNC.</div>';
    $('#rncs').querySelectorAll('input').forEach(i => i.onchange = () => { i.checked ? sel.add(i.value) : sel.delete(i.value); });
  }
  $('#bRnc').oninput = desenharRncs;
  function setRt(v) { rt = v; document.querySelectorAll('#rt button').forEach(b => b.classList.toggle('on', v != null && (b.dataset.v === '1') === v)); }
  document.querySelectorAll('#rt button').forEach(b => b.onclick = () => setRt(rt === (b.dataset.v === '1') ? null : b.dataset.v === '1'));

  function abrir(e) {
    atual = e || null; sel = new Set(e ? e.rnc_ids : []);
    $('#eTit').textContent = e ? nEst(e.numero) : 'Novo estudo';
    const v = (id, x) => { $('#' + id).value = x == null ? '' : x; };
    v('motivo', e ? e.motivo_abertura : 'Reincidência'); v('status', e ? e.status : 'aberto'); v('m6', e && e.causa_raiz_6m); v('resp', e && e.responsavel);
    v('causa', e && e.causa_raiz); v('corr', e && e.acao_corretiva); v('prev', e && e.acao_preventiva); v('prazo', e && e.prazo);
    v('efic', e && e.verificacao_eficacia); v('vPor', e && e.verificado_por); v('vEm', e && e.verificado_em); setRt(e ? e.aprovado_rt : null);
    $('#bRnc').value = ''; desenharRncs(); $('#erro').hidden = true; mostrar('form');
  }
  function mostrar(a) {
    $('#s-lista').hidden = a !== 'lista'; $('#s-form').hidden = a !== 'form';
    document.querySelectorAll('#abas button').forEach(b => b.classList.toggle('on', b.dataset.a === a)); window.scrollTo(0, 0);
  }
  $('#abas').querySelector('[data-a="lista"]').onclick = () => mostrar('lista');
  $('#abaForm').onclick = () => abrir(null);
  $('#cancelar').onclick = () => mostrar('lista');

  $('#fE').onsubmit = async ev => {
    ev.preventDefault(); const er = $('#erro'), bt = $('#ok'); er.hidden = true; bt.disabled = true;
    try {
      await api('salvar', { id: atual && atual.id, rnc_ids: [...sel], motivo_abertura: $('#motivo').value, status: $('#status').value, causa_raiz_6m: $('#m6').value, responsavel: $('#resp').value,
        causa_raiz: $('#causa').value, acao_corretiva: $('#corr').value, acao_preventiva: $('#prev').value, prazo: $('#prazo').value,
        verificacao_eficacia: $('#efic').value, verificado_por: $('#vPor').value, verificado_em: $('#vEm').value, aprovado_rt: rt });
      await carregar(); mostrar('lista');
    } catch (x) { er.textContent = x.message; er.hidden = false; }
    bt.disabled = false;
  };

  $('#csv').onclick = () => {
    const cab = ['Estudo', 'Motivo', 'RNCs', 'Status', 'Causa raiz (6M)', 'Causa raiz', 'Ação corretiva', 'Ação preventiva', 'Responsável', 'Prazo', 'Verificação de eficácia', 'Verificado por', 'Verificado em', 'Aprovado RT', 'Aberto em'];
    const rows = filtrados().map(e => [nEst(e.numero), e.motivo_abertura, e.rnc_ids.map(id => { const r = rncDe(id); return r ? nRnc(r.numero) : id; }).join(', '), e.status, e.causa_raiz_6m, e.causa_raiz, e.acao_corretiva, e.acao_preventiva, e.responsavel, dBR(e.prazo), e.verificacao_eficacia, e.verificado_por, e.verificado_em ? dBR(e.verificado_em) : '', e.aprovado_rt == null ? '' : e.aprovado_rt ? 'Sim' : 'Não', dBR(e.created_at)]);
    const txt = '﻿' + [cab, ...rows].map(l => l.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = 'estudos_melhoria_' + HOJE + '.csv'; a.click();
  };
  carregar();
})();
