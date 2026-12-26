# Moku Test #18 — plano ativo de correção de desempenho e regressões
**Atualizado:** 26/12/2026 — análise do JSON/screenshot/log da sessão #32 e correções iniciais commitadas
**Status:** O usuário testou o Setup #32, gostou muito e pretende começar a usar o Moku. Search e migração receberam avaliação especialmente positiva. Feedback novo registrado: primeira Biblioteca lenta/vazia; reuso imediato de capas na ficha; fluidez/soft scrolling; latência intermitente de Search/fichas; contadores de extensões; ajustes de Home/ActivityHeatmap; scroll independente por pasta e preservado em Search; fechamento do Directory Library por clique externo. A causa completa da lentidão ainda não está estabelecida. Recebidos screenshot, JSON Session Performance e trecho do Backend Log; a primeira medição identificou DataLoaders de Library muito lentos e um caminho ineficiente de LatestChapter. O log fornecido termina durante sincronização e não será tratado como Copy All completo. Hero/destaques rotativos, MAL/AniList, WebView de login e catálogo de capítulos ficam no roadmap futuro. Downloads não serão removidos.
**Última build Windows de teste validada estaticamente:** Moku Test 0.16.0 / Installer #35; Moku `f2b41912f47acd9e371dd4776b9ac47252bd0bd0`, Tsunagu `06ba84901d3f42dbd79746e7759b8861eeb85400`. Setup x64, manifesto e SHA-256 conferidos; validação runtime no PC do usuário ainda pendente.

> O histórico do plano anterior, incluindo feedbacks, implementações, commits e validações dos testes anteriores, foi preservado integralmente em [USER_FEEDBACK_AND_REMEDIATION_ARCHIVE_2026-12-20.md](USER_FEEDBACK_AND_REMEDIATION_ARCHIVE_2026-12-20.md). Este arquivo contém somente o problema ativo do teste #18. O estado geral, as regras permanentes e o baseline completo estão no [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).

## 1. Requisito do usuário

Velocidade e responsividade são requisitos centrais de Moku e Tsunagu. A experiência deve ser rápida e, sempre que possível, parecer instantânea em biblioteca, capas, busca, Popular, ficha de obra, capítulos, leitor, extensões, downloads e navegação. Mostrar conteúdo útil progressivamente; não bloquear a interface esperando tarefas secundárias ou fontes lentas; não recarregar nem recalcular dados que continuam válidos; limitar e cancelar tarefas de background. Não declarar melhorias sem medições equivalentes antes/depois.

## 2. Relato do usuário — problemas observados

1. Biblioteca leva aproximadamente cinco minutos para exibir as obras salvas; a lista de capítulos aparece depois.
2. Abrir capítulo/entrar no leitor demora bastante.
3. Barra inferior de progresso/seeking escolhe páginas erradas, pode exibir um flash visual e chegou a saltar para o capítulo seguinte.
4. Popular Right Now mostra inicialmente “0 sources” e só depois carrega.
5. Clicar num card Popular pode mostrar “No chapters in local library”; revisitar Popular recarrega os mesmos resultados lentamente em vez de reutilizar estado/snapshot.
6. Abrir uma obra do Popular demora para buscar metadados, capítulos e capa.
7. Voltar da ficha para Search/Popular provoca outra recarga dos mesmos resultados.
8. Busca global demora para exibir resultados, capas, metadados, contagem de capítulos e lacunas.
9. Clicar em resultado da busca global não abre a ficha da obra.
10. Algumas fontes mostram “Behind Cloudflare”, embora FlareSolverr devesse resolver o desafio.
11. Capas de obras já presentes na biblioteca também carregam lentamente.

Os detalhes de interação do leitor e os exemplos de páginas (20/33, 28, 34/46) devem ser usados como casos de regressão, sem presumir a causa antes de inspecionar os handlers.

## 3. Relatório novo recebido

Arquivo anexado e lido: `Pasted text.txt`. Gerado em **20/12/2026 20:29:23 (America/Sao_Paulo)**. É o relatório novo enviado nesta conversa, não o arquivo antigo. Total: **1.154 requests, 100 falhas**.

| Operação/amostra | Quantidade | Média | Máximo | Último |
|---|---:|---:|---:|---:|
| Library | 3 | 126,16 s | 180,95 s | 114,17 s |
| Search | 90 | 3,52 s | 31,39 s | 31,29 s |
| PopularManga | 212 | 2,29 s | 30,11 s | 15,90 s |
| ResolveMedia | 61 | 5,10 s | 42,24 s | 14,46 s |
| Chapters | 8 | 405 ms | 1,16 s | 788 ms |
| About | 48 | 75 ms | 3,39 s | 5 ms |

Outros sinais:
- `StartLibraryUpdate`: 55,56 s.
- `OrphanedDownloads`: média 13,73 s / máximo 54,70 s em quatro requests; a última amostra auxiliar de carregamento da biblioteca foi ~76 ms, portanto não confundir a média histórica da operação com a amostra auxiliar final.
- `browse.keyword.first_page_complete`: 89,14 s (175 requests); primeira resposta útil observada ~3,42 s; primeira capa ~5,43 s.
- `About` teve 46 falhas em 48 chamadas.
- Fontes como Niadd PT-BR e EN levaram ~31 s em amostras e houve erros de rede, Cloudflare, fonte inexistente/indisponível e internos.

Os números são baseline desta sessão; não são metas nem identificam sozinhos a causa.

## 4. Evidências já vistas no Backend Log

- FlareSolverr Managed repetiu retries porque a porta 8191 já era atendida por outro FlareSolverr: `port 8191 is already serving FlareSolverr; close it or switch to External mode`. A sessão ainda reportou falhas Cloudflare.
- `SQLITE_BUSY` / `database is locked` apareceu durante sincronização/aplicação de repositórios, sync pendente, compactação de deleções e fila de downloads.
- O backend tentou recarregar 76 extensões. A readiness do sandbox/JVM excedeu o timeout de 180 s; houve outra inicialização/readiness.
- Metadata backfill percorreu 85 mídias sem vínculo confiável e registrou múltiplos “no confident match”.
- Uma capa foi requisitada por `https://127.0.0.1/media/...`; a conexão falhou em `127.0.0.1:443`, resultando em 502 no proxy local.
- Requisições GraphQL chegaram a dezenas de segundos. Cruzando duração com o JSON baseline, o POST de 180,942 s corresponde quase certamente ao pico de `Library` (180,954 s); os POSTs de 55,553 s e 54,683 s correspondem a `StartLibraryUpdate` (55,556 s) e ao pico de `OrphanedDownloads` (54,698 s), respectivamente. Também há correspondências para `SyncRepositories` (5,270/5,275 s) e `RescanLocalMedia` (6,494/6,497 s). As diferenças ficam entre 3,6 e 14,5 ms; sem trace ID comum, a associação é altamente provável, não formal.
- Esta captura antecede o commit `10a240d` (21/12 01:07 UTC; 20/12 22:07 BRT), que adicionou `sqlite_tx_perf`/`sqlite_write_perf`, e o commit `363f5bf` (21/12 03:06 UTC; 00:06 BRT), que ampliou o profiling de capítulos. O log e o JSON baseline (20:29 BRT) não são pós-instrumentação; uma nova sessão deve usar o backend atualizado para expor as fases de lock e os campos GraphQL.
- O processo Tsunagu anunciou a API pronta em cerca de 4 s, mas o reload das 76 extensões expirou após 180 s em `sandbox_ensure`; o primeiro sandbox só registrou listening cerca de 162 s após o spawn, e a tentativa seguinte ficou pronta após cerca de 11 s.
- `list_installed` levou 759 ms, indicando que a demora observada está no caminho de sandbox/reload, não na simples enumeração das extensões.
- A aplicação dos índices levou 5,27 s e falhou parcialmente ao atualizar uma extensão por `SQLITE_BUSY`; Moku Sync, limpeza de deleções e claim de downloads também registraram `database is locked`. O escritor que reteve o lock ainda não foi identificado.
- Metadata backfill verificou 50/85 mídias e encontrou 40 correspondências na janela do log; é concorrência temporal, não causalidade demonstrada.
- A captura comprova que a URL de capa local `https://127.0.0.1/media/...` falhou ao conectar em 127.0.0.1:443 e que FlareSolverr Managed repetiu retries por conflito na porta 8191.

## 5. Causas: o que está confirmado e o que ainda precisa de prova

**Confirmado pelas medições/logs:** Library é extremamente lenta; busca global espera muito para concluir; o sandbox teve inicialização lenta/timeout; a sessão falhou em adotar/iniciar FlareSolverr por conflito na porta; houve contenção SQLite; uma URL local de capa usou HTTPS/porta 443 e falhou.

**Ainda não provado:** qual etapa (`count`, página de IDs ou hidratação), resolver ou DataLoader torna Library lenta; qual writer mantém locks SQLite e quanto explica a latência percebida; se o backfill é causa significativa ou apenas concorrente; origem persistida/gerada da URL HTTPS local; caminho exato de identidade/estado que faz cards Popular acharem que a obra não tem capítulos locais; handler que não navega a partir de resultado da busca; sequência de pointer events/estado assíncrono que causa salto no leitor. A auditoria do código mostra que a query da listagem não seleciona `media.chapters` e o resolver raiz `Query.Library` não chama `Sc.Ensure`; portanto, o timeout do sandbox não deve ser usado como explicação direta para o pico de Library sem nova evidência.

Não confundir evidência temporal com causalidade. Inspecionar e testar cada hipótese antes da correção.

## 6. Ordem de trabalho

### P0 — Biblioteca, banco e startup
- Instrumentar o request GraphQL `Library` ponta a ponta: paginação, query SQL, resolvers de campos, DataLoaders, número de chamadas e tempo por etapa.
- Para a consulta lenta, comparar as fases `library_sql_perf` (`count_ms`, `id_page_ms`, `hydrate_ms`) com `graphql_field_perf` e `graphql_loader_perf`; para `OrphanedDownloads`, testar separadamente o filtro `downloadedOnly`/`inLibrary=false`. Não atribuir à inicialização do sandbox, pois o selection set da listagem não contém `media.chapters` e o resolver raiz não chama `Sc.Ensure`.
- Identificar transações/escritores SQLite, duração de locks e origem de `SQLITE_BUSY`; corrigir contenção sem sacrificar integridade.
- Medir o ciclo de vida do sandbox/JVM e reload das 76 extensões. Garantir que readiness de background não bloqueie ações disponíveis; adotar carregamento preguiçoso/progressivo somente se o contrato das extensões continuar correto.
- Verificar metadata backfill e tarefas de sync/download para que cedam recursos e não concorram com ações interativas.

### P0 — FlareSolverr e capas
- Resolver conflito de serviço na porta 8191 sem exigir workaround manual do usuário. Detectar/reutilizar serviço local válido com modo/ownership corretos, ou escolher estratégia de porta segura; nunca terminar processo externo que o Moku não possui.
- Rastrear a URL da capa inválida até sua origem e corrigir scheme/port/base URL com testes para caminhos locais, URLs persistidas antigas e URLs externas.

### P0 — Busca, Popular e navegação
- Fazer a busca apresentar resultados úteis progressivamente, sem esperar ~89 s pela conclusão de todas as fontes. Aplicar timeout/concurrency/cancelamento por fonte e preservar a visibilidade de resultados parciais.
- Reutilizar snapshots, resultados, páginas, filtros e scroll válidos quando o usuário voltar de uma ficha; não repetir chamadas sem invalidação.
- Auditar identidade local/remota, `ResolveMedia`, capítulos e o card “No chapters in local library”.
- Conectar corretamente o clique do resultado global à ficha/rota de obra, usando ID estável e válido.

### P0 — Leitor
- Rastrear `ReaderProgressBar`, `MangaReader`, `primedJump`, `jumpToPage` e os handlers de pointer/mouse/keyboard.
- Reproduzir seek por clique e arraste, incluindo 20/33, 28, 34/46, limites de capítulo, double-page e long-strip.
- Corrigir o fluxo sem pular páginas/capítulos nem executar jumps duplicados; adicionar testes de regressão.

### P1 — Experiência integrada e medição
- Otimizar abertura de ficha, primeira capa e inventário de capítulos sem bloquear renderização do conteúdo disponível.
- Medir operações frias e quentes, tempo até primeira resposta útil e conclusão, por fonte e subsistema.
- Comparar a mesma bateria com este baseline e confirmar ausência das regressões relatadas.

## 7. Progresso de implementação após o diagnóstico

### Implementado no Moku

- Busca/Popular: skeleton evita exibir “0 sources” enquanto as fontes ainda carregam; clique horizontal não deve ser tratado como drag com movimentos mínimos/verticais; snapshots preservam páginas completas por fonte ao navegar.
- Popular: checkpoint de cada fonte agora registra imediatamente cursor, quantidade de páginas e itens completos ao terminar a requisição, sem esperar outras três fontes do grupo. Testes cobrem snapshots parciais e respostas stale.
- Ficha: consulta primeiro a entrada local canônica antes de tentar `ResolveMedia`; erros na sincronização de capítulos são expostos com retry, em vez de aparecer como lista vazia.
- Leitor: pointer-generated click não repete o seek após o pointerup, mas a ativação de teclado continua funcional; há testes de regressão do mecanismo.
- Clique/arraste em rails e ativação do leitor passaram no CI junto com os demais testes.
- Actions run Moku `50702632236`: **success** (Svelte/TypeScript, tradução, unit tests e build frontend).

### Implementado no Tsunagu

- FlareSolverr Managed pode verificar/reutilizar serviço local já válido sem assumir ownership ou encerrar processo que não iniciou.
- Busca/Popular tem fast path somente-leitura quando a listagem não mudou; mudanças continuam usando transação e preservam atualizações de mídia.
- Profiler GraphQL mede campos para `Library` e `OrphanedDownloads`; o rótulo da operação agora é dinâmico e tem teste.
- Actions push run `50702927928` e PR run `50702934617`: **success** nos jobs backend (build/vet/test e cross-compile) e sandbox (Gradle test).
- Instrumentação posterior: `library_sql_perf` separa count/ID-page/hydration; `graphql_loader_perf` mede SELECTs dos DataLoaders; `sqlite_tx_perf` separa espera de BeginTx, corpo e commit em títulos, Moku Sync e sync de capítulos; `sqlite_write_perf` mede claim de downloads; `repository_apply_perf` decompõe os upserts de índices por repositório.
- A assinatura nova de `Engine.write` exigiu atualizar os chamadores em `exchange.go` e `resolve.go`; commit `59c2a9f` corrigiu e passou em CI completo. Commit `5289ba0` também passou em push/PR, inclusive cross-compile.
- O HEAD posterior `4c1eb02` acrescenta diagnóstico do campo que fornece a capa e teste de privacidade do log; Actions push `50707603029` e PR `50707607047` passaram completamente (backend, cross-compile e sandbox).

### Ainda aberto

- O custo real de Library e os campos/resolvers lentos só serão conhecidos com uma nova amostra do profiler no cenário integrado. A cobertura também inclui o DataLoader `ProgressByMedia` na operação `Media`; commits `04dad54` e `8e0102a` aguardavam o resultado final do CI.
- As fontes de `SQLITE_BUSY` e o custo dos resolvers ainda dependem da nova amostra integrada; os logs agora separam espera pelo lock e tempo do corpo.
- Startup/reload das 76 extensões/sandbox já tem uma captura com timeout de 180 s, mas ainda precisa de nova medição pós-instrumentação para separar etapas e confirmar a correção.
- O caminho `/media/` não existe no servidor Tsunagu atual. O backup Mihon pode persistir `ThumbnailUrl` como `cover_path`; a preferência `mangaPrefs.coverUrl` do Moku também pode substituir a capa. A origem exata no Test #18 ainda não foi confirmada; novo log identifica o campo.
- O Backend Log de 20/12 foi recebido e analisado; a validação dos comportamentos no Windows, benchmarks frio/quente e aceite do usuário continuam pendentes.
- CI de `04dad54`, `8e0102a` e `363f5bf` foi confirmado como success em push/PR (backend build/vet/test, cross-compile e sandbox). O profiler `graphql_operation_perf` (`0fe4573` + `574128c`) e a correção de diagnóstico do FlareSolverr (`bc18fb4` + `e323df2`) são os commits atuais aguardando CI.

## 8. Critérios de aceite antes de novo Setup

- Biblioteca aparece progressivamente e sem espera de minutos; a causa do request de até 181 s é identificada e removida/contida.
- Navegação para ficha/leitor e retorno às telas não recarrega dados válidos sem motivo.
- Popular mantém resultados/snapshot ao voltar e abre obras com identidade e capítulos corretos.
- Resultados de busca global abrem a obra correspondente; resultados rápidos aparecem sem aguardar fontes lentas.
- FlareSolverr resolve desafios no cenário Managed/External e conflito de serviço, sem matar processos que não pertencem ao Moku.
- Capas locais não usam endpoint HTTPS/porta errada; ausência/erro não é mascarado como sucesso.
- Seeking não seleciona página errada nem troca de capítulo.
- SQLite não registra contenção recorrente na bateria; tarefas de background não degradam ações interativas.
- Testes unitários/de integração relevantes, checks frontend, backend, sandbox, cross-compile e build passam.
- Benchmark equivalente documenta cache frio/quente e a diferença em relação ao baseline.

**Não gerar novo Setup enquanto esses critérios e o CI não estiverem concluídos.** Quando a build integrada for liberada, distribuir somente Setup `.exe`, isolado do Moku normal e sem tocar nos dados originais do Suwayomi.


## 9. Ampliação do profiling da ficha — operação GraphQL Media (20/12/2026)

- Auditoria do frontend confirmou que `queryLibraryEntry` envia a operação GraphQL `Media` para carregar a ficha. O profiler de DataLoaders já cobria essa operação após `8e0102a`, mas o profiler de campos em `backend/internal/server/http.go` ainda aceitava somente `Library` e `OrphanedDownloads`.
- `de7e127556b3f0681367f80bd4fb707f195c8d6b` acrescenta `Media` à allowlist de `graphql_field_perf`, permitindo decompor o custo de `Query.media` e dos campos filhos. Não muda o comportamento funcional.
- `bf216554bdc72d0843a5d8edf5090acb36f7bb2f` corrige o teste para manter um perfil por request/operação e testa explicitamente a allowlist. Esse é o HEAD de código do Tsunagu neste checkpoint.
- CI do HEAD atual: push `50717383749` e PR `50717388095`, **in_progress** quando consultado. Os runs anteriores `50717337586` e `50717342175` são do commit pré-correção `de7e127`, portanto não substituem a validação do HEAD atual.
- Próxima captura integrada deve observar `graphql_field_perf operation=Media` junto de `graphql_loader_perf operation=Media`, `library_sql_perf`, `sqlite_tx_perf`, `sqlite_write_perf`, `repository_apply_perf` e `cover_candidate_perf`. Ainda não afirmar que a ficha ficou mais rápida: falta medir no Windows.
- Sem Setup #19; sem tocar nos dados originais do Suwayomi.


## 10. Profiling separado do inventário de capítulos (21/12/2026)

- Auditoria do frontend confirmou que a ficha usa requests separados: `query Chapters` (`Query.chapters`) para ler capítulos locais e `mutation SyncChapters` (`Mutation.syncChapters`) para sincronização remota.
- Commit Tsunagu `363f5bfeb068f8ea12eaec50b652a2fd83ce15e3`: inclui `Chapters` e `SyncChapters` no profiler agregado de campos; mede `ProgressByChapter`, `DownloadedPagesByChapter` e os três SELECTs internos de `DownloadedByChapter`.
- A verificação de contexto GraphQL evita panic quando o loader for usado sem um operation context. Logs seguem limitados a erros e consultas >=100 ms; o profiler de campos não loga requests rápidos.
- A sincronização por mídia já era coalescida por singleflight entre o ensure em background de `Media` e a mutation `SyncChapters`; a proteção foi preservada.
- CI push `50718791576` e PR `50718796851` do HEAD `363f5bf` concluíram success (backend build/vet/test, cross-compile e sandbox/Gradle).
- O objetivo é separar o tempo da leitura local do tempo de sync remoto e das consultas por capítulo. A captura integrada no Windows e a comparação com o baseline ainda são necessárias; não afirmar ganho de desempenho.
- Sem Setup #19, sem alterações nos dados originais do Suwayomi.


## 11. Duração total por operação GraphQL (21/12/2026)

- Tsunagu commit `0fe45737c78c5918036d355ed3ed6727b154f464`: adiciona `graphql_operation_perf` em `srv.AroundOperations` para `Library`, `OrphanedDownloads`, `Media`, `Chapters` e `SyncChapters`. Loga nome, duração, status e contagem de erros GraphQL; sucesso só a partir de 250 ms, falha sempre.
- Não registra query, variáveis, IDs, URLs ou conteúdo pessoal. A nova medição total complementa os perfis de campos, DataLoaders, SQL e transações SQLite.
- Commit `574128cab761174305881ab044e7df8a8e9673fb` adiciona testes para chamada lenta, erro rápido e sucesso rápido sem ruído.
- O profiler `graphql_operation_perf` foi incluído em HEADs posteriores; CI push `50729548634` e PR `50729556715` do Tsunagu HEAD `83e0946` concluíram success em backend build/vet/test, cross-compile e sandbox/Gradle.
- A documentação do Backend Log e do Measurement JSON já está nas seções 4 e 3, respectivamente; não criar cópias nem solicitar reenvio. A próxima sessão deve produzir novos arquivos comparáveis após esta instrumentação.
- Moku não recebeu alteração de código neste bloco; não gerar Setup #19; manter Tsunagu PR #1 aberta como draft sem merge.


## 12. Conflito FlareSolverr — mensagem precisa e preservação de serviço externo (21/12/2026)

- O código detecta serviço respondendo em `/health` antes de iniciar um filho Managed, mas essa verificação isolada não confirma a identidade/versão. O texto anterior dizia incorretamente que FlareSolverr já estava servindo na porta.
- Commit `bc18fb48291a49a1836bfaaf9a3fc52026464e9e`: muda apenas o texto para indicar que há outro serviço na porta gerenciada cuja identidade não pôde ser confirmada; não relaxa a verificação nem assume ownership.
- Commit `e323df20f7c71f9944c3ffcb1fb214fb1f547fc9`: teste usa um servidor externo de teste, confirma que não é adotado como processo filho e permanece ativo após `Shutdown`.
- As alterações de mensagem/ownership e os testes de preservação de serviço externo estão incluídos em HEADs posteriores que passaram CI completo, incluindo PR `50727805757` (backend, cross-compile e sandbox). A validação Windows com serviço FlareSolverr real ainda é necessária; não encerrar processo externo nem alterar modo Managed/External em silêncio.
- Não alterar o modo Managed/External do usuário em silêncio, não encerrar serviço que Tsunagu não iniciou, não gerar Setup #19.

## 13. Comparação com os projetos de referência por marcos

Esta checagem é complementar e deve caber no ciclo curto de desenvolvimento; não terá frequência mensal fixa. Conferir os projetos originais quando concluirmos um bloco funcional importante, antes da validação final/Setup ou quando uma mudança upstream afetar diretamente uma área que estamos alterando. Não comparar a cada commit/build/sessão, nem abrir auditoria ampla sem motivo.

Referências: [moku-project/Moku](https://github.com/moku-project/Moku), [moku-project/Tsunagu](https://github.com/moku-project/Tsunagu) e [Suwayomi/Suwayomi-Server](https://github.com/Suwayomi/Suwayomi-Server). Comparar cada fork com seu upstream correspondente e consultar o Suwayomi nos subsistemas que serviram de inspiração. Procurar apenas correções e melhorias relevantes de desempenho, segurança, estabilidade, compatibilidade e comportamento. Classificar achados como adaptar/aplicar, acompanhar, não relevante/incompatível ou adiar. Não fazer merge geral/cherry-pick em massa, nem alterar upstreams ou dados originais do Suwayomi. Registrar escopo e itens acionáveis; se nada for relevante, encerrar a revisão.

Detalhes do procedimento na seção 19 dos dois `PROJECT_CONTEXT.md`, que devem continuar byte a byte idênticos.

## 14. Instrumentação das etapas internas de inicialização do sandbox (21/12/2026)

A captura antiga mostrou cerca de 162 s entre o spawn da JVM e o servidor gRPC anunciar listening. A API Go do Tsunagu já estava pronta em cerca de 4 s. A auditoria do código confirmou que o bootstrap chama `ExtensionRegistry.loadAll()` antes de iniciar gRPC; a carga das extensões instaladas é um request posterior e separado. Essa separação motivou medições em três níveis:

- `sandbox_startup_perf` em `Main.kt`: tempo de Conscrypt, bootstrap, build/start gRPC e total até listening. Commit `852aad68fce5d9ec7cbd2b878454a68a9df38c62`.
- `sandbox_registry_perf` em `ExtensionRegistry.loadAll()`: listagem, limpeza de cache APK/dex2jar, indexação por arquivo, falhas, JS e total. Commit `fb2e3b9ca4504cacaee1af2cee1051dbd7131ce0`, refinado em `bd28725f3d56df9381932dc64096f7a5d1df7815`.
- `load_extensions_perf` em `ExtensionServiceImpl.loadExtensions`: tempo do lote, sucessos/falhas e cinco cargas individuais mais lentas. Commit `e4ed6b94b67073a3dd1afdaf0e61aa8fa4bbc345`.

As três alterações são instrumentação somente: mantêm o limite de concorrência e a semântica de carga atuais; não mudam banco, arquivos de extensões, cache ou dados do usuário. Não declarar ganho de desempenho ainda. O próximo log do Windows deverá indicar onde está o tempo de inicialização e se extensões individuais atrasam a carga posterior.

CI push do HEAD `e4ed6b9`, run `50726357001`, e PR run `50727805757` concluíram success em backend, cross-compile e sandbox/Gradle. PR #1 continua draft, aberta e sem merge. Sem Setup #19 e sem alteração dos dados originais do Suwayomi.

## 15. Busca global — abrir o resultado diretamente na ficha (21/12/2026)

Auditoria de `KeywordTab.svelte` mostrou que o clique da rail global usava `onPreview`, portanto abria apenas o modal `MediaPreview` e não a rota completa. Como o `SearchResult` já traz o ID canônico, `extensionId` e `sourceEntryId`, a navegação pode usar `seriesHref(m)` sem uma resolução extra por fonte.

- Commits Moku `ef312c1b74885a310a4984fa38e9177a068f4731` e `4f6dfda58e2ea278f864008b1befddfc2f9f3bf7`: introduzem `onOpenDetail` somente nos cards de Keyword search e conectam com `goto(seriesHref(m))`.
- A grade Popular continua usando a prévia, assim como as abas Tag e Source; não alteramos esses contratos.
- CI Moku run `50726676227` concluiu success (Svelte/TypeScript, traduções, unit tests e production build).
- Aceite manual: clicar resultado global abre a ficha correspondente; voltar retorna à busca preservada e sem recarregar desnecessariamente. Sem Setup #19 até todos os critérios do Test #18 passarem.

## 16. Leitor — corrigir alvo stale no seek por ponteiro (21/12/2026)

O componente `ReaderProgressBar.svelte` escolhia a página no `pointerup` pelo último `hoverSlot` atualizado por `pointerenter`. Se o hover state atrasar em relação à posição real de soltura, pode confirmar outro slot. Alteração:
- Commit `6fbafda2ee174143cf787d0dd413bbafa4660eba`: registra `data-seek-slot` em cada segmento e usa `document.elementFromPoint(clientX, clientY)` para encontrar a célula diretamente sob o ponteiro no `pointerup`.
- Commit `1b9a19ca9edbda5acc35ba681f966417293cacbd`: adiciona helper `resolveSeekReleaseSlot` para preferir destino sob o ponteiro e manter o hover anterior como fallback quando o usuário solta fora da barra.
- Commit `cbb059268e47b567d26b45702919dd90aa3cd3f7`: adiciona testes unitários do mapeamento.
- CI Moku run `50727339356` concluiu success (Svelte/TypeScript, traduções, testes unitários e build de produção). O aceite manual dos casos 20/33, 28 e 34/46 continua pendente.
- Teste manual obrigatório após build integrada: casos 20/33, 28 e 34/46, clique e arraste, soltura dentro/fora da barra, estilos single/double/longstrip e confirmação de que nenhum alvo cai em capítulo diferente. Esta é uma correção fundamentada no fluxo de eventos, mas ainda precisa ser comprovada no Windows.
- Sem Setup #19 enquanto a validação total do Test #18 estiver pendente.

## 17. Busca global — limitar requisições ao retomar sessão salva (21/12/2026)

- A retomada de uma busca suspensa em `kwResumePendingSearch` usava `Promise.allSettled(pending.map(...))`, disparando todas as fontes pendentes em paralelo. A busca nova já limita o pool a quatro workers.
- Moku commit `a2cd625007f1a5e33c1edb0949e0fb01909d4776` substitui o fan-out ilimitado por `runKeywordTasks`, reaproveitando o limite de quatro. Cancelamento, erros por fonte, resultados parciais e estado de cada linha permanecem preservados.
- O helper já possui testes de concorrência máxima e cancelamento. Os commits estão incluídos nos HEADs Moku posteriores; CI runs `50728400081` e `50729396250` concluíram success em Svelte/TypeScript, traduções, unit tests e build de produção.
- A alteração evita uma rajada de chamadas ao retornar à busca, mas não equivale a redução de tempo medida. Comparar o próximo Measurement JSON para confirmar efeito no cenário real.

## 18. Biblioteca — não concorrer com a query principal usando downloads órfãos (21/12/2026)

A tela já renderizava a resposta principal sem esperar por órfãos/pastas, mas ainda iniciava ambas as operações ao mesmo tempo. Como `OrphanedDownloads` executa as mesmas agregações pesadas de contagens e caminhos de downloads, podia disputar SQLite e pool de conexões durante a primeira consulta da Biblioteca.

- Commits Moku `7748d3214396f2719516cbf609ad629312f381aa`, `c4a810cff28403e6f19a08347a73e9dd8672b5d4` e `4522cfa44be3c515267afc2544e068efe012df80`: `publishPrimaryBeforeAuxiliary` agora recebe uma factory que inicia a fase auxiliar depois de publicar a primária; os downloads órfãos e a atualização de pastas movem-se para essa fase.
- Testes cobrem a ordem de início, falha da consulta primária e falha auxiliar após a publicação principal.
- CI Moku run `50728400081` concluiu **success** em Svelte/TypeScript, traduções, testes unitários e build de produção.
- Preserva a lista de downloads órfãos e todos os campos atuais. É uma alteração de agendamento, não uma medição de aceleração. Confirmar o efeito em Windows comparando o tempo da operação `Library`, o primeiro render e a fase `OrphanedDownloads`.
- Sem Setup #19 até validar os demais critérios do Test #18.

## 19. Biblioteca — cancelar consultas auxiliares após troca de servidor/reset (21/12/2026)

O helper publishPrimaryBeforeAuxiliary agora interrompe a etapa secundária quando o callback de publicação primária retorna false. Isso evita iniciar OrphanedDownloads e folders quando o resultado principal pertence a uma carga antiga invalidada por resetLibrary ou troca de servidor.

- Commits Moku 00e5dd1af7602b56c7cb63e989fba0d14d27efd7, e29b153a74df3e618ac7a5030382610e7a78f237, 8536f936f5cc94a286ab37af80fbfe13fba23f0a.
- CI inicial revelou somente callbacks de teste com retorno number de Array.push; corrigidos no commit ca1ee8f974e984e0f18209ad8504e8bb3ce8bfb7.
- CI Moku 50729396250 concluiu success em diagnostics, translations, unit tests e production build.
- Preserva dados válidos e apenas evita trabalho auxiliar após o request se tornar obsoleto.

## 20. Diagnóstico de espera pelo pool SQLite nas operações GraphQL (21/12/2026)

O profiler graphql_operation_perf agora inclui conexões abertas/em uso/ociosas no final do request e os deltas de WaitCount/WaitDuration do pool de database/sql durante a janela:
- Commit dfdfde9ac528b73d76c3f131156d162fa3c130a6 implementa db_open, db_in_use, db_idle, db_wait_count_window e db_wait_ms_window.
- Commits cdbaaf20e6343dce163ff7883e38a42a4f986353 e 83e094686e89fdf2ab2fd8f289d8bba1a1eb9a1f cobrem deltas e atualizam testes existentes para snapshots explícitos.
- O primeiro PR CI encontrou chamadas de teste com assinatura antiga; o HEAD corrigido passou integralmente nos CIs push `50729548634` e PR `50729556715` (backend build/vet/test, cross-compile e sandbox/Gradle).
- Atenção: DB.Stats() é global ao processo; os deltas da janela são um sinal de contenção e podem incluir outras requisições simultâneas. Não atribuir a espera exclusivamente à operação logada.
- Comparar esses campos com os timings SQL, GraphQL field/DataLoader e duração total na nova captura integrada Windows.

## 21. Campo `downloadFolderPath` — candidato a lazy loading, condicionado à medição (21/12/2026)

A auditoria confirmou que `LIST_ITEM_FIELDS` solicita `downloadFolderPath` para `Library` e `OrphanedDownloads`. Na listagem, a tela usa o caminho na ação de abrir a pasta; o DataLoader executa três SELECTs separados por lote (manga/novel/anime). A ficha também pede o campo, então a correção — caso os tempos justifiquem — é uma consulta dedicada sob demanda, não remover o campo indiscriminadamente.

**Decisão:** aguardar `graphql_loader_perf` e `graphql_field_perf` da próxima sessão integrada. Não implementar antes de medir; preservar a ação do menu e a ficha. Nenhuma aceleração foi medida nesta auditoria.

## 22. Comparação upstream da Biblioteca — sem cherry-pick aplicável (21/12/2026)

Comparados `moku-project/Moku` `98fb0ae` e `moku-project/Tsunagu` `9e5b0d7` nos caminhos `library.ts`, `loaders.go` e `QueryLibrary`. O Moku upstream continua solicitando `downloadFolderPath` na lista; o Tsunagu upstream continua resolvendo-o com três SELECTs por tipo. A query da Biblioteca mantém count + ID page + hydration. As novidades adicionais de tempo/bookmarks no frontend não tratam a causa do atraso e não foram importadas.

**Decisão:** nenhuma mudança upstream acionável para este gargalo. Preservar os profilers e aguardar dados de `graphql_loader_perf` / `library_sql_perf` na próxima sessão. Não fazer cherry-pick ou merge geral; branches `main` e upstreams permanecem intocados.

## 23. Proxy de capas — rejeitar URLs de loopback/rede privada (21/12/2026)

A auditoria encontrou que `CoverProxyHandler` fazia fetch de URLs persistidas/importadas com `image.DownloadToFile` (cliente padrão sem `netguard`), ao contrário do proxy remoto. Isso permitia tentativas de conexão a hosts internos através de capas de fonte, override ou backup. O Backend Log antigo mostrou `https://127.0.0.1/media/...` como candidato; a correção rejeita esse tipo de URL antes do fetch e conserva o fallback de fontes para alvos públicos que falhem por Cloudflare.

- Commit Tsunagu `d1d4c79a1450129932b50d13144c255a5015cd1f` filtra URLs pelo `publicHTTPURL` existente, normaliza URLs sem esquema/protocol-relative e usa `publicImageClient` com `netguard` no fetch direto.
- Quando `netguard.ErrBlocked` é retornado (incluindo DNS com destino privado), não repetir esse mesmo candidato por sandbox. Candidatos públicos que falham por challenge/bot continuam elegíveis ao fallback.
- Commit `6707b304bd0b5a61091b99018a489afc85a05991` adiciona testes para loopback, localhost, IP privado, esquema rejeitado e normalização de URLs.
- CI push `50731877827` e PR `50731884401` do HEAD `6707b30` concluíram success (backend build/vet/test, cross-compile e sandbox/Gradle). O push `50731874052` do commit de implementação `d1d4c79` também passou completo.
- Sem alteração nem exclusão de URL armazenada, backup ou dado. Não gerar Setup #19; depois do CI, validar capas públicas e fallback Cloudflare e confirmar que o candidato local antigo não é requisitado.


## 24. Diagnóstico da operação GraphQL About (21/12/2026)

O JSON baseline registrou 48 requests `About`, dos quais 46 falharam. A duração média (~75 ms) é baixa, mas houve um máximo de 3,39 s. O frontend Moku chama `tsunagu.about()` ao montar About Settings e engole o erro; o resolver Tsunagu `About` lê/cria a configuração `instance_id` via SQLite. Não há mensagem de erro individual no relatório antigo, então não atribuir a falha ao banco sem nova evidência.

- Commit Tsunagu `a429f4a0be296700cb73f6e290f59d8a4552b347` adiciona `About` à allowlist `graphql_operation_perf`; commit `812aa8a7469843d655762c928d4d5c60d0835512` adiciona teste de allowlist.
- A próxima captura registrará duração, sucesso/erro, contagem de erros GraphQL e métricas de pool. Os deltas de `DB.Stats()` são globais ao processo e incluem requests simultâneos; não atribuir uma espera exclusivamente a About.
- CI push `50732740318` e PR `50732742094`: backend build/vet/test e sandbox/Gradle passaram em ambos; cross-compile ainda executava. Aguardar conclusão dos dois.
- Sem mudança de comportamento do resolver ou dos dados; nenhuma melhora medida. O objetivo é identificar a classe da falha no próximo Backend Log/Session Performance.

## 25. Profiler GraphQL — registrar também falhas rápidas de resolvers (21/12/2026)

O baseline registrou 46 falhas em 48 requests `About`, porém o profiling por campo suprimia qualquer campo rápido (máximo abaixo de 250 ms e total abaixo de 1 s), inclusive quando havia erro. O resumo da operação mostrava o total de erros, mas não identificava o resolver.

- Tsunagu commit `7ba149025b1f9eea03b339a5a12d8847a3e4a44f` altera o filtro para registrar campos com `failures > 0` independentemente da duração. Campos rápidos bem-sucedidos continuam suprimidos.
- O registro permanece agregado e não inclui mensagem de erro, query, variáveis ou IDs/dados da biblioteca.
- O teste `TestGraphFieldProfileLogsFastFailures` simula `Query.about` com falha em 15 ms e verifica tanto a presença de `operation=About field=Query.about` e `failures=1` quanto a ausência do texto interno da exceção.
- Estado CI verificado nesta revisão: push Tsunagu `50734326441` e PR `50735429054` concluíram **success completos** (backend build/vet/test, cross-compile e sandbox/Gradle). A correção está aprovada em CI; falta a validação integrada no Windows e medir o comportamento real.
- Nenhuma alteração foi feita em `instance_id`, no schema GraphQL ou no comportamento de persistência. Nenhuma melhora de desempenho foi medida.
- Próxima evidência: nova captura integrada Windows para verificar o resolver que falha e correlacionar o campo com os contadores do pool SQLite. Não pedir novamente os relatórios antigos já fornecidos.

## 26. Build de diagnóstico disponível — preparar cópia isolada para o Test #18 (21/12/2026)

- Moku commit `3c46006d031fc1db333a665b718772c8c5d433d3` atualiza o workflow de Windows Test Installer para compilar Tsunagu `7ba149025b1f9eea03b339a5a12d8847a3e4a44f`, que contém o profiler de resolvers GraphQL com falhas rápidas.
- Frontend CI `50737451184` e Windows Test Installer `50737451182` concluíram **success**. O artefato `Moku-Test-Windows-x64-3c46006d031fc1db333a665b718772c8c5d433d3` contém `Moku Test_0.16.0_x64-setup.exe`; SHA-256 `63863c9f65debeeb2e458cd7a0998983256800266bd653c81689c1a7d9528981`.
- O instalador possui identidade Tauri própria (`io.github.MokuProject.Moku.Test`) e diretório backend separado. `TSUNAGU_DATA_DIR` permite direcionar o backend somente a um diretório escolhido.
- Para uma medição representativa, não testar somente o banco vazio: com Moku/Tsunagu normal totalmente encerrados, criar uma cópia offline de todo `%APPDATA%\\Tsunagu` e lançar Moku Test com `TSUNAGU_DATA_DIR` apontando para a cópia. Nunca apontar para o banco original.
- Captura necessária: Backend Log + Session performance measurements pós-`7ba1490`, cobrindo Library, Search, Popular, ficha/Media, capítulos/seeking e About. Correlacionar `Query.about` falho, waits do pool, SQL/DataLoaders e transações SQLite.
- Esta build é de diagnóstico; não representa Setup #19 nem comprova melhora de latência. Não gerar nova build até implementar correções confirmadas e validar a bateria integrada.


## 26. Validação manual pós-instrumentação — feedback de 21/12/2026

O usuário percorreu Popular Right Now, Series Details/Back, busca global por Naruto, resultados, lista de fontes, capítulos, Library e seletor de pastas na build Moku Test 3c46006 com Tsunagu 7ba1490.

### Leitura do feedback

A navegação já parece melhor que a experiência anterior, mas segue lenta e inconsistente. Algumas telas/obras carregam rápido e outras levam aproximadamente 10–20 segundos. As operações parecem acelerar após o app permanecer aberto, então cache frio/quente é uma variável importante. Isso é percepção qualitativa; não afirmar melhoria de throughput nem atribuir a causa ao backend, fonte ou frontend sem os relatórios.

Problemas de desempenho para correlacionar com os novos logs:
- Popular: primeira carga não preenche rapidamente todo o viewport (ultrawide, zoom 125%, aproximadamente 13 cards por linha e três linhas visíveis); as páginas/itens restantes chegam mais tarde.
- Popular → Series Details → Back reinicia a lista, volta ao topo e faz refetch; preservar a lista carregada e o scroll ao retornar.
- Resolução/listagem de capítulos varia muito entre obras (algumas imediatas, outras ~10–20 s); correlacionar Media, Chapters, SyncChapters, loaders, rede e banco.
- Busca global, resultados e imagens ainda demoram; conteúdo adicional só aparece ao rolar. O usuário pede resultados/imagens prontos rapidamente após pesquisar; medir o fluxo completo de paginação, fan-out, cache e capas antes de alterar concorrência.
- Sources e capas demoram; alguns cards ficam minúsculos durante o carregamento e depois voltam ao tamanho final, indicando layout instável a investigar.
- Library e troca de pastas também têm atraso na carga de capas/itens.

Ajustes de produto/UX aprovados para detalhar e implementar:
1. Preservar estado e posição da lista Popular quando o usuário abre Series Details e retorna.
2. Fazer o carregamento inicial de Popular/Search considerar a quantidade de cards realmente visível no viewport e preencher as linhas visíveis rapidamente; projetar a continuação de resultados para não depender de scroll lento. O desejo expresso para Global é que os resultados carreguem de imediato; validar o custo em grandes catálogos antes de adotar carregamento sem limites.
3. Reservar dimensões estáveis para cards/capas enquanto imagens carregam, inclusive em Sources, para não ocorrer encolhimento/expansão temporária.
4. Mostrar total de capítulos nos detalhes e resultados globais, contando todas as entradas disponíveis, inclusive extras e múltiplas versões do mesmo número (não usar distinct por número de capítulo).
5. Mostrar aviso de lacunas apenas quando realmente houver lacunas.
6. Reduzir a severidade visual vermelha de results may be incomplete para um aviso informativo, sem esconder que os resultados podem estar incompletos.
7. Fazer o seletor Add Folder fechar tanto pelo X quanto pelo backdrop e remover o + redundante de New Folder.
8. Usar a ordem definida pelo usuário em Manage Folders em todos os diálogos e ações: Mangá, Manhwa, HQ, Aquelas Crocâncias.
9. Na tela da obra, indicar as pastas em que ela já está salva. Clicar em In Library deve permitir gerenciar associações por pasta, não remover tudo imediatamente; remoções individuais devem pedir confirmação em diálogo próprio e consistente com a UI.

### Evidência ainda necessária antes de corrigir os gargalos

- Nova exportação Session Performance Measurements desta execução via Settings → Performance → Measurements → Copy measurements.
- Backend Log integral desta execução via Copy all. Não usar apenas o botão filtrado de backend performance: precisamos dos eventos de perfil GraphQL/SQLite completos.
- Não pedir history.json por enquanto. Não limpar medições/logs antes da cópia.
- Após receber os dois relatórios, correlacionar latências com graphql_operation_perf, graphql_field_perf, graphql_loader_perf, library_sql_perf, métricas de pool/SQLite, cover_candidate_perf e eventos de rede/capas. Comparar cache frio/quente.
- Só então escolher correções com base em gargalos confirmados. Separar correções frontend/UX de gargalos backend e validar regressões.
- Sem Setup #19 até haver implementação de correções confirmadas e CI/validação apropriados.


## 27. Segundo feedback Moku Test — Home, navegação, scrollbars e verificação de fontes (21/12/2026)

O usuário fechou o Moku Test acidentalmente antes de exportar a sessão anterior. Os próximos Backend Log e Session Performance Measurements serão uma nova sessão; não misturar com a anterior. O usuário informou que enviará ambos na próxima mensagem; não pedir history.json.

### Home
- Screenshot: Recent Activity aparece espremido na parte superior, enquanto o heatmap Activity ocupa a maior parte da altura disponível. O usuário gosta do heatmap estilo GitHub, mas quer reduzir sua área/padding/densidade para liberar espaço para Recent Activity sem remover dados ou perder legibilidade.
- Solicita opção em Settings/General/Home para manter o formato atual de Recent Activity e oferecer um modo alternativo compacto/horizontal, mostrando título da obra e metadados como momento da leitura lado a lado. A transcrição não distingue com certeza entre carrossel/faixa horizontal e linhas compactas com colunas; pedir/usar referência visual antes de implementar o novo formato.
- Preservar o heatmap e melhorar proporção entre as seções.

### Navegação e controles do leitor
- Foi relatado que um controle de seleção/jump de página dentro de uma obra seleciona a página seguinte à solicitada: ao pedir 16, abre 17. O controle exato e a interação precisam ser reproduzidos, porque a transcrição por voz não identifica com precisão o componente.
- Também foram mencionados problemas na barra de busca/controle da obra durante esse fluxo; sem detalhamento suficiente ainda para especificar a correção.
- Reforçar persistência de contexto/scroll ao usar Back: retornar à exata posição anterior e não refazer carregamentos já concluídos. Aplicar à Library, Popular, busca global, pesquisa por fonte e tags, correlacionando com o caso Popular → Series Details → Back já registrado.

### Scrollbars/posição em listas
- O usuário pede scrollbar/indicador visível de posição e quantidade restante nas áreas de busca global, Popular Right Now, lista de extensões, resultados por fonte e tags.
- Verificar também Recent e Downloads, mas o usuário não tinha downloads e não conseguiu avaliar. Library já tem scrollbar e é referência.
- Não basta a área permitir scroll: deve ficar perceptível onde está e quanto conteúdo existe/quanto falta.

### Busca por fonte e tags
- Pesquisa por fonte pode levar muito tempo ou retornar zero; outra fonte que o usuário considera funcional respondeu rápido, porém trouxe poucos resultados. Não presumir que a primeira fonte está quebrada sem distinguir erros, rate limits, challenges, zero real e paginação.
- Tags foram rápidas e funcionaram muito bem nesta sessão.
- Global ainda carrega resultados adicionais somente ao rolar. Melhorar a disponibilidade inicial de resultados/capas e o indicador de progresso/lista, respeitando limites de concorrência.

### Health check de extensões — orientar o usuário
- Existe UI pronta em Extensions: ícone circular de check no cabeçalho abre Extension Health; Check all verifica extensões instaladas e habilitadas ou o botão circular em cada linha verifica uma fonte individual.
- A verificação chama latestUpdates(id, 1) quando disponível; senão popularManga(id, 1). Guarda OK/erro, contagem de resultados, timestamp e detalhes sanitizados. O scan em lote usa no máximo dois workers.
- Isso é um teste de conectividade/endpoint básico, não certifica pesquisa, capítulos e todas as categorias. Orientar o usuário a usar o painel antes de remover extensões, mas analisar falhas transitórias com contexto.

### Próxima captura
- Coletar na próxima sessão nova os dois artefatos: Session Performance Measurements e Backend Log integral. Não solicitar history.json, não limpar antes de copiar.
- Ainda não há dados para atribuir as novas latências a backend, cache, fontes ou UI. Correlacionar a próxima amostra e separar otimizações de desempenho de correções visuais/funcionais.


## 28. Diagnóstico da captura 21/12/2026 03:54 BRT — Library, Extensions e Popular

### Measurement report recebido

JSON válido, schemaVersion 1, 551 requests, 76 failures (13,8%). Principais agregados:
- Library: 6 requests, avg 37,4 s, max 60,3 s, last 36,4 s, 0 falhas.
- Search: 194 requests, 56 falhas (28,9%), avg 2,63 s, max 36,7 s.
- PopularManga: 192 requests, 20 falhas (10,4%), avg 3,06 s, max 71,0 s.
- Media max 1,98 s; Chapters max 729 ms; SyncChapters max 1,05 s; series.chapter_inventory ~636 ms. A captura não explica a sensação de 10–20 s ao abrir algumas obras nesses endpoints; verificar outros requests e tempo de UI com log completo.
- About: 1 chamada, 3,3 ms, sucesso (a falha anterior não reproduziu aqui).
- library.load.primary ~36,44 s, enquanto auxiliary ~48 ms, folders ~44 ms e orphaned downloads ~48 ms.
- extensions.library_counts ~60,31 s.

### Contadores da extensão — diagnóstico de código

Code review na branch work/windows-desktop:
- Extensions.svelte chama tsunagu.library() para toda a biblioteca ao carregar a página; libCountByPkg é preenchido apenas depois da Promise terminar.
- tsunagu.library() chama allLibraryPages (páginas de até 500 entradas, até obter todas as páginas) e seleciona muitos campos/relacionamentos, não apenas fonte e ID.
- ExtensionLibrary.svelte repete consulta paginada tsunagu.library() mais tsunagu.installedExtensions() para abrir o acervo de uma extensão.
- A combinação de query medida em 60,3 s com a dependência da contagem nessa Promise explica por que os números chegam muito tarde e por que abrir um catálogo pode disparar fetch duplicado. A coincidência de o contador aparecer após abrir uma extensão não prova que a ação o atualizou diretamente.
- Não relacionar isso a instalação sobreposta nem suspeitar de dados apagados. Planejar compartilhamento/caching do estado da biblioteca ou endpoint agregado leve por extensão; garantir invalidação após modificações e não deixar contagens incorretas.

### Popular/Search — gargalos confirmados

- Popular first page: 85,6 s parcial; Lycan Toons 71,0 s (empty), Manga Stop 34,4 s (empty), Niadd 30,2 s (empty). Alguns fornecedores rápidos retornaram antes. Investigar como a primeira página aguarda as fontes lentas e como entrega resultados parciais ao usuário. Não desinstalar fontes com status empty sem verificar error code/contexto.
- Search 56/194 falhas; PopularManga 20/192. Amostra retained de falhas inclui ABORTED, INTERNAL, SOURCE_UNAVAILABLE, SOURCE_NOT_FOUND e SOURCE_NETWORK. Separar cancelamentos obsoletos de falha real.
- Busca por fonte tem amostras lentas/canceladas; verificar individualmente com logs do backend.

### Backend log

O usuário forneceu trecho parcial: startup Tsunagu 03:43:40 BRT, API pronta em ~0,4 s, sandbox pronta em 6,9 s e 74 extensões reloaded em 15,36 s (74/74 success; load_extensions ~6,30 s, persist_variants ~2,14 s). Repo Keiyoushi index parse failure após sync parcial em 352 ms. Um cover candidate de media id 87 falhou após 270 ms e desencadeou Cloudflare challenge/FlareSolverr; não generalizar de um caso. Algumas rotas GraphQL 200 duraram 23–24 s.
O trecho termina 03:46:39, mas a medição tem samples até 03:53:35 e não há graphql_operation_perf/graphql_field_perf/graphql_loader_perf visíveis. Pedir Backend Log integral via Copy all. Não pedir history.json.

### Ações próximas

1. Receber Backend Log completo da mesma execução.
2. Investigar fields/loaders/SQL do Library nas chamadas lentas e impacto do tamanho da query/paginação.
3. Reusar estado/caches de Library nas telas Extensions e ExtensionLibrary e considerar agregação SQL leve de contagens por extension/package; manter consistência após mutações.
4. Investigar a latência da primeira página Popular quando fontes muito lentas retornam empty; estratégia progressive partial, timeouts por fonte e preservação de results já carregados, sem paralelismo ilimitado.
5. Investigar Search source errors e cancellations com o Backend Log integral.
6. Não criar Setup #19 até implementação e validação/medição comparável.


## 29. Handoff para próxima conversa e varredura de 494 variantes de fonte (21/12/2026)

### Pendência única a solicitar na próxima conversa

Pedir somente o Backend Log integral (Copy all) da execução correspondente ao Measurement JSON gerado em 2026-12-21T06:54:03.028Z (03:54 BRT). O trecho já recebido começa às 03:43:40 e termina às 03:46:39; não cobre as medições até aproximadamente 03:53:35 e não contém todos os eventos GraphQL de operação/campo/DataLoader necessários. Não pedir outra cópia do Measurement JSON e não pedir history.json.

Ao receber o log integral: analisar, cruzar com JSON existente, documentar as conclusões, e substituir/remover a pendência ativa deste handoff por um registo de concluído. Não continuar pedindo o mesmo arquivo.

### Health Check com 494 entradas — resultado recebido em 21/12/2026

O usuário enviou o relatório de Extension Health em 21/12/2026. Foram identificadas 41 linhas INTERNAL em quatro pacotes: Comic Fury (14 variantes), Kagane (18), OniSaga (8) e ToonLivre (1). As demais entradas coladas responderam, inclusive algumas com 0 results. Não pedir novamente o relatório nem screenshots do que já foi fornecido. O painel ainda não tem função de exportação de relatório; considerar adicionar Copy/Export report para facilitar auditoria numa próxima melhoria.

Code review:
- scanInstalledExtensionHealth() é chamado pelo botão Check all; a varredura não é autoexecutada em cada pesquisa.
- A lista é installedExts.filter(installed && enabled), que pode conter centenas de variantes de fonte/idioma por pacote. Cada entrada faz latestUpdates(id,1) ou popularManga(id,1), e o resultado persiste em settings.extensionHealth.
- A concorrência da varredura é no máximo 2 workers. É uma execução manual, com até uma chamada de teste por variante; pode demorar e pode ser parada pelo botão Stop. status empty não comprova fonte quebrada.
- Fluxo normal de Search usa allSources filtrado por enabledExtensionLangs e disabledSearchSourceIds. Popular também usa disabledPopularSourceIds. Defaults atuais de enabledExtensionLangs são [all, en, pt-br]; o literal all é variante multilíngue independente, não wildcard de todos os idiomas. Portanto, 494 testes no Health Check não significam 494 fontes chamadas a cada pesquisa. Ainda é necessário verificar a configuração efetiva e quantos sources ficam no pool ativo.
- O log de startup informa 74 extensões instaladas; o Health Check expande essas bases em variantes/IDs por sourceId/idioma. Portanto 494 entradas não são 494 JARs independentes.
- Investigar preocupação do usuário com uso de todos os idiomas em pesquisas normais; não sugerir desinstalar fontes ou alterar idioma sem entender sua preferência.

### Sequência de continuação
1. Receber somente o Backend Log integral indicado acima; o Health Check já foi enviado e analisado.
2. Correlacionar o pool ativo Search/Popular com enabledExtensionLangs e as variantes realmente instaladas, sem assumir que a busca consulta todas as 494.
3. Correlacionar os 41 INTERNAL com o log Kotlin do intervalo 03:58–04:13; não recomendar uninstall em massa.
4. Prosseguir com correções confirmadas. Não criar Setup #19 até correções relevantes, CI e validação comparável.

## 30. Consulta leve e snapshot compartilhado para as telas de Extensões (21/12/2026)

### Diagnóstico confirmado por medição e revisão de código

- `extensions.library_counts` ficou em aproximadamente 60,3 s no Moku Test #18.
- `Extensions.svelte` obtinha a biblioteca inteira por `tsunagu.library()` para agrupar contagens por pacote; `ExtensionLibrary.svelte` fazia outra leitura completa ao abrir uma extensão.
- A query completa `LIST_ITEM_FIELDS` seleciona muitos campos não utilizados nas telas de Extensões e ativa resolvers adicionais.
- Ainda não existe evidência suficiente para atribuir toda a demora ao SQL raiz da Biblioteca. O Backend Log recebido permanece parcial; falta Copy all da mesma sessão.

### Correção aplicada

- `080fa137`: novo `tsunagu.extensionLibrary()` com seleção GraphQL enxuta (`id`, `title`, `contentType`, `thumbnailUrl`, `unreadCount`, `downloadedCount`, `source { id displayName }`). A query `tsunagu.library()` usada pela Biblioteca principal não foi modificada.
- `Extensions.svelte` e `ExtensionLibrary.svelte` compartilham uma requisição/snapshot curto por servidor (TTL 5 s), incluindo coalescência de requests em andamento. O cache não reutiliza dados de outro servidor e falhas são removidas para permitir retry.
- Importação, renomeação e exclusão de mídia local invalidam o snapshot. A antiga resolução repetida de `sourceId -> packageName` foi trocada por `Map`.
- `719c96e`: o cache puro foi separado do adaptador Tsunagu porque os testes Node, ao importar o barrel de produção, tentavam resolver um módulo interno sem extensão. O módulo de integração continua separado e os testes exercitam a fábrica pura.
- `5ff236b`: adicionada a constante `SNAPSHOT_TTL_MS` ao módulo puro depois de o typecheck detectar a referência ausente.

### Testes e Actions

- Os testes unitários adicionados cobrem: readers simultâneos compartilham uma única request; TTL e isolamento por servidor; falha permite nova tentativa; request invalidada não sobrescreve o snapshot atualizado.
- O primeiro CI após o commit funcional falhou na nova suíte por import indireto do adapter (`ERR_MODULE_NOT_FOUND` de `tsunagu/meta`); corrigido em `719c96e`.
- O segundo CI falhou em Svelte/TypeScript por `SNAPSHOT_TTL_MS` não definido no módulo puro; corrigido em `5ff236b`.
- Estado do Action no momento desta atualização: completed/success; Svelte/TS=success; i18n=success; testes=success; build=success.

### Limites / próximos passos

- Não afirmar que o gargalo raiz da Biblioteca está resolvido. A query reduz campos e leitura duplicada nas telas de Extensões, mas a consulta principal pode continuar limitada por SQL, loaders ou contenção SQLite.
- Após CI verde, medir novamente `extensions.library_counts` e `ExtensionLibrary` com sessão fria/quente. Verificar que contagens e agrupamentos permanecem iguais.
- O usuário informou que o trecho de Backend Log enviado é o material que tem; não solicitar novamente o Copy all integral da sessão 03:54 BRT. Não pedir o Measurement JSON nem o Health Check novamente.
- O relatório Health Check de 494 variantes já foi recebido e analisado na seção 31; não interpretar status `empty` como fonte quebrada.
- Não gerar Setup #19 até implementar um conjunto coerente, validar CI e comparar medições equivalentes.

## 31. Análise do Backend Log parcial e Source Health — 21/12/2026

### Backend Log — o que foi confirmado

- O usuário colou a parte do Backend Log entre 03:43:40.312 e 03:46:39.337 BRT. O Source Health foi verificado depois, entre 03:58:41 e 04:13:01; as chamadas e falhas do health check não estão neste trecho.
- Startup: 74 bases de extensão instaladas, todas 74 carregadas com sucesso; sandbox ensure 6.927 ms; load batch 6.298 ms; persistência de variantes 2.135 ms; startup total 15.363 ms. Portanto 494 itens de Health são variantes, não 494 JARs independentes.
- Keiyoushi fetch_indexes durou 352 ms e ficou partial com `mismatching end group marker` ao tentar interpretar `index.json` como protobuf. `repo.json` do upstream aponta `index_v2` para `index.pb` (https://github.com/keiyoushi/extensions/blob/repo/repo.json). `FetchIndexContext` tenta descoberta automática, mas o log não prova se o `repo.json` não foi obtido/decodificado ou se o `index.pb` falhou e houve fallback; a mensagem de fallback pode não aparecer por o trecho ser parcial. Próximo passo: instrumentar separadamente fetch/status/parse do `repo.json`, URL de `index_v2`, resultado do `index.pb` e motivo do fallback; não alterar a URL guardada do usuário sem decisão explícita.
- Duas respostas HTTP POST /api/graphql duraram ~24.184 s e ~23.135 s; houve outra de ~3.919 s. O access log não identifica a operação. Measurement JSON já recebido aponta Library primária ~36.4 s média, operação Library ~37.4 s média / ~60.3 s máximo e Popular inicial ~85.6 s parcial. Correlacionar com `graphql_operation_perf`, `graphql_loader_perf` e `library_sql_perf`; não atribuir esses POSTs isolados à Library.
- `cover_candidate_perf` para media_id 87 falhou em 270 ms e o sandbox encontrou desafio Cloudflare em cdn1.love4awalk.xyz, tentando FlareSolverr. Sintoma localizado; não explica, por si só, os POSTs de mais de 20 segundos.

### Source Health — 41 falhas INTERNAL em quatro pacotes

- Relatório recebido; não solicitar de novo. Linhas INTERNAL contadas: Comic Fury 14; Kagane 18; OniSaga 8; ToonLivre 1. Os outros registros colados responderam, vários com zero itens.
- `Responding · 0 results` significa que a chamada respondeu sem resultados. Isso não é uma falha e não é motivo de remoção.
- O health check percorre todas as variantes instaladas e habilitadas, com até dois workers, chamando `latestUpdates(id,1)` ou `popularManga(id,1)` conforme `supportsLatest`. Search e Popular normais usam um pool diferente, filtrado por idiomas habilitados e listas de exclusão; `all` não é wildcard. Não assumir que as 494 variantes são consultadas em cada pesquisa.
- `INTERNAL` é erro não classificado; a causa real deve estar nos logs `extension call failed` do sandbox. O trecho fornecido termina cerca de 12 minutos antes do primeiro health check e não contém os detalhes Kotlin necessários.
- Recomendações: não remover em massa. Kagane é o primeiro candidato apenas se não for usado, por ter 18 variantes falhando e histórico upstream de mudança de domínio/backend (https://github.com/keiyoushi/extensions-source/issues/19936). ToonLivre também é fonte historicamente frágil, mas foi restaurada upstream em novembro após regressão do site/CAPTCHA (https://github.com/keiyoushi/extensions-source/issues/20333); manter se for usada. Comic Fury e OniSaga: sem causa suficiente, manter se forem úteis até correlacionar logs.
- O badge linked works não aparece nas quatro entradas com erro; o painel só o mostra quando libraryCounts > 0, o que sugere zero vínculos contabilizados, mas confirmar na Biblioteca antes de qualquer uninstall.
- O uninstall do Tsunagu altera `installed`, `jar_path` e dados da versão instalada e remove o JAR/APK/JS em cache, mas não remove linhas da Biblioteca nem `media_sources`. Não executar sem escolha explícita; obras ainda podem ficar sem aquela fonte disponível.

### Próximo passo

- Não solicitar novamente Copy all integral/continuação da sessão anterior; o usuário já informou que o trecho fornecido é o material disponível. Measurement JSON e Source Health já recebidos.
- A causa específica dos 41 erros INTERNAL segue indeterminada porque as linhas Kotlin do Health Check não estão no trecho. Não atribuir falha definitiva nem desinstalar fontes automaticamente por esse diagnóstico.
- A instrumentação `repo.json/index_v2` foi implementada no Tsunagu no commit `725417b`; conferir o CI e ler a mensagem mais específica na próxima execução normal. Não alterar URL configurada do usuário.
- Correlacionar futuras medições de Library/Popular com GraphQL/SQL sem atribuir POSTs pelo tempo apenas.
- Não gerar Setup #19 antes de correções relevantes, CI verde e medição comparável.


## 32. Instrumentação de repositórios, barras visíveis e fan-out de Popular (21/12/2026)

### Tsunagu — diagnóstico do `index_v2`

- Commit `725417b4057652b1b278efbdb071eec52b71bf7d`: `indexV2URL` agora expõe falhas de fetch/status/JSON/campo ausente, e o caller registra o motivo antes de usar o índice original.
- O fallback legado permanece inalterado; a configuração/URL salva do usuário não é reescrita.
- Foram adicionados testes de HTTP 503, JSON inválido, ausência de `index_v2` e fallback preservado. CI `50753909234`: completed/success, com sandbox Gradle, backend build/vet/test e cross-compile aprovados.

### Moku — scrollbars

- Commit `9be22c4952c87441a75c7a0620b80849519bcfda`: removeu o comportamento global que tornava todas as barras transparentes e aplica os mesmos tokens visuais já usados na Biblioteca.
- CI run `50754152481`: completed/success (Svelte/TypeScript, i18n, testes unitários e build de produção).
- Validar visualmente no Windows as áreas indicadas pelo usuário: busca global/Popular, resultados por fonte, Tags, Extensions, Recent e Downloads.

### Moku — Popular

- Commits `8972f20a8142bff57bc88690ebaedaa3586fc34d` e `30a6e323f70472e31d98e520c75af2bbb6b6d709`.
- O fan-out não espera mais a conclusão de cada grupo sequencial de quatro fontes para iniciar o próximo. Um worker pool único percorre as até 20 fontes com o limite anterior de quatro chamadas simultâneas.
- Uma fonte que termina pode publicar seu primeiro resultado, sem deixar que ela consuma sozinha todos os slots visíveis; os itens restantes entram em round-robin ao fim do lote. Mantidos cursores/checkpoints por fonte, deduplicação, cancelamento e limite de concorrência.
- Teste unitário adicionado para publicação progressiva do primeiro item de cada fonte concluída. CI do HEAD final `30a6e32` no run `50754822930`: completed/success. O run do commit intermediário foi cancelado pela atualização subsequente, não sendo falha final.

### Limites e sequência

- O Backend Log disponível para o Source Health é parcial e o usuário informou que não tem outro segmento. Não voltar a pedir o mesmo Copy all. As causas Kotlin dos 41 erros `INTERNAL` permanecem indeterminadas.
- Não gerar Setup #19. CI dos HEADs funcionais está verde; permanecem teste integrado no Windows e medição comparável do Popular/Library antes de distribuir um novo instalador.

## 33. Biblioteca — combinar as três leituras de downloadFolderPath (21/12/2026)

- Tsunagu commit 0fc7d97c242dc506a9a4eaba99171f8cf4ff9fe1: novo SQLC query AnyDownloadedPathByMediaIDs resolve manga/novel/anime numa só consulta em vez de três queries seriais no DataLoader.
- Preservada a precedência manga > novel > anime, ordenação chapter/page dentro de cada tipo e conversão do caminho para pasta (ZIP manga incluído). O campo GraphQL e o menu Abrir no gerenciador de arquivos continuam disponíveis.
- Teste de integração novo em backend/internal/api/graph/download_folder_path_test.go cobre prioridade e ausência de caminho. Nenhuma alteração de schema/migration nem dados foi feita.
- CI push 50756440879 e PR 50756448464 concluíram com success no commit 0fc7d97c242dc506a9a4eaba99171f8cf4ff9fe1; backend build/vet/test, cross-compile e sandbox gradle test passaram.
- Não há medição integrada Windows após a mudança. Não dizer que o gargalo de Library foi resolvido; medir o loader novo e as três fases library_sql_perf na próxima validação.


## 34. Novel PT-BR opcional e retirada de anime do fork (21/12/2026)

- O usuário usa Moku principalmente para manga, manhwa, HQ e comics. A preferência é preservar esse fluxo como prioridade.
- O usuário não usa e não pretende usar anime; autorizou retirar anime do fork. A retirada deve cobrir experiência de produto (UI, descoberta/instalação e player), mas primeiro mapear dependências. Não apagar/migrar dados de anime já existentes sem necessidade; manter compatibilidade de backend/sync quando for a alternativa segura.
- Novels não devem ser removidas. O catálogo oficial LNReader tem seis plugins com idioma Português identificados no manifesto de 21/12/2026: Blog do Amon Novels, Illusia, Tsundoku Traduções, Novel Mania, Central Novel e BL Novels. O usuário quer testar fontes PT-BR; o catálogo marca `Português` de forma genérica.
- Priorizar testes de integração reais com Blog do Amon, Illusia e Tsundoku. Central Novel e Novel Mania precisam confirmar conectividade; BL Novels pede leitura direta no site e não deve ser primeira recomendação via terceiros.
- O repo Keiyoushi que o usuário já usa é suficiente para manga e demais quadrinhos; 165 pacotes no índice analisado incluíam pelo menos uma fonte PT-BR. Não procurar nele extensões de novel.
- Manter adição do manifesto LNReader oficial como opção separada; não adicionar repositórios terceiros sem validação.
- Essa decisão ainda é de escopo, não a remoção de anime em código. Abrir alteração separada com auditoria de todas as referências e testes; não gerar Setup isolado.


## 35. Desativar anime da experiência do fork preservando legado (21/12/2026)

- Moku commits `a3e00df5145cc22eb70d38e79727471a561fdfe0`, `5e2557a59890355a77537e0d1ebfc3ae07ca4ecf` e `2f68e017c6172f2c4712adb2facbdeb8fbdf134c` ocultam fontes anime do gerenciador e da busca, removem player e aba Player das configurações, retiram conteúdo Aniyomi do README e tiram ANIME dos filtros visíveis. Títulos legados ANIME mostram aviso no visualizador.
- ContentTypeFilter continua incluindo literal ANIME apenas para compatibilidade tipada com dados antigos; preferências com filtro ANIME são migradas para `all`. ANIME não retorna à sidebar.
- Não houve remoção de dados, migrations, backend/sync, tipos GraphQL nem conteúdos legados. Arquivos do player e helpers permanecem no repositório desativados/não importados; não chamar isso de exclusão completa de código.
- CI run 50759648296 para HEAD 5e2557a falhou nos diagnostics com um erro de literal ANIME no tipo da Sidebar; corrigido no commit 2f68e01. Run 50760025121 para o HEAD corrigido ainda precisava resultado final na hora do registro. Não gerar Setup até todos os checks ficarem verdes.
- Novels permanecem como recurso opcional: o usuário vai testar LNReader em português. A prioridade de produto continua manga/manhwa/HQ/comics.

## 36. Diagnóstico e correção de fontes LNReader em Português (21/12/2026)

- Sintoma: fontes Blog do Amon, Illusia, Tsundoku e BL Novels instaladas, mas `0 sources for this language`, Popular Now vazio e busca global sem resultados.
- Causa de descoberta confirmada: o catálogo LNReader marca o idioma como `Português`; Moku `canonicalLang` não reconhecia o rótulo, convertia para `português`, e o filtro global só permite `all`, `en`, `pt-br`. As fontes eram filtradas antes de chegar às tabs de Search/Source.
- Moku commit `886205a9a90125042196b8919ce47d4db1cdcfaa`: mapeia `Português` e `portugues` para `pt-br` em `src/lib/core/lang.ts`; teste de regressão incluído em `sourceParticipation.test.ts`.
- Tsunagu commit `d95ad7bc38709a35bc4dfc95daae0df67e543e4e`: `novelToParsedExtensions` usa `normalizeLang`, mapeando `Português` para `pt-br`; teste em `backend/internal/repository/client_test.go`.
- `responding 0 results` de Source Health não testa busca por termo: ele chama Popular ou Latest; em Novel o bridge direciona Popular para `popularNovels`. Zero itens na listagem não é, sozinho, sinal de erro de rede nem de `searchNovels` quebrado.
- Quatro scripts instalados pelo usuário exportam os métodos necessários (`popularNovels`, `searchNovels`, `parseNovel`, `parseChapter`); isso só comprova conformidade de métodos, não o funcionamento remoto/end-to-end.
- Foi considerada e removida tentativa de definir `SANDBOX_ENABLE_NOVEL` em `src-tauri/src/backend.rs`: o Go configura a JVM por `SupervisedConfig.NovelEnabled`, com valor padrão `true`, e sobrescreve a variável herdada. Não reaplicar sem alterar o caminho correto de configuração.
- CI Moku `50762496204` e Tsunagu `50762075631` em andamento no momento do registro. Confirmar antes do Setup.
- Próximo teste depois da build: reiniciar Moku; confirmar que as fontes surgem como PT-BR; executar Popular, busca global e busca na fonte individual; abrir um título e capítulo. Se ainda não carregar, verificar `novel_enabled` efetivo e logs do sandbox; não apagar dados/desinstalar extensões.
- Prioridade segue manga, manhwa, HQ e comics; novels ficam para teste opcional em português; anime continua desativado na experiência.

## 37. Continuação: pesquisa Novel e estado real de CI (21/12/2026)

- Revisão do caminho global: Moku KeywordTab chama `tsunagu.search` por fonte visível; GraphQL Tsunagu chama `Client.Search`; `ExtensionServiceImpl.search` despacha `NovelPlugin` para `searchNovels`. O filtro global por conteúdo/idioma ocorre antes disso. `canonicalLang` agora aceita o label LNReader `Português` como `pt-br`.
- Popular, detalhes e capítulos também têm rotas de Novel (`popularNovels`, `parseNovel`, `parseChapter`). Nenhum segundo filtro que exclua Novel foi encontrado no fluxo de busca.
- `responding 0 results` é Source Health fazendo Popular para plugins Novel, não uma pesquisa por nome. Uma lista Popular vazia não comprova falha de `searchNovels`.
- Sites verificados em 21/12/2026: Blog do Amon ativo e com capítulos recentes em 20/12/2026; Tsundoku acessível e lista novels no catálogo; BL Novels ativo, mas solicita leitura no site oficial e evita aplicativos terceiros; Illusia não acessível pela ferramenta web (inconclusivo). URLs no PROJECT_CONTEXT.md, seção 40.
- Moku CI run `50762496204` passou em todos os passos frontend (Svelte/TypeScript, traduções, unit tests, build). Tsunagu runs `50762075631` push e `50762081670` PR terminaram `success` em todos os jobs e steps, incluindo `gradle test`, `build / vet / test` e `cross-compile`; a consulta posterior confirmou os dois workflows concluídos.
- PR Tsunagu #1 segue open/draft e não deve ser mesclado.
- O workflow Windows do Moku foi atualizado no commit `73dfed06f39d3af6e9e158e96fabfcaa8f52ffa0` para pin do Tsunagu validado `d95ad7bc38709a35bc4dfc95daae0df67e543e4e`. Windows Test Installer run `50764730418` e Moku Desktop Validation `50764730463` terminaram success. Artifact `17423107506` contém o Setup `Moku Test_0.16.0_x64-setup.exe` (124.933.250 bytes; SHA-256 `288fad6a44d291ca5f96c3bc8f8875ae04e4f94092f9eed749dd4f141fc54db1`) e expira em 04/01/2027 09:10 UTC. Build usa identifier `io.github.MokuProject.Moku.Test` e banco em `app_config_dir()` separado da instalação regular. Falta o usuário testar a descoberta de fontes PT-BR, Popular, busca global/individual, detalhes e leitura; não declarar validação end-to-end ainda. Preservar as quatro extensões e todos os dados.

## 38. Primeiro start do servidor no Moku Test (21/12/2026)

- O log do usuário mostra o processo Go do Tsunagu executado, os caminhos de configuração/dados impressos, mas não apresenta `TSUNAGU_READY`, log de listener ou erro explícito. O executável existe e iniciou; a fase exata ainda não está provada.
- Hipótese principal: o launcher Moku tinha timeout de 20 segundos para Ready, que pode ser insuficiente na primeira inicialização do banco SQLite vazio e aplicação das migrações, especialmente em HDD/antivírus. Alta plausibilidade, ainda não confirmada sem o PID e log completo.
- Moku commit `548dd92e928bfe083657470e4a175b12af1b7558` aumenta o limite para 120 segundos. Tsunagu commits `4de3b299f582532978571a9576227b3071987539` e `4c4631665083db1eb806db9b0fa34c9443a9fe49` adicionam marcadores por migração e fases da inicialização. CI Tsunagu push `50774945239` e PR `50774948521` concluíram com sucesso; Moku Windows Test Installer run `50774983596` também concluiu com sucesso (artifact `17426438471`, expirando em 04/01/2027 10:06:35 UTC). O artefato de diagnóstico não deve ser redistribuído enquanto as regressões P0 reportadas na seção 40 permanecerem abertas.
- Workflow Windows usa Tsunagu commit `4c4631665083db1eb806db9b0fa34c9443a9fe49`. CI Tsunagu push/PR e CI/build Moku estão em execução; não distribuir outro instalador até validar todos os resultados e o artefato.
- Próxima prova: verificar no novo `tsunagu.log` o último marcador de startup, junto do PID e listener local. Preservar totalmente a instalação normal e seus dados; Moku Test continua isolado.

## 39. Continuação: segundo log avança até Moku Sync (21/12/2026)

- Segunda execução do Tsunagu (PID `6088`) iniciou em 06:52:24.201. Em 06:52:41.027, aos ~16,8s, registrou `ClaimNextQueuedDownload` do SQLite; em 06:52:41.129, aos ~16,9s, anunciou o listener de Moku Sync na porta 6008; em 06:52:43.414, aos ~19,2s, concluiu `project_pending` em 122 ms.
- Isso demonstra que o processo avançou para trabalho real do servidor, quase no limite de Ready de 20s usado pelo Moku original. Reforça a hipótese de cold start acima de 20s, mas não prova que tenha sido encerrado nem que tenha sinalizado Ready/aberto HTTP 6007.
- A mudança de timeout para 120s + marcadores de startup e migração está em CI; o novo Setup deve compilar Tsunagu `4c4631665083db1eb806db9b0fa34c9443a9fe49`.

## 40. Regressões críticas de leitor/capas e lentidão após build com novels (21/12/2026)

### Relato pós-instalação
O usuário confirmou que as fontes/obras de novels passaram a aparecer/carregar após a correção de idiomas LNReader. Na mesma sessão reportou:
1. P0 — Capas associadas incorretamente: obras na biblioteca mostram capas de outras obras ou capas diferentes das originais, aparentando alteração/substituição após a atualização. Preservar overrides, URLs e metadados existentes; não executar limpeza nem relink automático.
2. P0 — Leitor quebrado: capítulos são pulados/avançam indevidamente; abrir capítulo 1 pode carregar outro conteúdo; páginas não carregam, aparecem fora de ordem ou misturadas. Leitura considerada inutilizável.
3. P1 — Popular Right Now: conteúdo e capas continuam surgindo um por um e muito lentamente, apesar do worker pool/publicação progressiva já incorporados. Medir primeira resposta, primeiro item, primeira capa e preenchimento do viewport.
4. P1 — Ficha: status, inventário/lista de capítulos e informações da obra continuam demorando.
5. Biblioteca: há percepção de melhora parcial na primeira carga das capas, mas agora existe regressão de integridade visual.

### Funcionalidades solicitadas, ainda a auditar
- Ao indicar que uma obra já pertence à biblioteca, mostrar em quais pastas ela está e permitir adicionar a outras pastas sem duplicar a obra.
- Ao acionar novamente a membership de uma obra já salva, pedir confirmação inequívoca para remover; Sim/Remover efetiva, Não/Cancelar não muda absolutamente nada.
- O editor de capa deve pesquisar globalmente títulos/resultados (fluxo semelhante a Migration Search), permitir escolher qualquer resultado e aplicar apenas a imagem como override; não pode substituir a identidade da obra, fonte, capítulos ou metadados.
- Fazer auditoria completa do backlog preservado no arquivo de archive e registrar por item se está implementado, parcial, pendente ou sem validação prática.

### Inspeção preliminar
- O commit Moku 886205a normaliza labels LNReader Português/portugues para pt-br; Tsunagu d95ad7b normaliza o idioma no parser do catálogo. Não há, nesse diff, alterações no algoritmo de leitura de páginas nem gravação automática de capas. Essa observação não exclui interação indireta com o conteúdo/IDs retornados pelo plugin ou regressões introduzidas por commits integrados anteriores.
- O CoverPickerPanel.svelte existente oferece capa da própria fonte, imagens de obras já na biblioteca (IDs vinculados e fuzzy match) e candidatos AniList/fonte; não oferece busca global de obras. Logo, o recurso de busca global para selecionar capa ainda está pendente.
- NovelReader.svelte agrega segmentos de capítulos próximos ao fim e sincroniza o capítulo ativo conforme a rolagem. Auditar IDs, ordenação/normalização do capítulo e respostas parseChapter do bridge LNReader; não declarar esse comportamento a causa até reproduzir.
- O toggle/confirm de membership precisa ser comparado ao pedido antigo e ao fluxo atual de Source Search, Library e Series Detail, para evitar implementar uma duplicação ou um comportamento diferente do esperado.

### Diagnóstico solicitado
- Receber o Session Performance/diagnostic JSON e o Backend Log da mesma sessão do Moku Test, gerados depois de reproduzir Popular, abertura de uma ficha e um capítulo que pule conteúdo. São evidências complementares.
- Juntar, se possível, fonte/nome da obra/tipo (MANGA ou NOVEL)/capítulo escolhido e um vídeo curto do salto, mais screenshots de exemplos de capas trocadas.
- Não limpar cache, restaurar backup, reinstalar, apagar extensões/dados, substituir overrides ou executar re-associação automática antes de capturar as evidências.
- Não gerar novo Setup enquanto os P0 estiverem abertos. Corrigir e testar leitores e identidade de capas primeiro; depois medir Popular/ficha com a mesma metodologia de baseline e fazer a auditoria do backlog antes da próxima distribuição.

## 41. Retorno do teste isolado e otimização do Popular/prévia (21/12/2026)

### Resultado manual
- A Biblioteca abriu normalmente e as capas estavam corretas nas obras verificadas. A troca de capas relatada na seção 40 não se repetiu nesta sessão; manter observação, sem declarar correção universal.
- O usuário abriu capítulos e conseguiu ler normalmente nas obras testadas. Uma obra isolada demorou, mas a lentidão não se repetiu ao abrir outras. Não há evidência suficiente para declarar resolvidos todos os sintomas anteriores do leitor.
- Popular Now continua sendo o principal gargalo perceptível: os cards/capas vão aparecendo gradualmente; depois de esperar, a primeira fileira e parte da segunda estavam disponíveis, enquanto a terceira ainda não tinha carregado. Abrir a prévia/detalhes de uma obra também demora, mesmo sem navegar à página completa.
- O relato não veio acompanhado de Session Performance JSON/Backend Log; não inventar tempos nem identificar causa de rede/servidor sem essas evidências.
- O usuário considera o comportamento atual de Novel satisfatório e não quer priorizar esse fluxo agora. Prioridade: manga, manhwa, HQ e comics.

### Correção de carregamento no frontend
- Moku commit `c3340c4d7c412eaa2808b4fa4ac986625a627d75` altera `popularPagination.ts`, `popularPagination.test.ts` e `Search.svelte`: cada fonte concluída pode publicar até seis itens da sua página durante o fan-out, em vez de apenas um. O limite de quatro requisições concorrentes, checkpoints, deduplicação, paginação e cancelamento foram mantidos.
- O mesmo commit altera `MediaPreview.svelte`: começa a leitura do inventário local de capítulos em paralelo com os metadados; só inicia a atualização remota depois que os metadados fornecem o timestamp da fonte. O objetivo é não serializar uma consulta local de capítulos atrás da consulta completa da ficha.
- CI Moku run `50807753500`: **completed/success** em Svelte/TypeScript, traduções, testes unitários e build de produção.
- Não houve ainda validação de runtime dessas alterações no Windows nem novo Setup distribuído. Não afirmar que a lentidão foi resolvida antes da próxima comparação no Moku Test.

## 42. Ficha da Biblioteca: reutilizar snapshot em memória (21/12/2026)

- A lista da Biblioteca já carrega `description`, status, gênero/tags, capa, origem e contadores. Antes, ao clicar numa obra, `MediaPreview.loadDetail` repetia `loadSeriesMetadata`/GraphQL `media(id)`, que passa pelo caminho de hidratação do Tsunagu, mesmo quando o painel rápido só precisava dos campos já presentes.
- Moku commit `ad11ed041fea3336b63e0e6a24201afeef13b580`: `LIST_ITEM_FIELDS` passa a selecionar também `author` e `artist`; `MediaPreview` reutiliza o objeto de `libraryState.items` para a ficha quando existe snapshot (campo description definido) e deixa de disparar a consulta completa de metadata nesse caso.
- A leitura local dos capítulos começa junto com a abertura da prévia. A política de sync continua `if-empty`, baseada no inventário local quando o timestamp específico não veio no snapshot da Biblioteca. Obras não salvas continuam no caminho detalhado normal.
- CI Moku run `50809071445`: **completed/success** em diagnostics Svelte/TypeScript, traduções, testes unitários e build de produção.
- Próximo teste: abrir uma obra já salva a partir da Biblioteca, depois uma obra não salva do Popular. Conferir velocidade percebida e se autor/artista/descrição/status/capa e capítulos permanecem corretos. A redução do tempo ainda não foi provada em runtime.

## 43. Novo Setup isolado para medir Popular e prévia (21/12/2026)

- Candidate branch tip: `c36e3653981a843b0faabdbb3055d770efaa897c`, containing the Popular progressive preview change from `c3340c4` and Library quick-preview snapshot from `ad11ed0`.
- Moku Desktop Validation run `50809569826`: success. Windows Test Installer run `50809569788`: success. Installer used Tsunagu backend/sandbox pin `3278274e13de13a6c6cec39cd218ed0677707bbd`.
- Artifact `17442606197` contains one standalone Setup `Moku Test_0.16.0_x64-setup.exe`; 124,938,917 bytes; SHA-256 `1b1b1bd8311269c1342c6644eb5eb57552e3ae1e2c0db99382e5a5cd8addf031`. ZIP artifact 124,674,816 bytes, SHA-256 `0aa1b667be473cc2b27e40e0fb7c95c5afdadd8addc292785e54950dc44715e3`. Integrity test passed, one exe only, MZ/PE header validated.
- Build is a test candidate, not production release. The existing desktop shortcut for isolated Moku Test can continue using the same isolated copy because the test app identity/data-dir convention was not changed. Close normal Moku/Tsunagu before opening Test.
- User validation still required: measure Popular first rows/covers and opening a saved Library quick preview vs an unsaved Popular preview. Also observe reader and cover mapping. Send Backend Log and Session Performance JSON from the same new test session if symptoms remain; CI does not confirm runtime performance.


## 7. Atualização após o teste integrado e o bloco de melhorias (21/12/2026)

### Retorno manual do Moku Test — candidato c36e365
- Biblioteca abriu normalmente; as capas observadas estavam associadas às obras corretas.
- O usuário conseguiu abrir capítulos e ler normalmente nas obras testadas. Uma obra isolada apresentou lentidão, sem repetição nas demais.
- A regressão de capas e a regressão do leitor não foram reproduzidas nessa sessão. Classificação: **monitorar / runtime parcialmente validado**, não declarar correção universal.
- Popular Now continuou lento e irregular: carregamento gradual, primeira fileira e parte da segunda preenchidas após espera, terceira fileira ainda ausente. O usuário não enviou novo Performance JSON nem Backend Log desta sessão; não há baseline comparável nem ganho medido.

### Funcionalidades Moku incorporadas após o candidato c36e365
- `87f93c6f`: migração usa a pesquisa global e idiomas habilitados; `a57c9809`: exclui a fonte ativa dos destinos globais de migração.
- `8e0986f9`: unifica a gestão de membership/pastas da biblioteca, preservando a identidade da obra.
- `dac57967`: pesquisa capas nas fontes globais habilitadas. O fluxo seleciona uma URL de imagem como override da obra atual; não deve trocar identidade, fonte ou capítulos.
- `c8cee365`: heatmap anual de atividade compacto e opção de feed.
- `ed892d6`: exportação de relatório de saúde e refinamento do feedback da pesquisa.
- Os commits acima passaram pelos respectivos Moku Desktop Validation runs `50824810097`, `50825409709`, `50826225227`, `50826934143`, `50827658265` e `50828646634` (todos completed/success).

### Ajuste de prioridade das capas no Popular
- O código anterior atribuía `_priority > 0` aos primeiros 50 cards (`Math.max(0, 50 - i)`), enquanto `Thumbnail.svelte` converte qualquer valor positivo em `fetchpriority="high"`. Assim, até 50 imagens competiam pela prioridade alta, embora apenas as primeiras capas precisem ser priorizadas.
- Moku commits `d63c4868` (helper `popularCoverPriority`, limite 8), `ffa95cf8` (testes de limite e índices inválidos) e `7b61ea51` (uso do helper na grade Popular). A mudança não reduz o número de imagens nem altera cache; limita somente a prioridade HTTP das primeiras oito capas. Ganho real ainda depende de medição no Windows.

### Tsunagu e build Windows isolada
- Tsunagu HEAD `57f6e050`: `CountChaptersByMediaIDs` passa a contar todos os registros de capítulo, incluindo números repetidos por scanlator e extras sem número; unread/progresso continua agrupando alternativas pelo número. Teste `TestChapterTotalsCountEveryRecordButUnreadStillGroupsByNumber` cobre o contrato.
- Push CI `50825052126` e PR CI `50825065639` no Tsunagu HEAD `57f6e05`: completed/success em backend build/vet/test, cross-compile e sandbox Gradle.
- Moku workflow `.github/workflows/windows-test-build.yml` atualizado em `dff04b62` para compilar backend e sandbox a partir do Tsunagu `57f6e050`, em vez do pin antigo `3278274`.
- Windows Test Installer run `50829998901` no Moku commit `dff04b62`: **in_progress na última consulta**; consultar estado e artifact antes de distribuir. O último instalador concluído permanece o candidato isolado `c36e365` (artifact `17442606197`), já testado manualmente conforme acima.

### Prioridades atuais
1. Medir Popular no Windows, em cache frio e quente: primeira resposta da fonte, primeiro card, primeira capa, primeira/segunda/terceira fileira e tempo de preenchimento. A prioridade alta das capas foi limitada, mas ainda não há evidência de ganho.
2. Validar em runtime as novas migração global, membership/pastas e busca global de capas, confirmando que escolher capa altera somente o override visual.
3. Continuar monitorando ordem/identidade do leitor e mapeamento das capas; não limpar caches nem reescrever overrides/dados para contornar sintomas.
4. Não usar CI verde como prova de velocidade ou validação funcional no Windows. Não distribuir build antes de confirmar o run atual e registrar o teste manual.

## 8. Popular — reduzir bloqueio entre lotes de fontes (21/12/2026)

- Inspeção de `Search.svelte` confirmou `SEARCH_BATCH=20`, com até três rodadas de página por lote; o lote seguinte só começava depois de completar as três páginas do lote atual. Como as quatro workers aguardam chamadas ativas, uma fonte muito lenta podia atrasar a expansão para as próximas 20 fontes.
- Moku commit `1c2af268`: cria `POPULAR_SOURCE_BATCH_SIZE=8` no módulo puro `popularPagination.ts`; `ab1e6960`: Search usa a constante no lugar do literal 20; `ee720c7a`: teste fixa o orçamento de lote entre 5 e 12 (atualmente 8). Concorrência continua 4; paginação independente, interleaving, checkpoints, snapshots e cancelamento foram preservados.
- Esta correção reduz o tamanho do bloco sujeito à barreira de três páginas, não cancela nem ignora fontes lentas e não reduz a quantidade total de resultados solicitados. O efeito perceptível exige validação de runtime com o mesmo pool de fontes em cache frio/quente.
- Moku Desktop Validation run `50831463763` no HEAD `ee720c7a`: **in_progress** na última consulta (setup/dependencies antes dos diagnósticos/testes/build). Commits intermediários `1c2af268`/`ab1e6960` tiveram runs cancelados automaticamente quando commits seguintes foram enviados; não classificá-los como falhas de teste.
- O Windows Test Installer run `50829998901` continua `in_progress`, agora em `Build isolated Windows desktop app`; ele constrói o Moku do commit anterior `dff04b62`, por isso não inclui o lote de oito fontes. Nenhum artifact apareceu na última consulta.
- Tsunagu CI run `50830349838`: sandbox Gradle `success`, backend na etapa `cross-compile` (build/vet/test já concluídos); run ainda in_progress.

### Próxima validação
- Confirmar o run `50831463763`; não declarar teste aprovado antes de todos os steps.
- Confirmar se o run Windows #26 termina e revisar o artifact. Como seu HEAD é `dff04b62`, não o apresentar como contendo a redução do lote `POPULAR_SOURCE_BATCH_SIZE`.
- Depois de CI verde e quando o conjunto justificar um teste integrado, produzir um Setup isolado do HEAD com oito fontes por lote; manter os dados de teste separados.
- Medir Popular com o mesmo número de fontes: primeira resposta, primeiro card, primeiras oito capas, preenchimento da primeira/segunda/terceira fileira, fim da primeira rodada e comportamento de fontes lentas. Não inferir ganho apenas pelo tamanho do lote.

## 9. Busca de inventário de capítulos nos candidatos visíveis de migração (21/12/2026)

- Moku commit `99126966`: `ChapterCompleteness` ganhou a opção `eager`; em modo migração, cards que entram no viewport passam a solicitar inventário de capítulos em prioridade background, em vez de consultar todos os candidatos fora da tela. Reutiliza `loadChapterInventory`, cache de 15 minutos, uma única consulta background concorrente e limite total de três consultas; resultados interativos mantêm prioridade superior.
- Moku commit `2101ee8d`: o foco pode criar um segundo consumidor da mesma chave para promover uma tarefa de inventário ainda enfileirada a prioridade interativa, sem iniciar um segundo fetch. `applyInventory` centraliza a atualização dos contadores.
- Moku CI run `50831750258` no commit `99126966`: falhou em Svelte/TypeScript porque `observeUserInterest` exigia dois argumentos, mas o markup passava apenas um. Erro exato: `Expected 2 arguments, but got 1`; os demais warnings Svelte já existentes não foram a causa da falha.
- Moku commit `4039d33c`: liga o argumento `eager` na action (`use:observeUserInterest={eager}`). Moku Validation run `50831934597` no commit `4039d33c`: **completed/success**, incluindo diagnostics, traduções, testes e build.
- Moku commit `d50aa8ea`: o observer agora recebe atualizações quando `migrationMode` muda sem remontar o card; hover sustentado também pode promover a tarefa background para prioridade interativa. Moku commit `03aa538f`: adiciona teste que garante que consumidor background e consumidor interativo da mesma chave compartilham o único fetch.
- Moku Validation run `50832319201` no HEAD `03aa538f`: **queued/in_progress na última consulta**; confirmar diagnostics, testes e build antes de marcar o bloco completo.

### Limites e validação manual
- O inventário completo só é solicitado para candidatos próximos/visíveis durante a migração, não para toda a lista remota. O serviço compartilhado preserva cache/deduplicação, prioriza trabalho interativo e limita background a uma requisição ativa.
- O CI unitário valida compartilhamento/promoção da fila; ainda falta conferir na aplicação se a contagem aparece ao rolar os candidatos, se hover/foco responde rapidamente e se a migração continua preservando a identidade e os dados da obra original.

## 10. Última correção de Svelte Action e nova build integrada (21/12/2026)

- Moku Validation `50832319201` (#612), HEAD `03aa538f`, falhou em Svelte/TypeScript: o objeto retornado pela action incluía `update(_node, nextValue)`, mas o contrato da action Svelte espera `update(nextValue)`; erro: `Argument of type '{ update(...); destroy(); }' is not assignable to __sveltets_2_SvelteActionReturnType`.
- Moku commit `3002a262`: corrige a assinatura para `update(nextLoadVisibleCard: boolean)` sem parâmetro DOM extra.
- Moku Validation `50832641894` (#613), commit `3002a26`, foi cancelado automaticamente antes de executar (novo push concorrente). Não é falha de teste.
- Moku commit `38909d13`: atualiza comentário do workflow Windows para forçar uma nova execução integrada após os ajustes de contagem de capítulos na migração. O código do Moku do build passa a ser o HEAD deste push; o Tsunagu Go/sandbox continua fixado no `57f6e050` validado.
- Moku Desktop Validation run `50832681540` (#614) está **in_progress**; na última consulta o job estava em checkout/setup, ainda não alcançou diagnostics/tests/build.
- Windows Test Installer run `50832681517` (#27) está **in_progress**; na última consulta havia concluído setup e estava em Checkout Tsunagu. Ainda não há artifact.
- O run anterior Windows Test Installer `50829998901` (#26), pin Moku antigo `dff04b62`, não publicou artifact. Não entregar nem confundir com o build novo #27.
- Tsunagu CI `50830349838` (#648) terminou **success** em backend build/vet/test + cross-compile e sandbox Gradle.

### Estado conhecido das correções de inventário na migração
- `99126966`: inventário de capítulos em background somente quando cards entram na área visível (modo migração).
- `2101ee8d`: foco promove uma tarefa background enfileirada para interativa usando a mesma chave/cache.
- `4039d33c`: liga o argumento `eager` na action; CI #610 passou.
- `d50aa8ea`: observer acompanha mudanças de `eager` e hover sustentado pode promover a tarefa.
- `03aa538f`: teste garante um fetch compartilhado ao promover prioridade.
- `3002a262`: assinatura de `update` alinhada ao contrato Svelte; aguarda CI #614.

### Próximo passo
- Confirmar todos os steps do Moku run #614, em especial Svelte/TypeScript, traduções, unit tests e production build.
- Confirmar conclusão da build #27 e revisar artifact; validar se contém exatamente um Setup `.exe`, tamanho e estrutura do ZIP de transporte antes de apresentar o instalador.
- Não considerar testado no Windows até o usuário executar a build isolada. Medir Popular e migração sem tocar na base principal/dados do Suwayomi.

## 11. Validação Moku concluída no candidato #27 (21/12/2026)

- Moku Desktop Validation run `50832681540` (#614), HEAD `38909d13b0d89e1dce07686ec43cfdfc52394358`: **completed/success**, job completo (diagnostics Svelte/TypeScript, traduções, unit tests e production frontend build). Inclui a assinatura corrigida da action e o teste de promoção do inventário compartilhado.
- Windows Test Installer run `50832681517` (#27), mesmo HEAD `38909d13`: continua **in_progress**; na última consulta estava na etapa `Install Rust`, com 4/18 steps concluídos. Artifact ainda não publicado.
- Tsunagu CI `50830349838` (#648): **completed/success** em backend build/vet/test/cross-compile e sandbox Gradle.
- Não distribuir Setup até run #27 terminar e artifact ser inspecionado. CI verde não equivale a validação integrada no Windows.

## 12. Instalador #27 validado por CI e pronto para teste manual (21/12/2026)

- Build run `50832681517` (#27) **completed/success**; o log confirma checkout Moku `38909d13b0d89e1dce07686ec43cfdfc52394358` e checkout Tsunagu `57f6e05042b8346fa93722be6f236acc7b9caf80`. Todos os steps de build, validação do sandbox Java e upload passaram.
- Artifact `17452766627`: ZIP `124679127` bytes, SHA-256 `5d111fa437642a900ec5d931e0be2fa86f9b9dea416989b8ae0edcea2a2eaedf`. O arquivo ZIP contém exatamente um Setup `Moku Test_0.16.0_x64-setup.exe` (`124943220` bytes), SHA-256 `21507cb9b3157b1c6164293059039b49ef1f326de57cf249ce6cfb67fc4e1cf0`. Retenção até 04/01/2027. A assinatura Authenticode não foi verificada.
- Moku Validation #614 e Tsunagu CI #648 terminaram success. PR Tsunagu #1 continua aberta/draft e sem merge.
- Entrega disponível como executável extraído do ZIP do Actions; o ZIP original não é um pacote portátil e não deve ser apresentado como tal.
- **Ainda não há validação de runtime**. Próximo passo é o usuário instalar Moku Test em diretório/perfil isolado e testar Popular, migração, biblioteca, capas e leitor. Coletar Session Performance JSON + Backend Log da mesma sessão. Nunca sobrescrever o perfil/banco principal e nunca afirmar melhora de performance sem comparação de runtime.
- Aviso técnico não bloqueante: algumas actions GitHub ainda declaram Node.js 20 e foram executadas sob Node.js 24 no runner. Rever versions em tarefa separada.


### Precauções de instalação e execução do Moku Test
- Dados separados foram verificados no código: identificador Tauri `io.github.MokuProject.Moku.Test`, backend data dir em `app_config_dir()` no build MOKU_TEST_BUILD e armazenamento Moku em `app_data_dir()`.
- Ainda não há isolamento do IPC/portas de execução: ambos usam IPC TCP `47823`/handshake `MOKU:1` e portas de backend locais padrão. Não executar os dois simultaneamente.
- O hook NSIS usa `taskkill /F` nos nomes genéricos `Moku.exe` e `tsunagu.exe`. Antes de instalar, atualizar ou desinstalar Moku Test, encerrar o Moku normal graciosamente pela bandeja e aguardar que ambos os processos terminem. Não deixar gravações, migração ou downloads em andamento. Para regressar ao app normal, fechar Moku Test primeiro.

## 13. Regra de trabalho atualizada — acumular avanços antes de Setup (21/12/2026)

- O usuário não quer validar manualmente correções pequenas uma a uma. A partir deste checkpoint, desenvolver em blocos funcionais maiores e coerentes, acumular correções relacionadas e executar CI de código normalmente.
- Não criar Setup intermediário para helper, ajuste visual isolado ou uma única correção. Um novo Windows Test Installer só deve ser criado ao fechar um marco funcional substancial, com várias mudanças relacionadas, testes de regressão e CI integral verde.
- O artefato #27 (Moku 38909d13 + Tsunagu 57f6e050) fica arquivado como referência, sem pedido de instalação/teste imediato e sem tratar como release.
- Próximo bloco recomendado: auditoria e resolução agrupada das regressões P0 de leitor e identidade/proveniência das capas, adicionando testes que protejam IDs, ordenação e overrides. Depois integrar Popular/ficha e migração/inventário em conjuntos coerentes; só então uma rodada abrangente de teste no Windows.
- Não pedir Session Performance JSON/Backend Log a cada alteração pequena. Solicitar o par da mesma sessão somente ao fim de um marco integrado, se a medição for necessária para avaliar Popular/ficha ou uma suspeita concreta.
- A última evidência manual continua sendo o teste do candidato c36e365: leitor/capas normais nas obras testadas, uma obra lenta isolada, Popular ainda sem terceira fileira completa. Não declarar resolvido universalmente.
## 14. Marco funcional — proteção do leitor e integridade das capas (21/12/2026)

- Moku 485977b8: long-strip passa a usar getPagesForChapter compartilhado (inclui PDF), cancela append antigo e valida identidade de mídia/capítulo/último bloco/próximo capítulo antes de inserir páginas. Testes puros de identidade do append.
- Moku cf6d60f6: progress-bar seek captura contexto no início do arraste e descarta pointer-up quando capítulo/layout/inventário mudou ou reader está loading. O click nativo continua consumido; teclado permanece funcional. Cinco casos novos de regressão.
- A auditoria confirmou que ReaderState.activeChapterList já usava a lista de capítulos ordenada pela fonte. O sort visual da Biblioteca não foi demonstrado como causa do salto; a hipótese inicial foi descartada.
- Tsunagu eaf044ce: lock por media ID e compare-and-set da origem antes de persistir cache cover_local_path; mudança da capa da fonte invalida cache do proxy sem substituir override.
- O CI #650 revelou mismatch de placeholder de UpdateSourcelessMedia; 4dea428f corrigiu a query fonte e o arquivo sqlc gerado. Push CI #652 terminou success.
- Tsunagu 2b49df85: atualiza cover_path derivado de metadata apenas quando vazio/igual ao URL metadata anterior; limpa somente cache descartável com nome numérico do proxy. Preserva arquivo importado moku-*, capa explícita da fonte e override. Seis cenários de teste de integração.
- Tsunagu PR CI #655 concluiu success no head 2b49df8 (backend/cross-compile e sandbox). Push CI #654 também terminou success no mesmo SHA.
- Moku Validation #618 (head funcional cf6d60f) e #619 (workflow pin) terminaram success.
- Windows Test Installer #28 (run 50870716123) foi iniciado com Moku funcional cf6d60f e pin Tsunagu 2b49df8. Checkout, Go, Rust, Node/pnpm, dependências frontend, Go build do Tsunagu, Gradle/sandbox JAR e verificação do runtime Java passaram; no checkpoint desta anotação, Tauri build continuava in progress e ainda não havia artifact.
- Próxima etapa: concluir #28, conferir logs dos SHAs usados, inspecionar ZIP de transporte (deve conter exatamente um Setup .exe) e hash do executável. Não disparar build concorrente.
- Sem teste de runtime Windows neste bloco. Quando Setup estiver pronto, executar uma única rodada abrangente de leitor/seek/long-strip/PDF, capas (metadata/fonte/importadas/override), Popular e migração visível. Não pedir testes de commits isolados.
- Preservar IDs, progresso, ordem, overrides, capas importadas, perfil original e dados Suwayomi. Nenhuma mudança em main/upstream.

## 15. Windows Test Installer #28 — pronto para rodada agregada no Windows (21/12/2026)

- Run `50870716123` terminou **success** e publicou o Setup Windows x64 do Moku Test. Checkout: código funcional Moku `cf6d60f6fa3a2587f6b617ecace6433f65138837`; workflow Moku `810df29f0a189afd58abb07eafbc1870f164a641`; Tsunagu `2b49df858754d14a38e9929ca5cd04e9eaa09d40`.
- Artifact `17469306566`, ZIP `124679991` bytes, SHA-256 `7a7947c0d24f53d33cc763cdbfb7050f3970f77d73980f4060970b5e214cb54f`. Contém exatamente um executável `Moku Test_0.16.0_x64-setup.exe` de `124944086` bytes; SHA-256 `9c2572d57476598d488528533b874025986b1a64ff12faf1c02e652ff60f9837`. Não é build portátil nem release.
- Moku Validation #619 terminou success. CI verde e Setup inspecionado não equivalem a validação de runtime. Ainda não há medição de velocidade nem prova de regressões resolvidas em execução.
- Quando fizer a rodada agregada: fechar primeiro o Moku normal pela bandeja e confirmar término de `Moku.exe` e `tsunagu.exe`; o hook NSIS usa `taskkill /F` nos nomes genéricos. Instalar/executar apenas Moku Test. Apesar dos diretórios de dados separados, os builds compartilham IPC TCP `47823`, handshake `MOKU:1` e portas padrão; não executar juntos.
- Cobertura sugerida para uma única sessão: Popular (primeiras respostas/capas, múltiplas fileiras, fontes lentas); migração/inventário (candidatos visíveis e promoção sem duplicar fetch; verificar mídia, fonte, capítulos, progresso, histórico e biblioteca); Biblioteca e navegação; leitor single/double/long-strip/PDF, seek/arraste e avanço/retorno; capas de source/metadata/importadas/override.
- Coletar Session Performance JSON e Backend Log da mesma sessão somente se forem necessários para diagnosticar gargalos concretos. Não exigir teste manual de cada commit.
- Warning de empacotamento a corrigir depois: NSIS 6040 para `choowHowToInstall` ausente na tabela English. Warnings de depreciação setup-java v4/Node.js 20 também merecem manutenção separada; não bloquearam #28.
- O SHA do Setup foi registrado no diagnóstico compartilhado dos dois forks. Authenticode não foi verificado; não atribuir assinatura digital.


## 16. Feedback integrado do usuário — Moku Test #28 (21/12/2026)

**Origem:** primeira rodada manual do instalador #28, relatada pelo usuário na conversa. Este registro separa observações confirmadas pelo teste, hipóteses técnicas e ideias futuras. Não houve migração efetiva de obras nesta rodada; o usuário apenas avaliou a interface de migração. Nenhuma alteração funcional foi feita em consequência deste relato ainda.

### 16.1. Resultados positivos a preservar

- As capas passaram a carregar perceptivelmente mais rápido. O usuário elogiou o resultado e quer continuar otimizando a velocidade. Não regredir a priorização, o cache nem as proteções de proveniência que produziram essa melhoria.
- Popular Right Now apresenta os primeiros resultados e capas mais rapidamente do que antes.
- A busca global mostra os capítulos/resultados com mais rapidez do que em testes anteriores, embora ainda exista engasgo durante rolagem.
- A interface de migração foi bem recebida: badge **Pro**, barra de rolagem entre as obras, contagem de capítulos e indicação **In Library** com ação para remover foram elogiadas. O usuário ainda não executou uma migração real; preservação de dados não foi validada por este teste.
- A ordem das ações de pasta no menu contextual foi considerada intuitiva quando a pasta atual aparece primeiro com “Remove from …”.

### 16.2. Problemas e requisitos observados

#### A. Capas — Recent Activity não acompanha a capa atual
- Quando o usuário altera a capa de uma obra, a nova imagem aparece corretamente na página da obra e na Biblioteca, mas a miniatura da mesma obra em **Recent Activity** continua mostrando a capa antiga.
- Isso é um sintoma de atualização/proveniência/cache inconsistente entre as telas. A hipótese de que a sessão de leitura conserva um `thumbnailUrl` antigo é plausível, mas ainda não está confirmada como causa.
- Corrigir a resolução da miniatura de Recent Activity para acompanhar a capa atualmente escolhida, invalidando/atualizando somente o cache necessário. Não reescrever histórico, identidade da obra, URL de origem, capa importada ou override.
- Resultado positivo associado: capas em geral estão muito mais rápidas. Prosseguir com otimização sem perder correção e velocidade.

#### B. Home — ActivityHeatmap estilo GitHub
- O bug de layout relatado anteriormente persiste no #28: o calendário de contribuições fica comprimido no canto esquerdo e ilegível; a legenda “Less–More” fica minúscula no canto direito.
- A causa de código já identificada está no commit `c8cee36521bc91d1e22bdbcbc0609c3d48d8c6a0`: Home fixa o painel em 152 px (antes tinha crescimento flexível e mínimo de 220 px); `homeZoom.ts` força 52 colunas e células de 6–10 px; a legenda não tem proteção suficiente contra compressão.
- Requisito: manter a redução de espaço vertical que já foi suficiente, mas restaurar uma composição legível e equilibrada. Não voltar a introduzir espaçamento desperdiçado nem reduzir mais a Home.
- A atividade deve falar somente em **chapters** (ou capítulos, conforme idioma); remover menção a **episodes**, já que anime não faz parte do escopo do fork.
- Ideia aprovada: clicar num quadradinho/data deve abrir uma pequena janela/painel de histórico filtrado para aquele dia, com os títulos e capítulos lidos naquela data e o total correspondente. A ação precisa ser acessível por teclado e não deve confundir zero atividade com dado ainda não carregado.

#### C. Popular Right Now — cache, navegação e ordem
- Ao abrir uma obra a partir do Popular e voltar, o Popular refaz as requisições, exibe novamente o carregamento e pode trocar as obras e a ordem. O usuário quer retornar exatamente ao mesmo snapshot, posição da rolagem e ordem que estavam visíveis antes de abrir a ficha.
- Não repetir fetches, composição, imagens nem ordenação se o snapshot continua válido. Restaurar scroll e estado ao voltar da ficha.
- O conteúdo pode mudar/rotacionar quando o usuário inicia uma nova visita/sessão ou quando ocorre refresh/invalidação intencional; não deve mudar como efeito colateral de abrir e fechar uma ficha.
- O usuário entende que a lista pode variar naturalmente e não vê utilidade num botão manual **Shuffle**. Auditar a UI atual e remover esse botão caso exista; a rotação deve ser controlada automaticamente por uma política clara, sem destruir o snapshot de navegação atual.
- Positivo: os primeiros resultados e capas já aparecem rapidamente. O objetivo é carregar mais obras e continuar melhorando o tempo sem fazer trabalho duplicado.

#### D. Ficha da obra e carregamento dos capítulos
- Abrir uma obra pelo Popular ainda demora para apresentar a ficha, informações, metadados e lista de capítulos.
- A operação/estado “Load chapters” demora; “Checking for missing chapters” também demora. A checagem de lacunas não deve bloquear a apresentação de dados da obra nem esconder a lista já obtida. Renderizar imediatamente os dados disponíveis, apresentar progresso/estado secundário verdadeiro e completar a auditoria em background, cancelável e deduplicada.
- A contagem total de páginas solicitada anteriormente ainda não aparece. Auditar de onde obter esse dado. Exibir contagem real quando conhecida; não iniciar dezenas de downloads de páginas nem atrasar a abertura da ficha para contar tudo.
- A volta da ficha para Popular/Search/Migrate deve restaurar a lista e o scroll anteriores em vez de reiniciar no topo.

#### E. Lacunas de capítulos
- O usuário quer o comportamento visual semelhante ao Suwayomi: se a lista tem, por exemplo, capítulos 1–4 e 7–10, exibir uma linha/separador explícito entre 4 e 7, como **Missing 2 chapters**, e manter também um resumo no topo com o total de capítulos ausentes.
- Não criar registros falsos nem inventar capítulos. Só mostrar a lacuna quando numeração/identidade da fonte permitir inferir o intervalo com confiança. Capítulos especiais, sem número, duplicados ou de convenções mistas exigem tratamento conservador.
- A checagem de missing chapters pode atualizar os marcadores depois da renderização inicial; não deve bloquear a ficha.

#### F. Busca global — rolagem, uso de recursos e composição
- A busca global está mais rápida na obtenção dos capítulos/resultados, mas o usuário percebe pequenos engasgos enquanto percorre a lista.
- Durante a sessão, observou o processo Moku chegando a aproximadamente 1 GB ou um pouco mais de RAM e picos de CPU conforme descia a lista; a CPU diminuía depois. Ele não classificou isso como falha grave, mas quer mais fluidez e mais resultados.
- Tratar os números como observação pontual, não benchmark ou prova de vazamento. Medir crescimento de memória em rolagem longa, imagens decodificadas, retenção de cards, requests concorrentes e renders. Avaliar virtualização/lista incremental, limite/cache de imagens e deduplicação sem reduzir arbitrariamente os resultados.
- A linha com o total de resultados e o número de fontes que responderam deve ficar lado a lado, na mesma linha, quando houver espaço, em vez de ocupar duas linhas e roubar altura da lista.
- O comentário sobre um acento/cor vermelha “parecida com wiki” ficou ambíguo na transcrição; não alterar esse estilo até localizar o elemento exato.

#### G. Migração — preservar posição e comportamento
- O usuário gostou da apresentação atual (badge Pro, scrollbar entre candidatos, contagem de capítulos, status “In Library” e ação de remover).
- Ao abrir uma obra e retornar, não deve voltar ao topo; restaurar a posição exata da rolagem e o estado anterior da lista.
- O usuário apenas explorou a interface. Nenhuma obra foi migrada. Não afirmar que a migração real ou a preservação dos campos foi validada.
- Em futura validação, usar perfil/cópia isolados e conferir IDs, fonte, capítulos, progresso, histórico, datas, categorias/pastas e capas antes de qualquer operação sobre a biblioteca real.

#### H. Extensões — contagem local da biblioteca e backup
- Na aba **Installed Extensions**, o número de obras salvas por extensão não aparece ao abrir a aba. Só surge depois que o usuário entra em alguma extensão/fonte. O número deve estar disponível desde a primeira renderização da lista, obtido de um índice/consulta local agregada e barata; não deve exigir abrir extensão por extensão nem fazer requests de rede.
- O usuário percebeu extensões que acreditava ter removido reaparecendo após o uso/restauração do backup. Auditar separadamente repositórios de extensões, catálogo/metadata e binários realmente instalados. A presença no backup ou no repositório não deve reinstalar automaticamente extensões que o usuário removeu, a menos que o formato/ação tenha sido explicitamente configurado para isso.
- Estados “No results from the source” são resultados vazios, não falha nem prova de fonte quebrada.

#### I. Cloudflare e saúde das fontes
O usuário relatou as mensagens **Behind Cloudflare**, **Source unreachable**, **HTTP 502 / temporarily unavailable** e **Something went wrong** em diferentes extensões. A associação exata de algumas mensagens a nomes de fonte pode conter imprecisão de transcrição; preservar a lista como observação para rechecagem, não como veredito de que as fontes morreram.

- **Behind Cloudflare**, conforme relatado: Kagane, Saga, Oni Saga e Rage Comics.
- **Source unreachable**, conforme relatado: Argus Scan, BR Scans, Kurumagas, Lee Kang Toons, Niadd e Yomu Comics.
- **HTTP 502 / temporarily unavailable:** Yomu Mangás (mensagem explicitamente apresentada como temporária).
- **Something went wrong**, conforme relatado: Comic Fury, Not on Level, Comic Car, Unoriginal e Shoujo Comics; confirmar associação exata no relatório real de cada extensão.
- Kagane também foi citado perto de mensagens de erro genéricas/source unreachable; confirmar em nova captura antes de classificar.
- Não declarar fonte permanentemente morta por um HTTP 502 isolado, timeout, desafio Cloudflare ou erro genérico. Diferenciar: sem resultados (sucesso vazio), proteção Cloudflare (solver), temporariamente indisponível (5xx), indisponível/rede, incompatibilidade/bug da extensão e erro interno.
- Verificar Settings, configuração e ciclo de vida do FlareSolverr/solver. Um diagnóstico anterior registrou que o FlareSolverr Managed não ficou pronto dentro de 45 s para uma fonte, embora tenha havido depois uma requisição ao solver de 66,7 s. Portanto, não afirmar que está simplesmente “desativado”: confirmar enablement, readiness, porta, timeout, health-check e se a extensão realmente encaminha o request pelo solver.
- Recomendação: solver sob demanda para fontes que precisam, com estado de prontidão claro; não manter browser/solver pesado trabalhando permanentemente sem demanda. Mostrar a causa específica por fonte e retry/backoff controlado.
- Só recomendar desinstalar/remover uma extensão após falhas repetidas e classificadas ao longo do tempo, verificando se endpoint ou extensão está de fato abandonada. Não remover fontes porque retornaram zero resultados ou por um único 502.

#### J. Blackout Comics — login Discord e WebView
- O usuário tem quatro obras da Blackout Comics na biblioteca e relata que já conseguiu usá-la anteriormente. Ao abrir as obras, a extensão agora pede “login and link Discord in WebView”, mas a tela de configurações da extensão informa que não há configurable settings e o Moku não oferece caminho de WebView/login visível.
- As capas de algumas obras também aparecem borradas; verificar se isso decorre do filtro NSFW do Moku, do comportamento da própria extensão ou de imagem fornecida pela fonte. Não remover o filtro nem revelar imagens automaticamente por suposição.
- Requisito futuro: mecanismo de autenticação interativa sob demanda, preferencialmente uma janela WebView2/Tauri isolada para o domínio/fluxo autorizado, permitindo concluir Discord login/link e devolver somente a sessão/cookies necessários à extensão. Não manter WebView ativa durante leitura, busca ou cada request; o leitor/backend deve continuar usando requests HTTP normais após autenticação.
- Segurança obrigatória: origem/domínio permitido, consentimento explícito, cookies isolados por extensão, sem registrar tokens/senhas nos logs, sem compartilhar sessão entre fontes, botão para limpar/desconectar. Investigar se a API/contrato de extensões Mihon suporta o fluxo necessário antes de desenhar uma solução genérica. Não fazer login em nome do usuário.

#### K. Leitor — seek continua com erro grave
- A proteção de pointer-down/pointer-up do commit `cf6d60f6` não resolveu todos os casos reais. No teste #28 com uma obra de 36 capítulos, selecionar o capítulo 13 saltou primeiro para o 30, depois para o 21; só após vários cliques acabou chegando ao 13. Em outra interação, clicar perto do capítulo 28 pulou para o capítulo seguinte.
- Marcar como regressão **não resolvida**, prioridade máxima. A correção anterior evita certos gestos obsoletos, mas a seleção de destino ainda pode estar errada. Auditar a geometria/cálculo de posição, escala/zoom, largura real do track, thumb, pointer capture, eventos pointer/mouse/click, arredondamento e sincronização com a lista/estado de capítulos. Adicionar testes determinísticos de mapeamento para primeiro/médio/último capítulo e interações em diferentes larguras/zoom; uma única ação deve chegar ao alvo correto. Não mascarar repetindo cliques.
- O usuário também observa páginas pretas/áreas vazias por instantes na parte inferior do long-strip durante a rolagem contínua. Ele quer mais páginas pré-carregadas e que não haja flash preto. Investigar buffer à frente, decodificação antes de inserir/mostrar, placeholders estáveis e cancelamento. Aumentar prefetch com limite adaptativo de memória/rede; não carregar capítulos inteiros indiscriminadamente.

#### L. Pastas — pequenas correções de interface
- **New Folder** mostra dois sinais de mais (ícone “+” e texto “+ New Folder”). Remover a duplicação e manter apenas um sinal visual.
- No menu de contexto de uma obra, o item da pasta atual (“Remove from [pasta]”) deve continuar no topo. Abaixo, mostrar todas as demais pastas, na ordem salva, sem agrupar como **More folders N**.
- Se a quantidade de pastas superar a altura útil, preferir menu com scroll interno a esconder opções atrás de “More folders”. Manter nomes completos e alvos clicáveis.

### 16.3. Priorização proposta

| Prioridade | Área | Trabalho | Critério de aceite |
|---|---|---|---|
| **P0 — correção imediata** | Leitor / seek | Corrigir mapeamento e interação de seleção de capítulo; a proteção anterior não encerrou o bug. | Um clique seleciona sempre o alvo correto (ex.: 13/36 e 28/36), em zoom/larguras diferentes, sem pular para outro capítulo. |
| **P0 — correção imediata** | Home / ActivityHeatmap | Restaurar tamanho/alinhamento legível do gráfico e da legenda sem devolver espaço vertical excessivo. | Calendário, nomes dos meses/dias e Less–More legíveis e alinhados; nenhuma compressão nos cantos. |
| **P0 — correção imediata** | Capas / Recent Activity | Fazer Recent Activity refletir a capa atual da obra. | Alterar capa atualiza detalhe, Biblioteca e Recent Activity sem reiniciar e sem trocar IDs/histórico. |
| **P0 — correção imediata** | Popular / navegação | Reter snapshot, ordem e scroll ao abrir ficha e voltar; não refazer fetch. Remover Shuffle manual se presente, preservando atualização automática em nova visita. | Voltar restaura os mesmos cards, mesma ordem e posição sem carregamento/fetch duplicado. |
| **P1 — alta** | Ficha / capítulos | Mostrar metadata e lista útil progressivamente; separar Load chapters e missing scan; cache/reuso sem duplicar trabalho. | Ficha abre com dados locais/disponíveis; verificação longa continua em background e não bloqueia. |
| **P1 — alta** | Missing chapters | Acelerar o carregamento do recurso existente, preservando gaps e resumo. | Resultado aparece assim que cache/consulta útil estiver disponível, sem bloquear a ficha nem repetir trabalho desnecessário. |
| **P1 — alta** | Leitor / long-strip | Eliminar flashes pretos e ampliar prefetch à frente com limite adaptativo. | Rolagem contínua não revela áreas pretas por falta de páginas já próximas; CPU/RAM/rede permanecem limitados. |
| **P1 — alta** | Extensões / contagem | Mostrar de imediato o número de obras locais por extensão. | Contagem correta na primeira abertura de Installed Extensions, obtida localmente sem abrir cada extensão. |
| **P1 — alta** | Extensões / backup | Verificar por que extensões removidas parecem reaparecer; distinguir catálogo, repositório, backup e instalação efetiva. | Extensões removidas não são reinstaladas/restauradas silenciosamente. |
| **P1 — alta** | Cloudflare / saúde das fontes | Auditar solver, readiness, erros e saúde por extensão; retry/backoff e status discriminados. | Fontes Cloudflare tentam solver configurado e pronto; 502 temporário, zero resultados e erro permanente não são confundidos. |
| **P1 — alta** | Global Search | Reduzir jank de rolagem e controlar crescimento de memória/CPU sem cortar resultados. | Scroll longo com renderização suave, sem aumento ilimitado de memória nem fetch repetido; medir sessão equivalente. |
| **P1 — alta** | Search / layout | Alinhar total de resultados e total de fontes respondentes na mesma linha. | Contadores lado a lado em largura suficiente, sem deslocar a lista verticalmente. |
| **P1 — alta** | Migrate / navegação | Restaurar scroll/estado ao voltar da ficha. | Retorna à mesma obra/posição, sem refazer inventário válido. |
| **P1 — alta** | Pastas | Remover sinal “+” duplicado e exibir todas as pastas no menu contextual, mantendo Remove da pasta atual primeiro. | Um único +; nenhuma pasta escondida por “More folders N”; menu rola se necessário. |
| **P1/P2 — avaliar** | Blackout Comics / autenticação | Projetar login Discord por janela WebView isolada e sob demanda. | Login explícito funciona e persiste sessão por extensão; nenhuma WebView pesada fica ativa durante leitura. |
| **P2 — futuro** | ActivityHeatmap / histórico diário | Tornar cada data clicável e abrir histórico daquele dia; usar apenas Chapters, não Episodes. | Clique mostra os títulos/capítulos daquele dia e total, com estado vazio claro. |
| **P2 — futuro** | Upscale local de imagens | Protótipo opt-in de upscale 2x para página atual/próximas páginas, com GPU, cache e controle de recursos. | Ganho visual verificável e fluidez aceitável; recurso desligado por padrão e com cache/limite de disco. |
| **P2 — futuro** | Tradução/redesenho de capítulos | Pipeline prévio OCR → segmentação → tradução → limpeza/inpainting → lettering, com intervalo escolhido e fila de preparação. | Capítulos pré-processados antes da leitura, português revisável, original preservado, fila cancelável e sem OCR ao vivo no caminho crítico. |

### 16.4. Ideias complementares e avaliação de viabilidade

#### Preparação de capítulos: tradução e upscale
Recomendação de produto: criar uma ação **Prepare chapters / Preparar capítulos** na ficha da obra, próxima de Download, e uma ação equivalente para o capítulo atual no leitor. Não criar dois ícones novos permanentes na barra lateral. A página de Downloads pode abrigar uma fila de tarefas, mas com filtros/tipos distintos (**Download**, **Translation**, **Upscale**, possivelmente **Preload**) para não confundir capítulos baixados originais com derivados processados.

Fluxo sugerido:
1. Escolher capítulo inicial e quantidade (ex.: do capítulo 5 ao 15 = 11 capítulos, se o usuário escolher inclusivamente ambos), ou selecionar um intervalo explícito.
2. Escolher tradução PT-BR, upscale 2x ou ambos; mostrar idioma detectado quando conhecido e permitir corrigir.
3. Mostrar aviso claro de espaço em disco, rede/serviço e uso potencial de GPU/CPU; não iniciar sem consentimento.
4. Criar uma tarefa por capítulo, com fila, progresso real por etapa, pause/cancel/retry, prioridade e limite de concorrência.
5. Só exibir ETA quando existirem amostras suficientes; antes disso, indicar etapa/progresso sem inventar tempo restante.
6. Ao ler, consumir derivados já prontos. Em paralelo, opcionalmente preparar uma pequena janela à frente (inicialmente 2 capítulos configuráveis, não 10 por padrão). Quando um capítulo estiver pronto, emitir notificação do Moku; clique abre a obra/capítulo.
7. Guardar resultados num cache derivado vinculado à identidade e versão da imagem original, modelo, idioma e parâmetros. Ao trocar capa/conteúdo ou limpar cache, não sobrescrever nem modificar as imagens originais.

**Viabilidade da tradução:** tecnicamente possível, mas é uma das funcionalidades mais caras e complexas. OCR sozinho não basta para um resultado “bonito”: precisa detectar e segmentar balões/texto, reconhecer texto vertical/efeitos sonoros, traduzir considerando contexto, remover o texto original (inpainting) e redesenhar o texto em português com lettering/encaixe. Revisão manual pode ser necessária. Tradução ao vivo no scroll não é recomendada; pré-processar em background é a direção correta. Decidir futuramente se processamento é local (mais privacidade, mais uso de GPU/disco) ou serviço remoto (dependência de rede/custos/privacidade).

**Viabilidade do upscale:** possível como recurso opcional, sobretudo para imagens de baixa resolução; não deve ser ativado por padrão. Começar com upscale 2x na página atual e poucas páginas seguintes, cache de derivados, concorrência limitada e opção de desligar. Testar qualidade/latência e o custo real no hardware do usuário antes de permitir lotes grandes. Upscale não recupera detalhes verdadeiros que não existiam no original e pode inventar texturas/linhas.

**WebView de autenticação:** viável em princípio com janela Tauri/WebView2 secundária, porém não deve se tornar um browser embutido sempre ativo nem ser usado para cada request da extensão. Antes de implementar, provar o caminho de autenticação da Blackout Comics e como o contrato da extensão consome cookies/sessão. Restringir domínios, isolar cookies, não registrar credenciais e encerrar a janela após login.

**Cloudflare:** não manter solver pesado executando continuamente só para “deixar ativado”. Preferir solver on-demand com configuração persistente, health-check e feedback explícito de readiness. Um solver não garante acesso a toda proteção, e 502 não é automaticamente Cloudflare.

**Missing Chapters:** o recurso já existe. O trabalho futuro é reduzir o tempo até o resultado, reutilizar cache/consultas e apresentar o que já estiver disponível progressivamente; não recriar o recurso nem adicionar consulta de catálogo que atrase a ficha.

**Recursos e desempenho:** virtualização e decode limitado são candidatos para o Global Search, mas devem ser confirmados por profile. O número observado (~1 GB RAM e picos de CPU ao rolar) não prova vazamento sozinho. Não resolver reduzindo quantidade de resultados, removendo informação ou fazendo polling excessivo.

### 16.5. Plano de execução recomendado

1. Primeiro bloco de correção: ActivityHeatmap/Home, capa do Recent Activity, Popular snapshot/scroll e investigação/correção definitiva do seek. São regressões diretas vistas na sessão.
2. Segundo bloco: ficha/chapters, velocidade do Missing Chapters, gaps existentes e prefetch do leitor; preservar renderização progressiva.
3. Terceiro bloco: extensão counts/backup, Cloudflare/saúde, Blackout auth discovery e otimizações de Global Search/Migrate/pastas.
4. Depois dos blocos, CI integral e uma única nova build Windows de teste. Uma rodada manual agregada valida tudo; não gerar instalador por cada ajuste.
5. Upscale e tradução permanecem roadmap exploratório; antes de desenvolver, fazer prova técnica isolada, medir recursos e definir cache/privacidade/qualidade.
6. Atualizar este plano e manter `PROJECT_CONTEXT.md` byte a byte idêntico no Moku e Tsunagu. Trabalhar somente em forks/branch `work/windows-desktop`; nunca tocar em upstream ou `main`.

**Estado após o feedback:** documentado; nenhuma correção de código, remoção de extensão, migração real, login Discord ou novo instalador foi executado nesta etapa.


## 17. Esclarecimentos de arquitetura — FlareSolverr always-ready e Upscayl local (21/12/2026)

### 17.1. FlareSolverr: resposta à dúvida do usuário e requisito revisado

O usuário costuma abrir o FlareSolverr antes do Suwayomi/Moku, pois não conhece antecipadamente as fontes que terão desafio Cloudflare. Ele quer que o serviço esteja pronto antes de navegar e permaneça pronto durante toda a sessão Moku.

**O que o código do #28 realmente faz:**
- Moku Desktop inicia Tsunagu com MOKU_AUTO_FLARESOLVERR=1; Tsunagu troca o default disabled para managed se a preferência não estiver explicitamente External. Portanto, não é correto dizer que o solver foi esquecido/desligado durante todo o teste.
- A política Managed atual não é always-on: não instala/inicia FlareSolverr quando o Moku abre. Aguarda o primeiro desafio, inicia/instala sob demanda, dá até 45 s à request para esperar readiness, embora o health-check do start permita 120 s, e para o processo filho após 2 min sem uso. Isso cria uma janela real para a primeira tentativa falhar antes do supervisor terminar de instalar/iniciar.
- Backend Log histórico registra conflito na porta 8191 com outra instância FlareSolverr já aberta. O usuário faz exatamente isso manualmente. A hipótese mais concreta para parte dos erros é conflito/ownership/readiness, não ausência total de integração.
- O pin #28 inclui 716c481..., que tenta reutilizar FlareSolverr local externo no port 8191 se /health for válido e o endpoint raiz anunciar versão. Ele não deve adotar nem matar o processo externo. Se a instância do usuário não responder como esperado a esses checks, o Manager poderá continuar reportando conflito/unavailable.
- Logo, a resposta à pergunta “as mensagens Behind Cloudflare foram porque não ligamos FlareSolverr?” é: não simplesmente. O desktop ativa Managed automaticamente e há evidência de tentativa de uso; há, porém, evidência histórica de conflito de porta e o modo atual é iniciado tarde (primeiro challenge), com 45 s de espera. Não atribuir todas as fontes/erros ao solver sem logs da sessão #28.

**Requisito de produto aprovado pelo usuário:** o solver deve estar pronto sempre que Moku estiver aberto. “Sempre ligado” significa manter o servidor FlareSolverr local em idle, não deixar um navegador Chrome aberto o tempo todo. O README oficial do FlareSolverr diz que o server idle usa poucos recursos; quando chega request, cria browser Selenium; há alerta para limitar requests paralelos porque cada browser consome memória; também suporta sessões permanentes que precisam ser destruídas ao final. A implementação deverá:
1. Fazer instalação/preflight de forma assíncrona no startup Moku; não bloquear a prontidão da interface nem deixar a primeira consulta descobrir o setup.
2. Iniciar o serviço gerenciado uma única vez, validar /health e versão, exibir status verdadeiro (Installing/Starting/Ready/Error) e mantê-lo durante a sessão Moku.
3. Reutilizar com segurança uma instância External que o usuário já mantém no localhost, sem adotar propriedade ou encerrar o processo. Se o usuário já inicia o FlareSolverr na porta 8191, a opção External ou Managed+reuse deve funcionar sem conflito.
4. Parar somente o processo que o Moku criou quando Moku for fechado. Não desligar uma instância pertencente ao usuário.
5. Limitar concorrência de browsers e reutilizar clearance/user-agent/cookies sem armazenar ou imprimir tokens em logs. Sessões permanentes só com estratégia de expiração/fechamento.
6. Manter modo opcional Stop after idle, mas não forçar idle stop como padrão desktop do usuário.
7. Diferenciar desafio Cloudflare 403/503 de 502, timeout, no-results e source error. FlareSolverr não promete resolver todo captcha/anti-bot; não remover fontes por um erro isolado.

**Aceitação:** ao abrir Moku, o estado informa Ready antes do usuário começar a navegar, ou explica progressivamente instalação/erro; uma fonte desafiante resolve na primeira chamada quando compatível; uma instância externa preexistente não provoca conflito nem é encerrada ao fechar Moku; servidor não usa browser continuamente em idle; várias fontes não abrem browsers ilimitados.

### 17.2. Upscayl: integração com a instalação existente

O usuário já possui Upscayl no Windows e quer automatizar seu motor no Moku para que páginas processadas sejam usadas pelo leitor sem executar manualmente a GUI.

- O caminho viável é invocar o CLI/engine do Upscayl como processo externo. O FAQ oficial chama a CLI de upscayl-ncnn; o app desktop utiliza binário upscayl-bin e monta argumentos de input/output, escala/modelo, GPU, formato e tile. Não automatizar cliques da interface nem presumir que o CLI já está no PATH.
- Fazer descoberta da instalação e teste explícito do executável/modelos. Permitir selecionar caminho caso necessário. Não empacotar nem baixar engine/modelos antes de verificar versão, licença e compatibilidade.
- Upscayl usa NCNN/Vulkan e precisa de GPU compatível. A RTX 2060 é o dispositivo esperado para aceleração deste PC, sujeito à detecção Vulkan/driver no momento da prova. Modelos AI estimam/inferem detalhes; não recuperarão informação verdadeiramente ausente nem são garantia de maior fidelidade.
- Pipeline de imagem recomendado:
  1. Baixar página original e guardar seu hash; jamais sobrescrever o original.
  2. Criar derivado upscale com o Upscayl.
  3. Detectar regiões de texto/balloons e executar OCR no original e, se ajudar, no derivado aumentado, escolhendo resultado por confiança.
  4. Traduzir com contexto/glossário da obra e consistência de nomes.
  5. Fazer inpainting para remover o texto original sobre o derivado em alta resolução.
  6. Compor o português com lettering adequado diretamente na resolução final.
- Assim, upscale precede a composição final da tradução; o OCR pode ser executado em paralelo ou comparar original/upscale. Não aplicar upscale sobre texto PT-BR já composto, porque ampliaria/deformaria o lettering.
- Resultados ficam em cache derivado separado, indexados por hash da origem, versão do modelo, escala, versão de OCR/tradução e parâmetros. O leitor usa automaticamente o derivado se estiver completo e corresponder à origem; caso contrário lê a página original imediatamente.
- A fila de Downloads deve ter tipos separados para arquivo offline original, upscale, tradução e processo combinado, mostrando etapa por capítulo, progresso, pause/cancel/retry, prioridade e ETA apenas depois de métricas reais.
- Preparação manual do intervalo (ex. capítulo 5 a 15) deve ser possível. O prefetch automático durante leitura começa conservadoramente em 2–3 capítulos configuráveis/adaptativos, não 10–15 por padrão. O trabalho de background deve recuar quando leitor estiver ativo/CPU/GPU/memória ocupadas, mas continuar avançando sem o usuário esperar.
- Prova técnica antes de integrar ao leitor: poucas páginas e um único capítulo; comparar qualidade, custo GPU/RAM/tempo e saída OCR/inpainting/lettering. Preservar a versão original em todo cenário.

### 17.3. Estado
- Somente requisito/arquitetura documentados; nenhum código, configuração local, instalação Upscayl, modo FlareSolverr ou dados do usuário foi alterado nesta etapa.
- Continuar apenas nos forks mYagoSec/Moku e mYagoSec/Tsunagu, branch work/windows-desktop; contexto compartilhado byte a byte idêntico; não tocar em main/upstream.

## 18. Escopo aprovado — qualidade visual, upscale e preparação (21/12/2026)

O usuário aprovou as seguintes funcionalidades como roadmap. São requisitos novos; não estão implementados ainda.

### 18.1. Laboratório de upscale por obra

- Integrar a CLI/engine do Upscayl já instalado no Windows; não automatizar a GUI. Detectar executável, modelos e aceleração disponível; pedir caminho pela UI somente se autodetecção falhar.
- Usar o modelo voltado para Anime como modelo padrão deste fluxo.
- Permitir selecionar uma página específica ou uma página aleatória da obra.
- Comparar original 1x com versões 2x, 3x e 4x quando suportadas. Identificar corretamente o método efetivo: modelo/fator nativo ou upscale maior seguido de redução.
- Comparação lado a lado ou slider sobre a mesma página, com viewport, zoom e pan sincronizados para avaliação justa.
- Após comparação, o usuário escolhe o resultado preferido e salva um perfil por obra. Cada obra pode ter fator diferente. Permitir reteste e manter escolha anterior até substituição explícita.
- Não processar toda a biblioteca automaticamente. Começar com poucas páginas e custo medido.

### 18.2. Apresentação no leitor após upscale

- Criar modo **Tamanho visual original**: compensar automaticamente o fator de upscale somente na apresentação, mantendo o master upscaled em resolução integral e sem salvar uma versão reduzida.
- Manter opções explícitas e separadas: **Pixels 1:1**, **Ajustar à largura** e possivelmente aumento sutil acima do tamanho visual original.
- Aplicar consistentemente em single page, double page, long strip e PDF, sem reset inesperado entre capítulos.
- A comparação de qualidade deve usar exatamente o mesmo enquadramento/tamanho, não zoom manual diferente.

### 18.3. Apresentação do derivado upscaled no tamanho visual original

Esta tarefa se refere especificamente às páginas processadas por upscale, não a uma reformulação genérica do zoom das imagens originais.

- Quando o original tem dimensões W×H e o modelo gera um derivado 2x/4x, o modo **Tamanho visual original** deve compensar o fator na escala de exibição e manter aproximadamente a dimensão física/visual da página antes do upscale.
- O leitor deve renderizar diretamente do master upscaled em resolução integral, com uma única etapa de downsampling/apresentação de alta qualidade. Não gerar, salvar, reencodar ou reutilizar uma cópia reduzida como se fosse o master.
- Preservar filtros adequados a line art, retículas e letras. Evitar múltiplas reamostragens, thumbnails e bitmaps de baixa resolução como fonte para a renderização final.
- Ao ampliar, o usuário deve poder aproveitar a resolução completa do derivado. Ao voltar ao tamanho visual original, a escala é calculada a partir do master, não a partir de uma versão previamente reduzida.
- Comparar original e derivado no mesmo enquadramento, dimensão visual, viewport e pan. Testar Single, Double e Long Strip, sem alterar o arquivo original nem o arquivo upscaled.

**Limite técnico:** reduzir a quantidade de pixels apresentada em tela sempre combina amostras; não é possível mapear matematicamente todos os pixels do derivado 2x/4x para a mesma quantidade de pixels físicos. A exigência é preservar integralmente os arquivos original e upscaled e evitar qualquer perda destrutiva ou degradação visual perceptível evitável na renderização.

### 18.4. Cache e não destrutividade

- Nunca modificar/substituir os bytes da página original ou do master upscaled.
- Não salvar cópia reduzida para exibição; fazer downsampling somente na renderização a partir do master integral.
- Armazenar derivados separados, identificados por hash original + engine/modelo/versão/fator/parâmetros.
- Reader carrega derivado somente se completo e compatível; usa original instantaneamente se não estiver pronto.
- Permitir comparação original/processado no leitor com zoom e pan sincronizados.
- Limpeza de cache nunca apaga original, biblioteca, histórico ou progresso.

### 18.5. Central de preparação e fila

- A ação de preparação deve existir na ficha e no leitor, sem adicionar ícones permanentes desnecessários à sidebar.
- Selecionar intervalo inclusivo de capítulos, ou capítulo atual.
- Fila em Downloads distingue offline original, upscale, tradução e combinação; tarefas por capítulo/etapa com estado e progresso verdadeiros.
- Pause/cancel/retry/prioridade, notificação clicável e ETA somente com amostras.
- Continuar leitura enquanto processamento avança. Limites de concorrência/GPU/RAM/CPU/disco; trabalho cooperativo que reduz ritmo quando leitor está ativo.
- Prefetch automático inicial 2–3 capítulos, configurável e adaptativo; nunca lote grande silencioso.

### 18.6. Tradução/redesenho futuro

Pipeline de capítulos separado: original → upscale derivado → detecção/segmentação + OCR → tradução contextual/glossário → inpainting → lettering PT-BR na resolução final. Não executar OCR em tempo real no caminho crítico do leitor. Não fazer upscale depois do lettering. É um marco próprio e mais complexo do que o upscale isolado.

### 18.7. Ideias complementares aprovadas

- Comparação original × processado por slider/lado a lado, sempre com enquadramento sincronizado.
- Gerenciador de armazenamento por originais, downloads, miniaturas e derivados; limpar derivados recalculáveis sem tocar em originais ou progresso.
- Painel de saúde de extensões com classificação (temporária, Cloudflare, erro de extensão, domínio alterado, encerrada, busca vazia) e retry/backoff controlado; uma fonte lenta não deve bloquear as outras.
- Histórico diário clicável no ActivityHeatmap para listar obras/capítulos e total lido; manter label “Chapters”, não “Episodes”.

### 18.8. Priorização e execução

1. Definir e validar a apresentação dos derivados upscaled em Tamanho visual original, preservando integralmente o master de alta resolução.
2. Fazer POC pequena do Upscayl Anime, comparando fatores e medindo qualidade visual e custo.
3. Criar laboratório de comparação e perfil por obra.
4. Criar modo Tamanho visual original e manter modos 1:1/Ajustar à largura.
5. Integrar derivados de modo transparente com fallback instantâneo.
6. Criar fila adaptativa e gerenciador de armazenamento.
7. Avançar na tradução em marco separado.

Não conflitar com P0 anteriores do plano (seek, ActivityHeatmap, Recent Activity e Popular snapshot); mantê-los abertos e resolver em blocos funcionais coerentes. Não criar Setup de teste por protótipo isolado: CI normalmente e validação Windows agregada após marco substancial. Medir antes/depois em PC real; não alegar benefício sem medidas.

**Estado:** escopo aprovado e documentado; nenhuma mudança funcional, instalação local, processamento de páginas ou novo Setup foi realizado nesta atualização.



## 19. Bloco funcional — correções de Home, capas, seek e Popular (21/12/2026)

### Implementado
- **Recent Activity / capas:** nova resolução por mídia prioriza override explícito, capa atual carregada da biblioteca e, por último, URL gravada na sessão histórica. ID da mídia é passado ao Thumbnail para cache-busting. Helpers e testes adicionados.
- **ActivityHeatmap:** sem aumentar o painel de 152 px, o componente passa a ocupar apenas a altura restante depois do rótulo; o layout reserva menos espaço para linhas auxiliares e gaps; legenda alinhada à esquerda e não comprimível. Teste de dimensionamento compacto adicionado.
- **Seek:** removida a expiração prematura de 0 ms do guard do clique nativo posterior ao pointerup. O clique físico correspondente é consumido pelo guard; teclado (detail 0) continua com seu fluxo próprio. Teste cobre persistência do guard após mudança de event loop.
- **Popular:** Shuffle manual retirado; ordem original dos resultados é mantida e o snapshot não registra mais uma ordem embaralhada. A restauração do scroll deixa de esperar todas as fontes terminarem quando os resultados já carregados permitem restaurar o alvo. Helper e três testes adicionados.

### Commits Moku
- `9791250d0d1da9392d50e6c84c406e7e493c3887` — Recent Activity e ActivityHeatmap.
- `7c41145cbdeaff249a82867f82f8f8a797531ed7` — guard de seek e remoção do Shuffle; o CI encontrou três referências antigas a `pointerClickTimer` no handler.
- `b22b6cebf36e42205651ee09ccdd162f9505df56` — restauração do viewport Popular.
- `f5b2e0beacfa75504bdb4c70381d0b8a2d367052` — registra `popularLoading` como dependência reativa do efeito de restauração.
- `abf815d2c6bae5226c537936d35abb6516ea8f38` — remove as referências de timer remanescentes no `onSegClick`.

### CI e limites
- Moku Desktop Validation #623 / run `50916004475` no commit `9791250`: **completed/success**.
- Moku Desktop Validation #624 / run `50916211538` no commit `7c41145`: **completed/failure**, por três erros TypeScript de referências antigas a `pointerClickTimer`; corrigido em `abf815d`.
- Runs #625 e #626 foram cancelados após pushes seguintes, não aprovam nem reprovam a versão final.
- Run #627 / `50916534791`, no HEAD `abf815d`: **completed/success**. Diagnósticos Svelte/TypeScript, checagens de tradução, testes unitários e build frontend de produção passaram.
- Não foi criado Setup. Nenhuma validação visual ou medição integrada do Windows ocorreu ainda.

### Pendências que continuam abertas
- **P0 Seek:** a proteção contra duplo clique foi corrigida, mas o bug de mapeamento/seleção ainda não pode ser considerado resolvido sem validar 13/36, 28 e 34/46. Caso persista, investigar track geometry, pointer coordinates, RTL, pageGroups, long-strip e sincronização com eventos do leitor.
- **P0 ActivityHeatmap:** a correção de layout está em código/teste; falta confirmar legibilidade real em 125% e ultrawide. O painel histórico ao clicar num dia ainda não existe.
- **P0 Recent Activity:** a nova resolução está em código/teste; falta confirmar atualização após alterar capa na ficha, mantendo override e cache corretos.
- **P0 Popular:** remoção do Shuffle e restauração antecipada do viewport estão em código/teste; ainda falta testar retorno da ficha com os mesmos cards, ordem e scroll, inclusive quando fontes lentas continuam em background.
- Não gerar outro instalador até finalizar um bloco substancial e obter CI integral verde. A rodada Windows deve ser agregada, não um teste manual por commit.



## 20. Histórico diário clicável — Moku/Tsunagu (21/12/2026)

**Implementado no código; validação manual no Windows pendente.**

- Moku commit `8324fa23b549b0752767b998ffc8d675cdafbd7f`: o ActivityHeatmap agora permite selecionar um dia passado e abre painel com total oficial, obras, capítulos e tempo das sessões. A busca de detalhes só ocorre após o clique. Os capítulos/obras são agrupados e podem abrir o capítulo no leitor.
- Os dias futuros são desabilitados. A faixa é calculada em meia-noite local até a meia-noite seguinte, avançando por data de calendário (não somando 24 h fixas).
- Tsunagu commit `b1432d934b6e42f5ad011d90a77af062e067f59c`: `readingSessions` oferece `after` inclusivo e `before` exclusivo, com `countedOnly`; `history.ListRange` filtra no SQLite por `ended_at` e mantém o limite máximo de 1.000 resultados.
- `countedOnly` impede que registros importados não contados sejam somados de novo quando seus totais já estão preservados no histórico diário agregado. O painel usa o total oficial das estatísticas e sinaliza a parcela sem detalhes atribuíveis. Registros ocultos/importados podem fazer o detalhe por obra ficar abaixo do total do heatmap; isso não altera a estatística.
- Os novos testes cobrem limite de data inclusivo/exclusivo, filtro de importação, agrupamento por obra/capítulo, somas e datas locais inválidas.
- Moku Actions #628 / run `50923481310`: **success** — zero erros Svelte/TypeScript, i18n passou, os quatro testes novos passaram e o build de produção estático foi concluído.
- Tsunagu Actions #657 / run `50923189400`: sandbox **success** e backend `build / vet / test` **success**; o cross-compile ainda estava em andamento na última checagem. A confirmação final do workflow deve ser registrada assim que o job fechar.
- Pendências manuais: comportamento visual/teclado do painel, dias vazios e importados, clique para abrir capítulo, zona local/zoom; o teste do seek com alvos anteriormente problemáticos continua obrigatório e não foi resolvido por este marco. Nenhum Setup foi criado.


## 21. Busca Global como modo de migração individual — 21/12/2026

Implementado e validado por CI; validação manual agregada no Windows pendente.

- Moku commits 65f9bb669d456e102c8a91f905448fa00553b732 e 7bc30ae7505aaffc0b21e7d19801cfb3357b0f70.
- A migração individual iniciada pela ficha usa a aba Keyword da Busca Global em modo de migração, exclui a fonte atual, respeita idiomas/conteúdo da busca global e mostra a contagem da obra de origem.
- keywordSearchSession.ts agora mantém snapshots por escopo: global e uma chave por identidade de migração (mediaId, extensionId e sourceEntryId); LRU limitado a oito. A busca normal preserva seu próprio resultado/página/filtro/scroll enquanto o usuário consulta candidatos.
- KeywordTab captura o escopo inicial; o cancelamento limpa o snapshot da migração após a navegação concluir, para não ser recriado no teardown sob outro escopo.
- A confirmação usa o mesmo ID canônico da extensão que a contagem dos cards da Busca Global, reutilizando o cache/Promise de inventário por extensão + sourceEntryId. O total considera a lista completa, inclusive extras/duplicatas; usa chapterCount como fallback quando não há array de capítulos.
- O total da fonte de origem vem da lista já carregada na ficha e acompanha a sessão durante a navegação.
- Teste novo verifica isolamento de snapshots normal × migração e limpeza seletiva.
- Moku Actions #629 (50927959624) falhou por erro de narrowing nullable em SeriesDetail; corrigido em 7bc30ae.
- Moku Actions #630 (50928262127) success: Svelte/TypeScript, i18n, unit tests e production build passaram.
- Pendências manuais: conferir contagem da obra atual e candidatos, retorno do candidato, voltar na confirmação, cancelar e verificar que a busca comum mantém seus resultados/scroll. Nenhum Setup criado.
- Escopo não incluído: SourceMigrateModal.svelte é migração em lote de várias obras; não foi modificado. Fazer auditoria separada para decidir se esse fluxo também deve virar uma busca global, evitando misturar buscas por título ou fan-out de consultas.


## 22. Seek no Long Strip — alinhamento à linha de leitura (21/12/2026)

**Implementado e aprovado pelo CI; validação manual agregada no Windows pendente.**

- Moku commits `77c411862568c22f2c88b7272abef46078ab14bb` e `911951bc6ab56dde86ca8f5a8868baec16f2eeb1`.
- Causa concreta: `LongstripViewer.scrollToFlatIndex` alinhava o topo da página à viewport, enquanto `PageView.measureScroll` determina a página ativa pela linha central. Isso podia fazer o estado/página ativa divergir da página escolhida após o seek.
- Novo helper `readLineAlignmentDelta` / `alignElementToReadLine` alinha o centro do destino à linha usada para rastrear o leitor. PageView mantém o ponto alinhado enquanto imagens carregam com `holdPosition`; o usuário retoma o controle ao interagir/rolar.
- Quatro testes novos cobrem alinhamento central, fração restaurada, clamp da fração e geometria inválida.
- Action #631 (run `50929395445`) falhou por tipo DOM `Element` vs `HTMLElement`; corrigido em `911951b`.
- Action #632 (run `50929550031`) **success**: Svelte/TypeScript, i18n, unit tests e production build.
- Escopo preciso: corrige a referência de alinhamento do Long Strip. Não comprova nem resolve automaticamente os saltos Single/Double descritos pelo usuário. O teste desses modos permanece P0 e requer validação agregada no Windows. Nenhum Setup foi gerado.

## 23. FlareSolverr sempre pronto no Moku Desktop — 21/12/2026

**Implementação funcional e CI integral aprovados; validação manual agregada no Windows pendente.**

- Tsunagu commit `bda2be43b560dc7a3b6c848665389814d9a66a83` adiciona `ApplyConfigWithAlwaysReady`. A configuração normal `ApplyConfig` preserva o Managed sob demanda. O launcher Moku já passava `MOKU_AUTO_FLARESOLVERR=1`, agora interpretada como política always-ready durante a sessão Desktop.
- O serviço é instalado/iniciado e verificado de forma assíncrona, sem bloquear o backend nem a prontidão da UI. Durante a sessão, o supervisor mantém o servidor HTTP disponível e verifica a saúde periodicamente. Os requests de resolução continuam sob demanda; o requisito não significa manter um browser Chrome/Selenium aberto em idle.
- O manager tenta reutilizar uma instância FlareSolverr local válida por `/health` e versão antes de exigir a cópia empacotada. Não baixa outra cópia, não adota PID e não encerra a instância externa. Porta ocupada por serviço não verificável continua sendo conflito conservador. No shutdown, só encerra um processo filho que ele próprio iniciou.
- A versão exibida para uma instância externa é a versão real anunciada pelo serviço, mesmo quando a cópia local está instalada.
- Tsunagu commit `3acbacdf318bc32e9ffecf194023e49453365535` reforça dois casos de teste: reuso sem instalação local e preservação da versão externa com cópia empacotada presente.
- Moku commit `6d3eeefb7372689212f1fb9d17f64933c0b52a9a` corrige o comentário no launcher; a flag original permanece sem mudança.
- CI: Tsunagu PR Action #660 e Actions #661 (push, run `50934412033`) e #662 (PR, run `50934418529`) concluíram **success completos**, incluindo backend build/vet/test, cross-compile e sandbox/Gradle. Moku Action #633 / run `50934419012` terminou **success**.
- Requisito manual: abrir Moku Test e confirmar estado Running antes de navegar; testar resolução de desafio real; repetir com FlareSolverr externo na 8191; fechar o Moku e verificar que a instância externa não foi encerrada. Testar também quando não há serviço externo para confirmar instalação/início gerenciado. Não considerar o recurso universalmente validado até esta rodada.
- Nenhum Setup foi criado; nenhum dado original do Suwayomi foi tocado.

## 24. Leitor — zoom paginado e rolagem interna do seletor de capítulos (21/12/2026)

**Implementado e aprovado pelo CI; inspeção visual e validação de navegação no Windows pendentes.**

### Nitidez Single/Double
- Moku commit `100d919865b7906c13622a4327461f388594afe7` muda SingleViewer e DoubleViewer de `transform:scale(zoom)` para CSS `zoom` de layout no wrapper, mantendo o transform só para pan. Long Strip já usava zoom de layout na imagem.
- O objetivo é solicitar uma pintura do raster no tamanho final, em vez de ampliar apenas uma camada previamente composta. É uma hipótese técnica com base na diferença de implementação; não afirmar ganho visual antes de comparar no Moku Test.
- Moku commit `43ae4556d3e5f0ce0670dbef23ef5486589b7122` separa `zoomPanOffset` em `readerZoomLayout.ts` sem imports do estado do leitor. A primeira versão do teste importava `zoomHelpers.ts` e puxava uma cadeia do backend; Actions #634 mostrou 336/337 testes verdes e falha de carregamento de módulo no único teste novo. O cálculo foi isolado, e não mascarado.
- Moku Action #635 / run `50944304824` concluiu diagnósticos, i18n e testes com success; foi cancelado durante o build de produção após novo push, portanto não é a aprovação final.
- Moku commit `7c459fa44a700516b0097847c7861e90e4e779ec` adiciona a rolagem inicial do ChapterPicker calculada diretamente em `listEl.scrollTop`, sem `scrollIntoView` nos ancestrais; helper e testes cobrem centralização, limites, lista curta e geometria inválida.
- Moku Action #636 / run `50944418849` no HEAD `7c459fa`: **success completo** — Svelte/TypeScript, traduções, testes e build frontend estático de produção.

### Limites e rodada manual obrigatória
- O ajuste de zoom não altera o cache nem os bytes das páginas originais. Validar em Moku Test resolução visual de texto/retículas e nitidez em 90%, 100%, 110%, 125% e 150%, zoom in/out, retorno a 100%, pan e centralização sob cursor, Fit Width/Height/Screen/Original em Single e Double. Comparar com Long Strip. A nitidez não foi validada visualmente ainda.
- O scroll do seletor agora fica confinado à lista, mas não há prova de que `scrollIntoView` tenha causado o relato de capítulo errado. Testar a seleção do capítulo 13 em uma obra de 36 e a região do capítulo 28; conferir nome/ID aberto. Não alterar sort/identidade de capítulos sem reprodução.
- **Seek de páginas Single/Double segue pendente:** testar alvos 20/33, 28 e 34/46, clique e arraste, RTL e ambos os estilos. A auditoria estática não encontrou divergência óbvia entre o slot físico, `pageGroups` e `jumpToPage`; não aplicar mudança geométrica especulativa.
- Nenhum Setup foi gerado. Agrupar a validação no Windows com os demais P0; nenhum dado original do Suwayomi foi tocado.


## 25. Migração em lote integrada à Busca Global — 21/12/2026

**Implementada no Moku Desktop; CI integral verde; validação manual agregada no Moku Test pendente.**

- A auditoria encontrou uma divergência entre migração individual e em lote: a individual usava a Busca Global existente; `SourceMigrateModal.svelte` executava uma busca própria em matriz título × fonte.
- Moku commit `1fe1470af53bf5b011fe50cff132ba6f9b8b8793` encaminha a descoberta de candidatos em lote para a aba Keyword de `/browse`, título por título. As fontes selecionadas, o tipo de conteúdo e os filtros/idiomas da Busca Global continuam sendo respeitados.
- A escolha de uma obra é gravada como seleção manual no `SourceMigrationDraft` existente. O fluxo avança para a próxima obra não resolvida; também permite pular uma obra e voltar à revisão. Um namespace de snapshot independente por obra protege resultados, filtros e posição de rolagem.
- O rascunho é salvo pela persistência existente, vinculada à URL do servidor. A revisão reabre o modal original e reconstrói as correspondências sem repetir a antiga matriz de buscas. O job no servidor, snapshots de capítulos, retomada, progresso e transferência de bookmarks continuam usando a implementação anterior.
- Moku commit `13bbf48c32c2639a94276e0044e5371559fed0a3` remove o botão redundante e identifica explicitamente a ação de retorno à revisão.
- Action #637 / run `50947615584` no commit `1fe1470`: **success** em diagnósticos Svelte/TypeScript, traduções, testes unitários e build de produção.
- Action #638 / run `50947811994` no HEAD final `13bbf48`: **success** no job completo, incluindo testes unitários e build de produção.
- Tsunagu não recebeu alterações de código; esta integração é da camada Moku Desktop. Os `PROJECT_CONTEXT.md` de Moku e Tsunagu receberam o mesmo texto e precisam permanecer byte a byte idênticos.
- Validação manual pendente no Moku Test: grupo com múltiplas obras, seleção em diversas fontes/idiomas, resultado e capítulos do candidato, títulos sem correspondência, pular/retomar revisão, reabertura após encerrar o app e persistência do rascunho. Depois, executar somente em perfil/backup de teste e conferir leitura, bookmarks e capítulos especiais transferidos. Não gerar Setup antes de acumular validações funcionais relevantes.
- Nenhum dado original do Suwayomi foi lido para alteração ou modificado; não houve mudança de banco, formato de backup ou serviço backend.



## 26. Migração em lote — corrigir semântica de “pular” (21/12/2026)

**Corrigido e aprovado pelo CI; validação interativa agregada no Moku Test pendente.**

- A auditoria do fluxo integrado identificou que o botão antigo **Skip title** marcava a obra com `excluded: true`, o que equivalia a excluir a obra permanentemente da migração. Isso não correspondia à ação “pular” temporariamente.
- Moku commit `3b73ffe0d676cfcd75dac221305cd67ed9475dae` altera o rótulo para **Skip for now** e mantém a obra elegível: sem candidato escolhido, `excluded: false`, no mesmo `SourceMigrationDraft`. O fluxo avança para a próxima obra e permite que **Search missing titles globally** pesquise novamente a obra pulada.
- A geração das chaves da matriz de tarefas, a busca do próximo índice e a transição de pulo foram extraídas para `batchMigrationSearch.ts`. Os novos testes conferem chaves compatíveis com `sourceMigrationTaskKey`, avanço sem repetir títulos correspondidos/excluídos, elegibilidade após pular, preservação dos outros itens e limites de índice.
- A estrutura de `keywordSearchSession.test.ts` também foi normalizada para manter os testes de migração individual e de lote no nível superior.
- Moku Action #641 / run `50948899089`, no commit `3b73ffe`: **completed/success** — Svelte/TypeScript, traduções, testes e build de produção.
- Tsunagu não teve alteração de código; o Action #663 / run `50947996140` permanece em execução no cross-compile de backend. Build/vet/test e Gradle concluíram success.
- Validação manual pendente: pular uma obra, terminar a sequência, retornar à revisão e pesquisar os títulos ausentes; conferir que a obra pulada volta à fila, enquanto uma exclusão explícita continua excluída. Testar também reabertura do rascunho e preservação das correspondências já escolhidas, usando perfil isolado.
- Nenhum Setup foi gerado; não houve alteração nos dados originais do Suwayomi.

## 27. Busca Global — limitar prioridade de imagens e concorrência ao paginar (21/12/2026)

**Implementado no Moku Desktop; CI integral verde; validação de desempenho no Windows pendente.**

- A prioridade de capa em `KeywordTab.svelte` era calculada por índice local de cada fonte (`index < 12`), não pelo conjunto da Busca Global. Como cada fonte renderiza inicialmente seis resultados, cada trilho podia promover todos os seus cards a `fetchpriority=high`. Moku commit `b4c8e9163092f33881d07cce08e7e0a0cda3b834` muda para índice global e limita a prioridade alta aos primeiros oito cards de toda a tela. Não corta resultados nem altera a ordenação, filtros, cache ou URLs.
- A paginação também estava usando `Promise.allSettled` para todas as fontes com páginas restantes, sem limite de concorrência. Moku commit `2d4a779ae17612066defe528bbe3ac2a848b5d2e` reutiliza `runKeywordTasks` e o pool já configurado para quatro tarefas simultâneas; `finally` encerra o estado mesmo após cancelamento/falha. A deduplicação e os cursores por fonte continuam preservados.
- Novo teste confirma oito prioridades altas no total através de vinte trilhos × seis cards. Os testes existentes do worker pool verificam o teto de quatro e o cancelamento de tarefas ainda não iniciadas.
- Action #645 / run `50949950480` no commit `2d4a779`: **success integral**, incluindo diagnósticos, traduções, testes e build de produção.
- Validação de campo ainda necessária: em Moku Test, executar uma busca com muitas fontes, rolar por várias páginas, conferir prioridade das capas e observar a concorrência durante carregamento incremental. Não declarar melhora medida de CPU/RAM sem profiler/sessão equivalente.
- Sem Setup, sem alterações no Tsunagu backend e sem tocar dados originais do Suwayomi.

## 28. Busca Global — expansão de cards por trilho de fonte (21/12/2026)

**Implementado no Moku Desktop; CI integral verde; validação de interação/desempenho no Windows pendente.**

- O sentinel global de renderização fazia cada aproximação do fim vertical expandir seis cards em todas as fontes de uma vez. Isso podia criar uma onda de componentes e imagens distante dos trilhos que estavam sendo consultados. Moku commit `095c882fe4cfe3cd881f993100a72ebe7340c76e` remove o contador compartilhado e usa contagem independente por source ID.
- Cada trilho horizontal agora tem sentinel próprio, observado contra o próprio `sourceGroupGrid`, com 240 px de margem à direita. Ao chegar perto do fim daquele trilho, apenas a fonte correspondente expande mais seis resultados. O sentinel vertical da página segue responsável pela busca da próxima página remota; não houve corte de resultados nem redução arbitrária de fontes.
- O snapshot preserva a contagem de expansão por fonte para a navegação de abrir ficha/voltar; snapshots anteriores continuam compatíveis pelo campo legado `renderCount`. Teste novo cobre persistência e cópia defensiva dos contadores por source ID.
- Action #648 / run `50951023024` no commit `095c882`: **success integral**, incluindo diagnósticos, traduções, testes unitários e build de produção.
- Teste de campo ainda necessário em Moku Test: arrastar/rolar horizontalmente cada trilho, confirmar expansão isolada por fonte, funcionamento do sentinel de paginação vertical e restauração de scroll/contagens ao abrir uma obra e retornar. Fazer comparação equivalente de CPU/RAM; não declarar ganho medido antes de coletar profiler.
- Sem Setup, sem mudança do backend Tsunagu e sem tocar dados originais do Suwayomi.

## 29. Busca Global — eliminar cópia temporária ao contar resultados (21/12/2026)

- O cabeçalho da Busca Global usava `flatMap` para materializar uma lista completa de todos os resultados, embora só consultasse `.length`. Moku commit `5a0e9c2d35a1cbaa950d39b3c60f2b5cdb70caad` substitui isso por `countKeywordResults`, que soma comprimentos por fonte e evita a alocação de um array temporário com todos os cards a cada atualização.
- O helper mantém resultados repetidos por fontes distintas no total. Testes cobrem grupos vazios e duplicatas entre fontes. Action #647 / run `50950720428`: **success integral**.
- Não atribuir ganho quantificado de CPU/RAM ao ajuste sem benchmark/profiler; a alteração é uma redução objetiva de alocação e mantém o total visível inalterado.

## 30. Home e leitor — reduzir trabalho do histórico e limpar seek cancelado (21/12/2026)

**Implementado e aprovado pelo CI; validação visual/interativa no Windows pendente.**

- Recent Activity escolhia cinco obras distintas por meio de `filter + findIndex`, repetindo a busca pelo início do histórico para cada sessão. Moku commit `e5f3be8538a4623774ba82a5da7b1793136958a9` substitui por `firstUniqueMangaSessions`, uma passagem com `Set`, preservando a primeira sessão de cada obra e interrompendo assim que reúne cinco. Testes cobrem limite, ordem, lista vazia e imutabilidade. Não altera os dados do histórico nem a resolução da capa.
- O leitor tinha um caso de interação: após `pointercancel`, `clickPending` podia ficar ativo apesar de não haver click nativo a consumir, suprimindo o próximo clique legítimo. Moku commit `e5f3be8538a4623774ba82a5da7b1793136958a9` adiciona a distinção entre pointerup e cancel; commit `e310f700774b1052a7c7c370b928604818a37b91` conecta o estado real do `ReaderProgressBar`. Novo teste garante que pointercancel não suprime o clique seguinte.
- Action Moku run `50957174275` no commit `e310f70`: **success integral** — diagnósticos Svelte/TypeScript, traduções, unit tests e build de produção.
- Limite importante: o bug P0 de seleção/mapeamento errado no seek Single/Double **continua aberto**. Esta correção resolve somente a proteção após cancelamento do gesto. Testar alvos 20/33, 28, 34/46, clique/arraste e RTL no Moku Test; não declarar o destino corrigido com base nesta CI.
- Nenhum Setup ou benchmark foi criado nesta etapa; validação integrada e comparação equivalente de desempenho continuam necessárias.


## 31. Popular Right Now — preparar somente os cards renderizados (21/12/2026)

**Implementado e aprovado pelo CI integral; validação visual e medição no Windows pendentes.**

- O componente pai preparava `_priority` com um `map` sobre toda a coleção Popular, com teto de 3.000 obras, embora o `KeywordTab` monte inicialmente 48 cards e expanda em blocos. O campo só era consumido pelo `Thumbnail` dos cards renderizados.
- Moku commit `b8d33380a96cb14b0626655b92fca9df347e1c53` passa a entregar a lista sem cópia ao `KeywordTab` e aplica o limite de renderização antes de anexar as prioridades das capas. A mudança mantém a ordem e o mesmo conjunto de oito imagens prioritárias, sem mutar os objetos recebidos.
- Foram adicionados testes com 3.000 resultados e janela de 48 cards, cobrindo ordem, limite, prioridade, imutabilidade e entradas inválidas.
- Moku Action #654 / run `50959474961`: **success integral** — Svelte/TypeScript, traduções, unit tests e build de produção.
- Isso reduz o número de objetos preparados por atualização para o tamanho da janela visível; não é uma medição de CPU/RAM nem prova ganho perceptível sem uma sessão equivalente no Moku Test. Próximo teste: busca Popular com muitas fontes, expansão vertical, retorno de ficha, ordem e capas; coletar profiler frio/quente.
- Sem Setup, sem mudança do backend Tsunagu e sem tocar nos dados originais do Suwayomi.


## 32. Biblioteca — menu completo de pastas e New Folder sem sinal duplicado (21/12/2026)

**Implementado e aprovado pelo CI integral; validação visual/interativa no Windows pendente.**

- Removido o limite de quatro pastas no menu contextual da obra e removido o submenu `More folders N`. Todas as pastas visíveis agora ficam no mesmo menu e seguem a ordem salva da Biblioteca. Quando a obra pertence à pasta que está aberta, `Remove from [folder]` aparece primeiro; as demais mantêm sua ordem relativa.
- O helper testável `orderLibraryContextFolders` cobre a pasta atual na primeira posição, preservação da ordem das restantes, ausência de pasta ativa/ID obsoleto e ausência de mutação da lista original.
- O `ContextMenu` tem opção de rolagem interna para os menus da Biblioteca, calcula altura máxima de acordo com viewport e zoom, reposiciona após limitar a altura e permite nomes longos sem truncamento.
- O seletor de pastas mostrava `+` no texto `New Folder` além do ícone `Plus`. A chave `series.actions.newFolder` foi corrigida em inglês e chinês para manter somente o ícone.
- Moku commit `8619b9391f060ce7f3e59d82bb257492ae1ab3d5`; Moku Action #656 / run `50960315549`: **success integral** — Svelte/TypeScript, traduções, unit tests e build de produção.
- Validar no Moku Test: menu com mais pastas que a altura disponível, scroll interno, último item clicável, mouse/teclado, retorno/fechamento; confirmar pasta ativa em primeiro, restantes na ordem visual salva e apenas um símbolo de + em New Folder. Sem Setup, sem modificação do backend Tsunagu e sem alteração dos dados originais do Suwayomi.


## 33. Leitor — captura global do click de arraste e mapeamento explícito de slots Double (22/12/2026)

**Duas correções implementadas e aprovadas pelo CI integral; P0 do destino errado permanece aberto até validação real no Moku Test.**

- Moku commit `d0511bd86f2fc96d5ff08d4fcc43a257a147eb36` resolve um caso de interação: ao arrastar entre botões irmãos, o `click` nativo pode ser direcionado ao ancestral comum da barra e escapar do handler do segmento. A barra agora consome esse único click na captura da janela antes que alcance outro controle. Clicks de teclado seguem sem bloqueio. Testes unitários cobrem esse evento e o guard. Action #658 / run `51002004920`: **success integral**.
- Moku commit `8cb363a6cdb95de02dbdb9db87302288e04992f7` remove a interpretação ambígua de slot como página física em Double. O máximo da barra segue estritamente `pageGroups.length`; `resolveSeekSlotTarget` retorna a primeira página física do grupo ou `null` se o inventário ainda não estiver pronto. Single/Long Strip conservam a conversão direta.
- A função de construção de grupos foi extraída e corrigida para não inventar uma segunda página em capítulo de uma página com offset ativado. Testes cobrem 0–128 páginas nos dois modos, garantindo cobertura completa, ordem e ausência de índices fantasmas, além de slot → página. Action #659 / run `51002300161`: **success integral**.
- **O P0 original não está fechado.** Ainda devem ser reproduzidos no Moku Test os alvos 20/33, 28 e 34/46; click e arraste; Single/Double; offset; RTL; zoom e larguras. Confirmar depois de cada gesto o número físico da página e o capítulo efetivamente aberto. Se houver divergência, preservar o resultado exato e seguir investigando, sem compensar com cliques extras.
- Nenhum Setup ou benchmark foi criado; nenhuma mudança no backend Tsunagu ou nos dados originais do Suwayomi.

## 34. Leitor — Long Strip não deve adivinhar o chunk de destino (22/12/2026)

- A inspeção de `jumpToPage` encontrou que, quando `activeChapterId` não aparecia em `chunks`, o código usava `page - 1` desde o índice zero. Como esse é o espaço achatado de todos os capítulos carregados, um ID stale/ausente podia fazer um número de página local selecionar o primeiro chunk, sem relação com o capítulo sob a linha de leitura.
- Moku commit `87296d2453ff665cd7afbb1d49fff6a31566f419` adiciona `resolveStripSeekIndex`. A função valida página inteira positiva, ID não vazio, correspondência exata de capítulo e limite de páginas do chunk; retorna o índice global só depois de somar os chunks anteriores. `navigation.jumpToPage` agora não faz nada quando o alvo não pode ser resolvido, em vez de adivinhar o primeiro capítulo.
- Os testes cobrem mapeamento em três chunks e recusa para ID ausente/vazio, página zero, fracionária e fora do intervalo. O CI inicial `51005372551` detectou apenas o import faltante no teste; Moku commit `f0b00090d740450b006984a593c323cd488e9511` corrigiu. Action `51005541903`: **success** integral em diagnósticos Svelte/TypeScript, traduções, testes unitários e build frontend de produção.
- A defesa é localizada ao Long Strip; não fecha o bug P0 de seek relatado nos modos Single/Double nem substitui o teste Windows dos alvos 20/33, 28 e 34/46, com clique/arraste, RTL, offset, zoom e larguras diferentes.
- Sem alteração no backend Tsunagu, sem Setup, sem mudanças no banco/biblioteca/backups originais do Suwayomi.



## 35. Biblioteca — compartilhar a agregação dos contadores de capítulos no backend (22/12/2026)

**Implementado no Tsunagu e aprovado pelos dois workflows de CI; medição integrada de latência ainda pendente.**

- Os campos `chapterCount`, `unreadCount` e `bookmarkedCount` da Biblioteca agora compartilham o DataLoader `ChapterMetricsByMedia` e a consulta SQL agrupada `LibraryChapterMetricsByMediaIDs`. Os três totais são derivados da mesma consulta em lote para as mídias solicitadas, em vez de três agregações independentes.
- A implementação mantém as semânticas anteriores: contagem total de capítulos em fontes ativas; não lidos com deduplicação de números positivos e reconhecimento de leitura concluída por ID ou número; contagem de bookmarks apenas nas fontes ativas. Capítulos sem número/zero continuam tratados individualmente e fontes alternativas não ativas ficam de fora. `downloadedCount` não foi unido porque verifica arquivos presentes no armazenamento.
- O teste novo compara o DataLoader compartilhado com os métodos antigos em uma fixture com duplicatas, número NULL/zero, capítulo concluído, bookmark, fonte alternativa e obra vazia. Resultado esperado para a obra principal: 5 capítulos, 3 não lidos e 1 marcado.
- Tsunagu HEAD funcional/testado: `85be852366cb195d7df3f2bc7ae9e309aa213cf6`. Push Action `51016127890` e PR Action `51016139060` concluíram **success**; backend build/vet/test, cross-compile e sandbox/Gradle passaram em ambos.
- A consolidação reduz o número de agregações SQL para esses três campos, mas **não há ainda medição de redução de tempo**. Na próxima captura integrada, conferir `graphql_loader_perf` para `LibraryChapterMetricsByMedia` e comparar a Biblioteca em perfis equivalentes, sem misturar cache frio e quente.
- A consolidação do backend não exigiu ajuste no frontend Moku. Nenhum Setup foi gerado e nenhum dado original do Suwayomi foi alterado neste marco.


## 36. Biblioteca — conservar addedAt no mapeamento de obras (22/12/2026)

**Implementado no Moku e aprovado pelo CI integral; sem alegação de ganho de velocidade.**

- A consulta GraphQL da Biblioteca já pedia `addedAt`, mas o mapper `mapEntryToManga` descartava a data. O comparador `dateAdded` usa valores numéricos em milissegundos e, portanto, tratava os itens mapeados sem data como zero.
- `LibraryEntry.addedAt` agora é `string | null`, em linha com `Media.addedAt: Time` anulável no schema GraphQL do Tsunagu. O tipo `Repository.addedAt` permanece `string` obrigatório. `mapEntryToManga` converte ISO para milissegundos e mantém `undefined` quando a origem é nula ou inválida.
- O teste `src/lib/core/manga.test.ts` cobre a conversão e comparação de datas válidas, além de strings inválidas e `null`. Moku commit final `44e16e6c6657c1bd960da0c7091d3c7e249d1d26`; Action `51039738911`: **success integral** em Svelte/TypeScript, traduções, testes unitários e build frontend de produção.
- Corrige a semântica de ordenação por data de adição, mas não altera a carga/consulta da Biblioteca e não constitui benchmark ou melhoria de latência medida. Manter a investigação do tempo de carregamento separada.
- Nenhuma mudança no banco/servidor, nenhum Setup gerado e nenhum dado original do Suwayomi tocado.


## 37. Biblioteca — conectar filtro de marcados e retirar resoluções não utilizadas da listagem (22/12/2026)

**Implementado no Moku e aprovado no CI completo; redução de consultas verificada pelo fluxo GraphQL, tempo ponta a ponta ainda não medido.**

- O filtro `bookmarked` comparava `Manga.bookmarkCount`, mas o cliente não pedia `bookmarkedCount` na seleção da Biblioteca e o mapper não copiava o valor. Agora o GraphQL usa o alias `bookmarkCount: bookmarkedCount`, o mapper preenche o campo e o teste unitário verifica o número. O valor vem do DataLoader agregado `ChapterMetricsByMedia` do Tsunagu, já compartilhado com contagem de capítulos e não lidos; não há consulta extra para o filtro.
- A auditoria da tela da Biblioteca, cartões, painel de tracking e tela de downloads confirmou que `genres`, `tags` e `source { id }` não eram lidos pelos consumidores dessa listagem. Eles foram removidos de `LIST_ITEM_FIELDS` (usado tanto pela listagem principal quanto pelos downloads órfãos). Tipos e mapper agora toleram tags/gêneros ausentes e usam defaults vazios; o ID da extensão vem de `extensionId` diretamente. O objeto aninhado `source` deixa de ser materializado. As consultas de detalhe continuam podendo solicitar os campos quando necessário.
- As seleções anteriores acionavam os DataLoaders `GenresByMedia`, `TagsByMedia` e `ExtensionByID`; retirá-las evita três consultas SQL em lote por operação de listagem. O número de consultas foi reduzido por construção e CI validou o cliente, mas ainda não há medição de latência ponta a ponta nem benchmark do perfil integrado.
- Código final Moku `8effa335e120944dde3168b30bcbf4add013f254`. CI: Actions `51040807080`, `51041134981` e `51041697812` em **success**; o último passou em Svelte/TypeScript, traduções, testes unitários e build frontend.
- Sem mudança no schema público, banco, migrações, Setup ou dados originais do Suwayomi.


## 38. Biblioteca — reduzir payload de texto longo nas listagens (22/12/2026)

**Implementado no Moku e aprovado pelo CI integral; ganho de latência ainda não medido.**

- A listagem e os downloads órfãos usavam a seleção comum `LIST_ITEM_FIELDS`, que transferia `description`, `author` e `artist` para cada item. A auditoria de `Library.svelte`, `LibraryGrid.svelte` e `TrackerPanel.svelte` confirmou que esses campos não são usados nessas telas; foram removidos da seleção da listagem.
- `LibraryEntry` agora declara esses textos como opcionais, mantendo compatibilidade com respostas mais completas. `mapEntryToManga` continua copiando os valores quando existem; consultas de detalhe continuam pedindo os três campos. Teste unitário cobre item de listagem sem esses detalhes.
- Moku commit `f73b06fb04cac3d4738c322653b88d225c20c6a9`; Action `51043656031` concluiu **success** em diagnósticos Svelte/TypeScript, traduções, testes unitários e build de produção.
- Reduz transferência de payload e parsing de textos longos, mas não remove loader/consulta SQL, e ainda não há benchmark de tempo. Sem alteração no Tsunagu, banco, Setup ou dados originais do Suwayomi.

## 39. Biblioteca — investigar semântica de “Mais recente obtido”

**Pendente de decisão/implementação; não alterar sem separar data de obtenção e data de publicação.**

- O comparador `latestFetched` lê `Manga.latestFetchedChapter?.uploadDate`, mas o mapper da listagem não popula esse objeto; apenas mapeia `Media.latestChapter` para `latestUploadedChapter`. O SQL de `LatestChapterByMediaIDs` escolhe o capítulo de maior número/source order, enquanto `RecentChapter.foundAt` representa quando o servidor viu um capítulo pela primeira vez.
- O campo `foundAt` não existe em `Chapter` e não está disponível na seleção da Biblioteca. A ordenação `latestFetched` portanto não recebe hoje um valor específico via caminho normal da lista. Não copiar o mesmo valor de `latestUploadedChapter`; decidir se o significado correto é `first_seen_at`/outro timestamp de obtenção e expor um dado próprio, preservando `latestUploaded`.


## 40. Biblioteca — ordenar por última sincronização, sem confundir com data de publicação (22/12/2026)

**Implementado no Moku e Tsunagu e validado pelo CI integral do commit Tsunagu `d36114981b365452e13a18d7a5e2c324cf016203`.**

- O critério `latestFetched` agora usa `chaptersSyncedAt` do Tsunagu, isto é, a última sincronização bem-sucedida da lista de capítulos, já persistida em `media.chapters_synced_at`. O cliente mapeia para `Manga.chaptersLastFetchedAt` e ordena por esse timestamp.
- O critério `latestUploaded` permanece usando `latestChapter.uploadedAt`, a data de publicação informada pela fonte. Não reutilizar essa data como data de obtenção.
- O Tsunagu expõe `Media.chaptersSyncedAt: Time` diretamente do modelo/linha existente, sem resolver com nova SQL, DataLoader, coluna ou migration. O teste `TestToMediaIncludesChaptersSyncedAt` cobre o mapper do servidor.
- Moku lista o novo campo e usa comparador próprio, com datas inválidas/ausentes seguras. Para Tsunagu anterior ao campo, a consulta detecta erro de validação GraphQL, remove o campo e repete a listagem, preservando compatibilidade retroativa.
- Moku commit `a6cd8cd8af4c8de2a6f179713b2c77f887c88177`, CI #51045912407 **success** integral. Tsunagu: implementação `327b822e5ae7a4d1ca6cd85b9da49b159afcbf66`, reparo do arquivo de teste `232ba99d2f0178adcd9bdd5653dd45b5daaf5dd0`; PR #51046285274 **success** integral (backend, cross-compile e sandbox). O teste de cancelamento concorrente já existente falhou uma vez no Push #51046267567 por corrida no próprio teste; seu job backend foi reexecutado.
- Commit Tsunagu `d36114981b365452e13a18d7a5e2c324cf016203` estabiliza o teste segurando o segundo item até a asserção sobre `Running`. Push `51048080795` e PR `51048090304`: **ambos concluíram success**, incluindo backend build/vet/test, cross-compile e Gradle/sandbox.
- Corrige semântica funcional de ordenação, sem alegação de ganho de velocidade medido. Sem migration, alteração dos dados do Suwayomi ou Setup.


## 41. Biblioteca — consolidar downloadCount com as métricas de capítulo (22/12/2026)

**Implementado no Tsunagu e aprovado pelo CI integral de push e pull request.**

- Antes, o DataLoader `ChapterMetricsByMedia` resolvia capítulo total, não lidos e bookmarks em uma SQL, enquanto `DownloadedCountByMedia` executava outra SQL por lote para conferir os arquivos locais. O resolver de `downloadedCount` agora usa o DataLoader compartilhado; a query retorna as quatro métricas em uma única leitura agrupada.
- A contagem continua incluindo capítulos de fontes alternativas quando há download concluído e caminho local registrado; múltiplas linhas de download para um capítulo contam uma vez; registros sem caminho em páginas manga, conteúdo de novel ou streams anime não contam. Os outros contadores mantêm seus filtros e semânticas anteriores.
- `TestLibraryChapterMetricsMatchExistingQueries` compara o novo contador com a consulta anterior e cobre os casos de fonte alternativa, arquivo presente/ausente e linha duplicada. Commit Tsunagu `af93f621409f547d1bdb2945f0b8a928ee7047d4`; Push Action `51050895450` e PR Action `51050905695`: **success integral** nos dois, incluindo build/vet/test, cross-compile e sandbox/Gradle. Nenhuma etapa falhou.
- A redução de duas para uma consultas por lote é objetiva; latência de ponta a ponta continua sem medição. Próximo passo é observar os tempos reais dos loaders e `library_sql_perf` em cache frio/quente antes de outra otimização.
- Sem mudança no frontend Moku, schema GraphQL público, migrations, bancos/dados do Suwayomi ou Setup. PR #1 do Tsunagu continua draft e sem merge.

- Moku documentação atualizada no commit `8ebc657e602179b8be32948ad8d9c27e7cb7de05`; Action `51051991093`: **success integral**, incluindo diagnósticos, traduções, testes unitários e build de produção. O commit documental subsequente `1f59820bfea17fede88414d0cdc9a270651ba502` tem Action `51052521785` em execução na última consulta. Tsunagu recebeu atualização documental separada no commit `3986718931bfe838184d222916558e6057983ed8`; sua validação PR `51052009218` tinha sandbox/Gradle verde e backend ainda em andamento. Essas execuções são adicionais; o código funcional do marco tem CI integral verde nos dois eventos.


## 42. Biblioteca — reduzir varreduras repetidas no cálculo de não lidos (22/12/2026)

**Implementado no Tsunagu; CI integral de push e PR concluído com sucesso.**

- A `LibraryChapterMetricsByMediaIDs` tinha uma `NOT EXISTS` correlacionada para cada capítulo, consultando o mesmo conjunto de capítulos/conclusões repetidamente para deduplicar números positivos. O Tsunagu commit `e14ad75495657ba524333a583838228bca22a473` cria a CTE `completed_chapters` uma vez e a CTE `completed_numbers` agrupada por mídia/fonte/número. O agregado usa joins em vez de repetir a subconsulta por capítulo.
- Semântica preservada: uma conclusão de número positivo marca as duplicatas daquele número na mesma fonte; NULL/zero/negativo continuam sendo contados por ID; a leitura em fonte alternativa não marca a fonte ativa; capítulo total, bookmarks e downloads mantêm contagem/regras anteriores.
- Teste `TestLibraryChapterMetricsMatchExistingQueries` amplia a fixture com capítulos NULL e zero duplicados (um zero concluído), número duplicado lido, e fonte alternativa concluída no mesmo número de um capítulo ativo ainda não lido. Esperado para a obra principal: 7 capítulos, 4 não lidos, 1 marcado e 2 downloads com arquivo. Continua comparando os quatro campos com as consultas anteriores.
- A consulta SQL fonte e o arquivo gerado foram atualizados juntos; não há mudança de schema, migration, API GraphQL, cache ou dados. Validação SQLite sintética com 10 datasets aleatórios confirmou igualdade exata antigo/novo. Microbenchmark sintético do agregado de leitura (12 × 300 capítulos) ficou em ~113–160 ms antigo vs. ~4–5,5 ms novo; **não equivale ao profiler do Moku/Tsunagu em uso real**.
- Tsunagu Push Action `51063406387` e PR Action `51063420967` concluíram **success integral**: backend `build / vet / test`, `cross-compile` e Gradle/sandbox passaram nos dois eventos. Todos os jobs e etapas terminaram sem falhas.
- Sem mudança funcional Moku neste bloco. A Biblioteca Moku já publica o primário antes das consultas auxiliares e as contagens de extensões compartilham snapshot e rodam em paralelo; o gargalo restante precisa de captura real para ser escolhido. O seek P0 continua pendente de reprodução no Windows; não considerar corrigido por inspeção estática.
- Nenhum Setup/instalador, nenhuma mudança no banco do usuário ou nos dados originais do Suwayomi. Próximo passo: medir `graphql_loader_perf`/`library_sql_perf` em perfil integrado equivalente, separando cache frio e quente, para confirmar a melhoria na consulta real da Biblioteca.


## 43. Biblioteca — criar benchmark integrado do caminho SQL e DataLoader (22/12/2026)

**Benchmarks medidos com sucesso; CI integral de push e PR concluído com sucesso.**

- Tsunagu commit `a2e406313f52cbb6ebff04a23c45ea297faa43ad` acrescenta `library_metrics_benchmark_test.go` e `library_page_benchmark_test.go`.
- O primeiro mede o batch function real `libraryChapterMetricsByMediaFn` nos lotes 12/48/100, com 100 mídias e 300 capítulos cada, e compara com as quatro consultas SQL anteriores executadas separadamente. Inclui números duplicados, capítulos concluídos, bookmarks e downloads com arquivo local.
- O segundo mede `Syncer.QueryLibrary` com 5.000 títulos, primeira página e página profunda, cobrindo count, seleção ordenada de IDs e hidratação.
- O CI executa o benchmark apenas em push com marcador `[library-benchmark]`; três repetições, `-benchmem`, 300 ms por cenário. Dataset temporário descartável, sem contato com o banco Suwayomi. É um benchmark de SQLite/backend sintético e aquecido; não equivale à latência ponta a ponta no Moku Test nem a cache frio.
- Push Action `51068864221` e PR Action `51068878007`: **ambos success integral**, backend build/vet/test, benchmark (push), cross-compile e Gradle/sandbox; nenhuma etapa falhou.
- Resultados médios de três repetições (Linux amd64, Xeon 6975P-C; SQLite sintético e aquecido), extraídos do log completo:
  | Lote | Agrupado | Quatro queries | Speedup | Redução de tempo |
  |---:|---:|---:|---:|---:|
  | 12 | 9,224 ms | 100,896 ms | 10,94× | 90,86% |
  | 48 | 35,024 ms | 407,401 ms | 11,63× | 91,40% |
  | 100 | 74,080 ms | 837,061 ms | 11,30× | 91,15% |
- Alocações: lote 12 7.353 vs 10.464 B/op e 59 vs 164 allocs/op; lote 48 18.720 vs 32.736 B/op e 135 vs 360 allocs/op; lote 100 34.161 vs 62.976 B/op e 241 vs 628 allocs/op. Redução de bytes: 29,73%, 42,82%, 45,75%; redução de allocs: 64,02%, 62,50%, 61,62%.
- `Syncer.QueryLibrary`, 5.000 títulos, página 48: primeira página 0,305 ms; página profunda (offset 4.952) 0,458 ms. Testa a cadeia count → IDs ordenados → hidratação.
- São medições sintéticas, aquecidas, em runner Linux; não são latência do Windows/Moku Test, cache frio, renderização ou banco real do usuário. O caminho integrado de aplicação ainda precisa de rodada no Moku Test.
- Sem mudança Moku nesta etapa; não há justificativa para outra otimização especulativa nos contadores antes da medição integrada. Próxima tarefa: recolher perfil real no Moku Test em cache frio/quente, CPU/RAM, nitidez do zoom e seek Single/Double/RTL/offset. Sem Setup, sem migrações ou alterações aos dados do Suwayomi.


## 44. Moku/Tsunagu — regressão de lentidão da Biblioteca por contenção SQLite e diagnóstico seguro (22/12/2026)

**Correção Tsunagu implementada e CI integral verde; exportação Moku de métricas também implementada e CI verde.**

- Evidência real em captura de log do Moku Test: primeira listagem de 455 títulos = 17.989 ms, hydrate = 17.041 ms; repetição = 257 ms, hydrate = 12 ms. Na janela da primeira consulta, `mokusync compact` registrou 19.264 ms de transação (body 19.191 ms). Houve três ocorrências `SQLITE_BUSY` no mesmo período. Tratar como correlação forte de contenção, não causalidade provada apenas pelo log.
- Tsunagu commit `49e70b0d3adf844c17927fb579df59631a9eb52c`: migration `0038` acrescenta índice parcial `idx_sync_ops_remove_origin_seq` para `sync_ops` com `type='remove'`; testes verificam no planner SQLite que consultas de compactação inicial e por cursor o usam em presença de 10.000 ops normais e 70 tombstones.
- Capture de rotina agora processa até 128 linhas sujas por transação e libera o lock por 5 ms entre lotes; `Apply` continua capturando a fila completa na transação, para preservar a ordem CRDT. A compactação do runner fica adiada até o primeiro intervalo de manutenção (10 min). Testes para batches, compaction e agendamento incluídos.
- Push `51072823829` e PR `51072837941`: success integral, backend build/vet/test, cross-compile e Gradle/sandbox. O pacote mokusync passou.
- Moku commit `d69d5f7e0ba2161a7a5e8db1a7eaace475a5e3c9`: `buildBackendPerformanceReport` passa a incluir SQLite tx/capture, Library SQL, GraphQL loader e GraphQL operation sob allowlists; inclui apenas campos numéricos e nomes técnicos permitidos e omite IDs/caminhos/URLs/títulos/mensagens. Schema de exportação 2. Teste novo de privacidade/sanitização aprovado.
- Moku Action `51074118878`: success integral (Svelte/TypeScript, traduções, unit tests, build de produção); saída confirmou `exports only allowlisted SQLite, Library and GraphQL timing fields` aprovado.
- Próxima etapa: usar o novo **Copy Performance Diagnostics** em uma sessão integrada Moku Test atualizada, coletando a primeira carga e repetição, comparando hydrate/list query, transações Moku Sync e eventuais busy/batch logs. Não concluir que a lentidão foi resolvida apenas pelo CI ou pelos índices sintéticos; confirmar no Windows e com a biblioteca do usuário. Não compartilhar log bruto sem revisão.
- Sem Setup/instalador, sem alteração de dados Suwayomi e sem merge do PR. Seek e nitidez pós-zoom continuam como tarefas P0 do leitor independentes desta regressão SQLite.


## 45. Moku — corrigir formatos reais do profiler SQLite e GraphQL por campo (22/12/2026)

**Implementado no commit 649d6429e05320c0d6719419e0da04017ecc7ce9; CI integral verde.**

- Auditoria dos emissores revelou que o parser anterior descartava sqlite_tx_perf de syncSourceChapters e titles.ForSources: os dois não incluem mutex_wait_ms, e a transação de capítulos coloca source_id/summaries antes de status. Agora todos são reconhecidos sem exportar o ID da fonte, com mutexWaitMs: null quando o campo não é medido e summaryCount opcional.
- O parser de sqlite_capture_batch_perf não descarta mais operações CRDT quando ops > rows; uma linha suja de biblioteca pode originar múltiplas operações. Limites numéricos continuam aplicados.
- Incluído graphql_field_perf para campos internos allowlisted (Query.library, MediaPage.items, Media.chapterCount, Media.unreadCount etc.). Operações e campos desconhecidos/aliases arbitrários são descartados.
- Teste com linhas idênticas ao formato real dos três subsistemas SQLite, lote com rows=128 ops=170, campo Media.chapterCount, alias privado e operação privada. Testes antigos de privacidade continuam aprovados.
- Moku Action 51118508805: success integral; o log confirma os testes exports only allowlisted SQLite, Library and GraphQL timing fields e accepts real SQLite subsystem formats and only schema-backed GraphQL field timings.
- Na captura anterior havia 141 transações SQLite. syncSourceChapters: 122 eventos, 120 sucesso/2 erro de BEGIN, P50/P90 de total 178/1.225 ms e máximo 37.977 ms (commit máximo 37.810 ms). ForSources: 16 eventos, total P50/P90 728/3.204 ms e máximo 16.566 ms (commit máximo 15.783 ms). Moku Sync compactação = 19.264 ms no corpo. Três erros SQLITE_BUSY.
- A configuração já é WAL + synchronous=NORMAL, timeout de busy 5 s e pool de 16 conexões. Não foi alterada a durabilidade nem o pool sem prova. Picos de COMMIT podem envolver lock/checkpoint/armazenamento; a captura isolada não distingue definitivamente essas causas.
- Próximo marco: rodar a versão atualizada do Moku Test com o backend do fork, coletar a nova exportação sanitizada e comparar P50/P90/máximos de BEGIN, corpo, COMMIT e operações GraphQL em frio/quente. Só então decidir se há uma correção adicional para as transações de capítulos/hidratação. Sem Setup por enquanto; sem mudança no Suwayomi ou banco do usuário. Seek e zoom seguem tarefas P0 independentes.


## 46. Leitor — buffer limitado e preparação das páginas no Long Strip (22/12/2026)

**Implementado no Moku; CI integral aprovado; validação visual real ainda pendente.**

- O carregamento ao redor da linha de leitura era simétrico (±5 páginas), e só o primeiro capítulo recebia prioridade especial nas primeiras oito páginas. Capítulos anexados podiam entrar na janela sem a mesma prioridade de fetch.
- O commit `265038a2bfdfab642c9b36838cb9a8eb336a793e` adiciona janela forward-biased: 4 páginas atrás/8 à frente para carregamento, com retenção limitada de 10 atrás/12 à frente. O máximo da janela ativa é 13 páginas e não cresce com a quantidade de capítulos da obra; capítulos completos não são pré-carregados.
- As requisições são priorizadas pela distância até a página sob a linha de leitura, inclusive quando a página pertence a um capítulo anexado. A URL não é exposta ao estado renderizado até `Image.decode()` concluir; o placeholder continua presente durante a preparação. Falha de decodificação limpa o cache da URL/blob antes das tentativas de retry.
- Sete testes unitários cobrem limites de janela, clamp nas extremidades, entradas inválidas, prioridade da direção de leitura e independência do primeiro capítulo. Moku Action `51122887201`: **success integral** em Svelte/TypeScript, i18n, testes e build de produção.
- Ainda é necessário validar na prática no Windows/WebView2 se os flashes/áreas pretas ao alcançar o próximo capítulo diminuíram, observando também CPU/RAM e se o buffer permanece fluido em rolagem rápida. Não afirmar resolvido antes dessa rodada.
- Este trabalho não corrige nem encerra os P0 de seleção do capítulo 13/36 e do seek da barra (20/33, 28 e 34/46); permanecem independentes. Sem Setup nesta etapa, sem alteração de dados Suwayomi ou banco do usuário.


## 47. Leitor — instrumentar seeks e seleção do capítulo sem expor dados da biblioteca (22/12/2026)

**Implementado no Moku; CI integral aprovado; P0 continua aguardando reprodução no Windows.**

- Commit Moku 5031ad1a1e4424dcb26c3894745b3aed6b5312f7 adiciona eventos locais para seeks de barra: layout, input/pointerType, RTL/offset, slot pressionado, slot no pointerup, hover, slot escolhido, página física/índice Long Strip alvo, página anterior/posterior, totais, estado de loading/contexto e outcome. Nenhuma ID de obra/capítulo, título ou URL entra no evento.
- Chapter Picker registra o índice visível (lista filtrada), índice na lista canônica, item atual, total, chapterNumber e sourceOrder; isso isola se o capítulo errado foi realmente enviado ao método openReader ou se a diferença ocorre depois da seleção.
- A fila é somente em memória e limitada aos 120 últimos eventos. Copy Measurements inclui a fila e continua habilitado quando só existem eventos do leitor; Clear Measurements apaga tudo. Export schema geral passa a 2; o relatório separado de timings de extensões continua schema 1.
- O guard reconhece click gerado por mouse/toque via pointerType também quando detail=0, mantendo click de teclado detail zero. Teste de privacidade e limite passou.
- A primeira Action 51194587358 falhou por expectativa de schema do relatório de extensões alterada em conjunto; a correção está no commit 6d948886cfada83373e427113a17c6554384f0d3. Action final 51194834378: success integral, com Svelte/TypeScript, i18n, testes (fail 0) e build de produção.
- Próximo teste manual no Moku Test: capturar uma sessão com o relatório Copy Measurements, reproduzindo os alvos 20/33, 28 e 34/46, cliques e arrastes, Single/Double, RTL, offset, zoom e seleção do capítulo 13/36. Comparar releaseSlot, selectedSlot, targetPage, pageAfter e os índices da seleção. Não enviar o log bruto.
- O P0 não está encerrado: sem reprodução no Windows não se deve alterar a matemática de mapeamento às cegas nem declarar a seleção corrigida. Sem Setup, sem mudança do backend, sem alterações do banco ou da biblioteca original Suwayomi.

## 48. Moku — coalescer chamadas idênticas do inventário de capítulos (22/12/2026)

**Implementado e aprovado pelo CI integral do commit `d22636be0c6ed8b44f5500da9187976a34b393ad`.**

- Antes, qualquer nova chamada de `loadChapters` que não encontrasse cache válido abortava a consulta em andamento, mesmo quando outra tela solicitava a mesma mídia com os mesmos parâmetros. Isso podia reiniciar a mesma leitura na transição da prévia para a ficha.
- O registro `#chapterLoads` compartilha a Promise apenas quando `mediaId`, `force`, `syncMode` e `chaptersSyncedAt` são iguais. Requisições com parâmetros diferentes mantêm o cancelamento/substituição preexistentes; leitura `never`, `if-empty` e refresh `force` não são confundidos.
- O helper `src/lib/core/chapterLoadRequest.ts` contém a comparação pura e quatro testes novos cobrem chamadas idênticas, modos distintos, refresh forçado e `undefined` vs. `null`. `reset()` também limpa o registro.
- Moku Push Action `51197684434`: **completed/success integral**. Passaram Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build. Sem falha ou etapa pendente.
- A alteração reduz duplicação de trabalho em chamadas sobrepostas; não foi feita alegação de ganho de latência real nem benchmark em Windows. Validar no Moku Test a passagem da prévia para a ficha, observando contagem/tempo de requisições. Não gerar Setup para esta mudança isolada.
- A auditoria estática da busca global encontrou o handler correto `openKeywordResult → seriesHref(manga)`; o relato no Popular sobre “No chapters in local library” continua sem causa provada e não recebeu correção especulativa. Seek e seleção de capítulo permanecem P0 pendentes de reprodução e Copy Measurements.
- Nenhum dado Suwayomi/banco original foi aberto ou alterado; não houve mudança de código no Tsunagu neste marco. PR #1 permanece draft, sem merge.

## 49. Moku/Tsunagu — auditoria de origem de extensões e conflito entre repositórios (22/12/2026)

**Investigação estática concluída; sem mudança de código.**

- A janela de fontes da obra já mantém/exibe o nome da extensão mesmo quando indisponível: `media_sources.extension_name` sobrevive à remoção, e `SourcesPanel.svelte` usa `s.extensionName` sem depender da lista de instaladas. A UI já indica “removed” ou “not installed”. A melhoria visual pode levar essa informação para a Biblioteca e apresentar também o repositório.
- O nome/URL do repositório não é atualmente snapshot de `media_sources`. O join passa pelo registro de extensão atual. Na exclusão, extensões instaladas migram para Sideloaded; as não instaladas são removidas por cascade. O registro de variante sobrevive com package/source metadata, mas sem identidade do repositório. Para entradas antigas, a origem pode ser irrecuperável; migration só backfill quando a extensão ainda aponta a um repositório real. Não inferir repositório por packageName caso haja duplicatas.
- O conflito de catálogo é real no backend: `extensions.package_name UNIQUE`; `extension_source_variants PRIMARY KEY(package_name, source_id)`; índice de identidade de `media_sources` não contém repository ID. `UpsertExtension` protege o proprietário existente e retorna `sql.ErrNoRows` para pacote publicado por outro repositório; `applyRepoIndex` ignora esse resultado como “another repo owns this package”.
- A mesma identidade global continua no restante da pilha: APIs de mutação selecionam por packageName; o cache/nome dos artefatos usa packageName; o sandbox mantém `pendingFiles` e extensões por packageName e usa `packageName@sourceId` para variantes; Moku browse deduplica packageName+idioma e agrupamento visual não inclui repositoryId.
- **Conclusão:** é possível exibir a extensão sem instalar (já é parcialmente suportado), e é possível acrescentar proveniência persistida de repositório para novas fontes e registros ainda vinculados. Não é possível recuperar com certeza a origem de obras antigas se o repositório já foi deletado antes da captura desses metadados. Também não é seguro adicionar o segundo repositório esperando coexistência independente: hoje ele pode ter suas entradas duplicadas ignoradas.
- Para a UI de origem: migration aditiva em `media_sources` para guardar URL estável/nome snapshot; backfill apenas por join atual confiável; gravar valores em `sourceParams`/attach e atualizar quando a origem da extensão for conhecida; expor os campos GraphQL e mostrar o repositório abaixo da extensão quando a fonte estiver indisponível/removida. Registros antigos sem origem recebem estado explícito “não registrada”.
- Para separação real: planejar chave composta por repositório + packageName (e source ID), mutações e consultas endereçadas por essa identidade, cache/artefatos namespaced e runtime ID de sandbox independente do nome interno declarado no APK/JAR. Testar dois índices com mesmo packageName, source ID e external ID, tanto com binários idênticos quanto diferentes; verificar instalação, busca, popular, leitura, atualização, remoção, backup, restore e Moku Sync. Não basta adicionar filtro visual.
- Não adicionar o segundo repositório como workaround até existir a separação. Não sobrescrever nem escolher automaticamente outra origem quando há colisão.
- Próxima execução: implementar primeiro o snapshot de repositório na fonte e a apresentação na janela/Biblioteca, sem alegar recuperar origens perdidas; deixar a refatoração multi-repositório planejada como marco maior e independente. Nenhuma mudança nos dados do usuário/Suwayomi, sem build ou instalador nesta investigação.


## 50. Levantamento geral de prontidão e prioridades (22/12/2026)

O snapshot completo está em `PROJECT_READINESS_MATRIX.md`, sincronizado nos forks Moku e Tsunagu. Ele separa estado de código, CI, validação integrada no Windows e trabalho ainda planejado; não publica percentual artificial de conclusão.

### Bloqueios P0 que continuam abertos

- Leitor: diagnóstico local de seek e Chapter Picker está implementado e passou no CI, mas ainda falta reproduzir e fechar no Windows os casos 20/33, 28, 34/46 e seleção 13/36; validar Single/Double, RTL, offset, zoom, clique/arraste e troca de capítulo.
- Biblioteca: melhorias de SQL, contadores, payload, DataLoaders e instrumentação foram implementadas; benchmarks sintéticos passaram. Falta medir a build atual em cache frio/quente e confirmar a experiência real de primeira carga, repetição, hidratação, SQLite/GraphQL e CPU/RAM.
- Startup/sandbox: separar readiness da API e carregamento de extensões e confirmar a primeira inicialização do conjunto atual no Windows, sem exigir retry manual.
- Busca Global/Popular: validar progressividade, muitas fontes, paginação, snapshots, retorno da ficha/scroll e o caso ainda sem causa comprovada “No chapters in local library”.
- Fontes/FlareSolverr/capas: validar Managed/External e fontes Cloudflare no Windows, reaproveitando serviço externo válido sem encerrar processo que o Moku não possui.
- Backup: executar round-trip em cópia e comparar campos essenciais; a auditoria e a importação 453/453 com capas confirmadas não substituem comparação de histórico, posição, bookmarks, trackers e preferências.

### Frente P1 aprovada — identidade independente por repositório

- Extensões com packageName diferentes podem coexistir; a colisão de mesmo packageName ainda é tratada por uma identidade global e uma segunda publicação pode ser ignorada. Não instruir o usuário a adicionar o segundo repositório como workaround.
- A meta multi-repositório deve cobrir banco/índices, variantes, media_sources, GraphQL, mutações, catálogo/agrupamento Moku, nomes de artefatos/cache e registry/IDs do sandbox.
- Antes de migrations, desenhar um ADR único que cubra identidade composta e proveniência da obra. Snapshot histórico deve ser preenchido só por relação verificável; registros sem origem recuperável devem permanecer “não registrada”.
- A matriz de regressão inclui duas fontes com packageName/sourceId/externalId iguais, APKs idênticos e diferentes, extensões exclusivas por índice e os fluxos de instalar, atualizar, remover, pesquisar, popular, ler, backup/restore e sync.
- Esforço alto e transversal; não há estimativa honesta em horas antes do ADR. É viável e aprovado, mas não é filtro visual nem correção pequena.

### Estado da validação e regra de Setup

- Últimos commits funcionais auditados: Moku `d22636be0c6ed8b44f5500da9187976a34b393ad`; Tsunagu `c81a7ff33978f5cd4e411b987af1dfed696bde8f`. Os commits seguintes deste levantamento são documentais.
- Moku Action de código `51197684434` e Tsunagu Action de PR `51199822591` concluíram success no baseline funcional. A Action documental Moku `51201899618` foi cancelada após novos pushes; Tsunagu `51201902073` continuava em andamento no head documental anterior `5397e8f8`, não no SHA documental atual. Os commits finais deste levantamento alteram somente documentação; não usar um CI de SHA anterior como validação do SHA atual.
- Moku não tem PR aberta. Tsunagu PR #1 continua draft, base main, head `5397e8f8ae3b23c02f838dab3892156f825495f9`, sem merge.
- A última build manual conhecida é Moku Test #28, anterior às mudanças mais recentes. Não gerar Setup agora; acumular o fechamento dos bloqueios P0 e preparar uma rodada agregada isolada quando houver um candidato funcional substancial.
- Nenhum código funcional, instalação normal, banco do usuário ou dado original do Suwayomi foi alterado neste levantamento.


## 51. ADR-0001 — desenho aprovado para identidade independente de repositórios (22/12/2026)

Documento completo: `docs/adr/0001-repository-scoped-extension-identity.md`, idêntico nos forks Moku e Tsunagu.

### Decisões arquiteturais

- RepositoryKey estável calculada por SHA-256 da URL canonicalizada, não pelo ID local do banco.
- Extensão identificada no catálogo por (repository_id local, packageName), com Extension ID local para API e runtime_id UUID para sandbox/cache. O nome interno do APK permanece inalterado.
- Variantes e fontes passam a ser namespaced por repository_key/packageName/sourceId/externalId. Origem histórica sem evidência fica desconhecida.
- Excluir repositório passa a arquivar: não deslocar extensões instaladas para Sideloaded nem apagar proveniência. Re-add da mesma chave reativa.
- Mutações novas por Extension ID; wrappers antigos por packageName só funcionam quando a busca é inequívoca.
- Runtime JVM, artefatos, cache, locks e preferências não podem ser endereçados por packageName isolado.
- Moku Sync v2 usa chaves com repository_key e codec versionado; sync_key/aliases já existentes permanecem v1. Negociar capability antes de transmitir qualquer operação v2 a peers antigos.
- Backups SQLite preservam tudo; .tachibk não transporta repoKey e uma importação ambígua fica sem origem.

### Gates que bloqueiam a migration

1. Helpers puros para URL/repository_key e codec source/chapter v2, com testes.
2. Prova do handshake/capability no Moku Sync.
3. Prova de dois classloaders JVM ativos com o mesmo packageName e estado isolado.
4. Só então reconstruir índices/tabelas SQLite, preservar IDs/foreign keys e executar foreign_key_check.
5. Implementar backend/API/sandbox, Moku UI e Sync em blocos testáveis, terminando com a matriz completa de instalação, update, uninstall, archive/re-add, busca, leitura, backup e sync.

**Nenhuma migration ou alteração funcional foi feita ao registrar a ADR.** A próxima unidade de trabalho será a prova técnica de Sync e de classloader, não a migration.


## 52. Prova técnica inicial — identidade e classloaders (22/12/2026)

### Implementado no Tsunagu, ainda aguardando CI

- `backend/internal/repository/identity.go`: helper puro `RepositoryIdentityKey`, derivado de SHA-256 com prefixo v1. Canonicaliza scheme/host, remove porta padrão, userinfo e fragmento; preserva path/query para não fundir índices diferentes. Sideload tem namespace fixa `local:sideload:v1`.
- `backend/internal/repository/identity_test.go`: testes para equivalência de URL, tokens/path distintos, entradas inválidas e namespace Sideload.
- `sandbox/src/test/kotlin/tsunagu/loader/ChildFirstURLClassLoaderTest.kt`: cria duas definições da mesma classe em diretórios distintos; verifica isolamento dos classloaders já criados pelo ExtensionLoader.
- Commits: `518a51ee`, `8ba9f241`, `abe12eb9`. Actions push `51213081647` e PR `51213086101` em andamento na última consulta.

### Constatações da auditoria

- Pairing e exchange v1 não negociam capabilities. O endpoint `/api/sync/v1/peer/hello` já existe, mas só retorna node. Plano: hello anunciar features; HTTPPeer validar antes de enviar; ExchangeRequest indicar capacidades; Engine.Serve recusar operações v2 para peers antigos. Isso preserva sync v1 sem exigir novo pairing, enquanto não houver dados v2.
- ExtensionLoader já cria um ChildFirstURLClassLoader próprio por artefato. ExtensionRegistry ainda usa packageName para os quatro mapas centrais e para indexar os arquivos; é ali que runtime_id precisa ser integrado. O teste adicionado prova o classloader isolado, não a coexistência completa no registry.

**Sem migration, mudança de schema ou alteração funcional do registry.** Próximo passo após CI: implementar preflight/capabilities de Sync e preparar teste do registry por runtime_id antes de qualquer migration.


## 53. Correção do cache de extensões instaladas para identidade multi-repositório (23/12/2026)

### Problema confirmado

O cache compartilhado de extensões instaladas aplicava install/update/uninstall usando packageName como chave. Com a identidade multi-repositório aprovada, duas extensões de repositórios diferentes podem declarar o mesmo packageName; nesse cenário a mutação de uma linha poderia substituir ou remover a outra. O catálogo também pode expor várias variantes de idioma com IDs no formato rowID@sourceId, e Atualizar tudo podia repetir a operação para a mesma extensão.

### Correção implementada

- O cache usa o ID local da extensão como identidade. O helper extensionRowID remove apenas o sufixo de variante @sourceId.
- Install/update substituem o conjunto de variantes apenas da linha selecionada; uninstall remove somente essa linha. Outra linha com packageName idêntico permanece intocada.
- Atualizar tudo agrupa por ID base e atualiza uma vez por extensão local.
- Testes cobrem duas linhas de repositórios diferentes com packageName igual e múltiplas variantes pertencentes à mesma linha.

Commits no fork Moku/work/windows-desktop: e95497808c0dbe257c0e2457f2230f428561478d, 1facc0aabb46282d3c79249955d2cc57a06bba7e e f01871439c2faa6c1ce53d38798a67234e1cdc70. CI final do HEAD f018714 (Action 51352920487) passou em diagnósticos Svelte/TypeScript, traduções, unit tests e build de produção.

**Escopo:** correção limitada ao cache do catálogo instalado e ao processamento de Atualizar tudo. Não habilita nem conclui a identidade multi-repositório end-to-end; consultas, GraphQL, backend, artefatos, runtime_id e proveniência ainda seguem os gates do ADR-0001. Nenhum Setup ou dado do usuário foi alterado.

## 54. Runtime IDs no sandbox e preservação de arquivos JS legados (23/12/2026)

### Atualização importante da auditoria anterior

A seção 52 foi escrita antes da camada recente de runtime IDs. No HEAD atual do Tsunagu, o ExtensionRegistry já não usa packageName como chave central: extensions, pendingFiles, loadLocks e accessGates são indexados por runtime ID. O backend envia IDs locais ext-<rowID> e variantes @sourceID; o sandbox retorna o ID local em Extension.id e mantém o packageName em Extension.name.

A identidade local já está coberta por testes de:
- dois runtimes com packageName igual;
- artefatos byte-idênticos com classloaders separados;
- update/uninstall isolado;
- runtime ID e variante no backend/GraphQL.

Isso não conclui a identidade multi-repositório: ext-<rowID> é local ao dispositivo, não UUID estável, e o banco ainda mantém UNIQUE(package_name) global.

### Problema legado encontrado

ExtensionRegistry.renameSideload migrava arquivos sideload-<nanos>.js para o ID declarado pelo plugin. Se o arquivo de destino já existisse, a versão anterior apagava o arquivo legado. Isso violava a preservação de dados quando o nome declarado coincidia com o nome de um artefato runtime.

### Correção e teste

No Tsunagu work/windows-desktop, commit f80ba843f75bd1d867e0dd086258585ed54cf05f:
- migra o arquivo legado quando o destino está livre;
- em colisão, preserva o arquivo com seu basename antigo e o indexa pelo ID legado;
- não sobrescreve nem exclui o artefato runtime existente.

O teste legacySideloadMigrationPreservesFilesWhenDeclaredIdCollidesWithRuntimeId prova a preservação da colisão e a migração do caso sem conflito.

Atenção: manter o artefato não reconcilia automaticamente o basename legado com a linha correspondente do banco. Essa associação continua pendente e deve usar uma chave explícita/inequívoca.

### Sync capability protocol já implementado

A prova de Hello/capabilities descrita na seção 51/52 também avançou:
- endpoint público de metadados /api/sync/v1/peer/hello fornece node/name/protocolVersion/capabilities;
- o cliente tolera peers antigos que retornam apenas node;
- o envio de operações V2 consulta capabilities; o servidor bloqueia entrada e saída incompatíveis; uma resposta V2 inesperada não é aplicada;
- testes estão em backend/internal/mokusync/http_test.go.

A capability repository-source-identity-v2 continua deliberadamente não anunciada: supportedSyncCapabilities() retorna lista vazia, porque capture/serve/project e a identidade composta ainda não estão completos. Sync V2 permanece desabilitado.

### CI

- Push Action 51467217727: success no SHA f80ba843.
- PR Action 51467228436: success no SHA f80ba843.
- Backend build/vet/test, Gradle e cross-compile Windows/macOS/Linux amd64/arm64 passaram nos dois eventos.
- Nenhum Setup, migration real ou modificação no perfil/banco do usuário ocorreu.

### Próximos gates

1. Desenhar a reconciliação dos arquivos JS legados com row IDs, sem associar por nome quando houver ambiguidade.
2. Completar a migration de unicidade composta e as projeções V2 em SQLite sintético.
3. Integrar repository_key/identidade composta a capture/serve/project; só então reavaliar advertisement da capability.
4. Manter o leitor/Biblioteca/desempenho Windows do Moku como gates P0 independentes.


## 55. Recarga de extensões no startup precisa usar a mesma identidade do runtime (24/12/2026)

### Problema confirmado

A recarga de extensões na inicialização (`backend/internal/server/http.go`) usava `ext.PackageName` como `ExtensionId` e agrupava as respostas por packageName. Os fluxos atuais de GraphQL, resolver e Syncer já usam `ext-<rowID>`. A diferença de chave podia fazer o sandbox carregar um artefato fora da identidade consultada pelo restante do aplicativo. Também havia risco de associação incorreta quando mais de uma linha declarasse o mesmo package.

### Correção implementada

Commit no fork Tsunagu `6f6050b72c03c93396bfc215b2e982cdb11b6e0f`:

- `sync.RuntimeExtensionID` expõe o construtor de runtime ID já usado internamente pelo Syncer, sem derivar a identidade do package.
- A batch do startup usa `ext-<ID da linha>` para cada `JarPath` válido.
- O mapa que conecta respostas às linhas do banco usa a mesma chave. Variantes são persistidas apenas no registro exato associado ao ID retornado pelo sandbox.
- Entradas antigas respondidas somente com packageName são ignoradas; não são anexadas a outra linha.

Testes em `backend/internal/server/http_test.go` cobrem duas linhas com packageName igual, associação de caminhos, sideload sem JarPath e grupos de resposta separados.

### CI e limite

- PR Action `51505872955`: success completo no SHA `6f6050b` — Go build/vet/test, Gradle e cross-compilation.
- Push Action `51505865424`: em andamento na última consulta.
- PR #1 segue draft e não foi mesclada.

A alteração não cobre arquivos antigos presentes em `SANDBOX_EXTENSIONS_DIR` cujas linhas não têm `JarPath`. Esses artefatos ainda precisam de mapeamento explícito pré-inicialização, condicionado à unicidade do package entre todas as linhas e à existência de um único arquivo físico candidato; colisões devem preservar ambos os arquivos. Não inferir pelo nome, idioma ou Source ID isolado.

Nenhum perfil/banco do usuário foi acessado. Nenhuma migration SQLite, alteração do backup V3, mudança de Sync V2, Setup ou medição de performance foi feita. Esta correção não encerra os P0 de Biblioteca/leitor e não deve ser descrita como otimização de desempenho.


## 56. Tsunagu — reconciliação segura de artefatos legados no startup (24/12/2026)

### Correção implementada

O backend gera um mapa temporário packageName → runtime ID apenas para uma linha de extensão instalada/habilitada, sem JarPath, e única em todo o banco. O sandbox gerenciado recebe o mapa no ambiente; uma variável herdada com o mesmo nome é filtrada. O arquivo tem permissão 0600 e é removido depois do shutdown do sandbox.

No sandbox, o artefato precisa confirmar seu packageName por metadata e ser o único candidato físico. O runtime ID de destino também precisa estar livre em todos os formatos APK/JAR/JS. Duplicatas, colisões entre formatos e arquivos sem vínculo demonstrável são preservados sem renomear, sobrescrever ou apagar. O log registra duração e contagens da reconciliação.

Commits no fork Tsunagu, branch `work/windows-desktop`:
- `5584006` — mapa explícito e reconciliação.
- `256d8db` — proteção de colisões cross-format e snapshot da listagem.
- `ef03c46` — testes de duplicidade de package/runtime ID.
- `8799f1c` — teste do mapa com SQLite sintético.

### Validação

- Teste backend com banco SQLite temporário: apenas a linha instalada/habilitada sem JarPath é mapeada; linhas com cache, desabilitadas ou não instaladas ficam de fora; arquivo determinístico e permissão 0600.
- Testes sandbox: parser fail-closed, package/runtime duplicados, dois candidatos físicos, colisão entre APK e JS, verificação de metadata e preservação de arquivo desconhecido.
- Tsunagu push Action `51509074151` e PR Action `51509081277`: backend build/vet/test e Gradle success em ambos; cross-compile ainda estava em andamento na última consulta. Não registrar CI integral como verde antes do término.
- Moku Action `51507120077`: success no HEAD `cc2592a`.

### Limites que continuam abertos

Esta etapa não remove `UNIQUE(package_name)`, não muda a PK global de variantes, não habilita duplicatas por repositório e não integra Sync V2. A migration 0042 persiste parte da proveniência, mas não é a migration de identidade composta. Não houve migration em banco real, Setup, acesso ao Moku Test ou alteração de dados Suwayomi.

### Próxima tarefa

Prosseguir com a identidade composta em um bloco coordenado e testável, cobrindo schema/constraints, variantes/fontes, triggers, queries/sqlc, GraphQL por Extension ID, backup/restore, runtime e Moku UI. Antes da migration definitiva, executar a matriz em SQLite sintético com FKs, row counts, rollback, colisões, archive/re-add e restore. Em paralelo, os P0 de leitor e Biblioteca do Moku continuam pendentes de validação real no Windows.


## 57. Reconciliação de artefatos legados restrita ao repositório Sideloaded (24/12/2026)

### Correção final de procedência

O commit Tsunagu `60f1871ae3428cc63453461a34d2f914d544bf40` restringe a consulta do sidecar ao repositório cujo `index_url='local:sideload'`. A contagem de package continua sendo feita contra toda a tabela `extensions`, não apenas dentro do repositório local. Assim, se o mesmo package existir também em qualquer índice remoto, o legado não é renomeado nem associado. Esse critério evita atribuir um artefato antigo ao sideload quando o nome por si só não prova a origem.

O teste `TestCreateLegacyArtifactRuntimeIDMapUsesRealSQLiteInstalledState` abre um banco temporário pelas migrations atuais e insere:
- sideload instalado/habilitado sem JarPath (elegível);
- sideload com cache, desabilitado e não instalado (inelegíveis);
- extensão remota instalada/habilitada sem JarPath (inelegível por origem).

O resultado esperado é somente `reader.legacy → ext-42`, com sidecar dentro de `sandbox-storage` e permissão `0600`. Nenhum perfil/banco real foi tocado.

### CI final

- Push Action `51510223903`: **success**.
- PR Action `51510232428`: **success**.
- Nos dois: backend `build/vet/test`, sandbox `gradle test` e cross-compile para Windows/macOS/Linux em amd64/arm64.
- PR #1 segue aberta como draft, base `main`, sem merge.

### Estado

A reconciliação está concluída apenas para o cenário demonstrável e único. Packages repetidos, múltiplos arquivos físicos, colisões de qualquer formato e arquivos sem mapeamento permanecem intactos. A migration composta continua pendente; este trabalho não altera `UNIQUE(package_name)`, a chave global das variantes ou o protocolo Sync V2.

O próximo bloco é revisar o protótipo de rebuild sintético e fechar suas lacunas de índices de `media_sources` com `legacy_source_id` nulo, triggers legados de relink, compatibilidade de `sync_key`/aliases V1, restore e uma chave V2 separada. Só depois disso deve ser criada a migration de produção.


## 58. Tsunagu — fechar ambiguidades de source identity no rebuild sintético (24/12/2026)

### Testes adicionados

No arquivo `backend/internal/db/repository_identity_v2_migration_test.go`, exclusivamente em SQLite temporário:
- índice sintético de `media_sources` inclui `COALESCE(legacy_source_id, 0)`, impedindo duplicata com Source ID nulo dentro do mesmo repositório;
- a mesma identidade sem Source ID pode existir em repositórios A/B diferentes, e uma linha com outro Source ID não colide;
- atualização de disponibilidade de variante e reinstalação não podem atribuir owner a fontes cujo Source ID é desconhecido/diferente;
- a trigger antiga `title_sources_relink`, que fazia relink apenas por packageName, é removida no protótipo; a regressão prova que a reinstalação em A não captura uma fonte de B ou uma fonte sem Source ID;
- `media.sync_key` e `media_sync_aliases` V1 são comparados exatamente antes/depois do rebuild.

### Codec V2 existente

A auditoria confirmou que o codec correto já reside em `backend/internal/mokusync/key_v2.go` e `source_identity_v2.go`, com validação, serialização/decodificação canônica, source identity e chapter identity. Um helper duplicado temporário em `titles` foi removido; não manter dois formatos. `supportedSyncCapabilities()` continua vazio e V2 continua sem integração capture/serve/project.

### Commits e CI

- `44617dff` — fixture de Source ID nulo e Sync V1.
- `6bf27cb` — V1 com bytes exatos.
- `5d47b03` — bloqueia a relink ampla de package durante a reinstalação.
- HEAD do Tsunagu: `5d47b03cd1ae07913e4fe530ea042b9ac08f2000`.
- Push Action `51512561587`: backend em andamento; Gradle passou.
- PR Action `51512566810`: sandbox/Gradle success; backend em andamento. Não declarar CI integral verde antes do backend e cross-compiles.
- PR #1 segue draft, aberta, sem merge.

### Próxima tarefa

Implementar e testar o restore compatível com a identidade composta em SQLite sintético: mapear extensões por repository_key + packageName quando disponível, preservar fallback legado somente quando inequívoco, e decidir/regenerar runtime_id local sem importar estado mutável de extensão de outro dispositivo. Em seguida fechar queries/upserts/triggers package-only e só depois integrar capture/serve/project V2. Não criar migration de produção nem habilitar capability antes desses gates.


## 59. Leitor — preservar o cache LRU em navegação entre capítulos (24/12/2026)

### Problema confirmado

`loadChapter` chamava `clearResolvedUrlCache()` em toda troca de capítulo. Isso revogava globalmente URLs de imagem já resolvidas, inclusive páginas de outros capítulos que continuavam dentro do cache LRU. O cache de blobs já é limitado a 48 entradas e o de URLs resolvidas a 96; portanto, a limpeza total não era necessária para impor um teto de memória. Além disso, `revokeBlobUrl` removia o blob sem notificar o mapa de URLs resolvidas, cuja invalidação dependia até então do caminho de expulsão LRU ou de uma limpeza manual.

### Correção implementada

- Moku commits `d194fb3dbfcfd265394ba2f1fc2219ef5eac5f37` e `51825b6fde055109f7591c384467122a0624ca10` retiram a invalidação global de `loadChapter`.
- A navegação revoga seletivamente as páginas do capítulo atual e os prefetches que deixaram de ser adjacentes. URLs de outras páginas podem continuar no LRU limitado.
- `revokeBlobUrl` emite evento de invalidação tanto em revogação explícita quanto em expulsão por LRU, mantendo o mapa derivado consistente. `teardownReader` conserva a limpeza integral ao fechar o leitor.
- Novo `blobCacheEvents.ts` com dois testes unitários para notificação de todos os consumidores e remoção de inscrição.

### CI e limites

- Action Moku push `51566870382`, HEAD `51825b6`: **success** em Svelte/TypeScript, traduções, unit tests e build estático de produção.
- O primeiro commit recebeu um ajuste imediato para manter importada a limpeza usada por `teardownReader`; a Action do HEAD corrigido é a validação válida.
- Nenhum benchmark Windows foi executado; não declarar aceleração medida. Não houve Setup, migration, alteração de dados ou acesso ao perfil normal/Suwayomi.
- O aceite manual continua pendente: repetir navegação entre capítulos, medir primeiro frame/página útil em cache frio e quente, conferir PDF/Long Strip, retry e descarte final de blobs.

### Próximo passo

Validar no Moku Test isolado antes de agrupar com os demais P0 do Test #18. Não gerar Setup por esta correção isolada. Continuar prioritariamente seek/Chapter Picker, Biblioteca, startup/Ready, Busca/Popular, FlareSolverr/capas e backup round-trip; no Tsunagu, manter a migration composta restrita a fixtures até todos os caminhos e gates documentados estarem fechados.



## 60. Leitor — impedir que buscas antigas repovoem o cache (24/12/2026)

### Corrida confirmada

- A auditoria de `imageCache.ts` encontrou que `revokeBlobUrl` removia a entrada de `inflight`, mas não invalidava a requisição que já estava em execução. Quando a busca antiga terminava, `doFetch` ainda podia inserir o blob no cache.
- Em `reloadPage`/`refetchBlob`, isso permitia que uma resposta antiga terminasse depois da recarga e substituísse o resultado novo. O caminho de erro também podia remover do mapa uma requisição mais recente para a mesma URL.

### Correção e testes

- Moku commits `ea7b40779d3850d554270cfebd87e4e67e140121`, `727ac309d9873f45daac074e2ae10ed0beddfebe` e `b4e2167adb502f414d98fc83341200299e125cf4`.
- O novo `requestTokenStore.ts` atribui um token independente a cada requisição por URL. `doFetch` verifica se o token continua atual antes de iniciar e depois de receber a imagem; uma resposta invalidada não pode publicar o blob nem limpar o estado de uma requisição posterior.
- `revokeBlobUrl`, cancelamento da fila e limpeza global invalidam os tokens correspondentes. A invalidação permanece por URL, sem cancelar buscas ativas de outras páginas.
- Três testes cobrem substituição de requisição antiga por nova, invalidação independente entre páginas e invalidação global.

### Validação e limites

- Moku push Action `51640769113`: **success integral** — diagnósticos Svelte/TypeScript, verificações de tradução, testes unitários e build de produção.
- O checkpoint documental anterior do Moku, Action `51640273054`, também concluiu com sucesso.
- Não foi medido ganho de FPS/latência nem realizado teste manual no Windows. O aceite visual continua no perfil isolado Moku Test; não gerar Setup por esta correção isolada.
- A correção protege contra publicação de respostas obsoletas, mas não fecha o P0 de seek/Chapter Picker nem substitui a validação de navegação fria/quente, PDF, Long Strip, retry e teardown.

### Próximo passo

- Manter o cache LRU limitado e validar a navegação no Moku Test quando houver uma rodada agregada de mudanças. Comparar a recarga de uma mesma página com uma requisição anterior ainda ativa e confirmar que apenas o resultado mais recente pode ser reutilizado.


## 61. Leitor — impedir que buscas invalidadas repovoem o cache de listas de páginas (24/12/2026)

### Corrida confirmada

`fetchPages` podia continuar depois de `clearPageCache`: a Promise removida de `inflight` ainda executava o `.then` e gravava a resposta antiga em `pageCache`. O `.finally` também removia a entrada por capítulo sem conferir se ela ainda pertencia à própria Promise, podendo apagar uma requisição substituta.

### Correção implementada

- Moku commit `1374acc9ca093e7cf5fe80ee03a22d9b25b223f0` introduz tokens de request por capítulo com o helper genérico já testado.
- Respostas invalidadas não gravam o LRU nem iniciam prefetch prioritário.
- `clearPageCache(chapterId)` invalida somente o capítulo afetado; `clearPageCache()` invalida todos os requests em andamento.
- A limpeza em `.finally` é condicionada à identidade da Promise atual.
- Novo teste assíncrono confirma que uma resposta antiga que termina depois da nova não substitui o valor atual.

### CI e limites

- GitHub Actions Moku #797 (`51643025683`), no HEAD `1374acc9`: **success** em Svelte/TypeScript, traduções, unit tests e build de produção.
- Não houve alteração de URLs, ordem das páginas ou limites LRU. Não foi executado benchmark Windows ou teste manual no Moku Test, e nenhum Setup foi gerado.
- O aceite integrado segue pendente; a correção não fecha os demais P0 de leitor, Biblioteca, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e backup round-trip.

### Próximo passo

Validar a troca A → B → A e a recarga de uma página com request antigo ainda em voo no perfil isolado Moku Test, incluindo PDF, Long Strip, retry e teardown. Agrupar com os demais P0 antes de qualquer Setup.


## 62. Leitor — escopar a captura do click nativo do seek e expirar guardas abandonadas (24/12/2026)

### Problema

A supressão do click duplicado ficava armada em `window` até receber um click de ponteiro. Se o browser não emitisse esse evento após um arraste, um click posterior e independente poderia ser consumido pela guarda antiga.

### Correção

- Moku commits `cfe42ab`, `e1cfdd3` e `9918c3a`.
- Listener de captura limitado ao container atual dos controles de progresso (horizontal/vertical), em vez de interceptar indiscriminadamente o próximo click global.
- Click fora do container limpa a guarda e segue normalmente; novo gesto de ponteiro substitui captura anterior.
- Watchdog de 250 ms remove listener e estado caso não haja click nativo.
- `consumeSeekRootClick` centraliza a regra e possui testes para click fora, click gerado dentro do trilho e ativação por teclado.
- A análise estática do primeiro candidato encontrou uma importação de helper ainda usada pelo click de segmento. Corrigida em `9918c3a` antes do CI final.

### CI e limites

- Moku Action #800 (`51644670061`): falha intermediária em Svelte/TypeScript por importação ausente; não prosseguir com esse SHA.
- Moku Action #801 (`51644827641`) no HEAD `9918c3ad9ce1413354f00f326c6529e03ddebc04`: **success** integral — diagnósticos, traduções, testes e build.
- A alteração protege o ciclo de vida da supressão de click; não altera o destino do seek e não prova que os saltos relatados no Test #28 foram resolvidos.
- Sem benchmark ou validação manual Windows, sem Setup e sem mudança em dados do usuário.

### Próxima validação

Testar em uma única rodada agregada no perfil Moku Test: arraste com release dentro e fora da barra, click rápido em controles próximos, ativação por teclado, cancelamento e troca de capítulo durante gesto; repetir barra horizontal/vertical e Single/Double/Long Strip. Preservar os casos antigos de seek 20/33, perto de 28, 34/46 e Chapter Picker 13/36. Recolher JSON de Performance e Backend Log da mesma sessão, caso necessário; não solicitar testes por commit.

## 63. Inicialização — adiar sincronização automática de repositórios para a tela de Extensões (24/12/2026)

### Regressão / evidência

O `handleProbeSuccess()` executava `tsunagu.syncRepositories()` em toda conexão bem-sucedida. Isso acontecia mesmo para uma sessão que abriria apenas a Biblioteca. No Tsunagu, a sincronização consulta vários índices remotos em paralelo e depois aplica os catálogos ao SQLite em ordem determinística. Os logs da sessão antiga registram contenção `SQLITE_BUSY` e aplicação de índices durante o período de inicialização. É concorrência desnecessária, mas não há evidência para atribuir a ela, sozinha, os 173 s da Biblioteca fria.

### Correção implementada

- Moku commit `6f71750ca6e76ead77bac35baa51a2c4e36991a7`.
- Retirado o disparo global da inicialização/boot.
- A tela de Extensões verifica `lastSyncedAt` depois de carregar a lista inicial das extensões instaladas. A sincronização é assíncrona e não segura o primeiro render dos cards.
- Atualização automática apenas se algum repositório estiver sem timestamp, com timestamp inválido/futuro ou com índice de pelo menos 6 h. Lista vazia e índices recentes não disparam sincronização.
- Atualização automática e botão manual usam o mesmo caminho single-flight. O botão manual segue como ação explícita de sincronização forçada; repositório recém-adicionado segue com atualização direcionada.
- Adicionados helper puro e seis testes de política temporal.

### CI e limites

- GitHub Actions Moku #803 (`51647171842`): **success** em diagnósticos Svelte/TypeScript, traduções, testes unitários e build de produção.
- Sem benchmark de inicialização/SQLite no Windows e sem validação manual no perfil Moku Test.
- Sem Setup; nenhum perfil, banco ou dado do Suwayomi foi tocado.
- O aceite P0 permanece pendente: a mudança reduz trabalho concorrente no boot, mas não prova que o atraso de Biblioteca de 173 s foi resolvido.

### Próxima validação

Na próxima rodada agregada do Moku Test, comparar Biblioteca fria/quente e startup/Ready com Backend Log + métricas de Performance/GraphQL da mesma sessão. Não solicitar uma rodada manual apenas para este commit isolado.


## 64. Inicialização / extensões — substituir o preload global por carga na primeira utilização (24/12/2026)

### Problema observado e decisão

O backend Tsunagu fazia preload de todas as extensões instaladas depois de registrar o GraphQL. Na sessão anterior havia 76 extensões e a recarga em segundo plano passava de um minuto. O sandbox Kotlin já indexava os arquivos e tinha carga preguiçosa no ExtensionRegistry.acquire(), portanto o lote global do backend fazia trabalho antecipado desnecessário. O objetivo foi remover esse preload sem quebrar fontes, idiomas, instalação manual, sideload ou Moku Sync.

### Correção implementada

- Tsunagu commits 4160c127, adcec4f9, 8c4c99b, 7c12a2b e 4de753f; a implementação está centrada em sandbox.Client, com um cache limitado à vida da conexão/JVM.
- Busca, Popular, Latest, filtros, preferências, detalhes, capítulos, páginas, texto, episódios, streams e imagens passam pelo mesmo preparo de extensão. A primeira chamada resolve a instalação pelo ID local e carrega apenas o JAR necessário.
- singleflight e mutex por runtime ID canônico fazem chamadas por idiomas, variantes e aliases legados compartilharem a mesma carga. O caminho do JAR é revalidado depois do bloqueio para impedir que uma atualização concorrente instale um artefato obsoleto.
- Instalação e atualização explícitas continuam carregando e persistindo variantes; a atualização usa o bloqueio exclusivo interno de installAndUse, sem abrir janela entre unload e reload. Unload limpa o cache de aliases.
- Resposta gRPC com erro ou lista vazia/sem SourceID válido não é cacheada como sucesso; a próxima utilização pode tentar novamente.
- As variantes descobertas são persistidas e Moku Sync é notificado, incluindo o caso em que a carga ocorre antes de mokusync.Open().
- Extensões sideload sem JarPath externo continuam com o carregamento preguiçoso de pendingFiles no sandbox. InstalledExtensions não provoca carga implícita em lote.
- Removidos os helpers de preload e o mapa antigo de tentativas do resolver; mantido logStartupExtensionPerf, pois ele também mede outras etapas da inicialização.

### Testes, CI e limites

- Cobertura adicionada para idiomas concorrentes, aliases legados/runtime canônico, retry após falha gRPC, retry após resposta vazia, carga explícita, unload/invalidação e validação de SourceID.
- Kotlin já tem cobertura de ciclo de vida do registro e carga lazy; o CI de sandbox continua sendo executado junto com backend.
- Actions #1253 (51670270690) e #1254 (51670277518) no SHA 4de753f concluíram com sucesso em backend build/vet/test, cross-compile e sandbox Gradle. As falhas #1251/#1252 pertenciam a revisões intermediárias e foram corrigidas depois.
- Não houve teste manual ou benchmark no Windows. Não marcar a latência do preload como resolvida nem atribuir a esta mudança a resolução do cold load de Biblioteca (~173 s histórico) sem uma nova sessão medida no Moku Test.
- Sem Setup; nenhum banco/perfil/backup/Suwayomi modificado; sem migration 0043 e Sync V2 segue desabilitado.

### Próxima validação

Quando o CI do SHA final ficar verde, combinar uma única rodada no Moku Test com boot frio, Biblioteca, Extensões, Busca/Popular, seleção de idiomas, detalhes/capítulos/páginas, downloads/streams e ciclo de instalação/atualização/remoção. Guardar Performance JSON e Backend Log da mesma sessão para medir boot e primeira utilização de cada fonte.
## 65. Sideload retry + profiling de revarredura local (24/12/2026)

### Retry de extensões sideload

- Duas falhas transitórias podiam deixar um sideload indisponível até reiniciar o sandbox: o lazy loader removia permanentemente a entrada de pendingFiles; e a instalação explícita podia copiar o JAR e falhar ao criar o classloader sem devolver o artefato ao índice pendente.
- Tsunagu f3b75f5 mantém o arquivo pendente e o lock por runtime ID após falha lazy. Tsunagu 74f0e11 reindexa o artefato persistente quando installAndUse falha, sem engolir a exceção.
- Testes cobrem uma primeira tentativa falha seguida de retry bem-sucedido, tanto em acquire lazy quanto em instalação explícita. Actions #1255/#1256 e #1257/#1258 concluíram verdes.

### Medição da revarredura local

- RescanLocalMedia continua sendo executado no sucesso do probe; não alteramos sua semântica ou agendamento.
- Tsunagu 86ba586 emite local_source_scan_perf com duração e contadores agregados de títulos, entradas e alterações, sem caminhos, nomes ou IDs. O perfil GraphQL da operação foi ampliado para duração/field e depois para DataLoaders no commit ba5c0c3.
- Moku 105514b adicionou o parser de localSourceScanEntries; 4761ded aceitou o DataLoader da revarredura; 2c14015 testou explicitamente operação, campo e loader. A exportação mantém somente valores agregados e allowlisted.
- A captura histórica mediu RescanLocalMedia em ~6,5 s, mas não é uma medição da versão atual. É necessário repetir no Moku Test e comparar com Library/SQLite.

### CI, limites e próximo passo

- Moku #805/#806/#807 (51674213841/51674722921/51674922281): success.
- Tsunagu #1260/#1261/#1262 (51674217486/51674716442/51674721867): success; backend, sandbox e cross-compile.
- Tsunagu #1263 (51675202101, push) e #1264 (51675209556, PR) no SHA 6cff0b5: success em backend build/vet/test, cross-compile e sandbox Gradle.
- Sem Setup; sem perfil, banco, backup ou dados Suwayomi alterados; PR #1 aberta/draft, sem merge.
- Próxima rodada agrupada: boot frio, Biblioteca, RescanLocalMedia, extensões e leitura, exportando Backend Log + Performance JSON da mesma sessão. Não adiar ou desativar scanner antes de medir.
## 66. Revarredura local — fases mensuradas e eliminação de UPDATE redundante (24/12/2026)

- Tsunagu `5a5c2b4` separou a duração da varredura em ingestão, prune, cálculo de stamp, ingestão de capítulos e fases begin/body/commit das transações. As subfases estão aninhadas em `ingest_ms`; não somar os pais e filhos. `tx_body_ms` inclui o callback completo, inclusive leitura de arquivos/arquivos compactados quando aplicável.
- Moku `d2d2cce` estendeu `localSourceScanEntries` para exportar os tempos e continua aceitando logs antigos sem os campos novos. Moku #808 success.
- Tsunagu `11618fba` evita `UpdateLocalMedia` quando título e caminho efetivo da capa não mudaram; preserva `COALESCE` quando não existe capa e atualiza corretamente quando surge uma capa substituta.
- Teste com DB temporário e trigger de auditoria comprova 0 updates numa revarredura inalterada e exatamente 1 update quando a capa muda, mesmo com stamp de capítulos inalterado.
- Tsunagu #1267 (51679791132, push) e #1268 (51679795716, PR) no SHA `11618fbaef1b1049866c07756cecf515117936b8`: **success integral** em backend build/vet/test, cross-compile e sandbox/Gradle.
- Sem Setup; sem alterações em bancos, perfis, backup ou dados do Suwayomi. PR #1 aberta/draft, sem merge.
- Próximo passo após CI: uma rodada integrada no Moku Test com boot frio, Library e RescanLocalMedia; comparar os tempos por fase e contenção SQLite antes de qualquer alteração no agendamento do scanner.

## 67. Varredura local — reuso da listagem ao localizar capas (25/12/2026)

### Custo observado no caminho de código

- O Tsunagu fazia até cinco `os.Stat` sequenciais em `findCover` para cada título e depois lia o mesmo diretório com `os.ReadDir` para enumerar capítulos. A busca repetida acontecia também quando a pasta não tinha capa.
- Esta correção trata somente esse I/O redundante. Não altera o agendamento da revarredura, os stamps, o inventário, a ordenação ou a persistência de capítulos.

### Correção e regressão coberta

- Commit Tsunagu `f1314f66`: `ingestKind` agora lê o diretório uma vez e reutiliza as entradas para escolher a capa e para listar capítulos. `findCoverFromEntries` conserva a ordem JPG → JPEG → PNG → WebP → AVIF e verifica o caminho com `os.Stat` apenas para candidatos presentes.
- Em caso de erro na leitura, permanece o fallback `findCover`; entradas parciais não são descartadas. A alteração não tenta inferir capas nem muda o comportamento de links simbólicos.
- O teste `TestScanSkipsUnchangedMediaWritesAndPersistsCoverChanges` passou a conferir a prioridade de `cover.jpg` sobre `cover.png`, depois a remoção do JPG e a seleção do PNG. A alteração de capa ainda deve gerar um único UPDATE enquanto o stamp dos capítulos permanece inalterado.
- Commits cumulativos: `f1314f66`, `e54e6a16`, `63b9a3b9` e `a082aff5` (correção da variável de teste).

### CI, limites e próxima etapa

- O head intermediário `63b9a3b9` falhou nos Actions push `51732072865` e PR `51732077444` porque o teste redeclarava `media` com `:=` na linha 327 (`no new variables on left side of :=`). O commit `a082aff5` corrigiu para `media, err =`; nenhuma lógica de produção mudou nessa correção. No head final `a082aff5f20eb3470ad78ecc5281a4fca1387d79`, os Actions push `51732287540` e PR `51732294367` concluíram **success** em `backend / build-vet-test` e `sandbox / gradle test`; `cross-compile` permanecia **in_progress** nos dois no último snapshot. CI integral ainda depende de cross-compile e cleanup.
- A otimização reduz chamadas de metadados de filesystem no caminho sem capa, mas ainda não foi medida em milissegundos e não tem benchmark antes/depois. A validação integrada de Windows continua pendente.
- Não houve Setup, mudança de schema/migration, leitura ou alteração de banco/perfil real, backup ou dados originais do Suwayomi.
- Próximo passo: concluir Actions do head final e depois comparar scanner frio/quente no perfil Moku Test isolado junto de Biblioteca e RescanLocalMedia, usando Backend Log e Performance JSON da mesma sessão. Continuam pendentes, em uma única rodada agregada, seek/Chapter Picker, startup/Ready, busca/Popular, FlareSolverr/capas e backup round-trip.

## 68. Prune local — métricas agregadas por tipo e fase (25/12/2026)

- Tsunagu adiciona prune_stamp_paths, prune_stamp_deleted, prune_manga_rows, prune_novel_rows e prune_episode_rows, além de prune_db_read_ms, prune_fs_check_ms e prune_db_write_ms ao evento local_source_scan_perf.
- O teste TestScanReportsPruneWorkByContentKind comprova os contadores para os três tipos de conteúdo e preserva os paths fora do root local. Os novos contadores/timings internos são json:"-"; nenhum dado pessoal, path ou ID é registrado.
- Moku Performance JSON parseia os novos campos; registros antigos continuam aceitos com zeros. A correção de escapes duplicados no parser está no commit final 9062e054.
- Heads finais do bloco: Tsunagu 549a474c, Moku 9062e054. Moku Action 51735008686 concluiu **success integral** em Svelte/TypeScript, traduções, unit tests e build estático. Tsunagu push 51735066527 e PR 51735074346 também concluíram **success integral**, com backend build/vet/test, cross-compile e Gradle.
- Esta etapa mede, não otimiza nem reprograma o prune. Próxima ação: gerar uma build Windows de teste isolada a partir dos dois forks (sem release, tag ou escrita em main), então comparar contagens consultadas com as linhas dentro do root e os tempos por fase em uma sessão integrada Moku Test; decidir por streaming/filtro somente com evidência. Sem Setup nesta etapa, migration ou alteração em dados do usuário/Suwayomi.

## 8. Auditoria técnica de 25/12/2026 — limpeza controlada antes de expansão

### Decisão de trabalho

O usuário aprovou uma etapa de limpeza antes de adicionar mais funcionalidades. A intenção é remover trabalho desnecessário confirmado, não apagar código por estética nem reduzir testes/proteções. Preservar caches, lazy-loading, cancelamento/stale guards, controle de concorrência e métricas úteis.

### Achados e direção

- Biblioteca: `LIST_ITEM_FIELDS` pede `downloadFolderPath`, embora o uso principal seja abrir a pasta no clique. Próxima correção: lazy lookup; preservar novels, manga, sem-download e detalhe de obra. Não usar o benchmark sintético do relatório como ganho esperado.
- SQLite: `ResolveUniqueExtensionByPackageName` usava `BeginTx` com driver `_txlock=immediate` somente para leitura. Tsunagu `78f1f5d` + `7713bbce` substitui por SELECT limitado a 2, mantendo a ambiguidade e o runtime ID, com teste sob writer concorrente. CI pendente no último registro.
- Scanner local: medir prune e filtrar consultas por root local somente após comparar contagens/tempos e provar equivalência.
- FlareSolverr: testar demand-driven mantendo always-ready por padrão até a primeira resolução Cloudflare funcionar. Não terminar processo que o Tsunagu não possui.
- Leitor: seek/Chapter Picker continua P0 e precisa de validação Windows integrada.

### Estado da build

- Moku `db1192e`: Gradle retry options passadas em `GRADLE_OPTS` no workflow Windows; Moku Desktop Validation run `51748820871` passou, Windows Test Installer run `51748820870` estava em execução. Não declarar instalador pronto até obter NSIS x64 e verificar o artefato.
- Depois do instalador, recolher baseline fria/quente e executar as correções por blocos coerentes.

### Próxima sequência

1. Fechar CI/build Windows e produzir Setup isolado.
2. Baseline integrada.
3. Lazy `downloadFolderPath`.
4. Prune local guiado por métricas.
5. FlareSolverr sob demanda experimental.
6. Seek/Chapter Picker e melhorias selecionadas de thumbnail/memória.
7. Identidade composta completa (incluindo preferências, cookies e backup), sem migration/Sync V2 antes dos testes ponta a ponta.
8. Upscale/tradução/Prepare Chapters continuam no roadmap futuro, fora do caminho crítico.

### Atualização de validação — 25/12/2026

- Moku Desktop Validation #817 passou; Moku Docs/Validation #818 também concluiu Svelte/TypeScript, traduções, unit tests e build de produção.
- Moku Windows Test Installer #31 passou pela compilação Go, Gradle sandbox JAR, jlink e validação de componentes; Tauri Windows ainda estava em execução. Não divulgar instalador ainda.
- Tsunagu CI #1284: sandbox tests e backend build/vet/test passaram; cross-compile ainda estava rodando.
- Scanner: paths ZIP/CBZ e DOCX são encapsulados; preservar `ZipPagePath` e `DocxBookPath` sem filtragem SQL ingênua.
- Lazy path: `media(id)` causa EnsureChapters/EnsureHydrated/TouchMediaViewed; requer uma operação de lookup dedicada e neutra antes de remover `downloadFolderPath` da listagem.

## 9. Caminho da pasta de downloads sob demanda — 25/12/2026

- Moku `72616b4a`: retirou `downloadFolderPath` da consulta paginada Library/OrphanedDownloads; detalhe preserva o campo. A ação Abrir pasta chama o caminho sob demanda.
- Tsunagu `04c14b1d`: novo GET autenticado `/api/library/download-folder-path/{mediaID}`, sem efeitos colaterais de view/chapter. Regra de cálculo compartilhada com GraphQL; testes para manga, CBZ, novel, anime, sem download e inputs inválidos.
- Moku Desktop Validation #820 passou; Moku Windows Installer #32 está pendente; Tsunagu CI #1288 sandbox passou e backend ainda estava em execução no registro inicial.
- Não usar fallback para `media(id)` em Tsunagu antigo: a query marca visualização e agenda atualização de capítulos.
- Medir a redução de trabalho no Windows depois da build atualizada, sem estimar ganho por teste sintético.


## 10. Validação CI do caminho lazy de pasta de downloads — 25/12/2026

### Estado observado

- Moku Desktop Validation #820 e Docs/Validation #819: **success**.
- Windows Test Installer #32 (`51751070475`): Go/Tsunagu, sandbox Gradle JAR, runtime jlink e staged component validation: **success**; Tauri Windows ainda **in_progress**, sem artefato no último snapshot.
- Tsunagu push #1288 (`51751015825`): backend build/vet/test, cross-compile e sandbox: **success integral**.
- Tsunagu PR atual no head `c5ea09750183e81b3cd20b875f8a097ba1652c5d`, run `51751420586`: sandbox e backend build/vet/test **success**; cross-compile **in_progress** no último snapshot.
- As referências exatas do código continuam Moku `72616b4a46036a4def17232c354f3eb0b718ce3a` e Tsunagu `04c14b1db4ded4c476e48aab93134d7f088eac0b`; heads documentais: Moku `984cd358c1fe0785d29dd79e7daee91de1420847`, Tsunagu `c5ea09750183e81b3cd20b875f8a097ba1652c5d`.
- A configuração do Setup Moku Test usa identificador Tauri separado e hooks NSIS sem ações globais.

### Próxima decisão

Não declarar o Setup pronto enquanto Tauri e artifact upload não concluírem. Após a build, verificar manifesto/checksum/SHA dos dois forks e entregar o instalador isolado. Baseline Windows deve vir antes de qualquer otimização de scanner/prune ou alteração no FlareSolverr; sem métrica comparável, não alegar ganho de performance.


## 11. Setup Moku Test #32 — build concluído e artefato verificado (25/12/2026)

### CI e validação do pacote

- Windows Test Installer #32 (`51751070475`) no Moku funcional `72616b4a46036a4def17232c354f3eb0b718ce3a`: **success integral**, incluindo Tauri, verificação NSIS e upload.
- Moku Desktop Validation #820 e Docs/Validation #819: **success**.
- Tsunagu push #1288 (`51751015825`) no código `04c14b1db4ded4c476e48aab93134d7f088eac0b`: build/vet/test, cross-compile e sandbox **success integral**.
- Artefato Actions `17835212346` expira em 08/01/2027. ZIP: exatamente três arquivos; sem ZIP aninhado.
- Executável `Moku-Test_0.16.0_x64-setup.exe`, SHA-256 verificado `573806ac411d3a35dcf2ed78540f6a8ce9baa5adea45a27949a4fe7028131489`. Manifesto contém os dois SHAs corretos e `MOKU_TEST_BUILD=1`.
- Stub do instalador é PE32 x86 NSIS; a compilação do app usa explicitamente o target x64 `x86_64-pc-windows-msvc`.

### Estado de validação

- Build e integridade estática do arquivo: concluídas.
- Instalação, inicialização e testes runtime no PC do usuário: pendentes.
- Tsunagu PR #1: aberta/draft/base `main`; execução `51752630042` no head `9ff9b2d` passou sandbox e backend build/vet/test, mas o cross-compile ainda estava em andamento no último snapshot.

### Próxima etapa

Instalar o Setup somente no perfil Moku Test e executar baseline fria/quente agregada: biblioteca/capas, abertura/primeira página, seek/Chapter Picker, CPU/RAM/disco e repouso. Só então escolher próxima otimização. Não alterar scanner/prune ou FlareSolverr antes dos dados. Sem alegar ganho de performance antes de medição comparável; sem mexer no Moku normal/Suwayomi, sem migration, tag, release ou merge do PR.


## 12. Retomada verificada — CI atual e gate manual do leitor (25/12/2026)

### CI e branches

- Moku HEAD `e47e4f7e9b05908edb65c47897556efa766df380`: Desktop Validation run `51753706289` **success**.
- Moku Windows Test Installer #32, run `51751070475`, **success integral** no código funcional que contém a implementação de pasta sob demanda.
- Tsunagu PR #1, head `a7e952c720e3f66d93d4ed6f75b24384e28bbdcf`: run `51753736190` **completed/success**. A PR permanece aberta, draft, base `main`, sem merge.
- Moku está 987 commits ahead / 0 behind de `main`; Tsunagu está 1016 ahead / 0 behind.

### Artefato

- Actions artifact `17835212346`, ainda disponível e com expiração em 08/01/2027.
- `Moku-Test_0.16.0_x64-setup.exe`; SHA-256 `573806ac411d3a35dcf2ed78540f6a8ce9baa5adea45a27949a4fe7028131489`.
- Manifesto confirma Moku `72616b4a46036a4def17232c354f3eb0b718ce3a` e Tsunagu `04c14b1db4ded4c476e48aab93134d7f088eac0b`.
- Pacote/manifesto/checksum passaram na validação estática. Instalação, startup, regressões e desempenho ainda não foram testados em runtime nesta etapa.

### Auditoria do seek

- Revisitados handlers de `ReaderProgressBar`, `MangaReader`, `navigation.ts`, mapeamento de `seekActivation.ts` e grupos Double.
- A implementação já captura o slot real sob o ponteiro no pointer-up, suprime click nativo duplicado e rejeita gestures iniciados em outro capítulo/layout.
- Nenhuma causa geométrica foi comprovada por revisão estática; não mudar arbitrariamente o mapeamento. P0 segue aberto para validação manual dos alvos 20/33, 28 e 34/46, clique/arraste, Single/Double, RTL/LTR, Long Strip e Chapter Picker.

### Próxima rodada

Instalar somente Moku Test e medir uma sessão fria/quente agregada antes de mexer em scanner/prune ou FlareSolverr. Preservar os dados originais, não gerar Setup para ajustes pequenos e não declarar aceleração sem medições equivalentes. O Session Performance JSON antigo já foi recebido; usar a mesma nova sessão para obter o próximo JSON e o Backend Log integral.


## 13. Feedback pós-build Moku Test #32 — avaliação muito positiva e novos ajustes (25/12/2026)

### Resultado geral

- O usuário avaliou a build muito positivamente, disse que está muito melhor e pretende começar a usar o Moku. Destacou Search e migração.
- Preservar os fluxos e o desempenho já alcançados. O relato não pede refazer nem reverter essas frentes.

### Novos problemas que exigem diagnóstico

- Primeiro carregamento da Biblioteca lento e com área inicialmente vazia; após a carga, a tela fica razoavelmente rápida.
- Capas por vezes demoram a aparecer na Biblioteca/ficha. Se o dado ou a imagem já está disponível no estado/cache da Biblioteca ou Search, a ficha deve exibir a capa imediatamente e carregar detalhes restantes progressivamente. Evitar ícone quebrado/placeholder quando já há uma URL válida.
- Ficha e capítulos têm latência variável por obra/fonte. Não bloquear conteúdo persistido pelo fetch remoto.
- Search teve lentidão intermitente e recuperou depois; o usuário também observou travada do PC e pico aproximado de 20% de CPU do Moku. Causalidade desconhecida. Correlacionar Performance JSON e Backend Log para distinguir rede/fontes, cold cache, WebView2/CPU, backend, SQLite e disco.
- Rolagem de biblioteca longa tem pequenas travadas/oscilações; o usuário quer soft scrolling e responsividade geral, sem sacrificar virtualização ou aumentar trabalho por frame.

### Ajustes de UI/interação imediatos

1. Biblioteca: resetar o scroll ao trocar de pasta; Search: preservar/restaurar scroll ao abrir ficha e voltar.
2. Ficha: exibir imediatamente a capa já conhecida e permitir abrir preview ampliado em modo somente leitura; edição continua em Manage.
3. Propagar invalidação de capa para Home/Recent Activity ao alterar capa na ficha.
4. Directory Library: fechar também por clique fora.
5. Extensões: exibir contadores de obras ao entrar na tela, sem clique numa extensão.
6. ActivityHeatmap: preencher painel/área útil; esperar screenshot para ajuste de proporção e alinhamento.
7. Home stats: renomear `Chapters / Episodes` para `Chapters`, mantendo valor e sem restaurar suporte de anime.

### Roadmap futuro (não combinar com o bloco imediato)

- Home Hero com sinopse/descrição persistida, cor dominante da capa e blur sutil.
- Destaques Home configuráveis até 10, pins prioritários, rotação automática com intervalo configurável, transição visual fluida e controles manuais.
- Estatísticas AniList/MAL perto do Hero/Up Next. Auditar e corrigir a integração MyAnimeList atualmente sinalizada como indisponível.
- WebView/janela de autenticação isolada para fontes que precisam login.
- Metadados/catalogação confiável do total oficial de capítulos na Global Search; verificar presença de Missing Chapters e separar contagem oficial de lacunas inferidas.

### Downloads e visão futura

Não remover recursos de download. O usuário não baixa obras para leitura corrente, mas quer manter downloads para a futura preparação offline de capítulos, upscale e tradução pré-processada. Evitar que fila/sync/rotinas de download prejudiquem interações, mas só mudar prioridades com evidência.

### Evidências solicitadas

- Screenshot da Home com ActivityHeatmap.
- Session Performance Measurements JSON completo.
- Backend Log integral (Copy all), idealmente da mesma sessão do JSON.
- O JSON baseline antigo já está registrado; não pedir novamente.

### Próxima ordem

1. Correlacionar JSON e log, comparando cold/warm cache com o baseline anterior.
2. Diagnosticar primeiro load da Biblioteca, latência intermitente do Search e capa da ficha.
3. Implementar um bloco agregado de ajustes locais: scroll por pasta vs Search, capa e cache, popover dismiss, contadores de extensão e rótulo Chapters.
4. Ajustar ActivityHeatmap pelo screenshot e testar soft scrolling com perfil/virtualização.
5. Manter roadmap futuro separado; não gerar Setup por pequenos ajustes.


## 14. Evidências da sessão #32 e primeiro bloco de correções — 25/12/2026

### Diagnóstico com dados reais da sessão

- JSON recebido: 1.648 requests, 164 falhas. Search: 320 chamadas, 95 falhas, média 4,36 s, máximo 79,65 s, última 48,53 s. PopularManga: 336 chamadas, 68 falhas, média 2,52 s, máximo 36,86 s. Não atribuir falhas de fontes do Popular à Global Search nem alterar Search sem evidência mais específica.
- Library: 32 chamadas, nenhuma falha registrada, média 10,37 s, máximo 176,85 s, última 2,12 s. No backend, a query principal da lista ficou em ~1,40 s; o GraphQL da listagem atingiu 176,83 s.
- Resolver/DataLoader `LibraryChapterMetricsByMedia`: lotes ~165,68 s e ~175,39 s. `LatestChapterByMedia`: lotes ~61,48 s e ~61,65 s. Espera acumulada do pool no primeiro GraphQL Library foi 252 ms. Isso afasta a query raiz/pool como explicação suficiente. O tempo agregado por campo no `graphql_field_perf` não é tempo de parede somável.
- Carga quente cai substancialmente: frontend `library.load` mediu aproximadamente 1,87–2,72 s; uma amostra tardia do backend Library ficou em ~7,17 s.
- Startup DB: 34,49 s, incluindo migration 0042 em 29,28 s; custo de atualização do schema, não de cada chamada futura.
- No trecho do log, repository sync levou ~75,95 s, com ~61,72 s de upserts para 1.767 extensões; vários lotes de sync de capítulos e pedidos de capas locais também ocorreram. Capa local marcada `cache_hit` chegou a ~18,5 s. Esses trabalhos são concorrentes potenciais, mas não provam causalidade sem trace/correlação melhor. O trecho do Backend Log termina no meio de atividade e não deve ser descrito como integral.
- ExtensionLibrary teve média 6,66 s e máximo 42,23 s. A UI já pede o snapshot no mount e aplica os contadores de modo assíncrono; a percepção de que só carrega após um clique corresponde ao tempo em que os cards ainda exibem zero enquanto o snapshot está pendente. Próximo passo deve avaliar uma contagem agregada leve ou cache, não duplicar requests nem bloquear a tela.
- Cinco eventos de seek no JSON: quatro aplicados e um mesmo slot, sem divergência de slot. Não há prova para alterar o comportamento do seek.

### Correções já commitadas

- Moku `312629def621b242e8c053429785a621ce9b1441`: heatmap permite células até 16 px, rótulo Chapters, reset de scroll ao mudar de pasta e clique no backdrop para fechar diálogo Source. Moku Desktop Validation #828 passou. Sem build distribuída; Installer #33 é workflow automático e ainda estava em andamento.
- Tsunagu `84fe2fbe8f8b6fcd2d4f0cee8099a8b4523ab946`: reescrita de `LatestChapterByMediaIDs` para dirigir o lookup pela fonte ativa, migration 0043 com índice `(source_id, number DESC, source_order DESC)`, teste de semântica/plano e benchmark. CI push #1296 e PR #1297 estavam em andamento no último estado consultado.
- Benchmark exploratório em SQLite sintético (456 obras × 300 capítulos) mostrou queda de aproximadamente 0,19–0,27 s no SQL antigo para ~0,0025–0,008 s com o índice novo. Não usar isso como afirmação de ganho no banco real.
- `LibraryChapterMetricsByMediaIDs` permanece inalterado. A versão simples com JOIN na fixture não melhorou; será necessário investigar o plano/concorrência com dados e benchmark mais representativos antes de reescrever.

### Ordem de continuação

1. Obter CI verde dos commits Moku/Tsunagu e confirmar que migration/SQLC/backend compilam; não distribuir Installer #33.
2. Medir após a correção o loader `LatestChapterByMedia` e a carga fria/quente da Library.
3. Investigar separadamente o custo do DataLoader `LibraryChapterMetricsByMedia` e a contenção com sync/repository apply, sem alterar a query agregada ainda.
4. Exibir estado de carregamento de contadores da Extension Library ou desenhar uma consulta agregada/cache que retorne só package/count, sem esperar pelo snapshot completo.
5. Continuar preservando Search e migração. Reavaliar capa persistida na ficha, fluidez longa da Library e popup Directory depois de validar o bloco atual.


## CI correction after backend test — 25/12/2026

- First Tsunagu push/PR validations for backend commit `84fe2fbe8f8b6fcd2d4f0cee8099a8b4523ab946` failed at the new test `TestLatestChapterByMediaIDsUsesActiveSourceAndNewestOrder`. The migration applied successfully; the generated SQL string had omitted the trailing `?` marker used by the sqlc slice-expansion helper, so the media ID placeholder was not expanded and the test returned zero rows.
- Corrected only the generated query marker in commit `acfe33c7098671b92c1636573c8f0d717454268b` (branch `work/windows-desktop`): `IN (/*SLICE:media_ids*/?)`. The source SQL already uses `sqlc.slice('media_ids')`; the test also checks active-source selection, ordering and the new index.
- New Tsunagu push CI #1299 (`51764703017`) and PR CI #1300 (`51764707739`) are running against `acfe33c`. The previous failure is a fixed test-fixture/generated-code integration error, not a migration failure; final status remains pending.
- A disposable SQLite simulation with 456 media and ~76k chapters ran the LibraryChapterMetrics query in ~0.33s under an in-memory fixture, with the expected indexes in the query plan. This does **not** reproduce the user's real file-backed database, storage latency, WAL/checkpoint behavior, or concurrent writers; it is not evidence that the production query is fast. Keep `LibraryChapterMetricsByMediaIDs` unchanged until we can isolate the real lock/storage/query-plan cause.


## Installer automático #33 e estado de CI — 25/12/2026

- Moku Desktop Validation #830 (`51765026226`), sobre a atualização documental, terminou **success**.
- Moku Windows Test Installer #33 (`51763544767`, artifact ID `17840735872`) também terminou **success**, mas o próprio build manifest confirma Moku `312629def621b242e8c053429785a621ce9b1441` + Tsunagu `c53506458675899ffc863a6946bc599c850c65cb`. O Tsunagu pin é anterior ao backend optimization `84fe2fb` e à correção de placeholder `acfe33c`; portanto, esta build não representa o conjunto de mudanças desta rodada e deve permanecer retida, sem compartilhamento ou instalação como validação do backend.
- Tsunagu push CI #1299 (`51764703017`) e PR CI #1300 (`51764707739`) continuam **in_progress** no último estado consultado, ambos para `acfe33c7098671b92c1636573c8f0d717454268b`. Não declarar backend validado até os jobs backend/sandbox e cross-compile concluírem.
- Nenhum novo Setup integrado deve ser entregue antes de Tsunagu CI verde e de um workflow de instalador que fixe exatamente o commit Tsunagu corrigido.


## 15. Home ActivityHeatmap e Discord Rich Presence — 25/12/2026

### ActivityHeatmap
- Os meses apareciam como letras soltas porque cada rótulo ocupava uma única coluna semanal e o texto era cortado pelo overflow. O helper `heatmapMonthLabels.ts` agora agrupa as colunas de semanas por mês e usa `colSpan`; os rótulos são localizados e limitados a três caracteres (`Dec`, `Jan`, `Mar`; pt-BR: `Dez`, `Jan`, `Mar`).
- Testes incluídos para spans, virada de ano e formato pt-BR.

### Discord
- Confirmado: o leitor de mangá/novel já chamava `setReading(manga, chapter)`, e o fluxo era essencialmente igual ao upstream. A falha de diagnóstico era o adaptador Tauri descartar silenciosamente falhas de `setActivity`; o plugin emite `discord-rpc://error`, mas não era escutado.
- Moku `59d8ee2`: escuta connected/ready/error; elimina a imagem pequena externa; seleciona capa HTTPS pública de metadata ou fonte ativa; se Discord rejeitar a presença, refaz uma vez com a logo interna, preservando título, capítulo, timestamp e botões.
- Moku `f2b4191`: protege contra corrida em que um handshake tardio aplicaria Browsing por cima do leitor; efeitos de mangá/novel reagem à ativação da configuração Discord com um capítulo já aberto.
- Testes de helper cobrem seleção segura de capa, fallback e preservação de conteúdo. Moku Desktop Validation #832 passou; #833 estava concluindo build/checagens no último estado consultado.

### CI e próximos passos
- Tsunagu #1299 push e #1300 PR: success (Gradle sandbox tests, `go build`, `go vet`, `go test` e cross-compile).
- Moku Installer #34 foi cancelado após commit adicional; Installer #35, para `f2b4191`, está em andamento. Só distribuir após confirmar o manifesto com o SHA correto de Tsunagu.
- Próxima validação manual depois da build final: (1) Home com rótulos Dec/Jan/Mar em tamanho normal; (2) abrir uma obra e iniciar um capítulo, confirmar que Discord mostra título + capítulo + tempo e capa; (3) navegar para outro capítulo e confirmar atualização; (4) testar com Discord fechado e depois aberto, para verificar reconexão. Não é necessário reinstalar/apagar perfil antes de receber o Setup validado.


## 16. Build Moku Test #35 e gates de consolidação — 25/12/2026

- Installer #35 / Actions run `51767431977`: **success**. Artefato `17841297710`, expirando em 08/01/2027. Moku `f2b4191`, Tsunagu `06ba849`; `MOKU_TEST_BUILD: 1`; hooks NSIS isolados.
- Setup x64 `Moku-Test_0.16.0_x64-setup.exe`; SHA-256 conferido com sidecar: `b8778bd72754099826e75c72f31fdc56bfc67ec8953088039042ff37e3b6b790`. O ZIP de Actions contém exatamente três arquivos (Setup, sidecar e manifest), sem ZIP aninhado.
- Moku Desktop Validation #833 e #834: success. Tsunagu CI #1302 e #1303: success. PR #1 permanece open/draft, sem merge.
- Correções recentes do heatmap e do Discord Rich Presence estão incluídas no Setup, mas precisam de confirmação runtime no Windows/Discord.
- Itens ainda abertos: seek/Chapter Picker; Biblioteca fria/quente e DataLoader `LibraryChapterMetricsByMedia`; Search/Popular intermitente sem regressão; fluidez de listas; capas imediatas/preview/propagação para Home; preservar scroll de Search ao voltar da ficha; estado de loading dos contadores Extension Library; teste Cloudflare/FlareSolverr; startup/scanner/prune e CPU/disco.
- Próximo gate: uma sessão integrada no Moku Test #35, sem apagar perfil nem tocar no Moku normal/Suwayomi, cobrindo os itens acima e exportando Performance Measurements JSON + Backend Log integral (Copy All) da mesma sessão.
- Upscale: depois do P0 do leitor e do teste de fluidez, fazer PoC de uma página via CLI Upscayl, modelo Anime e Vulkan detectados. Translation e Prepare Chapters vêm depois da política de derivados/original, cache por hash, comparação visual e controle de recursos. Prepare Chapters é a fila comum de download original/upscale/tradução por intervalo, com pause/cancel/retry e limites de CPU/GPU/RAM/disco.
- Identidade composta/backup V3/Sync V2 continua trilha separada e bloqueada para produção; não é necessário concluir essa trilha antes de uma PoC local de upscale.


## 15. Feedback manual do Moku Test #35 e novo bloco de correções — 25/12/2026

### Aprovado pelo usuário
O usuário testou os fluxos principais no Setup #35 e confirmou que leitura/abertura de obras, Biblioteca, Search, Popular Right Now, informações e extensões estão rápidos e funcionando muito bem. Preservar isso; não reescrever caminhos aprovados sem causa demonstrada.

### Problemas novos reportados
1. Bibliotecas muito grandes: travadinhas frequentes durante o scroll. Separar renderização/virtualização, thumbnail decode/cache e trabalho concorrente.
2. Cover Picker: busca por título retorna resultados sem relação com a consulta; exige correspondência real e ranking por relevância.
3. Cover Picker/Home: depois de trocar capa, Hero da Home continua mostrando a anterior.
4. Search Global: capas de itens distantes demoram em listas grandes; avaliar arraste horizontal com mouse e paginação/carregamento progressivo sem esperar o fim da lista.
5. ActivityHeatmap ainda parece visualmente igual/bugado no painel; reabrir avaliação do layout.
6. Cloudflare/FlareSolverr segue sem confirmação ponta a ponta.

### Correções no código da branch de trabalho
- Moku work/windows-desktop head 066857601adc7b49229778418e811b1cf1710618: Cover Picker filtra títulos sem relação e ordena correspondências por relevância; Home Hero prioriza a capa customizada; Biblioteca evita atualizar a janela virtual em cada pixel/RAF e registra library.scroll.frame_gap.
- Incluídos testes unitários do helper de títulos (normalização, título exato/prefixo, subtítulo, tokens, falsos positivos, acentos/Unicode) e da atualização da janela virtual.
- Desktop Validation #841 (51821856254) passou (Svelte/TypeScript, i18n, testes e build estática).
- Windows Test Installer #40 (51821856282) ainda estava em execução no último estado consultado. Não entregar build antes de sucesso, manifesto e SHA conferidos.
- O desempenho visual do scroll e a propagação da capa ainda não foram testados no Windows com esta candidata.

### Próxima validação manual focada
Depois de Setup candidato verificado: testar Cover Picker com Naruto/One Piece/JoJo; trocar uma capa e conferir Hero da Home + Recent Activity imediatamente; rolar pasta grande e anexar Performance JSON para analisar library.scroll.frame_gap. Não repetir a bateria completa do #35.

### Cloudflare
JSON #35: 23 operações CloudflareSolver, nenhuma falha e média ~10,5 ms; porém ainda aparecem SOURCE_CLOUDFLARE em Kagane PT-BR/EN e OniSaga PT-BR. Resultado inconclusivo: chamada do solver sem erro não prova que o conteúdo protegido foi obtido. Não alterar política de readiness antes de teste controlado.


## 16. ActivityHeatmap ainda bugado — correção estrutural após feedback do usuário — 25/12/2026

### Relato
O usuário esclareceu que o heatmap estilo GitHub continua errado visualmente desde a mudança de zoom da Home, inclusive a 100%. O requisito é preencher a área/quadrante reservado, e não apenas corrigir rótulos ou aumentar alguns quadrados.

### Causa no código
- `Home.svelte` mantinha o painel em altura fixa (152 px, compensada por zoom), apesar da largura variável.
- `homeZoom.ts` fixava 52 semanas e impunha máximo de 16 px por célula. Em janelas largas, o grid não ocupava a largura do quadrante.
- `ActivityHeatmap.svelte` mantinha overflow horizontal e não dimensionava a altura do painel de acordo com o width.

### Código alterado
Moku commits `1c43acdb08b28872ff924675bedf11b8d2302e70` e `e3baf6f4be92f4eaa777e66c71b726259cc1276e`:
- Remove altura fixa/min/max do painel.
- Deriva as dimensões quadradas das células a partir da largura do contêiner, conserva 52 semanas e calcula a altura para 7 dias, labels dos meses e legenda.
- Aplica altura calculada no Heatmap, elimina scrollbar horizontal interno e usa ResizeObserver para reagir a resize/zoom.
- Testes de helper cobrem dimensões compactas/largas, ocupação da largura, altura derivada e zoom.
- Desktop Validation #845 (`51824225343`) passou: Svelte/TypeScript, i18n, testes unitários e build de produção; #844 foi cancelada automaticamente pela validação mais nova. Windows Test Installer #42 (`51824136604`) concluiu **success** e o artefato `17864341964` foi baixado e inspecionado. Manifesto: Moku `e3baf6f4be92f4eaa777e66c71b726259cc1276e`, Tsunagu `7ae37dc8d29e32a58ee5033458fa3d9f4eae769d`, `MOKU_TEST_BUILD: 1`, hooks NSIS de teste sem ações globais. ZIP contém somente Setup + `.sha256` + manifesto; digest do ZIP `f60fd814fe85b36c6ee7dd91df039a35eb82d350b71e3e3aa5c78596ce25a03f`. Setup `Moku-Test_0.16.0_x64-setup.exe` (125.011.447 bytes) confere com SHA-256 `7d2f4d9b9b4aa20da370361d7a8024182522e73dc11c75a1cdec235507317728`. Log NSIS confirma alvo x64 (`x86_64-pc-windows-msvc`); o stub externo do instalador é x86-unicode. Houve warning NSIS 6040 para `choowHowToInstall` ausente em English, sem impedir a conclusão. A validação visual no Windows ainda não foi feita.

### Gate de validação manual — Setup #42 disponível
O Setup #42 está pronto e verificado. Instalar/atualizar somente o Moku Test isolado; não desinstalar o Moku principal, não apagar dados/perfil e não limpar o perfil de teste. Não repetir a bateria principal do Moku #35.

Na primeira abertura, conferir a Home em zoom 100% e num segundo nível de zoom: o Heatmap deve ocupar a largura real do quadrante, exibir as 52 semanas sem scrollbar horizontal, manter células quadradas alinhadas nas 7 linhas, crescer verticalmente sem cortar labels/legenda e redimensionar sem sobrepor as demais áreas. Enviar screenshot da área Home caso ainda haja espaço vazio relevante, clipping ou sobreposição. Manter o Heatmap aberto até aprovação visual do usuário.


## 17. Feedback pós-teste Moku Test #42 — Heatmap, cache de capas, contador e scroll — 25/12/2026

### Feedback e decisões do usuário
- A navegação geral, abertura de obras e transição para leitura estão mais rápidas. Cover Picker agora mostra resultados mais pertinentes e a troca da capa reflete imediatamente na Home. Preservar essas melhorias.
- Screenshot em 125% confirma as 52 colunas visíveis, mas mostra quadrados muito juntos, textos pequenos e legenda inferior cortada. O usuário quer um layout polido em todos os níveis de zoom; não foi possível enviar outra captura, então não condicionar a correção a um ajuste específico de zoom.
- 52 semanas = 52 colunas (uma por semana), cada coluna contém sete células diárias; o heatmap deve ocupar o quadrante sem scroll horizontal, com proporção, espaçamento, labels e legenda completos.
- Scroll da Biblioteca ainda oscila ao chegar perto do fim em listas grandes. A causa não está confirmada. Foi solicitado o Performance Measurements JSON do build #42 durante a reprodução; Backend Log fica dispensado inicialmente.
- Ao abrir uma obra salva pela Biblioteca, a capa já presente na linha/cache deve ser mostrada de imediato no detalhe. O detalhe também deve aproveitar o fallback de capa de metadados já usado na grade.
- Mostrar o total numérico simples ao lado do controle de ordenação, no formato 700 chapters, usando pluralização existente, sem texto explicativo extra.
- O usuário cancelou a decisão de esconder a mensagem de missing chapters; manter a mensagem/comportamento inalterados.

### Alterações de código
- Moku 0681bbc70d181bfc8aea4aac2d6d3f21a801437c: geometria explícita do Heatmap para labels/legenda, contêiner sem clipping, snapshot local da Biblioteca usado para pintar o detalhe, contador de capítulos junto da ordenação e overflow-anchor:none na área virtualizada.
- Moku d7a4a28fc7ba95054cad3c514cb31d36f1193f19: compensação do zoom em ambas direções, para preencher o espaço medido sob zoom-in e zoom-out.
- Moku f5a4bb7e3cc5310da5a62f9942b9bc054e251971: capa de metadados como fallback, carregamento eager/prioridade alta e ID nos componentes de detalhe/prévia.
- Moku 1ba8836c5fe252649476e806fc92bb6f8bedb604: gap adaptativo com proporção aproximada de 4:1 entre célula e intervalo em larguras comuns, limitado a 4 px em painéis largos, sem perder as 52 semanas.
- A mitigação de scroll ainda é hipótese candidata; não marcar como corrigida até analisar o JSON e o teste real do Windows.

### Validação e gate
- Moku Desktop Validation #51863726629 no head funcional 1ba8836c5fe252649476e806fc92bb6f8bedb604 passou diagnósticos, i18n, testes unitários e build de produção.
- Windows Test Installer #51863726651 concluiu **success**. Artefato `17878044800`, nome `Moku-Test-Windows-x64-1ba8836c5fe252649476e806fc92bb6f8bedb604`, tamanho do ZIP 124.741.822 bytes, retenção até 08/01/2027 23:35:51 UTC. O digest SHA-256 do ZIP `567c33ee0f017e5b66dc3c9f1d8c18ab6013021ac8696e73d9212001b188cc02` foi verificado. O ZIP contém somente `Moku-Test_0.16.0_x64-setup.exe`, o `.sha256` e `BUILD-MANIFEST.txt`, sem ZIP aninhado/caminhos extras. Manifesto confirma Moku `1ba8836c5fe252649476e806fc92bb6f8bedb604`, Tsunagu `103cf9539cfd50dfaecc8b8366340fa5accbbd4d`, branch `work/windows-desktop`, `MOKU_TEST_BUILD: 1` e hooks NSIS de teste sem ações globais de processos/firewall. Setup extraído tem 125.005.238 bytes e SHA-256 `cca44067fe305724416ef12faae7f00efb69f4b78156ab7707a8fbf9db63c895`, conferido contra o `.sha256`. Log NSIS confirma Target x64 e compilação `x86_64-pc-windows-msvc`. Setup #43 está verificado e pronto para a validação manual focalizada.
- Validação visual do Heatmap e diagnóstico de scroll continuam pendentes; não alegar correção visual apenas com CI.
- Setup #43 verificado e pronto. Instalar por cima apenas do Moku Test isolado, confirmar Heatmap em 125% e em outro nível, verificar capa em cache ao abrir obra da Biblioteca e contador junto da ordenação. Se o scroll ainda oscilar, exportar em Configurações → Performance → Recent Measurements → Copy Measurements e fornecer o JSON. Não pedir Backend Log sem evidência de problema no backend.

## 18. Bloco 26/12/2026 — histórico anual, inicialização ociosa e Discord

### Implementado
- Moku `a9ca71e0abd47e54ce55d3dd4c7b38b2740acc74`: varredura local e atualização APP_OPEN adiadas até 20 s de inatividade, Home visível, Biblioteca pronta e app desbloqueado; tarefas serializadas e sem deadline forçado.
- Heatmap com seleção anual e mensal, preservando os dias persistidos no backend. O detalhe mensal agrupa sessões por dia/obra/capítulo; o detalhe diário apresenta capítulo, hora e página final quando disponível.
- Biblioteca mede a distância real entre linhas virtuais, preserva seis linhas de overscan e faz decode assíncrono das capas fora do viewport.
- Discord usa capa customizada pública, reaplica presença após READY e guarda a arte fallback aceita para reconexão.

### Gate de validação
- Desktop Validation #906 / run `51884841060`: **success** completo.
- Windows Test Installer #93 / run `51884841073`: em execução no último registro; aguardar sucesso e verificar artefato/manifesto/SHA antes de distribuir.
- Scroll de biblioteca grande continua **não confirmado** em runtime. Solicitar JSON de medições apenas após reprodução no Setup atualizado; Backend Log não é necessário sem evidência de trabalho lento no backend.

### Teste manual focalizado
Atualizar apenas Moku Test isolado. Validar navegação ano/mês/dia, continuidade do histórico, scroll até o final da biblioteca, ausência de manutenção durante uso ativo ou app bloqueado, e Discord READY/reconexão com capa customizada.


## 19. Novo feedback — variante de idioma, saúde das extensões e Popular — 26/12/2026

### Requisitos do usuário
- Source escolhida em PT-BR precisa abrir essa variante, não cair para EN/ALL.
- Na variante ALL, juntar capítulos das variantes ALL/EN/PT-BR habilitadas da mesma obra e rotular cada capítulo com o idioma da source.
- Saúde verifica apenas ALL, EN e PT-BR; os demais idiomas ficam fora do scan e do painel.
- Popular precisa amostrar várias sources e obras aleatoriamente, manter exatamente o conjunto e a ordem durante navegação/buscas e só trocar em restart ou Shuffle.

### Resposta implementada
- Moku 59bd04db6cfe482fd12f91480fa7540c71ab8c5d: source-scoped chapter query/cache, idioma real por capítulo, dedupe por idioma+número, abertura direta de variante e reset para source padrão ao abrir da Biblioteca; health check filtrado a ALL/EN/PT-BR; Popular de uma página por source, fontes/resultados randomizados, estado e ordem persistidos pela sessão, Shuffle restaurado.
- Tsunagu f73f4cc10c21861b73e01326cc4ba5b68245b81e: sync usa a linha exata da variante e não sobrescreve a source ativa.

### Limitação explícita
ALL agrega variantes já relacionadas à obra nas linhas MediaSource; não faz busca geral de equivalentes em todas as sources não relacionadas. Validar manualmente uma obra com variantes EN/PT-BR anexadas. Não inferir idioma quando ausente.

### CI e aceitação
- Moku Validation 51889345602: success (Svelte/TypeScript, i18n, unit tests, build frontend).
- Tsunagu CI 51887377535: success (backend + sandbox).
- Installer run 51889345612: pendente de build/inspeção; sem novo Setup verificado ainda.
- Após Setup aprovado: testar abrir source PT-BR/EN, ALL com várias variantes, saúde só com ALL/EN/PT-BR, Popular estável após busca/Biblioteca, Shuffle e reinício.
- Preservar instalação/perfil normal do Moku; instalar apenas no perfil de Moku Test isolado. Nenhum merge.


## 20. Ajuste final da Saúde nas linhas de extensão — 26/12/2026

- O painel e o scan já filtravam ALL/EN/PT-BR, mas os cartões de extensão ainda exibiam badges ou botões de saúde para variantes fora do escopo. Moku commit `d2e846bd42854d171185a6fac8da9739a489ef5b` aplica o helper central também ao ExtensionCard, ocultando esses elementos para idiomas não permitidos.
- Validation run `51892373103`: **success**. Installer run `51892373076`: **success**. Artefato `17890357213` verificado: ZIP 124.753.139 bytes, SHA-256 `4eff844a176227c7eed82583f29b57d072187ab607a40d1d544c50a08f6fe85c`; Setup 125.016.548 bytes, SHA-256 `259014907933c4e83c09c9708b8a4a0a8db39d0aa7f313668f85b242b3686e95`; manifesto/sidecar conferem e log confirma alvo x64.
- Na rodada manual, expandir ao menos um cartão de extensão multilíngue e confirmar que só ALL, EN e PT-BR exibem estado/botão de saúde.


## 21. Setup final aprovado e validação manual — 26/12/2026

- Moku Desktop Validation `51892373103` e Windows Test Installer `51892373076`: ambos **success** no head `d2e846bd42854d171185a6fac8da9739a489ef5b`.
- Artefato `17890357213`: ZIP 124.753.139 bytes; SHA-256 `4eff844a176227c7eed82583f29b57d072187ab607a40d1d544c50a08f6fe85c`. Contém somente Setup, sidecar e manifesto; sem ZIP aninhado.
- Executável Setup 125.016.548 bytes; SHA-256 `259014907933c4e83c09c9708b8a4a0a8db39d0aa7f313668f85b242b3686e95`, verificado com manifesto/sidecar. Log confirma x64.
- O Setup incorpora a ocultação final dos indicadores/botões de saúde em variantes fora de ALL/EN/PT-BR.
- Aceitação manual do usuário ainda necessária: atualizar somente o Moku Test isolado, testar PT-BR/EN/ALL e os labels de capítulo, conferir Saúde nos cartões expandidos, estabilidade Popular depois de ir à busca/Biblioteca, Shuffle e nova sessão após reinício. Preservar instalação e dados do Moku principal.


## 22. Continuidade integrada — fontes indisponíveis, variantes e Popular — 26/12/2026

### Correções que já estão no código
- Moku `744cad0`: obras vinculadas a fontes de extensão indisponíveis passaram a aparecer em grupo próprio na Biblioteca de Extensões, com contagem; títulos que ainda têm vínculos de extensão não são confundidos com conteúdo local.
- Moku `e536a85`: obras destacadas continuam migráveis; grupos preservam a variante exata e a busca usa o ID da source, evitando resolver apenas pelo package name. Testes cobrem agrupamento por variante e exclusão de sources disponíveis/locais.
- Moku `fb6aeea`: preview prioriza o idioma da extensão instalada em vez de confiar em metadado antigo do source; correção adicional de carregamento assíncrono e fixtures de migração.
- Moku `1786e6c`: preview mantém a variante clicada; Popular acumula contribuições por source e publica o lote estável; ajuste localizado do cabeçalho do Heatmap.
- Moku `437476b`: Shuffle randomiza dentro de cada source e a ordem das fontes antes de intercalar; evita concentrar o início do resultado numa única extensão.
- Tsunagu `5bd1b3b`, `801df7a` e `bce21f7`: filtram variante indisponível, ajustam fixture para coluna `available` e validam pertencimento/disponibilidade da variante no resolver. `06eabcd` restaura a source exata quando um vínculo desaparece durante atualização; `2d29aea` protege a proveniência da extensão/repositório.

### Verificação automática e ressalva
- Moku Desktop Validation run `51904469502` no commit `437476b`: **success** em diagnósticos, i18n, unit tests e build de produção.
- Tsunagu runs `51905760001` (push) e `51905765007` (PR) no commit `bce21f7`: backend build/vet/test e sandbox test estavam verdes; cross-compile ainda estava `in_progress` no último polling.
- Windows Test Installer `51904469491` terminou success, mas pinou Tsunagu `624b726`; esse commit falhou na suíte de testes porque um fixture não continha a coluna `available`. O installer workflow compila o backend sem executar os testes Go. Não distribuir esse artefato como candidato integrado.
- O próximo ajuste é no pipeline Windows: aguardar CI push verde do SHA de Tsunagu fixado e registrar SHA/run ID no manifesto. Evitar build manual/no-op; executar no próximo marco de código relevante.

### Aceitação manual pendente
- PT-BR/EN diretos e ALL com as variantes já anexadas, capítulos rotulados e deduplicados por idioma.
- Saúde restrita a ALL/EN/PT-BR em resumo, painel, cartões e checks individuais.
- Popular estável em busca/navegação, Shuffle efetivamente diferente e nova amostra depois de reiniciar.
- Obras com sources indisponíveis visíveis e migráveis pela variante correta, sem cruzar repositórios.
- Continuam pendentes validações visuais e de performance no Windows do usuário: Heatmap em zoom habitual e outro zoom; scroll de Biblioteca grande e Performance Measurements JSON se ainda oscilar. Preservar também a aceitação de manutenção ociosa e Discord do bloco anterior.

Nenhuma alteração de dados do usuário/Suwayomi foi realizada nesta etapa.

## 23. Proteção do instalador Windows por CI do Tsunagu — 26/12/2026

- Foi identificada uma lacuna no pipeline: o Setup podia concluir success mesmo quando compilava um Tsunagu cujo CI de testes tinha falhado, pois o instalador executava `go build` e pulava `gradle test`.
- Commit Moku `70c9cd62e607236a01718a2e8f338167d9c593ed` reconstruiu o workflow Windows a partir da versão íntegra, adicionando um único gate antes de compilar o fork Tsunagu. O gate exige CI push ou PR concluída com success para o SHA exato fixado, falha em caso de falha e expira em 45 minutos. O manifesto inclui o SHA e a execução que comprovam a CI.
- A CI Desktop do Moku no commit `70c9cd6` terminou **success** (run `51907059118`).
- O Windows Test Installer `51907059112` ainda estava aguardando no gate; não existe Setup candidato para este marco.
- A CI PR do Tsunagu `51906556967` já tinha sandbox e backend build/vet/test em success, mas cross-compile estava em execução na última consulta. O push CI `51905760001` para o commit funcional `bce21f7` terminou success; o head atual `96680ee` adiciona apenas dois arquivos Markdown, mas o gate foi mantido estrito ao SHA exato.
- Próxima ação: confirmar a CI exata de `96680ee`, o avanço do gate e o fim do instalador; inspecionar ZIP/Setup/manifesto/SHA antes de solicitar teste manual.
- A aceitação manual dos fluxos de variantes, Saúde, Popular, migração de fontes indisponíveis, Heatmap, scroll, manutenção ociosa e Discord continua pendente. Não pedir build adicional até fechar este candidato integrado.

## 24. CI de integração validada; Setup ainda em construção — 26/12/2026

- Tsunagu CI PR run 51906556967: success no SHA 96680eea8d94426f49a211d4f31e83cbbbf402c2, incluindo testes sandbox, build/vet/test backend e cross-compile.
- Moku Windows Test Installer run 51907059112 passou pelo gate de CI e fixou esse SHA. Go, Rust, Node, pnpm, deps frontend, build do backend Windows e ferramentas Java/Gradle concluíram success.
- Último polling: sandbox JAR ainda in_progress. Runtime, validação staged, Tauri/NSIS, manifesto e upload pendentes. Não há artefato para distribuir.
- Desktop Validation do Moku run 51907240017: success no HEAD documental atual.
- Próxima tarefa: terminar run 51907059112, inspecionar ZIP/Setup/manifesto/SHA e somente então preparar teste manual integrado no perfil Moku Test.
- A aceitação manual de variantes PT-BR/EN/ALL, Saúde, Popular/Shuffle, migração de sources indisponíveis, Heatmap, scroll, manutenção ociosa e Discord permanece pendente.
- Nenhuma alteração em main/upstream ou dados originais do Suwayomi.
## 25. Tauri/NSIS em andamento — 26/12/2026

- Moku Windows Test Installer run 51907059112: sem falhas; 16/26 etapas concluídas. Gate, backend Go Windows, sandbox JAR, runtime Java e validação staged concluíram success. Tauri/NSIS é a etapa ativa; manifesto e upload pendentes.
- Tsunagu CI run 51906556967 para o SHA pinado 96680ee: success. Moku Desktop Validation run 51907607288: success.
- Próximo passo: finalizar o instalador, inspecionar ZIP, Setup, manifesto e SHA-256; só então oferecer teste no perfil Moku Test isolado.
- A aceitação manual integrada continua pendente. Não tocar no Moku normal nem nos dados originais do Suwayomi.

## 26. Cover Picker/Home — busca por relevância e invalidação de capa — 26/12/2026

- Moku commit `747e88adb84e24f9da2bff54b9eddce1b0615205` corrige a busca do Cover Picker: termos significativos precisam aparecer em ordem no título, com gaps limitados e score decrescente; testes cobrem termos invertidos e lacunas grandes.
- Aplicar capa usa o `thumbnailUrl` efetivo devolvido pelo backend; a ficha atualiza a linha da Biblioteca imediatamente. O Hero/backdrop e a miniatura compartilham cache-busting por media ID, preservando query/fragment da URL.
- `Refetch source` limpa `cover_override`/`cover_local_path` do backend via `setMediaCover(null)` e a preferência `mangaPrefs.coverUrl` local antes de buscar a capa da fonte. Sem alteração da identidade, sources, capítulos ou histórico da obra.
- Moku Desktop Validation run `51909088809`: **success** em Svelte/TypeScript, i18n, unit tests e produção.
- Tsunagu SHA exato `e549a5d0d41144aa180496407fcac3c1ae1a3891`, CI run `51907920614`: **success**. Moku Windows Test Installer run `51909088781`: **success**.
- Artifact verificado ID `17896273835`: `Moku-Test_0.16.0_x64-setup.exe`, Windows x64; ZIP contém apenas Setup + SHA sidecar + manifesto. Setup SHA-256 `259413b51340a147e4b2e0271edd397a294203fccf1e42d75a270f7ce21ec1fb`; manifesto bate Moku/Tsunagu/CI.
- **Aceitação manual pendente:** no Moku Test isolado validar resultados `Naruto`/`One Piece`/`JoJo`, seleção e propagação em detalhe/Biblioteca/Recent Activity/Hero, e `refetch source` restaurando capa de origem. Não declarar correção visual universal só por CI.
- Agrupar com testes pendentes de variantes, Saúde, Popular/Shuffle, migração, Heatmap, scroll, manutenção ociosa, Discord e seek/Chapter Picker. Nenhuma alteração em main/upstream, Moku normal ou dados originais do Suwayomi.


## 27. Review manual da build anterior + evidências de backend — 26/12/2026

### Entrada recebida
- Review verbal detalhado do usuário, Performance JSON (schema v2, 1.163 requests, 62 falhas) e backend log de Tsunagu 0.6.0-test. JSON gerado em 04:45:57Z / 01:45:57 BRT. O SHA da build testada não consta no JSON/log; não fixar SHA sem o manifesto correspondente.
- Boa percepção inicial: servidor e Biblioteca abriram mais rápido. Problemas vistos: ano do Heatmap adicionando altura/scroll sob zoom; PT-BR retornando capítulos EN/ALL; Preview do Popular com capítulos ausentes/rota de biblioteca local; rajadas de seis obras da mesma source; obras com source removida invisíveis para migração; scroll com frame gap perto de 324 ms ao fim; primeira utilização de algumas extensões com mensagem genérica de erro; atraso variável nas capas do Discord; capítulos/fontes com latência inconsistente.

### Baseline numérico
- `PopularManga`: 39 falhas / 323 chamadas, média 885 ms, máximo 10.020 ms.
- `ResolveMediaEntry`: 12 / 100, média 1.279 ms, máximo 11.114 ms.
- `LatestUpdates`: 11 / 91, média 954 ms, máximo 4.673 ms.
- `Chapters`: 0 falhas / 99 chamadas; há uma medição de inventory bem-sucedida em 3.233 ms e uma parcial de 330 ms ligada a ResolveMediaEntry.
- `Library`: 16 chamadas, média 2.468 ms, máximo 3.829 ms; `library.load` 3.455 ms; `library.scroll.frame_gap` 323,7 ms (partial). Loaders de métricas no backend: 1.407–2.204 ms para lotes de 86–372 mídias.
- `StorageInfo` chegou a 12.023 ms. MangaDex PT-BR levou 4.673 ms; MangaDex EN ficou entre ~773 e 920 ms nas amostras. Duas imagens no host `static.mfcdn.cc` expiraram com HTTP timeout de 15 s / 502.
- O backend exibe successful load para os IDs presentes no trecho (97, 185, 100, 1248, 365, 158, 1337); isso não responde integralmente à mensagem genérica reportada para outros IDs. As 62 falhas agregadas são contabilizadas em PopularManga, ResolveMediaEntry e LatestUpdates; não há erro individual por extension ID no JSON.

### Correções posteriores mapeadas (já no código de 747e88a)
- Heatmap header e Preview de variante/Popular batch: Moku `1786e6c`.
- Obras em unavailable source visíveis na biblioteca de migração e identidade exata: Moku `744cad0`, `e536a85`, `fb6aeea`.
- Shuffle preservando diversidade de sources: Moku `437476b`.
- Recuperar source row variante ausente na sincronização; resolver respeitando repositório; bloquear variante indisponível: Tsunagu `06eabcd`, `2d29aea`, `5bd1b3b`, `bce21f7`.
- O código de Preview de Moku passa a preferir o idioma da variante selecionada e consulta capítulos por source exata. Tsunagu recupera a linha ausente da variante exata antes de sync, em vez de depender de uma source ativa diferente.

### O que segue aberto
- Falhas PopularManga/LatestUpdates sem diagnóstico por source: melhorar observabilidade e atribuir causa (endpoint/extensão/sandbox) sem supor falha de load do JAR.
- Scroll da Biblioteca: o JSON confirma frame gap de 323,7 ms; investigar virtualização + métricas GraphQL sem regressão no overscan.
- Biblioteca: loaders de métricas são um custo mensurável (1,4–2,2 s); medir e otimizar por lote/cache.
- Capas: separar atraso da source/CDN (`static.mfcdn.cc`) de Discord Rich Presence; não declarar bug específico do Discord com base só em logs do proxy geral.
- StorageInfo 12 s e latência PT-BR do MangaDex precisam ser isoladas antes de mexer em timeout/concurrency.
- Aceitação manual dos commits posteriores ainda pendente; usuário ainda não testou Setup `747e88a`.

### Regra de aceitação
- A rodada seguinte deve validar, em conjunto, variantes PT-BR/EN/ALL, caso Berserk/MangaBall, Popular Preview/lotes/Shuffle, migração de fontes indisponíveis, ActivityHeatmap em zooms e scroll de Biblioteca, manutenção ociosa e Discord/imagens. Não pedir novamente para reproduzir no Setup antigo; ele já foi avaliado. Não afirmar que a build `747e88a` está aprovada até o usuário testar.


## 28. Popular global, scroll observável e desempenho do loader de Biblioteca (26/12/2026)

### Correções Moku
- Popular processa o source pool inteiro numa rodada global com worker pool de 4 requests; resultados são intercalados uma vez no conjunto completo. Teste cobre streaks entre batches anteriores. Trade-off: time-to-first-card pode aumentar até a source mais lenta concluir; medir `browse.popular.first_page`.
- Scroll da Biblioteca: `library.scroll.frame_gap` agora acompanha RAF contínuo enquanto o scroll está ativo; a alteração corrige o instrumento, não declara resolvido o stutter real.
- Performance JSON passa a schemaVersion 3 e agrega `browseSourceOperations` por source e operação (Popular/Latest/Search), com contadores e duração. Labels são sanitizados e URLs/paths viram `Other source`; não exporta erro bruto, IDs internos ou URLs.
- CI Moku Desktop Validation run 51916134413 no SHA 6d6c770: success.

### Backend e benchmark Tsunagu
- Migration 0044 cria `idx_chapters_media_source_number(media_id, source_id, number)` para o filtro da source ativa no loader de métricas da Biblioteca; teste Go confirma que o índice foi aplicado.
- Benchmark push CI 51915419149 no SHA e7b7774: success. CI PR exata 51915424039: success.
- No fixture sintético (100 mídias, 300 capítulos/mídia, uma source por mídia), mediana de 3 execuções do loader agregado vs quatro queries antigas: 12 mídias ~15,50 vs ~277,80 ms; 48 ~56,38 vs ~1.083,37 ms; 100 ~116,53 vs ~2.282,12 ms. Para 48 mídias: 18,7 KB/135 allocs vs 32,7 KB/360; para 100: 34,9 KB/251 vs 63,0 KB/628.
- Esses números validam o loader agregado contra a estratégia anterior, não isolam o ganho do índice 0044 e não reproduzem o banco real com várias variantes. A melhoria no banco do usuário permanece pendente de Performance JSON posterior.

### Pendências
- Validar Popular (ordem, diversidade, Shuffle, capítulos no Preview e tempo até o primeiro cartão).
- Validar scroll até o final e retorno; nova amostra RAF deve distinguir pausa entre eventos de queda real de frames.
- Validar variantes PT-BR/EN/ALL e caso Berserk/MangaBall, migration de sources indisponíveis e source loader errors de primeira utilização.
- Separar atraso do Discord artwork de timeout de capa geral/CDN; baseline tinha duas chamadas de 15 s ao host static.mfcdn.cc.
- Nenhum destes itens está manualmente aprovado. O próximo Setup Moku Test deve ser verificado por manifesto e SHA antes da entrega, e testado apenas no perfil isolado.



## 29. Conclusão do bloco e entrega Moku Test 0.16.0 — 26/12/2026

### Estado do pacote
- Moku SHA `6d6c7701757bc570ca8f5cf49bf03c44872a86ca`; Tsunagu SHA `e7b7774d1cdb6f6f7faf3a3f4a89f9f32cd4e7ed`.
- Moku validation `51916134413`, installer `51916134419`, Tsunagu push `51915419149` e PR `51915424039`: todos success.
- Artifact `17899828137`, expira `2027-01-09T07:45:27Z`. ZIP SHA `c8679eca27fcf3345e42c049a20e3cb21f4ad5f73a36e7dc5570a44d449a5ff2`. Setup x64 SHA `731e98dd6f4068d5a6167ec7b48889d05510e142a9804c18af41ab8a51b0439f`; manifesto, sidecar e binário extraído conferem. MOKU_TEST_BUILD=1.

### Resumo das mudanças do bloco
- Popular: global source interleave com worker pool 4, regressão de source streak entre batches.
- Biblioteca: scroll diagnostics RAF contínuo (instrumentação); Tsunagu migration 0044 cria índice composto ativo de capítulos media/source/number, com teste de migration.
- Diagnostics: Performance JSON v3 agrega Popular/Latest/Search por source display name sanitizado, com contadores e tempos, sem URLs, IDs ou mensagens brutas.
- Mantidas correções posteriores ao review: variant Preview/chapters, recuperação source exata, unavailable source/migration, Heatmap e Shuffle.

### Limitações e aceitação
- Benchmark synthetic confirma loader agregado vs quatro queries antigas, mas não isola ganho específico do índice 0044 nem reproduz múltiplas sources por media.
- RAF sampler corrige medição, não o stutter real. Popular global corrige streaks entre grupos, mas requer medir o atraso do primeiro cartão.
- CI/Setup/integridade concluídos; teste manual no Windows ainda não realizado pelo usuário. Próxima rodada deve usar exclusivamente perfil isolado Moku Test e validar PT-BR/EN/ALL + Berserk, Popular Preview/Shuffle/performance, source migration, Heatmap, scroll, extensões lazy load, Discord/artwork.
- Não tocar Moku normal, dados Suwayomi ou perfil principal. Não fazer reset, import/export nem apagar dados. Sem merge de PR #1 ou alterações em main/upstream.

## 30. Correções de idioma/variantes, foldering e ajustes da Home — 26/12/2026

### Regressões recebidas da build 0.16.0
- Source 97 / Berserk: Source ... resolved to a different title.
- Foldering de media 2124: database is locked (5) (SQLITE_BUSY).
- Sources multivariantes (Mangabal, X-Comic e outras) podem exibir/carregar idioma diferente da source escolhida; label do MediaPreview/SeriesDetail também podia indicar variante incorreta.
- Filtro de idioma em Installed mantinha variantes irmãs fora do idioma selecionado.
- Pedido de Shuffle/Revert em Popular/Recent e pequeno ajuste do Heatmap no zoom 125%.

### Causa e remediação commitada
- Moku 6ae869f: rota base preserva source ID ao produzir solicitação de capítulos; teste de PT-BR/EN.
- Moku 9364e25: Installed passa somente variantes correspondentes ao filtro. Shuffle/Revert adicionados ao Popular e Recent/Latest, preservando ordem original e paginação; helper e teste determinístico.
- Moku ed4ffcb: seletor compartilhado usado pela ficha e pela prévia; rótulo acompanha variante consultada; teste para source por idioma, ativa e ID explícito. Heatmap header/year controls acompanham zoom e ano fica no mesmo nível tipográfico de Activity; grid preservado.
- Tsunagu 5df0bcc: ao atribuir pasta a uma obra já salva, evita nova chamada SetInLibrary e UPDATE redundante em added_at; GraphQL só garante sandbox quando mídia nova/remota precisa de enrich.
- Tsunagu fdcede8: import e setup do teste corrigidos depois da Action apontar undefined: sql.

### CI e estado
- Moku Desktop Validation 51924658874 (ed4ffcb): success.
- Moku Windows Test Installer 51924658505 (ed4ffcb): acionado automaticamente por push, em andamento no checkpoint; nenhum Setup inspecionado ou entregue.
- Tsunagu push 51924362055 e PR 51924366887 (fdcede8): em andamento; sandbox push passou, backend ainda validando.
- Tsunagu PR CI 51924341414 falhou no commit anterior 5df0bcc por falta de import no teste, corrigido em fdcede8.
- Não declarar SQLITE_BUSY definitivamente resolvido até CI e teste no perfil Moku Test. Não adicionar retry amplo sem confirmar contenda remanescente.

### Teste de aceitação
- Perfil isolado Moku Test: Berserk / Source 97, preservar guard de ID mismatch; Mangabal/X-Comic PT-BR e EN; labels de source na prévia/ficha; Installed filter; Shuffle/Revert e load-more; adicionar mídia já salva e nova à pasta; Home 125%.
- Scroll da Biblioteca grande permanece inconclusivo: PC estava com carga em background. Só mexer na virtualização após observar em sistema ocioso e correlacionar RAF sampler.
- Se SQLITE_BUSY continuar: obter log de backend, mapear writes/BeginTx concorrentes e testar retry limitado em erro busy para operações idempotentes.
- Se Source 97 continuar: coletar extension ID, source ID, external ID e media ID antes/depois do resolver; não desativar validação de título/identidade.

### Design futuro — Home e ambiência
- Highlights via engrenagem: 10 slots visíveis, até 5 pins, feeds Last read, Latest added, Popular Now por source selecionável, Random, Most read e biblioteca/pasta escolhida; identidade por media ID, sem duplicatas; pins prevalecem; cache/TTL e refresh background para não consultar todas as sources na abertura.
- Ambiência: componente compartilhado de backdrop local ao topo do preview/ficha, com capa já em cache, blur moderado, scrim e cor dominante extraída uma única vez/cacheada por capa; fallback imediato ao accent. Evitar wallpaper global e análise de pixels no caminho crítico. Opções Off / Home / Home + Preview / todas as fichas; padrão Home.
- Ideias acima não fazem parte dos commits desta seção; implementar em bloco separado, preservando responsividade e acessibilidade.

## 31. Roadmap aprovada: Home Highlights, descrição, ambiência, repositórios e Chapters (26/12/2026)

### Ordem de prioridade decidida pelo usuário
1. Concluir correções atuais e fazer Home ficar funcional/estável, incluindo Highlights, descrição e ambiência.
2. Implementar separação independente de extensões por repositório (última etapa estrutural antes de Chapters).
3. Depois, iniciar Chapters com tradução e upscale.

### Home — implementação aprovada
- Engrenagem na seção Highlights para configurar até 10 itens e até 5 pins manuais.
- Fontes: últimas lidas; últimas adicionadas; Popular Now (selecionar sources/repositories, selecionar todas/desmarcar todas); aleatórias; mais lidas; biblioteca/pasta específica.
- Sinopse obrigatória do item destacado na Home. HeroStage já renderiza heroManga.description em Markdown; preservar este comportamento e conectar o sistema de Highlights à descrição disponível no objeto em cache. Não fazer fetch extra bloqueante para desenhar a descrição. Estado sem sinopse não deve deixar lacuna visual.
- Ambiência por configuração: Off / Home / Home + Preview / All title pages, default Home. Backdrop com capa cacheada, blur/scrim, cor dominante derivada uma vez e salva em cache; fallback imediato. Aplicar só no palco/parte superior da Preview e ficha, sem wallpaper do app inteiro.
- Cache, TTL, dedupe por media ID, refresh background/stale-while-revalidate, limites de concorrência. Não fazer fan-out de Popular Now para todas as fontes no mount da Home nem atrasar first paint.
- Aceitação: 10 destaques sem duplicatas, no máximo 5 pins; pins têm precedência; todas as origens selecionadas funcionam; descrição é exibida; toggles de ambiência persistem e não degradam memória/CPU/scroll.

### Separação de repositórios — diagnóstico técnico e contrato futuro
- Comportamento desejado: duas cópias de MangaDex (ou qualquer package/name igual) de repositórios diferentes aparecem como itens separados e ambos podem ser instalados/abertos. Uma cópia não substitui nem assume o estado da outra.
- Confirmado na produção em 26/12/2026:
  - extensions.package_name ainda tem UNIQUE global na migration inicial.
  - UpsertExtension/UpsertSideloadedExtension conflitam por package_name global.
  - applyRepoIndexForSnapshot trata ErrNoRows do outro dono como package ignorado.
  - extension_source_variants ainda tem PRIMARY KEY(package_name, source_id).
  - repository_key e media source provenance já foram adicionados nas migrations 0041/0042; há testes que simulam as chaves compostas futuras, mas não há migration de produção que habilite coexistência real.
- Nova identidade deve ser repository_id + package_name para linhas de extensão; repository_key + package_name + source_id para variants. UI e APIs sempre passam local extension ID + repository identity; getters legados por package_name só podem resolver quando houver exatamente um candidato e devem retornar ambiguous para duplicatas.
- Atualizar listagem, filtro, search, Sources sidebar, Preview, chapter resolution, attach/migration, install/update/uninstall, repository archive/re-add, triggers de relink/default/preferred/removed e backup/import/export.
- Não mover a extensão existente para o segundo repo e não regenerar ID/runtime da extensão antiga. A nova linha ganha identidade e instalação separadas.
- Preservação: media IDs, extension owner e repository provenance, media_sources/source variants, capítulos, progress, bookmarks, downloads, folders, tags, genres, cover overrides/cache, links e trackers. Não mesclar obras por nome/título. Anexar nova media_source só por identidade e equivalência comprovadas; caso contrário deixar separada/ambiguous.
- Migração conservadora e reversível: backfill somente por FK/owner/key demonstráveis; repository_key NULL continua unknown e pede relink explícito. Backup anterior, DB temporário, validação de contagem/referências, rollback pronto, nenhum reset ou remoção dos dados do usuário.
- Testes: duplicatas do mesmo pacote/nome em dois repositórios, source ID duplicado entre ambos, ciclo install/update/uninstall independente, sync/index/re-add/archive, biblioteca de A preservada, B adicionada sem tocar A, capítulo/progresso/pasta intactos, backup round-trip, fontes ambíguas sem fallback.

### Chapters — etapa após repository isolation
- Traduzir conteúdo de capítulo de forma opcional sem modificar o original, permitir alternar/comparar e cachear por item/idioma/versão.
- Upscale opcional de páginas sem sobrescrever originais, cache por parâmetros e execução que não bloqueie navegação/scroll. Reader permanece útil com ambos desligados.
- Definir provedor e algoritmo, compatibilidade com fontes, limites de RAM/VRAM/CPU, cache e UX somente ao iniciar essa etapa. Não antecipar dependências pesadas.

### Estado do trabalho atual
- Moku Desktop Validation 51924925669 no SHA documental 0e750a7: success.
- Tsunagu push/PR do código fdcede8 (51924362055 / 51924366887): success; PR de documentação ed85432 (51924946574): success.
- Moku Test Installer 51924658505: em progresso no último check; componentes staged já validados e Tauri/Windows em compilação. Não divulgar enquanto manifesto, ZIP, Setup e SHA não forem conferidos.
- Não confundir esta roadmap aprovada com implementação concluída. Home Highlights/ambiência e repo separation ainda não foram implementados; descrição atual do Hero já existe e deve ser preservada/integrada.


## 44. Home Highlights, sinopse e ambiência — implementação frontend (26/12/2026)

**Implementado no Moku; CI integral verde no SHA final 6c635e3b3f69bfdb749443006d03a4c99fc59d9d. Teste visual/manual no Moku Test ainda pendente.**

- A Home substitui o Hero temporário de quatro slots por seleção configurável de até dez destaques e até cinco pins de títulos já presentes na biblioteca. A engrenagem abre o modal; Settings persistem pela estrutura existente, sem migration.
- Fontes: Recentemente lidas, recentemente adicionadas, Popular Now (fontes selecionáveis, Select all/none), aleatórias, mais lidas e biblioteca/pasta. Ordem fixa: pins primeiro, depois feeds numa prioridade previsível. Repetições são filtradas por ID e título normalizado.
- Popular Now só faz fetch quando habilitado e quando há fontes escolhidas. Usa filtros de idioma já configurados, concorrência máxima 3, snapshot in-memory com TTL 10 min e refresh stale-while-revalidate; falha isolada de uma fonte não cancela as outras.
- A rotação é configurável (default 8s) e pausa durante hover/foco/modal. Não carrega inventários de capítulos em cada rotação; capítulos são consultados no destaque inicial e quando o usuário navega manualmente.
- A descrição Markdown existente permanece. Se não estiver disponível no objeto do destaque ativo, a Home busca metadata em background para uma única obra ativa; evita requests repetidos para ausência/falha e não reserva espaço vazio sem sinopse.
- Ambiência: Off/Home/Home+Preview/All title pages; default Home. Componente compartilhado no Hero, Preview e ficha. Reutiliza imagem de capa resolvida, blur/scrim local; cor dominante é amostrada em miniatura 16×16 durante idle, com cache LRU em memória de 128 e fallback para accent. Sem wallpaper global, sem mutação/re-encode de capa e sem bloqueio do primeiro paint.
- Testes cobrem normalização/límites, pins/ordem, feeds, pasta, random, sessões mais recentes, dedupe cross-feed, Popular TTL e cor dominante.
- Limitações: feed Most read usa a janela de até 1.000 sessões que o estado cliente carrega, não total vitalício; cache Popular/cor é volátil em memória; dedupe por título pode confundir obras/edições homônimas; configuração de ambiência fica na engrenagem da Home, sem página geral de Settings.

### CI e pacote

- Moku Desktop Validation 51931907403 no SHA 6c635e3: **success integral** (Svelte/TypeScript, translations, unit tests e produção frontend).
- Moku Windows Test Installer 51931907390: **in_progress** no último snapshot; gate de CI Tsunagu e checkout exato completaram, mas o instalador não foi inspecionado nem distribuído.
- Tsunagu HEAD c7cd05bb64cd6e815028b0ad10cfabab22456e5a, sem mudança funcional.

### Validação manual pendente no Moku Test

Testar persistência, 1/10 itens, cinco pins, feeds individuais/combinados, Popular source selection/Select all/none, fonte indisponível, dedupe/ordem, pasta, random, rotação e pause, sinopse cacheada/ausente, quatro modos de ambiência, zoom 125/150, contraste, scroll, CPU/RAM e ausência de chapter fetch durante auto-rotação. Não resetar/importar/exportar o perfil principal ou tocar nos dados do Suwayomi.

**Próxima etapa bloqueada pelo aceite manual:** somente depois de Home aprovada iniciar separação de extensões por repositório. Chapters continua posterior a repository isolation.


### 44.1. Retenção do snapshot stale em falha total de Popular Now

- Correção final no Moku 26a6740f9fe0a7831e1b4dcb6989f0053ecd63ec: uma falha de todas as fontes selecionadas não substitui snapshot stale válido por array vazio. O cache só é renovado quando pelo menos uma fonte retorna uma resposta válida; resposta vazia de fonte que respondeu com sucesso continua sendo um resultado válido.
- Helper shouldReplaceHomePopularSnapshot e teste unitário cobrem nenhuma fonte bem-sucedida versus ao menos uma.
- CI Moku run 51932415694: **success integral** incluindo diagnósticos, i18n, unit tests e produção frontend.
- Installer Moku run 51932415662 permanece **in_progress**, aguardando o CI Tsunagu no HEAD documental fe2064673d318224e384143169a84d476c7846b0. Não compartilhar Setup até terminar e validar artefato.


### 44.2. Build Moku Test #36 — Home Highlights e ambiência (26/12/2026)

- Workflow Installer `51932415662`: completed/success; artifact ID `17907335218`.
- Setup `Moku-Test_0.16.0_x64-setup.exe`, 125,030,017 bytes.
- SHA-256 EXE: `2c7f853578a3bee24ce72b7cf03c1ed2b659d195728226f0196105adf9b39235`.
- SHA-256 artifact ZIP: `fde8585bde19dc2c23c3a6a8ba861feb4b0f29b517ce067b4e69e1e663e3148e`.
- Pós-download: hash do EXE confere; manifesto e sidecar conferem; ZIP tem somente os três arquivos esperados na raiz; sem ZIP interno; build log confirma Tauri/Cargo `x86_64-pc-windows-msvc` e NSIS `Target: x64`. O stub PE32 x86-unicode é o bootstrapper NSIS, não a arquitetura do aplicativo.
- Moku code commit `26a6740f9fe0a7831e1b4dcb6989f0053ecd63ec`; Tsunagu tested commit `fe2064673d318224e384143169a84d476c7846b0`, CI run `51932269953` success.
- Build manifest confirma `MOKU_TEST_BUILD: 1` e hooks de instalação isolados; sem ações globais em processo/firewall.
- Próxima ação: teste manual no perfil Moku Test isolado. O Setup está pronto para usar, mas Home ainda não tem aceite visual do usuário. Manter bloqueada a separação de repositórios até esse aceite.


## Review de uso — idioma real, novels, scroll, Home e leitor (26/12/2026)

### Divergência entre idioma exibido e conteúdo real
- Xcomic PT-BR e MangaBowl PT-BR podiam mostrar idioma correto enquanto a sincronização do inventário usava capítulos da variante default inglesa.
- Causa no Tsunagu: ao anexar/migrar, uma fonte legacy já associada ao mesmo extension row e sem `legacy_source_id` não recebia o `SourceID` selecionado, porque o código só atualizava a identidade quando o extension row mudava. O sync então usava o `ext.SourceID` preferido.
- Corrigido em `54b613afd2150ff9884a100f6570b64e03a65ff8`: `sourceIdentityNeedsUpdate` faz persistência do source ID selecionado antes de sync, em attach e merge. Teste cobre fonte legacy no mesmo título e fonte recuperada de outro título.
- Corrigido em `a7ffffa97503ef8ceac4c69eba10771b3a2cd496`: para registro sem source ID, inferir só uma variante da mesma extensão/pacote/idioma e invalidar timestamp para exigir refresh exato. Candidatos ambíguos ou sem procedência não são inferidos; variante única não é forçada a sincronizar em toda abertura.
- Validação manual ainda necessária: confirmar em Xcomic e MangaBowl que nome/numeração dos capítulos e páginas/imagens são PT-BR após reabrir e migrar.

### Falha na primeira carga de novels
- Plugins JS de novel usam legitimamente `sourceId=0`; a validação geral rejeitava todos como “no usable source variants”.
- Corrigido: `NOVEL` pode ser carregado com ID 0; MANGA/ANIME continuam exigindo ID positivo. Sandbox também devolve `lang` e `name` declarados por `NovelPlugin`.
- CI do Tsunagu passou; runtime das extensões instaladas precisa ser confirmado pelo usuário.

### Leitor
- Reflow das imagens tardias podia mudar a altura de placeholders no longstrip e deslocar a leitura. A correção captura âncora antes de aplicar proporção real/normalização, restaura depois do reflow e usa busca binária para achar a página sob a linha de leitura.
- `fitWithinWindow` escala somente a apresentação CSS à janela real do leitor; não altera/recomprime original.
- `normalizePageSize` usa mediana de portrait pages e limiar de 12%, com mínimo de 3 amostras; landscape/double spreads/outliers ficam sem normalização.
- Teste visual do scroll longo e das opções novas permanece pendente no Moku Test.

### Home
- Ambiência reduzida a Off/On só na Home.
- Barra de progresso da rotação adicionada.
- Source icons em Popular Now usam fallback adequado quando o ícone não carrega.
- Modal mantém altura fixa; área interna faz scroll para não empurrar o botão Save para fora da tela.
- A percepção de velocidade da Home ainda precisa de avaliação manual no Windows, especialmente com Popular Now; não multiplicar prefetch ou chapter loading sem medição.

### CI e entrega
- Moku validation run `51945443445`: success integral em `a7ffffa97503ef8ceac4c69eba10771b3a2cd496`.
- Tsunagu CI run `51944639835`: success integral em `54b613afd2150ff9884a100f6570b64e03a65ff8`.
- Windows Test Installer run `51945443433`: ainda construindo no último checkpoint. Não marcar build nem entregar setup até o artefato exato ser verificado.
