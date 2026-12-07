# Runtime — Raciocínio Crítico

## 1. QUAL O PROBLEMA CENTRAL?
Executar aplicações Linux com as bibliotecas certas, independente da distro. O Steam Runtime resolve isso com containers e LD_LIBRARY_PATH. O MakaiCode precisa de runtime consistente para o motor C++ e wallpapers com bibliotecas proprietárias.

## 2. QUAIS AS ALTERNATIVAS E TRADE-OFFS?

| Alternativa | Prós | Contras | Quando usar |
|---|---|---|---|
| Steam Runtime (pressure-vessel) | Testado pela Valve, compatível com Proton | Pesado, complexo, integração Steam | Jogos com Proton |
| Container (bubblewrap) | Leve, sem root, isolamento | Configuração manual, sem suporte a GPU fácil | Sandbox de processos |
| LD_LIBRARY_PATH direto | Simples, sem overhead | Sujo, conflito de libs | Ferramentas CLI simples |
| Flatpak | Isolamento total, atualizações automáticas | Read-only filesystem, permissões restritas | Distribuição de apps |

**Ver**: `knowledge/runtime/steam-runtime.md`, `knowledge/runtime/pressure-vessel.md`, `knowledge/runtime/container.md`, `knowledge/runtime/bubblewrap.md`, `knowledge/runtime/proton.md`

## 3. QUE OUTRAS CATEGORIAS SE CONECTAM?
- `linux/` — porque runtime depende do compositor e DE
- `wallpaper-engine/` — porque o motor C++ precisa de libs específicas (OpenGL, Vulkan)
- `makaicode/` — porque usa o runtime para executar o engine
- `testing/` — porque o runtime precisa ser testado em múltiplas distros
- `python/ffi-cinterop.md` — porque Python chama o motor que depende do runtime

## 4. QUAL O ANTI-PADRÃO MAIS COMUM?

**Anti-padrão**: Hardcodar paths de bibliotecas
**Sintoma**: "Funciona na minha máquina"
**Causa**: LD_LIBRARY_PATH fixo sem fallback para runtime real
**Solução**: Usar `pkg-config` ou `steam-runtime —runtime-dir`

**Anti-padrão**: Ignorar Steam Runtime ao testar no Flatpak
**Sintoma**: App funciona no terminal mas não no Flatpak
**Causa**: Flatpak isola /usr/lib completamente
**Solução**: Testar no Flatpak com `flatpak run --command=bash`

## 5. COMO VERIFICAR SE A IMPLEMENTAÇÃO ESTÁ CORRETA?
- [ ] O runtime detecta qual Steam Runtime está instalado? (scout/soldier/sniper/steamrt4)
- [ ] `LD_LIBRARY_PATH` tem fallback?
- [ ] Testado dentro e fora de Flatpak?
- [ ] GPU pass-through funciona no container? (Mesa, Vulkan)
