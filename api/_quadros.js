// Quadros (kanban interno, página "quadros"). Atendido por /api/gestao?m=quadros para não gastar mais uma função do Vercel.
// Banco: SQL 020 (public.qd_*), sem leitura pelo navegador. Anexos: bucket privado quadros-anexos, upload direto com link assinado.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { quem, ACESSO } from './_auth.js';

const PAGINA = 'quadros', BUCKET = 'quadros-anexos', MAX_MB = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
class Aviso extends Error { constructor(m, c = 400) { super(m); this.code = c; this.aviso = true; } }
const id = v => { if (!UUID.test(v || '')) throw new Aviso('Item inválido.'); return v; };
const txt = (v, max, campo) => { const t = String(v == null ? '' : v).trim().slice(0, max); if (campo && !t) throw new Aviso(`Preencha: ${campo}.`); return t; };
const cor = (v, p) => /^#[0-9a-f]{6}$/i.test(v || '') ? v : p;
const num = v => { const n = Number(v); if (!Number.isFinite(n)) throw new Aviso('Posição inválida.'); return n; };
const data = v => { if (v == null || v === '') return null; if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v))) throw new Aviso('Data inválida.'); return v; };
const br = d => d.split('-').reverse().join('/');

export default async function quadros(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return res.status(405).json({ erro: 'use POST' });
  try {
    const eu = await quem(req);
    if (!eu) return res.status(401).json({ erro: 'não autenticado' });
    if (!eu.paginas.includes(PAGINA)) return res.status(403).json({ erro: 'sem acesso aos Quadros' });
    if (!process.env.SUPABASE_SERVICE_KEY) return res.status(500).json({ erro: 'Falta SUPABASE_SERVICE_KEY no Vercel.' });
    const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const fn = Object.prototype.hasOwnProperty.call(ACOES, b.acao) ? ACOES[b.acao] : null;
    if (!fn) return res.status(400).json({ erro: 'ação inválida' });
    const ok = async q => { const r = await q; if (r.error) throw r.error; return r.data; };
    const um = async (q, oque) => { const r = await q.maybeSingle(); if (r.error) throw r.error; if (!r.data) throw new Aviso(`${oque} não existe mais.`, 404); return r.data; };
    const log = (cartao_id, texto) => sb.from('qd_atividades').insert({ cartao_id, autor_nome: eu.nome, texto: texto.slice(0, 300) });
    const cartao = cid => um(sb.from('qd_cartoes').select('*').eq('id', id(cid)), 'Este cartão');
    const toca = cid => sb.from('qd_cartoes').update({ atualizado_em: new Date().toISOString() }).eq('id', cid);
    const assinar = async paths => {
      if (!paths.length) return {};
      const r = await sb.storage.from(BUCKET).createSignedUrls(paths, 3600); if (r.error) return {};
      return Object.fromEntries(r.data.filter(x => x.signedUrl).map(x => [x.path, x.signedUrl]));
    };
    return res.status(200).json(await fn({ sb, b, eu, ok, um, log, cartao, toca, assinar }) || { ok: true });
  } catch (e) {
    if (e.aviso) return res.status(e.code).json({ erro: e.message });
    const m = String(e.message || e);
    console.error('quadros:', m.slice(0, 200));
    return res.status(500).json({ erro: /qd_|schema cache|does not exist/i.test(m) ? 'O banco dos Quadros não está pronto: rode o SQL 020 no Supabase do Hub.' : 'Falha no banco. Tente de novo.' });
  }
}

// apaga os arquivos do bucket antes de apagar as linhas
async function limparArquivos({ sb, ok }, cartoes) {
  for (let i = 0; i < cartoes.length; i += 100) {
    const an = await ok(sb.from('qd_anexos').select('path').in('cartao_id', cartoes.slice(i, i + 100)));
    if (an.length) { const r = await sb.storage.from(BUCKET).remove(an.map(a => a.path)); if (r.error) throw r.error; }
  }
}
// cartões do quadro, em páginas (o PostgREST devolve no máximo 1000 por vez)
async function todosCartoes({ sb, ok }, quadro, arquivado, campos) {
  const out = [];
  for (let de = 0; ; de += 1000) {
    const p = await ok(sb.from('qd_cartoes').select(campos).eq('quadro_id', quadro).eq('arquivado', arquivado).order('ordem').order('id').range(de, de + 999));
    out.push(...p); if (p.length < 1000) return out;
  }
}

