// Regulatórios: calibração de balanças (POP-INT-SGQ-05) e temperatura da câmara de estabilidade (POP-CQ 001-005). Fala com /api/lab (ações reg*).
(async () => {
  const TIPO = document.getElementById('main').dataset.tipo; // balanca | camara
  if (typeof GESTAO !== 'undefined' && !(await GESTAO.entrar('@reg-' + TIPO))) return;
  const hub = window.supabase.createClient(HUB_CONFIG.SUPABASE_URL, HUB_CONFIG.SUPABASE_ANON_KEY);
  async function api(acao, corpo = {}) {
    const { data } = await hub.auth.getSession();
    const r = await fetch('/api/lab', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ acao, tipo: TIPO, ...corpo }) });
    const j = await r.json().catch(() => ({ erro: 'resposta inválida' })); if (!r.ok) throw new Error(j.erro || 'erro ' + r.status); return j;
  }
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dBR = iso => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—';
  const N = v => v == null ? '—' : Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
  const num = v => { const n = Number(String(v ?? '').replace(',', '.')); return isFinite(n) && String(v ?? '').trim() !== '' ? n : null; };
  const agora = () => { const d = new Date(); return { data: d.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }), hora: d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) }; };
  const TOL = { temp: 2, umid: 5 }; // faixa provisória: alvo ± 2 °C / ± 5% (a confirmar com o Junior)
  let EQ = [];

  const inp = (id, rot, ph = '') => `<label class="f">${rot}<input id="${id}" inputmode="decimal" placeholder="${ph}"></label>`;
  $('#campos').innerHTML = TIPO === 'balanca'
    ? inp('pp', 'Peso padrão (g)', 'Ex.: 1000') + inp('pm', 'Peso medido (g)') +
      `<label class="f">Desvio (g)<input id="dv" readonly tabindex="-1"></label>
       <label class="f">Conformidade<span class="opc" id="cf"><button type="button" data-v="1">Conforme</button><button type="button" data-v="0">Não conforme</button></span></label>
       <label class="f full">Observação<input id="obs" maxlength="1000" placeholder="Opcional"></label>`
    : `<div class="sub full">Medição da câmara</div>` + inp('t', 'Temperatura (°C)') + inp('u', 'Umidade (%)') +
      `<div class="sub full">Termômetro interno</div>` + inp('tmin', 'Temperatura mínima') + inp('umin', 'Umidade mínima') + inp('tmax', 'Temperatura máxima') + inp('umax', 'Umidade máxima') + inp('tdia', 'Temperatura do dia') + inp('udia', 'Umidade do dia') +
      `<div class="aviso full" id="fora" hidden></div>
       <label class="f full">Justificativa<textarea id="just" maxlength="1000" placeholder="Ex.: apagão, falta de água" style="min-height:80px"></textarea></label>`;

  let conf = null;
  if (TIPO === 'balanca') {
    const calc = () => { const a = num($('#pp').value), b = num($('#pm').value); $('#dv').value = a != null && b != null ? N(Math.round((b - a) * 1000) / 1000) : ''; };
    $('#pp').oninput = $('#pm').oninput = calc;
    document.querySelectorAll('#cf button').forEach(b => b.onclick = () => { conf = b.dataset.v === '1'; document.querySelectorAll('#cf button').forEach(x => x.classList.toggle('on', x === b)); b.classList.toggle('urg', !conf); });
  } else {
    const checar = () => {
      const e = EQ.find(x => x.nome === $('#eq').value), m = [];
      if (e && e.temp_alvo != null) ['t', 'tmin', 'tmax', 'tdia'].forEach(id => { const v = num($('#' + id).value); if (v != null && Math.abs(v - e.temp_alvo) > TOL.temp) m.push(id); });
      if (e && e.umid_alvo != null) ['u', 'umin', 'umax', 'udia'].forEach(id => { const v = num($('#' + id).value); if (v != null && Math.abs(v - e.umid_alvo) > TOL.umid) m.push(id); });
      document.querySelectorAll('#campos input').forEach(i => i.classList.toggle('fora', m.includes(i.id)));
      $('#fora').hidden = !m.length; $('#fora').textContent = m.length ? `Fora da faixa (${e.temp_alvo} °C ± ${TOL.temp} / ${e.umid_alvo}% ± ${TOL.umid}). Descreva a justificativa.` : '';
    };
    $('#campos').addEventListener('input', checar); $('#eq').addEventListener('change', checar);
  }

  async function equip(novo) {
    try {
      const j = await api('regEquip', novo || {}); EQ = j.equipamentos; const atual = novo ? novo.nome : $('#eq').value;
      $('#eq').innerHTML = EQ.map(e => `<option>${esc(e.nome)}</option>`).join('') || '<option value="">Cadastre um equipamento</option>';
      if (atual && EQ.some(e => e.nome === atual)) $('#eq').value = atual;
      $('#hEq').innerHTML = '<option value="">Todos</option>' + EQ.map(e => `<option>${esc(e.nome)}</option>`).join('');
    } catch (e) { $('#erro').textContent = e.message; $('#erro').hidden = false; }
  }
  $('#eqNovo').onclick = () => {
    const nome = prompt(TIPO === 'balanca' ? 'Nome da balança (ex.: Balança 123456 (BAL 02) 30 kg)' : 'Nome da câmara (ex.: Câmara acelerada 40 °C / 75%)'); if (!nome || !nome.trim()) return;
    const novo = { nome: nome.trim() };
    if (TIPO === 'camara') { novo.temp_alvo = num(prompt('Temperatura alvo (°C)', '')); novo.umid_alvo = num(prompt('Umidade alvo (%)', '')); }
    equip(novo);
  };

  const reset = () => { const a = agora(); $('#data').value = a.data; $('#hora').value = a.hora; };
  reset(); $('#hMes').value = agora().data.slice(0, 7); equip();

  function mostrar(a) { $('#s-form').hidden = a !== 'form'; $('#s-hist').hidden = a !== 'hist'; $('#okBox').hidden = true;
    document.querySelectorAll('#abas button').forEach(b => b.classList.toggle('on', b.dataset.a === a)); if (a === 'hist') carregar(); }
  document.querySelectorAll('#abas button').forEach(b => b.onclick = () => mostrar(b.dataset.a));

  $('#fR').onsubmit = async ev => {
    ev.preventDefault(); const e = $('#erro'), bt = $('#ok'); e.hidden = true; bt.disabled = true;
    const c = { equipamento: $('#eq').value, data: $('#data').value, hora: $('#hora').value };
    if (TIPO === 'balanca') Object.assign(c, { peso_padrao: $('#pp').value, peso_medido: $('#pm').value, conforme: conf, observacao: $('#obs').value });
    else Object.assign(c, { temp: $('#t').value, umid: $('#u').value, term_temp_min: $('#tmin').value, term_temp_max: $('#tmax').value, term_temp_dia: $('#tdia').value,
      term_umid_min: $('#umin').value, term_umid_max: $('#umax').value, term_umid_dia: $('#udia').value, justificativa: $('#just').value });
    try {
      await api('regSalvar', c);
      document.querySelectorAll('#campos input:not([readonly]), #campos textarea').forEach(i => { i.value = ''; i.classList.remove('fora'); });
      if (TIPO === 'balanca') { $('#dv').value = ''; conf = null; document.querySelectorAll('#cf button').forEach(x => x.classList.remove('on', 'urg')); } else $('#fora').hidden = true;
      $('#okBox').innerHTML = `<h2>Registro salvo</h2><div>${esc(c.equipamento)} · ${dBR(c.data)} ${esc(c.hora)}</div>`; $('#okBox').hidden = false; reset();
    } catch (x) { e.textContent = x.message; e.hidden = false; }
    bt.disabled = false;
  };

  let R = [];
  async function carregar() {
    $('#hLista').innerHTML = '<div class="empty">Carregando…</div>';
    try { R = (await api('regListar', { mes: $('#hMes').value })).registros; desenhar(); } catch (e) { $('#hLista').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }
  const lista = () => R.filter(r => !$('#hEq').value || r.equipamento === $('#hEq').value);
  const hh = h => h ? String(h).slice(0, 5) : '—';
  function foraV(r, k, alvo, tol) { const v = r[k]; return v != null && alvo != null && Math.abs(v - alvo) > tol ? `<span class="fora">${N(v)}</span>` : N(v); }
  function desenhar() {
    const L = lista();
    if (TIPO === 'balanca') {
      const nc = L.filter(r => !r.conforme).length;
      $('#hTot').innerHTML = `<b>${L.length}</b> verificações · <b${nc ? ' class="fora"' : ''}>${nc}</b> não conformes`;
      $('#hLista').innerHTML = L.length ? `<div class="rl r cab"><span>Data</span><span>Hora</span><span>Equipamento</span><span>Padrão (g)</span><span>Medido (g)</span><span>Desvio</span><span>Resultado</span></div>` +
        L.map(r => `<div class="rl r"><span>${dBR(r.data)}</span><span>${hh(r.hora)}</span><span><b>${esc(r.equipamento)}</b><small>${esc(r.registrado_por_nome || '')}${r.observacao ? ' · ' + esc(r.observacao) : ''}</small></span><span>${N(r.peso_padrao)}</span><span>${N(r.peso_medido)}</span><span>${N(r.desvio)}</span><span class="pill ${r.conforme ? 's-resolvido' : 'p-alta'}">${r.conforme ? 'Conforme' : 'Não conforme'}</span></div>`).join('')
        : '<div class="empty">Nada registrado neste mês.</div>';
    } else {
      const al = n => EQ.find(e => e.nome === n) || {};
      const f = L.filter(r => { const a = al(r.equipamento); return ['temp', 'term_temp_min', 'term_temp_max', 'term_temp_dia'].some(k => r[k] != null && a.temp_alvo != null && Math.abs(r[k] - a.temp_alvo) > TOL.temp) || ['umid', 'term_umid_min', 'term_umid_max', 'term_umid_dia'].some(k => r[k] != null && a.umid_alvo != null && Math.abs(r[k] - a.umid_alvo) > TOL.umid); }).length;
      $('#hTot').innerHTML = `<b>${L.length}</b> medições · <b${f ? ' class="fora"' : ''}>${f}</b> fora da faixa`;
      $('#hLista').innerHTML = L.length ? `<div class="rl r c cab"><span>Data</span><span>Hora</span><span>Equipamento</span><span>Temp.</span><span>Umid.</span><span>Termômetro (mín · máx · dia)</span><span>Justificativa</span></div>` +
        L.map(r => { const a = al(r.equipamento), t = k => foraV(r, k, a.temp_alvo, TOL.temp), u = k => foraV(r, k, a.umid_alvo, TOL.umid);
          return `<div class="rl r c"><span>${dBR(r.data)}</span><span>${hh(r.hora)}</span><span><b>${esc(r.equipamento)}</b><small>${esc(r.registrado_por_nome || '')}</small></span><span>${t('temp')} °C</span><span>${u('umid')}%</span><span>${t('term_temp_min')} · ${t('term_temp_max')} · ${t('term_temp_dia')} °C<small>${u('term_umid_min')} · ${u('term_umid_max')} · ${u('term_umid_dia')}%</small></span><span>${esc(r.justificativa || '—')}</span></div>`; }).join('')
        : '<div class="empty">Nada registrado neste mês.</div>';
    }
  }
  $('#hMes').onchange = carregar; $('#hEq').onchange = desenhar;
  $('#hCsv').onclick = () => {
    const n = v => v == null ? '' : String(v).replace('.', ',');
    const [cab, rows] = TIPO === 'balanca'
      ? [['Equipamento', 'Data', 'Hora', 'Peso padrão (g)', 'Peso medido (g)', 'Desvio (g)', 'Conformidade', 'Observação', 'Responsável'],
         lista().map(r => [r.equipamento, dBR(r.data), hh(r.hora), n(r.peso_padrao), n(r.peso_medido), n(r.desvio), r.conforme ? 'C' : 'NC', r.observacao, r.registrado_por_nome])]
      : [['Equipamento', 'Data', 'Hora', 'Temperatura câmara', 'Umidade câmara', 'Temp. mínima', 'Umid. mínima', 'Temp. máxima', 'Umid. máxima', 'Temp. dia', 'Umid. dia', 'Justificativa', 'Responsável'],
         lista().map(r => [r.equipamento, dBR(r.data), hh(r.hora), n(r.temp), n(r.umid), n(r.term_temp_min), n(r.term_umid_min), n(r.term_temp_max), n(r.term_umid_max), n(r.term_temp_dia), n(r.term_umid_dia), r.justificativa, r.registrado_por_nome])];
    const txt = '﻿' + [cab, ...rows].map(l => l.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = `${TIPO === 'balanca' ? 'calibracao_balancas' : 'camara_estabilidade'}_${$('#hMes').value}.csv`; a.click();
  };
})();
