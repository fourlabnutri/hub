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
       <label class="f full">Observação<input id="obs" maxlength="1000" placeholder="Opcional"></label>
       <div class="f full" style="color:var(--muted)">Foto da verificação<div class="fotos" id="fts"></div><input type="file" id="inFoto" accept="image/*" hidden></div>`
    : `<div class="sub full">Medição da câmara</div>` + inp('t', 'Temperatura (°C)') + inp('u', 'Umidade (%)') +
      `<div class="sub full">Termômetro interno</div>` + inp('tmin', 'Temperatura mínima') + inp('umin', 'Umidade mínima') + inp('tmax', 'Temperatura máxima') + inp('umax', 'Umidade máxima') + inp('tdia', 'Temperatura do dia') + inp('udia', 'Umidade do dia') +
      `<div class="aviso full" id="fora" hidden></div>
       <label class="f full">Justificativa<textarea id="just" maxlength="1000" placeholder="Ex.: apagão, falta de água" style="min-height:80px"></textarea></label>`;

  let conf = null, foto = null;
  async function reduzir(file) {
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', 0.82));
    } catch (e) { return file; }
  }
  function verFoto() {
    $('#fts').innerHTML = foto ? `<div class="ft"><img src="${URL.createObjectURL(foto)}" alt="Foto da verificação"><button type="button" aria-label="Remover foto">✕</button></div>` : '<button type="button" class="add-ft">+ Foto</button>';
    $('#fts button').onclick = () => { if (foto) { foto = null; verFoto(); } else $('#inFoto').click(); };
  }
  if (TIPO === 'balanca') {
    const calc = () => { const a = num($('#pp').value), b = num($('#pm').value); $('#dv').value = a != null && b != null ? N(Math.round((b - a) * 1000) / 1000) : ''; };
    verFoto(); $('#inFoto').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (f) { foto = await reduzir(f); verFoto(); } };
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
      if (TIPO === 'balanca') {
        if (num(c.peso_padrao) == null || num(c.peso_medido) == null) throw new Error('Informe o peso padrão e o medido.');
        if (conf == null) throw new Error('Marque Conforme ou Não conforme.');
        if (!foto) throw new Error('Tire a foto da verificação.');
        bt.textContent = 'Enviando foto…';
        const s = await api('regFotoNova'), up = await hub.storage.from('rnc-fotos').uploadToSignedUrl(s.path, s.token, foto, { contentType: 'image/jpeg' });
        if (up.error) throw new Error('Foto: ' + up.error.message);
        c.foto = s.path;
      }
      await api('regSalvar', c);
      document.querySelectorAll('#campos input:not([readonly]), #campos textarea').forEach(i => { i.value = ''; i.classList.remove('fora'); });
      if (TIPO === 'balanca') { $('#dv').value = ''; conf = null; foto = null; verFoto(); document.querySelectorAll('#cf button').forEach(x => x.classList.remove('on', 'urg')); } else $('#fora').hidden = true;
      $('#okBox').innerHTML = `<h2>Registro salvo</h2><div>${esc(c.equipamento)} · ${dBR(c.data)} ${esc(c.hora)}</div>`; $('#okBox').hidden = false; reset();
    } catch (x) { e.textContent = x.message; e.hidden = false; }
    bt.disabled = false; bt.textContent = 'Registrar';
  };

  let R = [];
  async function carregar() {
    $('#hLista').innerHTML = '<div class="empty">Carregando…</div>';
    try { R = (await api('regListar', { mes: $('#hMes').value })).registros; desenhar(); } catch (e) { $('#hLista').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }
  const lista = () => R.filter(r => !$('#hEq').value || r.equipamento === $('#hEq').value);
  const hh = h => h ? String(h).slice(0, 5) : '—';
  function foraV(r, k, alvo, tol) { const v = r[k]; return v != null && alvo != null && Math.abs(v - alvo) > tol ? `<span class="fora">${N(v)}</span>` : N(v); }
  function painel(L) {
    const P = $('#hPainel'); P.hidden = TIPO !== 'balanca' || !L.length; if (P.hidden) return;
    const nc = L.filter(r => !r.conforme).length, pct = Math.round((L.length - nc) / L.length * 100);
    const maxAbs = Math.max(...L.map(r => Math.abs(Number(r.desvio) || 0)));
    const O = [...L].sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')));
    const W = 760, H = 180, pl = 36, pb = 24, pt = 10, esc0 = Math.max(maxAbs, 1), bw = Math.min(22, (W - pl) / O.length - 4);
    const y = v => pt + (H - pt - pb) / 2 - v / esc0 * (H - pt - pb) / 2, y0 = y(0);
    const barras = O.map((r, i) => { const x = pl + i * ((W - pl) / O.length) + 2, v = Number(r.desvio) || 0, yy = y(v);
      return `<rect x="${x}" y="${Math.min(yy, y0) - (v === 0 ? 1.5 : 0)}" width="${bw}" height="${Math.max(Math.abs(yy - y0), 3)}" rx="2" fill="${r.conforme ? '#2e9e5b' : '#e96709'}"><title>${dBR(r.data)} ${hh(r.hora)} · desvio ${N(v)} g</title></rect>` +
        (O.length <= 31 ? `<text x="${x + bw / 2}" y="${H - 6}" font-size="9" text-anchor="middle" fill="#8a7f80">${String(r.data).slice(8, 10)}</text>` : ''); }).join('');
    P.innerHTML = `<div class="kp"><div><span>Verificações</span><b>${L.length}</b></div><div class="hot"><span>Conformidade</span><b>${pct}%</b></div><div><span>Não conformes</span><b>${nc}</b></div><div><span>Maior desvio</span><b>${N(maxAbs)} g</b></div></div>
      <div class="gr"><h3>Desvio por verificação (g)</h3><svg viewBox="0 0 ${W} ${H}"><line x1="${pl}" x2="${W}" y1="${y0}" y2="${y0}" stroke="#d9d2cf"/>
      <text x="${pl - 6}" y="${y(esc0) + 4}" font-size="10" text-anchor="end" fill="#8a7f80">+${N(esc0)}</text><text x="${pl - 6}" y="${y0 + 4}" font-size="10" text-anchor="end" fill="#8a7f80">0</text><text x="${pl - 6}" y="${y(-esc0) + 4}" font-size="10" text-anchor="end" fill="#8a7f80">−${N(esc0)}</text>${barras}</svg></div>`;
  }
  function desenhar() {
    const L = lista(); painel(L);
    if (TIPO === 'balanca') {
      const nc = L.filter(r => !r.conforme).length;
      $('#hTot').innerHTML = `<b>${L.length}</b> verificações · <b${nc ? ' class="fora"' : ''}>${nc}</b> não conformes`;
      $('#hLista').innerHTML = L.length ? `<div class="rl r cab"><span>Data</span><span>Hora</span><span>Equipamento</span><span>Padrão (g)</span><span>Medido (g)</span><span>Desvio</span><span>Resultado</span></div>` +
        L.map(r => `<div class="rl r"><span>${dBR(r.data)}</span><span>${hh(r.hora)}</span><span><b>${esc(r.equipamento)}</b><small>${esc(r.registrado_por_nome || '')}${r.observacao ? ' · ' + esc(r.observacao) : ''}</small>${r.foto ? `<button class="vf" type="button" data-p="${esc(r.foto)}">Ver foto</button>` : ''}</span><span>${N(r.peso_padrao)}</span><span>${N(r.peso_medido)}</span><span>${N(r.desvio)}</span><span class="pill ${r.conforme ? 's-resolvido' : 'p-alta'}">${r.conforme ? 'Conforme' : 'Não conforme'}</span></div>`).join('')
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
  $('#hLista').addEventListener('click', async e => {
    const b = e.target.closest('.vf'); if (!b) return; const w = window.open('', '_blank'); if (!w) return alert('Libere pop-ups para ver a foto.');
    try { w.location = (await api('regFoto', { path: b.dataset.p })).url; } catch (x) { w.close(); alert(x.message); }
  });
  $('#hPdf').onclick = () => {
    const L = [...lista()].sort((a, b) => (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || ''))), mes = $('#hMes').value.split('-').reverse().join('/');
    const eqs = [...new Set(L.map(r => r.equipamento))].join(', ') || $('#hEq').value || '—';
    const cab = TIPO === 'balanca'
      ? { pop: 'POP-INT-SGQ-05', t1: 'PROCEDIMENTO OPERACIONAL PADRÃO<br>CALIBRAÇÃO DAS BALANÇAS', t2: 'REGISTRO DE VERIFICAÇÃO E CALIBRAÇÃO DIÁRIA DE BALANÇAS',
          th: '<tr><th>Data</th><th>Hora</th><th>Peso padrão (g)</th><th>Peso medido (g)</th><th>Desvio</th><th>C</th><th>NC</th><th>Responsável</th></tr>',
          tr: r => `<tr><td>${dBR(r.data)}</td><td>${hh(r.hora)}</td><td>${N(r.peso_padrao)}</td><td>${N(r.peso_medido)}</td><td>${N(r.desvio)}</td><td>${r.conforme ? 'X' : ''}</td><td>${r.conforme ? '' : 'X'}</td><td>${esc(r.registrado_por_nome || '')}</td></tr>` }
      : { pop: 'POP-CQ 001-005', t1: 'ESTUDO DE ESTABILIDADE<br>CONTROLE DE TEMPERATURA', t2: 'REGISTRO DA CÂMARA DE ESTABILIDADE',
          th: '<tr><th rowspan="2">Data</th><th rowspan="2">Hora</th><th rowspan="2">Equipamento</th><th colspan="2">Câmara</th><th colspan="6">Termômetro</th><th rowspan="2">Justificativa</th></tr><tr><th>Temp</th><th>Umid</th><th>T mín</th><th>U mín</th><th>T máx</th><th>U máx</th><th>T dia</th><th>U dia</th></tr>',
          tr: r => `<tr><td>${dBR(r.data)}</td><td>${hh(r.hora)}</td><td>${esc(r.equipamento)}</td><td>${N(r.temp)}</td><td>${N(r.umid)}</td><td>${N(r.term_temp_min)}</td><td>${N(r.term_umid_min)}</td><td>${N(r.term_temp_max)}</td><td>${N(r.term_umid_max)}</td><td>${N(r.term_temp_dia)}</td><td>${N(r.term_umid_dia)}</td><td>${esc(r.justificativa || '')}</td></tr>` };
    const w = window.open('', '_blank'); if (!w) return alert('Libere pop-ups para baixar o PDF.');
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${cab.pop} ${mes}</title><style>
      @page{ size:A4 ${TIPO === 'balanca' ? 'portrait' : 'landscape'}; margin:14mm; } body{ font:11px Arial,Helvetica,sans-serif; color:#111; }
      .hd{ display:grid; grid-template-columns:150px 1fr 150px; border:1px solid #333; } .hd>div{ padding:10px; display:flex; align-items:center; justify-content:center; text-align:center; font-weight:700; } .hd>div+div{ border-left:1px solid #333; }
      .hd b{ font-size:20px; } h2{ text-align:center; font-size:12px; margin:14px 0 8px; } .meta{ margin-bottom:8px; } table{ width:100%; border-collapse:collapse; } th,td{ border:1px solid #333; padding:4px 5px; text-align:center; } th{ background:#eee; }
      .rod{ margin-top:10px; color:#555; font-size:10px; }</style></head><body>
      <div class="hd"><div><b>FourLab</b></div><div>${cab.t1}</div><div>${cab.pop}</div></div><h2>${cab.t2}</h2>
      <div class="meta"><b>Equipamento:</b> ${esc(eqs)} &nbsp; <b>Mês:</b> ${mes}</div>
      <table><thead>${cab.th}</thead><tbody>${L.map(cab.tr).join('') || '<tr><td colspan="12">Sem registros.</td></tr>'}</tbody></table>
      <div class="rod">Gerado pelo Hub FourLab em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</div>
      <script>onload=()=>setTimeout(()=>print(),200)<\/script></body></html>`);
    w.document.close();
  };
  $('#hMes').onchange = carregar; $('#hEq').onchange = desenhar;
  $('#hCsv').onclick = () => {
    const n = v => v == null ? '' : String(v).replace('.', ',');
    const [cab, rows] = TIPO === 'balanca'
      ? [['Equipamento', 'Data', 'Hora', 'Peso padrão (g)', 'Peso medido (g)', 'Desvio (g)', 'Conformidade', 'Observação', 'Foto', 'Responsável'],
         lista().map(r => [r.equipamento, dBR(r.data), hh(r.hora), n(r.peso_padrao), n(r.peso_medido), n(r.desvio), r.conforme ? 'C' : 'NC', r.observacao, r.foto ? 'Sim' : 'Não', r.registrado_por_nome])]
      : [['Equipamento', 'Data', 'Hora', 'Temperatura câmara', 'Umidade câmara', 'Temp. mínima', 'Umid. mínima', 'Temp. máxima', 'Umid. máxima', 'Temp. dia', 'Umid. dia', 'Justificativa', 'Responsável'],
         lista().map(r => [r.equipamento, dBR(r.data), hh(r.hora), n(r.temp), n(r.umid), n(r.term_temp_min), n(r.term_umid_min), n(r.term_temp_max), n(r.term_umid_max), n(r.term_temp_dia), n(r.term_umid_dia), r.justificativa, r.registrado_por_nome])];
    const txt = '﻿' + [cab, ...rows].map(l => l.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = `${TIPO === 'balanca' ? 'calibracao_balancas' : 'camara_estabilidade'}_${$('#hMes').value}.csv`; a.click();
  };
})();
