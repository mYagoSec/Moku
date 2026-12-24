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


## ADR-0001 — decisão detalhada e gates antes da migration

A direção arquitetural completa está em `docs/adr/0001-repository-scoped-extension-identity.md`, idêntica nos dois forks. Decisões principais:

- `repository_key` = SHA-256 versionado da URL do índice canonicalizada, independente do ID SQLite local e do nome editável. URL-espelho/path diferente fica deliberadamente separado; tokens em query distintos produzem chaves diferentes.
- `extensions` passa de UNIQUE(packageName) para UNIQUE(repository_id, packageName). A linha recebe runtime_id UUID local; Extension ID do GraphQL endereça as mutações. O packageName declarado pelo APK não muda.
- `extension_source_variants` e `media_sources` passam a incluir repository_key; a origem da fonte não depende da FK para uma extensão instalada. repository_key NULL representa histórico sem prova, não deve ser preenchido por heurística.
- Remover repositório vira archive/soft delete, sem mover extensão para Sideloaded nem apagar a origem. Re-adicionar a mesma repository_key reativa o registro.
- O sandbox, arquivos, cache, locks e preferências serão namespaced por identidade local/composta. API por packageName fica apenas como compatibilidade quando houver correspondência única; colisões retornam erro.
- Moku Sync exige codec v2 de chaves source/chapter, mantém chaves de títulos existentes v1 e exige negociação de capacidade para não mandar operações v2 a peers antigos.
- A migration é bloqueada até passar as provas técnicas de (a) handshake/capabilities do Sync e (b) dois classloaders JVM com mesmo packageName. Depois, migration controlada com rebuilds e foreign_key_check.
- Backups .tachibk não contêm repository_key; importação ambígua permanece sem origem até associação explícita. Backfill de banco só usa relação extension→repository verificável.

### Gates de engenharia

1. Helpers puros de URL/key/codec v2 + testes determinísticos.
2. Spike isolado de handshake Sync e classloader; sem migration.
3. Migration SQLite com bancos sintéticos derivados dos schemas anteriores, comparação de contagens/referências e rollback em falha.
4. Backend/API/runtime isolados.
5. Moku UI e proveniência.
6. Sync v2, backup e testes com dois repositórios reais de teste.

A tarefa continua de porte alto e transversal. Não iniciar migration ou Setup antes dos gates 1 e 2.


## Provas iniciais — identidade e compatibilidade de runtime

- Helper puro `RepositoryIdentityKey` e testes foram adicionados em `backend/internal/repository/identity.go` e `identity_test.go`. Testam equivalência após normalização de scheme/host/porta padrão/userinfo/fragment, preservação de path/query, rejeição de URLs inválidas e formato SHA-256 versionado. A chave de Sideload é explicitamente `local:sideload:v1`.
- Prova JVM adicionada em `sandbox/src/test/kotlin/tsunagu/loader/ChildFirstURLClassLoaderTest.kt`: compila duas classes de mesmo FQCN e verifica que loaders separados retornam implementações/valores distintos. Isso valida a base de isolamento; não substitui teste do ExtensionRegistry por runtime_id.
- Auditoria confirmou que `ExtensionLoader.load` já cria um ChildFirstURLClassLoader por artefato; maps e `loadAll` do ExtensionRegistry ainda colidem por packageName.
- Moku Sync não negocia capabilities atualmente. A direção definida é hello público anunciar features, HTTPPeer fazer preflight e ExchangeRequest declarar capabilities; Engine.Serve deve bloquear resposta com v2 para chamador sem suporte. Os peers antigos continuam sincronizando dados v1 quando não existem operações v2; nenhuma operação v2 pode ser enviada/aplicada sem negociação.
- Actions Tsunagu push `51213081647` e PR `51213086101` estavam em andamento na última consulta. Não considerar helper/testes aprovados até CI de backend e sandbox concluir success.


## Atualização de estado — 23/12/2026

### Git / Actions

| Repositório | HEAD funcional observado | Comparação com main do fork | Actions no SHA observado | Estado da PR |
|---|---|---:|---|---|
| Moku | `188854b3fb381d28ec5eef2d3c22b44b96ce57c9` | 880 ahead / 0 behind | Push `51225033468`: completed/success | Nenhuma PR aberta |
| Tsunagu | `03f3e292c4a3ebda1fe28c28751a1373f80fdf51` | 749 ahead / 0 behind | Push `51297772811` e PR `51297785140`: em execução na última consulta | PR #1 open/draft, base main, head work/windows-desktop |

Esta tabela é uma fotografia da consulta de 23/12/2026; confirmar sempre o SHA exato antes de tratar o status como atual. A PR #1 não está autorizada a merge.

### Progresso verificável desde o snapshot de 22/12

| Área | Estado atualizado | Limite / gate restante |
|---|---|---|
| Proveniência de fontes .tachibk | Migration 0040 substitui os triggers inseguros que associavam package-less rows só por Source ID. Teste cobre extensão instalada depois da importação. | Não recupera proveniência já descartada nem desassocia linhas históricas já ligadas; exige procedimento de reparação explícito e baseado em evidência. |
| Importação .tachibk | Reimportação procura e reutiliza órfão pré-existente, preservando a obra e evitando duplicação; Source IDs ambíguos não elegem arbitrariamente um candidato. | Backup antigo não tem repository_key/package. Entradas sem proveniência continuam sem repositório atribuído. |
| Sync | Cliente agora valida operações recebidas antes de aplicar; teste verifica que uma resposta v2 incompatível não grava operações nem avanço do peer. | Capability continua vazia/desabilitada até codec v2 e projeções completas. Guardas não significam Sync v2 pronto. |
| Identity/runtime | Helpers RepositoryIdentityKey e prova ChildFirst classloader já existentes; registry tem testes por runtime ID. | Não equivale a coexistência multi-repositório ponta a ponta nem libera migrations. |
| Moku UI/lifecycle | Moku HEAD funcional usa IDs locais nas mutações e escopo de agrupamentos por repositório; Action no HEAD informado está verde. | Não houve nova validação manual integrada desta sessão. |

