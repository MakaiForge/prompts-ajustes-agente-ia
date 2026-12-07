## Objetivo

Estabelecer o uso de Zod como biblioteca principal de validação de schemas para requisições e respostas de APIs, garantindo type inference automática, formatação consistente de erros e segurança de dados em toda a camada de comunicação entre renderer e main process.

## Conceitos-chave

- **Schema Zod**: Definição declarativa de contratos de dados usando `z.object({...})`, `z.string()`, `z.number()`, `z.array()`, `z.enum()`. Cada schema descreve a estrutura esperada de um dado.
- **Type inference**: Zod inferiu tipos TypeScript automaticamente a partir dos schemas via `z.infer<typeof schema>`, eliminando a duplicação de tipos entre validação e uso em código.
- **Validacao de requisição (input)**: Todo input de procedure tRPC ou endpoint REST é validado contra um schema Zod antes de ser processado. Inputs inválidos geram erros `ZodError` com caminhos e mensagens detalhadas.
- **Validacao de resposta (output)**: Schemas Zod também validam outputs antes de enviar ao cliente, garantindo que dados malformados nunca cheguem ao renderer.
- **Error formatting**: Erros de validação Zod são formatados em respostas padronizadas `{ code: "VALIDATION_ERROR", issues: [{ path, message }] }` para consumo do renderer.
- **Transforms e refinements**: `z.string().transform(...)` e `.refine(...)` permitem converter e impor regras de negócio adicionais além da tipagem básica (ex.: string para URL válida, número positivo).
- **Partial e pick**: `schema.pick({ name: true })` e `schema.partial()` permitem criar schemas derivados para updates parciais ou campos específicos sem duplicar definições.

## Como funciona

1. O schema Zod é definido para cada recurso (ex.: `WallpaperSchema`, `DisplaySchema`, `PlaylistSchema`).
2. O schema é usado como `input` na procedure tRPC ou como validator no middleware do endpoint REST.
3. Quando uma requisição chega, Zod tenta parsear o dado contra o schema.
4. Se o parse falha, Zod lança um `ZodError` contendo todos os erros de validação com caminhos (ex.: `["name"]`, `["settings", "fps"]`).
5. Um formatter captura o `ZodError` e o converte em uma resposta HTTP 422 ou tRPC `INVALID_PARAMS` com a lista de issues formatada.
6. Se o parse é bem-sucedido, o dado tipado é passado para a lógica de negócio com total segurança de tipos.
7. Para outputs, um schema de resposta valida o antes de retornar ao cliente, funcionando como uma última garantia de integridade.
8. Type inference conecta o schema Zod ao TypeScript, de forma que qualquer mudança no schema atualiza automaticamente os tipos em todo o codebase.

## Ideias reutilizáveis para MakaiCode

- **Shader parameter validation**: Schemas Zod podem validar parâmetros de efeitos antes da compilação (ex.: resolução deve ser potência de 2, intensity entre 0 e 1), substituindo validações manuais espalhadas pelo código.
- **Scene JSON validation**: O parser de cena do MakaiCode (compat/) pode usar schemas Zod para validar o JSON de scene.json antes de construir o RuntimeScene, eliminando erros de parsing silenciosos.
- **Config validation**: O arquivo de configuração do MakaiCode Forge pode ser validado contra um schema Zod na inicialização, reportando erros de configuração imediatamente com campos e razões específicas.
- **Error issue formatting**: O formato `{ path, message }` dos erros Zod pode ser adaptado para reportar erros de compilação de shader linha a linha, usando `path` como referência de localização no GLSL/WGSL.
- **Partial schemas for overrides**: `schema.partial()` é ideal para o sistema de overrides do MakaiCode, onde o usuário pode definir propriedades parciais que mesclam com defaults sem precisar enviar o objeto inteiro.

## O que NÃO se aplica ao nosso runtime

- ORM/Database validation: Zod valida dados em memória e em trânsito, não substitui constraints de banco de dados como NOT NULL ou UNIQUE.
- Validacao de schema em tempo de compilação Rust: Zod é TypeScript/JavaScript — o MakaiCode (Rust) usa seus próprios mecanismos de validação (tipos fortes, Result, serde validation).
- Runtime performance critical path: A validação Zod adiciona overhead mínimo comparado ao custo de renderização ou compilação de shaders; não é um bottleneck.
- Schema inference de tipos Rust: `z.infer<>` do Zod é exclusivo do TypeScript e não se aplica à tipagem estática de Rust do MakaiCode.
- Validação de schemas JSON Schema externos: Zod é um schema DSL próprio, não implementa JSON Schema Draft 7/2020-12 para interoperabilidade com ferramentas externas.