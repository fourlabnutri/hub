# WhatsApp no Hub

Página `whatsapp.html` (área Atendimento). Ela é a caixa de entrada para as respostas dos clientes aos avisos automáticos de atraso e de boleto.

## Fluxo
1. O cliente responde e o n8n grava a mensagem em `whatsapp_hub.mensagens` (`direcao='entrada'`), atualizando `whatsapp_hub.conversas`.
2. A tela lê as duas tabelas com a sessão do usuário (só SELECT) e escuta o Supabase Realtime (um canal, as duas tabelas).
3. Para responder, a tela chama `POST /api/whatsapp` com `{acao:'responder', telefone, texto}`. A rota valida o login e a página `whatsapp`, a janela de 24h e o texto (até 4000 caracteres). Ela insere a linha `saida/pendente/text`, com `autor` = e-mail do usuário, e chama `marcar_atendido`.
4. Um webhook do banco chama o n8n, que envia pela Meta e atualiza `wamid` e `status` (enviada → entregue → lida, ou falhou com `erro`). A tela vê a mudança pelo realtime.

Outras ações da rota:
- `tentar {id}`: cria uma nova linha pendente com o texto de uma resposta que falhou.
- `lida {telefone}`: chama `marcar_lida`.
- `atendido {telefone, atendido}`: chama `marcar_atendido`.

## Fotos, vídeos e documentos (SQL 016)
- Bucket privado `whatsapp-midia`. Colunas novas em `mensagens`: `midia_path`, `midia_nome`, `midia_mime`, `midia_tamanho`.
- **Envio pelo Hub:** a tela pede `upload` à rota, sobe o arquivo direto para `saida/AAAA/MM/uuid.ext` com link assinado e chama `responder` com `midia`. A linha nasce com `tipo` = image/video/audio/document e `status='pendente'`.
- **n8n, envio (saída):** quando a linha pendente tiver `midia_path`, baixar o arquivo do bucket (service role) → `POST /{phone_id}/media` na Meta → mandar mensagem do `tipo` com `{id}` e `caption` = `texto` (documento: `filename` = `midia_nome`).
- **n8n, recebimento (entrada):** quando o cliente mandar mídia, `GET /{media_id}` → baixar a URL com o token → gravar em `entrada/AAAA/MM/<wamid>.<ext>` no bucket → preencher `midia_path`, `midia_nome`, `midia_mime`, `midia_tamanho` e `texto` = legenda.
- Limites da Meta: imagem 5 MB (jpg/png/webp), vídeo 16 MB (mp4/3gp), áudio 16 MB, documento 100 MB.
- Sem `midia_path`, a mensagem aparece como "Foto/Vídeo… veja no celular da empresa".

## Respostas rápidas
Na conversa, digite `/` e o atalho (ex.: `/boleto`); ↑ ↓ escolhem, Enter ou Tab inserem. O botão ⚡ (topo da lista) abre a área para criar, editar e excluir. Elas ficam em `whatsapp.respostas_rapidas`; enquanto o SQL 016 não roda, valem as do topo de `deploy/whatsapp.js`.

## Quadro do CRM e etiquetas (SQL 017)
- O botão de quadro, no topo da lista, alterna entre conversas e o quadro. Para mudar a etapa de um cliente, arraste o cartão ou clique na etapa na ficha dele.
- As colunas ficam em `whatsapp.etapas`, e a conversa guarda `etapa_id`. Uma conversa sem etapa aparece na coluna marcada como "Etapa inicial". O n8n pode gravar `etapa_id` (por exemplo, a coluna "Bot" ao mandar o aviso).
- As etiquetas ficam em `whatsapp.etiquetas` e `whatsapp.conversa_etiquetas`. Elas são marcadas na ficha do cliente (ícone de etiqueta no cabeçalho da conversa). As pílulas embaixo das abas filtram a lista e o quadro: com mais de uma marcada, entra quem tiver qualquer uma delas.
- O botão de configurar tem três abas: Respostas rápidas, Colunas do CRM (nome, cor, ordem e etapa inicial) e Etiquetas (nome e cor).

