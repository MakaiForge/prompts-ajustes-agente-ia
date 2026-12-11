## Objetivo

Documentar padrões de erro comuns em Python (imports, atributos, tipos, JSON) para diagnóstico rápido e resolução consistente no contexto do pipeline de preprocessing de shaders do MakaiCode.

## Conceitos-chave

- **ModuleNotFoundError**: Pacote não instalado ou caminho incorreto — diagnosticar com `python3 -c "import module"`, fix com `pip install` ou correção de PYTHONPATH, prevenir com virtualenvs.
- **ImportError**: Import circular ou dependência faltante — diagnosticar com `python -v` para rastrear a cadeia de imports, resolver reestruturando imports ou usando imports lazy.
- **AttributeError**: Acesso a atributo inexistente — diagnosticar com `dir(instance)` ou `hasattr()`, fix adicionando o atributo ou verificando None antes do acesso.
- **TypeError: NoneType**: Função retorna None mas o código espera um valor — verificar todos os caminhos de retorno, adicionar return statement ou tratar o caso None.
- **JSONDecodeError**: JSON inválido na resposta (comum em IPC) — diagnosticar imprimindo a resposta bruta antes de `json.loads()`, fix com try/except e fallback.

## Como funciona

Cada erro segue o modelo de 4 etapas: Causa → Diagnóstico → Fix → Evitar. O diagnóstico prioriza verificações imediatas (import manual, inspeção de atributos, impressão de resposta bruta) antes de aplicar correções. A etapa de prevenção estabelece práticas que eliminam a classe de erro inteiramente (virtualenvs, lazy imports, tratamento de None).

## Ideias reutilizáveis para MakaiCode

Aplicar este formato ao módulo de compatibilidade Python do MakaiCode (`06_batch_compile.py` e ferramentas de preprocess de shaders) — documentar erros de execução do pipeline, falhas no formato de scene JSON parseado por Python, e erros de comunicação com o renderer C++ via IPC. Os mesmo padrões de diagnóstico (impressão de dados brutos, verificação de tipos, rastreio de imports) se aplicam ao debugging do MakaiCode.

## O que NÃO se aplica

Erros de Python que são específicos de frameworks não relacionados ao MakaiCode (Django, Flask, FastAPI, NumPy), problemas de ambiente de desenvolvimento (PYTHONPATH global, conflitos de versão do sistema), debugging de pacotes C compilados que não envolvem Python, e problemas de performance de interpretação Python que não são erros funcionais.