### P0 continuam abertos

- Leitor no Windows: seek 20/33, 28 e 34/46; seleção do capítulo 13/36; combinações Single/Double, RTL, offset, zoom e filtro. Requer captura local sanitizada e validação no Moku Test.
- Biblioteca: medir cache frio/quente, primeira carga e repetições no Windows, com tempo, CPU/RAM, contenção SQLite/GraphQL; benchmark unitário não substitui uso real.
- Startup/readiness do servidor e sandbox na primeira inicialização; confirmar que não exige Retry manual.
- Busca Global/Popular: progressividade, paginação, retorno à ficha/scroll e caso “No chapters in local library”.
- Managed/External FlareSolverr, fontes Cloudflare e capas no Windows.
- Backup round-trip em cópia, comparando capítulos, progresso, bookmarks, tracker, categorias, preferências e datas.
- Nenhuma instalação normal ou dado original do Suwayomi pode ser usado como laboratório. Setup só depois de um conjunto funcional substancial e CI verde.

### Próximos gates multi-repositório

1. Fechar Actions no SHA atual do Tsunagu; atualizar esta matriz e o PROJECT_CONTEXT com o resultado real.
2. Implementar codec e projeções repository-aware em todos os caminhos de Sync, com negociação bidirecional e compatibilidade explícita. Até lá, manter `supportedSyncCapabilities()` vazio.
3. Fortalecer o teste real do registry/sandbox com mesmo packageName em runtime IDs diferentes, incluindo instalação, leitura, unload/update e arquivos/cache isolados.
4. Só depois desenhar e testar migrations SQLite em bancos sintéticos derivados de schemas reais: preservar IDs/FKs, verificar `foreign_key_check`, contagens, rollback e upgrades repetidos.
5. Definir associação explícita e auditável para backups antigos sem proveniência. Nunca escolher repositório por Source ID sozinho.

Sem Setup/instalador nesta atualização. Nenhum dado do usuário ou original do Suwayomi foi alterado.


## Correção do CI e estado subsequente — 23/12/2026

- CI de PR no Tsunagu SHA `03f3e292c4a3ebda1fe28c28751a1373f80fdf51`: sandbox success; backend falhou em `go vet` por redeclaração da variável `removed` no teste `TestImportDBInBatches`. A falha era de compilação do teste, não da regra de proveniência.
- Correção commitada no Tsunagu como `d04a396ce5b9ebe94ae0e9aaa642072375258919`: o segundo valor nullable foi renomeado para `relinkedRemoved`.
- No SHA `d04a396ce5b9ebe94ae0e9aaa642072375258919`, push Action `51298546586` estava queued e PR Action `51298557341` in_progress na última consulta. A validação deste HEAD permanece **pendente** até ambos os jobs backend e sandbox concluírem; não reutilizar o CI do SHA anterior.
- PR #1 continua open/draft e sem merge; branch `work/windows-desktop` está 752 commits à frente e 0 atrás do `main` do próprio fork.
- Moku: código funcional `188854b3fb381d28ec5eef2d3c22b44b96ce57c9` passou no Action `51225033468`; as atualizações documentais subsequentes não modificaram código funcional. Action de documentação deve ser conferido no HEAD documental.
- Sem Setup/instalador e sem alterações nos dados originais do Suwayomi.


## Estado final verificado do marco — 23/12/2026

- Moku HEAD documental `c133d81bac50a3acb3e859869ea1e34027df6285`; código funcional `188854b3fb381d28ec5eef2d3c22b44b96ce57c9`. Action `51298691214` completed/success, incluindo build estático de produção. Compare: 884 ahead / 0 behind; sem PR aberta.
- Tsunagu código funcional no SHA `d04a396ce5b9ebe94ae0e9aaa642072375258919`; HEAD documental verificado `dd474b72f244982c5c858f9348d0476c1debc69e`. Compare: 754 ahead / 0 behind. PR #1 open/draft, sem merge.
- Push Action `51298546586` do SHA funcional: sandbox success; backend `build / vet / test` in_progress; cross-compile pendente. PR Action `51298557341` (SHA funcional) e PR Action `51298716089` (HEAD documental) in_progress. Resultado geral Tsunagu ainda pendente; erro de variável duplicada do SHA anterior corrigido em `d04a396c`.
- `PROJECT_CONTEXT.md` e `PROJECT_READINESS_MATRIX.md` foram verificados byte a byte idênticos entre Moku e Tsunagu. Seus próximos updates devem permanecer sincronizados.
- Próxima ação: fechar backend e cross-compile no Tsunagu; depois registrar o resultado final. Não considerar os gates multi-repositório ou a release candidata encerrados apenas com o sandbox verde.


## Atualização — sequência de correções do importador e CI atual (23/12/2026)

