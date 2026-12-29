// Caixa de entrada do WhatsApp: escritas do Hub no schema "whatsapp_hub" do Supabase do Hub (tabelas criadas pelo SQL hub_whatsapp_hub.sql).
// O navegador só LÊ (sessão do usuário + realtime). Responder, tentar de novo, marcar lida e marcar atendido passam por aqui, com a chave service.
// O envio de fato é do n8n: um webhook do banco pega a linha "pendente" e atualiza wamid/status.
// Acesso: página "whatsapp" do hub. Não registrar telefones nem textos de clientes em log.
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { quem } from './_auth.js';

const erro = (res, c, m) => res.status(c).json({ erro: m });
const BUCKET = 'whatsapp-midia';
// limites da Meta por tipo (MB) e formatos aceitos: mime -> [tipo, extensão]
const LIM = { image: 5, video: 16, audio: 16, document: 100 };
const OX = 'application/vnd.openxmlformats-officedocument.';
const ACEITOS = { 'image/jpeg': ['image', 'jpg'], 'image/png': ['image', 'png'], 'video/mp4': ['video', 'mp4'],
  'audio/ogg': ['audio', 'ogg'], 'audio/mpeg': ['audio', 'mp3'], 'audio/mp4': ['audio', 'm4a'],
  'application/pdf': ['document', 'pdf'], 'text/plain': ['document', 'txt'], 'application/msword': ['document', 'doc'], [OX + 'wordprocessingml.document']: ['document', 'docx'],
  'application/vnd.ms-excel': ['document', 'xls'], [OX + 'spreadsheetml.sheet']: ['document', 'xlsx'], 'application/vnd.ms-powerpoint': ['document', 'ppt'], [OX + 'presentationml.presentation']: ['document', 'pptx'] };
