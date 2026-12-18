// Login (Supabase do hub) + perfil -> páginas liberadas. Usado por /api/report e /api/gestao.
// perfil -> módulos que pode abrir (o arquivo build.py define os nomes/ordem na tela)
const GESTAO = ['gestao-home', 'gestao-briefing', 'gestao-ciclo', 'gestao-sugestoes', 'gestao-acompanhamento', 'gestao-blog', 'gestao-biblioteca', 'gestao-ia',
  'gestao-atletas', 'gestao-crm', 'gestao-vendas', 'gestao-avisos', 'gestao-produtos', 'gestao-programa-creators'];
const MARKETING = ['loja', 'vendas', 'campanhas', 'canais', 'quadros', 'app-atletas', ...GESTAO];
export const ACESSO = {
  diretoria: ['receber', 'comercial', 'pagar', 'producao', 'frete', 'rnc', 'rnc-pedidos', 'rnc-consulta', 'rnc-codigos', 'sol-manutencao', 'sol-materiais', 'sol-registros', 'sol-catalogo', 'atrasos', 'gv-demanda', 'gv-plano', 'gv-compras', 'gv-producao', 'bioflora', 'reg-balanca', 'reg-camara', 'reg-iscas', 'rnc-producao', 'rnc-cq', 'rnc-estudos', 'whatsapp', ...MARKETING],
  comercial: ['receber', 'comercial'],
  marketing: MARKETING,
};

export const TODAS = ['receber', 'comercial', 'pagar', 'producao', 'loja', 'vendas', 'campanhas', 'canais', 'quadros', 'app-atletas', ...GESTAO, 'frete', 'rnc', 'rnc-pedidos', 'rnc-consulta', 'rnc-codigos', 'sol-manutencao', 'sol-materiais', 'sol-registros', 'sol-catalogo', 'atrasos', 'gv-demanda', 'gv-plano', 'gv-compras', 'gv-producao', 'bioflora', 'reg-balanca', 'reg-camara', 'reg-iscas', 'rnc-producao', 'rnc-cq', 'rnc-estudos', 'whatsapp', 'usuarios'];

// cargo (tabela cargos, editável na tela Usuários) + acessos extras da pessoa. Sem a chave service ou sem a tabela, cai no ACESSO fixo acima.
async function paginasDe(perfil) {
  let base = ACESSO[perfil.role], cargo = perfil.role;
  const sk = process.env.SUPABASE_SERVICE_KEY;
  if (sk) {
    try {
      const c = await fetch(`${process.env.SUPABASE_URL}/rest/v1/cargos?id=eq.${encodeURIComponent(perfil.role)}&select=nome,paginas`, { headers: { apikey: sk, Authorization: `Bearer ${sk}` } });
      const j = await c.json();
      if (Array.isArray(j) && j[0]) { base = j[0].paginas; cargo = j[0].nome; }
    } catch (e) { /* mantém o fixo */ }
  }
  const set = new Set([...(base || []), ...(perfil.extras || [])]);
  if (perfil.role === 'diretoria') [...ACESSO.diretoria, 'usuarios'].forEach(p => set.add(p));   // diretoria nunca perde acesso
  if ([...set].some(p => p.startsWith('gestao-'))) set.add('app-atletas');
  return { cargo, paginas: [...set].filter(p => TODAS.includes(p)) };
}

export async function quem(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer /i, '');
  if (!token) return null;
  const h = { apikey: process.env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` };
  // o id lido do token só adianta a busca do perfil em paralelo; quem vale é o usuário confirmado pelo Auth
  let sub = ''; try { sub = JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).sub || ''; } catch (e) { return null; }
  const [u, p] = await Promise.all([fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, { headers: h }), fetch(`${process.env.SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(sub)}&select=*`, { headers: h })]);
  if (!u.ok || !p.ok) return null;
  const user = await u.json();
  const perfil = (await p.json())[0];
  if (perfil && perfil.id !== user.id) return null;
  if (!perfil || !perfil.ativo) return null;
  const { cargo, paginas } = await paginasDe(perfil);
  if (!paginas.length) return null;
  return { id: user.id, nome: perfil.nome || user.email, role: perfil.role, cargo, email: user.email, paginas };
}