- `7cc45e1c`: filtro para `extension_id IS NULL`.
- `46299639`: filtro completo para `extension_id IS NULL AND package_name = ''`; entradas com pacote conhecido e removidas não são tratadas como placeholders.
- `91461a68`: aviso de fonte indisponível movido para o ramo que realmente cria um placeholder; caminho normal de extensão conhecida não emite aviso.
- `4317434c`: teste afirma explicitamente que `Title 0` mantém pacote `com.example.test` e extension ID válido.
- `d1772d9c`: corrigido typo no SQL do teste, restaurando `extension_removed_at`; mantém variável local `relinkedRemoved`.
- As falhas em SHAs anteriores foram: (1) avisos falsos de fontes conhecidas devido ao append fora do `else`; (2) nome de coluna SQL incorreto devido à substituição ampla de variável. A correção mais recente trata ambos; aguarda confirmação do CI.
- Para candidato Tsunagu `d1772d9c8553ea3e16aeafbf8044b80d06f54d1d`: push Action `51300776140` e PR Action `51300786534`. Na última consulta, backend `build / vet / test` e sandbox `gradle test` em execução; cross-compile pendente. Não marcar aprovado antes dos três gates.
- Moku HEAD `c2262817de53ff7ee7a2557ad4eb5cfd0736d21e`, 886 ahead / 0 behind; Action `51299257344` success. Sem mudanças funcionais Moku nesta sessão.
- Tsunagu HEAD `d1772d9c8553ea3e16aeafbf8044b80d06f54d1d`, 761 ahead / 0 behind; PR #1 open/draft e não mesclada.
- Nenhum instalador emitido; nenhum dado original de Suwayomi modificado.
- Próxima tarefa: terminar os Actions `51300776140` e `51300786534`; se passarem, registrar CI e continuar Sync V2 completo/isolamento JVM antes de qualquer migration estrutural. Manter recuperação de backups sem provenance explícita e auditável.

## Progresso — identidade V2 e provas arquiteturais (23/12/2026)

- Codec V2 puro criado/testado: source key = repository_key + packageName + Source ID + external ID; chapter key = source key + chapter external ID. Canonical JSON/Base64 URL-safe. Ainda não integrado aos caminhos capture/project; `supportedSyncCapabilities()` permanece vazio.
- Handshake/capabilities comprovados por testes HTTP: hello versão/capabilities, hello legado, preflight do cliente, proteção do servidor, resposta V2 incompatível. Tsunagu push `51305778566` e PR `51305787142` no SHA `c8c409f`: backend, Gradle e cross-compile success.
- Registry JVM: artefatos byte-identical com mesmo packageName em runtime IDs separados; update/uninstall de um não afeta o outro. Push `51305306371` e PR `51305316389` no SHA `1f6f61a`: backend, Gradle e cross-compile success.
- Helper preparatório `sourceIdentityForMediaSourceV2` só deriva quando extension_id→repository_id→index_url é verificável e packageName coincide. Fontes detached permanecem sem identidade; Sideloaded exige index_url local:sideload + apk_url vazio; extensão movida com apk_url legado permanece desconhecida.
- Testes de provenance incluem duas URLs distintas com mesmo Source ID/external ID e verificam repository keys diferentes. O schema ainda possui UNIQUE(package_name) global; a colisão real de packageName entre repositórios será testada depois do rebuild.
- Commits recentes Tsunagu: `1f6f61a`, `c43b5fe`, `a03d2b0`, `133fbd0`, `c8c409f`, `2d0d356`, `4ae01d4` (fixture com prioridade duplicada), `5daad09` (dois fixtures com prioridade duplicada), `7a874cd` (corrige prioridades para 1), `c9634aa` (prova repository URL distinto).
- CI verde: SHA 1f6f61a push/PR (`51305306371`, `51305316389`); SHA c8c409f push/PR (`51305778566`, `51305787142`). Base import d1772d9 também verde.
- SHA atual Tsunagu `c9634aa62ccbe26e919160f79ce600ae195b6985`: push `51306920321` e PR `51306934181`; na última consulta backend e sandbox in_progress, cross-compile pendente. PR #1 segue open/draft, sem merge; branch 773 ahead / 0 behind.
- Moku sem mudanças funcionais; HEAD documental e67b6f2, Action 51301158994 success, 888 ahead / 0 behind, sem PR aberta.
- Nenhum instalador produzido; nenhum dado do Suwayomi alterado.

### Próxima etapa
Fechar Actions do Tsunagu no SHA c9634aa. Depois, desenhar/testar rebuild SQLite em bancos sintéticos: repositories(repository_key, archived_at), extensions(runtime_id, UNIQUE(repository_id, package_name)), extension_source_variants(repository_key), media_sources(repository_key nullable + repository_name snapshot). Backfill SHA-256 via migrador Go, sem inferir provenance desconhecida. Preservar IDs/FKs/row counts; validar foreign_key_check, rollback e reexecução de startup. Só então atualizar sqlc/serviços/GraphQL/registry/cache e integrar Sync V2; capability permanece desativada. Moku UI entra após backend e migration estarem completos.

## Atualização de CI e ADR — 23/12/2026

- ADR-0001 recebeu a seção 14 no commit Tsunagu `c3b0ef9da8a3754059e0300f479323798ae3e9cf`; contém os gates já aprovados e o desenho/limites do rebuild SQLite sintético. Nenhuma migration foi criada.
- Tsunagu PR run `51306934181` tentativa 1 no código `c9634aa`: backend build/vet/test success + cross-compile success; sandbox falhou ao resolver Kotlin Gradle plugin BOM por Maven Central HTTP 429. Job sandbox `158495893702` reenviado individualmente; retry `158500607639` está em gradle test in_progress.
- Tsunagu push run `51306920321`: Gradle success; backend build/vet/test success; cross-compile in_progress. O CI do candidato atual ainda não está completo enquanto push cross-compile e PR sandbox retry não terminarem.
- SHA intermediário `7a874cd` push run `51306834019` completed/success. Moku HEAD documental `6c03726` Action `51307610163` completed/success incluindo production frontend build.
- Tsunagu HEAD documental `c3b0ef9`; PR #1 open/draft, sem merge. Nenhuma alteração em main/upstream, nenhum Setup e nenhum dado Suwayomi original modificado.
- Contexto e readiness matrix permanecem idênticos byte a byte nos dois forks.

