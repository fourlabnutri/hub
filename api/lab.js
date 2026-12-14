// Laboratório: chamados de manutenção (com fotos) e solicitação de materiais de uso e consumo.
// Banco: SQL 007 (tabelas public.lab_*). Fotos no bucket privado rnc-fotos, pasta manutencao/, com upload direto do celular (URL assinada).
// Acesso: páginas sol-manutencao, sol-materiais e sol-registros. Cadastro de materiais: sol-catalogo (chefia).
import { createClient } from '@supabase/supabase-js';
import { quem } from './_auth.js';
import { randomUUID } from 'node:crypto';

const erro = (res, c, m) => res.status(c).json({ erro: m });
const txt = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const EXT = new Set(['jpg', 'jpeg', 'png', 'webp']);
const MAX_FOTOS = 8;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return erro(res, 405, 'use POST');
  try {
    const eu = await quem(req);
    const SOL = ['sol-manutencao', 'sol-materiais', 'sol-registros', 'bioflora', 'reg-balanca', 'reg-camara', 'reg-iscas'];
    if (!eu || !SOL.some(p => eu.paginas.includes(p))) return erro(res, eu ? 403 : 401, eu ? 'sem acesso' : 'não autenticado');
    const b0 = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const bio = String(b0.acao || '').startsWith('bio');
    const reg = String(b0.acao || '').startsWith('reg');
    if (bio && !eu.paginas.includes('bioflora')) return erro(res, 403, 'sem acesso à Bioflora');
    if (reg && !eu.paginas.some(p => p.startsWith('reg-'))) return erro(res, 403, 'sem acesso aos Regulatórios');
    if (!bio && !reg && !SOL.slice(0, 3).some(p => eu.paginas.includes(p))) return erro(res, 403, 'sem acesso');
    if (!process.env.SUPABASE_SERVICE_KEY) return erro(res, 500, 'Falta SUPABASE_SERVICE_KEY no Vercel.');
    const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } });
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const falta = e => /lab_|does not exist|relation/i.test(e.message) ? 'O banco do laboratório não está pronto: rode o SQL 007 no Supabase do Hub.' : e.message;

    // ---- Regulatórios (SQL 012): calibração de balanças e câmara de estabilidade ----
    if (reg && b.tipo === 'iscas') {
      if (!eu.paginas.includes('reg-iscas')) return erro(res, 403, 'sem acesso');
      const fal = e => erro(res, 500, /reg_iscas/.test(e.message) ? 'Rode o SQL 014 no Supabase do Hub.' : e.message);
      if (b.acao === 'regIscasFotos') {
        const n = Math.min(Math.max(parseInt(b.qtd, 10) || 0, 1), 20), d = new Date(), pasta = `iscas/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`, out = [];
        for (let i = 0; i < n; i++) { const path = `${pasta}/${randomUUID()}.jpg`, s2 = await sb.storage.from('rnc-fotos').createSignedUploadUrl(path); if (s2.error) return erro(res, 500, s2.error.message); out.push({ path, token: s2.data.token }); }
        return res.status(200).json({ fotos: out });
      }
      if (b.acao === 'regIscasListar') {
        const [c, v] = await Promise.all([sb.from('reg_iscas_caixas').select('*').eq('ativo', true).order('numero'),
          sb.from('reg_iscas_vistorias').select('*, itens:reg_iscas_itens(*)').order('data', { ascending: false }).limit(60)]);
        if (c.error) return fal(c.error); if (v.error) return fal(v.error);
        return res.status(200).json({ caixas: c.data, vistorias: v.data });
      }
      if (b.acao === 'regIscasFoto') {
        const ok = /^iscas\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.jpg$/.test(b.path || ''); if (!ok) return erro(res, 400, 'foto inválida');
        const s2 = await sb.storage.from('rnc-fotos').createSignedUrl(b.path, 3600); if (s2.error) return erro(res, 500, s2.error.message);
        return res.status(200).json({ url: s2.data.signedUrl });
      }
      if (b.acao === 'regIscasSalvar') {
        const data = /^\d{4}-\d{2}-\d{2}$/.test(b.data || '') ? b.data : null;
        if (!data) return erro(res, 400, 'Informe a data.');
        const cx = await sb.from('reg_iscas_caixas').select('*').eq('ativo', true); if (cx.error) return fal(cx.error);
        const it = Array.isArray(b.itens) ? b.itens : [], itens = [];
        for (const c of cx.data) {
          const x = it.find(y => y.caixa === c.numero);
          if (!x) return erro(res, 400, `Preencha a caixa ${c.numero}.`);
          if (x.consumo !== true && x.consumo !== false) return erro(res, 400, `Caixa ${c.numero}: teve consumo?`);
          if (x.mortalidade !== true && x.mortalidade !== false) return erro(res, 400, `Caixa ${c.numero}: teve mortalidade?`);
          if (!/^iscas\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.jpg$/.test(x.foto || '')) return erro(res, 400, `Caixa ${c.numero}: tire a foto da caixa.`);
          const q = parseInt(x.qtd_iscas, 10);
          itens.push({ caixa: c.numero, local: c.local, qtd_iscas: isFinite(q) ? q : null, consumo: x.consumo, mortalidade: x.mortalidade, foto: x.foto });
        }
        const v = await sb.from('reg_iscas_vistorias').insert({ data, produto: txt(b.produto, 80) || null, validade_isca: /^\d{4}-\d{2}-\d{2}$/.test(b.validade_isca || '') ? b.validade_isca : null,
          observacao: txt(b.observacao, 1000) || null, registrado_por: eu.id, registrado_por_nome: eu.nome }).select('id').single();
        if (v.error) return fal(v.error);
        const w = await sb.from('reg_iscas_itens').insert(itens.map(i => ({ ...i, vistoria_id: v.data.id })));
        if (w.error) { await sb.from('reg_iscas_vistorias').delete().eq('id', v.data.id); return fal(w.error); }
        return res.status(200).json({ ok: true, id: v.data.id });
      }
      return erro(res, 400, 'ação desconhecida');
    }
    if (reg) {
      const tipo = b.tipo === 'camara' ? 'camara' : 'balanca';
      if (!eu.paginas.includes('reg-' + tipo)) return erro(res, 403, 'sem acesso');
      const fal = e => erro(res, 500, /foto/.test(e.message) ? 'Rode o SQL 015 no Supabase do Hub.' : /reg_/.test(e.message) ? 'Rode o SQL 012 no Supabase do Hub.' : e.message);
      const num = v => { const n = Number(String(v ?? '').replace(',', '.')); return isFinite(n) && String(v ?? '').trim() !== '' ? n : null; };
      if (b.acao === 'regEquip') {
        const nome = txt(b.nome, 120);
        if (nome) { const w = await sb.from('reg_equipamentos').upsert({ tipo, nome, temp_alvo: num(b.temp_alvo), umid_alvo: num(b.umid_alvo), ativo: true }, { onConflict: 'tipo,nome' }); if (w.error) return fal(w.error); }
        const r = await sb.from('reg_equipamentos').select('nome, temp_alvo, umid_alvo').eq('tipo', tipo).eq('ativo', true).order('nome');
        if (r.error) return fal(r.error);
        return res.status(200).json({ equipamentos: r.data });
      }
      const fotoOk = p => /^balanca\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.jpg$/.test(p || '');
      if (tipo === 'balanca' && b.acao === 'regFotoNova') {
        const d = new Date(), path = `balanca/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}.jpg`;
        const s2 = await sb.storage.from('rnc-fotos').createSignedUploadUrl(path); if (s2.error) return erro(res, 500, s2.error.message);
        return res.status(200).json({ path, token: s2.data.token });
      }
      if (tipo === 'balanca' && b.acao === 'regFoto') {
        if (!fotoOk(b.path)) return erro(res, 400, 'foto inválida');
        const s2 = await sb.storage.from('rnc-fotos').createSignedUrl(b.path, 3600); if (s2.error) return erro(res, 500, s2.error.message);
        return res.status(200).json({ url: s2.data.signedUrl });
      }
      const tab = 'reg_' + tipo;
      if (b.acao === 'regListar') {
        const de = /^\d{4}-\d{2}$/.test(b.mes || '') ? b.mes : new Date().toISOString().slice(0, 7);
        const ini = de + '-01', fim = new Date(Date.UTC(+de.slice(0, 4), +de.slice(5, 7), 1)).toISOString().slice(0, 10);
        const r = await sb.from(tab).select('*').gte('data', ini).lt('data', fim).order('data', { ascending: false }).order('hora', { ascending: false });
        if (r.error) return fal(r.error);
        return res.status(200).json({ registros: r.data });
      }
      if (b.acao === 'regSalvar') {
        const f = { equipamento: txt(b.equipamento, 120), data: /^\d{4}-\d{2}-\d{2}$/.test(b.data || '') ? b.data : null, hora: /^\d{2}:\d{2}$/.test(b.hora || '') ? b.hora : null, registrado_por: eu.id, registrado_por_nome: eu.nome };
        if (!f.equipamento) return erro(res, 400, 'Escolha o equipamento.');
        if (!f.data) return erro(res, 400, 'Informe a data.');
        if (tipo === 'balanca') {
          Object.assign(f, { peso_padrao: num(b.peso_padrao), peso_medido: num(b.peso_medido), observacao: txt(b.observacao, 1000) || null });
          if (f.peso_padrao == null || f.peso_medido == null) return erro(res, 400, 'Informe o peso padrão e o medido.');
          if (b.conforme !== true && b.conforme !== false) return erro(res, 400, 'Marque Conforme ou Não conforme.');
          if (!fotoOk(b.foto)) return erro(res, 400, 'Tire a foto da verificação.');
          f.foto = b.foto;
          f.desvio = Math.round((f.peso_medido - f.peso_padrao) * 1000) / 1000; f.conforme = b.conforme;
        } else {
          for (const k of ['temp', 'umid', 'term_temp_min', 'term_temp_max', 'term_temp_dia', 'term_umid_min', 'term_umid_max', 'term_umid_dia']) f[k] = num(b[k]);
          f.justificativa = txt(b.justificativa, 1000) || null;
          if (f.temp == null || f.umid == null) return erro(res, 400, 'Informe a temperatura e a umidade da câmara.');
        }
        const r = await sb.from(tab).insert(f).select('id').single();
        if (r.error) return fal(r.error);
        return res.status(200).json({ ok: true, id: r.data.id });
      }
      return erro(res, 400, 'ação desconhecida');
    }

    // ---- Bioflora (SQL 011): transferência de MP e produção para cobrança ----
    if (b.acao === 'bioListar') {
      const de = /^\d{4}-\d{2}$/.test(b.mes || '') ? b.mes : new Date().toISOString().slice(0, 7);
      const ini = de + '-01', fim = new Date(Date.UTC(+de.slice(0, 4), +de.slice(5, 7), 1)).toISOString().slice(0, 10);
      const [t, p] = await Promise.all([
        sb.from('bio_transferencias').select('*').gte('data', ini).lt('data', fim).order('data', { ascending: false }),
        sb.from('bio_producao').select('*').gte('data', ini).lt('data', fim).order('data', { ascending: false }),
      ]);
      const e = t.error || p.error;
      if (e) return erro(res, 500, /bio_/.test(e.message) ? 'Rode o SQL 011 no Supabase do Hub.' : e.message);
      return res.status(200).json({ transferencias: t.data, producao: p.data });
    }
    if (b.acao === 'bioSalvar') {
      const tab = b.tipo === 'producao' ? 'bio_producao' : 'bio_transferencias';
      const dt = v => /^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null, num = v => { const n = Number(String(v ?? '').replace(',', '.')); return isFinite(n) && String(v ?? '').trim() !== '' ? n : null; };
      const f = { data: dt(b.data), lote: txt(b.lote, 60) || null, produto: txt(b.produto, 160), quantidade: num(b.quantidade), unidade: txt(b.unidade, 10) || null,
        valor_unitario: num(b.valor_unitario), observacao: txt(b.observacao, 1000) || null, registrado_por: eu.id, registrado_por_nome: eu.nome };
      if (tab === 'bio_transferencias') Object.assign(f, { data_fabricacao: dt(b.data_fabricacao), data_validade: dt(b.data_validade), nota_fiscal: txt(b.nota_fiscal, 40) || null, fornecedor: txt(b.fornecedor, 160) || null });
      if (!f.data) return erro(res, 400, 'Informe a data.');
      if (!f.produto) return erro(res, 400, 'Informe o produto.');
      if (!f.quantidade || f.quantidade <= 0) return erro(res, 400, 'Informe a quantidade.');
      const r = await sb.from(tab).insert(f).select('id').single();
      if (r.error) return erro(res, 500, /bio_/.test(r.error.message) ? 'Rode o SQL 011 no Supabase do Hub.' : r.error.message);
      return res.status(200).json({ ok: true, id: r.data.id });
    }

    if (b.acao === 'catalogo') {
      const r = await sb.from('lab_materiais_catalogo').select('categoria, item, unidade').eq('ativo', true).order('categoria').order('item');
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ itens: r.data });
    }

    if (b.acao === 'catalogoTodos' || b.acao === 'salvarItem') {
      if (!eu.paginas.includes('sol-catalogo')) return erro(res, 403, 'Só a chefia cadastra materiais.');
      if (b.acao === 'salvarItem') {
        const categoria = txt(b.categoria, 60), item = txt(b.item, 120), unidade = txt(b.unidade, 20) || 'un';
        if (!categoria || !item) return erro(res, 400, 'Informe a categoria e o item.');
        const w = await sb.from('lab_materiais_catalogo').upsert({ categoria, item, unidade, ativo: b.ativo !== false }, { onConflict: 'categoria,item' });
        if (w.error) return erro(res, 500, falta(w.error));
      }
      const r = await sb.from('lab_materiais_catalogo').select('categoria, item, unidade, ativo').order('categoria').order('item');
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ itens: r.data });
    }

    if (b.acao === 'fotos') {
      const n = Math.min(Math.max(parseInt(b.qtd, 10) || 0, 1), MAX_FOTOS), d = new Date();
      const pasta = `manutencao/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}`, out = [];
      for (let i = 0; i < n; i++) {
        const e = String((b.exts || [])[i] || 'jpg').toLowerCase(), path = `${pasta}/${randomUUID()}.${EXT.has(e) ? e : 'jpg'}`;
        const s = await sb.storage.from('rnc-fotos').createSignedUploadUrl(path);
        if (s.error) return erro(res, 500, s.error.message);
        out.push({ path, token: s.data.token });
      }
      return res.status(200).json({ fotos: out });
    }

    if (b.acao === 'manutencao') {
      const f = { local: txt(b.local, 120), item: txt(b.item, 160), descricao: txt(b.descricao, 4000), prioridade: ['baixa', 'normal', 'alta', 'urgente'].includes(b.prioridade) ? b.prioridade : 'normal' };
      if (!f.local) return erro(res, 400, 'Informe o local.');
      if (!f.item) return erro(res, 400, 'Informe o que está com problema.');
      if (!f.descricao) return erro(res, 400, 'Descreva o problema.');
      const ok = /^manutencao\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/;
      const fotos = Array.isArray(b.fotos) ? b.fotos.filter(p => typeof p === 'string' && ok.test(p)).slice(0, MAX_FOTOS) : [];
      const r = await sb.from('lab_manutencao').insert({ ...f, fotos, registrado_por: eu.id, registrado_por_nome: eu.nome }).select('numero').single();
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ ok: true, numero: r.data.numero });
    }

    if (b.acao === 'materiais') {
      const setor = txt(b.setor, 80);
      if (!setor) return erro(res, 400, 'Informe o setor.');
      const cat = await sb.from('lab_materiais_catalogo').select('categoria, item, unidade').eq('ativo', true);
      if (cat.error) return erro(res, 500, falta(cat.error));
      const itens = (Array.isArray(b.itens) ? b.itens : []).slice(0, 40).map(x => {
        const q = Math.min(Math.max(parseInt(x.quantidade, 10) || 0, 0), 9999);
        const c = cat.data.find(y => y.categoria === x.categoria && y.item === x.item);
        const outro = !c && txt(x.item, 120);
        return q && (c || outro) ? { categoria: txt(x.categoria, 60), item: c ? c.item : outro, unidade: c ? c.unidade : txt(x.unidade, 20) || 'un', quantidade: q } : null;
      }).filter(Boolean);
      if (!itens.length) return erro(res, 400, 'Adicione pelo menos um item com quantidade.');
      const r = await sb.from('lab_materiais_pedidos').insert({ setor, itens, urgencia: b.urgencia === 'urgente' ? 'urgente' : 'normal', observacao: txt(b.observacao, 2000) || null, registrado_por: eu.id, registrado_por_nome: eu.nome }).select('numero').single();
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ ok: true, numero: r.data.numero });
    }

    if (b.acao === 'listar') {
      const [m, p] = await Promise.all([
        sb.from('lab_manutencao').select('id, numero, local, item, prioridade, descricao, status, fotos, registrado_por_nome, created_at').order('created_at', { ascending: false }).limit(300),
        sb.from('lab_materiais_pedidos').select('id, numero, setor, urgencia, observacao, itens, status, registrado_por_nome, created_at').order('created_at', { ascending: false }).limit(300),
      ]);
      if (m.error) return erro(res, 500, falta(m.error));
      if (p.error) return erro(res, 500, falta(p.error));
      return res.status(200).json({ manutencao: m.data.map(x => ({ ...x, fotos: (x.fotos || []).length })), materiais: p.data });
    }

    if (b.acao === 'fotosChamado') {
      const r = await sb.from('lab_manutencao').select('fotos').eq('id', b.id).maybeSingle();
      if (r.error || !r.data) return erro(res, 404, 'Chamado não encontrado');
      const urls = [];
      for (const path of r.data.fotos || []) { const s = await sb.storage.from('rnc-fotos').createSignedUrl(path, 3600); if (s.data) urls.push(s.data.signedUrl); }
      return res.status(200).json({ fotos: urls });
    }
    return erro(res, 400, 'ação desconhecida');
  } catch (e) {
    console.error(e);
    return erro(res, 500, e.message || 'falha');
  }
}
