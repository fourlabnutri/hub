// RNC (recebimento e pedidos avariados): formulário, registros, fotos e códigos de avaria. Usa a chave service do Supabase do HUB.
// Banco: schema "qualidade" do SQL 006 do Junior (tabelas rnc, rnc_fotos, rnc_codigos e a visão rnc_lista). O schema precisa
// estar em "Exposed schemas" (Supabase › Project Settings › API). Acesso: as páginas do hub (rnc, rnc-pedidos, rnc-codigos).
// As fotos sobem direto do celular para a pasta privada rnc-fotos (URL assinada), sem passar pelo limite de corpo do Vercel.
import { createClient } from '@supabase/supabase-js';
import { quem } from './_auth.js';
import { randomUUID } from 'node:crypto';

const erro = (res, c, m) => res.status(c).json({ erro: m });
const txt = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const EXT = new Set(['jpg', 'jpeg', 'png', 'webp']);   // o bucket do SQL 006 aceita só estes
// recebimento (mercadoria que chega para nós) e pedidos (pedido nosso que chega avariado ao cliente)
// soluções aceitas por tipo (a tela mostra as mesmas)
const SOLUCOES = {
  pedidos: ['Novo pedido enviado', 'Cliente ressarcido (estorno ou Pix)', 'Crédito para o próximo pedido', 'Troca do produto', 'Cobrança à transportadora', 'Cliente dispensou', 'Outro'],
  producao: ['Retrabalho', 'Reprocesso', 'Descarte', 'Liberado com concessão', 'Ajuste de equipamento', 'Outro'],
  qualidade: ['Devolvido ao fornecedor', 'Reposição pelo fornecedor', 'Descarte', 'Liberado com concessão', 'Nova análise/laudo', 'Outro'],
  recebimento: ['Devolvido ao fornecedor', 'Reposição pelo fornecedor', 'Desconto ou abatimento na NF', 'Crédito com o fornecedor', 'Cobrança à transportadora', 'Aceito com ressalva', 'Descarte', 'Outro'],
};
const TIPOS = {
  recebimento: { pagina: 'rnc', maxFotos: 8,
    campos: { nf: ['o número da NF', 40], transportadora: ['a transportadora', 120], fornecedor: ['o nome do fornecedor', 160], item_nome: ['o nome do item', 200], item_codigo: ['o código do item', 60], descricao: ['a descrição da avaria', 4000] } },
  pedidos: { pagina: 'rnc-pedidos', maxFotos: 12,
    campos: { nf: ['o número da NF', 40], rastreio: ['o código de rastreio', 60], transportadora: ['a transportadora', 120], codigo_barras: ['o código de barras do produto', 60], produto_nome: ['o nome do produto', 200], descricao: ['a descrição da avaria', 4000], observacao: [null, 2000] } },
  producao: { pagina: 'rnc-producao', maxFotos: 12,
    campos: { produto_nome: ['o produto', 200], item_codigo: [null, 60], descricao: ['a descrição', 4000], observacao: [null, 2000] } },
  qualidade: { pagina: 'rnc-cq', maxFotos: 12,
    campos: { produto_nome: ['o material ou produto', 200], fornecedor: [null, 160], nf: [null, 40], descricao: ['a descrição', 4000], observacao: [null, 2000] } },
};
const NOME_TIPO = { recebimento: 'Recebimento', pedidos: 'Reclamação de cliente', producao: 'Produção / processo', qualidade: 'Controle de qualidade' };
const GRAVIDADES = ['Crítica', 'Maior', 'Menor'];
const ACOES = ['Segregado/quarentena', 'Devolvido ao fornecedor', 'Reposto ao cliente', 'Reembolsado', 'Descartado', 'Sem ação necessária'];
const STATUS_EST = ['aberto', 'em andamento', 'aguardando eficácia', 'encerrado'];
const M6 = ['Método', 'Máquina', 'Mão de obra', 'Material', 'Meio ambiente', 'Medida'];
const escH = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// e-mail de RNC crítica (Resend). Sem RESEND_API_KEY no Vercel, não envia e avisa na resposta.
async function avisarCritica(r, estudo) {
  const para = String(process.env.RNC_EMAIL_PARA || 'waldo@fourlabnutri.com.br').split(',').map(x => x.trim()).filter(Boolean);
  // preferência: webhook do n8n (o fluxo do Junior manda o e-mail); sem ele, Resend
  if (process.env.N8N_RNC_WEBHOOK) {
    const x = await fetch(process.env.N8N_RNC_WEBHOOK, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(process.env.N8N_RNC_TOKEN ? { 'X-Hub-Token': process.env.N8N_RNC_TOKEN } : {}) }, body: JSON.stringify({ evento: 'rnc_critica', rnc: 'RNC-' + String(r.numero).padStart(4, '0'),
      tipo: NOME_TIPO[r.tipo], codigo: r.codigo_avaria, codigo_descricao: r.avaria_descricao, produto: r.produto_nome || r.item_nome, lote: r.lote, nf: r.nf, descricao: r.descricao,
      acao_imediata: r.acao_imediata, acao_detalhe: r.tratativa, estudo: estudo ? 'EM-' + String(estudo).padStart(4, '0') : null, registrado_por: r.registrado_por_nome, registrado_em: new Date().toISOString() }) });
    return x.ok ? null : 'falha ao chamar o n8n: ' + x.status;
  }
  if (!process.env.RESEND_API_KEY) return 'e-mail não enviado: falta N8N_RNC_WEBHOOK no Vercel';
  const linhas = [['Tipo', NOME_TIPO[r.tipo]], ['Código', `${r.codigo_avaria} - ${r.avaria_descricao || ''}`], ['Produto', r.produto_nome || r.item_nome], ['Lote', r.lote], ['NF', r.nf], ['Descrição', r.descricao], ['Ação imediata', r.acao_imediata + (r.tratativa ? ' - ' + r.tratativa : '')], ['Estudo de melhoria', estudo ? 'EM-' + String(estudo).padStart(4, '0') : '—'], ['Registrado por', r.registrado_por_nome]];
  const html = `<h2 style="color:#c0392b">RNC CRÍTICA · RNC-${String(r.numero).padStart(4, '0')}</h2><p>Avaliar recall.</p><table cellpadding="6" style="border-collapse:collapse;font:14px Arial">${linhas.map(([k, v]) => `<tr><td style="border:1px solid #ddd;font-weight:bold">${k}</td><td style="border:1px solid #ddd">${escH(v || '—')}</td></tr>`).join('')}</table>`;
  const x = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.RNC_EMAIL_DE || 'Hub FourLab <hub@fourlabnutri.com.br>', to: para, subject: `RNC CRÍTICA RNC-${String(r.numero).padStart(4, '0')} · ${NOME_TIPO[r.tipo]} · lote ${r.lote || '—'}`, html }) });
  return x.ok ? null : 'falha ao enviar o e-mail: ' + (await x.text()).slice(0, 200);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return erro(res, 405, 'use POST');
  try {
    const eu = await quem(req);
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    // consulta: só leitura (listar e detalhe) das duas RNCs juntas, para quem tem a página rnc-consulta
    if (b.tipo === 'estudos') return estudos(req, res, eu, b);
    const consulta = b.tipo === 'todos';
    if (consulta && !['listar', 'detalhe'].includes(b.acao)) return erro(res, 400, 'a consulta só lista e abre RNCs');
    const tipo = consulta ? null : (b.tipo || 'recebimento'), T = consulta ? { pagina: 'rnc-consulta' } : TIPOS[tipo];
    if (!T) return erro(res, 400, 'tipo desconhecido');
    if (!eu || !eu.paginas.includes(T.pagina)) return erro(res, eu ? 403 : 401, eu ? 'sem acesso' : 'não autenticado');
    if (!process.env.SUPABASE_SERVICE_KEY) return erro(res, 500, 'Falta SUPABASE_SERVICE_KEY no Vercel.');
    const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
    const db = sb.schema('qualidade');
    const falta = e => /schema|qualidade|rnc|does not exist/i.test(e.message) ? 'O banco do RNC não está pronto: rode o SQL 006 e exponha o schema "qualidade" na API do Supabase.' : e.message;
    const admin = eu.paginas.includes('rnc-codigos');

    if (b.acao === 'opcoes') {
      const r = await db.from('rnc_codigos').select('codigo, descricao').eq('tipo', tipo).eq('ativo', true).order('codigo');
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ codigos: r.data, codigosAdmin: admin });
    }

    if (b.acao === 'fotos') {     // devolve URLs assinadas de envio, uma por foto: <tipo>/<aaaa>/<mm>/<uuid>.<ext>
      const n = Math.min(Math.max(parseInt(b.qtd, 10) || 0, 1), T.maxFotos), d = new Date(), pasta = `${tipo}/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      const out = [];
      for (let i = 0; i < n; i++) {
        const e = String((b.exts || [])[i] || 'jpg').toLowerCase(), ext = EXT.has(e) ? e : 'jpg';
        const path = `${pasta}/${randomUUID()}.${ext}`;
        const s = await sb.storage.from('rnc-fotos').createSignedUploadUrl(path);
        if (s.error) return erro(res, 500, s.error.message);
        out.push({ path, token: s.data.token });
      }
      return res.status(200).json({ fotos: out });
    }

    if (b.acao === 'criar') {
      const f = {};
      for (const [k, [nome, max]] of Object.entries(T.campos)) { f[k] = txt(b[k], max) || null; if (nome && !f[k]) return erro(res, 400, `Preencha ${nome}.`); }
      const data = /^\d{4}-\d{2}-\d{2}$/.test(b.data_recebimento || '') ? b.data_recebimento : null;
      if (!data || data > new Date(Date.now() + 864e5).toISOString().slice(0, 10)) return erro(res, 400, 'Confira a data de recebimento.');
      const c = await db.from('rnc_codigos').select('codigo').eq('tipo', tipo).eq('codigo', txt(b.codigo_avaria, 10)).eq('ativo', true).maybeSingle();
      if (c.error) return erro(res, 500, falta(c.error));
      if (!c.data) return erro(res, 400, 'Escolha o código da avaria.');
      const lote = txt(b.lote, 60), gravidade = txt(b.gravidade, 20), acao_imediata = txt(b.acao_imediata, 40), tratativa = txt(b.tratativa, 2000) || null;
      if (!lote) return erro(res, 400, 'Informe o lote.');
      if (!GRAVIDADES.includes(gravidade)) return erro(res, 400, 'Escolha a gravidade.');
      if (!ACOES.includes(acao_imediata)) return erro(res, 400, 'Escolha a ação imediata.');
      Object.assign(f, { lote, gravidade, acao_imediata, tratativa });
      const prefixo = new RegExp(`^${tipo}/\\d{4}/\\d{2}/[0-9a-f-]{36}\\.(jpg|jpeg|png|webp)$`);
      const fotos = Array.isArray(b.fotos) ? b.fotos.filter(p => typeof p === 'string' && prefixo.test(p)).slice(0, T.maxFotos) : [];
      const r = await db.from('rnc').insert({ tipo, ...f, data_recebimento: data, codigo_avaria: c.data.codigo, registrado_por: eu.id, registrado_por_nome: eu.nome }).select('id, numero').single();
      if (r.error) return erro(res, 500, falta(r.error));
      if (fotos.length) {
        const w = await db.from('rnc_fotos').insert(fotos.map((path, ordem) => ({ rnc_id: r.data.id, ordem, path })));
        if (w.error) return erro(res, 500, `A RNC ${r.data.numero} foi salva, mas as fotos não: ${w.error.message}`);
      }
      let estudo = null, aviso = null;
      if (gravidade === 'Crítica') {
        const e = await db.from('rnc_estudos').insert({ rnc_ids: [r.data.id], motivo_abertura: 'Crítica', criado_por_nome: 'Automático (RNC crítica)' }).select('numero').single();
        if (e.error) aviso = 'estudo não aberto: ' + e.error.message; else estudo = e.data.numero;
        try { aviso = (await avisarCritica({ tipo, numero: r.data.numero, ...f, codigo_avaria: c.data.codigo, avaria_descricao: (await db.from('rnc_codigos').select('descricao').eq('tipo', tipo).eq('codigo', c.data.codigo).maybeSingle()).data?.descricao, registrado_por_nome: eu.nome }, estudo)) || aviso; }
        catch (x) { aviso = 'falha ao enviar o e-mail: ' + x.message; }
      }
      return res.status(200).json({ ok: true, id: r.data.id, numero: r.data.numero, estudo, aviso });
    }

    // solução de cada RNC (SQL 010); se a tabela ainda não existir, segue sem
    const solucoes = async ids => {
      if (!ids.length) return {};
      const s = await db.from('rnc_solucao').select('*').in('rnc_id', ids.map(String));
      return s.error ? {} : Object.fromEntries(s.data.map(x => [x.rnc_id, x]));
    };

    if (b.acao === 'listar') {
      let q = db.from('rnc_lista').select('*');
      if (tipo) q = q.eq('tipo', tipo);
      const r = await q.order('created_at', { ascending: false }).limit(1000);
      if (r.error) return erro(res, 500, falta(r.error));
      const sol = await solucoes(r.data.map(x => x.id));
      return res.status(200).json({ registros: r.data.map(x => ({ ...x, fotos: Number(x.fotos) || 0, solucao: sol[String(x.id)] || null })) });
    }

    if (b.acao === 'solucao') {
      const solucao = txt(b.solucao, 80), observacao = txt(b.observacao, 2000) || null;
      if (!SOLUCOES[tipo].includes(solucao)) return erro(res, 400, 'Escolha a solução.');
      if (solucao === 'Outro' && !observacao) return erro(res, 400, 'Descreva a solução em "Outro".');
      const r = await db.from('rnc').select('id').eq('id', b.id).eq('tipo', tipo).maybeSingle();
      if (r.error || !r.data) return erro(res, 404, 'RNC não encontrada');
      const w = await db.from('rnc_solucao').upsert({ rnc_id: String(b.id), solucao, observacao, registrado_por: eu.id, registrado_por_nome: eu.nome, registrado_em: new Date().toISOString() }, { onConflict: 'rnc_id' });
      if (w.error) return erro(res, 500, /rnc_solucao/.test(w.error.message) ? 'Rode o SQL 010 no Supabase do Hub.' : w.error.message);
      return res.status(200).json({ ok: true });
    }

    if (b.acao === 'detalhe') {
      let q = db.from('rnc_lista').select('*').eq('id', b.id);
      if (tipo) q = q.eq('tipo', tipo);
      const r = await q.maybeSingle();
      if (r.error || !r.data) return erro(res, 404, 'RNC não encontrada');
      const f = await db.from('rnc_fotos').select('path').eq('rnc_id', b.id).order('ordem');
      const urls = [];
      for (const { path } of f.data || []) { const s = await sb.storage.from('rnc-fotos').createSignedUrl(path, 3600); if (s.data) urls.push(s.data.signedUrl); }
      const sol = await solucoes([r.data.id]);
      return res.status(200).json({ registro: { ...r.data, fotos: urls, solucao: sol[String(r.data.id)] || null, opcoesSolucao: tipo ? SOLUCOES[tipo] : null } });
    }

    if (b.acao === 'codigos' || b.acao === 'salvarCodigo') {
      if (!admin) return erro(res, 403, 'sem acesso aos códigos de avaria');
      if (b.acao === 'salvarCodigo') {
        const codigo = txt(b.codigo, 10), descricao = txt(b.descricao, 120);
        if (!/^[A-Za-z0-9]{1,10}$/.test(codigo) || !descricao) return erro(res, 400, 'Informe o código (letras e números) e a descrição.');
        const w = await db.from('rnc_codigos').upsert({ tipo, codigo, descricao, ativo: b.ativo !== false, updated_at: new Date().toISOString() }, { onConflict: 'tipo,codigo' });
        if (w.error) return erro(res, 500, falta(w.error));
      }
      const r = await db.from('rnc_codigos').select('codigo, descricao, ativo').eq('tipo', tipo).order('codigo');
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ codigos: r.data });
    }
    return erro(res, 400, 'ação desconhecida');
  } catch (e) {
    console.error(e);
    return erro(res, 500, e.message || 'falha');
  }
}

// ---- Estudos de melhoria (nível 2, SQL 014): página rnc-estudos ----
async function estudos(req, res, eu, b) {
  if (!eu || !eu.paginas.includes('rnc-estudos')) return erro(res, eu ? 403 : 401, eu ? 'sem acesso' : 'não autenticado');
  const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
  const db = sb.schema('qualidade');
  const fal = e => erro(res, 500, /rnc_estudos|lote|gravidade/.test(e.message) ? 'Rode o SQL 014 no Supabase do Hub.' : e.message);
  if (b.acao === 'listar') {
    const [e, r] = await Promise.all([db.from('rnc_estudos').select('*').order('numero', { ascending: false }),
      db.from('rnc_lista').select('id, tipo, numero, codigo_avaria, avaria_descricao, produto_nome, item_nome, lote, gravidade, data_recebimento, created_at').order('created_at', { ascending: false }).limit(1000)]);
    if (e.error) return fal(e.error); if (r.error) return fal(r.error);
    return res.status(200).json({ estudos: e.data, rncs: r.data, opcoes: { status: STATUS_EST, m6: M6, tipos: NOME_TIPO } });
  }
  if (b.acao === 'salvar') {
    const d = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null, uuid = /^[0-9a-f-]{36}$/;
    const f = { rnc_ids: (Array.isArray(b.rnc_ids) ? b.rnc_ids : []).filter(x => uuid.test(x)).slice(0, 50), motivo_abertura: b.motivo_abertura === 'Crítica' ? 'Crítica' : 'Reincidência',
      causa_raiz_6m: M6.includes(b.causa_raiz_6m) ? b.causa_raiz_6m : null, causa_raiz: txt(b.causa_raiz, 4000) || null, acao_corretiva: txt(b.acao_corretiva, 4000) || null, acao_preventiva: txt(b.acao_preventiva, 4000) || null,
      responsavel: txt(b.responsavel, 120) || null, prazo: d(b.prazo), status: STATUS_EST.includes(b.status) ? b.status : 'aberto', verificacao_eficacia: txt(b.verificacao_eficacia, 4000) || null,
      verificado_por: txt(b.verificado_por, 120) || null, verificado_em: d(b.verificado_em), aprovado_rt: b.aprovado_rt === true ? true : b.aprovado_rt === false ? false : null, updated_at: new Date().toISOString() };
    if (!f.rnc_ids.length) return erro(res, 400, 'Ligue pelo menos uma RNC.');
    if (f.status === 'encerrado' && (!f.verificacao_eficacia || f.aprovado_rt == null)) return erro(res, 400, 'Para encerrar, registre a verificação de eficácia e a aprovação da RT.');
    const w = b.id ? await db.from('rnc_estudos').update(f).eq('id', b.id).select('numero').single() : await db.from('rnc_estudos').insert({ ...f, criado_por_nome: eu.nome }).select('numero').single();
    if (w.error) return fal(w.error);
    return res.status(200).json({ ok: true, numero: w.data.numero });
  }
  return erro(res, 400, 'ação desconhecida');
}