### Próxima tarefa

Fechar o retry Gradle `158500607639` e o cross-compile push `51306920321`. Se Maven retornar novo HTTP 429, registrar infra bloqueada sem editar código. Só então avançar para migration SQLite em bancos sintéticos; capability Sync V2 permanece vazia até todas as projeções e negociação bidirecional completas.

## Atualização de marco — identidade multi-repositório e cache (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Tsunagu — codec/handshake/registry V2 | Aprovado como prova técnica, não habilitado | Testes anteriores passaram; supportedSyncCapabilities() continua vazio até capture/project/read/write e negociação completa. |
| Tsunagu — rebuild SQLite sintético | Protótipo em teste aprovado | Commit 2991354; push 51351670441 e PR 51351680963 concluíram success em backend, Gradle e cross-compile. Cobre rebuild de repositories/extensions/variants/media_sources, gatilhos repository-scoped, rollback, canonical collision, row counts e FK check. Não existe migration de produção. |
| Tsunagu — services/GraphQL/queries para identidade composta | Pendente | Wrappers legados por packageName precisam falhar em ambiguidade; UpsertExtension, source lookup/relink, AddRepository e DeleteRepository precisam ser adaptados antes de migration real. |
| Tsunagu — archive/re-add de repositório | Pendente | DeleteRepository ainda move instalados para Sideloaded e remove fisicamente o repositório; decisão arquitetural exige archived_at e preservação da proveniência. |
| Moku — cache do catálogo instalado | Implementado e CI verde | HEAD f018714; Action 51352920487 success em diagnósticos, traduções, testes e build. Cache atualiza/remove por ID local, não packageName; variantes @sourceId são tratadas como grupo da linha. |
| Moku — Atualizar tudo | Implementado e CI verde | Deduplica por ID base e executa uma atualização por linha local, mesmo quando existem várias variantes de idioma. |
| Moku — agrupamento de catálogo por repositório | Já separado | extensionGrouping usa repositoryId/contentType/baseName; o cache por packageName era o ponto corrigido neste marco. |

### Próximos gates (ordem obrigatória)

1. Converter APIs legadas do backend que aceitam packageName em resolução exatamente única, adicionando testes de ambiguidade; manter caminhos modernos por Extension ID.
2. Implementar archive/re-add, canonical repository key e conflito (repository_id, package_name) nos serviços e queries; namespacing das variantes e das fontes por repository_key.
3. Integrar runtime_id no caminho completo de registry, arquivos, cache, locks, RPC e preferências.
4. Criar migration especial apenas quando os serviços e queries já tiverem contrato compatível; testar schemas antigos, preflight de colisões, backfill verificável, row counts, rollback, foreign_key_check e startup repetido em cópias sintéticas.
5. Só então atualizar Moku para exibir/operar a proveniência completa e integrar Sync V2 de ponta a ponta.

Nenhum Setup, migration de produção, merge ou acesso/alteração a dados originais do Suwayomi foi feito neste marco. PR Tsunagu #1 permanece draft, base main, sem merge.

## Atualização — lookup legado e arquivamento (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Tsunagu — packageName legado | Implementado, CI backend/Gradle aprovado | Helper ResolveUniqueExtensionByPackageName consulta até duas IDs na mesma transação e retorna erro tipado em caso ambíguo. Sync wrappers, AttachSource e fallback GraphQL utilizam o helper. |
| Tsunagu — teste de colisão realista | Implementado, backend tests aprovado | Fixture SQLite sem UNIQUE(package_name) contém duas linhas de repositórios diferentes com mesmo package; lookup legado recusa escolher uma. Teste GraphQL com Resolver sem Syncer também é coberto pelo CI. |
| Tsunagu — archive sem mover instalações | Comportamento provado só no fixture | O rebuild sintético confirma que installed/jar_path, source link, variant e repository row permanecem após archived_at. DeleteRepository real ainda não foi alterado. |
| Tsunagu — CI do HEAD 50ec91d | Parcialmente verde | Push 51356424019 e PR 51356432221: backend build/vet/test e Gradle success; cross-compile estava in_progress na última verificação. |
| Tsunagu — migration de produção | Pendente | ON CONFLICT(package_name), AddRepository, DeleteRepository, archive listing, queries/triggers e runtime_id end-to-end ainda precisam ser adaptados. |

Próxima etapa: alterar em conjunto os serviços/queries de repositório e extensão para repository_key + archive/re-add; só depois registrar a migration de rebuild. Não ativar Sync V2 nem usar banco real como laboratório.


## Atualização de estado — identidade persistente e archive (23/12/2026)