const ACOES = {
  // ---------- quadros ----------
  async inicio({ sb, ok, eu }) {
    const [quadros, perfis, cargos] = await Promise.all([
      ok(sb.from('qd_quadros').select('*').order('criado_em')),
      ok(sb.from('profiles').select('id, nome, role, extras').eq('ativo', true).order('nome')),
      ok(sb.from('cargos').select('id, paginas'))]);
    const pag = Object.fromEntries(cargos.map(c => [c.id, c.paginas || []]));
    const pessoas = perfis.filter(p => p.role === 'diretoria' || (pag[p.role] || ACESSO[p.role] || []).includes(PAGINA) || (p.extras || []).includes(PAGINA)).map(p => ({ id: p.id, nome: p.nome || 'Sem nome' }));
    return { quadros, pessoas, eu: { id: eu.id, nome: eu.nome } };
  },
  async quadroCriar({ sb, b, eu, ok }) {
    const q = await ok(sb.from('qd_quadros').insert({ nome: txt(b.nome, 80, 'nome do quadro'), cor: cor(b.cor, '#e96709'), criado_por: eu.nome }).select('*').single());
    await ok(sb.from('qd_listas').insert([['A fazer', '#8a7f78'], ['Em andamento', '#2b6fc4'], ['Em aprovação', '#d99a00'], ['Concluído', '#1fa855']].map(([nome, c], i) => ({ quadro_id: q.id, nome, cor: c, ordem: (i + 1) * 1024 }))));
    await ok(sb.from('qd_etiquetas').insert([['Urgente', '#d24646'], ['Design', '#c8338a'], ['Vídeo', '#7a54d8'], ['Texto', '#2b6fc4']].map(([nome, c]) => ({ quadro_id: q.id, nome, cor: c }))));
    return { quadro: q };
  },
  async quadroSalvar({ sb, b, um }) {
    const m = {}; if (b.nome != null) m.nome = txt(b.nome, 80, 'nome do quadro'); if (b.cor != null) m.cor = cor(b.cor, '#e96709'); if (b.arquivado != null) m.arquivado = !!b.arquivado;
    if (!Object.keys(m).length) throw new Aviso('Nada para salvar.');
    return { quadro: await um(sb.from('qd_quadros').update(m).eq('id', id(b.id)).select('*'), 'Este quadro') };
  },
  async quadroExcluir(x) {
    const { sb, b, ok, um } = x, q = await um(sb.from('qd_quadros').select('*').eq('id', id(b.id)), 'Este quadro');
    if (!q.arquivado) throw new Aviso('Arquive o quadro antes de excluir.');
    const cs = [...await todosCartoes(x, q.id, false, 'id'), ...await todosCartoes(x, q.id, true, 'id')];
    await limparArquivos(x, cs.map(c => c.id));
    await ok(sb.from('qd_quadros').delete().eq('id', q.id));
  },
  async abrir(x) {
    const { sb, b, ok, um, assinar } = x, q = await um(sb.from('qd_quadros').select('*').eq('id', id(b.id)), 'Este quadro');
    const [listas, etiquetas, cartoes] = await Promise.all([
      ok(sb.from('qd_listas').select('*').eq('quadro_id', q.id).order('ordem').order('id')),
      ok(sb.from('qd_etiquetas').select('*').eq('quadro_id', q.id).order('nome')),
      todosCartoes(x, q.id, false, '*, itens:qd_itens(feito), comentarios:qd_comentarios(id), anexos:qd_anexos(id)')]);
    const urls = await assinar([...new Set(cartoes.map(c => c.capa).filter(c => c && c[0] !== '#'))]);
    return { quadro: q, listas, etiquetas, urls,
      cartoes: cartoes.map(({ itens, comentarios, anexos, descricao, ...c }) => ({ ...c, tem_descricao: !!descricao, n_itens: itens.length, n_feitos: itens.filter(i => i.feito).length, n_coment: comentarios.length, n_anexos: anexos.length })) };
  },
  async arquivados(x) { return { cartoes: await todosCartoes(x, id(x.b.id), true, 'id, titulo, lista_id, atualizado_em') }; },

  // ---------- listas ----------
  async listaCriar({ sb, b, ok }) {
    const u = await ok(sb.from('qd_listas').select('ordem').eq('quadro_id', id(b.quadro_id)).order('ordem', { ascending: false }).limit(1));
    return { lista: await ok(sb.from('qd_listas').insert({ quadro_id: b.quadro_id, nome: txt(b.nome, 80, 'nome da lista'), cor: cor(b.cor, '#8a7f78'), ordem: (u[0] ? u[0].ordem : 0) + 1024 }).select('*').single()) };
  },
  async listaSalvar({ sb, b, um }) {
    const m = {}; if (b.nome != null) m.nome = txt(b.nome, 80, 'nome da lista'); if (b.cor != null) m.cor = cor(b.cor, '#8a7f78'); if (b.arquivado != null) m.arquivado = !!b.arquivado; if (b.ordem != null) m.ordem = num(b.ordem);
    if (!Object.keys(m).length) throw new Aviso('Nada para salvar.');
    return { lista: await um(sb.from('qd_listas').update(m).eq('id', id(b.id)).select('*'), 'Esta lista') };
  },

  // ---------- etiquetas ----------
  async etiquetaSalvar({ sb, b, ok, um }) {
    const m = { nome: txt(b.nome, 40, 'nome da etiqueta'), cor: cor(b.cor, '#e96709') };
    return { etiqueta: b.id ? await um(sb.from('qd_etiquetas').update(m).eq('id', id(b.id)).select('*'), 'Esta etiqueta') : await ok(sb.from('qd_etiquetas').insert({ ...m, quadro_id: id(b.quadro_id) }).select('*').single()) };
  },
  async etiquetaExcluir({ sb, b, ok }) { await ok(sb.from('qd_etiquetas').delete().eq('id', id(b.id))); },   // id órfão no cartão é ignorado na tela

  // ---------- cartões ----------
  async cartaoCriar({ sb, b, eu, ok, um, log }) {
    const l = await um(sb.from('qd_listas').select('id, nome, quadro_id').eq('id', id(b.lista_id)), 'Esta lista');
    const u = await ok(sb.from('qd_cartoes').select('ordem').eq('lista_id', l.id).eq('arquivado', false).order('ordem', { ascending: false }).limit(1));
    const c = await ok(sb.from('qd_cartoes').insert({ quadro_id: l.quadro_id, lista_id: l.id, titulo: txt(b.titulo, 300, 'título'), ordem: (u[0] ? u[0].ordem : 0) + 1024, criado_por: eu.nome }).select('*').single());
    await log(c.id, `criou o cartão em ${l.nome}`);
    return { cartao: c };
  },
  async cartao({ sb, ok, cartao, assinar, b }) {
    const c = await cartao(b.id);
    const de = (t, o, asc = true) => ok(sb.from(t).select('*').eq('cartao_id', c.id).order(o, { ascending: asc }).limit(500));
    const [checklists, itens, comentarios, anexos, atividades] = await Promise.all([de('qd_checklists', 'criado_em'), de('qd_itens', 'criado_em'), de('qd_comentarios', 'criado_em', false), de('qd_anexos', 'criado_em', false), ok(sb.from('qd_atividades').select('*').eq('cartao_id', c.id).order('id', { ascending: false }).limit(50))]);
    return { cartao: c, checklists: checklists.map(k => ({ ...k, itens: itens.filter(i => i.checklist_id === k.id) })), comentarios, anexos, atividades, urls: await assinar(anexos.map(a => a.path)) };
  },
  async cartaoSalvar({ sb, b, um, ok, cartao, log }) {
    const a = await cartao(b.id), m = {}, logs = [];
    if (b.titulo != null) m.titulo = txt(b.titulo, 300, 'título');
    if (b.descricao != null) { m.descricao = txt(b.descricao, 20000) || null; if (m.descricao !== a.descricao) logs.push('alterou a descrição'); }
    if ('inicio' in b) m.inicio = data(b.inicio);
    if ('prazo' in b) { m.prazo = data(b.prazo); if (m.prazo !== a.prazo) logs.push(m.prazo ? `definiu o prazo para ${br(m.prazo)}` : 'removeu o prazo'); }
    const ini = 'inicio' in m ? m.inicio : a.inicio, fim = 'prazo' in m ? m.prazo : a.prazo;
    if (ini && fim && ini > fim) throw new Aviso('O início não pode ser depois do prazo.');
    if (b.concluido != null) { m.concluido = !!b.concluido; if (m.concluido !== a.concluido) logs.push(m.concluido ? 'marcou como concluído' : 'reabriu o cartão'); }
    if (b.arquivado != null) { m.arquivado = !!b.arquivado; if (m.arquivado !== a.arquivado) logs.push(m.arquivado ? 'arquivou o cartão' : 'restaurou o cartão');
      if (!m.arquivado) await ok(sb.from('qd_listas').update({ arquivado: false }).eq('id', a.lista_id)); }   // restaurar em lista arquivada traz a lista de volta
    if ('capa' in b) {
      if (!b.capa) m.capa = null; else if (cor(b.capa)) m.capa = b.capa;
      else { const an = await ok(sb.from('qd_anexos').select('path').eq('cartao_id', a.id).eq('path', String(b.capa))); if (!an.length) throw new Aviso('Capa inválida.'); m.capa = an[0].path; }
    }
    if (!Object.keys(m).length) throw new Aviso('Nada para salvar.');
    m.atualizado_em = new Date().toISOString();
    const c = await um(sb.from('qd_cartoes').update(m).eq('id', a.id).select('*'), 'Este cartão');
    for (const t of logs) await log(a.id, t);
    return { cartao: c };
  },
  // liga/desliga etiqueta ou membro
  async cartaoMarcar({ sb, b, um, ok, cartao, log }) {
    const c = await cartao(b.id), campo = b.campo === 'membros' ? 'membros' : 'etiquetas', v = id(b.valor);
    const lista = c[campo].filter(x => x !== v); if (b.on) lista.push(v);
    let nome;
    if (campo === 'membros') { const p = await ok(sb.from('profiles').select('nome').eq('id', v)); if (!p[0]) throw new Aviso('Pessoa inválida.'); nome = p[0].nome; }
    else { const e = await ok(sb.from('qd_etiquetas').select('nome').eq('id', v).eq('quadro_id', c.quadro_id)); if (!e[0]) throw new Aviso('Etiqueta inválida.'); }
    const n = await um(sb.from('qd_cartoes').update({ [campo]: lista, atualizado_em: new Date().toISOString() }).eq('id', c.id).select('*'), 'Este cartão');
    if (nome) await log(c.id, `${b.on ? 'incluiu' : 'retirou'} ${nome}`);
    return { cartao: n };
  },
  async cartaoMover({ sb, b, ok, um, cartao, log }) {
    const c = await cartao(b.id), l = await um(sb.from('qd_listas').select('*').eq('id', id(b.lista_id)), 'Esta lista');
    const m = { lista_id: l.id, quadro_id: l.quadro_id, atualizado_em: new Date().toISOString() };
    if (b.ordem != null) m.ordem = num(b.ordem);
    else { const u = await ok(sb.from('qd_cartoes').select('ordem').eq('lista_id', l.id).eq('arquivado', false).neq('id', c.id).order('ordem', { ascending: false }).limit(1)); m.ordem = (u[0] ? u[0].ordem : 0) + 1024; }
    if (l.quadro_id !== c.quadro_id) m.etiquetas = [];   // as etiquetas são de cada quadro
    const n = await um(sb.from('qd_cartoes').update(m).eq('id', c.id).select('*'), 'Este cartão');
    if (l.id !== c.lista_id) await log(c.id, `moveu para ${l.nome}`);
    return { cartao: n };
  },
  // depois de muitos arrastes a distância entre as posições acaba: renumera a lista inteira
  async renumerar({ sb, b, ok }) {
    const tab = b.tipo === 'listas' ? 'qd_listas' : 'qd_cartoes', ids = (Array.isArray(b.ids) ? b.ids : []).slice(0, 3000).map(id);
    for (let i = 0; i < ids.length; i += 25) await Promise.all(ids.slice(i, i + 25).map((x, k) => ok(sb.from(tab).update({ ordem: (i + k + 1) * 1024 }).eq('id', x))));
  },
  async cartaoDuplicar({ sb, b, eu, ok, cartao, log }) {
    const c = await cartao(b.id);
    const n = await ok(sb.from('qd_cartoes').insert({ quadro_id: c.quadro_id, lista_id: c.lista_id, titulo: `${c.titulo} (cópia)`.slice(0, 300), descricao: c.descricao, ordem: c.ordem + 0.5, inicio: c.inicio, prazo: c.prazo, capa: c.capa && c.capa[0] === '#' ? c.capa : null, etiquetas: c.etiquetas, membros: c.membros, criado_por: eu.nome }).select('*').single());
    const ks = await ok(sb.from('qd_checklists').select('*').eq('cartao_id', c.id).order('criado_em'));
    for (const k of ks) {
      const nk = await ok(sb.from('qd_checklists').insert({ cartao_id: n.id, nome: k.nome }).select('id').single());
      const it = await ok(sb.from('qd_itens').select('texto, criado_em').eq('checklist_id', k.id).order('criado_em'));
      if (it.length) await ok(sb.from('qd_itens').insert(it.map(i => ({ ...i, checklist_id: nk.id, cartao_id: n.id }))));
    }
    await log(n.id, `duplicou de "${c.titulo}"`);
    return { cartao: n };
  },
  async cartaoExcluir(x) {
    const c = await x.cartao(x.b.id); if (!c.arquivado) throw new Aviso('Arquive o cartão antes de excluir.');
    await limparArquivos(x, [c.id]); await x.ok(x.sb.from('qd_cartoes').delete().eq('id', c.id));
  },

  // ---------- checklists ----------
  async checklistCriar({ sb, b, ok, cartao }) { const c = await cartao(b.cartao_id); return { checklist: await ok(sb.from('qd_checklists').insert({ cartao_id: c.id, nome: txt(b.nome, 120, 'nome do checklist') }).select('*').single()) }; },
  async checklistSalvar({ sb, b, um }) { await um(sb.from('qd_checklists').update({ nome: txt(b.nome, 120, 'nome do checklist') }).eq('id', id(b.id)).select('id'), 'Este checklist'); },
  async checklistExcluir({ sb, b, ok }) { await ok(sb.from('qd_checklists').delete().eq('id', id(b.id))); },
  async itemCriar({ sb, b, ok, um }) {
    const k = await um(sb.from('qd_checklists').select('*').eq('id', id(b.checklist_id)), 'Este checklist');
    return { item: await ok(sb.from('qd_itens').insert({ checklist_id: k.id, cartao_id: k.cartao_id, texto: txt(b.texto, 500, 'item') }).select('*').single()) };
  },
  async itemSalvar({ sb, b, um }) {
    const m = {}; if (b.texto != null) m.texto = txt(b.texto, 500, 'item'); if (b.feito != null) m.feito = !!b.feito;
    if (!Object.keys(m).length) throw new Aviso('Nada para salvar.');
    return { item: await um(sb.from('qd_itens').update(m).eq('id', id(b.id)).select('*'), 'Este item') };
  },
  async itemExcluir({ sb, b, ok }) { await ok(sb.from('qd_itens').delete().eq('id', id(b.id))); },

  // ---------- comentários (cada um edita e apaga só os seus) ----------
  async comentar({ sb, b, eu, ok, cartao, toca }) { const c = await cartao(b.cartao_id); await ok(sb.from('qd_comentarios').insert({ cartao_id: c.id, autor: eu.id, autor_nome: eu.nome, texto: txt(b.texto, 5000, 'comentário') })); await toca(c.id); },
  async comentarioSalvar({ sb, b, eu, um }) { await um(sb.from('qd_comentarios').update({ texto: txt(b.texto, 5000, 'comentário') }).eq('id', id(b.id)).eq('autor', eu.id).select('id'), 'Este comentário'); },
  async comentarioExcluir({ sb, b, eu, ok }) { await ok(sb.from('qd_comentarios').delete().eq('id', id(b.id)).eq('autor', eu.id)); },

  // ---------- anexos ----------
  async upload({ sb, b, cartao }) {
    const c = await cartao(b.cartao_id), tam = Number(b.tamanho) || 0;
    if (!tam || tam > MAX_MB * 1048576) throw new Aviso(`O arquivo pode ter até ${MAX_MB} MB.`);
    const ext = (String(b.nome || '').match(/\.([a-z0-9]{1,8})$/i) || [, 'bin'])[1].toLowerCase(), path = `${c.id}/${randomUUID()}.${ext}`;
    const s = await sb.storage.from(BUCKET).createSignedUploadUrl(path); if (s.error) throw new Aviso('Não foi possível preparar o envio do arquivo.', 500);
    return { path, token: s.data.token };
  },
  async anexar({ sb, b, eu, ok, cartao, log }) {
    const c = await cartao(b.cartao_id), p = String(b.path || '');
    if (!p.startsWith(c.id + '/') || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.[a-z0-9]{1,8}$/i.test(p)) throw new Aviso('Arquivo inválido.');
    const mime = txt(b.mime, 100), nome = txt(b.nome, 200, 'nome do arquivo');
    await ok(sb.from('qd_anexos').insert({ cartao_id: c.id, path: p, nome, mime, tamanho: Number(b.tamanho) || null, criado_por: eu.nome }));
    if (!c.capa && /^image\/(jpeg|png|webp|gif)$/.test(mime)) await ok(sb.from('qd_cartoes').update({ capa: p }).eq('id', c.id));
    await log(c.id, `anexou ${nome}`);
  },
  async anexoExcluir({ sb, b, ok, um, log }) {
    const a = await um(sb.from('qd_anexos').select('*').eq('id', id(b.id)), 'Este anexo');
    const r = await sb.storage.from(BUCKET).remove([a.path]); if (r.error) throw r.error;
    await ok(sb.from('qd_anexos').delete().eq('id', a.id));
    await ok(sb.from('qd_cartoes').update({ capa: null }).eq('id', a.cartao_id).eq('capa', a.path));
    await log(a.cartao_id, `excluiu o anexo ${a.nome}`);
  },
};
