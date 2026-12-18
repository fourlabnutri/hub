# Quadros (kanban interno)

Página `quadros.html` (Marketing › Quadros). A tela é `quadros.page.html` + `deploy/quadros.js`; depois de mexer no HTML, rode `python3 build.py`.

- **Rota:** `POST /api/gestao?m=quadros` com `{acao, ...}`. O código fica em `api/_quadros.js` (arquivo com `_` não conta como função no Vercel).
- **Banco:** SQL 020, tabelas `public.qd_*`. Sem policy: o navegador não lê as tabelas, só a rota (chave service) depois de conferir a página `quadros`.
- **Anexos:** bucket privado `quadros-anexos`, até 50 MB por arquivo, link assinado de 1 hora.
- **Tempo real:** canal de broadcast `quadros-hub`, só com o id do quadro. Quem recebe recarrega pela rota.
- **Acesso:** Usuários › Cargos, página "Quadros". Quem tem a página vê e edita todos os quadros.
- **Ordem:** número com casas decimais (meio entre os vizinhos). Sem espaço, a ação `renumerar` refaz a lista.
- **Excluir:** quadro e cartão só depois de arquivados. Os arquivos saem do bucket junto.