| Área | Estado atual | Evidência / limite |
|---|---|---|
| Tsunagu 0041_repository_identity_foundation.sql | Código committed; CI do HEAD pendente | Adiciona repository_key/archived_at; migrador Go calcula hash com o helper runtime e faz preflight/rollback de colisões canônicas. Push 51362977615 e PR 51362992638 estavam queued no HEAD 06715ef. |
| AddRepository / re-add | Implementado no branch | Reutiliza a mesma linha por repository_key, inclusive após archive; URL/credenciais podem ser atualizados sem trocar identidade. |
| DeleteRepository | Implementado como archive no branch | Não move para Sideloaded, não deleta, não marca fontes removidas; Sideloaded é protegido contra archive. |
| Catálogo de repositórios/extensões | Queries ajustadas | Repositórios e catálogo ativo filtram archived_at; installed extensions continuam disponíveis para manter instalações arquivadas funcionando. |
| Legacy package lookup | Protegido | Helper retorna erro tipado em caso de múltiplas linhas; query SQLC direta não escolhe arbitrariamente. |
| Dois packageName iguais em repositórios | Ainda não habilitado no banco | UNIQUE(package_name) continua no schema atual. O próximo rebuild precisa migrar para UNIQUE(repository_id, package_name). |
| Sync V2 | Desabilitado | supportedSyncCapabilities() continua vazio; sem transmissão de chaves v2. |
| Moku cache instalado | CI verde no marco anterior | Usa ID local + agrupamento de variantes, não packageName; updateAll deduplica por linha. |

### Próximos gates

1. Obter CI verde para o HEAD 06715ef (backend, Gradle e cross-compile) e corrigir qualquer regressão.
2. Rebuild sintético de extensions/variants/media_sources para chaves compostas, runtime_id e proveniência nullable.
3. Adaptar ON CONFLICT, triggers, relink, queries, GraphQL, archive/re-add e preferências ao novo esquema sem lookup ambíguo.
4. Namespacing do runtime por runtime_id (JAR/APK, cache mutável, locks, RPC e registry).
5. Integrar a migração final, Moku e Sync V2 somente após as provas acima e negociação completa.

Nenhuma mudança foi mesclada; PR #1 permanece draft, base main. Nenhum Setup foi produzido ou dado de biblioteca do usuário/Suwayomi foi alterado.


## Atualização — proteção de sync e gates da identidade composta (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Tsunagu archive/re-add 0041 | Implementado | repository_key estável, archive idempotente, re-add preserva ID local e atualiza URL/credenciais. |
| Aplicação de índices obsoletos | Protegida | applyRepoIndexForSnapshot valida archive e index_url sob o mesmo lock que serializa DeleteRepository/ensureRepository. |
| SyncAllRepositories | Deadlock corrigido | O lock duplicado foi centralizado; teste de fetch paralelo + apply sequencial passou no backend da PR. |
| Testes de Sideloaded | Cobertos no rebuild sintético | Remote movido para Sideloaded com APK URL preserva provenance NULL; sideload explícito recebe local:sideload:v1. |
| CI Tsunagu HEAD 0d70190 | PR verde; push parcialmente verde | PR Action 51366288851 success em backend, Gradle e cross-compile. Push Action 51366282556 backend e Gradle success; cross-compile in_progress na última consulta. |
| Moku cache e Update All | Verde | HEAD Moku 58e5efa, Action 51357849315 success; cache por ID local e dedupe por extensão base. |
| Duplicidade de packageName entre repositórios | Pendente | extensions ainda possui UNIQUE(package_name); 0041 não a remove. |
| Sync V2 | Desabilitado | supportedSyncCapabilities() permanece vazio. |

### Gatilhos obrigatórios antes da migration composta

1. PersistExtensionVariants/extension_source_variants por repository_key + packageName + Source ID.
2. media_sources com repository_key nullable e repository_name snapshot; backfill somente por relações verificáveis; imports .tachibk ambíguos permanecem sem origem.
3. titles.Key/media_sync_aliases e restore_media_ext devem manter compatibilidade v1 e adicionar identidade v2 sem fundir origens por packageName isolado.
4. UpsertExtension, sideload, lookup de variantes, relink/update/removal triggers e GraphQL precisam operar com identidade composta.
5. runtime_id persistente deve substituir ext-{database ID} no caminho da JVM, arquivos, cache, locks e RPC.
6. Provar duplicatas em dois repositórios no banco sintético, com instalação/update/uninstall, archive/re-add, restore, lookup/attach, busca, leitura, capítulos, fontes e sync de peers antigos/novos.

Não criar Setup nem ativar a capability até todos os gates desta matriz passarem.


## Atualização — CI final do archive/sync e bloqueios para identidade composta (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Tsunagu 0041 repository identity/archive | Implementado e CI verde | Push 51366282556 e PR 51366288851 concluídos success em backend, Gradle e cross-compile. |
| Canonical re-add/credenciais | Implementado e CI verde | Mantém repository_key/ID local e atualiza index_url; teste de URL canônica atualizado. |
| Stale index guard | Implementado e CI verde | Archive e mudança de URL durante fetch invalidam a resposta antiga; check e writes serializados num lock único. |
| SyncAllRepositories | CI verde | HTTP fetch continua concorrente; aplica em ordem; deadlock de mutex duplicado corrigido. |
| Moku cache de extensões | CI verde no HEAD 58e5efa | Cache por ID local e Update All por linha base, independente de packageName e variantes. |
| Extensões duplicadas entre repositórios | Pendente | UNIQUE(package_name) ainda existe na tabela extensions. |
| Títulos/aliases/backup/restore | Pendente | titles.Key, media_sync_aliases, restore_media_ext e links de fontes precisam identidade composta com preservação v1. |
| runtime_id end-to-end | Pendente | ext-{database ID} ainda é usado no backend; UUID só está no protótipo sintético. |
| Sync V2 | Desabilitado | supportedSyncCapabilities() permanece vazio. |

### Sequência necessária para o rebuild composto

1. Desenhar Source identity local/v2, mantendo sync_key e aliases v1 sem conversão retroativa inferida.
2. Alterar queries/serviços de extension_source_variants e media_sources para repository_key.
3. Atualizar titles/store, titles/remote, Moku Sync e backup/restore com fallback seguro para backups antigos sem repository_key.
4. Adaptar UpsertExtension/Sideloaded, triggers, GraphQL, queries e IDs do sandbox para repository_id + packageName e runtime_id.
5. Só então implementar a migration de rebuild para extensions/variants/media_sources; validar bancos sintéticos, rollback, row counts, FK, archive/re-add, install/update/uninstall e restore.
6. Integrar Sync V2 e UI apenas depois de tudo acima e da negociação bidirecional com peers antigos/novos.

