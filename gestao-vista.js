// Gestão à vista · Planejamento de produção semanal (proposta do Jr). Só leitura.
// Hoje com dados de EXEMPLO (números do PDF de 01/12). Quando as tabelas do Supabase existirem, trocar DADOS por /api/report.
(async () => {
  const PAG = window.GV_PAGINA, ABA = window.GV_ABA;
  if (typeof GESTAO !== 'undefined' && !(await GESTAO.entrar('@' + PAG))) return;
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const N = v => (Number(v) || 0).toLocaleString('pt-BR');
  const kC = v => v >= 1e6 ? 'R$ ' + (v / 1e6).toFixed(1).replace('.', ',') + ' mi' : v >= 1e3 ? 'R$ ' + Math.round(v / 1e3) + ' mil' : 'R$ ' + Math.round(v || 0);
  const EX = '<span class="ex">exemplo</span>';

  function gauge(pct) { const n = 22, on = Math.round(Math.min(100, pct) / 100 * n), cx = 110, cy = 104; let seg = '';
    for (let i = 0; i < n; i++) { const a = Math.PI * (1 - i / (n - 1)), c = Math.cos(a), s = Math.sin(a);
      seg += `<line x1="${cx + c * 76}" y1="${cy - s * 76}" x2="${cx + c * 96}" y2="${cy - s * 96}" stroke="${i < on ? 'var(--orange)' : 'rgba(26,19,21,.09)'}" stroke-width="9" stroke-linecap="round"/>`; }
    return `<svg class="gauge" viewBox="0 0 220 112">${seg}<text x="110" y="104" text-anchor="middle">${pct.toFixed(0)}%</text></svg>`; }
  function colunas(rows) { const max = Math.max(1, ...rows.map(r => r.v));
    return `<div class="cols">${rows.map(r => `<div class="col ${r.top ? 'top' : ''}"><div class="bar" style="height:${Math.max(4, r.v / max * 100)}%"><em>${r.fmt ?? r.v}</em></div><div class="m">${esc(r.l)}</div></div>`).join('')}</div>`; }
  const k = (lbl, val, cls = 'glass') => `<div class="k ${cls}"><div class="lbl">${lbl}</div><div class="val">${val}</div></div>`;
  const box = (t, corpo, extra = '') => `<div class="box glass"><div class="bh"><h2>${t}</h2>${extra}</div>${corpo}</div>`;

  // ---------- dados de exemplo (PDF do Jr, semana de 07 a 11/12/2026) ----------
  const D = {
    semana: '07 a 11/12/2026',
    demanda: { produtos: 58, ops: 73, abaixo: 41, sem: 4,
      porLinha: [{ l: 'Sachês pó', n: 14 }, { l: 'Potes pó', n: 15 }, { l: 'Líquidos', n: 8 }, { l: 'Cápsulas', n: 4 }],
      itens: [
        ['C90 Limão sachê 94 g', 'Sachês pó', 49, 54, 0, '2 × 150'], ['Recovery 65 g Morango', 'Sachês pó', 46, 40, 0, '1 × 230'],
        ['Maltodextrina 1 kg', 'Potes pó', 31, 19, 0, '2 × 100'], ['HydraFour 700 g Limão', 'Potes pó', 25, 8, 0, '1 × 150'],
        ['HydraFour 30 g Limão', 'Sachês pó', 551, 165, 0.4, '1 × 2.000'], ['C90 1 kg Limão', 'Potes pó', 101, 25, 0.4, '3 × 130'],
        ['Energy Gel display Limão', 'Líquidos', 154, 78, 0.8, '4 × 110']] },
    plano: { cabem: 68, fora: 5,
      linhas: [['Líquidos — gel', 'Sacheteira gel', 16, 37, 'No limite: 5 OPs de 500 g não cabem'], ['Sachês em pó', 'Seladora de sachê', 19, 34, 'Sexta só alergênicos'],
        ['Potes em pó', 'Envasadora de pote', 24, 29, 'Sexta passa 45 min do turno'], ['Cápsulas e contagem', 'Contagem de cápsulas', 9, 15, 'Quarta a sexta livres']],
      naoCoube: 'Energy Gel 500 g Balas Laranja, Limão, Chocomenta, Laranja e Água de coco',
      grade: {
        'Líquidos — gel': [['Energy Gel Limão ×2'], ['Energy Gel Laranja ×2'], ['Energy Gel Morango ×2', 'Energy Gel Uva'], ['Energy Gel Cafeína ×3'], ['Energy Gel Água de coco ×2', 'Energy Gel Chocomenta']],
        'Sachês em pó': [['HydraFour 30 g Limão', 'HydraFour 30 g Laranja'], ['C90 94 g Limão ×2', 'C90 BEET|cor'], ['Recovery 65 g Morango|cor', 'C90 94 g Laranja'], ['HydraFour 30 g Uva|cor ×2'], ['Whey sachê|alg', 'Recovery 65 g|alg', 'Lavagem|lav']],
        'Potes em pó': [['Maltodextrina 1 kg ×2', 'C90 1 kg Limão ×3'], ['HydraFour 700 g Limão', 'HydraFour 700 g Laranja ×2'], ['C90 1 kg Laranja ×2', 'C90 BEET 1 kg|cor'], ['HydraFour 700 g Uva|cor ×2'], ['Intra Treino 1 kg Limonada|alg', 'Intra Treino 1 kg Morango|cor', 'Recovery 1 kg Leite em pó|alg', 'Recovery 1 kg Morango|cor', 'Whey 820 g ×4|alg', 'Lavagem 90 min|lav', 'Teste de limpeza 30 min|lav']],
        'Cápsulas e contagem': [['NaK+ display ×3'], ['Cafeína cápsulas ×3'], ['Contagem ×3'], [], []] } },
    compras: { itens: 154, falta: 91, lista: 72, valor: 122000,
      fornecedores: [['Insumos (pó e aromas)', 31, 58000, 7], ['Potes e tampas', 12, 24000, 10], ['Gráfica (rótulos e displays)', 17, 21000, 15], ['Sachês e filmes', 8, 13000, 7], ['Outros', 4, 6000, 7]] },
    producao: { meta: 5,
      dias: [['seg', 14, 13], ['ter', 14, 12], ['qua', 13, 13], ['qui', 14, 11], ['sex', 13, 10]],
      ops: [['C90 Limão sachê 94 g', 150, 146, 3.1, '0:40', '0:55'], ['HydraFour 30 g Limão', 2000, 1930, 4.2, '0:30', '0:35'], ['Energy Gel display Limão', 110, 102, 6.8, '0:45', '1:10'],
        ['Maltodextrina 1 kg', 100, 99, 1.4, '0:20', '0:20'], ['Recovery 65 g Morango', 230, 214, 7.5, '0:50', '1:05'], ['C90 1 kg Limão', 130, 127, 2.6, '0:25', '0:30']] },
  };

  // ---------- telas ----------
  function demanda() { const d = D.demanda;
    return `<div class="hero">${k('Produtos no plano', N(d.produtos))}${k('OPs sugeridas', N(d.ops))}${k('Abaixo do mínimo', N(d.abaixo), 'hot')}${k('Sem estoque', N(d.sem))}</div>
      <div class="g-duo2">
        ${box('Abaixo do mínimo por linha', colunas(d.porLinha.map(x => ({ l: x.l, v: x.n }))))}
        ${box('Cobertura do plano', gauge((d.produtos - d.abaixo) / d.produtos * 100))}
      </div>
      ${box('Mais urgentes pela cobertura' + EX, `<div class="tb-wrap"><table class="tb"><thead><tr><th>Produto</th><th>Linha</th><th class="n">Média/sem</th><th class="n">Carteira</th><th class="n">Cobertura</th><th class="n">Plano</th></tr></thead><tbody>
        ${d.itens.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td class="n">${N(r[2])}</td><td class="n">${N(r[3])}</td><td class="n ${r[4] < 1 ? 'r' : r[4] < 2 ? 'o' : 'g'}">${String(r[4]).replace('.', ',')} sem</td><td class="n">${esc(r[5])}</td></tr>`).join('')}</tbody></table></div>`)}`; }

  function plano() { const p = D.plano, dias = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex'];
    return `<div class="hero">${k('OPs na semana', N(p.cabem))}${k('Ficam de fora', N(p.fora), 'hot')}${k('Linhas', N(p.linhas.length))}<div class="k glass gcard"><div class="lbl">Ocupação média</div>${gauge(p.linhas.reduce((s, l) => s + l[3], 0) / (p.linhas.length * 40) * 100)}</div></div>
      <div class="alerta"><b>Não coube:</b> ${esc(p.naoCoube)} · 1 OP de 75 un cada</div>
      <div class="g-duo2">
        ${box('Horas usadas de 40' + EX, `<div class="barras">${p.linhas.map(l => `<div class="bl"><span>${esc(l[0])}</span><div class="tr"><i class="${l[3] >= 36 ? 'max' : ''}" style="width:${l[3] / 40 * 100}%"></i></div><b>${l[3]} h</b></div>`).join('')}</div>`)}
        ${box('Por linha', `<div class="tb-wrap"><table class="tb"><thead><tr><th>Linha</th><th>Gargalo</th><th class="n">OPs</th><th>Destaque</th></tr></thead><tbody>${p.linhas.map(l => `<tr><td><b>${esc(l[0])}</b></td><td>${esc(l[1])}</td><td class="n">${l[2]}</td><td>${esc(l[4])}</td></tr>`).join('')}</tbody></table></div>`)}
      </div>
      ${box('Sequência da semana' + EX, `<div class="tb-wrap"><div class="grade"><div class="h"></div>${dias.map(x => `<div class="h">${x}</div>`).join('')}
        ${Object.entries(p.grade).map(([ln, ds]) => `<div class="ln">${esc(ln)}</div>${ds.map(ops => `<div class="op">${ops.map(o => { const [t, c] = o.split('|'); return `<span class="${c || ''}">${esc(t)}</span>`; }).join('')}</div>`).join('')}`).join('')}</div></div>
        <div class="leg2" style="margin-top:12px;font-size:12px;display:flex;gap:14px;flex-wrap:wrap"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#fde4ea;margin-right:5px"></i>Corante por último</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#efe4fb;margin-right:5px"></i>Alergênico em dia separado</span><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#d9f6ee;margin-right:5px"></i>Lavagem e teste</span></div>`)}`; }

  function compras() { const c = D.compras;
    return `<div class="hero">${k('Itens de MP e embalagem', N(c.itens))}${k('Com falta', N(c.falta), 'hot')}${k('Na lista', N(c.lista))}${k('Valor sugerido', kC(c.valor))}</div>
      <div class="g-duo2">
        ${box('Valor por fornecedor' + EX, colunas(c.fornecedores.map((f, i) => ({ l: f[0].split(' (')[0], v: f[2], fmt: kC(f[2]), top: i === 0 }))))}
        ${box('Itens com falta', gauge(c.falta / c.itens * 100))}
      </div>
      ${box('Lista por fornecedor' + EX, `<div class="tb-wrap"><table class="tb"><thead><tr><th>Fornecedor</th><th class="n">Itens</th><th class="n">Valor</th><th class="n">Lead time</th></tr></thead><tbody>${c.fornecedores.map(f => `<tr><td><b>${esc(f[0])}</b></td><td class="n">${f[1]}</td><td class="n">${kC(f[2])}</td><td class="n">${f[3]} dias</td></tr>`).join('')}</tbody></table></div>`)}`; }

  function producao() { const p = D.producao, pl = p.dias.reduce((s, d) => s + d[1], 0), fe = p.dias.reduce((s, d) => s + d[2], 0);
    const perdaMed = p.ops.reduce((s, o) => s + o[3], 0) / p.ops.length, acima = p.ops.filter(o => o[3] > p.meta).length;
    return `<div class="hero"><div class="k glass gcard"><div class="lbl">Aderência da semana</div>${gauge(fe / pl * 100)}</div>${k('OPs concluídas', `${fe}<small> de ${pl}</small>`)}${k('Perda média', perdaMed.toFixed(1).replace('.', ',') + '%')}${k('OPs acima de 5%', N(acima), 'hot')}</div>
      <div class="g-duo2">
        ${box('Concluídas por dia' + EX, colunas(p.dias.map(d => ({ l: d[0], v: d[2], fmt: `${d[2]}/${d[1]}` }))))}
        ${box('Perda por OP' + EX, colunas(p.ops.map(o => ({ l: o[0].split(' ').slice(0, 2).join(' '), v: o[3], fmt: o[3].toFixed(1).replace('.', ',') + '%', top: o[3] > p.meta }))))}
      </div>
      ${box('OPs da semana' + EX, `<div class="tb-wrap"><table class="tb"><thead><tr><th>Produto</th><th class="n">Planejado</th><th class="n">Boa</th><th class="n">Perda</th><th class="n">Setup previsto</th><th class="n">Setup real</th></tr></thead><tbody>${p.ops.map(o => `<tr><td><b>${esc(o[0])}</b></td><td class="n">${N(o[1])}</td><td class="n">${N(o[2])}</td><td class="n ${o[3] > p.meta ? 'r' : 'g'}">${o[3].toFixed(1).replace('.', ',')}%</td><td class="n">${o[4]}</td><td class="n">${o[5]}</td></tr>`).join('')}</tbody></table></div>`)}`; }

  const TELAS = [['demanda', 'gv-demanda', 'Demanda', demanda], ['plano', 'gv-plano', 'Plano por linha', plano], ['compras', 'gv-compras', 'MP e compras', compras], ['producao', 'gv-producao', 'Planejado × produzido', producao]];
  const t = TELAS.find(x => x[0] === ABA) || TELAS[0];
  $('#main').innerHTML = `<div class="r-head"><div class="tt"><h1>${t[2]}</h1></div><span class="pill-dt">Semana ${D.semana}</span></div>
    <nav class="gv-tabs no-print">${TELAS.map(x => `<a class="${x === t ? 'on' : ''}" href="${x[1]}.html">${x[2]}</a>`).join('')}</nav>${t[3]()}`;
})();