const aceito = mime => Object.hasOwn(ACEITOS, mime) ? ACEITOS[mime] : null;
const pathOk = p => typeof p === 'string' && p.length > 2 && p.length < 400 && !p.startsWith('/') && !p.includes('..');
// só estes abrem na tela; o resto (inclusive SVG e HTML) sai com download forçado
const NA_TELA = /\.(jpe?g|png|webp|gif|mp4|3gp|ogg|oga|opus|mp3|m4a|aac|amr)$/i;
const fone = v => String(v || '').replace(/\D/g, '').slice(0, 20);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') return erro(res, 405, 'use POST');
  try {
    const eu = await quem(req);
    if (!eu || !eu.paginas.includes('whatsapp')) return erro(res, eu ? 403 : 401, eu ? 'sem acesso' : 'não autenticado');
    if (!process.env.SUPABASE_SERVICE_KEY) return erro(res, 500, 'Falta SUPABASE_SERVICE_KEY no Vercel.');
    const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } }).schema('whatsapp_hub');
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const falta = e => /schema|whatsapp|Invalid schema/i.test(e.message || '') ? 'O schema "whatsapp_hub" não está liberado na API do Supabase (Project Settings › API › Exposed schemas).' : 'Falha no banco.';
    const atendido = tel => db.rpc('marcar_atendido', { p_telefone: tel, p_atendido: true, p_atendente: eu.email });
    const store = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_KEY, { auth: { persistSession: false } }).storage.from(BUCKET);
    const inserir = async (tel, texto, m) => {
      const linha = { telefone: tel, direcao: 'saida', tipo: 'text', texto: texto || null, status: 'pendente', autor: eu.email };
      if (m) Object.assign(linha, { tipo: aceito(m.mime)[0], texto: aceito(m.mime)[0] === 'audio' ? null : linha.texto, midia_path: m.path, midia_nome: m.nome, midia_mime: m.mime, midia_tamanho: m.tamanho });
      const r = await db.from('mensagens').insert(linha).select('*').single();
      if (r.error) return { error: r.error };
      await atendido(tel);
      return { data: r.data };
    };

    // link para subir um arquivo direto do navegador para o bucket (o arquivo não passa pela função)
    if (b.acao === 'upload') {
      const mime = String(b.mime || '').toLowerCase().slice(0, 100), tam = Number(b.tamanho) || 0, ac = aceito(mime);
      if (!ac) return erro(res, 400, 'O WhatsApp não aceita este formato.');
      const [t, ext] = ac;
      if (!tam || tam > LIM[t] * 1048576) return erro(res, 400, `Arquivo grande demais: o WhatsApp aceita até ${LIM[t]} MB para ${{ image: 'imagem', video: 'vídeo', audio: 'áudio', document: 'documento' }[t]}.`);
      const d = new Date(), path = `saida/${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}.${ext}`;
      const s2 = await store.createSignedUploadUrl(path); if (s2.error) return erro(res, 500, 'Não foi possível preparar o envio do arquivo.');
      return res.status(200).json({ path, token: s2.data.token });
    }
    // links assinados (15 min) para mostrar fotos, vídeos e documentos
    if (b.acao === 'midia') {
      const paths = (Array.isArray(b.paths) ? b.paths : []).filter(pathOk).slice(0, 100);
      if (!paths.length) return res.status(200).json({ urls: {} });
      const ver = paths.filter(p => NA_TELA.test(p)), baixar = paths.filter(p => !NA_TELA.test(p));
      const rs = await Promise.all([ver.length ? store.createSignedUrls(ver, 900) : { data: [] }, baixar.length ? store.createSignedUrls(baixar, 900, { download: true }) : { data: [] }]);
      if (rs.some(r => r.error)) return erro(res, 500, 'Não foi possível abrir os arquivos.');
      return res.status(200).json({ urls: Object.fromEntries(rs.flatMap(r => r.data).filter(x => x.signedUrl).map(x => [x.path, x.signedUrl])) });
    }
    // respostas rápidas (/atalho): quem atende pode editar
    if (b.acao === 'rapidaSalvar') {
      const atalho = String(b.atalho || '').toLowerCase().trim(), titulo = String(b.titulo || '').trim().slice(0, 80), texto = String(b.texto || '').trim();
      if (!/^[a-z0-9_-]{2,30}$/.test(atalho)) return erro(res, 400, 'Atalho: 2 a 30 letras minúsculas, números, - ou _ (sem espaço e sem acento).');
      if (!titulo) return erro(res, 400, 'Dê um nome para a resposta.');
      if (!texto || texto.length > 4000) return erro(res, 400, 'O texto deve ter de 1 a 4000 caracteres.');
      const linha = { atalho, titulo, texto, ordem: Number(b.ordem) || 0, ativo: true, atualizado_por: eu.email, atualizado_em: new Date().toISOString() };
      const r = b.id ? await db.from('respostas_rapidas').update(linha).eq('id', Number(b.id)).select('*').single()
        : await db.from('respostas_rapidas').upsert(linha, { onConflict: 'atalho' }).select('*').single();
      if (r.error) return erro(res, 400, /duplicate|unique/i.test(r.error.message) ? 'Já existe uma resposta com esse atalho.' : falta(r.error));
      return res.status(200).json({ resposta: r.data });
    }
    if (b.acao === 'rapidaExcluir') {
      const r = await db.from('respostas_rapidas').update({ ativo: false, atualizado_por: eu.email, atualizado_em: new Date().toISOString() }).eq('id', Number(b.id));
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ ok: true });
    }

    // ---------- CRM: colunas (etapas) e etiquetas ----------
    const corOk = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#8a7f78';
    const agora = () => new Date().toISOString();
    if (b.acao === 'etapa') {
      const tel = fone(b.telefone), id = b.etapa_id == null ? null : Number(b.etapa_id);
      if (tel.length < 10) return erro(res, 400, 'Telefone inválido.');
      const r = await db.from('conversas').update({ etapa_id: id }).eq('telefone', tel);
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ ok: true });
    }
    if (b.acao === 'etapaSalvar' || b.acao === 'etiquetaSalvar') {
      const tab = b.acao === 'etapaSalvar' ? 'etapas' : 'etiquetas', nome = String(b.nome || '').trim().slice(0, 40), id = Number(b.id) || null;
      if (!nome) return erro(res, 400, 'Dê um nome.');
      const linha = { nome, cor: corOk(b.cor), atualizado_por: eu.email, atualizado_em: agora() };
      if (tab === 'etapas') {
        linha.padrao = !!b.padrao; if (b.ordem != null) linha.ordem = Number(b.ordem) || 0;
        if (linha.padrao) await db.from('etapas').update({ padrao: false }).neq('id', id || 0);
      }
      const r = id ? await db.from(tab).update(linha).eq('id', id).select('*').single() : await db.from(tab).insert(linha).select('*').single();
      if (r.error) return erro(res, 400, /duplicate|unique/i.test(r.error.message) ? 'Já existe um item com esse nome.' : falta(r.error));
      return res.status(200).json({ item: r.data });
    }
    if (b.acao === 'etapaExcluir' || b.acao === 'etiquetaExcluir') {
      const r = await db.from(b.acao === 'etapaExcluir' ? 'etapas' : 'etiquetas').delete().eq('id', Number(b.id));
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ ok: true });
    }
    if (b.acao === 'etapaOrdem') {
      const ids = (Array.isArray(b.ids) ? b.ids : []).map(Number).filter(Boolean).slice(0, 40);
      for (let i = 0; i < ids.length; i++) { const r = await db.from('etapas').update({ ordem: i + 1 }).eq('id', ids[i]); if (r.error) return erro(res, 500, falta(r.error)); }
      return res.status(200).json({ ok: true });
    }
    if (b.acao === 'etiquetar') {
      const tel = fone(b.telefone), id = Number(b.etiqueta_id);
      if (tel.length < 10 || !id) return erro(res, 400, 'Dados inválidos.');
      const r = b.on ? await db.from('conversa_etiquetas').upsert({ telefone: tel, etiqueta_id: id, criado_por: eu.email }, { onConflict: 'telefone,etiqueta_id', ignoreDuplicates: true })
        : await db.from('conversa_etiquetas').delete().eq('telefone', tel).eq('etiqueta_id', id);
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ ok: true });
    }

    // ---------- modelos da Meta ----------
    if (b.acao === 'modelo') {
      let tel = fone(b.telefone); if (tel.length === 10 || tel.length === 11) tel = '55' + tel;
      if (tel.length < 12 || tel.length > 15) return erro(res, 400, 'Telefone inválido: use DDD + número.');
      const mo = await db.from('modelos').select('*').eq('id', Number(b.modelo_id)).single();
      if (mo.error || !mo.data) return erro(res, 400, 'Escolha um modelo.');
      const n = Math.max(0, ...[...mo.data.texto.matchAll(/\{\{(\d+)\}\}/g)].map(x => +x[1]));
      const params = (Array.isArray(b.params) ? b.params : []).slice(0, n).map(x => String(x || '').replace(/\s+/g, ' ').trim().slice(0, 300));
      if (params.length < n || params.some(x => !x)) return erro(res, 400, 'Preencha todos os campos do modelo.');
      const texto = mo.data.texto.replace(/\{\{(\d+)\}\}/g, (_, i) => params[+i - 1] || '');
      const r = await db.from('mensagens').insert({ telefone: tel, direcao: 'saida', tipo: 'template', template: mo.data.nome, template_idioma: mo.data.idioma, template_params: params, texto, status: 'pendente', autor: eu.email }).select('*').single();
      if (r.error) return erro(res, 500, falta(r.error));
      const nome = String(b.nome || '').trim().slice(0, 80);
      if (nome) await db.from('conversas').update({ nome }).eq('telefone', tel).is('nome', null);
      await db.rpc('marcar_atendido', { p_telefone: tel, p_atendido: true, p_atendente: eu.email });
      return res.status(200).json({ mensagem: r.data, telefone: tel });
    }
    if (b.acao === 'modeloSalvar') {
      const nome = String(b.nome || '').trim(), titulo = String(b.titulo || '').trim().slice(0, 80), idioma = String(b.idioma || 'pt_BR').trim(), texto = String(b.texto || '').trim(), id = Number(b.id) || null;
      if (!/^[a-z0-9_]{1,512}$/.test(nome)) return erro(res, 400, 'Nome do modelo: igual ao da Meta, só minúsculas, números e _.');
      if (!/^[a-z]{2}(_[A-Z]{2})?$/.test(idioma)) return erro(res, 400, 'Idioma inválido (ex.: pt_BR).');
      if (!titulo) return erro(res, 400, 'Dê um nome para aparecer no Hub.');
      if (!texto || texto.length > 1024) return erro(res, 400, 'O texto deve ter de 1 a 1024 caracteres.');
      const linha = { nome, titulo, idioma, texto, atualizado_por: eu.email, atualizado_em: new Date().toISOString() };
      const r = id ? await db.from('modelos').update(linha).eq('id', id).select('*').single() : await db.from('modelos').insert(linha).select('*').single();
      if (r.error) return erro(res, 400, /duplicate|unique/i.test(r.error.message) ? 'Já existe um modelo com esse nome.' : falta(r.error));
      return res.status(200).json({ item: r.data });
    }
    if (b.acao === 'modeloExcluir') {
      const r = await db.from('modelos').delete().eq('id', Number(b.id));
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ ok: true });
    }

    if (b.acao === 'responder') {
      const tel = fone(b.telefone), texto = String(b.texto || '').trim();
      let m = null;
      if (b.midia) {
        m = { path: String(b.midia.path || ''), nome: String(b.midia.nome || 'arquivo').slice(0, 200), mime: String(b.midia.mime || '').toLowerCase().slice(0, 100), tamanho: Number(b.midia.tamanho) || null };
        if (!/^saida\//.test(m.path) || !pathOk(m.path)) return erro(res, 400, 'Arquivo inválido.');
        if (!aceito(m.mime)) return erro(res, 400, 'O WhatsApp não aceita este formato.');
        if (texto.length > 1024) return erro(res, 400, 'A legenda passa de 1024 caracteres.');
      }
      if (tel.length < 10) return erro(res, 400, 'Telefone inválido.');
      if (!texto && !m) return erro(res, 400, 'Escreva a mensagem.');
      if (texto.length > 4000) return erro(res, 400, 'A mensagem passa de 4000 caracteres.');
      // a Meta só aceita texto livre até 24 h depois da última mensagem do cliente
      const c = await db.from('conversas').select('ultima_entrada_em').eq('telefone', tel).maybeSingle();
      if (c.error) return erro(res, 500, falta(c.error));
      const ult = c.data && c.data.ultima_entrada_em ? Date.parse(c.data.ultima_entrada_em) : 0;
      if (!ult || Date.now() - ult > 24 * 3600e3) return erro(res, 409, 'Passou de 24h: só dá para enviar um modelo aprovado.');
      if (m) {   // o n8n age no INSERT: a linha só entra com o arquivo já salvo
        const k = m.path.lastIndexOf('/'), nome = m.path.slice(k + 1), l = await store.list(m.path.slice(0, k), { search: nome, limit: 5 });
        const arq = !l.error && l.data.find(x => x.name === nome); if (!arq) return erro(res, 409, 'O arquivo não terminou de subir. Envie de novo.');
        m.tamanho = Number(arq.metadata && arq.metadata.size) || m.tamanho;
        const [t] = aceito(m.mime); if (m.tamanho > LIM[t] * 1048576) return erro(res, 400, `O WhatsApp aceita até ${LIM[t]} MB para este tipo de arquivo.`);
      }
      const r = await inserir(tel, texto, m);
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ mensagem: r.data });
    }
    // "tentar de novo": nova linha pendente com o mesmo texto (a linha que falhou fica como histórico)
    if (b.acao === 'tentar') {
      const id = Number(b.id);
      const m = await db.from('mensagens').select('telefone, texto, direcao, status, tipo, midia_path, midia_nome, midia_mime, midia_tamanho').eq('id', id).maybeSingle();
      if (m.error) return erro(res, 500, falta(m.error));
      if (!m.data || m.data.direcao !== 'saida' || m.data.status !== 'falhou' || (!m.data.texto && !m.data.midia_path)) return erro(res, 400, 'Só dá para reenviar uma resposta que falhou.');
      if (m.data.midia_path && !aceito(m.data.midia_mime)) return erro(res, 400, 'O WhatsApp não aceita este formato. Envie o arquivo em outro formato.');
      const c = await db.from('conversas').select('ultima_entrada_em').eq('telefone', m.data.telefone).maybeSingle();
      const ult = c.data && c.data.ultima_entrada_em ? Date.parse(c.data.ultima_entrada_em) : 0;
      if (!ult || Date.now() - ult > 24 * 3600e3) return erro(res, 409, 'Passou de 24h: só dá para enviar um modelo aprovado.');
      const r = await inserir(m.data.telefone, m.data.texto, m.data.midia_path ? { path: m.data.midia_path, nome: m.data.midia_nome, mime: m.data.midia_mime, tamanho: m.data.midia_tamanho } : null);
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ mensagem: r.data });
    }
    if (b.acao === 'lida') {
      const tel = fone(b.telefone); if (!tel) return erro(res, 400, 'Telefone inválido.');
      const r = await db.rpc('marcar_lida', { p_telefone: tel });
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ ok: true });
    }
    if (b.acao === 'atendido') {
      const tel = fone(b.telefone); if (!tel) return erro(res, 400, 'Telefone inválido.');
      const r = await db.rpc('marcar_atendido', { p_telefone: tel, p_atendido: b.atendido !== false, p_atendente: b.atendido === false ? null : eu.email });
      if (r.error) return erro(res, 500, falta(r.error));
      return res.status(200).json({ ok: true });
    }
    return erro(res, 400, 'ação desconhecida');
  } catch (e) {
    console.error('whatsapp:', e && e.message ? e.message.slice(0, 200) : 'erro');
    return erro(res, 500, 'falha ao processar');
  }
}