Sem Setup, sem migration adicional e sem dados reais do usuário/Suwayomi usados como laboratório.


## Atualização — restore de backup por identidade canônica (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Restore de repositories | Implementado e CI verde | Insere/recupera por repository_key, preserva credenciais/URL atuais e evita duplicação por variação textual de URL. |
| Restore de extensions/media | Implementado para schema 0041 | Mapeia backup por repository_key + packageName; extensão instalada local é preservada; fallback legado por packageName só quando único. |
| Restore de títulos | Testado | Título do backup recebe extension_id local correto; foreign_key_check limpo. |
| Integridade das repository keys | Testada | Fixtures e restauração existente exigem zero repositórios com repository_key NULL. |
| CI Tsunagu HEAD 9ca8a7d | Verde em push e PR | Actions 51372554537 e 51372567750 success em backend, Gradle e cross-compile. |
| Restore pós-0042 | Gate futuro | Ao remover UNIQUE(package_name), mudar insert para conflito composto por repository_id/packageName e manter fallback ambíguo sem atribuição. |

### Próxima unidade de trabalho

Implementar provenance repository_key em extension_source_variants e media_sources, com relink/update/remove/preferência por chave composta; depois ajustar titles.Key/aliases e Sync/restore v2 mantendo chaves v1 históricas. Não remover a constraint global nem ativar Sync V2 antes desse bloco integrado.



## Atualização — ownership das variantes e projeção de fontes (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Projeção de fontes | Protegida | Só mostra variante quando extension ID e package coincidem; fallback detached exige package único e variante do mesmo proprietário. |
| Leituras por Extension ID | Protegidas | List/Get variant e disponibilidade verificam ownership por package; variantes inconsistentes não são apresentadas nem alteradas. |
| Escrita de variantes | Protegida | Upsert valida ExtensionID/package na própria instrução SQL e retorna erro tipado sem gravar se o proprietário divergir. |
| Mutação/lookup legado | Fail-closed | Package ambíguo não escolhe uma variante nem apaga/indisponibiliza variantes de repositórios diferentes. |
| CI do HEAD a6212fd | Parcialmente verde | Push 51405398131 e PR 51405408492: backend build/vet/test e Gradle success; cross-compile in_progress na última consulta. |
| Duplicidade real de package | Pendente | UNIQUE(package_name) e PK de variants por package/source ainda estão no schema; sem suporte multi-repo habilitado. |

### Próximos gates

1. Aguardar sucesso de cross-compile no push e na PR do HEAD a6212fd.
2. Adicionar repository_key persistida às variantes e fontes, com provenance nullable quando desconhecida, e substituir triggers/queries por identidade composta.
3. Preservar chaves de título/aliases v1; implementar SourceKey v2 sem reescrever dados históricos por inferência.
4. Alinhar backup/restore, GraphQL, upserts e runtime_id antes de remover a unicidade global.
5. Só depois criar migration/rebuild composto e exercitar tudo em bancos SQLite sintéticos; manter Sync V2 desabilitado até negociação bidirecional e read/write/projection completos.

Sem Setup, sem merge, sem migration aplicada a banco real e sem alterações aos dados originais do Suwayomi.



## Atualização — CI completo da proteção de ownership (23/12/2026)

| Área | Estado final | Evidência / limite |
|---|---|---|
| Projection e fallback de variantes | Implementado, CI verde | Fallback detached só funciona com package único e variante do mesmo proprietário; mismatch ID/package não fornece metadados nem duplica fontes. |
| Variantes por Extension ID | Implementado, CI verde | List/Get/Mark verificam ID e package do proprietário. |
| Upsert de variante | Implementado, CI verde | Uma única instrução INSERT...SELECT rejeita ID/package incompatível sem gravar; erro tipado. |
| Mutação/lookup legado | Fail-closed e CI verde | Package ambíguo não é selecionado, apagado ou marcado indisponível por API package-only. |
| CI Tsunagu HEAD de código a6212fd | Verde completo em push e PR | Actions 51405398131 e 51405408492 success: backend build/vet/test, Gradle e cross-compile Windows/macOS/Linux (amd64/arm64). |
| Schema de identidade composta | Pendente | UNIQUE(package_name) e PK global de variants permanecem; não habilita duplicatas em produção. |
| Sync V2 / runtime_id end-to-end | Pendente/desabilitado | Capability vazia; runtime_id ainda não integrado em artefatos, cache, locks, RPC e ExtensionRegistry. |

### Próximo bloco

Persistir repository_key em extension_source_variants e media_sources e adaptar relink/update/remove/preferência, títulos/aliases v1+v2, restore e runtime_id. Só depois criar o rebuild 0042 em banco SQLite sintético e validar colisões, rollback, row counts, FKs, install/update/uninstall, restore e archive/re-add.

Nenhum Setup, merge ou migration aplicada a banco real; nenhum dado do usuário/Suwayomi foi alterado.


