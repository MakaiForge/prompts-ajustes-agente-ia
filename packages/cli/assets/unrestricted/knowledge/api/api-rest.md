## Objetivo

Definir padrões de design para APIs REST fulcrum em aplicações Electron, estabelecendo convenções para recursos, endpoints, métodos HTTP, códigos de status, paginação, filtragem e ordenação de dados entre o renderer e o main process.

## Conceitos-chave

- **Recursos (Resources)**: Cada entidade do domínio é um recurso nomeado no plural (ex.: `wallpapers`, `displays`, `playlists`). A URL representa a coleção, e itens individuais são acessados por ID.
- **Endpoints e métodos HTTP**: `GET` para leitura, `POST` para criação, `PUT`/`PATCH` para atualização, `DELETE` para remoção. Cada endpoint mapeia a uma operação CRUD sobre um recurso.
- **Códigos de status HTTP**: `200` (sucesso), `201` (criado), `204` (sem conteúdo), `400` (requisição inválida), `401` (não autorizado), `404` (não encontrado), `422` (erros de validação), `500` (erro interno).
- **Paginação**: Listas grandes são paginadas com `page` e `limit` (ou `offset`/`cursor`). A resposta inclui metadados `total`, `page`, `limit` e `hasMore`.
- **Filtragem**: Query parameters permitem filtrar coleções (ex.: `?status=installed&sort=name&order=asc`). Filtros devem ser idempotentes e seguros contra injection.
- **Ordenação**: Parâmetros `sort` (campo) e `order` (`asc`/`desc`) controlam a ordem dos resultados. Valores padrão devem ser documentados.
- **Versionamento**: APIs do main process podem ser versionadas via prefixo de rota (`/api/v1/`) para permitir evolução sem quebrar o renderer existente.

## Como funciona

1. O renderer React faz requisições HTTP (ou via tRPC proxy) para o main process, que expõe endpoints REST locais.
2. Cada endpoint recebe a requisição, valida parâmetros (query, body, params) com Zod antes de processar.
3. O handler do endpoint executa a operação sobre o serviço correspondente (wallpaper, display, playlist, settings).
4. O serviço retorna dados ou lança um erro estruturado (código + mensagem + detalhes).
5. O handler traduz o erro em um código HTTP apropriado e uma resposta JSON consistente `{ error: { code, message, details } }`.
6. Para listagens, o handler aplica paginação (skip/limit) e retorna metadados de contagem total.
7. O renderer recebe a resposta, verifica o status, e renderiza os dados ou exibe erro ao usuário.
8. Filtros e ordenação são passados como query params e propagados até a camada de serviço para construir consultas eficientes.

## Ideias reutilizáveis para MakaiCode

- **Padrão de paginação com cursor**: O modelo de cursor-based pagination (vs offset) pode ser reutilizado no MakaiCode para navegar coleções grandes de shaders ou texturas sem custo de `OFFSET` em SQL.
- **Filtro composto com Zod**: A abordagem de validar query params com Zod antes de aplicar filtros pode ser adaptada para a CLI do MakaiCode (fase offline Python), onde args são validados antes do processamento.
- **Metadados de resposta consistentes**: O envelope `{ data, meta, error }` para todas as respostas REST pode ser replicado no protocolo IPC stdout do MakaiCode (JSON-lines), unificando o formato de comunicação entre processos.
- **Códigos de erro estruturados**: Mapear erros internos para códigos HTTP específicos é aplicável ao MakaiCode quando o renderer precisa comunic falhas de compilação de shader com contexto legível.

## O que NÃO se aplica ao nosso runtime

- HTTP público exposto na internet: APIs MakaiCode rodam localmente entre processos Electron (main↔renderer), não servem requisições externas.
- Autenticação OAuth/JWT: A comunicação é intra-processo, não há necessidade de tokens de autenticação externos.
- Rate limiting de API pública: Não há concorrência de múltiplos clientes externos — apenas o renderer e o main process se comunicam.
- HATEOAS (links de navegação): A API é interna e o renderer conhece as rotas via tRPC proxy, não precisa de links dinâmicos nas respostas.
- API pública de terceiros: MakaiCode não expõe APIs REST para consumo por aplicações externas.