## Onde mexer
- **Acesso:** a página `whatsapp` em Usuários › Cargos. A diretoria já tem acesso.
- **Layout:** `whatsapp.page.html`, na raiz. Depois de editar, rode `python3 build.py`.

## Configuração no Supabase do Hub
- Project Settings › API › Exposed schemas: incluir `whatsapp`.
- RLS com SELECT para `authenticated` nas duas tabelas, e as duas na publicação `supabase_realtime`. Isso já foi feito pelo `hub_whatsapp_hub.sql`.
- Não é preciso criar nenhuma variável nova no Vercel: a rota usa `SUPABASE_URL` e `SUPABASE_SERVICE_KEY`.

## Como testar
```sql
insert into whatsapp_hub.conversas (telefone, nome, ultimo_texto, ultima_msg_em, ultima_entrada_em, nao_lidas, atendido)
values ('5511999990000', 'Cliente Teste', 'Cadê meu pedido?', now(), now(), 1, false);
insert into whatsapp_hub.mensagens (telefone, direcao, tipo, texto, template, status, criado_em) values
('5511999990000', 'saida', 'template', 'Seu pedido 123 atrasou, já estamos verificando.', 'aviso_atraso', 'lida', now() - interval '1 hour'),
('5511999990000', 'entrada', 'text', 'Cadê meu pedido?', null, 'recebida', now());
```
O que conferir:
- A conversa aparece em "Aguardando" com 1 não lida.
- Ao abrir a conversa, a não lida zera e o contador "Responder em até 23h…" aparece.
- Com a tela aberta, inserir outra mensagem de entrada faz o balão chegar sem recarregar a página.
- Com `ultima_entrada_em = now() - interval '25 hours'`, o campo de resposta fica desligado.

Para apagar o teste:
```sql
delete from whatsapp_hub.mensagens where telefone='5511999990000';
delete from whatsapp_hub.conversas where telefone='5511999990000';
```

## Limites desta versão
- Não há envio de modelo depois de 24h (fica para a fase 2).
- O contexto do cliente (atraso, cobrança) é um espaço reservado, porque as tabelas do Hub não têm o telefone para fazer a ligação.
- A lista de mensagens não é virtualizada: a tela carrega 50 por vez.

## Tempo real
- O canal só é assinado depois de passar o token da sessão ao Realtime (`setAuth`). Sem isso ele conecta como anônimo, o RLS descarta os eventos e nenhum erro aparece.
- Busca de segurança: a cada 4 s até o tempo real entregar o primeiro evento, depois a cada 20 s. Em segundo plano, 20 s. Também ao voltar para a aba e quando a conexão volta.
- Não remover as políticas `n8n_tudo` de `whatsapp_hub.conversas` e `whatsapp_hub.mensagens`: sem elas o n8n para de gravar.

## Arquivos
- Envio: a tela confere e converte (`whatsapp-midia.js`), sobe para o bucket `whatsapp-midia` com link assinado e só então a rota insere a linha. A rota confirma que o arquivo está no bucket antes do INSERT.
- Aceitos: JPG e PNG até 5 MB (WebP, HEIC e fotos grandes viram JPG); OGG Opus mono, MP3 e M4A até 16 MB; MP4 H.264 com AAC até 16 MB; PDF, Word, Excel, PowerPoint e TXT até 100 MB.
- Áudio gravado na tela: OGG Opus mono de verdade (`opus-recorder`). Gravar, parar, ouvir e só então enviar; de 1 segundo a 5 minutos.
- Recebimento: a mensagem entra sem arquivo e o UPDATE com `midia_path` (ou `erro`) refaz a bolha.
- Links assinados de 15 minutos. SVG, HTML e tudo que não for imagem, áudio ou vídeo sai com download forçado; o PDF é mostrado com o tipo fixado.