## Atualização — proveniência inicial por repositório (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Migration aditiva 0042 | Implementada no Tsunagu; CI backend pendente no snapshot atual | Persiste `repository_key` em variants/media_sources e `repository_name` nas fontes; backfill somente por owner verificável. |
| Relink e remoção | Implementado, aguardando CI completo | Triggers preservam a origem conhecida e bloqueiam associação quando a chave armazenada diverge. |
| Lookups e projeção da Biblioteca | Implementados, aguardando CI completo | Lookups e metadados de variante respeitam repository_key; fonte legada sem chave só usa fallback com package único. |
| Hot path de atualização de fonte | Implementado | Triggers de snapshot executam apenas quando a fonte ainda não tem repository_key, evitando escrita adicional em updates comuns. |
| Fixtures/teste de migration | Implementados | Teste usa SQLite sintético a partir de 0040; cobre backfill seguro, Sideload, detached, conflito de owner, restore de fonte legada e idempotência. |
| Tsunagu Actions no HEAD d0387d5 | Parcial, não declarar verde | Push 51420172078 e PR 51420188130: sandbox success em ambos; backend build/vet/test in progress; cross-compile ainda pendente. |
| Moku código | Sem alteração funcional neste marco | HEAD d07971d; Action 51407290180 success. |
| Identidade composta | Pendente | `UNIQUE(package_name)` e PK global de variants permanecem; nenhuma duplicata de package habilitada. |
| Backup portátil V1/V2/V3 | V3 implementado e validado no Tsunagu | O manifest V3 transporta repository_key, variantes e snapshots de fontes; o leitor continua aceitando V1/V2. Unicidade composta ainda pendente. |
| runtime_id / Sync V2 | Pendente/desabilitado | runtime_id não é end-to-end; `supportedSyncCapabilities()` continua vazio. |

### Próximo bloco

1. Concluir runtime_id end-to-end em artefatos/cache/locks/RPC/ExtensionRegistry e projeção da Biblioteca.
2. Preparar a migration de unicidade composta em SQLite sintético, cobrindo colisões/FKs/rollback/restart/archive/re-add/install/restore.
3. Integrar capture/serve/project V2 somente depois desses gates; manter Sync V2 desabilitado.
4. Continuar os P0 de prontidão do Moku: leitor, Biblioteca e medição de desempenho no Windows.

Nenhum Setup foi gerado, nenhuma migration foi aplicada a banco real e nenhum dado original do Suwayomi foi alterado.


## Atualização — helper V2 preserva proveniência após remoção (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Migration 0042: repository provenance | Implementada e validada | Push 51436820415 e PR 51436829881 verdes no commit d1fd702; snapshot de origem sobrevive à remoção da extensão. |
| Helper `sourceIdentityForMediaSourceV2` | Implementado como infraestrutura experimental | Prefere `media_sources.repository_key`; só usa fallback V1 com extensão ativa e package exato; recusa detached sem snapshot/ID histórico. |
| Teste de identidade após uninstall | Passou em CI | `TestSourceIdentityV2UsesPersistedRepositorySnapshotAfterExtensionRemoval`; usa SQLite sintético e `legacy_source_id` persistido antes do detach. |
| CI do Tsunagu HEAD b03a720 | Verde completo em push e PR | Actions 51439450579 e 51439459180 success: backend build/vet/test, Gradle e cross-compile Windows/macOS/Linux (amd64/arm64). |
| Moku código funcional | Sem alteração neste marco | HEAD funcional d07971d; handoff documental em 86bfff7; Action 51421023635 success. |
| Backup portátil V3 com identidade de repositório | Implementado e validado no Tsunagu | Push 51455146331 e PR 51455157681 verdes no SHA 8a619d3; export/import/restore testados com proveniência exata. |
| Backup Mihon legado | Conservador por desenho | Sem repository/package, mantém fonte órfã e não infere pela coincidência de Source ID. |
| Composite extension identity / runtime_id | Pendente | UNIQUE(package_name), PK global de variants e runtime_id end-to-end permanecem inalterados. |
| Sync V2 | Desabilitado | Helper V2 não está integrado a capture/serve/project; `supportedSyncCapabilities()` permanece vazio. |

### Próximo bloco

1. Atualizar o manifest portátil para transportar `repository_key` de repositórios e extensões, mantendo leitores V1/V2.
2. Adaptar export/import/restore sem inventar origem para backups antigos.
3. Completar identidade composta + runtime_id em todos os caminhos de runtime.
4. Só então integrar e habilitar Sync V2.

Nenhum instalador foi criado, nenhum banco real foi migrado e nenhum dado original do Suwayomi foi alterado.


## Atualização — backup portátil V3 validado no Tsunagu (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Manifesto portátil V3 | Implementado e CI verde | Push 51455146331 e PR 51455157681 success no SHA 8a619d3. |
| Leitores de backup legado | Preservados | O leitor aceita V1/V2/V3; a nova exportação usa V3. Aplicativos antigos não leem o novo V3. |
| Proveniência de repositórios/extensões | Implementada | repository_key é incluída e validada contra a URL canônica; restore resolve por chave e reativa repositórios arquivados. |
| Variantes e fontes da Biblioteca | Implementadas com conflito seguro | Snapshots viajam no backup; owner estrangeiro não é reatribuído, e snapshots históricos detached ficam sem vínculo ativo/indisponíveis. |
| Mihon sem origem demonstrável | Conservador por desenho | Source ID isolado, nome coincidente ou package de terceiro não são usados para inventar repository_key. |
| Testes REST/SQLite V3 | Passaram | Canonicalização/reativação, exportação verificável, detach de owner e conflitos de variant; todos em DB temporário. |
| Backend / sandbox / cross-compile | Verde em push e PR | go build, go vet, go test, Gradle e Windows/macOS/Linux amd64/arm64. |
| Composite package identity / runtime_id | Pendente | UNIQUE(package_name), PK global de variants e runtime_id end-to-end continuam inalterados. |
| Sync V2 | Desabilitado | Helper V2 experimental não está integrado aos fluxos capture/serve/project; supportedSyncCapabilities() permanece vazio. |

