// Controle de iscas (Regulatórios): vistoria a cada 15 dias das caixas porta-isca, com foto de cada caixa. Fala com /api/lab (tipo 'iscas').
(async () => {
  if (typeof GESTAO !== 'undefined' && !(await GESTAO.entrar('@reg-iscas'))) return;
  const hub = window.supabase.createClient(HUB_CONFIG.SUPABASE_URL, HUB_CONFIG.SUPABASE_ANON_KEY);
  async function api(acao, corpo = {}) {
    const { data } = await hub.auth.getSession();
    const r = await fetch('/api/lab', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + data.session.access_token }, body: JSON.stringify({ acao, tipo: 'iscas', ...corpo }) });
    const j = await r.json().catch(() => ({ erro: 'resposta inválida' })); if (!r.ok) throw new Error(j.erro || 'erro ' + r.status); return j;
  }
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dBR = iso => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—';
  const HOJE = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const mais = (iso, d) => new Date(Date.parse(iso + 'T12:00:00Z') + d * 864e5).toISOString().slice(0, 10);
  const dias = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
  const SN = v => v ? '<span class="sim">Sim</span>' : 'Não';
  let D = { caixas: [], vistorias: [] }, F = {}, alvo = null;

  async function carregar() {
    try { D = await api('regIscasListar'); painel(); historico(); montarForm(); }
    catch (e) { $('#painel').innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  }

  function painel() {
    const u = D.vistorias[0];
    if (!u) { $('#painel').innerHTML = '<div class="empty">Nenhuma vistoria registrada.</div>'; return; }
    const prox = mais(u.data, 15), atraso = dias(prox, HOJE), it = u.itens || [];
    const cons = it.filter(i => i.consumo).length, mort = it.filter(i => i.mortalidade).length;
    const val = u.validade_isca, vVenc = val && val < HOJE, vPerto = val && !vVenc && dias(HOJE, val) <= 30;
    // consumo por caixa nas últimas vistorias (até 12)
    const V = D.vistorias.slice(0, 12).reverse();
    const linhas = D.caixas.map(c => `<tr><td><b>${esc(c.numero)}</b> <span style="color:var(--muted)">${esc(c.local)}</span></td>${V.map(v => { const i = (v.itens || []).find(x => x.caixa === c.numero);
      return `<td style="text-align:center" title="${dBR(v.data)}">${!i ? '·' : i.mortalidade ? '<span style="color:#c0392b;font-weight:800">M</span>' : i.consumo ? '<span class="sim">C</span>' : '<span style="color:#2e9e5b">✓</span>'}</td>`; }).join('')}</tr>`).join('');
    $('#painel').innerHTML = `<div class="kp">
        <div class="${atraso > 0 ? 'hot' : ''}"><span>Próxima vistoria</span><b>${dBR(prox)}</b><small style="font-size:12px">${atraso > 0 ? atraso + ' dia(s) de atraso' : 'última em ' + dBR(u.data)}</small></div>
        <div><span>Caixas com consumo</span><b>${cons} / ${it.length}</b></div>
        <div><span>Com mortalidade</span><b${mort ? ' style="color:#c0392b"' : ''}>${mort}</b></div>
        <div><span>Validade das iscas</span><b${vVenc || vPerto ? ' style="color:var(--orange)"' : ''}>${val ? dBR(val) : '—'}</b><small style="font-size:12px">${vVenc ? 'vencida' : vPerto ? 'vence em até 30 dias' : ''}</small></div></div>
      <div class="gr"><h3>Últimas vistorias por caixa · ✓ sem consumo · C consumo · M mortalidade</h3><div style="overflow:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">
        <tr><th style="text-align:left;padding:6px">Caixa</th>${V.map(v => `<th style="padding:6px;font-size:11px;color:var(--muted)">${dBR(v.data).slice(0, 5)}</th>`).join('')}</tr>${linhas}</table></div></div>`;
  }

  function historico() {
    $('#hist').innerHTML = D.vistorias.length ? D.vistorias.map(v => `<details class="vis"><summary><b>${dBR(v.data)}</b><span>${esc(v.produto || '—')}</span><span>${(v.itens || []).filter(i => i.consumo).length} com consumo</span><span>${(v.itens || []).filter(i => i.mortalidade).length} com mortalidade</span><span style="color:var(--muted)">${esc(v.registrado_por_nome || '')}</span></summary>
      ${v.observacao ? `<div style="margin-top:8px;font-size:13px">${esc(v.observacao)}</div>` : ''}
      <table><tr><th>Caixa</th><th>Local</th><th>Iscas</th><th>Consumo</th><th>Mortalidade</th><th>Foto</th></tr>${(v.itens || []).sort((a, b) => a.caixa.localeCompare(b.caixa)).map(i => `<tr><td>${esc(i.caixa)}</td><td>${esc(i.local)}</td><td>${i.qtd_iscas ?? '—'}</td><td>${SN(i.consumo)}</td><td>${SN(i.mortalidade)}</td><td>${i.foto ? `<button class="vf" data-p="${esc(i.foto)}">Ver foto</button>` : '—'}</td></tr>`).join('')}</table></details>`).join('')
      : '<div class="empty">Nenhuma vistoria registrada.</div>';
    $('#hist').querySelectorAll('.vf').forEach(b => b.onclick = async () => { const w = window.open('', '_blank'); try { w.location = (await api('regIscasFoto', { path: b.dataset.p })).url; } catch (e) { w.close(); alert(e.message); } });
  }

  // ---- formulário ----
  async function reduzir(file) {
    try {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
    } catch (e) { return file; }
  }
  function montarForm() {
    if ($('#caixas').dataset.ok) return; $('#caixas').dataset.ok = 1;
    $('#data').value = HOJE; if (D.vistorias[0]) { $('#produto').value = D.vistorias[0].produto || ''; $('#validade').value = D.vistorias[0].validade_isca || ''; }
    const ult = D.vistorias[0] ? Object.fromEntries((D.vistorias[0].itens || []).map(i => [i.caixa, i.qtd_iscas])) : {};
    $('#caixas').innerHTML = D.caixas.map(c => `<div class="cxi" data-c="${esc(c.numero)}"><h3>Caixa ${esc(c.numero)}<small>${esc(c.local)}</small></h3>
      <label class="f">Qtd. de iscas<input class="q" inputmode="numeric" value="${ult[c.numero] ?? 1}"></label>
      <label class="f">Teve consumo<span class="opc" data-k="consumo"><button type="button" data-v="1">Sim</button><button type="button" data-v="0">Não</button></span></label>
      <label class="f">Mortalidade<span class="opc" data-k="mortalidade"><button type="button" data-v="1">Sim</button><button type="button" data-v="0">Não</button></span></label>
      <button type="button" class="ftb">📷 Foto</button></div>`).join('');
    D.caixas.forEach(c => F[c.numero] = { consumo: null, mortalidade: null, foto: null });
    $('#caixas').querySelectorAll('.cxi').forEach(el => {
      const c = el.dataset.c;
      el.querySelectorAll('.opc').forEach(o => o.querySelectorAll('button').forEach(b => b.onclick = () => {
        F[c][o.dataset.k] = b.dataset.v === '1'; o.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        o.querySelectorAll('button').forEach(x => x.classList.toggle('urg', x === b && b.dataset.v === '1'));
      }));
      el.querySelector('.ftb').onclick = () => { alvo = c; $('#inFoto').click(); };
    });
  }
  $('#inFoto').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f || !alvo) return;
    const blob = await reduzir(f), url = URL.createObjectURL(blob);
    F[alvo].foto = blob; const b = document.querySelector(`.cxi[data-c="${alvo}"] .ftb`); b.style.backgroundImage = `url(${url})`; b.classList.add('tem');
  };
  $('#fV').onsubmit = async ev => {
    ev.preventDefault(); const er = $('#erro'), bt = $('#ok'); er.hidden = true;
    for (const c of D.caixas) {
      const x = F[c.numero];
      if (x.consumo == null) return mostrarErro(`Caixa ${c.numero}: teve consumo?`);
      if (x.mortalidade == null) return mostrarErro(`Caixa ${c.numero}: teve mortalidade?`);
      if (!x.foto) return mostrarErro(`Caixa ${c.numero}: tire a foto da caixa.`);
    }
    bt.disabled = true;
    try {
      bt.textContent = 'Enviando fotos…';
      const { fotos: slots } = await api('regIscasFotos', { qtd: D.caixas.length });
      const itens = [];
      for (let i = 0; i < D.caixas.length; i++) {
        const c = D.caixas[i], x = F[c.numero]; bt.textContent = `Enviando foto ${i + 1} de ${D.caixas.length}…`;
        const up = await hub.storage.from('rnc-fotos').uploadToSignedUrl(slots[i].path, slots[i].token, x.foto, { contentType: 'image/jpeg' });
        if (up.error) throw new Error(`Foto da caixa ${c.numero}: ${up.error.message}`);
        itens.push({ caixa: c.numero, qtd_iscas: document.querySelector(`.cxi[data-c="${c.numero}"] .q`).value, consumo: x.consumo, mortalidade: x.mortalidade, foto: slots[i].path });
      }
      bt.textContent = 'Salvando…';
      await api('regIscasSalvar', { data: $('#data').value, produto: $('#produto').value, validade_isca: $('#validade').value, observacao: $('#obs').value, itens });
      $('#caixas').dataset.ok = ''; $('#obs').value = '';
      $('#okBox').innerHTML = `<h2>Vistoria registrada</h2><div>${dBR($('#data').value)} · próxima até ${dBR(mais($('#data').value, 15))}</div>`; $('#okBox').hidden = false;
      await carregar(); mostrar('painel'); $('#okBox').hidden = false;
    } catch (x) { mostrarErro(x.message); }
    bt.disabled = false; bt.textContent = 'Registrar vistoria';
  };
  function mostrarErro(m) { const e = $('#erro'); e.textContent = m; e.hidden = false; e.scrollIntoView({ block: 'center', behavior: 'smooth' }); }

  function mostrar(a) { ['painel', 'form', 'hist'].forEach(x => $('#s-' + x).hidden = x !== a); $('#okBox').hidden = true;
    document.querySelectorAll('#abas button').forEach(b => b.classList.toggle('on', b.dataset.a === a)); }
  document.querySelectorAll('#abas button').forEach(b => b.onclick = () => mostrar(b.dataset.a));

  $('#csv').onclick = () => {
    const cab = ['Data', 'Produto', 'Validade das iscas', 'Caixa', 'Local', 'Qtd. iscas', 'Consumo', 'Mortalidade', 'Foto', 'Responsável', 'Observação'];
    const rows = D.vistorias.flatMap(v => (v.itens || []).map(i => [dBR(v.data), v.produto, v.validade_isca ? dBR(v.validade_isca) : '', i.caixa, i.local, i.qtd_iscas, i.consumo ? 'Sim' : 'Não', i.mortalidade ? 'Sim' : 'Não', i.foto ? 'Sim' : 'Não', v.registrado_por_nome, v.observacao]));
    const txt = '﻿' + [cab, ...rows].map(l => l.map(c => '"' + String(c == null ? '' : c).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = 'controle_iscas_' + HOJE + '.csv'; a.click();
  };
  $('#pdf').onclick = () => {
    const v = D.vistorias[0]; if (!v) return alert('Nenhuma vistoria registrada.');
    const w = window.open('', '_blank'); if (!w) return alert('Libere pop-ups para baixar o PDF.');
    const tr = (v.itens || []).sort((a, b) => a.caixa.localeCompare(b.caixa)).map(i => `<tr><td>${dBR(v.data)}</td><td>${esc(i.caixa)}</td><td style="text-align:left">${esc(i.local)}</td><td>${i.qtd_iscas ?? ''}</td><td>${i.consumo ? 'Sim' : 'Não'}</td><td>SIM (${i.mortalidade ? 'X' : '&nbsp;'}) NÃO (${i.mortalidade ? '&nbsp;' : 'X'})</td><td>${esc(v.registrado_por_nome || '')}</td></tr>`).join('');
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Ficha de controle de roedores ${dBR(v.data)}</title><style>
      @page{ size:A4 landscape; margin:14mm; } body{ font:11px Arial,Helvetica,sans-serif; color:#111; } .hd{ display:flex; justify-content:space-between; align-items:center; border:1px solid #333; padding:10px 14px; }
      .hd b{ font-size:18px; } .meta{ display:flex; justify-content:space-between; border:1px solid #333; border-top:0; padding:8px 14px; } table{ width:100%; border-collapse:collapse; } th,td{ border:1px solid #333; padding:6px; text-align:center; } th{ background:#eee; } .rod{ margin-top:10px; color:#555; font-size:10px; }</style></head><body>
      <div class="hd"><b>FICHA DE CONTROLE DE ROEDORES</b><b>FourLab</b></div>
      <div class="meta"><span><b>Empresa:</b> FourLab Nutrition Ltda</span><span><b>Produto utilizado:</b> ${esc(v.produto || '—')}</span><span><b>Validade das iscas:</b> ${v.validade_isca ? dBR(v.validade_isca) : '—'}</span></div>
      <table><thead><tr><th>Data</th><th>Nº porta-isca</th><th>Local armadilha</th><th>Nº iscas na armadilha</th><th>Consumo</th><th>Mortalidade</th><th>Responsável</th></tr></thead><tbody>${tr}</tbody></table>
      ${v.observacao ? `<p><b>Observação:</b> ${esc(v.observacao)}</p>` : ''}<div class="rod">Gerado pelo Hub FourLab em ${new Date().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })} · fotos de cada caixa no Hub</div>
      <script>onload=()=>setTimeout(()=>print(),200)<\/script></body></html>`);
    w.document.close();
  };
  carregar();
})();
