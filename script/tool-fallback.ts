// Cadeia de fallback para ferramentas que não respondem (ver AGENTS.md §7).
// Uso típico dentro de um script de agente ou de execute():
//   const r = await comFallback([
//     { nome: "shell", run: () => tools.shell({ command: "ls", workdir: "/abs/path" }) },
//     { nome: "read",  run: () => tools.read({ path: "/abs/path" }) },
//     { nome: "websearch", run: () => tools.websearch({ query: "..." }) },
//   ]);

export type Tentativa<T> = {
  nome: string;
  run: () => Promise<T>;
  // Considera a tentativa válida mesmo com resultado "vazio"? Default: não.
  aceitar?: (valor: T) => boolean;
  // Tempo máximo desta tentativa em ms. Default: sem timeout (espera a tool).
  timeoutMs?: number;
  // A tool altera estado (escrita, exec de efeito)? Fallback para outra tentativa
  // após timeout pode duplicar a ação, então NÃO é seguro sem checagem prévia.
  idempotente?: boolean;
};

export type ResultadoFallback<T> =
  | { ok: true; via: string; valor: T }
  | { ok: false; falhas: Array<{ nome: string; erro: string }>; talvezExecutou?: string[] };

const vazioPadrao = (v: unknown): boolean => {
  if (v == null) return true;
  if (typeof v === "string") {
    const t = v.trim();
    return t === "" || t === "(no output)" || t === "null";
  }
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.output === "string") return vazioPadrao(o.output);
    if (typeof o.content === "string") return vazioPadrao(o.content);
    return Object.keys(o).length === 0;
  }
  return false;
};

async function comTimeout<T>(run: () => Promise<T>, timeoutMs?: number): Promise<T> {
  if (!timeoutMs) return run();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      run(),
      new Promise<T>((_, rej) => {
        timer = setTimeout(() => rej(new Error("timeout de " + timeoutMs + "ms")), timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Tenta cada ferramenta em ordem até uma responder com valor não-vazio.
 * Nunca repete a mesma tentativa; registra o erro de cada falha.
 * Com timeoutMs, abandona a tentativa após o prazo e segue para a próxima.
 * Tools não idempotentes que deram timeout vão em `talvezExecutou` (podem ter rodado).
 */
export async function comFallback<T>(tentativas: Tentativa<T>[]): Promise<ResultadoFallback<T>> {
  const falhas: Array<{ nome: string; erro: string }> = [];
  const talvezExecutou: string[] = [];
  for (const t of tentativas) {
    try {
      const valor = await comTimeout(t.run, t.timeoutMs);
      const aceitar = t.aceitar ?? ((v: T) => !vazioPadrao(v));
      if (aceitar(valor)) return { ok: true, via: t.nome, valor };
      falhas.push({ nome: t.nome, erro: "resposta vazia" });
    } catch (e) {
      const erro = e instanceof Error ? e.message : String(e);
      if (erro.startsWith("timeout de") && t.idempotente === false) talvezExecutou.push(t.nome);
      falhas.push({ nome: t.nome, erro });
    }
  }
  return talvezExecutou.length ? { ok: false, falhas, talvezExecutou } : { ok: false, falhas };
}