### Próximo bloco

1. Integrar runtime_id e identidade composta nos caminhos de runtime sem regressão de performance.
2. Preparar a migration composta e executar testes abrangentes em bancos SQLite sintéticos.
3. Só depois concluir integração capture/serve/project e considerar Sync V2.
4. Manter os P0 do Moku (leitor/Biblioteca/desempenho Windows) como gates separados de prontidão do aplicativo.

Nenhum Setup foi gerado, nenhum banco real foi migrado e nenhum dado do Suwayomi foi alterado.

## Atualização — runtime ID do sandbox e migração segura de plugins legados (23/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Backend/GraphQL runtime IDs | Parcial implementado | IDs locais ext-<rowID> e sufixo @sourceID; caminhos por Extension ID no Syncer e GraphQL. Não são UUIDs globais. |
| ExtensionRegistry | Runtime-ID keyed e testado | Maps de extensões/arquivos/locks/gates usam runtime ID; packageName fica como metadado do artefato. |
| Isolamento de classloader/cache | Testado | Duas instalações com packageName igual têm instâncias/classloaders independentes; storage do plugin usa o basename do artefato como namespace. |
| Colisão de sideload legado | Corrigida no Tsunagu | Commit f80ba84 preserva sideload-*.js quando o nome declarado colide com um arquivo runtime; sem apagar/substituir. |
| Reconciliação de arquivos legados | Pendente | Arquivo preservado pelo nome antigo ainda precisa de vínculo explícito com Extension ID; não inferir por packageName em conflito. |
| Preflight Sync V2 | Implementado/testado, desabilitado | Hello/capabilities, compatibilidade com Hello legado e guards antes de enviar/aplicar V2; supportedSyncCapabilities() continua vazio. |
| Identidade composta no SQLite | Pendente | UNIQUE(package_name) e PK global de variants continuam; duplicatas de package ainda não são permitidas. |

### Evidência de CI

Push Action 51467217727 e PR Action 51467228436, ambos success no commit f80ba843: backend build/vet/test, Gradle e seis cross-compiles Windows/macOS/Linux (amd64/arm64).

### Próximo bloco

1. Projetar a reconciliação segura de arquivos sideload-*.js antigos com linhas locais do banco, preservando os casos ambíguos.
2. Preparar e testar a migration composta em SQLite sintético, mantendo IDs/FKs e cobrindo duplicatas, archive/re-add, restore e rollback.
3. Integrar repository_key/identidade composta em capture/serve/project; só então considerar Sync V2.
4. Continuar os gates P0 separados do Moku: leitor, Biblioteca e medição de desempenho no Windows.

Nenhum Setup foi gerado, nenhuma migration real foi aplicada e nenhum dado original do Suwayomi foi alterado.


## Atualização — identidade de recarga no startup (24/12/2026)

| Área | Estado | Evidência / limite |
|---|---|---|
| Startup reloader | Corrigido no Tsunagu | Commit `6f6050b`: solicita `ext-<rowID>` e agrupa respostas por `Extension.id`, sem usar packageName como chave. |
| Regressão para packages iguais | Testada | `TestStartupExtensionLoadBatchUsesLocalRuntimeIDs` mantém duas linhas e seus caminhos separados; teste adicional impede mistura de resposta legada por package. |
| CI da PR #1 | Verde completo | Action `51505872955` success: backend build/vet/test, Gradle e cross-compile no commit `6f6050b`. PR permanece draft/aberta. |
| CI de push | Em andamento na última verificação | Action `51505865424`; ainda não contar como sucesso. |
| Artefatos legados sem JarPath | Pendente | O startup continua sem vínculo explícito entre arquivos antigos do sandbox e a linha de extensão. Exige mapeamento inequívoco e preservação de colisões. |
| Prontidão funcional/performance do Moku | Sem alteração demonstrada | Correção não mede nem promete reduzir tempo da Biblioteca, leitor, busca ou abertura do sandbox; os P0 continuam dependentes do perfil isolado do Windows. |

Nenhum Setup foi criado, nenhum banco real foi alterado e Sync V2 permanece desabilitado.


## 24/12/2026 — reconciliação segura de artefatos legados

| Área | Estado | Evidência / limite |
|---|---|---|
| Mapa package → runtime ID para sideload legado | Concluído de forma conservadora | Apenas `local:sideload`, instalado, habilitado, sem JarPath e package globalmente único em toda `extensions`. |
| Ambiguidade entre sideload e remoto | Fail-closed | A contagem é global; package existente em qualquer outro repo impede a associação. |
| Sidecar e permissões | Testado | Arquivo temporário no sandbox storage, conteúdo determinístico, modo 0600, removido no shutdown; variável herdada filtrada. |
| Reconciliação no sandbox | Testada | Metadata deve confirmar package; um único candidato físico; destino livre em APK/JAR/JS. Colisões/órfãos permanecem intactos. |
| SQLite sintético | Passou | Migrations reais; local sideload elegível, remoto sem JarPath, cache, disabled e not-installed excluídos. |
| CI Tsunagu | Verde completo | Push Action `51510223903` e PR Action `51510232428` success no commit `60f1871`: backend, Gradle e cross-compile Windows/macOS/Linux amd64/arm64. |
| Identidade composta no banco | Pendente | O mapa não remove `UNIQUE(package_name)` nem substitui a migration composta; protótipo existente permanece somente em teste. |

A PR #1 continua draft/aberta, sem merge. Nenhum Setup, banco real ou perfil do usuário foi usado. Sync V2 continua desabilitado.
