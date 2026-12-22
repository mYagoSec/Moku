# Matriz de prontidão do Moku + Tsunagu

**Snapshot:** 22/12/2026  
**Branches auditadas:** `work/windows-desktop` nos dois forks  
**Objetivo:** distinguir implementação, testes automatizados, validação integrada e trabalho ainda planejado. Esta matriz é um retrato do estado conhecido, não uma promessa de prazo nem um percentual artificial de conclusão.

## Resumo executivo

O projeto já possui uma base funcional ampla: UI desktop, backend, sandbox de extensões, biblioteca, leitor, busca, Popular, backups, sync, migração e várias otimizações recentes. Os commits mais recentes passaram pelos checks automatizados correspondentes.

Ainda **não considero o produto pronto para uso diário sem ressalvas**, porque a última rodada manual do usuário no Moku Test (#28) antecede várias mudanças feitas em 22/12. Os problemas de seek/seleção de capítulo e a confirmação do desempenho real da Biblioteca continuam sem validação na build atual. CI verde demonstra que o código compila e que os testes existentes passam; não demonstra, sozinho, que a experiência completa no Windows está correta.

A funcionalidade de múltiplos repositórios também precisa de trabalho estrutural: repositórios podem trazer extensões distintas, mas extensões com o mesmo `packageName` ainda disputam uma única identidade global. O segundo repositório pode ter entradas duplicadas ignoradas. A meta de bibliotecas independentes por repositório permanece aprovada, mas ainda não implementada.

## Como ler os estados

- **Implementado + CI:** código e testes automatizados registrados; ainda pode faltar validação no Windows.
- **Implementado parcialmente:** há uma parte funcional, mas não cobre todo o requisito.
- **Validação integrada pendente:** falta testar o conjunto na build atual, com Windows/WebView2 e perfil isolado.
- **Planejado / não implementado:** existe decisão ou escopo, mas não há funcionalidade concluída.
- **Bloqueador:** não declarar o fluxo pronto enquanto o critério de saída não for cumprido.

## Matriz por área

| Área | Estado conhecido em 22/12 | O que já existe | O que falta para considerar concluído |
|---|---|---|---|
| Aplicativo Windows / backend integrado | Validação integrada pendente | Moku/Tauri e Tsunagu embarcado; CI frontend e backend/sandbox verde nos heads auditados | Uma build isolada com os dois heads atuais; confirmar primeira inicialização, Ready, encerramento/reabertura e ausência de regressão |
| Biblioteca / SQLite / desempenho | Melhorias implementadas; bloqueador de validação | Agregação de contadores, menos campos/consultas na listagem, correções de ordenação e filtros, instrumentação sanitizada e benchmarks sintéticos | Medir no Moku Test atual em cache frio e quente; comparar primeira resposta, carga completa, hidratação, GraphQL, SQLite e CPU/RAM. Os benchmarks sintéticos não substituem esta medição |
| Leitor / seek e seleção de capítulo | **Bloqueador P0** | Proteções de clique/arraste, mapeamento explícito de slots Double, rejeição de alvo stale no Long Strip, buffer limitado e diagnóstico local sanitizado | Reproduzir e fechar os casos 20/33, 28 e 34/46; seleção 13/36; Single/Double, RTL, offset, zoom, clique/arraste e troca de capítulo. Corrigir com teste de regressão e confirmar visualmente no Windows |
| Leitor / Long Strip e nitidez | Parcial | Janela de fetch limitada e priorizada à frente; imagem só é publicada após decode; testes unitários | Validar ausência de flashes/áreas pretas, rolagem rápida, consumo de memória e nitidez real após zoom. A nitidez Single/Double continua uma frente separada |
| Busca Global | Implementado em grande parte; validação pendente | Resultados progressivos por fonte, limite de concorrência, prioridade global de capas, expansão independente dos trilhos, snapshots e navegação para a ficha | Testar muitas fontes, paginação, scroll, retorno à posição anterior, cache frio/quente e memória. Comparar o tempo até o primeiro resultado e a conclusão total com o baseline histórico |
| Popular / navegação de retorno | Implementado em grande parte; um sintoma sem causa confirmada | Snapshot por fonte, ordem estável, expansão/viewport progressivos e melhorias de preparação de cards | Confirmar retorno da ficha sem refetch/reset de scroll e investigar o caso “No chapters in local library” somente com reprodução/telemetria |
| Home / histórico / pastas | Implementado + CI; validação visual pendente | Recent Activity, heatmap, histórico diário clicável, menus de pasta e ordenação/mapeamento relacionados | Conferir layout real em ultrawide/125%, capa atual, proporções e sequência de ações de pasta na build atual |
| Fontes / FlareSolverr / capas | Parcial, com correções de segurança e lifecycle | Reutilização segura de serviço FlareSolverr existente, proteção do proxy de capas contra destinos internos, diagnósticos de origem e estado das fontes | Validar Managed e External sem encerrar processo alheio; testar fontes com Cloudflare, erros transitórios, capas locais e URLs antigas |
| Extensões de repositórios distintos | Parcial | Catálogo e sincronização de repositórios; fontes preservam nome da extensão mesmo após ela deixar de estar instalada | A identidade de extensões duplicadas precisa incluir o repositório em todas as camadas; persistir proveniência e permitir seleção explícita sem takeover ou descarte silencioso |
| Origem histórica da obra | Parcial / planejado | `media_sources` preserva nome da extensão e estado indisponível | Persistir identidade e snapshot do repositório; backfill apenas quando a relação atual for confiável. Para origem antiga já perdida, exibir “não registrada”, nunca adivinhar |
| Backup / importação / migração | Implementado em grande parte; fidelidade de campos pendente | Auditoria local reportada de 453/453 títulos; importação isolada com totais e capas confirmados; wrapper `.mokubackup` com manifesto, bytes de capa e hashes | Comparação campo a campo de histórico, posição, bookmarks, trackers e preferências; round-trip exportar/importar; manter testes somente em cópias isoladas |
| Download / armazenamento | Implementado + CI; uso integrado pendente | Guard de espaço livre no volume real de Downloads, suporte a diretório ainda não criado e testes de caminhos inválidos | Validar em Windows com Downloads e Media em volumes iguais/diferentes, espaço indisponível e fila normal. Não é o principal bloqueio de leitura |
| Sync entre instâncias | Funcionalidade presente; validação de ponta a ponta pendente | Pareamento, sync de biblioteca/progresso/pastas/histórico e identificação de extensões ausentes documentados | Testar duas instâncias isoladas, conflitos, offline/retorno, backup/restore e ausência de sobrescrita de progresso |
| Upscayl / preparação visual / tradução integrada | Roadmap, não requisito da primeira versão utilizável | Escopo e restrições registrados; integração local e preparação por obra planejadas | Provas técnicas isoladas, avaliação de qualidade/recursos/cache e privacidade. Não misturar com os bloqueios P0 |

## Prioridades para terminar com segurança

### P0 — fechar a experiência principal

1. Fechar a correção do leitor com evidência: seek, Chapter Picker e troca de capítulo.
2. Validar Biblioteca na build atual: primeira carga, repetição, hidratação, contenção SQLite e resposta progressiva.
3. Confirmar startup/Ready do backend e sandbox, inclusive a primeira inicialização após instalar a build.
4. Validar Busca Global, Popular e retorno à ficha com scroll/snapshot preservados.
5. Rodar testes reais de fontes, FlareSolverr e capas sem matar serviços externos nem aceitar URLs inseguras.
6. Verificar backup/importação com dados de teste e confirmar os campos críticos antes de recomendar uso diário.

### P1 — arquitetura multi-repositório (requisito aprovado)

A meta é que cada repositório seja uma biblioteca de extensões independente. A correção não pode se limitar à interface.

A auditoria encontrou identidade global por `packageName` em banco, variantes, fontes, mutações GraphQL, cache/artefatos, catálogo Moku e registry do sandbox. O backend preserva o proprietário atual e pode ignorar silenciosamente a mesma extensão publicada em outro índice. Portanto, não adicionar o segundo repositório como workaround antes de corrigir isso.

**Recomendação de implementação:** antes de criar migrations isoladas para guardar apenas o nome/URL do repositório, fechar um desenho único de identidade que cubra também a proveniência das obras. Isso evita duas mudanças de schema parcialmente sobrepostas.

Sequência de trabalho proposta:

1. **Desenho técnico / ADR:** definir identidade estável do repositório (index URL normalizada + ID interno), identidade composta da extensão (repositório + packageName) e identidade das variantes (repositório + packageName + sourceId). Separar a identidade interna do runtime do packageName declarado no APK.
2. **Persistência e compatibilidade:** migrations aditivas e migráveis a partir dos bancos existentes; snapshot da origem nas fontes da obra (ID, URL e nome de exibição); backfill somente quando a relação antiga ainda for verificável; metadado ausente permanece explicitamente desconhecido.
3. **API e operações:** endereçar instalação, atualização, remoção, seleção, listagem e sync pela identidade composta. Uma colisão não pode trocar o proprietário automaticamente.
4. **Sandbox e cache:** isolar registry, arquivos baixados, cache e IDs de runtime por identidade de repositório; verificar classloader/execução de dois artefatos que declaram o mesmo packageName.
5. **Moku UI:** mostrar repositório e extensão na fonte da obra mesmo quando removida/não instalada; permitir navegar/instalar/atualizar a entrada do repositório escolhido; não confundir duplicatas por idioma ou nome.
6. **Matriz de regressão:** dois repositórios com packageName/sourceId/externalId iguais, APKs idênticos e diferentes; extensões exclusivas em cada índice; instalação, atualização, remoção, busca, Popular, capítulos, leitura, backup, restore e Moku Sync.
7. **Migração real:** testar upgrade de bancos antigos em cópias, downgrade/rollback quando aplicável e idempotência. Nenhum dado original do usuário pode ser usado como laboratório.

A identidade multi-repositório é uma tarefa de porte **alto** e atravessa backend, banco, GraphQL, Moku e JVM. Não é uma alteração de um único bloco nem tem estimativa honesta em horas neste momento. É viável, mas requer desenho e testes de regressão completos. Extensões com packageName diferentes podem continuar sendo úteis em repositórios distintos; a limitação crítica é a colisão de identidade.

### P2 — melhorias complementares

Upscale com Upscayl, preparação de capítulos em background e tradução/redesenho integrado ficam depois da estabilidade do leitor e da biblioteca. São recursos opcionais que também podem aumentar uso de GPU, memória, disco e complexidade. Não devem atrasar a correção dos P0 nem entrar por padrão sem medição.

## Critérios de saída para um candidato de uso diário

- CI integral verde nos heads de Moku e Tsunagu que serão empacotados juntos.
- Primeira inicialização, readiness e encerramento estáveis no Windows.
- Biblioteca utilizável sem espera excessiva ou contenção recorrente; números frio/quente registrados.
- Seek e seleção do capítulo corretos nos casos de regressão, sem salto para outra página/capítulo.
- Busca, Popular, fontes, capas e retorno à navegação sem regressões críticas.
- Backup/importação testados em cópia, com integridade dos campos essenciais demonstrada.
- Perfil isolado, instalador Setup `.exe`; nunca usar a instalação normal nem os dados originais do Suwayomi como ambiente de teste.

A coexistência independente de repositórios é um critério adicional para declarar **a funcionalidade multi-repositório** pronta. O uso de um único repositório não deve ser confundido com suporte completo à separação multi-repositório.

## Estado GitHub no snapshot

- Moku: branch `work/windows-desktop`, head documental `18805563e5d4784e0c6d41fc447c890745faefd1`; CI `51199802020` concluído com sucesso (Svelte/TypeScript, traduções, unit tests e build de produção); nenhuma PR aberta.
- Tsunagu: branch `work/windows-desktop`, head `87cf222401fc20e3ec209cd43c97ad1ed14ab7c8`; CI de PR `51199822591` concluído com sucesso (backend build/vet/test, cross-compile e Gradle/sandbox; benchmark diagnóstico não aplicável nesse commit).
- Tsunagu PR #1 continua aberta como **draft**, base `main`, head `work/windows-desktop`; 642 commits, 146 arquivos alterados. É uma PR de validação/histórico e **não deve ser mesclada**.
- O último teste manual registrado foi Moku Test #28. As alterações posteriores ainda não passaram por uma nova rodada integrada do usuário.
- Nenhuma instalação/Setup foi gerada neste levantamento. Nenhum dado original do Suwayomi ou banco do usuário foi alterado.

## Regra de progresso

Não publicar percentual de conclusão até existir uma lista fechada e ponderada de requisitos com evidência de implementação e validação. A cada item, registrar separadamente: escopo, estado de código, testes automatizados, validação integrada, evidência e bloqueios. A proporção de tarefas concluídas não substitui a gravidade dos bloqueios restantes.
