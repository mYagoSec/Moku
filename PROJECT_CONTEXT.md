# PROJECT_CONTEXT.md — Moku + Tsunagu (contexto ativo)

**Revisado em:** 26/12/2026  
**Ponto de entrada recomendado:** comece por [CURRENT_HANDOFF.md](CURRENT_HANDOFF.md), que resume em linguagem direta o estado atual, as decisões recentes e a próxima tarefa. Depois leia este arquivo e o README antes de trabalhar; no Moku, leia também `USER_FEEDBACK_AND_REMEDIATION_PLAN.md`. Este `PROJECT_CONTEXT.md` é o registro técnico cumulativo, não uma transcrição literal dos chats. O histórico anterior também está preservado em [PROJECT_CONTEXT_ARCHIVE_2026-12-20.md](PROJECT_CONTEXT_ARCHIVE_2026-12-20.md).

## 1. Objetivo e requisito central de qualidade

Construir a experiência Windows Desktop do Moku apoiada pelo Tsunagu, mantendo a profundidade funcional do Suwayomi e melhorando a interface sem reescrita desnecessária.

**PRIORIDADE MÁXIMA E PERMANENTE: VELOCIDADE E RESPONSIVIDADE.** O usuário espera que Moku e Tsunagu sejam rápidos, responsivos e, sempre que possível, pareçam instantâneos. Isso vale para toda a aplicação, não apenas para uma tela ou uma otimização específica:

- Biblioteca, capas, pesquisa global, Popular, Tags, Source, metadados, contagem/inventário de capítulos, fichas de obras, leitor, barra de progresso, navegação, extensões, downloads e retorno às telas anteriores.
- A interface deve responder imediatamente à ação, renderizar conteúdo útil progressivamente e não aguardar tarefas secundárias ou fontes lentas para mostrar o que já está disponível.
- Não repetir consultas nem recarregar resultados/capas/metadados sem necessidade. Reutilizar cache e estado ao voltar de uma ficha/tela; invalidar apenas quando os dados realmente mudarem.
- Operações longas em background devem ser canceláveis, limitadas e cooperativas. Não podem disputar desnecessariamente SQLite, CPU, disco, rede ou sandbox com ações interativas.
- Evitar polling agressivo, inicialização pesada síncrona, fan-outs sem limite, N+1 queries, locks longos e trabalho duplicado.
- Corrigir tanto a latência real quanto a sensação de lentidão: feedback imediato, resultados parciais, skeletons/estados corretos, progressos verdadeiros e ausência de congelamentos.
- Não declarar “mais rápido” sem medições. Comparar sessões frias e quentes, tempos por operação/fonte e comportamento integrado no Windows. Estabelecer metas numéricas depois de identificar gargalos e obter baseline confiável; “instantâneo” é o padrão de experiência desejado, não licença para inventar medições.

Preservar recursos já implementados, filtros nativos e resultados entre fontes. Não substituir o comportamento do Suwayomi por soluções genéricas incompletas. Não inventar dados, capítulos, metadados ou status.

## 2. Repositórios, branches e limites

- Forks próprios: [mYagoSec/Moku](https://github.com/mYagoSec/Moku) e [mYagoSec/Tsunagu](https://github.com/mYagoSec/Tsunagu).
- Branch de desenvolvimento obrigatória: `work/windows-desktop` em ambos.
- Nunca desenvolver em `main`, nunca alterar upstreams e nunca trabalhar na biblioteca/banco original do Suwayomi.
- Produto prioritário: Moku Desktop Windows x64.
- Distribuição de teste/Windows: somente instalador Setup `.exe`. Não criar, manter ou oferecer Portable ZIP. O ZIP automático do GitHub Actions para transportar artifacts é apenas mecanismo interno aceitável.
- Builds de teste devem ser isoladas da instalação normal e dos dados originais. Não gerar nova instalação enquanto a regressão principal ainda não estiver corrigida e validada em CI.
- Não alterar, sobrescrever, migrar ou excluir dados do usuário sem ação explícita.
- Manter as duas cópias deste `PROJECT_CONTEXT.md` byte a byte idênticas.
- Tsunagu PR #1 é validação-only: deve permanecer aberta como draft, base `main`, sem merge. Não mudar isso sem instrução explícita.

## 3. Arquitetura resumida

- **Moku:** Svelte/SvelteKit + TypeScript, empacotado por Tauri/Rust. Responsável pela UI, navegação, busca, biblioteca, detalhes, leitor, filtros, migração, preferências e integração GraphQL.
- **Tsunagu:** backend Go, GraphQL, SQLite, sync, downloads, mídia e processos de metadados.
- **Sandbox:** JVM/Kotlin executa extensões. Seu ciclo de vida/startup precisa ser tratado como parte do desempenho da experiência desktop.
- Correções que cruzem frontend/backend devem ser coordenadas e testadas integradamente. Uma UI rápida não pode esconder um backend lento, nem um backend correto justificar uma interface bloqueada.

## 4. Contrato de trabalho

1. Trabalhar somente nos dois forks e na branch correta; conferir HEAD/CI antes de escrever.
2. Antes de qualquer nova sessão, ler este arquivo e o README de ambos os repositórios. Ler o plano ativo de feedback do Moku quando houver trabalho de regressão; não carregar o arquivo de histórico inteiro rotineiramente.
3. Trabalhar em blocos coerentes e substanciais. Agrupar correções relacionadas, não fragmentar artificialmente em alterações minúsculas nem exigir que o usuário escreva “continue” repetidamente.
4. Não pedir informações já fornecidas. O Measurement JSON do Moku Test #18 já foi recebido; o Backend Log disponível é apenas um trecho parcial. Não pedir o JSON novamente; solicitar somente o Copy all integral do Backend Log se ainda estiver pendente.
5. Distinguir causa confirmada, hipótese e sintoma. Inspecionar código e reproduzir/regredir antes de afirmar causalidade.
6. Testar mudanças com os testes relevantes, typecheck/lint/build/CI aplicáveis. Relatar claramente o que passou e o que ainda depende de teste manual no Windows.
7. Não sacrificar dados, recursos ou integridade para ganhar velocidade. Não fazer refatoração ampla sem evidência.
8. Medir antes/depois, incluindo cache frio/quente, primeira resposta útil, conclusão total, piores fontes, utilização de CPU/RAM, disco e erros quando aplicável.
9. Atualizar este arquivo nos dois forks sempre que houver decisão, diagnóstico, mudança, teste ou novo bloqueio; manter os arquivos idênticos.
10. Respostas ao usuário em PT-BR, diretas e curtas, com resumo do trabalho realmente realizado.

## 5. Funcionalidades e trabalho já incorporados

O histórico detalhado, commits e testes anteriores estão preservados no arquivo de arquivo histórico. Em termos gerais, a branch já contém trabalho substancial em:

- importação preservadora de biblioteca/backups e fontes indisponíveis;
- busca global agrupada por fonte, preferências de fontes/idiomas, históricos e resultados progressivos;
- Popular Right Now com snapshots/shuffle/paginação por fonte;
- filtros nativos, navegação por fonte e tags/gêneros;
- contagem e detecção conservadora de capítulos/lacunas;
- migração individual/em lote, retries e preservação de rascunho;
- Quick Add, pastas, diagnósticos de biblioteca e saúde das extensões;
- telemetria local de desempenho e diagnósticos GraphQL;
- otimizações de trabalho ocioso, caches, fila de downloads, sync, StorageInfo e lifecycle do sandbox/registry.

Não reimplementar recursos já existentes sem primeiro auditar o código atual. Consultar o arquivo histórico e os testes quando necessário.

## 6. Estado verificado dos forks em 21/12/2026

- Branches de desenvolvimento: `work/windows-desktop` nos dois forks; `main` e upstreams não foram alterados.
- Moku:
  - HEAD de código desta sessão: `5ff236b202443866dcc2443feb3508fc02860e51` (`fix(extensions): define snapshot cache default TTL`), precedido pelos commits `080fa137` (consulta leve/cache compartilhado) e `719c96e` (separação do cache puro para testes).
  - Moku Action run 50750673890 no HEAD `5ff236b`: completed/success; Svelte/TS=success, i18n=success, testes=success, build=success.
  - O run anterior `50750281932` falhou porque o teste importava o barrel Tsunagu e o Node não resolvia um import interno sem extensão; correção em `719c96e`.
  - O run `50750527401` falhou porque `SNAPSHOT_TTL_MS` não havia sido movido ao novo módulo puro; correção em `5ff236b`.
  - O último run anterior ao bloco, `50748722171`, concluiu success.
- Tsunagu:
  - HEAD atual: `d8c7b437cdf0cd5d29e318a00fdbad45dab35193`; último commit funcional citado no handoff: `7ba149025b1f9eea03b339a5a12d8847a3e4a44f`.
  - PR run `50748722536` no HEAD `d8c7b437`: **success completo** em backend build/vet/test, cross-compile e sandbox/Gradle.
  - Nenhum código do Tsunagu foi alterado nesta etapa; a PR #1 continua validação-only.
- Comparação `main...work/windows-desktop` antes desta atualização documental: Moku **641 commits ahead / 0 behind**; Tsunagu **519 ahead / 0 behind**.
- Os dois `PROJECT_CONTEXT.md` eram byte a byte idênticos antes desta atualização; a mesma versão será gravada em ambos.
- Tsunagu PR #1 permanece aberta, draft, base `main`, head `work/windows-desktop`; **não mesclar**.
- Nenhum Setup #19 foi gerado. Teste manual integrado no Windows e medições equivalentes continuam pendentes.

## 7. Regressões do Moku Test #18 — feedback do usuário

**Build testada:** Moku Test 0.16.0, Moku commit `b948c977f148bce04a0f2dc08c7d0ddd7d712595`, Tsunagu empacotado `4b38a4907a0f15e7301f18a18dd349b326761e9a`.

O usuário relatou:
1. Biblioteca leva aproximadamente 5 minutos para exibir as obras; capítulos aparecem depois.
2. Abrir capítulos/entrar no leitor demora bastante.
3. A barra inferior de progresso/seeking salta para páginas erradas; exemplos relatados: alvo visual 20/33 foi primeiro para 15, depois 20; próximo de 28 saltou para o capítulo seguinte; em 34/46 houve flash visual antes de chegar à página 34.
4. Popular Right Now mostra inicialmente “0 sources” e só depois carrega.
5. Clicar em um card Popular pode mostrar “No chapters in local library”; reabrir Popular recarrega lentamente os mesmos resultados em vez de reutilizar snapshot/estado.
6. Abrir obra pelo Popular demora para carregar metadados, capítulos e capa.
7. Voltar de uma ficha para Search/Popular dispara nova carga completa dos mesmos resultados.
8. Pesquisa global demora para mostrar resultados, capas, metadados e contagem/lacunas de capítulos.
9. Clicar num resultado da busca global não abre a ficha.
10. Algumas fontes mostram “Behind Cloudflare”, apesar da expectativa de resolução via FlareSolverr.
11. Capas de obras já presentes na biblioteca também carregam lentamente.

## 8. Baseline do relatório novo de Session performance measurements

O anexo novo foi confirmado e lido: `Pasted text.txt`, gerado em **20/12/2026 20:29:23 America/Sao_Paulo** (`2026-12-20T23:29:23Z`). Não confundir com medições antigas. Relatório tem **1.154 requests** e **100 falhas**.

Métricas principais:
- `Library`: 3 requests, média **126,16 s**, máximo **180,95 s**, último **114,17 s**.
- `Search`: 90 requests, média **3,52 s**, máximo **31,39 s**, último **31,29 s**.
- `PopularManga`: 212 requests, média **2,29 s**, máximo **30,11 s**, último **15,90 s**.
- `ResolveMedia`: 61 requests, média **5,10 s**, máximo **42,24 s**, último **14,46 s**.
- `Chapters`: 8 requests, média **405 ms**, máximo **1,16 s**.
- `About`: 48 requests, **46 falhas**.
- `StartLibraryUpdate`: 55,56 s; `OrphanedDownloads`: média 13,73 s / máximo 54,70 s em 4 requests, embora a amostra auxiliar final de carregamento de biblioteca esteja em ~76 ms.
- `browse.keyword.first_page_complete`: **89,14 s** (175 requests); primeira resposta útil observada ~3,42 s; primeira capa ~5,43 s.
- Fontes lentas/falhas incluem Niadd PT-BR e EN (~31 s cada na amostra), entre outras; erros aparecem como `SOURCE_NETWORK`, `SOURCE_CLOUDFLARE`, `SOURCE_NOT_FOUND`, `SOURCE_UNAVAILABLE` e `INTERNAL`.

Esses valores são baseline observado nesta sessão, não metas nem prova isolada de causa. Comparações futuras devem usar medições equivalentes e considerar cache frio/quente.

## 9. Evidências do Backend Log e hipóteses a investigar

Evidência direta:
- FlareSolverr Managed não conseguiu iniciar porque a porta 8191 já respondia por outro FlareSolverr: `port 8191 is already serving FlareSolverr; close it or switch to External mode`. O backend repetiu retries. A sessão ainda registrou falhas Cloudflare.
- SQLite registrou `SQLITE_BUSY` / `database is locked` em sincronização de repositórios, aplicação de sync pendente, compactação de deleções e fila de downloads.
- Startup tentou recarregar **76 extensões**. O sandbox/JVM demorou aproximadamente três minutos para ficar pronto; a tentativa de reload expirou em `context deadline exceeded` aos 180 s, seguida de outra inicialização/readiness.
- Metadata backfill trabalhou em **85 mídias sem correspondência**, com várias mensagens “no confident match”; é trabalho de fundo concorrente que precisa ser avaliado quanto a I/O e locks.
- Uma capa foi buscada como `https://127.0.0.1/media/...`; a conexão foi recusada em `127.0.0.1:443` e o proxy retornou 502. O servidor local usa HTTP; rastrear a origem dessa URL antes de corrigir.
- Consultas GraphQL chegaram a dezenas de segundos, incluindo uma em ~55 s e o caminho de Library acima de 100 s.

### Sequência detalhada do Backend Log enviado nesta conversa (captura de 20/12/2026, 20:14–20:18 BRT)

- O processo Tsunagu iniciou às 20:14:03 e a API local já anunciou `TSUNAGU_READY` às 20:14:07. A listagem das extensões instaladas levou **759 ms**; portanto, enumerar as 76 extensões não explica o timeout observado.
- A falha de inicialização concentrou-se em `extension_perf stage=sandbox_ensure`: **180.000 ms, status=error**, seguida por `context deadline exceeded (after 3m0s)`. O sandbox iniciou às 20:14:08; só registrou `sandbox listening` às 20:16:51. Após o timeout, houve nova inicialização às 20:17:43 e a mensagem `sandbox: ready` às 20:17:54. O log não prova por que a primeira tentativa demorou tanto, mas mostra que a API do Tsunagu já estava de pé enquanto o reload das extensões continuava bloqueado.
- Cruzando a duração das linhas HTTP com o JSON de Session performance (gerado às 20:29:23), as correspondências são quase exatas: POST **180,942 s** às 20:17:09 ↔ `Library` máximo **180,954 s** (diferença 11,4 ms); POST **55,553 s** ↔ `StartLibraryUpdate` **55,556 s** (3,8 ms); POST **54,683 s** ↔ `OrphanedDownloads` máximo **54,698 s** (14,5 ms); POST **5,270 s** ↔ `SyncRepositories` **5,275 s** (4,9 ms); POST **6,494 s** ↔ `RescanLocalMedia` **6,497 s** (3,6 ms). Sem trace ID compartilhado, a correlação por duração é altamente provável, não uma prova por identificador. Ela confirma que o request de quase 3 min corresponde à Biblioteca e que o pico de `OrphanedDownloads` é outro request distinto; a amostra auxiliar final de Library/OrphanedDownloads (~75 ms) não representa esses picos anteriores. HTTP 200 confirma transporte HTTP, não necessariamente sucesso semântico do resolver.
- A sincronização dos índices levou **5,27 s** no total. `apply_indexes` gastou **5,076 s**, terminou parcialmente e teve uma falha ao inserir/atualizar `eu.kanade.tachiyomi.extension.all.achymanga` por `SQLITE_BUSY`. Em paralelo temporal, Moku Sync falhou ao iniciar uma transação pendente, a limpeza de registros de deleção falhou ao iniciar outra transação e a fila de downloads não conseguiu reivindicar jobs por `database is locked`. Isso confirma contenção em mais de um subsistema, mas o log ainda não identifica qual transação reteve o lock nem quanto dessa contenção explica a latência GraphQL.
- O backfill começou com **85 mídias sem correspondência confiável**; às 20:17:31 havia verificado 50/85 e encontrado 40 correspondências. O backfill se sobrepõe à janela de lentidão, mas a coincidência temporal não prova que ele causou os requests lentos ou os locks.
- A capa 155 tentou acessar `https://127.0.0.1/media/...`; a conexão foi recusada em `127.0.0.1:443` e `GET /proxy/cover/155` retornou 502. Isso confirma o erro de scheme/porta no caminho observado, não identifica sozinho se a URL veio do backup, da preferência local ou de outra origem persistida.
- FlareSolverr Managed tentou iniciar/revalidar repetidamente, de 2 s até retries de 30 s, porque a porta **8191 já estava servindo outro FlareSolverr**. O log não confirma se essa instância existente estava saudável nem se deveria ser tratada como serviço External; a resolução precisa respeitar ownership e não encerrar processo alheio.
- Esta captura antecede o commit Tsunagu `10a240d` (21/12, 01:07 UTC = 20/12, 22:07 no horário de Brasília), que passou a emitir `sqlite_tx_perf` e `sqlite_write_perf`, e o commit `363f5bf` (21/12, 03:06 UTC = 00:06 BRT), que ampliou o profiling de `Chapters`/`SyncChapters`. Por isso, os logs antigos de `moku-sync`/`download` não trazem as fases estruturadas do lock; a captura não identifica o writer responsável. O JSON de Session performance de 20:29 também é anterior a essas alterações.

### Auditoria estática do caminho Library e SQLite (21/12/2026)

- O frontend Moku monta `LIST_ITEM_FIELDS` para `query Library`: pede IDs/atributos, `unreadCount`, `downloadCount`, `chapterCount`, `latestChapter`, gêneros, tags, capa de metadata, tracker links, folders e source; **não pede `media.chapters`**.
- O resolver raiz `Query.Library` chama `r.Sy.QueryLibrary(ctx, q)`. Esse caminho não chama `Sc.Ensure` nem abre/inicia o sandbox. O resolver `media.Chapters` chama `EnsureChapters`, mas não está no selection set da listagem. Portanto, o timeout do sandbox e o request de Library de ~181 s são sintomas simultâneos, porém **não há dependência direta demonstrada entre eles pelo caminho atualmente selecionado**. Investigar sem misturá-los.
- `QueryLibrary` executa três etapas sequenciais: `COUNT(*)`, consulta paginada dos IDs (com JOIN/filtro conforme a ordenação e os filtros) e hidratação por `ListMediaByIDs`. `library_sql_perf` registra `count_ms`, `id_page_ms` e `hydrate_ms`, além dos totais/página/filtros, quando o request ultrapassa os limites. A próxima captura deve apontar qual etapa consome o tempo.
- `OrphanedDownloads` reutiliza o mesmo resolver/query, mas com `inLibrary=false` e `downloadedOnly=true`; este último gera um `EXISTS` sobre `downloads JOIN chapters` com `status='done'`. Logo, o pico de ~54,7 s exige comparar as fases de Library nesse filtro e os DataLoaders, sem tratá-lo como o mesmo request da listagem normal.
- A configuração Windows do banco usa `modernc.org/sqlite`, pool com até **16 conexões**, `journal_mode=WAL`, `busy_timeout=5000` (5 s) e `_txlock=immediate`. Isso torna a concorrência/pool e a contenção de escritores pontos legítimos de investigação; não justifica reduzir conexões nem alterar pragmas sem medir. Um busy wait isolado de 5 s não explica sozinho um request de 181 s.
- As próximas medições devem ser lidas em conjunto: `library_sql_perf` divide as três fases da consulta raiz; `graphql_field_perf operation=Library/OrphanedDownloads` decompõe resolvers; `graphql_loader_perf` detalha SELECTs por loader; `sqlite_tx_perf` mostra fases das transações instrumentadas. O timeout de `sandbox_ensure` deve ser diagnosticado separadamente no ciclo de vida do sandbox/JVM.

Hipóteses ainda não fechadas:
- O request raiz de Library (180,94 s) está correlacionado com o pico do JSON (180,95 s); a divisão entre count, página de IDs, hidratação, resolvers e DataLoaders ainda depende da próxima amostra estruturada.
- A disputa SQLite pode amplificar latência, mas é preciso identificar transações/escritores e provar a relação com Library; a listagem principal não chama Ensure do sandbox pelo caminho atual.
- O carregamento das 76 extensões e startup sandbox é um segundo problema confirmado (~180 s); decompor o ciclo de vida da JVM e assegurar que não bloqueie funções que não dependem do sandbox.
- A URL HTTPS localhost pode ser dado persistido ou erro de montagem de URL/base; confirmar a origem e tratar sem quebrar URLs externas.
- O salto do leitor pode envolver sequência pointerdown/drag/pointerup/click e estado assíncrono; reproduzir e criar testes de interação antes de corrigir.
- O reload de Popular/retorno de tela e o card “No chapters in local library” podem decorrer de cache/estado/identidade/resolve; traçar as chaves de identidade e fluxo de navegação.
- Cliques de resultados da busca global precisam de auditoria do handler e do route ID real.

## 10. Ordem de correção e aceite

A próxima rodada deve seguir a evidência e pode agrupar correções relacionadas num único ciclo integrado:
1. **Library e SQLite:** perfilar request GraphQL completa/resolvers/dataloaders/paginação; identificar escritores e transações longas; renderização progressiva e estado/caches; garantir que tarefas de fundo não bloqueiem a biblioteca.
2. **Startup e extensões:** decompor os ~180 s do sandbox e reload das 76 extensões; inicialização preguiçosa/progressiva quando segura; não bloquear interações disponíveis.
3. **FlareSolverr:** resolver conflito de porta sem exigir workaround manual do usuário; detectar/reusar com segurança um serviço existente ou escolher estratégia/porta configurável, preservar a distinção entre processo gerenciado e externo e nunca matar processo não possuído.
4. **Capas:** rastrear e corrigir URLs localhost com scheme/port incorretos; testes para caminho local, URL absoluta antiga e URL externa.
5. **Busca e Popular:** primeira resposta útil rápida, timeouts/concurrency por fonte, renderização progressiva, cancelamento, snapshot/cache reutilizado ao retornar, clique do card/resultados abrindo a obra correta e contagem de capítulos assíncrona sem bloquear.
6. **Detalhes/leitor:** carregar ficha/capa primeiro quando possível, capítulos em seguida; corrigir seeking e transição de capítulo com testes de pointer/keyboard/double-page/long-strip.
7. **Benchmark integrado:** repetir operações relevantes em cache frio e quente, comparar com o baseline deste documento e validar no Windows. Nenhuma regressão conhecida pode ser omitida da bateria.

Critérios gerais: nenhuma falha silenciosa, nenhum resultado inventado, nenhuma recarga integral desnecessária, nenhum trabalho pesado de fundo dominando a interação, progressos/estados corretos e navegação precisa. Não prometer desempenho instantâneo sem medir, mas tratar qualquer espera de dezenas de segundos/minutos para UI local como bloqueio prio## 11. Próxima tarefa exata

1. Confirmar o resultado final ## 11. Próxima tarefa exata

1. Fazer a próxima validação integrada no Windows, sem tocar nos dados originais do Suwayomi. Os Backend Logs e Session performance antigos já foram recebidos; não pedir reenvio. É necessária uma captura nova, após o commit Tsunagu `7ba1490`, para revelar também os campos GraphQL com falha rápida.
2. No novo Backend Log, procurar `graphql_field_perf operation=About field=Query.about` e correlacionar com `graphql_operation_perf`, `db_wait_count_window` e `db_wait_ms_window`. O campo informa qual resolver falhou; não prova sozinho que o SQLite é a causa.
3. Analisar `library_sql_perf` (count, página de IDs e hidratação), `graphql_field_perf` + `graphql_loader_perf` nas operações `Library`, `OrphanedDownloads` e `Media`, `sqlite_tx_perf`, `sqlite_write_perf`, `repository_apply_perf` e `cover_candidate_perf`.
4. Comparar cache frio/quente com o baseline do Test #18. Corrigir somente gargalos confirmados, preservando campos, dados e comportamentos.
5. Validar Popular/snapshots, busca, ficha, capítulos e seeking com os casos originais. A correção de profiling foi aprovada em CI, mas não representa por si só uma melhoria de latência.

Apenas depois de um conjunto funcional relevante estar implementado, validado em CI e aprovado na validação integrada considerar novo Setup, sempre somente como Setup `.exe` isolado. Nenhum instalador #19 foi criado nesta rodada.

 e preservado, sem exclusão: [PROJECT_CONTEXT_ARCHIVE_2026-12-20.md](PROJECT_CONTEXT_ARCHIVE_2026-12-20.md).
- Plano ativo e conciso para feedback/regressões do Moku: [USER_FEEDBACK_AND_REMEDIATION_PLAN.md](USER_FEEDBACK_AND_REMEDIATION_PLAN.md).
- Histórico anterior desse plano, preservado: [USER_FEEDBACK_AND_REMEDIATION_ARCHIVE_2026-12-20.md](USER_FEEDBACK_AND_REMEDIATION_ARCHIVE_2026-12-20.md).
- `README.md` de cada repositório continua sendo a referência de instalação/desenvolvimento daquele projeto; ele não precisa duplicar o histórico nem a telemetria.

## 13. Atualização pós-diagnóstico e correções recentes (20/12/2026)

### Moku — commits de código

- `359c4874effb0ec63074f9ace9722514b892e053` e `7c1c6b4fd0ac14148f5f5da0b368122c96063174`: correções de apresentação progressiva da busca/Popular, comportamento de clique/arraste em rails e ativação de seek por pointer/keyboard, com testes de regressão.
- `b7ae22c5627240f4cac74a23eab9c5de404f3f56`: detalhes tentam primeiro carregar a mídia local já persistida pelo ID canônico, evitando `ResolveMedia` remoto quando a obra já existe no backend.
- `b71c455b0c25254e46024c85cf0d5c47223bbf3e`: a ficha deixa de representar falha de sincronização como biblioteca vazia; mostra o erro de capítulos e permite retry.
- `4c5c731ec2b682a3c972ee3703e39c4082431f4f`: snapshot do Popular preserva itens completos e progresso/cursor por fonte na navegação.
- `327914dd7fe029a3f9c06fd579bac558768f2870` e `20ebd70343f0a637410b49f1d5651ffd66c1473f`: checkpoint de cada página é salvo assim que a fonte termina, sem esperar o restante do grupo de quatro. Respostas atrasadas/stale não podem avançar cursor nem alterar snapshot. Testes cobrem preservação dos itens por fonte e rejeição de conclusão stale.
- A validação Desktop do Moku no Actions run `50702632236` passou: diagnósticos Svelte/TypeScript, validações de tradução, testes unitários e build frontend de produção.

### Tsunagu — commits de código

- `0270c35b38ee3a38f8fa4e07c9f0ac452902b0b0`: instrumentação agregada dos resolvers GraphQL para operações `Library` e `OrphanedDownloads`, com quantidade, tempo acumulado/máximo e falhas por campo.
- `716c481a34d12fed554c322c1672ff8263924253`: Managed FlareSolverr verifica e reutiliza um serviço local válido já ativo, sem assumir propriedade nem terminar processo externo.
- `1c3e7836b17f7f900f69a6d2df4d292d06860f59`: caminho read-only para listagens Search/Popular inalteradas; evita transação de escrita quando fonte e mídia não mudaram, mantendo update transacional quando há mudanças. Testes cobrem ambos os caminhos.
- `f99da2cbf9659ff0299af1b095b884e4b0285dce`: correção do rótulo do profiler para registrar o nome real da operação GraphQL, sem rotular `OrphanedDownloads` como `Library`; teste adicionado.
- Actions push run `50702927928` e PR run `50702934617` concluíram com **success**; backend build/vet/test, cross-compile e sandbox Gradle passaram.

### Diagnóstico e limites atuais

- O query de Library no frontend solicita contagens/campos auxiliares por mídia, mas não seleciona o campo GraphQL `chapters`; portanto não atribuir a demora da query de biblioteca a uma sincronização remota de capítulos sem nova evidência.
- A query raiz `Query.library` executa contagem, seleção/paginação de IDs e hidratação dos registros. Os campos extras são resolvidos separadamente com DataLoaders; o profiler deve mostrar se o tempo está no resolver raiz ou em campos como contagens, progresso, tags, gêneros, pastas, tracker, metadados e fonte.
- As mudanças passam pelos testes/CI indicados, mas ainda não foram validadas na sessão integrada do usuário no Windows. Nenhuma melhoria de desempenho real foi quantificada antes/depois ainda.
- Continuam pendentes: causa dos requests de Library de até 181 s, origem dos locks SQLite, startup/reload do sandbox (~180 s/76 extensões), URL HTTPS de capa localhost e validação manual de busca, Popular, ficha, leitor e seeking.
- Nenhuma instalação/Setup #19 foi gerada. Não alterar nem usar os dados reais do Suwayomi durante os testes.

## 14. Instrumentação pós-Test #18 e investigação de capas (20/12/2026)

### Tsunagu — medições SQL/SQLite adicionadas

- `7354a101e6d35ea9d964f24843ba8db5a3ccb001` — `library_sql_perf` em `QueryLibrary`: mede separadamente contagem, página de IDs e hidratação, além do total/offset/limit/sort/filtros. Logs só aparecem quando a operação/etapa passa dos limites de lentidão.
- `cb9bbac2f1af2e3c39ce450c13706d09d22abe47` — `sqlite_tx_perf subsystem=titles`: mede aquisição do `BeginTx`, corpo e commit para `ForSources`, `Attach`, `SetActive`, `Reorder`, `Detach`, `Split` e `Merge`.
- `10a240d00aabc440a27d35e6cd1c3fc80b45fbef` — instrumenta transações de Moku Sync, compactação, sincronização de capítulos por fonte e claim da fila de downloads.
- `032b76d08afe1faf49a98f8283957e248f4cfa46` — `graphql_loader_perf` para SELECTs em lote usados por Library/OrphanedDownloads: ChapterCount, UnreadCount, DownloadedCount, BookmarkedCount, Tags, Genres, Folders, NextUnread, LatestChapter, Extension, TrackLinks, MetadataLink e DownloadFolderPath (manga/novel/anime). Registra operação, loader, quantidade de IDs, duração e status; só para erros ou consultas >=100 ms.
- Os dois commits anteriores de instrumentação herdaram chamadas de `Engine.write` com a assinatura antiga; os primeiros Actions falharam por compilação. `59c2a9fd7ff632403570e4870a4dd61b7cf3663b` atualizou os chamadores restantes (`serve_exchange`, `apply_peer_exchange`, `project_pending`). O Actions push `50705815261` passou integralmente, incluindo backend, cross-compile e sandbox.
- `5289ba0a3c5b86e9597f6d879d538d1176dc7a1b` — `repository_apply_perf`: por repositório, mede soma/máximo dos `UpsertExtension`, quantidade de upserts >=100 ms, `TouchRepositorySync`, total e status. Isso detalha a antiga etapa agregada `apply_indexes`.
- Actions push `50706245161` e PR `50706251810` para `5289ba0`: **success completo** (backend build/vet/test, cross-compile e sandbox).

### Tsunagu — identificação da origem das capas

- `a495bffebbedeb333dcffae19ba3235bdd12faa1` — `cover_candidate_perf` mede tentativas lentas/falhas do proxy, diferenciando `cover_override`, `media.cover_path` e `metadata.cover_url`. Registra esquema e host, não a URL completa.
- `4c1eb0265188b09e261f4979eda845d16354e15d` — adiciona teste de que o log não expõe caminho, credenciais ou parâmetros e de que sucesso rápido não gera log. Actions push `50707603029` e PR `50707607047` concluíram com **success** (backend build/vet/test, cross-compile e sandbox).
- O servidor Tsunagu registra rotas de capa em `/proxy/cover/`, `/proxy/cover/remote/` e `/proxy/img/`; não há rota `/media/`.
- O importador Mihon/Tachiyomi copia o `ThumbnailUrl` do backup para `media.cover_path` e `media_sources.cover_url` em certos caminhos, inclusive quando a extensão está indisponível. Portanto, um backup com URL local antiga como `https://127.0.0.1/media/...` pode preservar uma referência não portátil.
- No Moku, uma preferência persistida `mangaPrefs[mediaId].coverUrl` também pode substituir a miniatura atual. Ainda não está provado que qualquer uma dessas origens foi a origem da URL do Test #18. Não apagar nem reescrever preferências/URLs antigas sem rastrear o campo no log novo.

### Limites e próxima evidência necessária

- A query da Biblioteca do Moku não seleciona `Media.chapters`; não atribuir o atraso de Library a sync remoto de capítulos sem evidência.
- Ainda não há medição equivalente antes/depois nem confirmação de que Library, SQLite, startup ou capas ficaram mais rápidos. Os novos logs são instrumentação para localizar a causa, não prova de melhoria.
- A próxima sessão integrada no Windows deve preservar os dados originais, reproduzir os caminhos de Library/Search/Popular/leitor e entregar Backend Log + Session performance measurements para análise. Nenhum Setup #19 foi gerado.

### Complemento de cobertura dos DataLoaders (21/12/2026)

- `04dad54c9d434911055aef6a7401bf41cc191d1a`: acrescenta medição de `ProgressByMedia` com `graphql_loader_perf` para a query de detalhes.
- `8e0102a4ee0e06da0c578f1d63973ef3326babbe`: renomeia o helper para `logProfiledLoaderQuery` e habilita profiling nas operações `Library`, `OrphanedDownloads` e `Media`. Assim, a lista e a ficha podem ser comparadas sem misturar seus campos ou tempos.
- Resultado final do CI: `04dad54` (push/PR `50708849210` / `50708854176`) e `8e0102a` (push/PR `50708978027` / `50708983390`) concluíram com **success** nos jobs backend (build/vet/test e cross-compile) e sandbox (Gradle test).



## 15. Auditoria e instrumentação adicional da operação GraphQL Media (20/12/2026)

### Contexto e evidência de código

- README e PROJECT_CONTEXT dos dois forks foram relidos nesta retomada; o plano ativo de regressões do Moku também foi consultado.
- A branch do Moku continua em `work/windows-desktop`. O HEAD de documentação observado antes desta atualização era `3c42a8cac6ffc6c6f2bd1d2b98a3517aaf88f324`; o último commit de código do Moku continua `20ebd70343f0a637410b49f1d5651ffd66c1473f`. O Actions Moku run `50709478720` (Desktop Validation) concluiu com **success**.
- O HEAD de código do Tsunagu nesta rodada avançou de `0509dc8ce69d6561b9dda0df1c184717f5fb45a0` para `de7e127556b3f0681367f80bd4fb707f195c8d6b` e depois para `bf216554bdc72d0843a5d8edf5090acb36f7bb2f`. O segundo commit ajusta o teste para exercitar cada operação em um perfil de request separado, como ocorre na execução real do GraphQL.
- A query do frontend Moku em `src/lib/server-adapters/tsunagu/library.ts` usa o nome de operação GraphQL `Media` em `queryLibraryEntry`; isso confirma que a extensão do profiler mira a chamada de detalhe realmente utilizada pela ficha. O README de cada fork foi conferido; ambos continuam descrevendo o fluxo de desenvolvimento/arquitetura esperados.

### Alteração implementada no Tsunagu

- Commit `de7e127556b3f0681367f80bd4fb707f195c8d6b` — `perf(graphql): profile media detail fields`.
- `backend/internal/server/http.go`: extraída a allowlist `shouldProfileGraphQLOperation` e incluída a operação `Media` junto de `Library` e `OrphanedDownloads` no profiler `graphql_field_perf`.
- Agora a operação `Media` também pode registrar o resolver raiz (`Query.media`) e campos filhos lentos, por exemplo contagens, progresso, fonte, metadados e capítulos, sem emitir uma linha por item. A medição continua limitada às operações selecionadas e só registra agregados acima dos limites já existentes.
- Commit `bf216554bdc72d0843a5d8edf5090acb36f7bb2f` — `test(graphql): isolate field profiler operation cases`; deixa os cenários `Media` e `OrphanedDownloads` em perfis separados e testa a allowlist, incluindo operações comuns que não devem ser perfiladas.
- Essa mudança é instrumentação diagnóstica: não altera consultas, semântica GraphQL, sincronização nem dados do Suwayomi. O objetivo é permitir identificar se a demora de abertura da ficha está no resolver raiz ou em algum campo filho, complementando os logs `graphql_loader_perf` de `8e0102a`.

### Resultado do CI no checkpoint desta atualização

- Confirmação histórica: Tsunagu `04dad54c9d434911055aef6a7401bf41cc191d1a` — push `50708849210` e PR `50708854176`: **success**, jobs backend e sandbox.
- Confirmação histórica: Tsunagu `8e0102a4ee0e06da0c578f1d63973ef3326babbe` — push `50708978027` e PR `50708983390`: **success**, jobs backend e sandbox.
- Moku `3c42a8c`: Actions `50709478720`: **success**, job Frontend check, tests and static build.
- Para o HEAD corrigido `bf216554bdc72d0843a5d8edf5090acb36f7bb2f`, os Actions push `50717383749` e PR `50717388095` concluíram com **success** integral (backend build/vet/test, cross-compile e sandbox).
- Runs `50717337586` e `50717342175` pertencem ao commit anterior `de7e127` e falharam no teste `TestGraphFieldProfileLogsActualOperationName`: ele misturava duas operações no mesmo agregador, que preserva o nome da primeira. `bf21655` separou os cenários por request e passou integralmente.

### Limites e próxima tarefa

- A evidência estática confirma a cobertura do nome da operação e a existência de campos/DataLoaders perfiláveis; ainda não há nova amostra integrada do usuário para atribuir a latência a um resolver específico.
- A validação integrada/manual no Windows, o Backend Log novo e o relatório Session performance measurements continuam pendentes. Reproduzir Library, Search, Popular, abertura de ficha, capítulos e seeking com o Tsunagu instrumentado; comparar cache frio/quente com o baseline do Test #18.
- Continuar sem gerar Setup #19 até CI aprovado e critérios de aceite integrados. Não abrir, migrar, sobrescrever ou reparar o banco original do Suwayomi.
- A PR #1 de Tsunagu permanece aberta, draft, base `main`, sem merge. Nunca alterar `main` ou upstream.


## 16. Instrumentação da operação de inventário de capítulos (21/12/2026)

### Evidência do fluxo frontend/backend

- O frontend do Moku em `src/lib/server-adapters/tsunagu/library.ts` usa dois requests nomeados:
  - `query Chapters($mediaId: ID!)` chama `Query.chapters` e lê o inventário que já está no banco, incluindo `completed`, `downloaded`, `pageCount`, `pdfSource` e `readingProgress`.
  - `mutation SyncChapters($mediaId: ID!)` chama `Mutation.syncChapters` para buscar/atualizar o inventário da fonte.
- O profiler de campos já cobria `Media`, mas não esses dois requests separados. Os DataLoaders `ProgressByChapter`, `DownloadedPagesByChapter` e `DownloadedByChapter` também não tinham tempos individuais.
- A implementação de `Syncer` já usa `singleflight` por mídia para coalescer a sincronização em background iniciada por `Query.media` e a chamada explícita `SyncChapters`. Essa proteção foi preservada; não introduzir uma segunda sincronização concorrente.

### Implementação no Tsunagu

- Commit `363f5bfeb068f8ea12eaec50b652a2fd83ce15e3` — `perf(graphql): profile chapter inventory operations`.
- `backend/internal/server/http.go`: `graphql_field_perf` agora inclui as operações nomeadas `Chapters` e `SyncChapters`, permitindo medir `Query.chapters` e `Mutation.syncChapters` separadamente.
- `backend/internal/api/graph/loaders.go`: os DataLoaders `ProgressByChapter` e `DownloadedPagesByChapter` agora registram duração/status; `DownloadedByChapter` separa os tempos de seus três SELECTs (`Pages`, `Novels`, `Streams`).
- `logProfiledLoaderQuery` verifica `graphql.HasOperationContext` antes de ler o contexto para evitar panic em usos sem operação GraphQL.
- Os logs mantêm os limites existentes: erro sempre é registrado; consultas bem-sucedidas só são registradas a partir de 100 ms; o profiler de campos mantém os limites agregados anteriores. Não registra conteúdo do capítulo, IDs individuais nem URLs.
- Testes novos/verificados cobrem a allowlist de operações tanto no profiler de campos quanto nos DataLoaders.

### CI e handoff

- HEAD de código atual: `363f5bfeb068f8ea12eaec50b652a2fd83ce15e3`.
- CI do código `363f5bf`: push `50718791576` e PR `50718796851` concluíram **success**; a validação de backend build/vet/test, cross-compile e sandbox/Gradle terminou com sucesso nos dois eventos.
- Moku não teve alteração de código nesta rodada. O contexto sincronizado com o Tsunagu foi atualizado no commit de documentação `328e11e202ac3f3d6563c4daf8ed89d0a3f7d633`; o plano ativo foi atualizado em `7a622810b45aecddd7e0ac1e5e1f0f95a19a99f4`. O Actions do contexto isolado (`50720860180`) foi cancelado pela execução mais nova; a validação push mais recente do Moku (`50720868010`, plano) estava **in_progress** no último checkpoint.
- O contexto do Tsunagu foi sincronizado no commit de documentação `1b21f4c34708ab644f3720ff08c78569bfc1ff64`; o Actions PR `50720870383` estava **in_progress** no último checkpoint.
- O baseline real de Session performance measurements **já foi enviado e está na Library** como `Pasted text.txt` (criado em 20/12/2026 20:29:23 America/Sao_Paulo; 1.154 requests, 100 falhas). Ele está detalhado na seção 8 e deve ser reutilizado; não solicitar que o usuário reenvie esse JSON.
- A próxima etapa precisa de uma **nova sessão comparável, pós-instrumentação**, para capturar `Session performance measurements` e Backend Log com os eventos recentes. Além do baseline, analisar `graphql_field_perf operation=Media/Chapters/SyncChapters`, `graphql_loader_perf operation=Media/Chapters/SyncChapters`, `library_sql_perf`, `sqlite_tx_perf`, `sqlite_write_perf`, `repository_apply_perf` e `cover_candidate_perf`. A captura de 20/12 é evidência anterior à ampliação de profiling de capítulos do commit `363f5bf`; não substitui essa nova sessão.
- O Backend Log foi agora fornecido diretamente nesta conversa em 21/12; a captura é de 20/12/2026, 20:14–20:18 BRT, e está analisada na seção 9. A busca anterior na Library não o localizou, mas isso não invalida o envio feito em outro chat. Não pedir reenvio desse log nem do JSON de Session performance.
- Não afirmar melhoria de velocidade até medir a mesma bateria; sem Setup #19 e sem tocar nos dados originais do Suwayomi.


## 17. Duração total por operação GraphQL (21/12/2026)

### Implementação no Tsunagu

- Commit `0fe45737c78c5918036d355ed3ed6727b154f464` — `perf(graphql): log slow operation summaries`.
- `backend/internal/server/http.go`: adiciona `graphql_operation_perf` via `srv.AroundOperations` para as operações já selecionadas no profiler: `Library`, `OrphanedDownloads`, `Media`, `Chapters` e `SyncChapters`.
- A linha contém nome da operação, duração total, status e quantidade de erros GraphQL. Registra falhas mesmo quando rápidas e sucessos somente a partir de 250 ms; requisições rápidas bem-sucedidas não aumentam o ruído.
- Não grava query, variáveis, IDs de mídia, URLs nem conteúdo do usuário. Complementa `graphql_field_perf`, `graphql_loader_perf`, `library_sql_perf`, `sqlite_tx_perf` e `sqlite_write_perf`, permitindo reconhecer diretamente o request lento sem depender apenas da correlação de linhas HTTP.
- Commit `574128cab761174305881ab044e7df8a8e9673fb` — `test(graphql): cover operation performance summaries`; testes cobrem operação lenta, resposta com erro GraphQL e sucesso rápido sem log.
- CI do novo HEAD `574128c`: push run `50723070307` — backend queued e sandbox em andamento no último checkpoint; PR run `50723072790` queued. Não considerar validado até ambos concluírem com sucesso.
- Tsunagu PR #1 continua aberta como draft, base `main`, validation-only e **não deve ser mesclada**. Moku não teve alteração de código neste bloco.

### Próxima sessão integrada

- Preservar o baseline de `Pasted text.txt` da seção 8 e o Backend Log já analisado na seção 9; não solicitar reenvio nem duplicar documentação desses materiais.
- Na próxima amostra pós-instrumentação, comparar `graphql_operation_perf` com `graphql_field_perf`, `library_sql_perf` e os logs SQLite para separar tempo total de operação, resolvers/DataLoaders e consultas SQL. Observar especialmente `Library` e `OrphanedDownloads`.
- Ainda não existe validação funcional integrada pós-instrumentação no Windows; sem Setup #19 e sem tocar nos dados originais do Suwayomi.


## 18. Diagnóstico seguro do conflito de porta do FlareSolverr (21/12/2026)

- A captura do Backend Log mostra que outro processo já respondia na porta 8191 e que o supervisor repetiu tentativas com backoff. O código já contém o caminho de reutilização de um FlareSolverr externo somente quando `/health` e a resposta de versão são verificadas; a captura antiga não prova que o processo da porta passou por ambas as validações.
- Auditoria em `backend/internal/flaresolverr/manager.go`: `EnsureRunning` bloqueia o início de um processo filho quando `pingLocal` encontra um serviço no endpoint de saúde. Antes, a mensagem afirmava que o serviço encontrado era definitivamente FlareSolverr, embora essa checagem isolada não validasse a versão/identidade.
- Commit `bc18fb48291a49a1836bfaaf9a3fc52026464e9e` — `fix(flaresolverr): clarify unverified port conflicts`: a mensagem agora informa corretamente que outro serviço ocupa a porta gerenciada mas não pôde ser verificado; o comportamento conservador permanece igual.
- Commit `e323df20f7c71f9944c3ffcb1fb214fb1f547fc9` — `test(flaresolverr): preserve unverified local services`: teste cria uma instância local não verificável, confirma que `EnsureRunning` não a adota e que `Shutdown` não encerra o servidor externo.
- CI do novo HEAD `e323df2`: push `50723428863` e PR `50723432876` estavam queued no último checkpoint. A PR #1 deve permanecer aberta como draft, base `main`, validation-only e sem merge.
- Ainda não há evidência nova que justifique relaxar os critérios de verificação ou reutilizar um serviço cuja identidade/versão não foi confirmada. Não matar processos externos, não trocar configuração do usuário silenciosamente e não alegar que o conflito funcional foi resolvido sem teste integrado.

## 19. Comparação com projetos de referência por marcos

Esta é uma checagem de apoio ao desenvolvimento de curto prazo, não uma rotina mensal nem uma obrigação a cada commit.

### Referências
- **Moku original:** [moku-project/Moku](https://github.com/moku-project/Moku).
- **Tsunagu original:** [moku-project/Tsunagu](https://github.com/moku-project/Tsunagu).
- **Inspiração/referência funcional e arquitetural:** [Suwayomi/Suwayomi-Server](https://github.com/Suwayomi/Suwayomi-Server).

### Quando comparar
- Fazer uma revisão curta nos **marcos relevantes do projeto**: ao concluir um bloco funcional importante, antes da validação final/Setup de entrega ou quando surgir uma release, correção ou mudança upstream que afete diretamente a área em trabalho.
- Durante o ciclo atual, basta comparar os componentes relacionados às tarefas em andamento; não abrir uma auditoria geral só por calendário.
- **Não** comparar a cada commit, build, sessão ou pequena correção. Se não houver marco ou mudança relevante, continuar o trabalho sem interromper o fluxo.

### Como comparar
1. Comparar Moku com seu upstream e Tsunagu com seu upstream; consultar Suwayomi nas áreas equivalentes que inspiram ou sustentam nosso comportamento.
2. Olhar releases, changelogs e commits relevantes desde a última checagem, priorizando bugs, desempenho, segurança, estabilidade, compatibilidade e fluxos funcionais.
3. Classificar cada achado como **adaptar/aplicar**, **acompanhar**, **não relevante/incompatível** ou **adiar**.
4. Adaptar somente mudanças justificadas para nossa branch, arquitetura e experiência Windows, com testes. Não fazer merge geral, cherry-pick em massa ou reescrita para igualar upstream.
5. Registrar data, escopo e somente os achados acionáveis. Se nada for útil, registrar isso e encerrar.

Nunca modificar os repositórios originais nem os dados/banco originais do Suwayomi. Essa checagem não substitui benchmarks, testes nem validação integrada no Windows.

## 20. Diagnóstico interno do startup do sandbox e carregamento das extensões (21/12/2026)

Objetivo: dividir a demora entre o processo JVM, o bootstrap do runtime, a indexação dos arquivos e a carga efetiva das extensões, sem mudar o comportamento enquanto não houver evidência suficiente.

### O que foi instrumentado no Tsunagu

- Commit `fb2e3b9ca4504cacaee1af2cee1051dbd7131ce0` — `perf(sandbox): profile extension registry bootstrap`, refinado em `bd28725f3d56df9381932dc64096f7a5d1df7815`.
- `sandbox/src/main/kotlin/tsunagu/registry/ExtensionRegistry.kt`: `sandbox_registry_perf` agora separa listagem de arquivos, limpeza do cache APK/dex2jar, indexação/leitura do package metadata, indexação de plugins JS quando habilitada e duração total. Registra quantidades, falhas e maior tempo por arquivo; não altera a forma de indexar ou carregar extensões.
- Commit `852aad68fce5d9ec7cbd2b878454a68a9df38c62` — `perf(sandbox): profile JVM startup stages`.
- `sandbox/src/main/kotlin/tsunagu/Main.kt`: `sandbox_startup_perf` registra Conscrypt, bootstrap, construção e start do servidor gRPC e tempo total desde o início de `main` até o servidor começar a escutar.
- Commit `e4ed6b94b67073a3dd1afdaf0e61aa8fa4bbc345` — `perf(sandbox): profile installed extension load batch`.
- `sandbox/src/main/kotlin/tsunagu/grpc/ExtensionServiceImpl.kt`: `load_extensions_perf` resume duração total do lote de extensões instaladas, quantidade de sucessos/falhas e as cinco cargas individuais mais demoradas; mantém o limite de concorrência atual (8) e a mesma lógica de carregamento.

### Interpretação e limites

- A captura anterior mostrou aproximadamente 162 s entre o spawn da JVM e o log de sandbox listening, com API Tsunagu já pronta. O código do bootstrap executa `registry.loadAll()` antes de iniciar gRPC, tornando essa fase uma hipótese relevante; ainda não havia decomposição de tempo.
- A carga das 76 extensões instaladas ocorre depois do sandbox começar a escutar, em uma chamada separada. Os novos logs separam essa fase da preparação inicial da JVM.
- São medições diagnósticas: **não afirmam que o startup ficou mais rápido** e não alteram consultas, banco, extensões, concorrência ou dados. A próxima captura integrada no Windows deve permitir decidir se existe uma fase realmente cara e qual correção é segura.
- CI push `50726357001` do HEAD `e4ed6b94` concluiu **success** em backend build/vet/test, cross-compile e sandbox/Gradle. Na PR #1, run `50726677782`: sandbox/Gradle **success**, backend build/vet/test **success** e cross-compile ainda em andamento no último checkpoint.
- Tsunagu PR #1 continua aberta, draft, base `main`, head `work/windows-desktop`; não mesclar. Nenhum Setup #19 foi gerado. Moku não recebeu alteração de código neste bloco. Os dados/banco originais do Suwayomi não foram acessados ou alterados.

## 21. Navegação direta dos resultados da busca global (21/12/2026)

- A auditoria identificou que os cards de resultados da aba Keyword chamavam `onPreview`, abrindo apenas o modal `MediaPreview`, em vez de navegar para a página completa da obra. Os resultados já trazem o ID canônico do Tsunagu, `extensionId` e `sourceEntryId`; a rota completa pode ser construída com `seriesHref`.
- Moku commit `ef312c1b74885a310a4984fa38e9177a068f4731` altera o callback do card da busca global para `onOpenDetail`. Commit `4f6dfda58e2ea278f864008b1befddfc2f9f3bf7` conecta o callback à navegação `goto(seriesHref(m))`.
- A alteração é restrita aos resultados de pesquisa global da aba Keyword. A prévia rápida dos cards Popular, Tag e Source permanece inalterada; o arraste horizontal da rail continua com a proteção de clique já existente.
- CI Moku run `50726676227` concluiu **success** com Svelte/TypeScript, traduções, testes unitários e build de produção; esse run contém também a correção de navegação global (`4f6dfda`).
- A validação manual deve confirmar que selecionar um resultado abre a ficha correta e que voltar preserva a busca/posição quando aplicável. Não gerar Setup #19 antes dos demais critérios do Test #18.

## 22. Correção localizada do alvo de seek no leitor (21/12/2026)

### Causa provável e mudança
- Os destinos de seek eram confirmados a partir de `hoverSlot`, atualizado por `pointerenter`. Em eventos rápidos, esse estado pode estar atrasado em relação à posição real do ponteiro no momento de soltar, hipótese compatível com um primeiro salto para uma página anterior e uma segunda tentativa chegando ao destino pretendido.
- Moku commits `6fbafda2ee174143cf787d0dd413bbafa4660eba`, `1b9a19ca9edbda5acc35ba681f966417293cacbd` e `cbb059268e47b567d26b45702919dd90aa3cd3f7`: adiciona `data-seek-slot` às células, resolve a célula sob as coordenadas reais do `pointerup` via `document.elementFromPoint` e prefere esse slot ao hover anterior. Se o ponteiro terminar fora da barra, preserva o último slot sobre o qual passou; cancelamento continua sem commit.
- Testes unitários cobrem: slot real de soltura vencendo hover stale, fallback quando solta fora e ausência de alvo.

### Validação e limites
- CI Moku para o commit atual `cbb0592`: run `50727265386` estava **queued** no último checkpoint; confirmar TypeScript/Svelte, testes e build antes de marcar como aprovado.
- A correção é uma hipótese técnica fundamentada no fluxo de eventos, ainda não reproduzida manualmente no Windows. O aceite continua exigindo testar os casos relatados (20/33, 28, 34/46), single/double/longstrip, soltura dentro e fora da barra, e verificar que nenhum seek atravessa o limite do capítulo.
- Não alterar a lógica de troca de capítulo nem o progresso salvo neste bloco. Sem Setup #19 até validação integrada do Test #18.

## 23. Limite de concorrência ao retomar buscas globais salvas (21/12/2026)

- Auditoria em `KeywordTab.svelte` encontrou que `kwResumePendingSearch` disparava simultaneamente uma requisição para cada fonte ainda marcada como pendente. A busca nova já usa o worker pool `runKeywordTasks`, com concorrência padrão de quatro.
- Moku commit `a2cd625007f1a5e33c1edb0949e0fb01909d4776`: a retomada passou a reutilizar `runKeywordTasks`, portanto mantém o mesmo limite de quatro fontes simultâneas, o cancelamento cooperativo e a atualização individual dos resultados. Não muda filtros, resultados já concluídos, cursores ou a ordem das fontes.
- O teste existente de `keywordSearchPolicy` já verifica que `runKeywordTasks` nunca ultrapassa a concorrência configurada e deixa de agendar tarefas depois do cancelamento; o CI mais recente também valida o componente integrado.
- HEAD atual de Moku após ajuste de formatação: `5276f236ad982b8ce929d070268183d14857c07e`; Actions push run `50727734209` estava **queued** no último checkpoint. O run `50727644692` foi iniciado no commit intermediário e não valida sozinho o HEAD mais novo.
- Mudança de controle de carga; não afirmar redução medida no tempo de pesquisa até comparar uma nova sessão equivalente. Sem Setup #19 enquanto os outros critérios permanecem abertos.

## 24. Priorizar a consulta principal da Biblioteca sobre os downloads órfãos (21/12/2026)

### Diagnóstico
- `loadLibrary()` iniciava `tsunagu.library()` e `tsunagu.orphanedDownloads()` em paralelo. A consulta auxiliar de órfãos usa a mesma seleção extensa da Biblioteca e aciona contagens/agregações de capítulos, downloads, fontes, metadados, tags, gêneros, pastas e localização dos arquivos.
- A tela já publica a lista principal antes de aguardar o resultado auxiliar, mas o trabalho SQL secundário ainda competia com o request principal enquanto ele estava em execução. A primeira renderização era progressiva na UI, porém o consumo de SQLite não era priorizado da mesma forma.

### Mudança no Moku
- Commit `7748d3214396f2719516cbf609ad629312f381aa` — `perf(library): defer auxiliary work until primary publish`: altera `publishPrimaryBeforeAuxiliary` para receber uma factory de carregamento auxiliar, chamada somente após a resposta principal ser publicada.
- Commit `c4a810cff28403e6f19a08347a73e9dd8672b5d4` — `test(library): cover deferred auxiliary scheduling`: testa que a factory auxiliar não inicia antes da publicação primária, não executa se a primária falha e que falhas auxiliares continuam sendo reportadas depois da publicação principal.
- Commit `4522cfa44be3c515267afc2544e068efe012df80` — `perf(library): defer orphaned downloads after primary load`: move `orphanedDownloads` e a atualização de pastas para a fase auxiliar. Nenhum campo/dado foi removido; downloads órfãos continuam sendo adicionados à lista após a conclusão.
- O carregamento auxiliar mantém seus próprios spans de performance; `library.load` continua medindo a operação completa.

### Validação e limites
- Moku CI push run `50728400081` concluiu **success**: diagnósticos Svelte/TypeScript, traduções, testes unitários e build de produção.
- A alteração reduz a concorrência entre o request principal e o auxiliar, mas **ainda não há medição antes/depois no Windows** que quantifique o efeito no tempo de abertura da Biblioteca.
- Próxima captura deverá comparar `graphql_operation_perf`/campos/Loaders e `library.load.primary` vs `library.load.auxiliary`; verificar que a lista aparece antes e que a aba Downloaded continua recebendo os órfãos.
- Sem Setup #19 até o conjunto do Test #18 ser validado de ponta a ponta.

## 25. Cancelar fase auxiliar da Biblioteca quando a resposta principal fica obsoleta (21/12/2026)

- A revisão do novo agendamento revelou um caso de lifecycle: se resetLibrary() ou uma troca de servidor invalidar a carga enquanto tsunagu.library() ainda está em execução, a resposta principal é descartada, mas sem um sinal explícito o helper ainda poderia iniciar OrphanedDownloads e folders contra o estado/servidor novo.
- Commit Moku 00e5dd1af7602b56c7cb63e989fba0d14d27efd7: publishPrimaryBeforeAuxiliary aceita que o callback de publicação principal retorne false para interromper a cadeia antes de chamar a factory auxiliar.
- Commit Moku e29b153a74df3e618ac7a5030382610e7a78f237: teste prova que, quando a resposta principal é marcada obsoleta, a factory auxiliar não inicia.
- Commit Moku 8536f936f5cc94a286ab37af80fbfe13fba23f0a: loadLibrary retorna false quando seq !== loadSeq, e retorna true apenas após publicar a lista válida.
- O primeiro CI desse ajuste falhou apenas porque callbacks de teste que usavam Array.push retornavam number em vez de void | boolean. Corrigido em ca1ee8f974e984e0f18209ad8504e8bb3ce8bfb7 (callbacks com corpo explícito).
- CI Moku run 50729396250 concluiu success: Svelte/TypeScript, traduções, unit tests e production build.
- A mudança só cancela trabalho secundário de uma solicitação já invalidada; não descarta dados válidos nem muda o conteúdo de uma biblioteca atual.

## 26. Medição de contenção no pool de conexões SQLite por operação GraphQL (21/12/2026)

### Objetivo
Diferenciar tempo gasto no SQL e nos resolvers de tempo de espera para obter uma conexão de database/sql, uma possível fonte de contenção nas operações lentas da Biblioteca.

### Implementação no Tsunagu
- Commit dfdfde9ac528b73d76c3f131156d162fa3c130a6: graphql_operation_perf registra, além da duração/status, um snapshot das conexões abertas, em uso e ociosas ao fim da operação, mais os deltas de WaitCount e WaitDuration do pool durante sua janela.
- Commit cdbaaf20e6343dce163ff7883e38a42a4f986353: adiciona testes unitários para deltas positivos, ausência de espera e contadores reiniciados.
- Commit 83e094686e89fdf2ab2fd8f289d8bba1a1eb9a1f: atualiza os testes anteriores do profiler para fornecer snapshots explícitos, preservando as validações de operação lenta, GraphQL error e sucesso rápido.
- Campos novos: db_open, db_in_use, db_idle, db_wait_count_window, db_wait_ms_window.
- Limite de interpretação: DB.Stats() é agregado ao processo; requisições simultâneas também contribuem para o delta. O dado sinaliza contenção na janela da operação, mas não atribui cada espera exclusivamente ao request identificado.
- No primeiro PR CI, Go vet/test encontrou chamadas dos testes existentes com a assinatura antiga; corrigidas no HEAD atual. Nenhuma falha funcional no código de FlareSolverr/sandbox foi reportada.
- CI push `50729548634` e PR `50729556715` do HEAD `83e0946` concluíram **success** nos três blocos: backend build/vet/test, cross-compile e sandbox/Gradle. O profiler do pool SQLite está validado em CI.
- A próxima sessão integrada deve comparar db_wait_count_window/db_wait_ms_window com library_sql_perf, graphql_field_perf, graphql_loader_perf e graphql_operation_perf.

## 27. Auditoria do campo `downloadFolderPath` na Biblioteca (21/12/2026)

- `LIST_ITEM_FIELDS` inclui `downloadFolderPath` nas consultas `Library` e `OrphanedDownloads`. Na tela `Library.svelte`, o uso observado do caminho é a ação do menu de contexto `openMangaFolder(m)`, não a renderização dos cards.
- O DataLoader `downloadFolderPathByMediaFn` executa três SELECTs separados por lote: manga, novel e anime. A ficha também seleciona esse campo em `queryLibraryEntry`; portanto, não remover sua seleção globalmente nem quebrar a ficha/menu.
- É candidato a busca sob demanda com query dedicada, mas a implementação fica condicionada aos novos logs `graphql_loader_perf` / `graphql_field_perf` da sessão integrada. Nenhuma alteração de código ou ganho de desempenho foi feito nesta auditoria.

## 28. Revisão pontual dos upstreams — Biblioteca e downloadFolderPath (21/12/2026)

- Revisão limitada aos componentes de Biblioteca nos HEADs `moku-project/Moku` `98fb0ae326e4e9701051e8d992bebe7a0c8272b5` e `moku-project/Tsunagu` `9e5b0d74de2e95e0bf10e6ab097799e6d19e2467`.
- O upstream Moku ainda inclui `downloadFolderPath` em `LIST_ITEM_FIELDS`; não há carregamento sob demanda a copiar. Ele também acrescenta `bookmarkedCount` e os campos `lastReadAt/latestChapterSeenAt` com fallback de compatibilidade, mas isso não resolve o gargalo medido e não foi transplantado.
- O upstream Tsunagu usa o mesmo DataLoader `DownloadFolderPathByMedia` com três consultas separadas para manga, novel e anime. Não há otimização equivalente que elimine a seleção eager.
- A implementação upstream de `QueryLibrary` também preserva as etapas de contagem, seleção da página de IDs e hidratação por `ListMediaByIDs`. O resolver `Media` também executa `EnsureChapters` em background e `EnsureHydrated`, portanto não é uma alternativa leve para buscar somente o caminho de downloads.
- **Decisão:** nenhuma alteração upstream foi considerada diretamente aplicável à lentidão da Biblioteca nesta etapa. Manter a instrumentação local e decidir a possível query lazy somente após a próxima captura integrada. Nenhum upstream/main foi alterado.

## 29. Proteção do proxy de capas contra destinos internos (21/12/2026)

### Problema encontrado
- `CoverProxyHandler` tentava buscar `cover_override`, `media.cover_path` e `metadata.cover_url` com `image.DownloadToFile`, que criava um `http.Client` padrão sem o transporte `netguard`.
- O proxy remoto de imagens já usava `publicImageClient` com `netguard.Transport(nil)`, e `publicHTTPURL` já existia para rejeitar esquemas não HTTP(S), `localhost` e IPs literais internos. A rota de capas de biblioteca não aplicava essas proteções antes do fetch.
- URLs importadas de backups ou mantidas nos metadados podiam, portanto, levar o proxy a tentar acessar loopback ou redes privadas. O exemplo observado no Backend Log (`https://127.0.0.1/media/...`) é da classe agora rejeitada; a correção não afirma que essa era a única causa de capa 502.

### Correção no Tsunagu
- Commit `d1d4c79a1450129932b50d13144c255a5015cd1f` — `fix(covers): guard stored cover URLs from private targets`: filtra candidatos com `publicHTTPURL`, normaliza URLs protocol-relative/sem esquema e usa `image.DownloadToFileWith(publicImageClient, ...)`.
- Se o transporte retornar `netguard.ErrBlocked` (incluindo destino resolvido para IP privado), a URL não é repetida através do cliente do sandbox. Candidatos públicos que falhem no fetch direto por bloqueio anti-bot continuam elegíveis ao fallback de extensão.
- Commit `6707b304bd0b5a61091b99018a489afc85a05991` — `test(covers): reject private cover candidates`: testes para loopback, `localhost`, IPv4 privado, esquema FTP e normalização de URLs públicas.

### CI e validação
- CI push `50731877827` e PR `50731884401` do HEAD `6707b30` concluíram **success** em backend build/vet/test, cross-compile e sandbox/Gradle. O push do commit de implementação `d1d4c79` (`50731874052`) também concluiu **success**.
- A correção está validada em CI. O aceite funcional no Windows ainda depende de testar capas externas normais, fallback Cloudflare e confirmar que a URL local antiga não tenta acessar `127.0.0.1:443`.
- Não altera nem limpa `cover_path`, overrides, backups ou dados do usuário. Se todos os candidatos de uma capa forem locais/privados, o proxy informa ausência de uma capa pública em vez de tentar acessar o host interno.
- Validação manual posterior: confirmar capas externas normais e fallback Cloudflare, e que a URL local antiga `https://127.0.0.1/media/...` não dispara conexão em `127.0.0.1:443`. Sem Setup #19 até o aceite total do Test #18.


## 30. Diagnóstico das falhas GraphQL About (21/12/2026)

- O relatório de Session performance enviado pelo usuário registrou `About` em 48 requests, com 46 falhas; média aproximada de 75 ms, máximo 3,39 s e último request 5,3 ms. O agregado não contém a mensagem individual que explique essas falhas.
- Comparação do `AboutSettings.svelte` local com o upstream Moku: ambos usam o mesmo padrão de `$effect` e `releasesLoaded`; não há divergência local que justifique alterar o frontend por suspeita de chamadas duplicadas. Nenhuma mudança de frontend foi feita.
- A tela Moku `AboutSettings.svelte` chama `tsunagu.about()` quando a tela monta; `loadServerInfo` captura o erro sem exibi-lo. A operação GraphQL `About` no Tsunagu chama `Resolver.instanceID`, que lê ou cria a configuração persistente `instance_id` no SQLite. Isso é um caminho de banco plausível para investigar, mas não prova a causa das falhas.
- Tsunagu commit `a429f4a0be296700cb73f6e290f59d8a4552b347` adiciona `About` à allowlist de `graphql_operation_perf`; commit `812aa8a7469843d655762c928d4d5c60d0835512` acrescenta o teste da allowlist.
- A telemetria permanece limitada a nome da operação, duração/status, contagem de erros e snapshot/delta global do pool SQL; não registra query, variáveis, ID da instância ou texto do usuário. O delta do pool continua sendo um sinal por janela e pode incluir outras operações concorrentes.
- CI push `50732740318` e PR `50732742094` do HEAD `812aa8a`: backend build/vet/test e sandbox/Gradle concluíram success nos dois; cross-compile estava **in_progress** em ambos no último checkpoint.
- Objetivo: na próxima captura integrada, verificar se falhas de About coincidem com contenção do pool e distinguir requests lentos de falhas rápidas. Não alterar a geração ou persistência do `instance_id` sem evidência. Nenhuma melhoria de desempenho foi medida.

## 31. Manter falhas rápidas de resolvers GraphQL visíveis no profiler (21/12/2026)

- O baseline do Test #18 registrou 46 falhas em 48 requests `About`. O profiler `graphql_operation_perf` já registrava status e quantidade de erros, mas `graphql_field_perf` descartava um campo se ele tivesse `max < 250 ms` e `total < 1 s`, mesmo quando `failures > 0`. Isso impedia identificar qual resolver falhava quando a falha era rápida.
- Tsunagu commit `7ba149025b1f9eea03b339a5a12d8847a3e4a44f` — `fix(perf): log fast GraphQL resolver failures`.
- `graphFieldProfile.logSlowOrFailed` agora mantém a supressão de campos rápidos bem-sucedidos, mas sempre registra uma linha agregada para cada campo com falha. A linha contém operação, campo, chamadas, tempos agregados/máximos e quantidade de falhas. Não registra texto de erro, query, variáveis, IDs de mídia ou dados do usuário.
- O teste `TestGraphFieldProfileLogsFastFailures` simula `Query.about` falhando em 15 ms e confirma que a falha é registrada sem expor a mensagem do erro. Os testes de sucesso rápido continuam protegidos contra ruído.
- Estado CI verificado nesta revisão: Moku run `50735415041` **success**; Tsunagu push `50734326441` e PR final `50735429054` **success completos** (backend build/vet/test, cross-compile e sandbox/Gradle).
- A mudança é de observabilidade, não uma otimização de latência: não altera schema, resolver, geração/persistência de `instance_id`, SQLite ou comportamento da API. Não declarar que a causa das falhas About foi corrigida.
- Próxima captura integrada: verificar se `graphql_field_perf operation=About field=Query.about` aparece e correlacionar com `graphql_operation_perf` e os deltas do pool SQLite. Só então decidir se a causa é leitura/gravação da configuração ou outra camada.

## 32. Build de diagnóstico Windows com o profiler de falhas rápidas (21/12/2026)

### Correção do pipeline e build
- O workflow `.github/workflows/windows-test-build.yml` ainda fixava o checkout de Tsunagu em `a8d7406eaa0aa3fe61ca2de2515eb07aa8114f02`, anterior ao profiler de falhas rápidas. Moku commit `3c46006d031fc1db333a665b718772c8c5d433d3` corrige somente essa referência para Tsunagu `7ba149025b1f9eea03b339a5a12d8847a3e4a44f`.
- Moku frontend CI run `50737451184` concluiu **success** (Svelte/TypeScript, traduções, testes unitários e build de produção).
- Moku Windows Test Installer run `50737451182` concluiu **success**. Checkout Moku/Tsunagu, Go build do backend, build do sandbox JAR, runtime Java verificado, build Tauri/NSIS e upload concluíram.
- Tsunagu PR CI run `50736402545` concluiu **success** (backend build/vet/test, cross-compile e sandbox/Gradle). PR #1 continua aberta/draft e não deve ser mesclada.
- Artefato Windows: `Moku-Test-Windows-x64-3c46006d031fc1db333a665b718772c8c5d433d3`, artifact ID `17411284387`, expira em 04/01/2027. O ZIP de transporte contém somente `Moku Test_0.16.0_x64-setup.exe` (127.124.115 bytes). SHA-256 do EXE: `63863c9f65debeeb2e458cd7a0998983256800266bd653c81689c1a7d9528981`.
- Esta é uma build de diagnóstico, não uma release funcional/Setup #19 aprovada. Ela incorpora o profiler necessário para a próxima captura; não corrige por si só os gargalos identificados no Test #18.

### Isolamento dos dados
- O build define `MOKU_TEST_BUILD=1` e usa o identificador Tauri distinto `io.github.MokuProject.Moku.Test` em `tauri.windows.conf.json`.
- `backend.rs` respeita `TSUNAGU_DATA_DIR` quando definido; sem override, o build de teste usa `app_config_dir()/Tsunagu`, separado do diretório normal comentado no código como `%APPDATA%\\Tsunagu`.
- Portanto, a instalação não deve apontar para nem modificar o banco original. Por padrão, o perfil de teste começa separado; para reproduzir a latência com a mesma biblioteca, preparar uma cópia offline de todo o diretório `%APPDATA%\\Tsunagu` e iniciar Moku Test com `TSUNAGU_DATA_DIR` apontando exclusivamente para essa cópia. Nunca apontar o teste para o diretório original.

### Próxima tarefa
- Após fechar totalmente Moku/Tsunagu normais, copiar o diretório de dados original para um diretório de teste separado; nunca copiar enquanto SQLite estiver em uso.
- Instalar Moku Test e iniciá-lo com `TSUNAGU_DATA_DIR` apontando para a cópia. Reproduzir a sessão integrada: Biblioteca (cache frio/quente), Search, Popular, abertura da ficha, capítulos, seeking e About.
- Entregar apenas os novos Backend Logs e Session performance measurements da execução pós-`7ba1490`. Correlacionar `graphql_field_perf operation=About field=Query.about`, `graphql_operation_perf`, métricas de pool, `library_sql_perf`, GraphQL field/loaders e os eventos SQLite/repository/capas.
- Corrigir somente gargalos confirmados pela captura. Preservar a cópia como ambiente descartável e manter o banco original intocado.


## Feedback da validação integrada do Moku Test — 21/12/2026

Esta seção registra observações qualitativas feitas pelo usuário com a build diagnóstica Moku Test 3c46006, integrada ao Tsunagu 7ba1490. Elas ainda **não são medições nem prova da causa**: o novo measurement.json e o Backend Log completo desta sessão ainda precisam ser coletados e analisados.

### Desempenho observado

- **Popular Right Now:** a lista aparece, mas a primeira leva de capas/cartões e as obras carregadas em seguida demoram. Em ultrawide com zoom de 125%, o usuário vê aproximadamente 13 cards por linha e três linhas no viewport; a carga inicial preenche apenas parte dessas linhas antes de completar o restante. A preferência é que a área visível esteja preenchida rapidamente, sem esperar scroll para descobrir/carregar o restante.
- **Popular → Series Details → Back:** abrir Series Details ficou razoavelmente rápido em parte das tentativas, mas voltar descarta o estado da lista, retorna ao topo e começa a carregar de novo os primeiros itens; depois carrega os demais de forma tardia. A navegação de retorno deve preservar lista, posição de scroll e resultados já obtidos, evitando refetch desnecessário.
- **Capítulos:** abertura e listagem de capítulos são inconsistentes. Algumas obras carregam quase imediatamente; outras levam cerca de 10–20 segundos. O usuário relata que as fontes em si costumam ser rápidas, mas isso ainda precisa ser cruzado com métricas de Media, Chapters e SyncChapters, sem presumir que seja culpa da fonte.
- **Busca global:** pesquisa, resultados e capas ainda demoram; resultados adicionais dependem de rolar a página para serem carregados. O usuário quer resultados e imagens disponíveis rapidamente logo após pesquisar, sem a experiência parecer incompleta. Medir paginação, concorrência, hidratação, cache e carregamento de capas antes de escolher estratégia; não transformar o pedido em fan-out ilimitado sem medir impacto.
- **Sources:** lista de fontes e capas demora. Durante o carregamento, alguns cards aparecem temporariamente muito pequenos e só assumem o tamanho esperado depois que a imagem termina. Usar dimensões/ratio reservados e skeleton estável para evitar layout shift.
- **Library:** capas e conteúdo também demoram ao entrar na biblioteca e ao alternar entre pastas. O usuário nota melhora em algumas operações conforme o app permanece aberto, mas a velocidade ainda é insuficiente. Comparar primeira carga/cache frio com navegações posteriores/cache quente.
- **Percepção geral:** melhor que a experiência muito ruim anterior, mas ainda não rápida o bastante; a variação entre a primeira execução e as seguintes sugere possível efeito de cache, ainda não confirmado.

### Ajustes funcionais e de interface solicitados

- **Pastas da Library:** respeitar exatamente a ordem configurada em Manage Folders em todos os seletores/diálogos e ações de exclusão. A ordem informada pelo usuário é: Mangá, Manhwa, HQ, Aquelas Crocâncias. A ordem atual aparece diferente/invertida em Add Folder e Delete from Library.
- **Add Folder:** o diálogo deve fechar tanto pelo X quanto ao clicar fora dele; o fechamento por backdrop atualmente não funciona como esperado.
- **New Folder:** corrigir o + duplicado no controle (ícone de mais separado e outro mais dentro do rótulo).
- **Associação de uma obra à biblioteca:** ao abrir uma obra já salva, indicar a(s) pasta(s) onde ela está. A ação In Library não deve remover imediatamente a obra de toda a biblioteca. Deve abrir um seletor mostrando pastas marcadas/desmarcadas e permitir adicionar em outras pastas. Desmarcar uma pasta já associada exige confirmação em diálogo estilizado do próprio Moku, não uma janela nativa/alerta com aparência de erro. Confirmar remoção apenas daquela associação/pasta, sem remover inesperadamente todas as associações.
- **Total de capítulos:** mostrar o total na área superior dos detalhes e também junto aos resultados da busca global. Contar cada registro de capítulo disponível, incluindo extras e versões/alternativas do mesmo número; não deduplicar por número de capítulo. Exemplo dado: Naruto, capítulo/episódio 700, com 12 versões deve contribuir com 12 registros para o total.
- **Gaps internos:** ocultar a mensagem/indicador de lacunas quando nenhuma lacuna existir; exibir apenas quando houver capítulos faltando.
- **Resultados incompletos:** o aviso results may be incomplete pode continuar informativo quando aplicável, mas não deve ter tratamento vermelho de erro crítico quando não representa uma falha grave.

### Próxima validação e cautelas

- Coletar desta execução o Session Performance Measurements usando Settings → Performance → Measurements → Copy measurements, e salvar o JSON exportado.
- Coletar o Backend Log completo usando Copy all. O botão filtrado de performance do painel não substitui o log inteiro, pois os eventos GraphQL de operação/campo são necessários.
- Não solicitar history.json nesta etapa. Não apagar nem limpar as medições antes da exportação.
- Correlacionar as latências percebidas com graphql_operation_perf, graphql_field_perf, graphql_loader_perf, library_sql_perf, métricas de pool/SQLite, cover_candidate_perf e eventos de rede/capas disponíveis.
- Separar melhorias de desempenho confirmadas de mudanças de UX. Não gerar Setup #19 nem afirmar que os gargalos foram resolvidos antes da análise e de validação equivalente.


## Segundo feedback da validação Moku Test — Home, navegação, scrollbars e fontes (21/12/2026)

O usuário fechou o Moku Test acidentalmente antes de exportar os diagnósticos da sessão anterior. A próxima captura de Backend Log e Session Performance Measurements será de uma nova execução; não misturar os dados de sessões. O usuário confirmou que enviará os dois artefatos na próxima mensagem. Não solicitar history.json.

### Home — Recent Activity e Activity heatmap

- O screenshot anexado mostra a Home com o bloco Recent Activity no topo e o heatmap Activity ocupando a maior parte do espaço vertical disponível logo abaixo. O usuário gosta do heatmap no estilo GitHub, mas acha que ele está grande/denso demais e que o espaço ocupado prejudica a área Recent Activity.
- Ajustar proporções/altura/padding do heatmap para uma apresentação mais compacta, preservando legibilidade e a visualização anual. Não reduzir arbitrariamente a quantidade de dados exibidos.
- O usuário sugeriu uma opção de layout nas configurações (área General/Home) para Recent Activity: manter o layout atual como padrão e oferecer uma apresentação alternativa mais compacta/horizontal, com título da obra e metadados (ex.: quando foi lida) organizados lado a lado. A descrição por áudio não deixou inequívoco se a intenção é uma faixa/carrossel horizontal ou linhas compactas com metadados em colunas; confirmar o desenho com referência visual antes de implementar esse segundo modo.
- O print anexado é evidência visual do tamanho relativo atual do heatmap e do espaço reservado a Recent Activity.

### Navegação, paginação e retorno ao contexto

- O usuário relata um controle de seleção/jump de página dentro de uma obra: ao tentar selecionar/ir para a página 16, a navegação abre a página 17. O nome exato do controle/rota ficou ambíguo na transcrição; reproduzir e confirmar se é o seletor de página do leitor, uma barra de progresso ou outro componente antes de corrigir.
- Há também problemas na barra de busca/controle da obra durante essa interação; detalhamento exato ainda depende de reprodução.
- Ao abrir uma obra e usar Back, o app não preserva com consistência a posição/contexto anterior. O usuário esperava retornar exatamente ao ponto da lista em que estava, mas observa recarga do conteúdo; Library também demora a voltar a mostrar tudo. Tratar como requisito transversal de preservação de estado/scroll para listas de Popular, busca global, resultados por fonte, tags e biblioteca, além do caso Popular → Series Details → Back já registrado na seção anterior.

### Scrollbars ausentes

O usuário pede uma barra de rolagem visível/indicador de posição e extensão do conteúdo nas seguintes áreas:
- Busca global.
- Aba de busca que contém Popular Right Now.
- Tela/listagem de extensões ao adicionar/gerenciar extensões.
- Resultados de busca por fonte.
- Resultados de tags.
- Recent e Downloads precisam ser conferidos; o usuário não tinha conteúdo suficiente em Downloads para confirmar o comportamento.
- Library já mostra scrollbar e serve como referência de comportamento.
Também registrar que o usuário sente falta de um indicador que mostre quanto conteúdo ainda existe e em que ponto da lista está, não apenas permitir rolar.

### Busca por fonte e quantidade de resultados

- Pesquisa individual por fonte pode demorar muito ou, em alguns casos, não retornar nada; repetir em outra fonte conhecida como funcional foi rápido, mas apresentou poucos resultados. A quantidade retornada parece menor que a esperada.
- Não assumir que a fonte está quebrada só porque uma tentativa foi lenta/vazia. Usar o diagnóstico de saúde por fonte já existente, observar erros/rede/paginação e distinguir falha real de rate limit, challenge, fonte sem resultados ou limite de página.
- Tags, por outro lado, foram percebidas como rápidas e funcionando bem nesta sessão.
- Resultados de busca global ainda carregam conteúdo adicional apenas após rolar; desejo do usuário é carregar resultados/capas mais cedo e mostrar claramente o progresso/posição e a extensão da lista.

### Diagnóstico de saúde das fontes já existente no Moku

O fork já possui um painel Extension Health em Extensions:
- Abrir Extensions e clicar no ícone circular com check na barra superior direita.
- O painel oferece Check all para varrer extensões instaladas e habilitadas, além de botão de verificação individual em cada linha.
- O health check usa latestUpdates(extId, 1) quando a extensão suporta latest; caso contrário, usa popularManga(extId, 1). Registra status OK/erro, contagem de resultados, horário, código e mensagem de erro sanitizada, e permite filtrar operacionais, com problemas, não verificadas e desativadas.
- A varredura em lote usa até dois workers simultâneos. O check é uma verificação básica de que a extensão responde a um endpoint de catálogo com limite de um resultado; não prova que todas as categorias, pesquisas ou capítulos da fonte funcionam. Um erro isolado também deve ser interpretado com contexto antes de desinstalar a fonte.

### Captura de diagnóstico

- A sessão anterior foi encerrada antes da exportação; a próxima execução deve ser tratada como nova sessão.
- Depois de repetir a navegação principal, exportar Session Performance Measurements e o Backend Log completo. Não limpar as medições ou o log antes de copiar.
- A solicitação atual é receber os dois relatórios na próxima mensagem. Ainda não há diagnóstico conclusivo de desempenho desta nova execução.


## Análise da nova sessão Moku Test — measurements de 21/12/2026 03:54 BRT

O usuário forneceu um relatório JSON válido de Session Performance Measurements, gerado em 2026-12-21T06:54:03Z (03:54 BRT), com 551 requests e 76 falhas (13,8%). O Backend Log fornecido na mesma mensagem é apenas um trecho que termina por volta de 03:46:39 BRT; ele não cobre o fim das medições e não contém os eventos graphql_operation_perf, graphql_field_perf e graphql_loader_perf esperados. Solicitar o Backend Log completo, exportado por Copy all; não pedir history.json.

### Resultados objetivos do measurement.json

- Library: 6 requests, média de 37.394,8 ms, máximo de 60.309,1 ms, última 36.440,4 ms; nenhuma falha. É o maior gargalo agregado das operações GraphQL na captura.
- Search: 194 requests, 56 falhas (28,9%), média de 2.628,3 ms, máximo de 36.694,9 ms.
- PopularManga: 192 requests, 20 falhas (10,4%), média de 3.057,5 ms, máximo de 71.003 ms.
- About: 1 request, 3,3 ms, sucesso — problema antigo de falha em About não se reproduziu nesta amostra.
- Media: 10 requests, média 579 ms, máximo 1.982 ms.
- Chapters: 8 requests, média 228 ms, máximo 729 ms.
- SyncChapters: 3 requests, média 733 ms, máximo 1.054 ms.
- series.chapter_inventory: amostra de ~636 ms; series.metadata: ~518 ms. Nesta captura, a demora de 10–20 s percebida pelo usuário ao abrir algumas obras não aparece nos tempos desses endpoints específicos; não concluir que o sintoma inexiste, pois falta correlacionar o Backend Log completo e identificar esperas frontend/outros requests.
- library.load: ~36.496 ms; library.load.primary: ~36.443 ms. Auxiliar de biblioteca (~48 ms), pastas (~44 ms) e orphaned downloads (~48 ms) são rápidos nesta sessão. O gargalo medido está no caminho primário da Library, não nas tarefas auxiliares.
- extensions.library_counts: ~60.309 ms (aprox. 60,3 s), status success. É a espera observada pelo usuário para exibir a contagem de obras salvas por extensão.

### Causas prováveis com suporte do código

- Extensions.svelte inicia tsunagu.library() em segundo plano em load() para obter a lista inteira e calcular libCountByPkg; a contagem só é publicada quando essa Promise termina. Ela não usa diretamente o resultado já disponível em libraryState.items.
- O adapter tsunagu/library.ts implementa library() via allLibraryPages, que carrega páginas completas de até 500 itens e repete até não haver mais páginas. A consulta inclui muitos campos e relações (tags, genres, metadata, trackLinks, folders, etc.), muito além do mínimo necessário para contar obras por extensão.
- A tela ExtensionLibrary.svelte faz outra chamada completa a tsunagu.library() e também tsunagu.installedExtensions() ao abrir o catálogo de uma extensão, em vez de reutilizar a coleção/contagem que já foi buscada pela tela pai. Isso pode repetir o custo e ajuda a explicar a demora observada quando abre uma extensão. A observação de que o número apareceu após abrir uma extensão é uma correlação temporal; o código e a medição provam a espera da consulta, mas não que a abertura foi a causa direta do update dos contadores.
- Direção de correção: compartilhar/reutilizar estado/caches do catálogo de biblioteca entre Home/Library/Extensions/ExtensionLibrary, calcular contagens com dados já carregados ou criar uma consulta agregada muito leve por pacote/extension ID, e evitar refazer a consulta paginada completa ao abrir uma extensão. Preservar atualidade após add/remove/migrate/update; não mostrar contagens erradas/obsoletas sem indicar fallback. Confirmar os detalhes de query/loaders no Backend Log completo antes de fechar implementação.
- library.load.primary (~36,4 s) e extensions.library_counts (~60,3 s) mostram que o mesmo endpoint caro está afetando a tela Library e os contadores de Extensions; prioridade alta.

### Popular Right Now e fontes lentas

- browse.popular.first_page: 85.612 ms (85,6 s), 136 requests dentro da janela da medição, status partial.
- Fonte Lycan Toons (PT-BR): 71.003 ms, status empty.
- Manga Stop (PT-BR): 34.431 ms, status empty.
- Niadd (PT-BR): 30.210 ms, status empty.
- Outras fontes apresentaram tempos de ~7–9 s; várias fontes rápidas retornaram antes. Isso sustenta a hipótese de que a primeira carga agregada aguarda outliers lentos mesmo quando conteúdo parcial já existe. Investigar política de concorrência, timeout, cancelamento, streaming/progressive render e preservação do estado; não remover fontes automaticamente com base em status empty.
- Busca keyword: browse.keyword.first_page_complete ~22,5 s com status cancelled; fonte Kagane ~20,5 s cancelled, Niadd ~9,85 s cancelled e OniSaga ~7,97 s cancelled. Há também cancelamentos no fluxo de pesquisa de fonte. Diferenciar cancelamento por navegação/obsolescência de erro da fonte.
- No resumo GraphQL, Search tem 56 falhas e PopularManga 20. Na janela de 160 samples aparecem falhas ABORTED, INTERNAL, SOURCE_UNAVAILABLE, SOURCE_NOT_FOUND e SOURCE_NETWORK; o subconjunto de samples não permite reconstruir a distribuição completa das 76 falhas.
- browse.source.first_page teve 6 amostras com máximo ~16,63 s; a pesquisa individual por fonte é variável e precisa ser correlacionada com extensão/rede.

### Backend Log recebido (trecho)

- Tsunagu iniciou às 03:43:40 BRT e API TSUNAGU_READY ficou pronta em ~0,4 s.
- Sandbox levou ~6,9 s de spawn a ready; startup completo de 74 extensões: 15,36 s, com 74/74 carregadas com sucesso. Estágios: sandbox_ensure ~6,93 s; load de extensões ~6,30 s; persist_variants ~2,14 s. Não atribuir o atraso de tela Library a este startup sem evidência.
- Sync de repositórios terminou parcial em 352 ms: o índice Keiyoushi em raw.githubusercontent.com/keiyoushi/extensions/repo/index.json não pôde ser interpretado como JSON ou protobuf, com erro de marker; registrar como falha de sincronização de um repositório, não causa geral de carregamento.
- O trecho mostra chamadas /api/graphql HTTP 200 que demoraram ~24,18 s e ~23,13 s.
- cover_candidate_perf para media_id=87, candidato media.cover_path, levou 270 ms e falhou; em seguida o sandbox registrou Cloudflare challenge no host e tentativa de resolver via FlareSolverr. Pode afetar uma capa específica; um único candidato não explica por si só o comportamento geral de imagens.
- O trecho acaba em 03:46:39, enquanto o measurement JSON tem samples até 03:53:35. Também não contém as métricas GraphQL/SQL que a build deveria registrar para Library/Media/Chapters/About. Aguardar log completo antes de atribuir Library a uma consulta/loader/espera SQLite.

### Contagem de obras por extensão — feedback funcional

- Usuário relata que os cartões de extensões instaladas inicialmente não mostram a contagem de obras; depois de esperar bastante e abrir uma extensão, as contagens começaram a aparecer.
- Code review confirma Extensions.svelte busca a biblioteca inteira de forma assíncrona para calcular libCountByPkg; o report desta sessão mede essa fase em ~60,3 s. ExtensionLibrary.svelte também faz fetch completo da biblioteca ao abrir uma extensão.
- Não há evidência de que instalar Moku Test por cima de outra instalação tenha causado isso. O problema está documentado como latência/duplicação no caminho de dados de UI, não corrupção ou perda de biblioteca.

### Próximos passos

1. Receber Backend Log integral da mesma sessão via Copy all (o trecho atual não basta); não pedir history.json.
2. Correlacionar graphql_operation_perf, graphql_field_perf, graphql_loader_perf, waits do pool, library_sql_perf, eventos SQLite, cover_candidate_perf e tempos HTTP para cada consulta Library demorada.
3. Priorizar compartilhamento/reuso da coleção Library e redução da query duplicada que abastece as contagens de extensões e ExtensionLibrary. Considerar consulta agregada se for mais segura/leve.
4. Priorizar retorno progressivo de Popular sem esperar fontes extremamente lentas, mantendo resultados tardios opcionais e respeitando cancelamento.
5. Não gerar Setup #19 nem afirmar que desempenho está corrigido antes de implementar, testar e comparar medições equivalentes.


## HANDOFF EXPLÍCITO PARA A PRÓXIMA CONVERSA — estado em 21/12/2026

Esta seção é um protocolo de continuidade para o próximo chat. Leia-a antes de responder ao usuário e atualize-a conforme as instruções abaixo; não transforme a pendência em uma pergunta repetida indefinidamente.

### PENDÊNCIA ATIVA — pedir ao usuário o Backend Log integral

**Na primeira resposta do próximo chat, pedir somente o Backend Log completo (Copy all) da mesma execução que gerou o Measurement JSON de 21/12/2026 às 03:54 BRT.**

Contexto exato:
- O usuário já enviou o Measurement JSON dessa sessão: schemaVersion 1, gerado em 2026-12-21T06:54:03.028Z, 551 requests, 76 falhas.
- O usuário também enviou um trecho do Backend Log, iniciado às 03:43:40 BRT, que termina às 03:46:39 BRT. É apenas uma parte do log e não contém o restante da execução.
- O Measurement JSON contém medições até aproximadamente 03:53:35 BRT.
- Precisamos do Backend Log integral da mesma sessão para cruzar as operações lentas Library, Popular/Search, métricas GraphQL de operação/campo/DataLoader, pool SQLite, consultas SQL, covers e erros de fontes.
- Não pedir novamente o Measurement JSON: já foi fornecido e está disponível no contexto/histórico desta documentação.
- Não pedir history.json: não é necessário e pode conter histórico pessoal.
- O próximo chat deve solicitar o arquivo como TXT/anexo ou texto, exportado pelo botão Copy all do painel Backend Log. O botão de exportação filtrada de eventos de performance não substitui Copy all.

**Quando o usuário enviar o Backend Log integral:**
1. Analisar e correlacionar com o Measurement JSON já recebido; não pedir mais uma cópia dos mesmos dados.
2. Registrar os resultados neste PROJECT_CONTEXT.md e no plano de remediação do Moku.
3. Remover esta pendência ativa e substituí-la por um registro de que o Backend Log integral foi recebido, com data da captura, intervalo coberto e conclusões objetivas.
4. Atualizar os dois PROJECT_CONTEXT.md byte a byte, preservando igualdade.
5. Continuar diretamente com a implementação/investigação das correções, sem recomeçar o projeto.

### Entrada adicional aguardada — resultado do Extension Health

O usuário está fazendo uma verificação manual de aproximadamente **494 entradas** em Extensions → Extension Health → Check all. Ele perguntou se pode enviar o resultado depois: **sim**. Não interromper nem pedir o resultado antes que ele termine; ele pode enviá-lo na próxima conversa ou mais adiante.

Quando terminar, pedir/aceitar:
- números do resumo All / Operational / Issues / Unchecked / Disabled;
- capturas da lista filtrada em Issues, incluindo nome/idioma/código/mensagem de cada falha que aparecer;
- se for possível, também a quantidade de variantes/idiomas representados.

Não é necessário capturar centenas de linhas Operational uma a uma. Atualmente o painel não oferece botão próprio para exportar o relatório de saúde; avaliar adicionar uma exportação/copiar relatório em uma melhoria futura para evitar screenshots extensas. Cada resultado é gravado em settings.extensionHealth após cada verificação individual, por isso os resultados concluídos ficam persistidos nas configurações.

### O que significam as 494 entradas — análise de código já feita

- O botão Check all dispara explicitamente scanInstalledExtensionHealth(); não é executado automaticamente em cada pesquisa.
- A lista de destino é installedExts filtrada por installed=true e enabled=true. O backend expõe variantes de fontes/extensões por idioma; portanto 494 entradas provavelmente representam variantes/identidades de fonte instaladas e habilitadas, não 494 pacotes APK/JAR independentes. O log de startup da sessão menciona 74 extensões instaladas carregadas; a diferença para 494 deve ser tratada como variantes por fonte/idioma, até a captura confirmar a composição.
- Cada entrada recebe um teste individual: latestUpdates(id, 1) se supportsLatest for true; caso contrário popularManga(id, 1). O painel armazena horário, status, quantidade de resultados e, em erro, código/mensagem sanitizados.
- A varredura usa no máximo **dois workers simultâneos**, portanto pode gerar até uma requisição por entrada e demorar bastante; é um teste manual amplo, não uma tarefa gratuita. Pode ser cancelada com Stop. Não recomendar remover fontes apenas por resultado empty; empty significa resposta sem itens e deve ser diferenciado de erro.
- Isso **não significa que cada pesquisa normal consulta automaticamente todos os 494 idiomas**. A pesquisa usa o pool de fontes instaladas, mas filtra as fontes pelos idiomas globalmente habilitados e por exclusões próprias de Popular/Search. Os defaults no código são enabledExtensionLangs = [all, en, pt-br]. O código trata “all” como uma variante multilíngue independente, não como curinga que habilita todos os idiomas. Somente os idiomas que aparecem na configuração global entram no pool da busca; a configuração real do usuário deve ser conferida antes de concluir quantas fontes uma pesquisa consulta.
- Portanto, a varredura de Health Check e o fan-out de uma pesquisa normal são fluxos diferentes. Investigar o tamanho do pool ativo em Search/Popular e sua relação com as 494 variantes, mas não afirmar que o app chama 494 fontes em toda pesquisa.
- O usuário está preocupado com a possibilidade de todas as fontes/idiomas serem consultados em cada busca. Responder com essa distinção e, quando receber o resultado, analisar se a quantidade de variantes instaladas é excessiva para a configuração de idiomas que ele realmente quer usar.

### Prioridades técnicas abertas com as evidências disponíveis

1. Library: query primária leva em média ~36,4 s; operação Library 6 chamadas, média ~37,4 s, max ~60,3 s.
2. Extensions: extensions.library_counts leva ~60,3 s porque Extensions.svelte busca a biblioteca inteira para calcular contagens; ExtensionLibrary.svelte também refaz library() e installedExtensions(). Reutilizar dados/estado e/ou criar agregação leve.
3. Popular: primeira página levou ~85,6 s e terminou partial; três fontes PT-BR individuais consumiram 71,0 s / 34,4 s / 30,2 s com status empty. Entregar resultados progressivamente e não deixar outliers bloquearem conteúdo já disponível.
4. Search: 194 requests, 56 falhas; diferenciar ABORTED por cancelamento/obsolescência de falhas reais de fonte/rede.
5. Preservar estado/cache/scroll ao retornar de detalhes, evitando refetch completo de listas já carregadas.
6. Continuar todos os itens visuais/funcionais anteriores documentados nas seções de feedback e no plano, sem perder nenhum requisito.
7. Não gerar Setup #19 antes de implementar um conjunto coerente de correções, validar CI e comparar medições equivalentes.

### Instrução operacional para o próximo chat

Depois de ler o contexto, os README dos dois forks e o plano ativo do Moku:
1. Confirmar o Action Moku `50750673890` (já success) e manter os commits da consulta leve/cache.
2. Continuar em `work/windows-desktop`; nunca tocar em `main`/upstreams.
3. Não pedir novamente o Measurement JSON; ele já foi recebido.
4. O relatório Extension Health de 494 variantes foi recebido em 21/12/2026: 41 linhas INTERNAL em quatro pacotes; consultar a seção 34 e o plano, sem pedir o relatório outra vez.
5. O usuário informou que já enviou o Backend Log que conseguiu fornecer. Não voltar a solicitar o Copy all integral dessa sessão nem bloquear o desenvolvimento por essa ausência. O trecho não contém os erros Kotlin das verificações de saúde; registrar essa limitação e usar a instrumentação nova do Tsunagu quando houver próxima execução. Não pedir history.json.
6. Não gerar Setup #19 até medir e validar um conjunto integrado de correções.

## 33. Consulta leve e snapshot compartilhado para as telas de Extensões (21/12/2026)

### Problema e evidência

- O Moku Test #18 mediu `extensions.library_counts` em aproximadamente 60,3 s. O código anterior executava `tsunagu.library()` em `Extensions.svelte` para calcular contagens e repetia a consulta completa ao abrir `ExtensionLibrary.svelte`.
- `LIST_ITEM_FIELDS` usado pela Biblioteca principal inclui campos/resolvers que as telas de Extensões não exibem: descrição/status, contagem de capítulos, caminho de download, último capítulo, gêneros/tags, metadados, track links e pastas.
- Não há evidência de corrupção ou perda de dados. O diagnóstico é de seleção GraphQL excessiva e duplicação de leitura na UI; a causa da latência restante na consulta primária da Biblioteca ainda não pode ser atribuída sem as fases SQL/loader. Não solicitar novamente o log integral da sessão anterior.

### Implementação no Moku

- Commits: `080fa137962eb3a7d39b0aab61261f4c2461f334` (query leve e snapshot), `719c96eaa8c8761ec8c9760f2e21f3b9cc8ef91b` (isolamento do cache para testes Node) e `5ff236b202443866dcc2443feb3508fc02860e51` (constante default do TTL no módulo correto).
- Novo método `tsunagu.extensionLibrary()` em `src/lib/server-adapters/tsunagu/library.ts`, com seleção limitada a `id`, `title`, `contentType`, `thumbnailUrl`, `unreadCount`, `downloadedCount` e `source { id displayName }`.
- `tsunagu.library()` e `LIST_ITEM_FIELDS` permanecem intactos para a Biblioteca principal e outros fluxos que precisam dos campos completos.
- `Extensions.svelte` e `ExtensionLibrary.svelte` usam `loadExtensionLibrarySnapshot()`, que compartilha requisição em andamento e mantém TTL de 5 s por URL base do servidor. Importação, renomeação e exclusão de mídia local invalidam o snapshot.
- O mapeamento `sourceId -> packageName` passou a usar `Map` em vez de executar `find()` repetidamente em cada obra.
- Testes unitários cobrem deduplicação simultânea, expiração/isolamento por servidor, retry após falha e invalidação de requisição antiga sem sobrescrever snapshot novo.
- Durante a validação, o primeiro run falhou pelo import indireto do barrel Tsunagu no Node; o segundo apontou uma constante TTL não movida. Ambos foram corrigidos nos commits seguintes. Não manter esses dois erros como pendências.

### Validação e limites

- Moku Action run 50750673890 no HEAD `5ff236b`: completed/success; Svelte/TS=success, i18n=success, testes=success, build=success.
- As métricas de Svelte/TypeScript, testes e build precisam estar todas verdes antes de chamar o bloco de validado. As warnings preexistentes do svelte-check não foram introduzidas pela mudança.
- Esta otimização reduz campos selecionados e duplica menos leituras entre as telas, mas não prova que o gargalo SQL da consulta Library primária foi resolvido. Medir novamente em Windows, sessão fria/quente, e comparar com o baseline de 60,3 s.
- Não gerar instalador nesta etapa. Nenhum dado original do Suwayomi foi alterado.

### Próxima tarefa

1. O Action Moku `50750673890` foi concluído com success; a consulta leve/cache está incorporada.
2. Fazer teste integrado no Windows após o próximo build de teste relevante; conferir contagens, import/rename/delete local, alternância de servidor e as novas barras de rolagem.
3. O Backend Log disponível da sessão Moku Test #18 é parcial; o usuário informou que não tem outro trecho para fornecer. Não pedir o mesmo Copy all novamente. Usar as medições já recebidas e os novos eventos de diagnóstico em capturas futuras, quando existirem.
4. O relatório Extension Health das 494 variantes foi recebido em 21/12/2026 e analisado na seção 34; não solicitar novamente.

## 34. Backend Log parcial e resultado do Source Health (21/12/2026)

### Estado das evidências recebidas

- O Backend Log recebido nesta conversa continua parcial: começa em 21/12/2026 03:43:40.312 BRT e termina em 03:46:39.337 BRT. O relatório Extension Health foi executado depois, com verificações apresentadas entre 03:58:41 e 04:13:01 BRT; portanto o trecho não inclui as chamadas de Health nem os erros Kotlin que as originaram.
- O Measurement JSON de 21/12/2026 03:54 BRT já foi recebido anteriormente (schemaVersion 1; 551 requests; 76 falhas). Não solicitar novamente. Não pedir `history.json`.
- O usuário já enviou o trecho de Backend Log que conseguiu fornecer e indicou que não tem outro material dessa sessão. Não solicitar novamente o Copy all integral. O recorte não contém as linhas `extension call failed` do Health Check, então a causa específica dos 41 `INTERNAL` permanece indeterminada. A instrumentação do sincronizador de repositórios foi melhorada nesta continuação; para outras causas, usar logs de uma execução futura caso apareçam naturalmente.

### Inicialização e repositório

- Tsunagu iniciou com 74 extensões instaladas. A fase total de startup foi 15.363 ms; `sandbox_ensure` 6.927 ms; `load_extensions` 6.298 ms, com 74/74 bem-sucedidas; persistência de variantes 2.135 ms. O JVM levou 2.346 ms do início do processo sandbox até o gRPC escutar; `sandbox_ready` ocorreu em ~6,9 s desde o início. Os 494 itens do Health Check são variantes expostas, não 494 JARs inicializados independentemente.
- O repositório Keiyoushi falhou ao buscar o URL configurado `https://raw.githubusercontent.com/keiyoushi/extensions/repo/index.json`: 352 ms, `fetch_indexes` parcial, com `mismatching end group marker` ao tentar interpretar o corpo como protobuf. O catálogo atualmente publica `repo.json` com `index_v2` apontando para `index.pb` (https://github.com/keiyoushi/extensions/blob/repo/repo.json).
- `FetchIndexContext` tenta descobrir `index_v2` a partir de `repo.json`, mas a descoberta pode retornar vazio sem registrar o motivo (fetch/HTTP/decode do `repo.json`); se o fetch de `index.pb` falhar, há log de fallback antes de tentar o índice configurado. O trecho enviado não contém uma linha `index_v2 unusable`, mas como é parcial não permite concluir se o ponteiro não foi descoberto ou se houve fallback omitido. Investigar instrumentação da descoberta/fallback e compatibilidade atual; não trocar o URL configurado do usuário automaticamente.

### Consultas GraphQL e capas

- O access log contém POSTs GraphQL HTTP 200, incluindo ~24,184 s às 03:44:05 e ~23,135 s às 03:44:54, além de ~3,919 s às 03:44:02. O access log não informa a operação GraphQL, e o trecho não traz métricas campo/loader/SQL suficientes para atribuir essas durações à Library ou a outra operação.
- O Measurement JSON anterior continua mostrando Library primária ~36,4 s em média e operação Library ~37,4 s em média / ~60,3 s máximo; Popular primeira página ~85,6 s e parcial. Correlacionar com o Copy all integral. Não declarar que as duas respostas de ~24 s são Library sem evidência.
- O `cover_candidate_perf` de `media_id=87`, `media.cover_path`, levou 270 ms e falhou; depois o sandbox registrou desafio Cloudflare no host `cdn1.love4awalk.xyz` e tentativa via FlareSolverr. Isso pode afetar aquela capa, mas isoladamente não explica as demoras gerais.

### Source Health — relatório recebido

- Foram identificadas 41 linhas `INTERNAL` no relatório colado: Comic Fury 14 variantes; Kagane 18; OniSaga 8; ToonLivre 1. As demais entradas mostradas responderam, incluindo várias com `Responding · 0 results`.
- `Responding · 0 results` é resposta bem-sucedida vazia, não falha e não é motivo para desinstalar.
- Health Check usa todas as variantes instaladas e habilitadas (`installed && enabled`) e no máximo dois workers. Para cada variante chama `latestUpdates(id, 1)` se `supportsLatest` for true; caso contrário chama `popularManga(id, 1)`. Não testa todos os métodos da extensão (busca, detalhes, capítulos, imagens etc.).
- As variantes expandidas por `InstalledExtensions` compartilham o packageName/artefato base; IDs GraphQL individuais identificam combinações de extensão e sourceId. Não interpretar os 494 itens como 494 pacotes/JARs independentes.
- O pool normal de Search/Popular é outro fluxo: usa `enabledExtensionLangs`, `disabledSearchSourceIds` e `disabledPopularSourceIds`. `all` é uma variante multilíngue independente, não wildcard. Defaults de código são `[all, en, pt-br]`, mas a configuração efetiva do usuário não foi lida; portanto não afirmar quantas variantes participam de uma pesquisa concreta.
- A marca `INTERNAL` é um erro genérico não classificado, não prova que o site esteja morto. O sandbox Kotlin grava causa compacta e frames em `extension call failed: ... @ ...`; como o trecho acaba antes do Health Check, falta justamente o log que distingue exceção da extensão, bug do sandbox, DNS/rede ou endpoint/parsing.

### Recomendação de remoção — não desinstalar em massa

- Não remover nenhum pacote apenas porque alguma variante retornou zero resultados. O estado `Responding` significa que o método de listagem respondeu.
- Comic Fury: 14 variantes com erro, mas o relatório não fornece causa. Manter se for usado; testar uma variante individual e verificar o log antes de decidir.
- Kagane: 18 variantes com erro, maior grupo. Há histórico upstream de troca de domínio e falhas/alterações de backend (https://github.com/keiyoushi/extensions-source/issues/19936); é o primeiro candidato a desinstalar **somente se não for utilizado** e continuar falhando depois de conferir o log. Não confundir histórico de instabilidade com prova de que a versão local esteja permanentemente morta.
- OniSaga: 8 variantes com erro, sem causa fornecida no Health. Manter se for utilizado; não há evidência suficiente para removê-lo agora.
- ToonLivre: 1 variante PT-BR com erro. A fonte teve instabilidade relacionada a redirecionamento/CAPTCHA em 2026 e foi restaurada upstream em novembro (https://github.com/keiyoushi/extensions-source/issues/20333). Manter se for usada; se não tiver utilidade, pode ser removida como limpeza opcional.
- Nenhuma das quatro linhas com erro mostrou o badge `linked works` no trecho colado. Como o painel só exibe o badge quando a contagem por pacote é maior que zero, isso sugere que não há obras vinculadas conhecidas a esses pacotes na contagem exibida; confirmar com a tela da Biblioteca antes de remover, pois a contagem pode ainda não ter carregado.
- Uninstall no Tsunagu marca a extensão como `installed=false`, limpa `jar_path`/versão instalada e remove os artefatos JAR/APK/JS em cache. A consulta de uninstall não apaga linhas da Biblioteca nem `media_sources`; mesmo assim, títulos vinculados ficarão sem aquela fonte disponível até reinstalação. Não executar uninstall sem escolha explícita do usuário.

### Próxima sequência

1. Não pedir novamente o Copy all integral/continuação da sessão antiga; o usuário já informou que esse é o material disponível. Não pedir Measurement JSON nem Health Check novamente.
2. A causa específica dos 41 erros `INTERNAL` não pode ser recuperada do trecho fornecido, pois as linhas Kotlin do intervalo do Health Check não estão nele. Manter a conclusão como indeterminada, sem atribuir culpa definitiva às extensões.
3. A instrumentação de descoberta `repo.json/index_v2` foi implementada no Tsunagu no commit `725417b`; conferir o CI e, em uma próxima execução normal, ler a nova linha de diagnóstico. A URL configurada do usuário não foi alterada automaticamente.
4. Correlacionar operações lentas Library/Popular com métricas GraphQL/SQL quando houver uma nova captura; não misturar POSTs sem nome de operação. A query leve de Extensões já foi implementada; ainda falta medir no Windows.
5. Não gerar Setup #19 até existir conjunto relevante de correções, CI verde e medição comparável.


## 35. Correções incrementais de responsividade e diagnósticos (21/12/2026)

### Tsunagu — descoberta de índice v2 com motivo explícito

- Commit: `725417b4057652b1b278efbdb071eec52b71bf7d` (`fix(repository): report index v2 discovery failures`).
- `indexV2URL` agora retorna erro contextual quando não consegue buscar `repo.json`, recebe HTTP diferente de 200, não consegue decodificar JSON ou não encontra `index_v2`. Cancelamento de contexto continua sendo propagado.
- `FetchIndexContext` registra `index_v2 discovery failed (...); using the index as given` e preserva o fallback para o índice configurado. Se o próprio `index.pb` falhar, a mensagem de fallback já existente continua ativa. Nenhuma URL ou configuração persistida do usuário é modificada automaticamente.
- Testes acrescentados: HTTP 503, JSON inválido, campo `index_v2` ausente e fallback bem-sucedido para o índice legado.
- CI run `50753909234`: completed/success; backend build/vet/test, cross-compile e sandbox Gradle terminaram com success.

### Moku — barras de rolagem visíveis

- Commit: `9be22c4952c87441a75c7a0620b80849519bcfda` (`fix(ui): make scrollbars visible across views`).
- A regra global em `src/app.css` tornava thumb e track totalmente transparentes. A Biblioteca aparecia corretamente porque `LibraryGrid.svelte` sobrescrevia a regra local.
- O padrão global agora usa a mesma paleta da Biblioteca: thumb em `var(--text-faint)`, track em `var(--bg-raised)`, 10 px e hover em `var(--text-secondary)`. Isso alcança os contêineres com overflow das telas de busca, Popular, extensões e tags sem remendos por componente.
- CI run `50754152481`: completed/success, incluindo Svelte/TypeScript, i18n, unit tests e build de produção.

### Moku — Popular sem barreira sequencial de grupos de quatro

- Commits: `8972f20a8142bff57bc88690ebaedaa3586fc34d` (fan-out compartilhado + helper/teste) e `30a6e323f70472e31d98e520c75af2bbb6b6d709` (import explícito do helper).
- Antes, cada lote de até 20 fontes era dividido em grupos sequenciais de quatro; o próximo grupo só começava quando todas as fontes do grupo atual terminavam. Uma fonte lenta podia deixar trabalhadores ociosos e atrasar o início das demais.
- Agora um único `runConcurrent(batch, ...)` mantém o limite existente de quatro workers e distribui o lote todo. Cada fonte concluída registra o checkpoint e pode revelar um primeiro resultado sem esperar a fonte mais lenta. Quando o lote termina, os resultados restantes são unidos em round-robin. Limite de concorrência, paginação por fonte, deduplicação e checkpoints de retomada foram preservados.
- Helper puro `interleavePopularFirstResults` + teste de progressividade/fairness adicionados. CI run `50754822930` completou com success no HEAD funcional `30a6e32`. O run anterior `50754789828` no commit intermediário foi cancelado quando o novo commit foi enviado; não é falha funcional.

### Estado e limites

- Branches de desenvolvimento continuam em `work/windows-desktop`; nenhuma alteração foi feita em `main` ou upstreams.
- Tsunagu PR #1 permanece aberta como draft, base `main`, sem merge.
- Nenhum Setup foi gerado; nenhum banco, biblioteca original, fonte instalada ou dado do usuário foi modificado.
- O log fornecido da sessão de Source Health termina antes das chamadas de Health. O usuário indicou que não tem outro trecho dessa sessão; não solicitar novamente o mesmo log. A causa raiz dos 41 erros `INTERNAL` continua indeterminada, sem justificativa para remover automaticamente pacotes.
- Ainda falta validação manual integrada no Windows das barras de rolagem e da experiência Popular, bem como nova medição comparável de `browse.popular.first_page`, primeira resposta útil e Library. A melhoria de concorrência é uma correção de scheduling sustentada pelo código e baseline; não declarar um ganho numérico antes da próxima medição.

### Próxima sequência

1. CI runs `50753909234` (Tsunagu) e `50754822930` (Moku) completaram com success, incluindo backend build/vet/test, cross-compile, Gradle, Svelte/TypeScript, i18n, testes e build de produção.
2. Fazer o próximo ciclo integrado de teste no Windows sem gerar Setup prematuramente; comparar Popular com a sessão de baseline, incluindo primeira resposta útil e conclusão do lote.
3. Conferir visualmente as barras de rolagem em Search/Popular, busca por fonte, Tags, Extensões, Downloads e Recent; verificar que a Biblioteca mantém o aspecto atual.
4. Continuar o gargalo Library primário com o profiling já presente (SQL, loaders, waits SQLite) quando houver nova captura disponível; não exigir outro arquivo da sessão anterior.
5. Não gerar Setup #19 até existir um conjunto integrado de correções relevantes, CI completo verde e medição comparável.

## 36. Biblioteca — reduzir leituras seriais de caminhos de download (21/12/2026)

### Diagnóstico de código

- A listagem GraphQL da Biblioteca inclui downloadFolderPath porque o menu de contexto usa esse caminho para a ação Abrir no gerenciador de arquivos. O campo não pode ser removido sem preservar um caminho alternativo para essa ação.
- O DataLoader DownloadFolderPathByMedia executava três queries sequenciais por lote: localizar um caminho de página de mangá; localizar conteúdo de novel; localizar stream de anime. Cada uma fazia uma janela/ordenação própria por título.
- A semântica observada no código anterior foi preservada: mangá tem precedência sobre novel, que tem precedência sobre anime; dentro de mangá, escolhe chapter ID e page number menores; novel/anime escolhem chapter ID menor. A transformação do caminho para a pasta continua diferente para páginas de mangá (incluindo ZIP) e arquivos de novel/anime.
- Não foi recebido um perfil novo que prove que esse loader é o principal responsável pelos ~37 s da Biblioteca. É uma redução de trabalho SQL conhecido e desnecessariamente serial, não a correção comprovada do gargalo total.

### Implementação no Tsunagu

- Commit funcional: 0fc7d97c242dc506a9a4eaba99171f8cf4ff9fe1 (perf(library): combine downloaded path lookups).
- Novo SQLC query AnyDownloadedPathByMediaIDs une os três tipos de conteúdo numa única consulta com CTE/UNION ALL e escolhe o caminho prioritário por título.
- O loader agora faz uma chamada SQL e emite um único evento graphql_loader_perf loader=DownloadFolderPath, em vez de três eventos separados para Manga/Novel/Anime.
- Nenhum campo GraphQL ou ação da interface foi removido. Não houve migração, alteração de tabela, escrita ou exclusão de dados.
- Teste de integração novo cobre os três formatos, prioridade manga > novel > anime, escolha do caminho de mangá por capítulo/página, itens sem download e IDs inexistentes.

### Validação

- Push CI run 50756440879 e PR CI run 50756448464 estão associados ao HEAD 0fc7d97c242dc506a9a4eaba99171f8cf4ff9fe1.
- Push CI run `50756440879` e PR CI run `50756448464`, ambos concluídos com `success` no commit `0fc7d97c242dc506a9a4eaba99171f8cf4ff9fe1`: backend build/vet/test, cross-compile e sandbox `gradle test` passaram.
- Não há medição antes/depois no Windows. O benefício mensurável neste commit é a redução de três consultas sequenciais a uma única consulta para esse campo; não extrapolar isso como aceleração de 3x nem afirmar que a Biblioteca inteira já está rápida.

### Próximos passos

1. Concluir/inspecionar os dois workflows 50756440879 (push) e 50756448464 (PR); corrigir falhas reais antes de marcar a mudança como aprovada.
2. Não gerar Setup #19 por causa desta alteração isolada.
3. Na próxima sessão Windows relevante, comparar graphql_loader_perf loader=DownloadFolderPath, library_sql_perf (count/id_page/hydrate), demais loaders e library.load.primary em condições frias e quentes.
4. Continuar a causa da latência total da Biblioteca a partir desses perfis; não alterar count, paginação, ordenação ou campos usados pela UI sem evidência específica.


## 37. Fontes PT-BR de novel e remoção de anime do escopo (21/12/2026)

### Preferência de uso do usuário
- O uso principal do Moku é leitura de mangá, manhwa, HQ e comics.
- O usuário não usa e não pretende usar o player de anime; pediu para retirar anime do fork pessoal.
- Novels devem permanecer: o usuário encontrou opções em português e quer testá-las. Não remover o leitor de novels.
- Qualquer retirada de anime deve ser feita como mudança separada, auditando interface, leitor, descoberta/instalação de extensões e backend. Preservar compatibilidade com dados antigos/sincronização quando isso evitar quebra ou perda de dados; não fazer migração destrutiva.

### Pesquisa de repositórios e idiomas
- Repositório de mangá usado pelo usuário: `https://raw.githubusercontent.com/keiyoushi/extensions/repo/index.json`.
- Inspeção do índice em 21/12/2026: 1.737 pacotes, todos classificados pelo formato/prefixo como extensões do ecossistema Mihon/Tachiyomi; 165 pacotes incluem 166 fontes com idioma `pt-BR`. Não é um repositório de plugins LNReader nem inclui pacotes de novel.
- O README anterior documentava compatibilidade Mihon/Tachiyomi, Aniyomi e LNReader; o commit de desativação descrito na seção 38 remove Aniyomi da experiência suportada do fork.
- Catálogo oficial LNReader publicado em `https://raw.githubusercontent.com/LNReader/lnreader-plugins/plugins/v3.0.0/.dist/plugins.min.json`; página pública informa 389 plugins/17 idiomas e que LNReader mantém um único repositório oficial. O parser Tsunagu já reconhece o manifesto de novels no formato id/url e classifica estas entradas como `novel`.
- Manifesto analisado em 21/12/2026: 7 plugins com rótulo de idioma `Português`; um é o plugin de anime `Anime Center BR` e seis são fontes de novel:
  - BL Novels — `https://blnovels.com`
  - Blog do Amon Novels — `https://www.blogdoamonnovels.com`
  - Central Novel — `https://centralnovel.com/`
  - Illusia — `https://illusia.com.br`
  - Novel Mania — `https://novelmania.com.br`
  - Tsundoku Traduções — `https://tsundoku.com.br`
- Sinais de atividade recente encontrados: Blog do Amon publicou capítulos em 20/12/2026; Illusia exibia lançamentos do dia e da semana; Tsundoku listava uma atualização de novel de cerca de três semanas antes.
- BL Novels exibe aviso pedindo leitura no próprio site e evitando aplicativos/agregadores de terceiros; não recomendar como primeira opção para uso pelo Moku sem respeitar esse aviso.
- Central Novel e Novel Mania estão no manifesto, mas não foi possível confirmar o funcionamento de seus sites durante a pesquisa; exigir teste real antes de considerá-los fontes funcionais.
- Pedido de plugin para Novels BR (#1570, criado em 15/03/2025) ainda estava aberto e a fonte não aparece no manifesto oficial; não listar como extensão já disponível.
- Nenhum repositório LNReader não oficial foi validado como confiável/necessário; preferir o oficial.

### Como testar
1. Manter Keiyoushi para as extensões de quadrinhos; adicionar separadamente o manifesto oficial LNReader em Extensões → Gerenciar repositórios.
2. Filtrar o tipo de conteúdo em `Novels`, atualizar o catálogo e testar primeiro Blog do Amon, Illusia e Tsundoku Traduções, uma fonte por vez.
3. Registrar incompatibilidades concretas do bridge LNReader/Tsunagu; nem todo plugin LNReader é garantido por apenas estar no catálogo.
4. A decisão de remover anime da experiência de usuário foi implementada parcialmente na seção 38; manter compatibilidade de dados/backend como descrito ali e não apagar suporte legado.


## 38. Anime fora da experiência do Moku; novel mantida para teste (21/12/2026)

### Alterações de código no fork Moku
- Commit `a3e00df5145cc22eb70d38e79727471a561fdfe0`: remove anime da lista de tipos de conteúdo visível nas Extensões, oculta extensões/variantes anime no gerenciador, exclui seus registros do resumo de Source Health e remove a divulgação de suporte a Aniyomi no README.
- Commit `5e2557a59890355a77537e0d1ebfc3ae07ca4ecf`: remove AnimePlayer do MediaViewer, retira a aba Player das configurações e esconde fontes anime da navegação de busca. Para títulos legados ANIME, MediaViewer mostra mensagem explicando que reprodução anime não está incluída nesta build; não encaminhar esse conteúdo indevidamente para MangaReader.
- Commit `2f68e017c6172f2c4712adb2facbdeb8fbdf134c`: correção de compatibilidade; mantém `ANIME` em ContentTypeFilter como valor de dados legado para Sidebar/types, mas remove a opção da sidebar. O filtro antigo `ANIME` é normalizado para `all` ao carregar as configurações.
- O README agora descreve Moku como leitor de manga e novel e documenta Mihon/Tachiyomi + LNReader, sem player/Anniyomi de anime.
- Os arquivos AnimePlayer, helpers/state de anime e PlayerSettings ainda permanecem no repositório sem serem expostos/importados no fluxo da aplicação. Esta é uma desativação da experiência do usuário, não remoção total de código morto.
- Tsunagu backend, enum GraphQL, tabelas, migrations, conteúdo legado, sincronização e dados não foram alterados ou excluídos. Preservar compatibilidade antiga e evitar migração destrutiva.

### CI / validação
- Primeira execução do HEAD `5e2557a59890355a77537e0d1ebfc3ae07ca4ecf`, run `50759648296`, falhou em Svelte/TypeScript porque ContentTypeFilter havia sido estreitado e `Sidebar.svelte` ainda tinha o literal ANIME. Não foi falha de runtime do leitor.
- Correção aplicada no commit `2f68e017c6172f2c4712adb2facbdeb8fbdf134c`: manter literal no tipo de compatibilidade e retirar controle/icon Anime da Sidebar.
- CI push run `50760025121` para o HEAD corrigido estava em execução; confirmar conclusão de diagnostics, translation checks, unit tests e production build antes de declarar verde.
- Nenhum Setup foi gerado. Fazer limpeza de arquivos mortos só após confirmar que nada é referenciado e manter isso separado; não apagar preferências ou dados.

### Decisão de escopo
- Prioridade: manga, manhwa, HQ e comics.
- Manter novels; usuário vai testar o manifesto oficial LNReader e as fontes portuguesas listadas acima.
- Anime não será uma funcionalidade da experiência do fork.

## 39. Falha de descoberta das fontes LNReader em Português (21/12/2026)

### Sintoma relatado
- O usuário adicionou o manifesto oficial LNReader e instalou BL Novels, Blog do Amon Novels, Illusia e Tsundoku Traduções. Na navegação Novel apareciam zero fontes para o idioma, Popular Now vazio e a busca global não encontrava obras.
- O texto `responding 0 results` do painel Source Health não significava que uma busca por título havia sido executada: a verificação chama `latestUpdates` ou `popularManga` (que o bridge roteia para `popularNovels` em plugins LNReader), e apenas registra a contagem da listagem Popular/Latest. Isso não valida `searchNovels`.

### Causa confirmada e correções
- Os manifestos LNReader anunciam as fontes portuguesas com `lang: "Português"`. O Moku antes apenas normalizava formato (`pt_BR`/`pt-BR`) e não reconhecia o nome do idioma; `canonicalLang("Português")` virava `português`.
- O filtro global de fontes no Moku aceita apenas `all`, `en` e `pt-br`. Portanto as fontes LNReader eram removidas antes de aparecerem em Search/Source, mesmo que instaladas.
- Moku commit `886205a9a90125042196b8919ce47d4db1cdcfaa`: `canonicalLang` reconhece `Português` e `portugues` como `pt-br`; teste de regressão em `sourceParticipation.test.ts` confirma os dois aliases.
- Tsunagu commit `d95ad7bc38709a35bc4dfc95daae0df67e543e4e`: parser de entradas LNReader passa `lang` por `normalizeLang`, e o mapa do idioma `português` retorna `pt-br`. Teste Go garante Português → pt-br e preserva English → en e o tipo Novel.
- Foi avaliada uma tentativa de definir `SANDBOX_ENABLE_NOVEL` no launcher Rust do Moku, mas removida no commit Moku 886205a: o Tsunagu Go controla o processo JVM por `SupervisedConfig.NovelEnabled` (configuração `novel_enabled`); a variável de ambiente do launcher é substituída antes de iniciar o Java. O valor padrão do config Go é `true`. Não registrar essa variável como correção.
- Os quatro plugins instalados no teste do usuário implementam `popularNovels`, `searchNovels`, `parseNovel` e `parseChapter` no script JS. Isso confirma que possuem as entradas de API esperadas pelo bridge, mas ainda não prova conectividade real nem resultados de pesquisa dentro do aplicativo.

### Validação e próximos passos
- CI Moku run `50762496204` terminou `success`. Tsunagu push `50762075631` e PR `50762081670` também terminaram `success`, incluindo `gradle test`, `build / vet / test` e `cross-compile`; os testes pendentes foram reconsultados em 21/12/2026 e todos estão concluídos com sucesso.
- Ainda falta teste integrado no Windows do usuário após a build com os commits. Não afirmar que busca de novels está funcionando end-to-end até testar Popular, busca por título, abertura de detalhes e leitura de capítulo em pelo menos uma fonte.
- Após build aprovada, reiniciar Moku, abrir a navegação Novel e confirmar se as fontes aparecem em PT-BR. Testar Blog do Amon, Illusia ou Tsundoku individualmente. Se continuar zero fontes, conferir o valor efetivo de `novel_enabled` no servidor (o padrão do código é `true`) e logs do sandbox; não remover novels antes desse teste.
- Não mudar dados ou desinstalar plugins existentes. Keiyoushi continua sendo o catálogo de quadrinhos; LNReader fica separado para novels. Anime permanece fora da experiência do fork.

## 40. Revisão do caminho de pesquisa de novels e validação CI (21/12/2026)

### Caminho de busca confirmado
- KeywordTab cria uma linha por fonte visível e chama `tsunagu.search(source.id, query, 1, ...)` para cada uma. Search.svelte monta allSources a partir de InstalledExtensions, normaliza idioma e aplica o contentTypeFilter; depois da correção de `canonicalLang`, `Português`/`portugues` vira `pt-br`, que é permitido pelo filtro global.
- Tsunagu GraphQL `Search` resolve a extensão e chama `Client.Search`; o sandbox ExtensionServiceImpl despacha por tipo e, para `NovelPlugin`, executa `source.searchNovels(query, page)`. Popular chama `popularNovels`; detalhes chamam `parseNovel`; capítulos chamam `parseNovel` para montar a lista e `parseChapter` para o conteúdo.
- Source Health usa `latestUpdates` quando supportsLatest é verdadeiro e Popular nos outros casos. Para NovelPlugin, supportsLatest é falso e o sandbox implementa Popular via `popularNovels`. Por isso `responding 0 results` quer dizer que a listagem Popular devolveu uma lista vazia; não testa nem invalida `searchNovels`.
- Não foi encontrado segundo filtro no caminho global de pesquisa que exclua Novel depois de aplicar a correção do idioma.

### Verificação dos sites em 21/12/2026
- Blog do Amon respondeu na navegação web; a página mostrava capítulos publicados em 20/12/2026 e 18/12/2026. Isso confirma atividade no site, não uma pesquisa end-to-end do plugin. Fonte: https://www.blogdoamonnovels.com/.
- Tsundoku respondeu na navegação web e mostrou catálogo de novels incluindo Mushoku Tensei; a consulta de pesquisa com query string não pôde ser verificada pela ferramenta. Fonte: https://tsundoku.com.br/.
- BL Novels respondeu, mas sua página inicial pede expressamente leitura no site oficial e evita apps de terceiros/agregadores. Não usar como fonte principal de teste sem respeitar esse aviso. Fonte: https://blnovels.com/.
- Illusia não abriu na ferramenta web. Isso não prova indisponibilidade no navegador do usuário; é inconclusivo.

### CI após a correção
- Moku run `50762496204` terminou `success`: diagnósticos Svelte/TypeScript, checagem de traduções, unit tests e build frontend de produção passaram.
- Tsunagu push `50762075631` e PR `50762081670` terminaram `success`: sandbox `gradle test`, backend `build / vet / test` e step `cross-compile` passaram nos dois workflows. A checagem atual dos jobs/steps confirmou `completed/success` em todos; a antiga indicação `in_progress` era apenas o estado observado antes da conclusão.
- PR Tsunagu #1 permanece aberto/draft, base `main`, head `work/windows-desktop`; não fazer merge.
- O workflow `.github/workflows/windows-test-build.yml` foi atualizado no commit Moku `73dfed06f39d3af6e9e158e96fabfcaa8f52ffa0`: o build de teste compila Tsunagu do commit validado `d95ad7bc38709a35bc4dfc95daae0df67e543e4e`, em vez do pin antigo `7ba1490`. Windows Test Installer run `50764730418` terminou `success` (job e todas as 23 etapas); Moku Desktop Validation run `50764730463` também terminou `success`. Artifact `17423107506` (`Moku-Test-Windows-x64-73dfed06f39d3af6e9e158e96fabfcaa8f52ffa0`) contém apenas `Moku Test_0.16.0_x64-setup.exe` (124.933.250 bytes), SHA-256 `288fad6a44d291ca5f96c3bc8f8875ae04e4f94092f9eed749dd4f141fc54db1`; expira em 04/01/2027 09:10 UTC. O ZIP do GitHub é somente transporte; entregar o `.exe`, não o ZIP.
- O build de teste está isolado: `MOKU_TEST_BUILD=1` é aplicado durante a compilação e `tauri.windows.conf.json` define `productName: Moku Test` e `identifier: io.github.MokuProject.Moku.Test`, distinto do identificador normal `io.github.MokuProject.Moku`. O código `tsunagu_data_dir` em `src-tauri/src/backend.rs` usa `app_config_dir()` quando `MOKU_TEST_BUILD` está definido, separando também o banco do backend do `%APPDATA%\\Tsunagu` compartilhado pela instalação normal.

## 41. Moku Test: Tsunagu não sinaliza Ready na primeira inicialização (21/12/2026)

### Sintoma observado pelo usuário
- Na primeira inicialização do Moku Test 0.16.0, o backend Go registra o cabeçalho `Tsunagu dev (unknown) starting` e os caminhos de working directory, data directory e `tsunagu.toml`, mas o log fornecido termina sem `TSUNAGU_READY`, sem mensagem de erro e sem o log final `tsunagu listening`.
- O processo já foi executado: essas linhas são emitidas dentro de `main()` depois de `setupFileLog` e no início de `server.Start`. Isso não indica falha ao localizar o executável.
- O launcher Rust do Moku espera a linha `TSUNAGU_READY` por apenas 20 segundos (`READY_TIMEOUT_SECS`) e depois encerra o processo que ainda não respondeu.
- Em uma segunda execução (PID `6088`, início em 06:52:24.201), o log avançou: em 06:52:41.027 há operação SQLite `ClaimNextQueuedDownload` concluída (`empty`, 113 ms); em 06:52:41.129 o Moku Sync anuncia a porta `6008`; em 06:52:43.414 `project_pending` termina com sucesso em 122 ms. Isso comprova que a execução entrou em tarefas do servidor quase 19,2s depois do start e vai além do ponto observado no primeiro trecho. Ainda não foi fornecido o log posterior que confirme `TSUNAGU_READY`/porta HTTP `6007`; o trecho reforça a hipótese de que o limite de 20s era muito apertado.

### Hipótese técnica principal
- O Moku Test usa um identificador Tauri e diretório de dados separados; na primeira abertura, o banco SQLite ainda não existe e o Tsunagu precisa aplicar o conjunto completo de migrações antes de retornar de `server.Start` e emitir `TSUNAGU_READY`.
- Em disco lento/HDD ou com inspeção antivírus, esse cold start pode exceder os 20 segundos. O segundo PID chegou a executar operações de servidor em cerca de 19s, muito perto do deadline antigo. Isso torna a hipótese mais forte, mas ainda não confirma se o servidor ultrapassou o timeout nem se chegou a `TSUNAGU_READY`.

### Correções e instrumentação em andamento
- Moku commit `548dd92e928bfe083657470e4a175b12af1b7558` aumenta `READY_TIMEOUT_SECS` de 20 para 120 segundos para permitir o primeiro boot em discos lentos.
- Tsunagu commits `4de3b299f582532978571a9576227b3071987539` e `4c4631665083db1eb806db9b0fa34c9443a9fe49` adicionam logs de início/fim por migração e marcadores das fases de bind do listener, restore, abertura do banco, sincronização de configurações, Moku Sync e listagem de extensões.
- Workflow Windows Moku pinado em `4c4631665083db1eb806db9b0fa34c9443a9fe49` para incluir a instrumentação. Tsunagu push run `50774945239` e PR run `50774948521` terminaram `completed/success`. Moku Windows Test Installer run `50774983596` também terminou `completed/success` (todas as etapas, incluindo Compile Tsunagu, build isolado e upload do instalador); artifact `17426438471`, nome `Moku-Test-Windows-x64-7ee33d8ee942d7c15ea921159033405aed2bce7c`, expira em 04/01/2027 10:06:35 UTC. O pacote é apenas o artefato da build diagnóstica; não redistribuir outra build enquanto as regressões P0 de leitor/capas estiverem abertas.

### Próximo diagnóstico
- Aguardar CI e novo instalador Moku Test. O trecho adicional enviado mostra o PID 6088 alcançando Moku Sync/porta 6008 e `project_pending` em ~19s; isso reforça o timeout de 20s, mas ainda falta confirmar `TSUNAGU_READY`/HTTP 6007. No novo primeiro start, verificar `tsunagu.log` e identificar o último marcador `startup:` ou `database:` dentro da janela de 120 segundos.
- Se o log continuar parando, verificar se o PID do servidor ainda existe e se há listener na porta 6007. Processo vivo por mais de 120s indicaria bloqueio dentro da fase registrada; processo encerrado com mensagem de timeout indicaria cold start demorado; erro posterior deverá aparecer no log.
- Não remover, sobrescrever ou migrar dados da instalação normal. Moku Test continua usando diretório e banco independentes.

## 42. Regressões graves após a build com descoberta de novels (21/12/2026)

### Resultado positivo confirmado pelo usuário
- Após a build com a correção de idioma LNReader, as fontes/obras de novels passaram a aparecer/carregar no Moku Test. Isso confirma avanço na descoberta do catálogo no ambiente do usuário, mas não valida todas as rotas de busca, detalhes e leitura.

### Regressões reportadas na mesma sessão
- P0 — capas trocadas: obras na biblioteca exibem capas pertencentes a outras obras ou diferentes da capa original. Algumas capas parecem ter sido alteradas/substituídas após a atualização. Tratar como possível corrupção de associação/override/cache, mas a causa ainda não foi identificada. Não limpar nem reescrever preferências, URLs, metadados ou dados de capa; preservar o estado para diagnóstico.
- P0 — leitor inutilizável: capítulos avançam/são pulados indevidamente; abrir o capítulo 1 pode carregar conteúdo de outros capítulos; páginas não carregam ou aparecem fora de ordem/misturadas. O usuário descreve o leitor como totalmente desorganizado. É regressão funcional crítica, não apenas lentidão.
- P1 — Popular Right Now: ainda carrega resultados/cartões/capas um por um, com demora acentuada, apesar do worker pool e da publicação progressiva implementados anteriormente. Medir separadamente tempo para primeira resposta, primeiro item, primeira capa e preenchimento da área visível; não assumir que a mudança de concorrência resolveu o problema.
- P1 — ficha da obra: ao abrir uma obra, status, capítulos e demais informações demoram a aparecer.
- Biblioteca: há percepção de melhora parcial na primeira carga das capas, mas a correção de velocidade não compensa as capas erradas.

### Requisitos funcionais adicionais reiterados
- Membership de biblioteca: ao mostrar/abrir uma obra que já está salva, informar claramente que ela já está na biblioteca e em quais pastas. A ação sobre uma membership existente deve pedir confirmação explícita para remover; ações devem oferecer Remover/Sim e Cancelar/Não. Cancelar mantém tudo intacto. Deve ser possível adicionar a obra a outra pasta sem criar duplicatas.
- Escolha de capa por busca global: ampliar o editor de capa para permitir pesquisar uma obra usando o mesmo fluxo/escopo da pesquisa global ou migração, visualizar resultados e selecionar a capa de qualquer resultado como override da obra atual. Copiar somente a URL/imagem escolhida; não migrar a identidade, fonte, capítulos ou metadados da obra. A alteração deve ser explícita e confirmada.
- Auditoria do backlog: revisar as solicitações antigas preservadas em USER_FEEDBACK_AND_REMEDIATION_ARCHIVE_2026-12-20.md e marcar cada uma como implementada, parcial, pendente ou não validada no runtime. Não assumir que estar documentada significa já estar presente na build.

### Inspeção inicial do código — sem causa confirmada
- CoverPickerPanel.svelte atualmente monta candidatos da capa original, de títulos já presentes na biblioteca (IDs vinculados e aproximação fuzzy), além de candidatos da fonte/AniList. Não há, nesse painel, uma busca global por outra obra; o recurso pedido acima ainda precisa ser implementado.
- NovelReader.svelte faz carregamento contínuo de segmentos próximos ao fim do conteúdo e sincroniza o capítulo ativo ao rolar. Esse caminho deve ser auditado junto ao contrato parseChapter/IDs/ordem de capítulos do bridge LNReader; a leitura automática de próximos segmentos não prova, por si só, a causa do salto relatado.
- A correção LNReader de idioma em Moku/Tsunagu foi principalmente normalização de Português para pt-br; não há evidência até aqui de que ela tenha alterado o algoritmo do leitor de mangá ou escrito overrides de capa. Investigar a regressão através dos logs e dos diffs integrados, sem presumir causalidade temporal.

### Coleta e critérios antes de outra build
- Solicitar Session Performance/diagnostic JSON e Backend Log da mesma sessão, após reproduzir Popular, abrir uma ficha e tentar abrir/ler um capítulo problemático. Os dois arquivos são complementares.
- Registrar fonte, título/obra, tipo de conteúdo (MANGA/NOVEL), capítulo selecionado e sequência observada. Se possível, anexar um vídeo curto da reprodução do salto e capturas das capas incorretas; não alterar o estado da biblioteca antes da coleta.
- Não limpar caches, sobrescrever preferências de capa, refazer associações automaticamente, reinstalar ou apagar dados para tentar contornar o problema.
- Não gerar/distribuir outro Setup até localizar e corrigir o problema de identidade/ordem do leitor e a origem das capas trocadas, validar Popular/ficha com métricas e adicionar testes de regressão para navegação entre capítulos e associação de imagens.

## 43. Continuidade após o teste Moku Test c36e365 e melhorias de 21/12/2026

### Estado de runtime informado pelo usuário
- O candidato isolado `c36e3653981a843b0faabdbb3055d770efaa897c` foi testado manualmente: Biblioteca abriu normalmente; capas estavam associadas corretamente; o usuário conseguiu abrir e ler capítulos nas obras testadas. Uma obra isolada apresentou lentidão, não reproduzida nas demais.
- As regressões anteriores de leitor e capas **não foram reproduzidas nessa sessão**; manter em monitoramento, sem marcar como universalmente resolvidas.
- Popular Now permaneceu irregular: primeira fileira e parte da segunda carregaram, enquanto a terceira continuou ausente após espera. Não foi fornecido JSON de desempenho nem Backend Log da mesma sessão; sem nova medição comparável.

### Mudanças Moku depois do candidato c36e365
- `87f93c6f`: migração usa pesquisa global e idiomas selecionados; `a57c9809`: não oferece a própria fonte como destino da migração.
- `8e0986f9`: unifica o gerenciador de membership/pastas; `dac57967`: Cover Picker pesquisa fontes globais habilitadas e aplica somente a URL selecionada como override visual.
- `c8cee365`: heatmap anual compacto e opção de feed; `ed892d6`: exportação de relatório de saúde e feedback de pesquisa refinado.
- Moku Desktop Validation `50824810097`, `50825409709`, `50826225227`, `50826934143`, `50827658265` e `50828646634`: completed/success.

### Otimização atual do Popular
- Causa técnica do excesso de prioridade identificada no código: `Search.svelte` atribuía prioridade positiva aos primeiros 50 cards, e `Thumbnail.svelte` transforma qualquer prioridade positiva em `fetchpriority="high"`.
- Moku `d63c4868`: helper `popularCoverPriority` limita prioridade alta às primeiras oito capas; `ffa95cf8`: testes unitários cobrem o limite e índices inválidos; `7b61ea51`: grade Popular usa o helper. A quantidade de imagens e o cache permanecem inalterados. Ainda requer medição no Windows para comprovar benefício.

### Tsunagu e CI
- Tsunagu HEAD funcional `57f6e05042b8346fa93722be6f236acc7b9caf80`: totais agora contam cada registro de capítulo, inclusive scanlators com número repetido e extras sem número; unread continua agrupando leituras por número. Teste `TestChapterTotalsCountEveryRecordButUnreadStillGroupsByNumber` adicionado/atualizado.
- Tsunagu push CI `50825052126` e PR CI `50825065639`: completed/success; backend build/vet/test, cross-compile e sandbox Gradle verdes.
- Moku workflow Windows foi atualizado em `dff04b62fc9b24d299f962f73cbda327878d313a` para fixar Tsunagu em `57f6e050`, em vez de `3278274`.
- Moku Windows Test Installer run `50829998901` no commit `dff04b62`: estava **in_progress** na última consulta. Verificar run, todos os steps e artifact; não afirmar conclusão até confirmação.

### Próxima ordem de trabalho
1. Confirmar Actions do Moku no HEAD atual e confirmar o artifact do Windows Test Installer; não entregar o ZIP de transporte, apenas o `.exe` se o artifact tiver exatamente um instalador.
2. Obter do usuário nova medição integrada do Popular (cache frio/quente, primeira resposta, primeiro card/capa e preenchimento das fileiras), junto do Backend Log da mesma sessão.
3. Validar em runtime migração global, membership/pastas e escolha de capa, confirmando que esta última muda só o override.
4. Continuar observando leitor e capas sem limpar cache nem reescrever dados; nenhuma causa de corrupção deve ser presumida sem evidência.
5. Não gerar novas builds por ajustes pequenos isolados; qualquer futuro Setup deve corresponder a um conjunto relevante, com CI validado e diretório de dados de teste isolado.

### Registros de segurança
- Moku code HEAD observado antes desta atualização documental: `dff04b62fc9b24d299f962f73cbda327878d313a`. Tsunagu branch `work/windows-desktop` HEAD: `57f6e05042b8346fa93722be6f236acc7b9caf80`.
- A branch `work/windows-desktop` do Moku estava 701 commits ahead / 0 behind de `main`; Tsunagu estava 557 ahead / 0 behind. Não tocar em `main` ou upstream.
- Tsunagu PR #1 continua open/draft, base `main`, head `work/windows-desktop`; não mesclar.
- Esta mesma versão do arquivo deve ser gravada nos dois forks para manter o byte-for-byte parity.

## 44. Popular — reduzir bloqueio entre lotes de fontes (21/12/2026)

- Auditoria do `Search.svelte`: `SEARCH_BATCH=20`; `popular_fanOut` processava até três páginas sequenciais para esse grupo antes de iniciar o próximo lote. A publicação de cada resposta era progressiva, mas o avanço para as fontes seguintes aguardava a barreira de três páginas do lote atual.
- Moku commit `1c2af268abf5b344663d56d855ed66623fa9c861`: adiciona `POPULAR_SOURCE_BATCH_SIZE=8`; commit `ab1e6960319c1f7588859d9c38dea54965cb28c6`: Search usa a constante; commit `ee720c7a56e9d57be8aaab90cf191cafb019daeb`: teste da política. O pool permanece limitado a quatro workers; paginação independente, interleaving, deduplicação, checkpoint/resume, snapshot e cancelamento preservados. Reduz a espera de cada bloco e não descarta/aborta fontes lentas.
- A correção de lote é hipótese de melhoria de fairness/responsividade baseada na estrutura do código; o impacto precisa de validação empírica, comparando o mesmo pool de fontes em condições frias/quentes.

### CI e candidatos
- Moku Validation run `50831463763` no HEAD `ee720c7a`: in_progress na última consulta (início de dependências antes de Svelte/TS, traduções, testes e build). Runs dos commits intermediários `1c2af268` e `ab1e6960` foram cancelados pelo `cancel-in-progress` do workflow quando chegaram commits seguintes; isso não é falha de teste.
- Windows Test Installer run `50829998901` no commit Moku `dff04b62` usou Tsunagu `57f6e05`; na última consulta estava na etapa `Build isolated Windows desktop app`, sem artifact. Ele não inclui o novo comportamento de lote 8.
- Tsunagu CI run `50830349838` no HEAD documental `c706e505`: sandbox Gradle concluído success; backend build/vet/test concluídos e cross-compile em andamento.

### Continuação
1. Verificar CI Moku `50831463763` e Tsunagu `50830349838` até conclusão.
2. Verificar se Windows Test Installer `50829998901` termina e inspecionar o artifact; não afirmar que contém a alteração posterior `ee720c7a`.
3. Após CI verde, preparar build isolada nova para o HEAD atual apenas quando o conjunto de mudanças estiver validado.
4. No teste Windows, medir primeira resposta, primeiro card, primeiras oito capas, fileiras 1–3, fim da primeira rodada, frio/quente e fontes lentas. Necessário Session Performance JSON e Backend Log da mesma sessão.
5. Preservar leitor/capas em monitoramento; nunca limpar ou reescrever overrides, IDs, cache persistido ou dados originais para mascarar regressão.

### Estado das branches e limites
- Moku `work/windows-desktop` HEAD no início desta atualização: `ee720c7a56e9d57be8aaab90cf191cafb019daeb`; o plano e os diagnósticos foram atualizados depois desse código.
- Tsunagu `work/windows-desktop` HEAD: `c706e5058a77c72e4c296d0cabbb25a9beb16768`.
- Moku e Tsunagu `PROJECT_CONTEXT.md` devem ser gravados com o mesmo texto completo byte a byte; `main`, upstream e dados Suwayomi permanecem intocados.

## 45. Migração — inventário de capítulos dos candidatos visíveis (21/12/2026)

- Moku commit `99126966dba560d2eda29decffa190ada7a5f197`: `ChapterCompleteness` aceita `eager`; `KeywordTab` ativa isso quando `migrationMode` está ligado. Candidatos que entram no viewport pedem a contagem/inventário em background; candidatos fora da tela não disparam o request só por existir.
- O caminho reutiliza `loadChapterInventory`: chave por `(extensionId, sourceEntryId)`, cache TTL de 15 minutos, deduplicação por chave, máximo de três inventários ativos e apenas um background ativo. A prioridade interativa permanece acima dos requests especulativos.
- Moku commit `2101ee8d4d54335ed01755afef0f6496d1993782`: foco em um card cujo inventário background ainda está na fila adiciona um consumidor interativo da mesma chave e promove a tarefa, sem duplicar o fetch.
- Moku CI `50831750258` falhou no commit `99126966` com um erro Svelte/TypeScript: `observeUserInterest` esperava dois argumentos e o markup passava um. Moku `4039d33c5fd3a1d8685aeab267962265a5c8ad72` corrigiu o binding para `use:observeUserInterest={eager}`; Validation `50831934597` terminou **success** em diagnostics, traduções, testes e build.
- Moku commit `d50aa8ea9ac92cffb1b69560ec8e7e95f2c9e1ce`: `observeUserInterest` mantém o observer sincronizado quando o argumento muda e permite hover sustentado promover um request background em fila para prioridade interativa.
- Moku commit `03aa538f063504682da6ac1b2365fc60128f91b8`: adiciona teste `interactive interest promotes the same queued visible-card inventory`, verificando um único fetch compartilhado.

### Validação
- Moku Validation run `50832319201` no HEAD `03aa538f`: queued/in_progress na última consulta, ainda sem conclusão conhecida. As mudanças de `d50aa8ea` e `03aa538f` precisam estar cobertas por essa rodada ou por CI posterior verde.
- Tsunagu CI run `50830349838` no HEAD `c706e505`: **completed/success** nos jobs backend (build/vet/test e cross-compile) e sandbox Gradle.
- Windows Test Installer #26 run `50829998901` foi disparado no commit Moku antigo `dff04b62` e pin Tsunagu `57f6e05`; na última consulta estava em `Build isolated Windows desktop app`, sem artifact. Ele não contém os lotes Popular de oito fontes nem as melhorias de inventário visível para migração.

### Próxima validação manual
1. Testar o modo migração e confirmar que os contadores aparecem apenas para cards visíveis/próximos, sem solicitar todas as páginas de candidatos fora da tela.
2. Verificar que hover sustentado e foco promovem a mesma tarefa já enfileirada, sem duplicar chamadas; confirmar cache/deduplicação.
3. Confirmar que o fluxo de migração preserva ID da mídia original, fonte ativa, capítulos, progresso, histórico e dados de biblioteca; a contagem é apenas informativa.
4. Continuar medindo Popular após a redução dos lotes a oito fontes e as oito capas prioritárias; não declarar ganho sem Performance JSON e Backend Log correspondentes.

## 46. Continuidade — assinatura Svelte Action e build de teste #27 (21/12/2026)

- Moku Validation run `50832319201` (#612) falhou em Svelte/TypeScript porque o objeto de retorno da action usou `update(_node, nextLoadVisibleCard)`, enquanto o contrato da Svelte Action espera somente `update(nextLoadVisibleCard)`. Erro completo: retorno não atribuível a `__sveltets_2_SvelteActionReturnType`.
- Moku commit `3002a2624d8720a012627a1ace95fc4a1cb30255` corrige a assinatura de `update` removendo o argumento DOM extra.
- Moku run `50832641894` (#613) no commit `3002a26` foi cancelado automaticamente antes de executar, devido a um novo push concorrente. Não classificar como erro de código.
- Moku commit `38909d13b0d89e1dce07686ec43cfdfc52394358` atualiza o comentário do workflow Windows para iniciar novo candidato no HEAD atual. A alteração de workflow é documental; o build compila o Moku do evento/push e fixa Tsunagu em `57f6e050`.
- Moku Validation run `50832681540` (#614) no HEAD `38909d13`: em andamento; job ainda estava no setup/checkout na última consulta.
- Moku Windows Test Installer run `50832681517` (#27): em andamento; setup concluído e checkout Tsunagu em progresso na última consulta; nenhum artifact publicado ainda.
- Windows Test Installer run #26 `50829998901`, no Moku commit antigo `dff04b62`, ainda sem artifact. Não o apresentar como build com as mudanças posteriores.
- Tsunagu CI run `50830349838` (#648), commit `c706e505`, completed/success nos jobs backend e sandbox. O Tsunagu funcional incluído no build #27 permanece pinado no commit `57f6e050` que passou CI.

### Cobertura atual de Moku no branch
- Popular: commits `d63c4868`, `ffa95cf8`, `7b61ea51` limitam `fetchpriority=high` às primeiras oito capas; `1c2af268`, `ab1e6960`, `ee720c7a` reduzem os lotes de fontes de 20 para 8 mantendo quatro workers e checkpoints.
- Migração: commits `99126966`, `2101ee8d`, `4039d33c`, `d50aa8ea`, `03aa538f`, `3002a262` carregam inventário apenas para candidatos visíveis, promovem fila compartilhada em foco/hover e acompanham alterações de `eager`. O teste de promoção do mesmo inventário está adicionado; a última CI que o cobrirá ainda é #614.
- CI Moku `50831934597` (#610) passou após ligar `eager`; #612 detectou a assinatura incorreta de `update`; #613 cancelou antes de testar; #614 é a validação atual.

### Próxima tarefa exata
1. Acompanhar Moku Validation #614; corrigir qualquer erro real antes de build/entrega.
2. Acompanhar Windows Test Installer #27; quando terminar, listar artifact, confirmar que contém somente um Setup `.exe`, verificar SHA-256/assinatura e não entregar o ZIP de transporte como instalador.
3. Teste manual do Moku Test em diretório isolado: migração (contadores só quando visíveis, foco/hover promove sem fetch duplicado), Popular (lotes e prioridade de capa) e integridade da biblioteca/leitor/capas.
4. Coletar Session Performance JSON e Backend Log da mesma sessão integrada para medir primeira resposta, primeira capa e preenchimento das fileiras, identificando fontes lentas.

### Limites
- Moku e Tsunagu continuam apenas em `work/windows-desktop`; `main`, upstream e banco/dados originais do Suwayomi não foram alterados.
- Tsunagu PR #1 continua aberta/draft com base `main`, sem merge.
- As duas cópias deste arquivo devem permanecer byte a byte idênticas.

## 47. CI de código verde; instalador #27 em compilação (21/12/2026)

- Moku Desktop Validation run `50832681540` (#614), HEAD de código `38909d13b0d89e1dce07686ec43cfdfc52394358`: **completed/success**, 13/13 steps no job. Passaram Svelte/TypeScript diagnostics, tradução, testes unitários e production frontend build. Esta execução cobre `POPULAR_SOURCE_BATCH_SIZE=8`, prioridade alta das oito primeiras capas, inventário de capítulos em candidatos visíveis de migração, promoção por foco/hover e assinatura correta da Svelte Action.
- Windows Test Installer run `50832681517` (#27), mesmo commit Moku `38909d13`: **in_progress** na última consulta, etapa `Install Rust`, 4/18 steps concluídos; ainda sem artifact. Usa Tsunagu pin `57f6e05042b8346fa93722be6f236acc7b9caf80`.
- Tsunagu CI run `50830349838` (#648): **completed/success** nos jobs backend (build/vet/test e cross-compile) e sandbox Gradle.
- O run #26 continua sem artifact conhecido e aponta para o Moku antigo `dff04b62`; o candidato atual para testar as mudanças recentes é #27.

### Próximo passo exato
1. Verificar a conclusão do Windows Test Installer #27 e todos os steps.
2. Listar e inspecionar o artifact: deve conter exatamente um Setup `.exe` isolado `Moku Test`; verificar tamanho, SHA-256 e integridade do ZIP de transporte, sem entregar o ZIP ao usuário como instalador.
3. Quando o usuário testar, usar diretório de dados isolado; validar Popular, primeira/segunda/terceira fileira, prioridade das capas, contagem de capítulos na migração, foco/hover e promoção sem fetch duplicado.
4. Solicitar Session Performance JSON e Backend Log da mesma sessão integrada para medir tempos frios/quentes e identificar fontes lentas. Não declarar melhora percebida só pelo CI.

### Estado documental
- O plano ativo `USER_FEEDBACK_AND_REMEDIATION_PLAN.md` e `MOKU_TEST_DIAGNOSTICS_2026-12-21.md` foram atualizados com a conclusão do run #614 e estado do #27.
- Revalidar que os dois `PROJECT_CONTEXT.md` continuam byte a byte idênticos depois do espelhamento.

## 48. Build isolada #27 concluída e pronta para teste manual (21/12/2026)

- Moku Windows Test Installer run `50832681517` (#27): **completed/success**. Todos os passos do job foram concluídos, incluindo checkout dos forks, compilação Go do Tsunagu, geração do sandbox JAR do fork, verificação do runtime Java, build Tauri/NSIS e upload do artefato.
- Os logs do checkout confirmam que o Moku compilado é exatamente `38909d13b0d89e1dce07686ec43cfdfc52394358`; o backend/sandbox foi compilado a partir do Tsunagu pin `57f6e05042b8346fa93722be6f236acc7b9caf80`. Não assumir a revisão posterior do branch como código do instalador.
- Artifact ID `17452766627`, nome `Moku-Test-Windows-x64-38909d13b0d89e1dce07686ec43cfdfc52394358`, tamanho `124679127` bytes; SHA-256 do ZIP `5d111fa437642a900ec5d931e0be2fa86f9b9dea416989b8ae0edcea2a2eaedf`. O checksum local coincide com o digest publicado pelo GitHub.
- O ZIP foi inspecionado e contém exatamente um arquivo, `Moku Test_0.16.0_x64-setup.exe`, com `124943220` bytes. SHA-256 do Setup extraído: `21507cb9b3157b1c6164293059039b49ef1f326de57cf249ce6cfb67fc4e1cf0`. O arquivo foi reconhecido como instalador Windows GUI/NSIS. A arquitetura alvo Tauri da workflow é `x86_64-pc-windows-msvc`. A verificação Authenticode da assinatura do executável não foi feita neste ambiente.
- Artefato expira em `2027-01-04T15:31:24Z`; obter novamente do Actions antes da expiração caso seja necessário.
- Moku Validation #614 (`50832681540`) terminou **success**, 13/13 steps. Inclui Svelte/TypeScript diagnostics, traduções, testes unitários e build frontend de produção.
- Tsunagu CI #648 (`50830349838`) terminou **success** em backend build/vet/test/cross-compile e sandbox Gradle. A PR #1 permanece aberta/draft, base `main`, sem merge.
- No checkpoint desta build, os diffs entre o commit Moku compilado `38909d13b0d89e1dce07686ec43cfdfc52394358` e o branch, e entre o pin Tsunagu `57f6e05042b8346fa93722be6f236acc7b9caf80` e o branch, mostravam somente arquivos documentais alterados (Moku: `PROJECT_CONTEXT.md`, `MOKU_TEST_DIAGNOSTICS_2026-12-21.md`, `USER_FEEDBACK_AND_REMEDIATION_PLAN.md`; Tsunagu: `PROJECT_CONTEXT.md` e `MOKU_TEST_DIAGNOSTICS_2026-12-21.md`). Nenhum código funcional posterior foi encontrado em relação ao candidato #27. Os dois `PROJECT_CONTEXT.md` foram conferidos byte a byte após o espelhamento; a conferência deve continuar após qualquer atualização futura.
- Há um aviso não bloqueante no runner sobre ações que ainda declaram Node.js 20, executadas sob Node.js 24. A build terminou normalmente; revisar versões das actions em manutenção futura, sem misturar essa limpeza com o teste funcional atual.

### Próxima etapa obrigatória: validação no Windows
1. Baixar e executar o Setup como instalação **Moku Test isolada**; não apontar para nem substituir o perfil/banco principal. Se a instalação oferecer seleção de diretório, escolher um diretório de teste dedicado.
2. Testar Popular: tempo até primeira resposta/card/capa, preenchimento das três primeiras fileiras, fontes lentas, comportamento com cache frio e quente. Não concluir ganho sem evidência.
3. Testar migração: inventários apenas para cards visíveis/próximos; foco/hover promovem a tarefa em fila sem duplicar fetch; confirmar identidade da mídia original, fonte, capítulos, progresso, histórico e biblioteca preservados.
4. Fazer uma passada de regressão em Biblioteca, capas, leitor e abertura de capítulos; anotar qualquer título isolado lento.
5. Exportar Session Performance JSON e Backend Log da **mesma sessão** e anexar ambos para correlacionar a primeira resposta, primeira capa, fileiras e fontes.
6. Não marcar velocidade, migração ou regressões como resolvidas com base somente na CI/build. Este artefato é candidato isolado de teste, não release de produção.

### Entrega
- O ZIP do Actions é apenas o invólucro de transporte que contém um único Setup. Para uso, fornecer o executável extraído diretamente, não confundir o arquivo ZIP com pacote portátil.
- Não alterar `main`, upstream, nem dados originais do Suwayomi.


### Isolamento de dados e restrição de execução simultânea
- Verificação do código do candidato: `src-tauri/tauri.windows.conf.json` define `productName: Moku Test` e o identificador independente `io.github.MokuProject.Moku.Test`. `src-tauri/src/backend.rs` usa `option_env!("MOKU_TEST_BUILD")` para colocar o banco/dados do Tsunagu em `app.path().app_config_dir()`; `src-tauri/src/commands/storage.rs` usa `app.path().app_data_dir()` para os dados Moku. Isso separa as raízes de dados e armazenamento do Moku normal.
- **Não executar Moku e Moku Test simultaneamente.** Ambos ainda usam o mesmo IPC de instância única (porta TCP `47823` e handshake `MOKU:1`); ao abrir um enquanto o outro estiver ativo, a nova instância pode apenas focalizar a aplicação já aberta e sair. O backend também usa portas locais padrão compartilhadas; executar um de cada vez evita conflito.
- **Antes de instalar, atualizar ou desinstalar o Moku Test**, sair graciosamente do Moku normal pela opção Quit da bandeja e confirmar que `Moku.exe` e `tsunagu.exe` encerraram. O `src-tauri/installer-hooks.nsh` atual usa `taskkill /F` por nome de processo para `Moku.exe` e `tsunagu.exe`; se o Moku normal ainda estiver aberto, o hook pode terminar o processo/backend à força. Não deixar operações de escrita/migração/download em andamento.
- Para o teste: iniciar somente Moku Test; fechar Moku Test normalmente antes de voltar ao Moku principal. O perfil Moku Test não deve ser importado sobre a base principal nem compartilhar suas pastas de dados.

## 49. Ritmo de desenvolvimento — blocos funcionais maiores; sem Setup intermediário (21/12/2026)

- Preferência explícita do usuário: não fazer testes manuais de pequenas correções isoladas. Trabalhar em blocos maiores, coerentes e de valor perceptível; acumular melhorias relacionadas antes de interromper o fluxo para solicitar validação no Windows.
- CI normal de código continua obrigatório e pode rodar após commits/conjuntos relevantes (diagnósticos, traduções, testes, build frontend, backend e sandbox). Isso não autoriza gerar um Setup a cada commit.
- Não disparar Windows Test Installer para mudanças pequenas ou apenas para confirmar um helper/ajuste pontual. Gerar um Setup somente quando houver um marco funcional substancial, com várias mudanças relacionadas integradas, revisão dos diffs, testes de regressão e CI integral verde.
- Quando o marco estiver pronto, entregar um único candidato isolado e uma única rodada de teste manual abrangente, cobrindo as funcionalidades incluídas e as regressões críticas existentes. Evitar uma sequência de instalações/testes curtos.
- O instalador #27 (Moku 38909d13, Tsunagu 57f6e050) foi compilado e inspecionado, mas não é uma solicitação de teste imediato. Tratar como artefato histórico/de referência e não pedir ao usuário que o instale agora. Não gerar nova build até um avanço maior.
- O teste manual anterior do candidato c36e365 continua sendo a última evidência real de runtime: Biblioteca/capas/leitura funcionaram nas obras testadas; uma obra isolada foi lenta; Popular continuou incompleto; as antigas regressões graves de leitor/capas não foram reproduzidas naquela sessão, mas não estão universalmente encerradas.
- Próximo bloco funcional recomendado, antes de qualquer novo Setup: resolver por auditoria e testes as prioridades P0 do leitor e da identidade/proveniência das capas, protegendo IDs, ordem de capítulos, source mapping e overrides. Em seguida integrar as melhorias relevantes de Popular/ficha e o fluxo de migração com inventário/dados preservados; a rodada manual final deve validar o conjunto, não cada commit.
- Não inventar medições de velocidade nem encerrar regressões com base apenas em CI. Não exigir Performance JSON/Backend Log para cada pequena alteração; solicitar/coletar esses diagnósticos na rodada abrangente quando existir suspeita mensurável de desempenho.
- Restrições mantidas: trabalhar somente nos forks e branch work/windows-desktop; não tocar em main, upstream ou dados originais do Suwayomi. Manter os dois PROJECT_CONTEXT.md byte a byte idênticos.
## 50. Marco funcional — integridade do leitor e proveniência/cache de capas (21/12/2026)

### Moku — leitor
- A auditoria confirmou que ReaderState.activeChapterList já era alias da lista canônica ordenada por sourceOrder. A hipótese de que a ordenação visual da Biblioteca causava a troca de capítulos foi descartada; não atribuir o salto do leitor a esse sort.
- Commit 6069730 e correção fca770b formalizam/testam o contrato da lista canônica. A tentativa inicial de referenciar um alias inexistente foi identificada pela CI e revertida antes do estado final.
- Commit 485977b8da55f7a377d12386cfc893d2163d3511: append do long-strip usa o loader partilhado getPagesForChapter, incluindo a rota PDF correta; adiciona cancelamento/generation token e valida media, capítulo atual, último bloco, próximo capítulo e identidade da lista antes de anexar. Requests antigos não podem inserir páginas na obra/capítulo seguinte.
- O mesmo commit adiciona stripAppendGuard.ts e testes para contexto válido e mudanças de geração, mídia, capítulo raiz, último bloco, próximo capítulo e identidade indisponível.
- Commit cf6d60f6fa3a2587f6b617ecace6433f65138837: a barra de progresso captura contexto do capítulo/layout/inventário no pointer-down e descarta pointer-up se o contexto mudou ou se o leitor está loading. O click nativo subsequente continua consumido, e ativação de teclado permanece disponível. Testes cobrem contexto estável, troca de capítulo, layout, loading e contexto ausente.
- Moku Validation #617 (run 50868106179) passou no commit do long-strip; #618 (50869344199) passou no head funcional cf6d60f; #619 (50870716073) passou após atualizar o workflow Windows. Todos concluíram diagnostics Svelte/TypeScript, traduções, unit tests e production frontend build.

### Tsunagu — capa/cache e preservação
- Commit eaf044ce3f109579bc203db220aaa8c90632a657: o CoverProxy serializa requests por media ID e faz compare-and-set da origem (override, cover_path e URL de metadata selecionada) antes de persistir cover_local_path. Um fetch antigo pode responder ao seu caller, mas não pode ser associado como cache da capa atual depois de uma alteração concorrente.
- O mesmo commit injeta DB no CoverProxyHandler e invalida o cache descartável do proxy quando cover_path próprio muda, sem limpar override do usuário. Testes adicionados para lock por mídia, execução paralela entre mídias e mudanças/estabilidade do snapshot.
- O primeiro CI Tsunagu #650 (run 50867608310) encontrou mismatch de placeholders em UpdateSourcelessMedia. Commit 4dea428faea56b26e74fd9b9e761a6091cec16e1 corrigiu query e código gerado. Push CI #652 (50868408504) terminou success.
- Commit 2b49df858754d14a38e9929ca5cd04e9eaa09d40: quando o URL de capa preferido dos metadata links muda, atualiza somente cover_path vazio ou ainda igual ao URL metadata anterior. Só invalida cache local se o basename é o arquivo descartável do proxy ({mediaID}.jpg/png/webp/gif). Mantém arquivos importados moku-*, capas explícitas da fonte e cover_override.
- Foram adicionados seis cenários de teste de integração para cache numérico do proxy, arquivo importado, capa explícita da fonte, override e caminhos de metadata.
- Tsunagu PR CI #655 (run 50869158269) terminou success no head 2b49df8, incluindo backend build/vet/test/cross-compile e sandbox Gradle. Push CI #654 (50869148812) terminou success no mesmo head.

### Candidato Windows integrado #28
- Workflow .github/workflows/windows-test-build.yml atualizado em Moku commit 810df29f0a189afd58abb07eafbc1870f164a641: fixa Tsunagu no SHA validado 2b49df858754d14a38e9929ca5cd04e9eaa09d40.
- Moku Validation #619 (run 50870716073) terminou success.
- Windows Test Installer #28 (run 50870716123) foi disparado a partir do workflow commit 810df29. O Moku funcional incluído é cf6d60f6fa3a2587f6b617ecace6433f65138837; Tsunagu Go e sandbox usam o pin 2b49df858754d14a38e9929ca5cd04e9eaa09d40.
- No checkpoint documental, concluíram com sucesso checkout Moku/Tsunagu, Go 1.26, Rust, pnpm, Node, frontend dependencies, compilação Go do Tsunagu, Java 21, setup Gradle, sandbox JAR e verificação do runtime Java. A etapa Build isolated Windows desktop app ainda estava in progress; nenhum artifact publicado.
- Não declarar Setup pronto antes de Tauri/NSIS, Upload installer e inspeção do artifact. Não iniciar outro build enquanto #28 estiver em andamento.

### Rodada agregada e limites
- Este marco agrega as otimizações anteriores do Popular (primeiras oito capas com fetchpriority alto; batches de oito fontes mantendo quatro workers) e o inventário de migração limitado aos candidatos visíveis, além das correções atuais de long-strip, seek e proveniência/cache de capas.
- Quando o candidato estiver pronto, fazer uma única rodada de validação no Windows: Popular, migração, leitor single/double/long-strip, PDF, arraste/seek, capas de fonte/metadata/importadas/override, Biblioteca e navegação. Não pedir teste manual de cada commit.
- Ainda não houve runtime test no Windows neste marco. CI e build não comprovam ganho de velocidade ou ausência universal de regressões antigas.
- Não tocar em main, upstream nem dados originais do Suwayomi. Manter este arquivo byte a byte idêntico no Moku e Tsunagu.

## 51. Windows Test Installer #28 — build e artefato verificados (21/12/2026)

### Resultado do build
- Windows Test Installer #28, run `50870716123`, terminou **completed/success**. O job `Build isolated Moku Test installer` concluiu os 15 passos, incluindo compilação do backend Tsunagu, sandbox Java/Gradle, Tauri/NSIS e upload do artefato.
- Checkout confirmado nos logs: Moku `810df29f0a189afd58abb07eafbc1870f164a641` (workflow/build); código funcional do Moku antes dos commits documentais: `cf6d60f6fa3a2587f6b617ecace6433f65138837`. Tsunagu checkout fixado e confirmado: `2b49df858754d14a38e9929ca5cd04e9eaa09d40`.
- Alvo passado ao Tauri: `x86_64-pc-windows-msvc`; versão produzida: `Moku Test_0.16.0_x64-setup.exe`.
- Artifact Actions ID `17469306566`, nome `Moku-Test-Windows-x64-810df29f0a189afd58abb07eafbc1870f164a641`, tamanho do ZIP `124679991` bytes, SHA-256 `7a7947c0d24f53d33cc763cdbfb7050f3970f77d73980f4060970b5e214cb54f`. Retenção indicada até 04/01/2027 18:50 UTC.
- O ZIP foi baixado e inspecionado: contém exatamente um arquivo, `Moku Test_0.16.0_x64-setup.exe` (124944086 bytes), sem ZIP interno nem arquivos adicionais. SHA-256 do executável: `9c2572d57476598d488528533b874025986b1a64ff12faf1c02e652ff60f9837`.
- O workflow usa explicitamente o target x86_64. O executável do instalador é um stub NSIS PE32/i386; esse cabeçalho do instalador não deve ser usado para inferir a arquitetura dos binários do aplicativo. Authenticode não foi verificado.
- Warning não bloqueante do NSIS: `LangString "choowHowToInstall"` não está definida na tabela de idioma English (warning 6040). Também apareceram avisos de depreciação das actions/Node.js 20 e de setup-java v4. O job terminou success; registrar a string de idioma como pequena pendência de empacotamento.
- Moku Validation #619 (run `50870716073`) terminou success em diagnósticos Svelte/TypeScript, traduções, unit tests e production frontend build.

### Estado de validação
- O Setup foi criado e o artefato foi verificado estruturalmente e por SHA-256. Isso não equivale a instalar/executar o Moku Test nem comprova desempenho, fluidez ou resolução universal das regressões.
- A próxima validação de usuário deve continuar agregada: Popular/capas e fontes lentas; migração/inventário e preservação; Biblioteca/navegação; leitor single/double/long-strip/PDF, seek/arraste e troca de capítulo; capas de fonte/metadata/importadas/override. Coletar Session Performance JSON + Backend Log da mesma sessão apenas se necessário para avaliar gargalos.
- Precauções de Moku Test permanecem: perfil/diretórios de dados separados, mas IPC TCP `47823`, handshake `MOKU:1` e portas locais do backend ainda não isolados para coexistência. Não executar Moku normal e Moku Test simultaneamente. Antes de instalar/atualizar/desinstalar, fechar graciosamente Moku normal e confirmar que `Moku.exe` e `tsunagu.exe` terminaram; o hook NSIS usa `taskkill /F` nesses nomes.
- Tsunagu PR #1 permanece **open/draft**, base `main`, head `work/windows-desktop`; não fazer merge. Nenhum upstream ou branch `main` foi alterado.
- Os arquivos `PROJECT_CONTEXT.md` de Moku e Tsunagu devem continuar byte a byte idênticos; este checkpoint foi espelhado com o mesmo conteúdo.


## 52. Feedback integrado do Moku Test #28 — novas pendências (21/12/2026)
- O usuário concluiu uma avaliação manual agregada do #28. Resultados positivos: capas muito mais rápidas; primeiros cards/capas do Popular mais rápidos; busca global traz capítulos mais rápido; interface de Migrate (badge Pro, scrollbar, contagem de capítulos e status In Library) foi elogiada. Nenhuma migração real foi executada.
- **P0:** Home ActivityHeatmap continua comprimido/ilegível; causa já localizada em `c8cee365` (painel fixo 152 px, células 6–10 px/52 colunas, legenda suscetível a compressão). Corrigir sem devolver espaçamento vazio. Seek continua com salto grave: selecionar 13/36 chegou a 30 e 21 antes de acertar após repetição; clicar próximo de 28 chegou a avançar capítulo. A correção `cf6d60f6` não resolveu todos os casos. Capa atualizada aparece em detalhe/Biblioteca, mas Recent Activity retém a miniatura antiga; causa ainda a confirmar. Popular refaz fetch e muda cards/ordem ao voltar da ficha; reter snapshot/ordem/scroll e tirar Shuffle manual se presente.
- Ficha do Popular ainda demora em metadata/Load chapters/Checking for missing chapters; mostrar dados progressivamente e executar missing scan em background. Total de páginas ainda não aparece. Missing chapters devem ter placeholders/gaps entre números ausentes (ex.: “Missing 2 chapters”) mais resumo no topo, sem inventar capítulos.
- Leitor long-strip ainda mostra áreas pretas momentâneas ao rolar; avaliar prefetch/decode ahead limitado e placeholder estável.
- Global Search tem pequenos engasgos ao rolar; usuário observou ~1 GB RAM e pico de CPU em descida longa. Isso é observação de uma sessão, não prova de vazamento. Contagem geral e número de fontes respondentes devem ficar na mesma linha. Migrate/Search/Popular devem restaurar scroll ao retornar de detalhes.
- Installed Extensions demora a mostrar contagem local de obras até abrir uma extensão; obter contagens no carregamento da lista via dados locais agregados. Auditar extensões removidas reaparecendo a partir do backup: distinguir catálogo/repositório/backup de extensões realmente instaladas, nunca reinstalar silenciosamente.
- Revalidar FlareSolverr/Cloudflare: Kagane, Saga, Oni Saga e Rage Comics foram relatadas como Behind Cloudflare; Argus Scan, BR Scans, Kurumagas, Lee Kang Toons, Niadd e Yomu Comics como Source unreachable; Yomu Mangás mostrou HTTP 502 temporário; Comic Fury, Not on Level, Comic Car, Unoriginal e Shoujo Comics foram citadas com Something went wrong (associação fonte/status deve ser conferida, pois a transcrição pode ser ambígua). “No results from source” é resultado vazio, não falha. Erros temporários/502/Cloudflare não justificam remover uma fonte por um incidente. Diagnóstico anterior registrou FlareSolverr Managed sem readiness em 45 s para uma fonte; confirmar configuração, health/readiness, porta e uso por request. Preferir solver on-demand, não processo pesado permanente.
- Blackout Comics: quatro obras salvas; extensão pede “login and link Discord in WebView”, mas não há UI de login/configuração disponível. Investigar WebView2/Tauri secundária, isolada e sob demanda, domínio allowlist, cookies por extensão e segredo fora de logs; nunca browser persistente durante leitura. Capas borradas podem ser filtro NSFW ou origem e precisam ser distinguidas antes de alterar o filtro.
- Pastas: New Folder exibe dois “+”; manter somente um. Menu de contexto deve manter “Remove from [pasta atual]” primeiro e mostrar todas as demais pastas na ordem salva, sem “More folders N” (usar scroll interno se necessário).
- Roadmap futuro: action “Prepare chapters” na ficha e no leitor, enviando tarefas de tradução/upscale para fila tipada na aba Downloads; intervalo selecionável (ex. 5–15), progresso/ETA verdadeiro, pause/cancel/retry e notificação clicável. Tradução exige OCR/segmentação/tradução/inpainting/lettering; não fazer OCR ao vivo no caminho do leitor. Upscale 2x opt-in com GPU/cache e concorrência limitada; prova técnica primeiro. WebView também permanece futuro após validar fluxo real da extensão.
- Prioridade: 1) seek, ActivityHeatmap, capa Recent Activity e Popular snapshot/scroll; 2) detalhes/capítulos, rapidez do Missing Chapters, gaps e reader prefetch; 3) Extension counts/backup, Cloudflare/health, global search/migrate scroll, pastas e Blackout auth; 4) upscale/tradução como prova técnica separada.
- Plano completo, matriz de prioridade, critérios de aceite e viabilidade estão na seção 16 de `USER_FEEDBACK_AND_REMEDIATION_PLAN.md`.
- Estado: apenas documentação atualizada nesta etapa. Não alterar código, remover extensões, migrar obras nem gerar novo Setup antes de fechar um bloco funcional e CI integral.



## 53. FlareSolverr — preferência de prontidão contínua e integração Upscayl (21/12/2026)

### FlareSolverr — esclarecimento após feedback do usuário
- O usuário já inicia manualmente o FlareSolverr antes de usar Suwayomi/Moku porque não sabe antecipadamente quais fontes exigirão Cloudflare. Ele prefere que o solver esteja pronto sempre que o Moku estiver aberto, sem precisar identificar a fonte ou esperar uma primeira inicialização.
- Não afirmar que Moku Test #28 ficou sem FlareSolverr. O código Moku desktop em src-tauri/src/backend.rs define MOKU_AUTO_FLARESOLVERR=1 ao iniciar Tsunagu. Em backend/internal/server/server.go, esse opt-in promove cloudflare_solver_mode=disabled para managed se a configuração não estiver explicitamente External. Assim, o build #28 ativa o modo Managed automaticamente.
- A distinção: modo configurado não equivale a processo já quente. ApplyConfig(Managed) não abre/instala o browser no startup. O primeiro desafio real chama waitManagedReady, que instala/inicia o serviço quando necessário. A espera de uma requisição tem limite de 45 s (managedRequestReadyTimeout), enquanto o health-check da inicialização do processo permite 120 s. Depois do último uso, o processo gerenciado é desligado após 2 minutos sem demanda (managedIdleTimeout). Isso pode causar falha da primeira request se a inicialização passar dos 45 s, mesmo que o supervisor continue tentando em background.
- Há evidência histórica real de conflito: Backend Log anterior registou o port 8191 já ocupado por outro FlareSolverr e o Managed não conseguiu iniciar/repetiu retries. Isso é consistente com o hábito do usuário de manter o FlareSolverr independente aberto; não prova que todos os erros Cloudflare do #28 tiveram essa causa.
- O código do pin Tsunagu usado no Setup #28 (2b49df858754d14a38e9929ca5cd04e9eaa09d40) contém a correção 716c481a34d12fed554c322c1672ff8263924253: antes de iniciar um processo filho, Managed tenta reutilizar um FlareSolverr já ativo em 127.0.0.1:8191, mas somente se /health retorna status saudável e / confirma versão. A instância externa nunca é adotada como processo filho nem encerrada pelo Moku. Se a verificação falhar, o conflito de porta continua sendo um erro explícito; confirmar no Backend Log da sessão #28 se a instância do usuário passou nos dois checks.
- Preferência de produto confirmada: Moku Desktop deve ser always-ready enquanto o Moku estiver aberto, não necessariamente executar Chrome continuamente. FlareSolverr pode ficar como servidor local em idle; os browsers Selenium são criados quando uma requisição desafiada chega. O próprio projeto oficial descreve baixo uso em idle, criação de browser quando recebe requests, cautela com várias requisições paralelas e suporte a sessões persistentes que devem ser fechadas ao terminar. Não abrir vários browsers simultâneos nem manter sessões de domínio abandonadas.
- Proposta de próxima implementação: modo Managed com política keep-warm for app session no desktop (instalar/validar antecipadamente de forma assíncrona, iniciar o serviço em background e mantê-lo durante a sessão Moku); não bloquear o startup principal, mas exibir estados honestos Installing / Starting / Ready / Error. O primeiro request Cloudflare não deve descobrir a instalação só depois de ficar bloqueado: fazer readiness/preflight no início da sessão e recuperação/backoff antes que o usuário abra uma obra. No encerramento Moku, parar somente o processo que o Manager criou.
- Oferecer política de energia separada: Keep ready while Moku is open (preferência do usuário; padrão do Desktop) e Stop after idle como opção. Também aceitar modo External para um serviço que o usuário já gerencia, com URL configurável e health-check. Nunca assumir propriedade nem matar o processo External. Nunca expor FlareSolverr na rede pública; usar loopback.
- Um HTTP 502 ou erro de extensão não é automaticamente Cloudflare. O interceptor aciona solver quando identifica resposta 403/503 com Server Cloudflare/challenge. Erros de rede, 502, source unreachable, extensão quebrada, captcha não suportado ou bloqueio diferente devem continuar classificados separadamente.
- Próxima análise de logs precisa incluir: mode efetivo, status do solver, porta/URL de destino (sem segredos), readiness/version, conflito de bind, começo/fim do solve, host/fonte e status HTTP; não registrar cookies, cf_clearance, credenciais ou conteúdo protegido.

### Upscayl — integração local sem automação da GUI
- O usuário já tem Upscayl instalado e quer reaproveitar seu motor no Moku, em vez de abrir a interface gráfica manualmente. O projeto Upscayl documenta o CLI upscayl-ncnn; o desktop usa o binário upscayl-bin com parâmetros de input/output, modelo, escala, GPU, formato e tile. A integração preferida é executar o motor como subprocesso, com caminhos/modelos detectados/configurados, sem controlar cliques na GUI.
- Não presumir que todo setup do desktop expõe o CLI no PATH. No Windows, procurar primeiro no diretório de instalação e confirmar executável/modelos com uma chamada de versão/help/teste pequeno; permitir configurar caminho se a detecção falhar. Não baixar/embutir o Upscayl automaticamente sem avaliar licença, distribuição, versão e compatibilidade.
- Upscayl usa NCNN/Vulkan e exige GPU compatível. É adequado como engine de upscale local, mas o modelo reconstrói/estima detalhes e não recupera pixels/linhas originais perdidas; testar qualidade em páginas de amostra e preservar o original.
- Pipeline recomendado para tradução + upscale: manter a página original imutável; criar derivado upscale; executar detecção/OCR/segmentação no original e, se ajudar o reconhecimento, na versão ampliada; traduzir com contexto/glossário da obra; remover o texto antigo por inpainting na imagem ampliada e compor lettering PT-BR sobre a imagem já ampliada. Portanto, o upscale deve preceder a composição do texto traduzido para que o lettering final seja renderizado na resolução alvo e não seja ampliado/deformado depois. OCR pode ser paralelo ou comparar original/derivado; não depender exclusivamente de texto AI-inventado pela imagem ampliada.
- O leitor deve preferir derivados finalizados somente se corresponderem ao hash da página original, modelo, escala, idioma, modelo de tradução e parâmetros. Cache derivado separado; não substituir o arquivo original ou os downloads originais. Se ainda estiver processando, ler a imagem original sem bloquear a navegação.
- Fila na aba Downloads com tipo separado (download original, upscale, tradução, combinação), estado por capítulo/etapa, pause/cancel/retry, prioridade, limite de concorrência e ETA apenas com dados observados. Preparação manual de uma faixa (por exemplo 5–15) pode ser maior; prefetch automático durante leitura começa com janela pequena de 2–3 capítulos e adapta conforme GPU, memória, disco, progresso da fila e ritmo de leitura. O usuário quer que o trabalho ocorra em background enquanto lê, sem prejudicar a fluidez.
- A função permanece roadmap exploratório; antes de implementação integrada, fazer prova de conceito com um capítulo/poucas páginas usando a instalação Upscayl existente e medir tempo, VRAM/RAM, qualidade, arquivos produzidos e retomada/cancelamento. Não executar agora.

## 54. Escopo aprovado — upscale por obra, fidelidade do zoom e preparação visual (21/12/2026)

O usuário aprovou integralmente o seguinte conjunto de ideias como roadmap do Moku. É uma especificação de produto/arquitetura para implementação incremental, não uma afirmação de que os recursos já existem.

### 54.1. Laboratório de teste de upscale por obra

- Integrar a engine/CLI do Upscayl já instalado no Windows, sem automação da GUI. Descobrir instalação, executável e modelos disponíveis; validar a engine e aceleração Vulkan antes de oferecer processamento. Se não encontrar a instalação, solicitar caminho na UI em vez de presumir pastas/PATH.
- O modelo-alvo para esse fluxo é o modelo voltado a **Anime** do Upscayl. Não selecionar automaticamente modelos gerais/fotográficos como padrão. Mostrar modelo e variante efetivamente detectados.
- Permitir que o usuário escolha a página para o teste ou solicite uma página aleatória da própria obra.
- Gerar comparação do original (1x) com candidatos de 2x, 3x e 4x, somente nos fatores que o modelo/engine suportar ou puder produzir de forma documentada. Não afirmar que 2x/3x são nativos se a engine estiver usando um upscale maior seguido de redução.
- Mostrar candidatos da mesma página com enquadramento, escala de apresentação e posição sincronizados. Oferecer comparação lado a lado e/ou slider antes/depois. Zoom e pan devem permanecer sincronizados para não favorecer uma versão.
- Perguntar qual resultado o usuário prefere e salvar a escolha como perfil daquela obra. O perfil guarda modelo Anime, fator, parâmetros/versão do engine e demais settings relevantes; obras diferentes podem usar fatores diferentes. Permitir reabrir e repetir o teste quando quiser, sem descartar o perfil anterior sem consentimento.
- Manter 1x/original como opção de referência e permitir que o usuário escolha não aplicar upscale em uma obra.

### 54.2. Tamanho visual original e modos do leitor

O problema específico é a dimensão visual do derivado após upscale: uma página de 800 × 1.200 px processada em 4x passa a ter 3.200 × 4.800 px. Exibi-la literalmente em Pixels 1:1 deixaria a página enorme no leitor. O usuário quer aproveitar o derivado de maior resolução sem que ele ocupe quatro vezes o tamanho visual da página original.

Criar o modo **Tamanho visual original**: aplicar automaticamente o fator inverso somente à escala de apresentação, de modo que o derivado 2x/4x apareça aproximadamente com as mesmas dimensões físicas/visuais que a página original teria no mesmo layout e viewport. A imagem upscaled continua sendo a fonte de pixels em alta resolução; não gerar nem salvar uma cópia reduzida como substituta.

Preservar modos distintos, com nomes e explicação claros:
- **Tamanho visual original:** padrão recomendado para derivados; compensa visualmente o fator de upscale sem descartar o master de alta resolução.
- **Pixels 1:1:** um pixel do derivado corresponde a um pixel de tela; explicitar que a imagem 2x/4x ficará fisicamente maior.
- **Ajustar à largura:** usa a largura disponível sem distorcer a proporção.
- Avaliar uma opção de aumento sutil acima do tamanho visual original para aproveitar detalhes sem criar zoom excessivo.

O comportamento deve ser coerente em Single Page, Double Page, Long Strip e PDF quando houver derivado compatível. Não resetar o modo do usuário inesperadamente ao trocar de capítulo.

### 54.3. Apresentação do upscale em tamanho original sem perda destrutiva

Esta especificação **não é uma iniciativa genérica para mudar a nitidez do zoom de páginas originais**. Ela trata da apresentação das páginas que foram ampliadas por um modelo de upscale e precisam voltar ao tamanho visual que tinham antes do processamento.

- Manter o arquivo original e o master upscaled integralmente intactos. Exemplo: original 800 px, derivado 2x com 1.600 px ou derivado 4x com 3.200 px; o modo Tamanho visual original apresenta o derivado no mesmo tamanho visual aproximado do original.
- Aplicar a redução de escala somente na apresentação, preferencialmente em uma única etapa de renderização de alta qualidade a partir do bitmap upscaled completo. Não redimensionar/reencodar e salvar uma versão menor do derivado, nem usar uma sequência de imagens previamente redimensionadas como fonte de novos redimensionamentos.
- Usar filtragem de alta qualidade adequada a line art, retículas e texto de mangá. Evitar blur desnecessário, ringing excessivo, serrilhado e reamostragem cumulativa. Comparar original e derivado no mesmo viewport, dimensão visual, zoom e pan.
- O master upscaled permanece disponível em sua resolução integral: ao ampliar além do tamanho visual original, o leitor deve poder aproveitar os pixels adicionais do derivado, sem voltar a uma cópia reduzida.
- A redução para caber em menos pixels de tela necessariamente combina amostras; portanto, não é matematicamente possível mostrar cada pixel do arquivo 2x/4x individualmente no mesmo espaço físico do original. O requisito é não destruir nem substituir qualquer dado do original/upscale e obter a melhor fidelidade visual possível na apresentação reduzida, sem perda perceptível evitável.
- Validar em páginas representativas de mangá, nos fatores efetivamente produzidos e nos modos Single, Double e Long Strip. O tamanho visual deve permanecer estável ao trocar capítulo/obra e ao alternar entre original e derivado.

Critério de aceite: o derivado 2x/4x não fica gigante; é exibido aproximadamente no tamanho visual original; o arquivo upscaled continua integral e pode ser ampliado para revelar seus detalhes; a renderização reduzida mantém linhas, retículas e letras limpas, sem artefatos ou degradação perceptível evitável.

### 54.4. Comparação e proveniência dos derivados

- Sempre preservar a imagem original baixada, seu caminho/proveniência e hash; nenhum upscale, inpainting ou lettering pode sobrescrevê-la.
- Guardar derivados em cache separado, indexado por hash da origem, engine/modelo/versão/fator/parâmetros. Para tradução, incluir também idioma, OCR, tradução e parâmetros de composição.
- Ao ler, usar automaticamente o derivado completo e compatível quando disponível; caso contrário, abrir original imediatamente, sem bloquear nem esperar processamento.
- Permitir comparar original e resultado processado no leitor/ficha, mantendo zoom/pan sincronizados.
- Mudança da origem, modelo, fator ou parâmetros gera outra chave de cache; invalidação e limpeza não apagam originais nem dados da biblioteca.

### 54.5. Fila de preparação de capítulos e gerenciamento de recursos

- Consolidar em Downloads/Preparação uma fila tipada que diferencie claramente download offline original, upscale, tradução e preparação combinada. A existência de derivado não deve ser confundida com capítulo baixado offline.
- A ficha da obra deve permitir escolher um intervalo inclusivo (ex.: capítulos 5–15); o leitor deve oferecer ação equivalente para o capítulo atual/intervalo próximo.
- Exibir estado real por etapa e capítulo: aguardando, baixando, processando, pronto, falhou, pausado, cancelado; progresso real; pause, cancel, retry e prioridade. ETA somente quando houver amostras suficientes.
- Permitir continuar lendo enquanto tarefas de background avançam. Concorrência conservadora, limites de CPU/GPU/RAM/disco e cancelamento cooperativo. Diminuir o ritmo quando leitura interativa estiver usando recursos, sem bloquear ou congelar o leitor.
- Prefetch automático começa pequeno (2–3 capítulos configuráveis/adaptativos) e aumenta/reduz conforme velocidade de leitura, recursos e cache; não iniciar lote grande de forma silenciosa.
- Notificação do Moku quando uma preparação concluída for útil, com ação para abrir a obra/capítulo. Sem polling agressivo.

### 54.6. Pipeline futuro de tradução integrada

Manter tradução como possibilidade separada e muito mais complexa que upscale: original preservado → upscale do derivado → detecção/segmentação de balões e texto + OCR (comparar original e derivado quando útil) → tradução contextual/glossário → inpainting para remover texto-fonte → lettering PT-BR diretamente na resolução final. Nunca aplicar upscale após compor o texto traduzido. OCR em tempo real no caminho crítico do leitor não é desejado; preparar em background e permitir revisão/qualidade variável.

### 54.7. Roadmap complementar aprovado

- **Gerenciador de armazenamento:** separar espaço de originais, cache/derivados, miniaturas e downloads; identificar o que pode ser recalculado; limpar apenas derivados selecionados, sem perda de conteúdo original ou progresso.
- **Painel de saúde das extensões:** distinguir falha temporária, Cloudflare, erro da extensão, mudança de domínio, fonte encerrada e busca sem resultados; backoff/retry controlado; fonte lenta não deve atrasar resultados das demais.
- **Histórico diário:** cada quadrado/dia do ActivityHeatmap abre detalhes com obras, capítulos e total daquele dia; o gráfico usa apenas “Chapters”, não “Episodes”.
- **Comparação visual antes/depois:** slider ou lado a lado, mesma posição/escala, incluindo integração com o laboratório de upscale.
- Preservar as outras prioridades já registradas em 16, especialmente os P0 de seek, ActivityHeatmap, Recent Activity e Popular snapshot; essas regressões não são consideradas resolvidas por este roadmap.

### 54.8. Critérios e ordem sugerida

1. Auditar e corrigir a nitidez/renderização do zoom no leitor; estabelecer amostras reproduzíveis antes de trocar algoritmos.
2. Criar prova isolada do Upscayl Anime em poucas páginas, incluindo escolha de fator e comparação 1x/2x/3x/4x quando suportados.
3. Implementar o teste interativo por obra e perfil persistente.
4. Implementar Tamanho visual original, mantendo 1:1 e Ajustar à largura como opções distintas.
5. Integrar derivados ao reader com fallback instantâneo ao original e cache não destrutivo.
6. Implementar fila e gerenciamento adaptativo; tradução permanece marco separado.
7. Adicionar gerenciamento de armazenamento e painel de saúde sem comprometer performance.

A qualidade e velocidade continuam sendo requisitos centrais. Não liberar processamento em lote antes de medir qualidade visual, GPU/RAM/CPU/tempo e impacto de I/O no PC real. Desenvolver em blocos coerentes, CI após avanço funcional substancial e uma única validação manual agregada por marco; não gerar Setup por protótipo pequeno.

**Status em 21/12/2026:** escopo aprovado e documentado; nenhuma funcionalidade nova foi implementada nesta atualização documental.


## 55. Bloco funcional — Home, capas, seek e Popular (21/12/2026)

Este bloco reúne correções P0 e uma correção de navegação relacionada. Os commits foram feitos somente em `mYagoSec/Moku`, branch `work/windows-desktop`; Tsunagu não precisou de alteração funcional neste bloco.

### Recent Activity — capa atual da obra
- Commit Moku `9791250d0d1da9392d50e6c84c406e7e493c3887`.
- `ActivityFeed.svelte` deixou de usar exclusivamente o `thumbnailUrl` antigo salvo na sessão histórica. Para cada uma das cinco obras mais recentes, resolve a capa nesta ordem: override explícito da obra, capa atual na biblioteca carregada, URL histórica como fallback.
- A miniatura recebe o ID da mídia para participar do mesmo mecanismo de cache-busting usado pelas outras capas.
- Novo helper puro `activityFeedCover.ts` e testes para prioridade do override, capa atual e fallback de histórico.
- CI Moku #623 / run `50916004475`: **success** (Svelte/TypeScript, traduções, unit tests e build).
- Ainda requer confirmação visual na rodada integrada do Windows; não alterar histórico, IDs ou dados originais.

### Home — ActivityHeatmap compacto
- No mesmo commit `9791250`, o painel continua com altura fixa de 152 px; não foi aumentado para recuperar legibilidade.
- A área do calendário agora cresce dentro do espaço restante do painel, sem pedir 100% da altura além do rótulo; reduzi o espaço consumido por legenda, rótulos, gaps e padding para oferecer mais altura útil às sete linhas de dias.
- A legenda agora fica alinhada à esquerda, com texto não comprimível e fonte de 10 px.
- `homeZoom.test.ts` cobre o uso da altura compacta; o novo teste confirma célula de 9 px em uma faixa de 720 × 100 CSS px, quando a largura permite.
- CI #623 passou. A legibilidade real em 125% e na janela ultrawide ainda precisa de confirmação manual.
- A interação de clicar num dia para abrir o histórico diário **não foi implementada neste bloco**; permanece pendente, incluindo a consulta de sessões do dia no backend.

### Leitor — proteção do clique nativo após seek
- Commit `7c41145cbdeaff249a82867f82f8f8a797531ed7` removeu a expiração de 0 ms da proteção contra o clique nativo posterior ao `pointerup`. Um timer de 0 ms poderia expirar entre os eventos `pointerup` e `click`, permitindo que o clique tardio tentasse aplicar um segundo seek no segmento pressionado originalmente.
- O guard permanece até o clique de ponteiro correspondente ser consumido; cliques de teclado (`event.detail === 0`) continuam fora desse caminho. Novo teste valida que a proteção sobrevive a uma mudança de event loop.
- A primeira execução Actions #624 / run `50916211538` falhou no Svelte/TypeScript porque duas referências antigas a `pointerClickTimer` continuaram no handler `onSegClick`. O log identificou exatamente os três erros; as referências foram removidas em Moku commit `abf815d2c6bae5226c537936d35abb6516ea8f38`.
- O ajuste é uma proteção contra um caminho plausível de duplo commit; **não prova que encerra todos os saltos incorretos** relatados (13/36, 28 e 34/46). Geometria, mapeamento de slots, mudança de capítulo e atualização de página ainda exigem validação integrada.

### Popular — ordem estável e restauração antecipada do viewport
- Em `7c41145`, removi o botão Shuffle manual e seu estado/algoritmo. Os cards passam a manter a ordem original de resultados das fontes; a atualização de uma nova visita continua sendo responsabilidade do fluxo normal de carregamento.
- Commits `b22b6cebf36e42205651ee09ccdd162f9505df56` e `f5b2e0beacfa75504bdb4c70381d0b8a2d367052` adicionaram `canRestorePopularScrollTop` e alteraram a restauração do scroll em `KeywordTab.svelte`.
- Antes, a restauração aguardava `popularLoading === false`, mesmo quando os resultados já restaurados tinham altura suficiente para reproduzir a posição salva. Agora a posição é aplicada assim que a lista em cache consegue alcançá-la; se ainda não houver altura suficiente, aguarda mais resultados ou o fim do carregamento e então limita ao máximo possível.
- Novo `searchTabSessions.test.ts` cobre altura disponível durante fetch, altura insuficiente e clamp após o fim.
- O commit `abf815d` contém também a correção do handler de seek; o run #627 (`50916534791`) terminou **completed/success**: diagnósticos Svelte/TypeScript, checagens de tradução, unit tests e production frontend build passaram. As execuções #625 e #626 foram canceladas pela chegada de commits subsequentes; não contam como validação aprovada.
- A restauração de cards/ordem/scroll ainda precisa de confirmação na rodada manual. O snapshot de resultados e cursores já existia; este bloco corrige o bloqueio da restauração do viewport e remove a possibilidade de reordenação manual.

### Estado consolidado e próxima tarefa
- Código efetivamente alterado neste bloco: Recent Activity, cálculo/layout do ActivityHeatmap, guard de seek, remoção do Shuffle manual e restauração do viewport Popular.
- CI #623 (`9791250`) e #627 (`abf815d`) terminaram success. #624 falhou por referências antigas a `pointerClickTimer`, corrigidas antes do #627. A validação automatizada do bloco está verde; a validação visual e funcional agregada no Windows continua pendente.
- Nenhum Setup Windows foi gerado. Não houve teste manual novo nem medição de desempenho neste bloco.
- P0 permanecem em estado **implementado parcialmente / validação manual pendente**, não resolvidos universalmente. Próxima rodada integrada deve testar capa alterada na Recent Activity, heatmap em diferentes zooms/larguras, seek por clique/arraste nos alvos problemáticos e retorno de Popular com o mesmo conjunto/ordem/scroll.
- Se o seek continuar errado, continuar a auditoria do cálculo geométrico e da sincronização de `pageNumber`/inventário; não retirar proteções nem mascarar o problema com repetição de cliques.
- Depois de validar P0, fechar a restauração completa de Popular e implementar o histórico diário clicável. Nenhum dado original do Suwayomi foi tocado.



## 56. Histórico diário clicável do ActivityHeatmap — implementação (21/12/2026)

Esta seção registra a implementação funcional do histórico diário aprovada no roadmap 54.7. A feature já está no código dos dois forks, mas ainda requer validação visual/manual no Windows.

### Tsunagu — consulta por intervalo de datas
- Commit funcional: `b1432d934b6e42f5ad011d90a77af062e067f59c` — `feat(history): add bounded daily session queries`.
- A query GraphQL `readingSessions` ganhou os argumentos opcionais `after` e `countedOnly`. `after` é inclusivo; `before` continua exclusivo. O intervalo usa timestamps absolutos produzidos a partir da meia-noite local do dia selecionado e da meia-noite seguinte.
- Novo `history.ListRange` aplica o intervalo `[after, before)` diretamente no SQLite, mantendo a ordenação por data e o limite máximo de 1.000 resultados. O filtro opcional `countedOnly` retorna apenas registros que entram nas estatísticas.
- O filtro é importante para não somar novamente os detalhes importados cujo total diário já foi preservado em `reading_days`. O frontend compara os detalhes retornados com o total diário oficial e identifica a parcela sem obra/capítulo atribuível, em vez de inflar o total.
- Novo teste de backend cobre limite inicial inclusivo, final exclusivo e exclusão das linhas de detalhe importadas da soma contada.

### Moku — interação e painel diário
- Commit funcional: `8324fa23b549b0752767b998ffc8d675cdafbd7f` — `feat(home): open daily reading details from heatmap`.
- Os quadrados de dias passados no ActivityHeatmap agora respondem ao clique; dias futuros ficam desabilitados. A consulta só é feita depois da seleção de um dia — não há polling nem carregamento antecipado do histórico detalhado.
- A faixa do dia é calculada usando a timezone local do navegador e duas meias-noites consecutivas, com avanço por calendário para respeitar transições de horário de verão.
- O painel mostra o total diário vindo de `dailyReadCounts`, quantidade de obras, capítulos disponíveis para abrir no leitor e tempo somado das sessões contadas. Os registros são agrupados por obra/capítulo; os detalhes de importações agregadas ou sessões ocultadas que não fazem parte da consulta são informados separadamente.
- Os rótulos e tooltips do heatmap usam somente “chapter(s)”/“chapters”; removi a referência a “episodes” nesse gráfico. As novas mensagens foram adicionadas aos arquivos de inglês e chinês.
- Novo `activityDay.test.ts` cobre agrupamento por obra/capítulo, totais por sessões repetidas, limites de dia local e rejeição de datas inválidas.

### Validação e limites deste marco
- Moku Actions #628 / run `50923481310`, no commit `8324fa2`: **success**. `svelte-check` encontrou zero erros; checagem de i18n passou; os quatro novos testes passaram; o build de produção estático foi concluído. O log ainda reporta avisos Svelte no projeto, sem erros de diagnóstico.
- Tsunagu Actions #657 / run `50923189400`, no commit `b1432d9`: sandbox **success** e etapa `build / vet / test` **success**. Na última checagem deste registro, a etapa final de cross-compile ainda estava em execução; confirmar a conclusão do workflow antes de declarar a validação integral verde.
- A validação visual e funcional agregada no Windows permanece pendente: clicar em dias vazios, dias com sessões, dias cujo total veio de importação, abrir capítulo pelo detalhe, voltar/fechar painel e conferir fuso/dia local. Testar também em zoom de UI diferente.
- Nenhum Setup foi gerado. O histórico detalhado carrega apenas sob demanda e é limitado a 1.000 registros do dia. Nenhum dado original do Suwayomi foi alterado.
- O P0 de seek continua aberto: esta implementação não altera a geometria do seek nem comprova que os saltos errados foram resolvidos.

### Próxima sequência
1. Confirmar a conclusão do cross-compile do Tsunagu e corrigir caso haja falha.
2. Fazer uma rodada manual agregada no Windows para ActivityHeatmap, Recent Activity, Popular e seek, sem gerar instalador até o conjunto de validações estar pronto.
3. Depois, retomar a integração da migração à Busca Global, preservando os contadores e sem reconsultar desnecessariamente as fontes.


## 57. Busca Global como modo de migração individual — estado, contagens e inventário (21/12/2026)

Este marco fecha uma parte do fluxo de migração de uma obra individual. Não representa a migração em lote da extensão inteira.

### Implementação no Moku
- Commit funcional 65f9bb669d456e102c8a91f905448fa00553b732 — fix(migration): isolate global search state and reuse chapter inventory.
- Commit de correção 7bc30ae7505aaffc0b21e7d19801cfb3357b0f70 — fix(migration): stabilize scoped search teardown.
- A busca por destino iniciada pela ficha continua na aba Keyword da Busca Global, em modo de migração: mantém o título consultado, exclui a fonte de origem e usa o conjunto/ordem de idiomas definidos para a Busca Global. O banner também informa o total de capítulos da fonte original.
- O snapshot da Busca Global passou a ser separado por escopo: global para buscas normais e uma chave estável por migração (obra, extensão e entrada de origem). Até oito snapshots são mantidos em memória com LRU. Isso impede que navegar pelos candidatos sobrescreva resultados, páginas e scroll da busca normal.
- O escopo é capturado na montagem do KeywordTab; ao cancelar, a limpeza ocorre após a navegação de retorno, evitando que o teardown recapture a sessão cancelada no escopo global.
- Cada card visível do modo de migração continua usando o carregador compartilhado e limitado de inventário. A confirmação usa o mesmo ID canônico da extensão que os cards da Busca Global, compartilhando a chave extensionId + sourceEntryId do cache e evitando uma segunda consulta de inventário quando ele já está carregado/em voo.
- A contagem de destino é baseada na lista completa de registros de capítulos quando disponível, preservando extras/duplicatas da fonte; se a lista não estiver disponível, usa o chapterCount retornado nos detalhes. A comparação não deduplica capítulos por número.
- O total da fonte original é capturado da lista de capítulos já carregada na ficha e carregado junto da sessão de migração. A seleção do candidato e o retorno à busca preservam esse valor.

### Testes e CI
- Foi adicionado teste de isolamento: uma busca normal e uma migração com a mesma query mantêm resultados/scroll independentes; limpar a migração não remove o snapshot global.
- Moku Actions #629 / run 50927959624 no commit 65f9bb6: falhou em Svelte/TypeScript por narrowing de nulabilidade na limpeza da sessão. Corrigido imediatamente em 7bc30ae.
- Moku Actions #630 / run 50928262127 no commit 7bc30ae: completed/success. Diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção passaram.
- Não foi feita validação manual visual/funcional no Windows nem criado Setup. A rodada manual agregada ainda deve confirmar entrada em modo migração, contagem da origem/destino, navegação candidato → confirmar → voltar, cancelar e preservação da busca comum.

### Limite de escopo e próxima auditoria
- SourceMigrateModal.svelte é a migração em lote de várias obras para uma ou mais extensões-alvo; ela continua com seu próprio seletor/pesquisa/revisão e não foi alterada por estes commits.
- Portanto, este marco fecha/fortalece apenas a migração individual iniciada na ficha. Antes de mexer no fluxo em lote, auditar se o pedido de reaproveitar a Busca Global também se aplica a ele e como manter a seleção/resultado por título sem lançar buscas redundantes.
- Nenhum dado do Suwayomi foi tocado; nenhum Setup foi gerado.


## 58. Seek do Long Strip alinhado à linha de leitura (21/12/2026)

### Problema identificado
- No modo Long Strip, o salto programático usava `scrollIntoView({ block: "start" })`, colocando o início da página escolhida no topo da viewport.
- A página ativa, entretanto, é calculada por `PageView.measureScroll()` a partir da página que cruza a linha de leitura central (`READ_LINE_PCT = 0.50`). Em páginas mais baixas que a área visível, o topo da página escolhida e a página detectada na linha central podiam divergir logo após o salto.
- Isso explica uma inconsistência real de alinhamento/estado no Long Strip. Não é uma causa comprovada para todos os saltos incorretos relatados nos modos Single/Double.

### Implementação
- Moku commit `77c411862568c22f2c88b7272abef46078ab14bb` — `fix(reader): align long-strip seeks with the read line`.
- Moku commit `911951bc6ab56dde86ca8f5a8868baec16f2eeb1` — `fix(reader): narrow long-strip seek target element` (correção de tipagem após o primeiro CI).
- Novo helper `readLineAlignmentDelta` e `alignElementToReadLine` em `scrollHandler.ts`: calcula o ajuste necessário para colocar um ponto fracionário da página (0,5 para seek; qualquer fração para restauração) sob a linha de leitura existente.
- `LongstripViewer.scrollToFlatIndex` agora alinha o centro da página destino à linha de leitura, em vez de alinhar o topo.
- `PageView.scrollToFlatIndex` mantém o alinhamento durante o carregamento tardio de imagens com o mecanismo `holdPosition` que já existia. A proteção termina quando o usuário volta a interagir/rolar ou após o timeout; restaurações com offset próprio substituem o hold central.
- O alinhamento de restauração (`alignStrip`) usa o mesmo helper, para que seek e restauração compartilhem exatamente a mesma linha de referência.
- Novo `scrollHandler.test.ts` testa alinhamento do centro, restauração de fração, limites da fração e geometria inválida.

### CI e limites
- Moku Actions #631 / run `50929395445`: falhou em Svelte/TypeScript por passagem de `Element` onde o helper exige `HTMLElement`. Corrigido explicitamente em `911951b`.
- Moku Actions #632 / run `50929550031` no commit `911951b`: **completed/success**. Svelte/TypeScript, checagem i18n, testes unitários (incluindo os quatro novos) e build de produção passaram.
- Ainda precisa de validação agregada no Windows com páginas de formatos/aspectos diferentes, páginas que carregam lentamente, zoom de UI e navegação manual após o seek. Nenhum Setup foi gerado.
- **Não declarar o seek geral resolvido:** a mudança cobre o alinhamento no Long Strip. O relato de saltos nos modos Single/Double permanece em aberto até ser reproduzido/validado com os alvos anteriormente relatados. O guard de pointer/click existente permanece ativo; não houve alteração de mapeamento dos segmentos ou spreads.

### Próxima ação
- Na próxima rodada manual agregada: testar seeks Long Strip (incluindo páginas curtas e altas), confirmar estabilidade após imagens carregarem, e testar os mesmos alvos no modo Single/Double. Se Single/Double ainda saltar, coletar uma reprodução precisa do estilo, RTL, número mostrado/resultado e tipo de gesto antes de mudar a geometria.

## 59. FlareSolverr Managed sempre pronto no Moku Desktop (21/12/2026)

### Problema e comportamento esperado

- A flag `MOKU_AUTO_FLARESOLVERR=1` já era passada pelo launcher Windows do Moku, e Tsunagu promovia o modo `disabled` para `managed` quando apropriado. Entretanto, o supervisor antigo continuava aguardando o primeiro desafio Cloudflare para instalar/iniciar o serviço e encerrava o processo gerenciado depois de dois minutos sem uso. Isso deixava a primeira busca exposta ao tempo de instalação e readiness.
- O log histórico também mostrou a porta local 8191 já ocupada por outra instância FlareSolverr. O requisito é reutilizar uma instância externa válida sem adotar seu PID ou encerrá-la; uma porta ocupada por serviço não verificável continua sendo conflito, não autorização para assumir ou matar o processo.
- “Sempre pronto” significa manter o servidor HTTP do FlareSolverr disponível durante a sessão Moku. Não significa manter Chrome/Selenium ou uma sessão de browser rodando continuamente em idle. A resolução de cada desafio continua acontecendo sob demanda, e nem todo anti-bot/captcha é garantidamente resolvido.

### Implementação

- Tsunagu commit `bda2be43b560dc7a3b6c848665389814d9a66a83` — `feat(flaresolverr): keep desktop solver ready during session`.
- Foi adicionado `ApplyConfigWithAlwaysReady(mode, externalURL, keepReady)`. O caminho comum `ApplyConfig` continua chamando a variante com `false`, preservando o Managed sob demanda para servidores independentes. O Moku Desktop opta pelo modo sempre pronto usando as flags existentes `MOKU_AUTO_FLARESOLVERR=1` e `MOKU_KEEP_FLARESOLVERR_ACTIVE=1`.
- No Desktop, o supervisor começa em background ao configurar Managed. Instalação, preflight, inicialização e health-check não bloqueiam a prontidão do servidor/interface. O serviço é mantido durante a sessão e revalidado periodicamente; a política de idle stop permanece no caminho Managed tradicional, mas não é aplicada ao Desktop always-ready.
- Antes de exigir uma instalação empacotada, o manager verifica a instância local existente por `/health` e pelo endpoint raiz que anuncia versão. Uma instância válida é reutilizada sem download, sem adoção de PID e sem encerramento no shutdown. Se a porta estiver ocupada mas a identidade não puder ser verificada, o erro é reportado e nenhum processo externo é alterado.
- O estado do serviço preserva a versão anunciada pela instância externa, mesmo quando também existe uma cópia empacotada instalada. O painel de Server Settings já consulta o estado do solver periodicamente e apresenta estados como Downloading, Starting, Running e Error; não foi necessário introduzir polling novo na interface.
- Tsunagu commit `3acbacdf318bc32e9ffecf194023e49453365535` fortalece os testes: comprova reutilização de serviço local sem instalação empacotada e comprova que a versão externa real não é substituída pela versão pinned da cópia local.
- Moku commit `6d3eeefb7372689212f1fb9d17f64933c0b52a9a` atualiza o comentário do launcher para descrever corretamente o serviço pronto durante a sessão e o trabalho de browser sob demanda. O launcher já passava `MOKU_AUTO_FLARESOLVERR=1`; nenhum novo ajuste de configuração do usuário é necessário.

### Testes, CI e limites

- Foram acrescentados `TestAlwaysReadyManagedSupervisorStartsAtStartupAndStaysReadyWithoutDemand` e `TestAlwaysReadyManagedStartupReusesExternalLocalFlareSolverr`; a cobertura de status verifica a versão externa com uma instalação empacotada presente.
- Tsunagu PR Action #660 concluiu **success** nos dois jobs (sandbox/Gradle e backend, incluindo cross-compile) para a implementação inicial `bda2be4`.
- Para o commit de cobertura `3acbacd`, Actions #661 (push, run `50934412033`) e #662 (PR, run `50934418529`) concluíram **success completos** nos dois jobs: sandbox/Gradle e backend (build, vet, testes e cross-compile). O CI integral desta implementação está verde.
- Moku Action #633 / run `50934419012`, no commit `6d3eeef`: **success** (checagem frontend, testes e build estático de produção).
- A PR #1 do Tsunagu permanece aberta como draft, base `main`, head `work/windows-desktop`; não houve merge nem alteração de `main`/upstream.
- Ainda falta validação manual agregada no Windows com Moku Test: confirmar que o estado chega a Running antes da primeira navegação; testar uma fonte que acione Cloudflare; repetir com uma instância externa válida já aberta na porta 8191; fechar o Moku e confirmar que apenas o processo iniciado pelo próprio manager é encerrado e que o processo externo permanece ativo. O estado Running confirma prontidão do serviço, não sucesso universal contra todos os desafios.
- Nenhum Setup foi gerado. Nenhum perfil/dado do Moku Test ou dado original do Suwayomi foi alterado nesta etapa.

## 60. Leitor — nitidez do zoom paginado e rolagem contida no seletor (21/12/2026)

### Auditoria e hipótese de renderização

- SingleViewer e DoubleViewer aplicavam `transform: scale(zoom)` ao wrapper da página, com `will-change: transform`; Long Strip já usa CSS `zoom` no conteúdo da imagem. O uso do transform cria uma camada composta que pode ampliar o raster já pintado no tamanho anterior. Isso é uma hipótese técnica fundamentada na diferença do pipeline entre os estilos, não uma comprovação visual da causa no Windows.
- A alteração padroniza Single/Double com zoom de layout no wrapper. O transform permanece apenas para pan. O deslocamento é dividido pelo fator de zoom para manter o mesmo movimento visual na tela.
- Nenhum URL, byte de imagem original, cache de imagens, carregamento, decodificação ou download foi alterado.

### Implementação

- Moku commit `100d919865b7906c13622a4327461f388594afe7` — `fix(reader): repaint paged images at zoomed layout size`.
- `SingleViewer.svelte` e `DoubleViewer.svelte` usam agora `zoom:${zoom}` no wrapper e `transform:translate(...)` somente para pan.
- O cálculo puro `zoomPanOffset` conserva a translação em pixels visuais e protege valores inválidos. Após a primeira falha do CI, foi isolado em `readerZoomLayout.ts`, sem importar o estado do leitor. Os dois viewers e o teste importam o mesmo módulo sem dependências.
- Moku commit `43ae4556d3e5f0ce0670dbef23ef5486589b7122` — `fix(reader): isolate pure zoom layout helper for tests`.
- Foram adicionados testes para pan positivo/negativo, offsets fracionários e zoom inválido.
- No ChapterPicker, a rolagem inicial do item selecionado usava `scrollIntoView({block:"center"})`, que pode ajustar também ancestrais scrolláveis. O seletor agora calcula o offset central e escreve apenas em `listEl.scrollTop`. `.list` é seu próprio offset parent; menu/leitor/página externa não são alvos de rolagem.
- Moku commit `7c459fa44a700516b0097847c7861e90e4e779ec` — `fix(reader): keep chapter picker auto-scroll inside its list`. Os testes cobrem centralização, limites superior/inferior, lista curta e valores fracionários/inválidos.

### CI, falhas e limites

- Moku Action #634 / run `50943801423`, no commit `100d919`: diagnósticos Svelte/TypeScript e traduções passaram; 336/337 testes passaram. O único erro foi o Node ESM ao carregar `zoomHelpers.test.ts`: o teste importava `zoomHelpers.ts`, que puxa `mangaReader.svelte.ts` e a cadeia `server-adapters/tsunagu/meta`. O teste falhou ao carregar dependências, antes de executar as asserções da matemática de pan.
- A correção foi separar a função sem dependências em `readerZoomLayout.ts`; não se alterou o cálculo para mascarar a falha. Moku Action #635 / run `50944304824`, no commit `43ae455`: diagnósticos, traduções e testes concluíram success; o run foi cancelado durante o build de produção quando chegou o commit seguinte, portanto não conta como validação integral.
- Moku Action #636 / run `50944418849`, no HEAD `7c459fa`: **completed/success** — diagnósticos Svelte/TypeScript, traduções, testes unitários e build frontend de produção.
- Não houve validação visual/manual no Windows nesta etapa. A hipótese de nitidez ainda precisa ser confirmada em Moku Test, inclusive em 90%, 100%, 110%, 125% e 150%, ida/volta para 100%, zoom com cursor, pan, modos Single/Double, Fit Width/Height/Screen/Original e comparação com Long Strip.
- O seletor de capítulos agora evita rolar ancestrais; isso não comprova que a seleção errada de capítulo relatada no teste #28 foi causada por `scrollIntoView`. Ainda é necessário testar a linha 13 de 36, a região da 28 e confirmar que o item mostrado é exatamente o capítulo aberto.
- **Seek geral permanece aberto:** a alteração não mexe na geometria de ReaderProgressBar nem no mapeamento de spreads. Os alvos de página 20/33, 28 e 34/46 em Single/Double ainda precisam de reprodução/validação manual; não declarar resolvido por esta mudança.
- Nenhum Setup foi gerado; nenhum dado original do Suwayomi foi tocado.


## 61. Migração em lote — descoberta de candidatos pela Busca Global (21/12/2026)

### Implementação

- A auditoria confirmou que a migração individual já reaproveitava a Busca Global, mas `SourceMigrateModal.svelte` ainda fazia a própria busca em matriz título × fonte. O fluxo em lote foi integrado à aba Keyword da rota `/browse?tab=keyword`, sem criar um segundo mecanismo de busca.
- A pessoa escolhe as fontes de destino no modal existente; a Busca Global passa a trabalhar uma obra da biblioteca por vez, respeitando o conjunto de fontes escolhido, o tipo de conteúdo e a participação/idiomas configurados para a busca global.
- Ao escolher um resultado, o candidato e sua similaridade são gravados no mesmo `SourceMigrationDraft` já usado pela revisão. A navegação avança para a próxima obra ainda sem destino; é possível pular uma obra ou retornar à revisão antes de terminar.
- Cada título usa um namespace de snapshot próprio, evitando misturar resultados, filtros e posição de rolagem entre obras com consultas iguais. A revisão reabre o modal da extensão e reconstrói as escolhas salvas.
- A matriz de tarefas já fica marcada como concluída nesse fluxo, para que a restauração da revisão não dispare novamente a busca antiga título × fonte. O fluxo de execução da migração no servidor, a retomada de jobs, snapshots de capítulos e transferência de progresso/bookmarks continuam no modal existente.
- O estado é salvo pela persistência de migração já existente, vinculada à URL do servidor. Não foi alterado o backend Tsunagu, o formato de backup, a base original do Suwayomi ou dados da biblioteca original.

### Commits, CI e limites

- Moku commit `1fe1470af53bf5b011fe50cff132ba6f9b8b8793` — `feat(migration): use Global Search for batch candidates`.
- Moku commit `13bbf48c32c2639a94276e0044e5371559fed0a3` — `fix(migration): streamline Global Search review controls`; simplifica os controles de retorno e remove a ação redundante.
- Moku Action #637 / run `50947615584`, no primeiro commit: **completed/success** — diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Moku Action #638 / run `50947811994`, no HEAD final `13bbf48`: **completed/success** — testes unitários e build frontend de produção também concluíram; o job integral passou.
- Não foi gerado Setup. A alteração ainda precisa de validação funcional no Moku Test: migrar um grupo com várias obras, escolher destinos pela Busca Global, conferir fontes/idiomas habilitados, selecionar candidatos, pular uma obra, retornar à revisão, reabrir a pesquisa de itens sem correspondência e confirmar que escolhas e filtros não se misturam.
- Antes de executar uma migração real, validar em perfil de teste/backup: progresso, favoritos/bookmarks, capítulos especiais e retomada após fechar/reabrir. A conclusão do CI não substitui essa rodada manual; nenhum dado original do Suwayomi foi alterado nesta etapa.

### Próxima ação

- Fazer a rodada agregada de migração em lote no Moku Test e verificar persistência/retomada sem consultas duplicadas. Depois, continuar as pendências P0 de navegação/seek Single e Double, zoom visual e desempenho da biblioteca/pesquisa, sem presumir que os testes automatizados validaram comportamento visual ou dados reais.


## 62. Migração em lote — “Pular por enquanto” preserva a elegibilidade (21/12/2026)

### Correção

- A revisão do fluxo recém-integrado encontrou uma diferença semântica: a ação apresentada como “Skip title” setava `excluded: true` no `SourceMigrationDraft`. Isso transformava um simples pulo da busca atual em exclusão definitiva da obra da migração.
- O botão agora se chama **“Skip for now”**. O item mantém `excluded: false`, não recebe destino e continua no rascunho como pendente; o fluxo apenas avança para a próxima obra da sequência. Depois, a ação **Search missing titles globally** pode pesquisar novamente esse título.
- A decisão de índice seguinte, a geração das chaves da matriz de tarefas e a transição de “pular por enquanto” foram extraídas para `batchMigrationSearch.ts`, sem dependências de UI. Os helpers usam o mesmo `sourceMigrationTaskKey` do mecanismo de migração.
- A revisão também corrigiu a estrutura de `keywordSearchSession.test.ts`: o teste de isolamento por lote ficou como teste de nível superior, não aninhado dentro do teste de migração individual.

### Commit e CI

- Moku commit `3b73ffe0d676cfcd75dac221305cd67ed9475dae` — `fix(migration): keep skipped titles eligible for later search`.
- Foram adicionados `batchMigrationSearch.ts` e `batchMigrationSearch.test.ts`, com testes para identidade das chaves, avanço que ignora correspondidos/excluídos, reentrada do título pulado na busca seguinte, preservação dos demais itens e limites do índice.
- Moku Action #641 / run `50948899089`, no commit `3b73ffe`: **completed/success** — diagnósticos Svelte/TypeScript, traduções, testes unitários e build frontend de produção.
- Tsunagu não recebeu mudança de código. O Action documental #663 / run `50947996140` continua em execução na etapa backend cross-compile; backend build/vet/test e sandbox Gradle já concluíram success na última consulta.

### Limites e próxima validação

- A CI prova a correção da lógica isolada, mas ainda não substitui validação de interação no Moku Test. Na rodada agregada, pular uma obra, terminar o restante, retornar à revisão e usar **Search missing titles globally**; confirmar que a obra pulada volta a ser pesquisável, enquanto obras explicitamente excluídas permanecem fora da fila.
- Confirmar também que os resultados escolhidos antes do pulo permanecem associados aos IDs originais e que fechar/reabrir o aplicativo recupera o rascunho. Não executar migração real em biblioteca original durante a primeira validação.
- Nenhum Setup foi gerado. Nenhum dado original do Suwayomi, banco, backup ou estado de leitura foi alterado.

## 63. Busca Global — limitar prioridade de capas e concorrência da paginação (21/12/2026)

### Otimizações implementadas no Moku Desktop

- A auditoria do `KeywordTab.svelte` encontrou que a prioridade alta de imagens era calculada com índice local de cada fonte (`index < 12`). Como cada trilho renderiza inicialmente seis cards, isso podia marcar até seis capas por fonte como `fetchpriority=high`, escalando com a quantidade de extensões habilitadas.
- Moku commit `b4c8e9163092f33881d07cce08e7e0a0cda3b834` — `fix(search): cap high-priority keyword covers globally` — calcula a prioridade depois de ordenar os grupos e usa um índice global. Só os primeiros oito cards da Busca Global recebem prioridade alta; as outras capas continuam com carregamento lazy e prioridade normal. Não foram removidos resultados, alterados filtros/ordenação, reduzida a página de cada fonte ou modificados cache e URLs de capas.
- A revisão do mesmo caminho encontrou que `kwLoadMore` usava `Promise.allSettled` sobre todas as fontes com mais páginas, disparando uma requisição simultânea por fonte. A paginação agora reutiliza `runKeywordTasks`, com o limite existente de quatro tarefas concorrentes e `finally` para sempre limpar o estado de carregamento.
- Moku commit `2d4a779ae17612066defe528bbe3ac2a848b5d2e` — `perf(search): bound keyword pagination concurrency` — preserva a deduplicação por ID, a ordenação por relevância, os cursores de página por fonte e o tratamento de cancelamento/erro.

### Testes e CI

- O teste `keywordSearchPolicy.test.ts` cobre o limite global de oito capas prioritárias simulando vinte trilhos com seis resultados cada, além de entradas inválidas/fora do limite.
- A paginação usa o mesmo helper `runKeywordTasks` cujo teste automatizado verifica que a concorrência máxima não excede quatro e que tarefas pendentes deixam de ser agendadas após cancelamento.
- Moku Action #645 / run `50949950480` no commit `2d4a779`: **completed/success** — diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Tsunagu Action #664 / run `50949135684` no head documental anterior: **completed/success** — backend build/vet/test, cross-compile e Gradle/sandbox.
- Nenhum código do backend Tsunagu, schema GraphQL, banco, biblioteca, backup ou dados originais do Suwayomi foi alterado neste marco.

### Limites e validação manual

- O CI confirma compilação e lógica testada, mas não mede ganho real de CPU/RAM nem substitui a rolagem longa no Moku Test. Na próxima rodada Windows, validar uma busca com muitas fontes habilitadas, conferir que somente oito cards recebem prioridade alta no conjunto inteiro e observar que o carregamento de páginas seguintes mantém no máximo quatro requisições concorrentes.
- Comparar cache frio/quente e fluidez ao percorrer vários trilhos; não alegar redução medida de memória sem capturar a mesma sessão/profiler antes e depois. Nenhum Setup foi gerado nesta etapa.

## 64. Busca Global — expansão incremental independente por fonte (21/12/2026)

### Correção de renderização

- A auditoria identificou que a renderização progressiva usava um único sentinel no fim da lista vertical. Ao entrar na margem de interseção, o componente aumentava o mesmo `renderCount` para todos os resultados de todas as fontes, acrescentando seis cards por fonte no mesmo passo. Com muitas extensões, uma única expansão podia montar centenas de componentes, thumbnails e listeners mesmo que a pessoa estivesse consultando apenas um trilho horizontal.
- Moku commit `095c882fe4cfe3cd881f993100a72ebe7340c76e` — `perf(search): expand result rails independently` — substitui o contador global por contadores independentes, identificados pelo ID da fonte. Cada trilho horizontal recebe seu próprio sentinel no fim dos cards já renderizados; o próximo grupo de seis só é montado quando esse sentinel se aproxima do fim visível daquele trilho. A observação usa o próprio `sourceGroupGrid` como root, com margem de pré-carregamento horizontal de 240 px.
- A paginação remota continua separada: o sentinel vertical da página ainda chama `kwLoadMore`, que carrega a próxima página das fontes pelo pool limitado a quatro tarefas. A alteração afeta somente quantos resultados já recebidos são montados no DOM; não corta resultados, não muda consultas, filtros, ordem, relevância ou concorrência de rede.
- O snapshot da Busca Global agora guarda `renderCounts` por source ID, preservando o nível de expansão de cada trilho ao abrir uma ficha e voltar. Snapshots antigos sem esse campo continuam usando o `renderCount` legado como fallback. Os contadores expandidos continuam limitados ao número de resultados disponíveis em cada fonte.

### Testes e CI

- Foi adicionado teste de snapshot para conferir persistência independente de contagem por fonte e que a cópia restaurada não consegue alterar o snapshot salvo.
- Os helpers de contagem e expansão incremental mantêm testes próprios; o teste de ordenação e contagem da Busca Global continua preservando descobertas duplicadas de fontes diferentes.
- Moku Action #648 / run `50951023024` no commit `095c882`: **completed/success** — diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Nenhum código do backend Tsunagu, banco, cache de biblioteca ou dado original do Suwayomi foi alterado neste marco.

### Limites e validação manual

- A CI valida tipos, lógica pura, snapshot e build, mas não substitui teste de interação/scroll no Moku Test. Validar trilhos curtos e longos, arraste com mouse, roda/trackpad e touch; conferir que rolar uma fonte não expande outras, que a próxima leva entra perto do fim horizontal e que voltar da ficha restaura o nível de expansão e o scroll.
- Verificar também a busca com muitas fontes e comparar fluidez/uso de memória em uma sessão equivalente. Não declarar ganho medido de CPU/RAM sem profiler ou Session Performance comparável. Nenhum Setup foi gerado nesta etapa.

## 65. Busca Global — contar resultados sem criar array achatado (21/12/2026)

- A UI precisava apenas do total de resultados para o texto do cabeçalho, mas calculava esse número com `kw_results.flatMap(row => row.mangas)`. Isso criava uma nova lista de referências para todos os resultados sempre que uma fonte atualizava ou uma nova página era incorporada.
- Moku commit `5a0e9c2d35a1cbaa950d39b3c60f2b5cdb70caad` — `perf(search): count results without flattening rows` — substitui a alocação por `countKeywordResults`, uma soma direta das quantidades por fonte. O total exibido preserva a regra de contar resultados repetidos de fontes diferentes como descobertas distintas.
- Teste novo cobre fontes com resultados duplicados entre si e grupos vazios; nenhum resultado é filtrado ou removido. Moku Action #647 / run `50950720428`: **completed/success**, incluindo diagnósticos, traduções, testes unitários e build de produção.
- A alteração só elimina a cópia temporária usada pela contagem; não muda dados, paginação, ordenação, snapshots ou a apresentação dos cards. Nenhuma medição de CPU/RAM foi atribuída a esse ajuste isolado.

## 66. Home — seleção linear da atividade recente e cancelamento correto do seek (21/12/2026)

### Home / Recent Activity

- A lista Recent Activity exibe até cinco obras diferentes, mas selecionava a primeira sessão de cada obra com `filter((s, i, arr) => arr.findIndex(...) === i).slice(0, 5)`. Isso executava uma nova busca pelo histórico para cada sessão e podia percorrer o histórico inteiro repetidamente, embora a UI só precisasse de cinco obras.
- Moku commit `e5f3be8538a4623774ba82a5da7b1793136958a9` extrai `firstUniqueMangaSessions`: uma única passagem com `Set`, mantém a primeira sessão de cada manga na ordem mais recente recebida e para assim que encontra o limite de cinco. A contagem deixa de ser O(n²) em históricos longos e fica O(n) no pior caso, podendo encerrar antes ao encontrar cinco títulos diferentes.
- Os testes cobrem ordem/primeira ocorrência, limite, lista vazia, limite zero e ausência de mutação do histórico. Este ajuste otimiza a seleção das entradas; não substitui a validação visual de capas em Recent Activity nem altera sessões, histórico, IDs ou progresso.

### Leitor / evento de pointercancel

- A auditoria encontrou que `SeekActivationGuard.finishPointer` encerrava o pointer ativo mas preservava `clickPending` em todos os casos. O evento `pointercancel` não gera o click nativo que a proteção espera consumir; assim, o próximo clique físico independente podia ser descartado como se fosse o click tardio do gesto anterior.
- Moku commit `e5f3be8538a4623774ba82a5da7b1793136958a9` permite informar se um click nativo ainda é esperado. Moku commit `e310f700774b1052a7c7c370b928604818a37b91` conecta o argumento ao `commit` do `ReaderProgressBar`: pointerup preserva a proteção do click subsequente; pointercancel limpa o estado pendente.
- Teste novo verifica que um gesto cancelado não suprime o próximo click independente; os casos anteriores de pointerup, teclado e ponteiro não correspondente continuam cobertos.

### CI e limites

- Moku Action #652 / run `50957174275` no commit `e310f700774b1052a7c7c370b928604818a37b91`: **completed/success** — Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Esta correção não resolve o P0 separado de mapeamento do destino no seek Single/Double. Permanecem obrigatórios os testes de alvos 20/33, 28 e 34/46; clique e arraste; RTL; escalas/larguras diferentes; e a confirmação do nome/ID do capítulo aberto. Não atribuir a causa dos saltos à seleção por capítulos nem alterar geometria sem reprodução.
- ActivityHeatmap, Recent Activity, restauração de Popular, migração real e desempenho da Busca Global ainda precisam de validação agregada no Moku Test. Nenhum Setup foi criado; nenhum dado original do Suwayomi foi tocado.


## 67. Popular — preparar apenas os cards já renderizados (21/12/2026)

- A lista Popular podia acumular até 3.000 obras, mas o componente pai calculava `popular_raw.map(...)` e criava um novo objeto com `_priority` para cada obra em toda atualização, embora a interface montasse inicialmente apenas 48 cards e expandisse progressivamente.
- A prioridade de capa só era consumida pelo `Thumbnail` dos cards que estavam efetivamente renderizados. Moku commit `b8d33380a96cb14b0626655b92fca9df347e1c53` remove a cópia de toda a coleção no `Search.svelte`, passa a lista original ao `KeywordTab` e aplica o recorte antes de preparar os objetos visíveis.
- A ordem dos resultados, o limite de oito capas com prioridade alta, a quantidade inicial, a expansão progressiva e os dados de origem permanecem iguais. A preparação agora trabalha apenas com o conjunto atualmente montado, em vez de reconstruir metadados para até 3.000 obras por atualização.
- Testes novos usam uma coleção de 3.000 itens e verificam o limite renderizado, a ordem, as oito prioridades altas, a prioridade normal dos demais, a ausência de mutação da lista original e limites vazios/inválidos.
- Moku Action #654 / run `50959474961`: **completed/success** — diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Nenhuma alteração no backend Tsunagu, nas fontes, no banco, no cache, na biblioteca ou nos dados originais do Suwayomi. Nenhum Setup foi gerado. A validação integrada no Windows e a medição equivalente de CPU/RAM continuam pendentes; não declarar ganho quantitativo sem profiler.


## 68. Biblioteca — menu completo de pastas, rolagem interna e ação New Folder sem + duplicado (21/12/2026)

- O menu contextual da obra limitava as pastas às quatro mais frequentes e escondia as demais num submenu `More folders N`. Agora passa todas as `libraryState.visibleFolders` diretamente ao menu, seguindo a ordem salva que a Biblioteca já usa (pasta padrão, ordem fixada e `sortOrder`). Se a obra pertence à pasta atualmente aberta, essa pasta aparece primeiro e mantém o rótulo de remoção `Remove from [folder]`; as demais preservam a ordem entre si.
- Moku commit `8619b9391f060ce7f3e59d82bb257492ae1ab3d5` extrai `orderLibraryContextFolders`, remove o limite de quatro e adiciona testes para pasta ativa no topo, preservação da ordem das demais, IDs ausentes e ausência de mutação da lista de entrada.
- O `ContextMenu` recebe a opção `scrollable` nas superfícies da Biblioteca. Calcula uma altura máxima com base na viewport e no zoom, posiciona após aplicar o limite e mantém a rolagem dentro do próprio menu. Nomes extensos podem quebrar linha em vez de ficarem truncados ou empurrarem o menu para fora da tela.
- A ação `New Folder` já tinha ícone `Plus`, mas a tradução `series.actions.newFolder` também começava com `+`. O texto foi corrigido em inglês e chinês; permanece um único sinal visual.
- Moku Action #656 / run `50960315549`: **completed/success** — diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- A alteração não modifica estrutura de pastas, associações, membership, frequência, ordem persistida, dados do servidor ou a biblioteca. É somente apresentação/ordenação do menu. Validação visual e navegação por mouse/teclado no Moku Test ainda pendentes; nenhum Setup foi gerado e nenhum dado original do Suwayomi foi tocado.


## 69. Leitor — captura de click após arraste e coerência entre slots Double e páginas físicas (22/12/2026)

### Click nativo após arraste
- Quando o ponteiro começava num segmento da barra e terminava em outro, o navegador podia direcionar o evento `click` ao ancestral comum dos dois botões, e não ao botão que continha o handler local. A proteção de clique duplicado era consumida apenas no handler do segmento e podia permanecer pendente, bloqueando o próximo clique físico.
- Moku commit `d0511bd86f2fc96d5ff08d4fcc43a257a147eb36` arma uma captura de um único click nativo no nível da janela após `pointerup`. O evento é consumido antes de alcançar qualquer controle; clicks de teclado (`detail === 0`) continuam preservados. O listener é removido ao ser consumido ou ao destruir o componente.
- Testes cobrem o click cujo alvo é o ancestral comum após arraste entre irmãos, o consumo único e a preservação do caminho de teclado. Moku Action #658 / run `51002004920`: **completed/success** — diagnósticos Svelte/TypeScript, traduções, unit tests e build de produção.

### Double — impedir mistura entre slot e página física
- A barra usa o índice do slot (uma dupla no modo Double), enquanto o estado do leitor usa o primeiro número de página física do grupo. Antes, se `pageGroups` estivesse temporariamente vazio durante a atualização do layout, `sliderMax` caía no total de páginas físicas e `jumpSlot` podia tratar o slot como se já fosse página física.
- Moku commit `8cb363a6cdb95de02dbdb9db87302288e04992f7` remove esse fallback: em Double, a barra só expõe os slots existentes em `pageGroups`; `resolveSeekSlotTarget` converte slot para a primeira página física do grupo e retorna `null` quando o grupo não está pronto ou não existe. Single e Long Strip continuam enviando página local diretamente.
- A construção de grupos foi extraída para `pageGroups.ts`. O modo com offset não cria mais a página 2 fantasma quando o inventário contém somente uma página, e uma lista vazia gera zero grupos.
- Testes percorrem inventários de 0 a 128 páginas, com offset ligado/desligado, verificando que cada página física existente aparece exatamente uma vez, em ordem, sem páginas inexistentes; também cobrem alvos Single/Long Strip, slots Double válidos e slots indisponíveis. Moku Action #659 / run `51002300161`: **completed/success** — diagnósticos, traduções, unit tests e build frontend de produção.

### Limites e validação que permanece aberta
- As duas correções resolvem a captura do click gerado pelo navegador e removem a conversão insegura quando os grupos Double ainda não estão disponíveis. **Não declarar resolvido o P0 dos saltos relatados pelo usuário** (alvos 20/33, 28 e 34/46) antes da rodada no Moku Test.
- Ainda é obrigatório testar click e arraste, primeiro/meio/último slot, Single e Double, offset ligado/desligado, RTL, zoom e larguras diferentes; após cada ação confirmar o número físico e o capítulo exibidos. Se algum alvo ainda divergir, coletar a reprodução exata para continuar o rastreamento.
- Nenhum Setup foi gerado, nenhuma alteração foi feita no backend Tsunagu e nenhum dado original do Suwayomi foi tocado.

## 70. Leitor — impedir fallback de seek para outro capítulo no Long Strip (22/12/2026)

- A auditoria de `navigation.jumpToPage` encontrou um fallback perigoso: quando `activeChapterId` não correspondia a nenhum chunk carregado, o Long Strip tratava a página local como índice da primeira parte da tira. Isso podia levar a outra página/capítulo quando a identidade ativa estivesse stale ou incompleta.
- Moku commit `87296d2453ff665cd7afbb1d49fff6a31566f419` extrai `resolveStripSeekIndex`: só calcula o índice achatado quando o ID do capítulo corresponde exatamente e a página é inteira e está dentro do número de páginas daquele chunk. Capítulo ausente/vazio ou página inválida/fora do limite retorna `null`; `jumpToPage` não rola a tira nem escolhe outro chunk por fallback.
- Moku commit `f0b00090d740450b006984a593c323cd488e9511` corrige o import do helper no arquivo de teste após a primeira execução do CI apontar o símbolo não importado.
- Testes cobrem primeira/última página em vários chunks, offset acumulado, capítulo ausente, ID vazio, página zero/fracionária e página acima do limite.
- Moku Action run `51005372551` (commit `87296d2`) falhou no `svelte-check` pelo import ausente no teste. Após a correção, run `51005541903` no HEAD `f0b0009`: **completed/success** — Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build.
- **Limite:** defesa adicional para identidade/alvo stale no Long Strip; não prova que explica todos os saltos originais do seek em Single/Double/Long Strip (20/33, 28 e 34/46). A validação interativa no Moku Test continua obrigatória.
- Nenhum código do Tsunagu foi alterado neste bloco. Sem Setup/instalador e sem tocar nos dados originais do Suwayomi.


## 71. Tsunagu / Biblioteca — compartilhar agregação dos contadores de capítulos (22/12/2026)

- A auditoria dos resolvers da Biblioteca confirmou que `chapterCount`, `unreadCount` e `bookmarkedCount` usavam três agregações SQL independentes, embora todas filtrassem as fontes ativas. Tsunagu agora resolve os três campos por meio da consulta agrupada `LibraryChapterMetricsByMediaIDs` e do DataLoader compartilhado `ChapterMetricsByMedia`: os IDs de mídias solicitados são agrupados e os três contadores vêm de uma mesma consulta por lote/request.
- As regras existentes foram preservadas: `chapterCount` conta todos os capítulos das fontes ativas; `unreadCount` mantém a deduplicação de números positivos e a regra de leitura concluída por ID ou número, enquanto capítulos sem número/zero continuam contados individualmente; `bookmarkedCount` conta capítulos marcados nas fontes ativas. Uma fonte alternativa que não esteja em `active_sources` não entra nesses totais.
- `downloadedCount` permanece separado intencionalmente: ele verifica arquivos de download existentes no armazenamento e não representa a mesma métrica de capítulos do banco.
- O teste `TestLibraryChapterMetricsMatchExistingQueries` cria uma obra com fontes ativa e alternativa, capítulos de número duplicado, NULL/zero, leitura concluída e bookmark, além de uma obra vazia. Ele compara o DataLoader novo com os métodos anteriores e verifica os totais esperados (5 capítulos, 3 não lidos e 1 marcado), sem contar a linha da fonte alternativa.
- Implementação no Tsunagu, consolidada no HEAD `85be852366cb195d7df3f2bc7ae9e309aa213cf6`. Push Action `51016127890` e PR Action `51016139060`: **success completos** nos dois workflows, incluindo backend build/vet/test, cross-compile e testes Gradle do sandbox.
- A mudança reduz de três para uma as consultas agregadas que alimentam esses três campos por lote; isso é uma redução objetiva do número de consultas, não uma medição de latência ponta a ponta. O próximo perfil integrado deve observar `graphql_loader_perf` para `LibraryChapterMetricsByMedia` e comparar tempos/carga em condições equivalentes, incluindo cache frio e quente.
- Sem migração ou alteração do schema público. A consolidação no backend Tsunagu não exigiu ajuste correspondente no frontend Moku; nenhum dado/banco original do Suwayomi foi modificado. Tsunagu PR #1 continua aberta como draft, base `main`, sem merge.

## 72. Biblioteca — preservar data de adição ao mapear respostas GraphQL (22/12/2026)

- A consulta da Biblioteca no Moku já solicitava `addedAt`, mas `mapEntryToManga` não copiava esse valor para `Manga.addedAt`. Como a ordenação `dateAdded` compara timestamps numéricos em milissegundos, as obras chegavam ao comparador sem data (tratadas como zero), fazendo essa opção de ordenação perder o propósito.
- O schema GraphQL do Tsunagu declara `Media.addedAt: Time` como anulável. O tipo do cliente `LibraryEntry.addedAt` agora reflete o contrato como `string | null` (sem alterar `Repository.addedAt`, que continua obrigatório); o mapper converte timestamps ISO válidos com `Date.parse` e só publica o número quando finito. Valor `null` ou inválido fica como `undefined`, sem contaminar a ordenação com `NaN`.
- Moku adiciona `src/lib/core/manga.test.ts`, cobrindo ordem entre duas datas válidas e entradas `null`/inválidas. Commit final `44e16e6c6657c1bd960da0c7091d3c7e249d1d26`. Action `51039738911`: **success integral** — diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Esta correção restaura a semântica do filtro/ordenação por data de adição; não altera a consulta SQL, o volume de dados carregados nem prova redução no tempo de carregamento da Biblioteca. A auditoria e a medição do gargalo de carregamento permanecem separadas.
- Nenhuma migração, alteração no schema do servidor, mudança nos dados de biblioteca ou Setup/instalador. Os dados originais do Suwayomi não foram tocados.

## 73. Biblioteca — corrigir filtro de marcados e evitar DataLoaders que a listagem não usa (22/12/2026)

- O Moku já oferecia o filtro `bookmarked` em `library.svelte.ts`, mas a seleção GraphQL da Biblioteca não solicitava `bookmarkedCount` e `mapEntryToManga` não preenchia `Manga.bookmarkCount`. O filtro acabava avaliando zero para todos os itens. A listagem agora solicita `bookmarkCount: bookmarkedCount`, o mapper transporta o número e um teste cobre esse mapeamento. O backend reutiliza o contador da consulta/DataLoader compartilhado `ChapterMetricsByMedia` documentado na seção 71; não foi criado um loader ou SQL extra para bookmarks.
- Auditoria dos consumidores da listagem confirmou que os cartões, a barra/filtros, o painel de tracking e a tela de downloads não leem `genres`, `tags` nem o objeto aninhado `source`. A constante `LIST_ITEM_FIELDS`, usada por `library()` e `orphanedDownloads()`, deixou de selecionar esses três campos. `LibraryEntry.genres` e `tags` são opcionais e o mapper fornece arrays vazios; `source` não é mais materializado na entidade de listagem. `extensionId` já vem no item principal, então a seleção redundante `source { id }` e seu fallback foram removidos (com `null` normalizado para `undefined`). Consultas de detalhe continuam podendo selecionar tags, gêneros e fonte quando realmente precisam desses dados.
- Esses campos selecionados anteriormente acionavam três DataLoaders independentes — `GenresByMedia`, `TagsByMedia` e `ExtensionByID` —, cada um com sua consulta SQL em lote por operação GraphQL. Deixá-los fora da listagem evita essas três consultas por chamada de `library()`/ `orphanedDownloads()`. Trata-se de uma redução verificável de consultas executadas, não de uma medição de latência ponta a ponta.
- Testes em `src/lib/core/manga.test.ts` cobrem o transporte de `bookmarkCount`, defaults vazios para tags/gêneros não solicitados e ausência de detalhes aninhados da extensão. Código final Moku `8effa335e120944dde3168b30bcbf4add013f254`; Actions `51040807080`, `51041134981` e `51041697812` concluíram **success**; o último executou diagnósticos Svelte/TypeScript, traduções, testes unitários e build frontend de produção na árvore completa.
- Nenhuma alteração no schema GraphQL público ou no banco, nenhuma migração e nenhum dado original do Suwayomi tocado. Sem Setup/instalador neste marco.

## 74. Biblioteca — reduzir texto longo transferido na listagem (22/12/2026)

- A auditoria dos consumidores da Biblioteca confirmou que cartões, filtros, menu de contexto e painel de tracking não exibem nem usam `description`, `author` ou `artist`. Esses três campos de texto longo foram retirados de `LIST_ITEM_FIELDS`, seleção compartilhada por `library()` e `orphanedDownloads()` no Moku.
- No tipo `LibraryEntry`, os três campos passam a ser opcionais. `mapEntryToManga` continua aceitando respostas completas e também responde corretamente quando a listagem omite os textos; as consultas de detalhe `queryLibraryEntry()` continuam solicitando descrição, autor e artista quando uma tela realmente precisa desses dados.
- Teste adicionado em `src/lib/core/manga.test.ts`: `maps list entries when long-form detail text was not requested`. Commit Moku `f73b06fb04cac3d4738c322653b88d225c20c6a9`; Action `51043656031`: **success integral** — Svelte/TypeScript, traduções, testes unitários e build de produção.
- Esta redução corta payload GraphQL repetido e parsing/objetos de texto longo ao montar cada lista; não elimina uma consulta SQL adicional nem constitui benchmark de latência. O tamanho do ganho depende do tamanho das sinopses/metadados existentes.
- Sem alteração no Tsunagu, schema público, banco, migrações, dados originais do Suwayomi ou Setup.

## 75. Biblioteca — diferença ainda aberta na ordenação “Mais recente obtido” (22/12/2026)

- Auditoria encontrou uma lacuna no caminho de dados da listagem: `filteredItems` ordena `latestFetched` usando `Manga.latestFetchedChapter?.uploadDate`, mas `mapEntryToManga` não preenche `latestFetchedChapter`; o GraphQL da listagem solicita apenas `latestChapter { number uploadedAt }`, que o mapper atribui a `latestUploadedChapter`.
- No Tsunagu, o resolver `Media.latestChapter` usa `LatestChapterByMediaIDs`, cujo SQL escolhe o capítulo de maior número e `source_order`; não é o mesmo dado que `RecentChapter.foundAt`, documentado como o instante em que o servidor viu o capítulo pela primeira vez. O tipo GraphQL `Chapter` não expõe esse `foundAt`.
- Assim, o caminho atual não fornece um valor distinto para `latestFetched` às obras recém-carregadas da Biblioteca. Não reutilizar `latestChapter` como substituto, pois isso confundiria “obtido” com “publicado”. Correção fica pendente de definir e expor o timestamp sem alterar a semântica de “Mais recente enviado”. Nenhum código foi alterado para este item neste bloco.

## 76. Biblioteca — “Mais recente obtido” usa a última sincronização bem-sucedida (22/12/2026)

- A ordenação `latestFetched` agora usa o timestamp próprio `Media.chaptersSyncedAt`, mapeado para `Manga.chaptersLastFetchedAt`. A origem é a coluna existente `media.chapters_synced_at`, atualizada depois que `SyncChapters` conclui a sincronização da lista de capítulos com sucesso.
- “Mais recente enviado” continua usando `latestChapter.uploadedAt`/`Manga.latestUploadedChapter`, que representa a data publicada pela fonte. Os critérios não foram misturados: data da última sincronização concluída e data de publicação permanecem independentes.
- Tsunagu expõe o campo GraphQL anulável `Media.chaptersSyncedAt: Time`; `toMedia` copia `Medium.ChaptersSyncedAt` já presente na linha principal. Não foi adicionada consulta SQL, DataLoader, coluna ou migração. Teste `TestToMediaIncludesChaptersSyncedAt` cobre a conversão.
- Moku pede `chaptersSyncedAt` nas listagens principal e de downloads órfãos, converte/mapeia o campo e usa `compareLatestFetched`, com tratamento seguro para datas ausentes/inválidas. `chaptersSyncedAtSupport` detecta servidores Tsunagu antigos: em caso de erro de validação GraphQL, repete a consulta sem o campo e memoriza a compatibilidade por URL.
- Moku HEAD funcional `a6cd8cd8af4c8de2a6f179713b2c77f887c88177`; Action `51045912407` passou diagnósticos Svelte/TypeScript, traduções, testes unitários e build de produção. Tsunagu funcional `327b822e5ae7a4d1ca6cd85b9da49b159afcbf66` e correção de teste `232ba99d2f0178adcd9bdd5653dd45b5daaf5dd0`: PR Action `51046285274` concluiu **success** em backend build/vet/test, cross-compile e Gradle/sandbox. O Push #51046267567 teve uma falha intermitente no teste não relacionado `TestMigrationJobCancelsActiveItemAndContinues`; o job de backend foi reexecutado.
- Para retirar a corrida desse teste, o commit Tsunagu `d36114981b365452e13a18d7a5e2c324cf016203` agora segura o segundo item até a asserção de que o job continua ativo. Push `51048080795` e PR `51048090304`: **ambos concluíram success**, incluindo backend build/vet/test, cross-compile e Gradle/sandbox.
- A correção restaura a semântica das duas ordenações; não representa benchmark ou melhoria de latência. Nenhuma migração, alteração nos dados originais do Suwayomi ou Setup/instalador.


## 77. Biblioteca — reunir downloadCount com os demais contadores (22/12/2026)

- A auditoria dos DataLoaders confirmou que `chapterCount`, `unreadCount` e `bookmarkedCount` já compartilhavam a consulta `LibraryChapterMetricsByMediaIDs`, mas `downloadedCount` ainda abria uma segunda consulta em lote. O resolver `Media.DownloadedCount` agora reutiliza o mesmo DataLoader `ChapterMetricsByMedia`; a coluna/valor `DownloadedCount` é calculada junto dos três contadores já consolidados.
- A SQL usa CTEs para preservar a semântica anterior de downloads: considera capítulos de fontes ativas e alternativas; exige `downloads.status = 'done'` e um caminho local não vazio em `manga_pages`, `novel_chapter_content` ou `anime_episode_streams`; conta capítulos distintos, portanto linhas duplicadas de download não duplicam o total. Um registro concluído sem arquivo continua fora da contagem. As outras três métricas continuam restritas a `active_sources` e conservam suas regras de leitura, deduplicação e bookmarks.
- O teste `TestLibraryChapterMetricsMatchExistingQueries` foi ampliado: a fixture agora cobre fonte ativa e alternativa, capítulos duplicados, progresso lido, bookmark, múltiplos registros de download para o mesmo capítulo e download concluído sem caminho local. O novo valor é comparado ao método anterior `CountDownloadedChaptersByMediaIDs`; resultado esperado da obra principal: 5 capítulos, 3 não lidos, 1 marcado e 2 downloads com arquivo.
- Tsunagu commit `af93f621409f547d1bdb2945f0b8a928ee7047d4`. Push Action `51050895450` e PR Action `51050905695`: **ambos concluíram success integral**, incluindo backend build/vet/test, cross-compile e Gradle/sandbox. Os jobs de todos os dois workflows terminaram sem etapas com falha.
- A mudança reduz de duas para uma as consultas de agregação por lote para os quatro campos. Isso é redução verificável de round-trips, não benchmark nem comprovação de menor latência ponta a ponta. A próxima medição deve comparar `graphql_loader_perf` e `library_sql_perf` com o mesmo perfil da Biblioteca, separando cache frio e quente.
- Auditoria do polling de downloads no Moku não encontrou novo gargalo que justifique mudança nesta etapa: a política existente mantém 1,5 s enquanto há trabalho ativo, 10 s com o drawer aberto e 30 s quando ocioso/oculto; o fetch completo da fila tem condições adicionais e não roda continuamente em idle. Helpers e testes já cobrem esses intervalos. Nenhuma alteração de código do frontend Moku neste bloco; HEAD funcional continua `a6cd8cd8af4c8de2a6f179713b2c77f887c88177`, com Action `51048939784` success no HEAD documental `72cd3f422a1cd608feaffef3d5ea843d9b18269b`.
- Tsunagu PR #1 permanece aberta como draft, base `main`, head `work/windows-desktop`. Nenhum commit foi enviado a `main` ou aos repositórios originais. Sem migration, mudança de schema GraphQL público, alteração dos dados originais do Suwayomi ou Setup/instalador.
- Atualização documental posterior: Moku commit `8ebc657e602179b8be32948ad8d9c27e7cb7de05`, Action `51051991093`: **success integral**; o commit documental subsequente deste handoff é `1f59820bfea17fede88414d0cdc9a270651ba502`, cuja Action `51052521785` estava em execução na última consulta. Tsunagu commit documental `3986718931bfe838184d222916558e6057983ed8`, PR Action `51052009218`: sandbox/Gradle já concluiu **success**, backend build/vet/test ainda estava em execução. Esses workflows documentais são separados da validação de código, já integralmente verde nos dois eventos para o commit `af93f621409f547d1bdb2945f0b8a928ee7047d4`.
- Próxima tarefa: concluir a verificação dos dois workflows, então usar uma captura integrada no Moku Test para localizar a fase ainda dominante da Biblioteca. Manter aberto o teste manual do seek P0 (20/33, 28 e 34/46); não gerar Setup até acumular um marco funcional amplo e validado.


## 78. Biblioteca — pré-agrupar leituras concluídas no cálculo de não lidos (22/12/2026)

**Implementado no Tsunagu; CI integral de push e PR concluído com sucesso.**

- A consulta `LibraryChapterMetricsByMediaIDs` ainda calculava `unreadCount` com uma subconsulta `NOT EXISTS` correlacionada para cada capítulo da obra. A subconsulta procurava capítulos do mesmo título/fonte com leitura concluída e o mesmo número, repetindo a varredura para capítulos duplicados/scanlators.
- Tsunagu commit `e14ad75495657ba524333a583838228bca22a473` cria `completed_chapters` para selecionar em lote os capítulos concluídos das mídias-alvo e fontes ativas. `completed_numbers` agrupa uma vez os números positivos por mídia/fonte; a agregação principal usa `LEFT JOIN` para aplicar a regra sem reler todas as linhas para cada capítulo. Capítulos sem número, zero ou negativos continuam sendo reconhecidos individualmente pelo ID; fontes alternativas não marcam a leitura da fonte ativa.
- A mudança está refletida tanto em `backend/internal/db/queries/chapters.sql` quanto no código SQL gerado `backend/internal/db/sqlcgen/chapters.sql.go`. Não altera o schema, o contrato GraphQL, o DataLoader, o formato de dados, nem exige migração.
- `TestLibraryChapterMetricsMatchExistingQueries` foi ampliado com duas linhas NULL e duas linhas zero (uma delas concluída), capítulos numerados duplicados e uma fonte alternativa concluída com o mesmo número de um capítulo ainda não lido da fonte ativa. A fixture espera 7 capítulos, 4 não lidos, 1 bookmark e 2 downloads com arquivo, comparando os quatro valores com as consultas anteriores independentes.
- Validação adicional isolada em SQLite: 10 conjuntos sintéticos aleatórios produziram igualdade exata entre os resultados antigo e novo. A fixture direcionada retornou `7 / 4 / 1` como esperado. Um microbenchmark sintético do agregado de leitura (12 mídias × 300 capítulos, índices equivalentes aos inspecionados) mediu aproximadamente 113–160 ms na consulta antiga contra 4–5,5 ms na nova. **Não é benchmark do aplicativo nem do banco real do usuário**; não afirmar melhoria quantitativa de ponta a ponta antes de observar o profiler integrado.
- Tsunagu Push Action `51063406387` e PR Action `51063420967`: **ambos completed/success integral**, com backend `build / vet / test`, `cross-compile` e sandbox/Gradle aprovados; todos os jobs e etapas terminaram sem falhas. A validação do commit funcional `e14ad754` está integralmente verde nos dois eventos.
- Auditoria Moku desta etapa: `loadLibrary()` já publica a lista principal antes das consultas auxiliares; contadores da tela de extensões são carregados em paralelo e reaproveitam o snapshot compartilhado. Não foi criada uma segunda via de carregamento nem aplicada alteração frontend sem perfil que identifique gargalo. Moku permanece sem mudança funcional neste marco; Action `51052747324` no HEAD documental `9c9c3107d75342fe73778e8c28fd5b57cb480e66` concluiu **success integral**.
- Moku está 827 commits à frente de `main` e Tsunagu 626 commits à frente; ambos `0` atrás na comparação feita nesta etapa. Tsunagu PR #1 permanece aberta como draft, base `main`, head `work/windows-desktop`; não houve merge. Nenhum commit foi enviado a `main` ou aos repositórios originais.
- Sem Setup/instalador, migração, alteração dos dados originais do Suwayomi ou escrita no banco do usuário. Próxima tarefa: capturar uma sessão integrada equivalente e comparar `graphql_loader_perf` de `LibraryChapterMetricsByMedia` e `library_sql_perf`, em cache frio/quente, para confirmar se a redução observada na query também aparece no caminho real da Biblioteca. Em paralelo, validar no Moku Test a nitidez após zoom e os alvos P0 de seek 20/33, 28 e 34/46 (click/arraste, Single/Double, RTL/offset/escala).


## 79. Biblioteca — benchmark integrado reproduzível do caminho SQL e DataLoader (22/12/2026)

**Benchmarks medidos com sucesso; CI integral de push e PR concluído com sucesso.**

- Tsunagu commit `a2e406313f52cbb6ebff04a23c45ea297faa43ad` adiciona dois benchmarks de backend em bancos SQLite temporários, criados e descartados pelo próprio teste. Nenhum banco do usuário ou dado original do Suwayomi é aberto ou modificado.
- `backend/internal/api/graph/library_metrics_benchmark_test.go` exercita o batch function real `libraryChapterMetricsByMediaFn` usado pelo DataLoader GraphQL e o compara com as quatro consultas independentes anteriores (`CountChapters`, `CountUnreadChapters`, `CountBookmarkedChapters`, `CountDownloadedChapters`). Fixture: 100 mídias × 300 capítulos (30.000 registros), números duplicados/scanlators, progresso concluído, bookmarks e downloads com caminho local. Lotes medidos: 12, 48 e 100 mídias.
- `backend/internal/sync/library_page_benchmark_test.go` chama `Syncer.QueryLibrary` diretamente, cobrindo contagem total, seleção ordenada dos IDs e hidratação dos registros, sobre 5.000 títulos. Mede primeira página de 48 e página profunda (offset 4.952).
- O passo diagnóstico em `.github/workflows/ci.yml` só roda em evento push cujo commit contenha `[library-benchmark]`; comando `go test -run '^$' -bench 'BenchmarkLibraryChapterMetrics|BenchmarkQueryLibraryPage' -benchmem -count=3 -benchtime=300ms`. Isso evita custo em pushes normais e no workflow do PR. As repetições usam a mesma conexão/banco e devem ser interpretadas como **cache aquecido**, não cache frio ou teste Windows.
- Tsunagu Push Action `51068864221`: **completed/success integral**, incluindo backend `build / vet / test`, o passo diagnóstico de benchmark, `cross-compile` e sandbox/Gradle. Todos os jobs e etapas concluíram sem falhas.
- Tsunagu PR Action `51068878007`: **completed/success integral**, com backend `build / vet / test`, `cross-compile` e sandbox/Gradle aprovados; todos os jobs e etapas terminaram sem falhas. O passo diagnóstico é intencionalmente exclusivo do push.
- Resultados extraídos do log completo do job backend do Push Action `51068864221`, Linux amd64, CPU Intel Xeon 6975P-C, três repetições por cenário; os valores são médias das três repetições. O lote agrupado executa uma consulta de métricas; a baseline executa quatro consultas independentes anteriores:
  | Mídias no lote | DataLoader agrupado | Baseline 4 queries | Speedup | Redução de tempo |
  |---:|---:|---:|---:|---:|
  | 12 | 9,224 ms | 100,896 ms | 10,94× | 90,86% |
  | 48 | 35,024 ms | 407,401 ms | 11,63× | 91,40% |
  | 100 | 74,080 ms | 837,061 ms | 11,30× | 91,15% |
- Alocações por operação:
  | Lote | Bytes/op agrupado → baseline | Redução de bytes | Allocs/op agrupado → baseline | Redução de alocações |
  |---:|---:|---:|---:|---:|
  | 12 | 7.353 → 10.464 | 29,73% | 59 → 164 | 64,02% |
  | 48 | 18.720 → 32.736 | 42,82% | 135 → 360 | 62,50% |
  | 100 | 34.161 → 62.976 | 45,75% | 241 → 628 | 61,62% |
- No caminho real de listagem `Syncer.QueryLibrary`, com 5.000 títulos e página de 48: primeira página média de **0,305 ms**, página profunda (offset 4.952) média de **0,458 ms**. O teste cobre count, seleção de IDs ordenados e hidratação; não apenas uma consulta isolada.
- Esses números são um benchmark de SQLite sintético e **cache aquecido** (a mesma conexão e banco são reutilizados), no runner Linux do GitHub. Não medem Windows, interface/renderização, cache frio, CPU/RAM do Moku Test ou o banco do usuário. São evidências de redução de custo do backend sob carga equivalente, não um ganho medido ponta a ponta do aplicativo.
- O benchmark usa a operation name `Library`, mas não produziu linha `graphql_loader_perf` porque a consulta agrupada ficou abaixo do limiar de 100 ms. `library_sql_perf` também não apareceu porque as fases da listagem ficaram abaixo dos limiares existentes (250 ms total/100 ms por fase). O log de benchmark Go contém medições mais precisas que esses logs condicionados por limiar.
- Moku não recebeu alteração de código neste marco. A tela Performance coleta métricas GraphQL locais, mas não expõe diretamente as linhas de profiler do processo backend. Com as medições sintéticas disponíveis, não há motivo para outra alteração especulativa nos contadores. Próximo passo: fazer uma rodada integrada agregada no Moku Test com cache frio/quente e coletar CPU/RAM e tempos do servidor real, além de validar nitidez do zoom e os alvos P0 de seek (20/33, 28, 34/46) em Single/Double/RTL/offset.
- Sem alteração de schema, migração, contrato GraphQL ou dados; sem Setup/instalador. Ambos `PROJECT_CONTEXT.md` devem continuar byte a byte idênticos. Moku permanece na branch `work/windows-desktop`; Tsunagu PR #1 continua draft, base `main`, head `work/windows-desktop`, sem merge.


## 80. Tsunagu — reduzir contenção SQLite durante a inicialização e sincronização (22/12/2026)

**Implementado no commit `49e70b0d3adf844c17927fb579df59631a9eb52c`; CI de push e PR integralmente verde.**

- A captura já disponível no `BACKEND_LOG_INBOX.txt` do Moku Test mostrou uma primeira listagem da Biblioteca de 455 títulos em **17.989 ms**, dos quais **17.041 ms** eram hidratação; contagem 945 ms e seleção da página abaixo de 1 ms. A repetição da mesma operação levou **257 ms**, com hidratação de 12 ms. Na mesma janela temporal, o Moku Sync registrou compactação SQLite de **19.264 ms** (19.191 ms de corpo); também houve capturas de 257 ms e 6.688 ms e três ocorrências `SQLITE_BUSY`. É uma forte correlação de contenção durante o carregamento, não uma prova isolada de causalidade; cache e outras tarefas também diferem entre as duas execuções da Biblioteca.
- A compactação selecionava `sync_ops WHERE type='remove' ORDER BY origin, seq LIMIT 64`, mas a chave primária era apenas `(origin, seq)`. Em um log com muitos eventos normais e poucos tombstones, o SQLite precisava percorrer o log geral para encontrar as remoções.
- A migration aditiva `0038_mokusync_remove_compaction_index.sql` cria o índice parcial `idx_sync_ops_remove_origin_seq ON sync_ops(origin, seq) WHERE type='remove'`. Não recria tabelas, não muda payloads CRDT e não apaga dados ativos; só indexa as linhas de remoção que a compactação procura.
- `TestCompactUsesPartialRemovalIndexWithManySetOperations` cria 10.000 operações `set` e 70 tombstones; verifica via `EXPLAIN QUERY PLAN` que a consulta inicial e a consulta com cursor selecionam o índice parcial e depois confirma que a compactação remove apenas os tombstones e suas tags. A suíte do pacote `mokusync` passou no CI.
- A captura de alterações locais foi dividida em lotes de até **128** linhas de `sync_dirty`, em transações separadas, com pausa de 5 ms para liberar o writer lock entre lotes. `Apply` mantém a captura integral na sua transação, preservando a ordem entre edições locais pendentes e a projeção de operações remotas. `TestCaptureProcessesDirtyRowsInBoundedBatches` verifica lote limitado e drenagem integral da fila.
- A compactação não roda mais no primeiro ciclo do runner: sua primeira execução fica elegível após o intervalo normal de manutenção (10 minutos). `TestCompactionWaitsForFirstBackgroundInterval` cobre a regra; isso evita que manutenção de tombstones dispute o SQLite durante o primeiro carregamento da interface.
- Tsunagu Push Action `51072823829` e PR Action `51072837941`: **success integral** nos dois eventos, incluindo backend build/vet/test, cross-compile e Gradle/sandbox. Nenhuma etapa falhou. O log do push confirma `backend/internal/mokusync` aprovado.
- A correção não pode ser declarada como ganho de ponta a ponta até comparar uma nova sessão no Moku Test. O teste sintético prova o uso do índice e preservação dos tombstones, mas não mede o tamanho real do log nem a duração da primeira Biblioteca no PC do usuário.

## 81. Moku — exportar diagnósticos sanitizados da Biblioteca, GraphQL e SQLite (22/12/2026)

**Implementado no commit `d69d5f7e0ba2161a7a5e8db1a7eaace475a5e3c9`; CI integral de frontend aprovado.**

- O botão existente **Copy Performance Diagnostics** em `BackendLog.svelte` antes exportava somente `extension_perf` e `repository_sync_perf`; não incluía os marcadores que permitiram detectar a contenção da Biblioteca.
- `performanceMetrics.ts` agora reconhece e exporta categorias allowlisted para `sqlite_tx_perf`, `sqlite_capture_batch_perf`, `library_sql_perf`, `graphql_loader_perf` e `graphql_operation_perf`, além das duas categorias anteriores. Os valores são convertidos para números, enums internos são allowlisted e cada lista tem limite de entradas. O relatório passa para schemaVersion 2.
- O relatório omite IDs de mídia/fonte, caminhos, URLs, títulos, nomes de extensões/repositórios, mensagens de erro e qualquer campo livre. Só são incluídos rótulos internos permitidos, estados e tempos/contagens numéricos. O botão/UI e o streaming do log não precisaram de uma segunda implementação.
- O teste `exports only allowlisted SQLite, Library and GraphQL timing fields` verifica os novos tipos de log e também que `source_id`, valores identificadores, campos livres e texto arbitrário não entram no relatório. A saída do CI confirma esse teste aprovado.
- Moku Action `51074118878`: **success integral**, incluindo diagnósticos Svelte/TypeScript, checagem de traduções, unit tests e build de produção. Build estático concluiu em 10,75 s. A saída da Action mostra explicitamente o novo teste de exportação sanitizada aprovado.
- Próxima validação integrada: após atualizar Moku Test para esta revisão de Moku e o backend Tsunagu correspondente, abrir Backend Log e usar **Copy Performance Diagnostics** após a primeira carga e uma navegação repetida. Comparar `library_sql_perf` (total/count/hydrate), `sqlite_tx_perf` (mutex/begin/body/commit) e `sqlite_capture_batch_perf`; observar se os `SQLITE_BUSY` desaparecem ou caem. O relatório é seguro para compartilhar, mas a cópia integral do log bruto continua podendo conter caminhos/URLs e não deve ser enviada sem revisão.
- Não foi gerado Setup/instalador, não houve alteração aos dados originais do Suwayomi ou ao banco do usuário. Tsunagu PR #1 permanece aberta como draft, base `main`, head `work/windows-desktop`, sem merge.


## 82. Moku — corrigir a exportação de formatos SQLite reais e perfis GraphQL por campo (22/12/2026)

**Implementado no commit 649d6429e05320c0d6719419e0da04017ecc7ce9; CI integral aprovado.**

- Auditoria direta dos emissores em backend/internal/sync/sync.go, backend/internal/titles/store.go, backend/internal/mokusync/engine.go e backend/internal/server/http.go mostrou que os três emissores sqlite_tx_perf têm formatos diferentes. O primeiro parser só aceitava a variante Moku Sync com mutex_wait_ms e posição fixa de status; descartava as transações reais syncSourceChapters e ForSources.
- O parser agora reconhece o cabeçalho por subsistema/operação allowlisted, lê begin_ms, body_ms, commit_ms e total_ms por chave, representa mutexWaitMs ausente como null, captura summaries quando existe e descarta source_id. Assim, o relatório diferencia “não medido” de zero e passa a incluir os dois emissores antes omitidos.
- sqlite_capture_batch_perf agora aceita ops maior que rows: um registro sync_dirty pode produzir várias operações CRDT (por exemplo, uma alteração de biblioteca também captura campos de título). O número continua limitado e apenas numérico.
- O relatório inclui também graphql_field_perf para operações e pares Object.field explicitamente allowlisted a partir do schema GraphQL. O backend registra field.Field.Name, e não o alias fornecido pela consulta; mesmo assim, o exportador só aceita nomes fixos do schema. Aliases ou campos desconhecidos são descartados.
- O teste accepts real SQLite subsystem formats and only schema-backed GraphQL field timings usa exemplos com a ordem exata de campos emitida pelo backend e confirma que source_id, IDs de exemplo, alias privado e operação desconhecida não entram no relatório. O teste anterior também valida lotes com ops > rows.
- Moku Action 51118508805: **success integral**, incluindo Svelte/TypeScript, traduções, unit tests e build de produção. O log confirma explicitamente os dois testes de exportação sanitizada aprovados.
- A captura histórica BACKEND_LOG_INBOX.txt contém 141 eventos sqlite_tx_perf: 122 syncSourceChapters (120 sucesso, 2 begin_error), 16 ForSources, 2 mokusync.capture e 1 mokusync.compact. Entre as transações de capítulos, begin_ms P50/P90 = 0/1 ms (máx. 5.044 ms), body_ms = 149/565 ms (máx. 9.057 ms), commit_ms = 0/172 ms (máx. 37.810 ms), total P50/P90 = 178/1.225 ms (máx. 37.977 ms). Nas 16 ForSources, begin_ms P50/P90 = 35/1.248 ms (máx. 2.903 ms), corpo = 322/1.340 ms (máx. 1.692 ms), commit = 185/617 ms (máx. 15.783 ms), total = 728/3.204 ms (máx. 16.566 ms). Houve 3 erros SQLITE_BUSY nesse período.
- Esses registros apontam contenção e/ou latência de commit/armazenamento além da compactação inicial; não provam que todos os picos têm a mesma causa. O banco já usa WAL, synchronous=NORMAL, busy_timeout=5000 e pool de até 16 conexões. Não alteramos durabilidade, timeout ou pool por especulação.
- Próxima etapa: atualizar o Moku Test com os dois forks correspondentes e recolher Copy Performance Diagnostics após carga inicial e navegação repetida. Comparar beginMs, bodyMs, commitMs e totalMs separadamente para syncSourceChapters, ForSources e mokusync, além de dbWaitMsWindow das operações GraphQL. Isso dirá se a correção de compactação removeu a maior disputa e se os commits lentos persistem.
- Sem Setup/instalador, sem alterações no banco do usuário ou nos dados Suwayomi, sem merge. PROJECT_CONTEXT.md deve continuar byte a byte idêntico nos dois forks.


## 83. Moku — Long Strip: buffer de páginas à frente e decodificação antes da exibição (22/12/2026)

**Implementado no commit `265038a2bfdfab642c9b36838cb9a8eb336a793e`; CI integral aprovado.**

- A janela anterior carregava cinco páginas para cada lado da posição de leitura. A prioridade alta também se aplicava apenas às primeiras oito páginas do primeiro capítulo da tira; páginas iniciais de capítulos anexados não recebiam o mesmo tratamento.
- O novo helper `stripLoadWindow.ts` define uma janela assimétrica e limitada: até **4 páginas atrás e 8 à frente** (13 páginas na janela de carregamento), com faixa de retenção de até 10 páginas atrás e 12 à frente (23 posições). A janela continua independente do tamanho total da obra; não busca nem decodifica capítulos inteiros.
- A prioridade de fetch agora é calculada pela distância até a linha de leitura, dando preferência à página atual e às seguintes. A regra não depende do identificador do primeiro capítulo, portanto se aplica igualmente a páginas de capítulos anexados.
- O LongstripViewer aguarda `HTMLImageElement.decode()` antes de publicar a URL resolvida no estado renderizado. Enquanto o download/decoding não termina, o placeholder existente permanece; se a decodificação falhar, a URL/blob resolvida é removida antes de usar a política de retry, evitando repetir indefinidamente um blob inválido.
- Sete testes unitários cobrem janela limitada, início/fim do inventário, inventário/índice inválido, prioridade à frente, independência do primeiro capítulo e limite em listas extensas.
- Moku Action `51122887201`: **completed/success integral**, incluindo diagnósticos Svelte/TypeScript, verificações de tradução, unit tests e build de produção. O log confirma os testes novos da janela e prioridade do Long Strip aprovados.
- A CI não mede a experiência visual no Windows/WebView2. Os flashes/áreas pretas ficam como hipótese a verificar na próxima rodada do Moku Test; a mudança reduz o risco de página aparecer antes de estar decodificada, mas não deve ser declarada como correção visual comprovada sem reprodução no dispositivo. Também não altera os P0 separados de seek de página (20/33, 28, 34/46) e seleção do capítulo 13/36.
- Nenhum schema/migration, backend, banco do usuário, dado Suwayomi ou instalador foi alterado. Tsunagu não recebeu código neste marco. Ambos `PROJECT_CONTEXT.md` permanecem idênticos.


## 84. Moku — diagnóstico local de seeks e seleção de capítulo (22/12/2026)

**Implementado no commit 5031ad1a1e4424dcb26c3894745b3aed6b5312f7; correção de teste no commit 6d948886cfada83373e427113a17c6554384f0d3; CI integral aprovado no run 51194834378.**

- A inspeção estática não revelou uma única conversão incorreta que explique os relatos restantes de seek 20/33, 28 e 34/46. As proteções anteriores de clique/arraste, mapeamento Double e rejeição de alvo Long Strip obsoleto permanecem. Em vez de alterar o destino sem reprodução, o leitor agora registra os dados necessários para distinguir evento, slot e página resultante.
- O relatório Settings → Performance → Copy Measurements inclui até 120 eventos recentes do leitor, armazenados somente em memória e descartados ao limpar as medições. O evento de seek registra: layout (Single/Double/Long Strip), origem (pointer/teclado), tipo de pointer, RTL/offset, slot pressionado, slot sob o ponteiro na soltura, hover, slot escolhido, página física alvo ou índice Long Strip, página antes/depois, quantidade de páginas/grupos, loading, validade do contexto e resultado (aplicado, cancelado, stale, inválido, mesmo slot ou divergência de mapeamento).
- A seleção no Chapter Picker registra apenas índice visível (após filtro), índice correspondente na lista canônica, índice atual, tamanho da lista, número e sourceOrder do capítulo. Isso permite distinguir seleção visual incorreta de divergência entre a linha escolhida e a ordem da fonte, sem exportar ID ou nome.
- Privacidade: o exportador inclui somente enums técnicos allowlisted, booleanos, índices/contagens numéricos e timestamps. Não registra capítulo/mídia/source ID, título, scanlator, nome de obra, caminho, URL, cookie, token ou texto livre. Ring buffer limitado a 120 eventos; limpar as medições também limpa essa fila.
- O guard de clique foi ampliado para reconhecer o pointerType de eventos de clique do mouse/toque quando detail=0, sem consumir o clique de teclado (também detail=0). Isso cobre a diferença de ativação que o browser pode expor entre touch e teclado; não altera o mapeamento de páginas.
- Testes adicionados para exportação sanitizada, buffer de 120 eventos, limpeza da fila e separação entre clique touch e teclado. Moku Action 51194834378: completed/success integral, com Svelte/TypeScript, i18n, unit tests (fail 0) e build de produção.
- Primeiro CI do commit 5031ad1 detectou uma expectativa de schema alterada indevidamente no teste do exportador de timings de extensões. O contrato desse relatório continua schemaVersion 1; apenas o relatório geral Copy Measurements mudou para schemaVersion 2. A expectativa foi corrigida em 6d94888, e a execução final passou.
- Próxima validação integrada: atualizar o Moku Test para esta revisão, reproduzir um seek por vez (20/33, 28, 34/46), alternar Single/Double, RTL, offset e zoom, e reproduzir seleção do capítulo 13/36 com e sem filtro. Depois, enviar somente Copy Measurements. Não enviar o log bruto. O diagnóstico deve mostrar se o slot detectado, o alvo calculado e a página resultante divergem.
- Os P0 de seek e seleção de capítulo continuam abertos até a captura real. Não declarar resolvido com base no CI. Sem Setup/instalador, sem alteração no backend Tsunagu, sem alteração de dados Suwayomi ou banco do usuário.

## 85. Moku — coalescer de chamadas idênticas para inventário de capítulos (22/12/2026)

**Implementado no commit Moku `d22636be0c6ed8b44f5500da9187976a34b393ad`; GitHub Actions `51197684434`: completed/success integral.**

- `SeriesStore.loadChapters` agora mantém um registro em memória das solicitações em andamento por `mediaId`. Chamadas com o mesmo `force`, `syncMode` e `chaptersSyncedAt` compartilham a mesma Promise, em vez de abortar e iniciar novamente a mesma consulta quando dois componentes solicitam o mesmo inventário.
- Chamadas diferentes continuam isoladas: `never` não absorve `if-empty`; refresh forçado não é compartilhado com leitura comum; `undefined` (servidor antigo/sem informação) permanece distinto de `null` (fonte ainda não sincronizada). Uma solicitação de parâmetros diferentes conserva o comportamento de substituição/cancelamento anterior.
- `reset()` aborta os controladores existentes e também limpa o registro de Promises em andamento. O helper puro `src/lib/core/chapterLoadRequest.ts` define a igualdade dos parâmetros.
- Quatro testes adicionados ao `seriesChapterSync.test.ts`: compartilhamento de chamada idêntica; separação dos modos; separação de refresh forçado; distinção entre timestamp desconhecido e fonte não sincronizada. O CI passou nos diagnósticos Svelte/TypeScript, i18n, testes unitários e build estático.
- O Push Action Moku `51197684434`, no HEAD funcional `d22636be`, terminou **completed/success** em todos os passos. Não há PR aberta no fork Moku.
- A PR #1 do Tsunagu continua aberta como draft, base `main`, branch `work/windows-desktop`, sem merge. O último PR Action `51195357646` terminou **completed/success** nos jobs backend e sandbox; não houve mudança de código no Tsunagu neste marco.
- A revisão estática confirmou que o resultado da busca global já navega para `seriesHref(manga)` por meio de `openKeywordResult`; a proteção de pointer/drag dos cards também preserva o clique. O relato “No chapters in local library” no Popular continua sem causa demonstrada; não alterar IDs ou fluxo de capítulos sem reprodução/captura que comprove divergência.
- Este coalescer reduz trabalho duplicado possível quando a mesma ficha é solicitada simultaneamente, mas ainda não há benchmark ponta a ponta no Windows. Validar no Moku Test a transição prévia → ficha e comparar chamadas/tempo de inventário antes de afirmar ganho medido. Os P0 de seek (20/33, 28, 34/46) e seleção do capítulo 13/36 continuam dependendo da captura local sanitizada.
- Sem alteração de schema, migration, backend, banco do usuário ou dados originais do Suwayomi. Sem Setup/instalador. Manter os dois `PROJECT_CONTEXT.md` byte a byte idênticos.

## 86. Moku/Tsunagu — auditoria de proveniência de fontes e isolamento de repositórios (22/12/2026)

**Auditoria estática concluída; nenhum código foi alterado neste marco.**

- A identidade da extensão já é mantida no registro `media_sources`: `extension_name`, `package_name`, `external_id`, `legacy_source_id` e idioma derivado das variantes. A tela `SourcesPanel.svelte` já exibe `s.extensionName`, idioma, quantidade de capítulos e o estado indisponível/removido mesmo sem a extensão instalada. Portanto, o nome da extensão pode continuar visível após a remoção, desde que o registro da fonte tenha sido criado com esse metadado.
- A origem do repositório **não** é copiada para `media_sources`. O relacionamento atual existe apenas via `media_sources.extension_id → extensions.repository_id → repositories`. Ao excluir um repositório, extensões instaladas são movidas para o repositório virtual Sideloaded; as não instaladas perdem o registro `extensions` por cascade. Em ambos os casos a origem anterior deixa de ser recuperável a partir da fonte. `extension_source_variants` preserva package/source ID, nome, idioma e ícone, mas não repository ID, URL ou nome do repositório.
- Consequência histórica: se o repositório já foi apagado e a extensão foi movida para Sideloaded ou removida, não há metadado confiável para atribuir aquela obra ao repositório antigo — especialmente quando o mesmo pacote existe em dois índices. Uma migration consegue copiar a origem das fontes ainda ligadas a repositórios reais; não consegue reconstruir origens já descartadas. UI futura deve distinguir origem conhecida de origem histórica não registrada, sem adivinhar.
- A causa estrutural do conflito entre repositórios está confirmada: `extensions.package_name` é UNIQUE global; `extension_source_variants` usa PK `(package_name, source_id)`; `media_sources` usa identidade única por `(package_name, external_id, legacy_source_id)`, nenhuma dessas chaves inclui repositório. `UpsertExtension` tem `ON CONFLICT(package_name)` e só atualiza quando o repositório é o mesmo ou a linha é sideload; `applyRepoIndex` ignora `sql.ErrNoRows` explicitamente como “another repo owns this package”. O primeiro proprietário mantém a linha; o segundo pacote não vira uma extensão independente.
- A separação não pode ser resolvida apenas filtrando cards por repositório. O sandbox indexa `pendingFiles` e `extensions` por packageName, os arquivos/cache também usam packageName e os IDs de runtime são `packageName@sourceId`. As mutações GraphQL Install/Update/Uninstall recebem somente packageName. No frontend, o browse deduplica por `packageName::lang` e `groupExtensions` agrupa por tipo/nome base, sem repositoryId. Uma verdadeira biblioteca de extensões isolada por repositório exige identidade composta em banco, API, UI, cache/artefatos e IDs do sandbox, além de testes para pacotes iguais com APKs idênticos e diferentes.
- Caminho seguro proposto: (1) acrescentar snapshot de origem do repositório às fontes da obra (identidade estável pela index URL e nome de exibição), preencher por migration quando a relação atual ainda existir e gravar em novos vínculos; mostrar o nome da extensão sempre e o repositório quando indisponível/removido. Para registros antigos sem proveniência, exibir “origem não registrada”; (2) tratar a separação completa multi-repositório como projeto independente, começando por uma chave de extensão composta e por um identificador de runtime isolado, sem permitir que a sincronização silenciosamente escolha um proprietário.
- Não adicionar o segundo repositório como workaround antes da refatoração: a sincronização atual pode simplesmente ignorar as entradas duplicadas. Não alterar a propriedade do pacote, não sobrescrever o artefato instalado, não remover repositórios ou extensões automaticamente.
- Próxima decisão técnica: implementar primeiro a exibição/proveniência histórica para novas fontes e fontes cujo repositório ainda possa ser identificado; depois projetar a refatoração de isolamento com uma matriz de testes para duplicatas reais. Nenhum dado do usuário/Suwayomi foi consultado ou alterado. Sem migration ou build nesta auditoria.


## 87. Levantamento de prontidão geral e plano de conclusão (22/12/2026)

- Foi criado `PROJECT_READINESS_MATRIX.md`, sincronizado nos dois forks, como snapshot verificável de implementação, CI, validação Windows, bloqueios P0, frentes P1/P2 e critérios de saída. Não há percentual global porque ainda não existe uma lista ponderada de requisitos com evidência de conclusão.
- Últimos commits funcionais auditados antes das alterações documentais desta matriz: Moku `d22636be0c6ed8b44f5500da9187976a34b393ad`; Tsunagu `c81a7ff33978f5cd4e411b987af1dfed696bde8f`. As alterações feitas para registrar o levantamento são somente documentais. Moku Action documental atual `51201899618` e Tsunagu Action de PR atual `51201902073` estavam em andamento na última consulta; não declarar aprovação até a conclusão.
- Moku não tem PR aberta. Tsunagu PR #1 permanece draft, base `main`, head `work/windows-desktop`, sem merge. A PR continua sendo de validação/histórico; nenhum merge foi autorizado.
- A última validação manual registrada é Moku Test #28. As mudanças posteriores (biblioteca/SQLite, profiling, buffer Long Strip, diagnóstico de seek e coalescência do inventário) passaram por CI nos seus marcos, mas ainda precisam de uma rodada integrada no Windows. O seek e a seleção 13/36 permanecem bloqueadores P0; o desempenho real da primeira carga da Biblioteca continua sem medição posterior ao bloco mais recente.
- A matriz separa o que está implementado do que ainda está planejado. Entre as melhorias significativas existentes estão busca global progressiva, snapshots, Popular, Home/histórico, filtros/pastas, contadores de capítulos, backup, sync, proteção de capas e lifecycle do FlareSolverr. Não considerar esses recursos encerrados sem a validação integrada indicada na matriz.
- A coexistência multi-repositório foi aprovada como frente arquitetural P1: extensões com packageName distintos podem coexistir; a colisão ocorre quando dois índices publicam a mesma identidade. A solução precisa namespacar identidade por repositório em banco, variantes, fontes, GraphQL, catálogo Moku, artefatos/cache e sandbox. A origem da obra deve ser persistida junto com esse desenho, sem backfill especulativo de registros históricos.
- Recomendação: desenhar primeiro um ADR único para identidade composta e proveniência; depois implementar migrations compatíveis e cobrir instalação/atualização/remoção, busca/Popular, capítulos/leitura, backup/restore e sync com duplicatas reais. Não adicionar o segundo repositório como workaround antes disso.
- A matriz registra critérios objetivos para candidato de uso diário, estratégia de validação agregada e roadmap opcional de upscale/tradução. Nenhum código funcional ou dado do usuário foi alterado neste levantamento; nenhum Setup foi gerado.


## 88. ADR-0001 — identidade independente de extensões por repositório (22/12/2026)

- Foi criada a ADR `docs/adr/0001-repository-scoped-extension-identity.md` idêntica nos forks Moku e Tsunagu. A direção é usar `repository_key` estável derivada por SHA-256 da URL canonicalizada; identidade de catálogo composta por repository_id local + packageName; runtime_id UUID local; variantes e media_sources namespaced por repository_key/packageName/sourceId.
- A ADR recomenda arquivar em vez de apagar repositórios: ocultar da lista/sync, manter instalações e proveniência e reativar ao adicionar novamente a mesma identidade. A namespace Sideloaded permanece reservada a instalações manuais.
- As operações GraphQL novas devem endereçar Extension ID. Wrappers legados por packageName só podem funcionar quando houver exatamente uma correspondência; colisão deve retornar erro explícito. Sandbox, caches, arquivos, locks e preferências precisam usar a identidade local/composta, mantendo o packageName interno do APK intacto.
- A identidade Moku Sync não pode usar IDs SQLite/runtime. A ADR define codec v2 para source/chapter keys, preserva sync_key/aliases v1 existentes e exige negociação de capacidade antes de transmitir operações v2. Peers antigos não podem receber chaves que descartariam silenciosamente.
- Backfill histórico só preenche repository_key por relações verificáveis; fontes sem relação confiável continuam sem origem registrada. .tachibk não carrega repository_key, então importação ambígua não pode escolher um repositório automaticamente.
- A migration precisa reconstruir extensions e extension_source_variants para remover chaves globais, manter IDs/foreign keys, adicionar snapshots de proveniência/runtime_id e soft-archive de repositórios. Ela só pode começar depois de dois gates: teste do handshake/capabilities do Moku Sync e prova de dois classloaders JVM com packageName igual.
- Ordem fixada: helpers puros + testes; prova de sync/runtime; migrations; serviços/API/cache/sandbox; Moku UI; Sync v2; backup/archive e testes end-to-end. Nenhum código funcional foi alterado ao escrever a ADR.


## 89. Provas técnicas iniciais da identidade multi-repositório (22/12/2026)

- ADR-0001 foi refinada após inspeção direta dos contratos atuais. O endpoint `/api/sync/v1/peer/hello` existe, mas hoje só informa node ID; pairing e exchange também não negociam versão/capabilities. A compatibilidade v2 será bidirecional: HTTPPeer consulta hello antes de enviar operações, ExchangeRequest anuncia capacidades e Engine.Serve bloqueia resposta com chaves v2 para chamador sem suporte. A sessão v1 continua quando não há dados v2; não é necessário refazer pareamento.
- ExtensionLoader.load cria um ChildFirstURLClassLoader novo por APK/JAR. A base do classloader pode isolar classes iguais em dois artefatos; o impedimento atual está no ExtensionRegistry, que indexa pendingFiles, extensions, locks e access gates por packageName. loadAll também usa peekPackageName como chave e sobrescreve duplicatas. A identidade runtime_id precisa chegar ao RPC, ao registry e aos nomes de arquivo.
- Foram adicionados no Tsunagu: `backend/internal/repository/identity.go` + `identity_test.go` (chave repository:v1 baseada em SHA-256 da URL canonicalizada; scheme/host/default port normalizados, userinfo/fragment excluídos, path/query preservados) e `sandbox/src/test/kotlin/tsunagu/loader/ChildFirstURLClassLoaderTest.kt` (duas definições compiladas com mesmo FQCN em classloaders distintos).
- Commits de prova: `518a51ee`, `8ba9f241`, `abe12eb9`. Actions push `51213081647` e PR `51213086101` ainda estavam em andamento na última consulta; somente marcar sucesso depois do término.
- Sem migration, sem alterar schema, ExtensionRegistry, GraphQL, banco do usuário ou dados Suwayomi. O teste de classloader ainda não prova coexistência de ponta a ponta no registry; essa validação virá quando runtime_id for integrado.


## 90. Moku/Tsunagu — proveniência de fontes importadas, colisões de Source ID e proteção do Sync (23/12/2026)

### Estado GitHub no início deste marco

- **Moku:** fork `mYagoSec/Moku`, branch `work/windows-desktop`, HEAD funcional `188854b3fb381d28ec5eef2d3c22b44b96ce57c9`, 880 commits à frente e 0 atrás do `main` do próprio fork. Push Action `51225033468` no mesmo SHA: **completed/success** (Svelte/TypeScript, traduções, testes unitários e build estático de produção). Nenhuma PR aberta. Nenhum código Moku foi alterado neste marco.
- **Tsunagu:** fork `mYagoSec/Tsunagu`, branch `work/windows-desktop`, HEAD `03f3e292c4a3ebda1fe28c28751a1373f80fdf51`, 749 commits à frente e 0 atrás do `main` do próprio fork. PR #1 continua **open/draft**, base `main`, head `work/windows-desktop`, sem merge. A PR é de histórico/validação; não mesclar.
- Os dois `PROJECT_CONTEXT.md` estavam byte a byte idênticos antes desta atualização. Manter a mesma regra em todos os próximos marcos.

### Tsunagu — causa corrigida na migration 0040

- O teste `TestUnavailableImportedVariantWithoutPackageIsNotGuessed` evidenciou que a migration 0036 mantinha um trigger de INSERT que associava uma fonte importada com `package_name = ''` apenas pelo número de `legacy_source_id`. A correção posterior do trigger de UPDATE não removia esse caminho de INSERT.
- Nova migration `backend/internal/db/migrations/0040_require_source_package_provenance.sql` substitui os quatro triggers relevantes de relink. A associação automática agora exige `NEW.package_name != ''`, igualdade exata com `media_sources.package_name`, mesmo `legacy_source_id` e condições de conflito/extension_id compatíveis. A migration é aditiva e substitui triggers em bancos que já aplicaram a migration 0039.
- Teste `TestExtensionInstallDoesNotGuessPackageLessImportedSource` cobre o caso em que a extensão é instalada depois da entrada importada sem proveniência: o ID numérico coincidente não preenche `extension_id` nem `package_name` e o estado indisponível permanece.
- A migration **não desfaz automaticamente associações históricas já feitas por triggers antigos**. Quando a proveniência foi perdida, não há evidência suficiente para escolher o repositório correto. Não executar detach/backfill heurístico; eventual reparação deve ser explícita, auditável e apoiada por evidência externa.

### Tsunagu — importação .tachibk segura e idempotente

- `backend/internal/backup/import.go` agora procura primeiro um registro de origem indisponível já importado por `legacy_source_id + external_id`. Se ele já existe sem package/repositório, a nova importação reutiliza o mesmo título/fonte e preserva capítulos/metadados/data, sem adotar a extensão que apareceu depois com o mesmo número.
- Se não há órfão anterior, a resolução inicial por Source ID só usa um candidato único. `importSetup` remove IDs repetidos do mapa resolvível; não escolhe arbitrariamente a última extensão quando dois repositórios publicam o mesmo Source ID.
- `TestImportDBInBatches` foi atualizado para criar candidatos duplicados, importar a fonte, instalar uma terceira extensão com o mesmo ID, e provar que a fonte sem origem do backup permanece desassociada. A reimportação deve continuar idempotente e não criar outra obra.
- Limite conhecido e intencional: `.tachibk` não carrega repository_key/package provenance. Um backup antigo com somente o número Mihon não autoriza atribuir a obra a um repositório. O registro é preservado e fica sem atribuição; a UI/fluxo futuro deve oferecer recuperação explícita quando houver evidência.

### Tsunagu — defesa adicional na resposta do Sync

- `backend/internal/mokusync/exchange.go`: após validar a identidade do peer que respondeu e antes de aplicar/transacionar `resp.Ops`, `syncWith` chama `requireLocalSyncCapabilities(resp.Ops)`. Um peer antigo, com defeito ou incompatível não pode induzir esta build a persistir chaves repository-aware que ela ainda não implementa.
- `TestSyncWithRejectsUnsupportedV2OperationsReturnedByPeer` faz um peer falso devolver uma operação com prefixo v2 e verifica `ErrPeerUpgradeRequired`, ausência da operação em `sync_ops` e ausência de avanço em `sync_peers`.
- Negociação/capability permanece deliberadamente **não anunciada**: `supportedSyncCapabilities()` ainda retorna lista vazia enquanto o codec, projeções e todos os caminhos de leitura/escrita v2 não estiverem implementados. O preflight/guard é uma barreira de integridade, não significa que Sync v2 esteja pronto ou habilitado.
- As provas de identidade de repositório e classloaders existem, e o registry JVM já possui testes de isolamento por runtime ID, mas isso não substitui a implementação ponta a ponta nem libera migrations estruturais.

### Commits desta execução no Tsunagu

- `972b68ae49990a9ffec24946cc8b2ee64006b5e4` — migration 0040 com verificação da proveniência por package.
- `d6aaf4b2c6840837df256d649b842086bb1747ca` — teste de instalação tardia da extensão sem vínculo por ID numérico.
- `969e64c35e32d7db1a9ef7666cc26766aad4519e` — rejeitar operações v2 recebidas antes de aplicar no Sync.
- `1dfda7a73f0e95e0f5f76388b75a212eb6309596` — teste de resposta incompatível do peer no Sync.
- `baf8ee9ccf9e6a08b166be63b3f504d56429c453` — reimportar órfãos sem adoção por pacote posterior.
- `176004f4ab9b13fae922aca090f3efe4b131e704` — impedir escolha arbitrária quando Source IDs colidem.
- `02ce8fa8be324b8fae19911b82e2e82c63081806` — atualizar o teste de reimportação para proveniência desconhecida.
- `fd4dcbea7a324eef2d2b145259a18f8399135891` — corrigir o literal do sync key no teste.
- `03f3e292c4a3ebda1fe28c28751a1373f80fdf51` — cobrir dois candidatos com o mesmo Source ID.
- Todos foram enviados apenas a `mYagoSec/Tsunagu` em `work/windows-desktop`. Nenhuma alteração foi enviada a `main` ou a repositórios originais.

### Validação automatizada e manual

- Os Actions finais no HEAD `03f3e292c4a3ebda1fe28c28751a1373f80fdf51` foram iniciados: push `51297772811` e PR `51297785140`. Na última consulta, os jobs backend e sandbox ainda estavam **in_progress**; não declarar CI verde antes da conclusão de ambos. Os runs anteriores em SHAs intermediários falharam no teste antigo `TestImportDBInBatches`, que esperava exatamente o vínculo automático por Source ID agora removido. Logs também mostraram erros transitórios de autenticação/rate limit do FlakeHub cache, mas a falha de backend identificada foi a expectativa de importação obsoleta.
- Moku permanece validado pelo push Action `51225033468` no HEAD `188854b`; este marco não altera o código Moku.
- Continuam abertos os P0 que precisam de validação no Windows: seek nos casos 20/33, 28 e 34/46; seleção do capítulo 13/36; Single/Double, RTL, offset e zoom; benchmark real de Biblioteca em cache frio/quente; startup/readiness; Busca Global/Popular e round-trip de backup. CI não substitui essa rodada integrada.
- Não foi gerado Setup/instalador. Nenhum banco do usuário, instalação normal, backup original ou dado Suwayomi foi consultado/modificado por esta execução.

### Próxima tarefa

1. Fechar backend + sandbox do Tsunagu no HEAD atual e corrigir qualquer regressão reportada antes de novos recursos.
2. Atualizar os handoffs com o resultado final real do CI.
3. Prosseguir na arquitetura multi-repositório somente em blocos completos e com os gates da ADR-0001: codec/projeções de Sync v2 com negociação bidirecional; teste de registry/JVM com mesmo packageName em runtime IDs isolados; depois desenho/migration SQLite em bancos sintéticos, com contagem/FK/rollback.
4. Projetar um procedimento explícito e auditável para recuperar fontes .tachibk sem proveniência; nunca adivinhar repositório pelo Source ID isolado.


## 91. Ajuste de validação CI — teste de importação e estado após correção (23/12/2026)

- No CI de PR do Tsunagu para o SHA `03f3e292c4a3ebda1fe28c28751a1373f80fdf51`, o job **sandbox passou** e o backend falhou em `go vet` antes dos testes: a variável local `removed` foi declarada duas vezes no mesmo escopo em `backend/internal/backup/importdb_test.go` (linhas 172 e 245). Nenhuma falha nova de comportamento foi relatada nessa execução.
- Correção enviada no commit `d04a396ce5b9ebe94ae0e9aaa642072375258919` (`test(backup): avoid redeclared nullable timestamp variable`): renomeada a variável do segundo bloco para `relinkedRemoved`. A branch atual avançou para 752 commits à frente / 0 atrás do `main` do fork; PR #1 permanece open/draft e aponta para esse HEAD.
- Actions para o SHA `d04a396ce5b9ebe94ae0e9aaa642072375258919`: push `51298546586` estava queued e PR `51298557341` in_progress na última consulta. **Ainda não aprovado**; confirmar backend, sandbox, vet/test e cross-compile no SHA exato. Runs mais antigos com falha são históricos e não representam o estado após a correção.
- O Moku continua sem alterações funcionais neste marco. Seu código funcional `188854b3fb381d28ec5eef2d3c22b44b96ce57c9` passou no Action `51225033468`; os commits posteriores `e0aeebd` e `1051898` atualizam apenas documentação compartilhada. O Action documental do novo HEAD deve ser observado separadamente.
- A variável `relinkedRemoved` e o restante do teste preservam a distinção entre origem sem proveniência e associação confirmada; não alterar essa expectativa para aceitar relink por ID numérico.
- Nenhum Setup foi gerado. Não houve alteração em `main`, nos repositórios originais ou nos dados do Suwayomi.


## 92. Estado final verificado do marco (23/12/2026)

- **Moku:** HEAD documental `c133d81bac50a3acb3e859869ea1e34027df6285`; o código funcional continua em `188854b3fb381d28ec5eef2d3c22b44b96ce57c9`. Action `51298691214` no HEAD documental terminou **completed/success**, incluindo Svelte/TypeScript, traduções, testes unitários e build de produção. Compare atual: 884 ahead / 0 behind do `main` do fork; nenhuma PR aberta.
- **Tsunagu:** código funcional corrigido mais recente `d04a396ce5b9ebe94ae0e9aaa642072375258919`. Os commits posteriores nesta sequência são somente documentação compartilhada. HEAD documental verificado `dd474b72f244982c5c858f9348d0476c1debc69e`; compare: 754 ahead / 0 behind do `main` do fork. PR #1 permanece open/draft, base `main`, sem merge.
- No push Action `51298546586` do SHA funcional `d04a396c`, o job sandbox concluiu **success**; o job backend ainda estava em `build / vet / test`, sem conclusão, e cross-compile não havia começado. PR Action `51298557341` no mesmo SHA e Action `51298716089` no HEAD documental também permaneciam em execução na última verificação. Portanto o CI total do Tsunagu segue **pendente**; o erro de redeclaração de `removed` registrado no SHA anterior foi corrigido como `relinkedRemoved` em `d04a396c`.
- Verificação final de documentação: `PROJECT_CONTEXT.md` idêntico nos dois forks (302.333 bytes, mesmo blob `8885df2d87f46ac699129fd2f78279fa381c67cd`); `PROJECT_READINESS_MATRIX.md` idêntica (22.225 bytes, mesmo blob `91ed63b09f50ae696c73b59b03c42e5a98f490df`). Atualizar as duas cópias sempre com o mesmo conteúdo.
- Próxima ação imediata: consultar o resultado final do backend no run `51298546586` e do PR; tratar qualquer falha nova antes de abrir outro bloco. Não considerar o Tsunagu validado integralmente enquanto backend, sandbox e cross-compile do SHA funcional não terminarem com sucesso.


## 93. Correções finais do importador .tachibk e validação pendente (23/12/2026)

### Sequência após a seção 92

- `7cc45e1c4a1932da9786a46e36203f51034ea7bb`: a busca de órfãos passou a exigir `extension_id IS NULL`.
- `462996394717ffb50cfb6a0c40c5843309010883`: a consulta foi estreitada corretamente para `extension_id IS NULL AND package_name = ''`, além de `kind='extension'`, `legacy_source_id` e `external_id`. Isso evita confundir uma fonte com pacote/repositório conhecido e removida com um placeholder realmente sem proveniência.
- `91461a688a3ed988f0bb13be01f4e7d37a5b7a31`: a emissão de aviso de “fonte indisponível” foi movida para dentro do ramo que cria o placeholder. Fontes resolvidas por `titles.ForSource` deixam de gerar avisos falsos. A reutilização de um órfão já existente continua emitindo aviso, como esperado.
- `4317434c7909991e867a3a7a39fdbdeb24946b66`: o teste de importação em lote ganhou uma asserção explícita: `Title 0` deve manter `package_name = com.example.test` e `extension_id` válido; a origem ambígua 999 permanece sem atribuição.
- `d1772d9c8553ea3e16aeafbf8044b80d06f54d1d`: corrigido o nome da coluna SQL no teste, restaurando `extension_removed_at`; a variável Go separada continua chamada `relinkedRemoved`. O commit anterior havia renomeado acidentalmente também o identificador SQL para `extension_relinkedRemoved_at`, causando a falha observada em Actions.
- Nenhum dos commits acima altera `main` nem qualquer repositório original; são commits do fork Tsunagu em `work/windows-desktop`.

### Diagnóstico fiel das falhas de CI

- Push/PR no SHA `d04a396...`: após resolver a redeclaração de variável de `go vet`, `TestImportDBInBatches` mostrou avisos falsos para títulos com extensão já conhecida. O motivo era o `res.Warnings = append(... unavailable source ...)` posicionado fora do `else` que cria placeholder. Não era falha do algoritmo de contagem ou perda de títulos.
- SHA `7cc45e1...` estreitou a consulta para registros não vinculados, mas o aviso ainda estava fora do ramo correto; o teste continuou falhando pela quantidade de avisos.
- SHA `91461a6...` moveu o aviso para o ramo de placeholder, mas o teste falhou com `no such column: extension_relinkedRemoved_at`. O erro foi reproduzido no SHA `4317434...` e corrigido no `d1772d9...`.
- Nos runs mais recentes para o candidato corrigido `d1772d9c8553ea3e16aeafbf8044b80d06f54d1d`, push Action `51300776140` e PR Action `51300786534`: na última consulta, sandbox `gradle test` e backend `build / vet / test` estavam em execução; cross-compile ainda pendente. **Não declarar o CI verde antes da conclusão dos jobs backend, sandbox e cross-compile.**
- O sandbox passou em vários SHAs anteriores, mas isso não substitui o backend. A falha de cache FlakeHub/GitHub cache (HTTP 418/rate limit) foi observada como ruído de infraestrutura e não explica as falhas concretas de teste acima.
- Próxima verificação deve ser feita nos dois runs do SHA `d1772d9...`. Se falhar, buscar o primeiro `--- FAIL:` do backend antes de editar.

### Estado de branches e integridade

- Moku HEAD: `c2262817de53ff7ee7a2557ad4eb5cfd0736d21e`, 886 ahead / 0 behind do `main` do próprio fork; Actions `51299257344` completed/success. Moku não teve alteração funcional nesta sessão.
- Tsunagu HEAD funcional atual: `d1772d9c8553ea3e16aeafbf8044b80d06f54d1d`, 761 ahead / 0 behind. PR #1 continua `open/draft`, base `main`, sem merge; head `work/windows-desktop`.
- Não foi preparado Setup/instalador. Nenhum dado original do Suwayomi foi lido ou alterado nesta execução.
- Os dois `PROJECT_CONTEXT.md` e `PROJECT_READINESS_MATRIX.md` devem continuar sincronizados byte a byte; conferir igualdade depois desta atualização.

### Próxima tarefa imediata

1. Fechar push `51300776140` e PR `51300786534` no Tsunagu SHA `d1772d9...`; conferir backend, sandbox e cross-compile.
2. Se ambos passarem, atualizar o handoff com CI verde e seguir para a próxima etapa arquitetural, sem gerar Setup apenas por este bloco.
3. Se falhar, corrigir apenas a primeira regressão real reportada; não reintroduzir associação por Source ID numérico.
4. Próximo gate multi-repositório continua sendo codec/projeções completas de Sync v2 com negociação bidirecional, depois prova integrada de registry/JVM e só então migration SQLite em bancos sintéticos com preservação de FKs/contagens/rollback.
5. Definir fluxo explícito/auditável para recuperar imports antigos sem repository/package provenance. Nunca inferir repositório pelo Source ID isolado.

## 94. Identidade V2: codec, handshake, registry e proveniência (23/12/2026)

### Gates do ADR-0001 já provados

- O codec puro em `backend/internal/mokusync/key_v2.go` define source identity como repository_key + packageName + sourceId + externalId e chapter identity como source key + chapter externalId. A codificação usa tuplas JSON canônicas e Base64 URL-safe; valida versão, formato, canonicalidade, UTF-8, tamanho, campos e Source ID.
- `key_v2_test.go` cobre round-trip, diferenças em cada componente, vínculo chapter→source, entradas malformadas e detecção de operações V2 pelo guard.
- O handshake HTTP tem testes para versão/capabilities, Hello legado contendo apenas node, preflight antes de enviar V2, proteção do servidor e rejeição de resposta V2 incompatível. `supportedSyncCapabilities()` permanece vazio: nenhuma operação V2 é anunciada ou transmitida.
- O registry JVM tem teste para dois artefatos byte a byte idênticos com mesmo packageName, mas runtime IDs, sources e classloaders separados. O teste de update/uninstall confirma que alterar ou fechar um runtime não afeta o outro.

### Provas CI já verdes

- Tsunagu commit `1f6f61a6007d9c804c570c360296a94a282ef67d`: push Action `51305306371` e PR Action `51305316389`; backend build/vet/test, sandbox Gradle e cross-compile concluíram success.
- Tsunagu commit `c8c409f20c8ed68266c0a1ae295665067f562fb5`: push Action `51305778566` e PR Action `51305787142`; backend, sandbox e cross-compile concluíram success.
- A base de importação também segue aprovada em `d1772d9` (push `51300776140`, PR `51300786534`) e no HEAD documental `d0d3171` (PR `51301180640`).

### Resolução de proveniência V2 — implementação preparatória

- `backend/internal/mokusync/source_identity_v2.go` adiciona `sourceIdentityForMediaSourceV2`. Só deriva identidade quando a linha ainda mantém a relação media_source.extension_id → extensions.repository_id → repositories.index_url e o packageName da fonte coincide com o da extensão.
- Usa legacy_source_id retido; só recorre ao Source ID da extensão quando o valor legado está ausente. Não resolve extension_id NULL, mesmo quando packageName e Source ID existem.
- Para Sideloaded, só usa `local:sideload:v1` quando index_url é `local:sideload` e apk_url está vazio. Extensões movidas de um repositório para Sideloaded, com apk_url antigo não vazio, permanecem sem identidade de origem recuperável.
- `source_identity_v2_test.go` cobre origem remota retida, source sem package, source destacado com package + Source ID conhecidos, extensão movida para Sideloaded, sideload explícito e duas URLs de repositório diferentes com o mesmo Source ID/external ID produzindo chaves distintas.
- Limite explícito: `media_sources` ainda não persiste repository_key. O helper não muda capture/project e não ativa V2. O schema ainda impõe UNIQUE(package_name) global, portanto a colisão real do mesmo packageName entre dois repositórios depende do rebuild futuro.

### Commits da continuação no Tsunagu

- `1f6f61a6007d9c804c570c360296a94a282ef67d` — isolamento do registry JVM para packageName igual e runtime update/uninstall independente.
- `c43b5fe6becebbcde92df55a1248590421e60632` — codec source/chapter V2.
- `a03d2b06c6736f5529da5b9a4ebc8940a42aee7f` — testes do codec.
- `133fbd01ea9c8adb585599529e1c6df07ae0531d` — simplificação da validação de identidade.
- `c8c409f20c8ed68266c0a1ae295665067f562fb5` — teste da detecção de operações V2 pelo capability guard.
- `2d0d3569e8fce716d7f234718f0e4231b5bf51e9` — resolução baseada em proveniência ligada à extensão/repositório.
- `4ae01d485de5fdfee69d1f360d77b3afe96e27ce` e `5daad0920d87888806e4facd6e662dc2503e3ddd` — versões iniciais dos fixtures detached; Actions encontraram conflito de prioridade local.
- `7a874cd1144ad0c3945be3e379e930f4473c279a` — corrige os fixtures usando prioridade 1.
- `c9634aa62ccbe26e919160f79ce600ae195b6985` — testa dois repository URLs com Source ID/external ID iguais.
- Todos os commits foram enviados somente a mYagoSec/Tsunagu na branch work/windows-desktop.

### Estado de GitHub Actions e branches

- Tsunagu HEAD atual: `c9634aa62ccbe26e919160f79ce600ae195b6985`, 773 commits à frente e 0 atrás do main do fork. PR #1 segue open/draft, base main, sem merge.
- Push Action `51306920321` e PR Action `51306934181` no SHA c9634aa: na última consulta, backend build/vet/test e sandbox Gradle estavam in_progress; cross-compile aguardava o backend. Não declarar o HEAD verde antes dos três gates concluírem.
- A versão intermediária `4ae01d` falhou nos fixtures por prioridade duplicada; `5daad09` repetiu a falha nos dois casos detached. A correção foi commitada em `7a874cd` e está incluída no SHA atual.
- Moku HEAD documental: `e67b6f2eb7e67c0eff1a798ef215279d2fe35d86`; Action `51301158994` completed/success. Nenhum código funcional Moku foi alterado nesta sessão; 888 commits à frente / 0 atrás e sem PR aberta.
- Nenhuma migration foi criada ou aplicada, nenhum Setup foi gerado e nenhum dado Suwayomi foi lido/modificado.

### Próxima tarefa segundo ADR-0001

1. Concluir push/PR no SHA c9634aa e corrigir qualquer falha de código/fixture remanescente.
2. Iniciar o rebuild SQLite em bancos sintéticos: repositories (repository_key, archived_at), extensions (runtime_id e UNIQUE(repository_id, package_name)), extension_source_variants com repository_key, media_sources com repository_key nullable + repository_name snapshot.
3. O migrador precisa calcular SHA-256 em Go com repository.RepositoryIdentityKey; SQLite não gera esse hash nativamente. Fontes sem relação verificável continuam NULL. Extensões movidas para Sideloaded com apk_url legado não devem ser reclassificadas.
4. Rebuild deve preservar IDs, índices, triggers, row counts e FKs; testar foreign_key_check, rollback, startup repetido e bases anteriores. Nunca usar a base real do usuário como laboratório.
5. Depois, atualizar sqlc, serviços/GraphQL, registry/cache e somente então integrar capture/project de Sync V2. Manter supportedSyncCapabilities vazio até todas as projeções e negociação bidirecional estarem completas.
6. Moku fica para etapa posterior de catálogo/ações por Extension ID, mantendo os P0 de leitura/Biblioteca/backup sem marcar validação manual como concluída.

## 95. Fechamento do gate CI c9634aa e ADR-0001 atualizado (23/12/2026)

- ADR-0001 atualizado no Tsunagu pelo commit `c3b0ef9da8a3754059e0300f479323798ae3e9cf`, seção 14: documenta provas aprovadas de codec/handshake/registry, limites da resolução de provenance e gate de rebuild SQLite sintético. Não houve migration funcional.
- Run PR `51306934181`, tentativa 1, no código `c9634aa`: backend build/vet/test success e cross-compile success; Gradle falhou antes da execução dos testes por rate limit externo. O log mostra Maven Central HTTP 429 ao resolver `kotlin-gradle-plugins-bom:2.4.21`, além de 429 no GitHub Actions cache e falha de autenticação/cache FlakeHub. Não foi uma asserção de teste ou compilação do código.
- Job sandbox que falhou (`158495893702`) foi reenviado isoladamente depois que o run pai terminou; a tentativa 2 está ativa sob o mesmo run `51306934181`, novo job `158500607639`, etapa `gradle test` in_progress na última consulta.
- Run push `51306920321` no mesmo SHA: sandbox Gradle success e backend build/vet/test success; cross-compile continua in_progress. A validação completa push continua pendente até esse step concluir.
- O push do SHA intermediário `7a874cd1144ad0c3945be3e379e930f4473c279a` (`51306834019`) terminou success em todos os jobs; confirma a correção dos fixtures detached, mas o SHA candidato atual continua sendo `c9634aa`.
- Moku HEAD documental `6c03726d838bcea48fd41f35c43f7d2843ed66fd`; Action `51307610163` completed/success (Svelte/TypeScript, traduções, unit tests e build de produção). Nenhuma mudança funcional Moku.
- HEAD documental Tsunagu é `c3b0ef9da8a3754059e0300f479323798ae3e9cf`; PR #1 permanece open/draft, base main, sem merge. As cópias `PROJECT_CONTEXT.md` e `PROJECT_READINESS_MATRIX.md` seguem byte a byte sincronizadas entre Moku/Tsunagu.
- Nenhuma migration foi adicionada/aplicada, nenhum Setup foi criado e nenhum dado Suwayomi original foi alterado.

### Próxima ação imediata

1. Fechar o sandbox rerun `158500607639` e o cross-compile do push `51306920321`.
2. Se o sandbox rerun voltar a falhar apenas com HTTP 429, registrar bloqueio de infraestrutura; não alterar código. O push do mesmo SHA já passou no Gradle e o backend da PR passou também.
3. Depois do CI de c9634aa, iniciar apenas em bancos sintéticos o rebuild controlado previsto na seção 14 da ADR-0001. Ainda não alterar bancos reais, não habilitar `supportedSyncCapabilities()` e não emitir Setup.
4. Manter a PR #1 draft até backend, migration, registry, API, Moku e matriz integral de aceitação estarem concluídos.

## 96. Identidade por repositório — protótipo sintético de SQLite e cache Moku (23/12/2026)

### Prova de reconstrução SQLite no Tsunagu — somente testes

- O teste backend/internal/db/repository_identity_v2_migration_test.go parte do schema real até 0040_require_source_package_provenance.sql e executa um rebuild sintético por migrateRebuild, sem registrar migration de produção.
- O fixture cobre a identidade composta de extensions (repository_id, package_name), variantes (repository_key, package_name, source_id) com provenance nullable, fonte de obra com repository snapshot, runtime IDs locais distintos, colisões de URL canonicalizada com rollback, e preservação de row counts/FKs.
- Gatilhos prototipados no teste cobrem relink/removal/reinstall e atualização da variante preferida com escopo por repository_key. Dois repositórios com packageName e Source ID iguais não devem afetar as fontes um do outro.
- A prova mantém repository_key NULL para fontes sem relação verificável, package divergente ou extensão remota transferida para Sideloaded sem evidência recuperável. Apenas sideload explícito (namespace local + APK URL vazio) recebe a chave reservada.
- HEAD Tsunagu 299135499f45db10993c295baddb6e5a9ef49d0e; push Action 51351670441 e PR Action 51351680963 concluíram success: backend build/vet/test, sandbox Gradle e cross-compile. PR #1 permanece open/draft, base main, sem merge.

**Limite:** isto é uma prova de teste, não uma migration funcional. O código de produção, sqlc, serviços, GraphQL, triggers migrados, archive/re-add e runtime_id end-to-end ainda não foram alterados. Não aplicar em banco do usuário.

### Correção de identidade do cache instalado no Moku

- src/lib/core/installedExtensionsCache.ts atualiza/remove entradas por ID local da extensão, usando o ID base antes do sufixo @sourceId; packageName não é mais a chave do cache.
- Instalar/atualizar substitui somente o grupo de variantes da linha local selecionada; desinstalar remove somente as variantes daquela linha. Duas linhas de repositórios diferentes com mesmo packageName permanecem independentes.
- Extensions.svelte:updateAll() deduplica por ID base e executa no máximo uma atualização por linha local, mesmo com múltiplos idiomas.
- Testes cobrem packageName duplicado entre repositórios e múltiplas variantes de uma linha.
- HEAD Moku f01871439c2faa6c1ce53d38798a67234e1cdc70; Action 51352920487 completed/success em diagnósticos Svelte/TypeScript, traduções, unit tests e build de produção.

### Bloqueios antes de criar a migration de produção

1. Trocar wrappers legados por packageName (lookup, attach, resolve, install/update/uninstall e GraphQL) por resolução exatamente única; resultado ambíguo deve ser erro explícito. As mutações modernas continuam endereçadas por Extension ID.
2. Alterar DeleteRepository para arquivar sem mover extensões instaladas para Sideloaded, sem remover extensões/variantes e sem perder provenance; AddRepository precisa canonicalizar/reutilizar a repository_key e reativar o registro arquivado.
3. Atualizar UpsertExtension para conflito (repository_id, package_name), consultas de media_sources, variantes e triggers de relink para (repository_key, package_name, source_id, external_id) conforme a entidade.
4. Integrar runtime_id a registry, artefatos, cache, locks e RPC; o cache de catálogo Moku agora usa o ID local, mas isso não substitui a namespacing completa de runtime/arquivos.
5. Só então registrar a migration especial de rebuild, gerar UUID e SHA-256 pelo migrador Go, executar preflight de colisões, validar IDs/índices/triggers/row counts/FKs e reexecução de startup em bancos sintéticos antigos.

supportedSyncCapabilities() permanece vazio; não houve migration de produção, Setup, merge ou acesso/alteração a dados originais do Suwayomi.

## 97. Lookup legado por packageName e política de arquivamento — continuidade (23/12/2026)

### Lookup legado seguro no Tsunagu

- Foi criado o helper compartilhado ResolveUniqueExtensionByPackageName em backend/internal/sync/sync.go. Ele consulta no mesmo snapshot SQLite até duas IDs locais por packageName e só carrega a extensão quando existe exatamente uma correspondência.
- Zero correspondências mantém sql.ErrNoRows; duas ou mais retornam ErrAmbiguousExtensionPackageName com orientação explícita para usar Extension ID. O texto não afirma uma quantidade exata de colisões, pois a consulta limita a amostra a duas linhas.
- Os cinco wrappers do Syncer que ainda recebem packageName (InstallExtension, UninstallExtension, UpdateExtension, ResolveMedia e ResolveMediaForSource), AttachSource e o fallback legado do GraphQL agora usam essa resolução única. Os caminhos por ID seguem diretos.
- O helper é testado para ausência, correspondência única, ambiguidade e ID local inválido. Um teste SQLite com schema sintético sem UNIQUE(package_name) insere duas linhas do mesmo package em dois repository_id e confirma que o lookup legado falha explicitamente; a correspondência única continua funcionando.
- O fallback GraphQL chama o helper compartilhado com Resolver.DB/Queries e não depende de Resolver.Sy existir. Isso corrige um panic observado em teste GraphQL que constrói Resolver mínimo.

### Política de arquivamento validada no fixture

- O teste sintético de rebuild agora mantém uma extensão instalada no repository_id original após archived_at ser preenchido; verifica que installed/jar_path, media_sources.extension_id, extension_source_variants e a linha repositories continuam presentes.
- O teste não chama o serviço real de DeleteRepository. O código de produção ainda precisa substituir transferência para Sideloaded e delete físico por archive; esse comportamento não está implementado até a migration/queries compatíveis.

### HEAD e CI observados

- Tsunagu HEAD: 50ec91d71ef3ca736d237938ef94868518a1d91c.
- Push Action 51356424019 e PR Action 51356432221: backend build/vet/test success e sandbox Gradle success; cross-compile ainda in_progress na última checagem. Não marcar como CI totalmente verde até os dois jobs concluírem.
- Falhas intermediárias foram diagnosticadas: 8e389b0 tinha um escape literal inválido no import do teste; 6fe3fb9 corrigiu o import e revelou que o fallback GraphQL dependia de Syncer não presente em um teste isolado. O helper compartilhado foi aplicado no HEAD atual e o passo backend passou nos dois fluxos.

### Próximos bloqueios

- As queries UpsertExtension e UpsertSideloadedExtension ainda usam ON CONFLICT(package_name), incompatível com remoção da unicidade global.
- AddRepository ainda encontra por URL bruta e não reativa um repositório arquivado por repository_key canônica.
- DeleteRepository real ainda move instalações para Sideloaded, marca fontes removidas e apaga o repositório; precisa virar archive sem alterar ownership.
- ListRepositories/SyncAllRepositories, consultas de variantes e fontes e triggers ainda precisam filtrar archived_at e usar repository_key.
- runtime_id não foi integrado ao caminho completo de artefatos/RPC/registry.
- Nenhuma migration de produção foi criada ou registrada; supportedSyncCapabilities() continua vazio.


## 98. Fundação de identidade persistente e arquivamento — atualização substitutiva (23/12/2026)

Esta seção atualiza/supersede as afirmações de status da seção 97 sobre a migration e o serviço de repositórios.

### Tsunagu — 0041_repository_identity_foundation.sql (código no branch; CI ainda pendente)

- A migration 0041_repository_identity_foundation.sql adiciona repositories.repository_key e repositories.archived_at. O migrador especial migrateRepositoryIdentityFoundation calcula os hashes em Go com repository.RepositoryIdentityKey, a mesma canonicalização usada pelo serviço; local:sideload recebe repository.SideloadRepositoryKey.
- O migrador faz preflight das chaves antes de gravar o backfill. URLs antigas que canonicalizam para a mesma chave geram erro com os IDs locais conflitantes; colunas, backfill e registro da migration são revertidos pela mesma transação. Não há tentativa de fundir os repositórios.
- AddRepository/ensureRepository passam a localizar, criar e reativar pela chave estável. Re-adicionar URL canonicamente equivalente reutiliza o mesmo ID SQLite; userinfo/credenciais podem mudar sem alterar a identidade, e o URL armazenado é atualizado.
- DeleteRepository agora marca archived_at; não move extensões instaladas para Sideloaded, não marca fontes como removidas e não apaga a linha. Sideloaded não pode ser arquivado.
- Queries SQLC de repositórios e catálogo (GetRepository, GetRepositoryByURL, ListRepositories, renomear, ListExtensionsByRepository, QueryExtensions, idiomas e contagem) ocultam repositórios arquivados. Consultas de extensões instaladas continuam incluindo-as, para preservar extensões em execução.
- O lookup SQLC legado GetExtensionByPackageName também deixa de retornar uma linha arbitrária quando encontra package duplicado. Wrappers principais continuam usando ResolveUniqueExtensionByPackageName para erro explícito de ambiguidade.

### Testes adicionados/ajustados

- repository_identity_foundation_test.go: backfill remoto e sideload, hash canônico, índice único, startup repetido e rollback de colisão com diagnóstico dos IDs.
- repository_archive_test.go: reativação da mesma linha por URL equivalente, atualização de credenciais, preservação de instalação/JAR/fonte, exclusão do catálogo ativo, idempotência e proteção da namespace Sideloaded.
- repos_test.go: substitui expectativa antiga de takeover por mirror; arquivar a origem mantém a instalação na origem original.
- Fixtures de teste que inserem repositórios depois da 0041 foram atualizados para persistir repository_key; testes de migrations anteriores continuam criando linhas sem chave antes do backfill que está sendo testado.

### Limite exato deste marco

A 0041 é só a fundação de identidade/arquivamento e está comprometida no branch, mas seu CI do HEAD 06715ef759a1440ba8fd6fd189f33c75717a26c2 está enfileirado (push 51362977615, PR 51362992638); portanto ainda não há aprovação CI deste HEAD. O PR #1 segue open/draft, base main, sem merge.

A unicidade global extensions.package_name ainda existe. A fundação atual não habilita dois registros com o mesmo packageName em repositórios diferentes. O próximo rebuild separado ainda precisa:
1. reconstruir extensions para UUID/runtime_id e UNIQUE (repository_id, package_name);
2. reconstruir extension_source_variants para (repository_key, package_name, source_id);
3. manter media_sources.repository_key nullable e snapshot repository_name, com backfill estritamente comprovável;
4. substituir triggers, ON CONFLICT, queries, GraphQL e serviços para a identidade composta;
5. integrar runtime_id a arquivos, cache, locks e RPC.

supportedSyncCapabilities() continua vazio; nenhum dado real do usuário ou do Suwayomi foi usado como laboratório, nenhum Setup foi emitido e nada foi mesclado.


## 99. Archive/re-add, stale-index guard e sincronização segura (23/12/2026)

### Estado validado no Tsunagu

- HEAD funcional: 0d701909b4d75724296bf5322462416e26d1f9d4.
- PR Action 51366288851 concluiu success em backend build/vet/test, sandbox Gradle e cross-compile.
- Push Action 51366282556 concluiu backend build/vet/test e Gradle success; cross-compile ainda estava in_progress na última consulta. Portanto o conjunto da PR está verde; o fluxo push ainda aguarda a etapa final.
- PR #1 segue open/draft, base main, sem merge.

### Proteção de fetch obsoleto e archive

- syncFetchedRepository aplica índices através de applyRepoIndexForSnapshot, que adquire repositoryAddMu uma única vez, valida que o repositório continua ativo e compara o index_url atual com o URL usado no fetch.
- Se DeleteRepository arquivou o registro durante o fetch, a aplicação é recusada. Se ensureRepository reativou a mesma repository_key mas atualizou userinfo/credenciais ou URL armazenado, a resposta obtida com o URL antigo também é recusada.
- O lock protege a checagem e as escritas SQLite em conjunto com archive/re-add. SyncAllRepositories ainda faz os downloads HTTP concorrentemente e aplica os resultados na ordem original, mantendo a propriedade determinística de mirrors.
- O teste de sincronização paralela expôs um deadlock quando syncFetchedRepository e applyRepoIndex tentaram adquirir o mesmo mutex. O commit 0d70190 centralizou a aquisição em applyRepoIndexForSnapshot. A suíte Go da PR voltou a passar, incluindo TestSyncAllRepositoriesFetchesIndexesConcurrentlyAndPreservesOrder.
- O teste de credenciais foi corrigido para exigir que canonical re-add mantenha o ID local e persista o novo index_url; a URL canônica não muda, mas o userinfo pode ser atualizado.
- O fixture sintético do rebuild também protege o caso legado de extensão remota movida para Sideloaded: APK URL não vazio mantém provenance desconhecida, mesmo após mudança de Source ID; somente sideload explícito com APK URL vazio recebe local:sideload:v1.

### Próxima fase: identidade composta de extensões ainda não habilitada

A 0041 continua sendo apenas a fundação de repository_key/archived_at. A unicidade global extensions.package_name persiste. Antes do rebuild de extensões/variantes/fontes, os fluxos abaixo precisam ser redesenhados e testados em conjunto:

1. extension_source_variants ainda usa package_name + source_id e o código manual em sqlcgen/extension_source_variants.go persiste variantes sem repository_key. PersistExtensionVariants precisa receber a identidade do repositório, preservar NULL quando a origem não é demonstrável e nunca relinkar uma origem de outro índice.
2. media_sources ainda é procurada/restaurada por package_name + external_id + legacy_source_id; GetMediaSourceByIdentity usa uma contagem global de extensions por packageName. O novo contrato deve resolver pela repository_key quando conhecida e deixar imports .tachibk sem origem quando ambíguos.
3. titles.Key, media_sync_aliases, SplitKey, aliases e o sync_key legado são packageName + externalID. A próxima etapa precisa definir a convivência dos identificadores v1 existentes com SourceKey v2; não reescrever aliases históricos por inferência.
4. backup/restore.go hoje cria restore_media_ext e reconecta media.extension_id usando packageName. Deve mapear por repository_key + packageName quando existe evidência; se o backup antigo não transporta repository_key e o packageName não é único, manter extension_id NULL em vez de selecionar uma linha arbitrária.
5. SQLC UpsertExtension/UpsertSideloadedExtension ainda usa ON CONFLICT(package_name), e GetExtensionSourceVariant ainda é endereçada por packageName/sourceId. Trocar para chaves compostas e contratos por Extension ID / repository_key, incluindo triggers de relink, update, remoção e preferência.
6. runtimeExtensionBaseID e sandboxExtensionID continuam sendo ext-{database ID}; o runtime_id UUID existe apenas na prova sintética. A migração real deve gerar/persistir UUID por linha e integrá-lo a arquivos, cache, locks, RPC e ExtensionRegistry antes de aceitar duas extensões iguais.
7. Moku já isola o cache do catálogo por ID local e agrupa variantes por linha, mas a UI ainda depende dos dados que o backend expõe. Não habilitar fluxos de duplicidade até GraphQL, backup/restore e sync de fontes estarem alinhados.

supportedSyncCapabilities() continua vazio. Nenhuma alteração em dados do usuário/Suwayomi, nenhum Setup e nenhum merge foram feitos.


## 100. Fechamento da fundação de repository_key e proteção de sync (23/12/2026)

### CI final

- Tsunagu HEAD de código 0d701909b4d75724296bf5322462416e26d1f9d4.
- Push Action 51366282556 concluída success em backend build/vet/test, sandbox Gradle e cross-compile.
- PR Action 51366288851 concluída success nos mesmos três gates.
- PR #1 permanece aberta/draft, base main, sem merge.
- O erro intermediário de timeout em TestSyncAllRepositoriesFetchesIndexesConcurrentlyAndPreservesOrder foi um deadlock introduzido pela aquisição do mesmo repositoryAddMu em duas camadas. O commit 0d70190 centraliza a aquisição em applyRepoIndexForSnapshot; a mesma suíte voltou a passar em push e PR.
- A falha intermediária do teste de reativação foi corrigida para exigir o novo index_url/credenciais após canonical re-add, mantendo repository_key e ID local.

### Estado atual de archive/re-add e sync

- 0041_repository_identity_foundation.sql persiste repository_key e archived_at; o migrador especial calcula hashes em Go, detecta colisões canônicas sem merge automático e reverte toda a operação em erro.
- ensureRepository cria, encontra e reativa pela chave estável; canonical re-add mantém o ID e persiste o URL atualizado.
- DeleteRepository arquiva e não move instalações, não apaga a linha e não desassocia fontes. Sideloaded não pode ser arquivado.
- applyRepoIndexForSnapshot valida repository ativo e URL do snapshot sob o mesmo mutex que serializa archive/re-add. Respostas de fetch realizadas antes de archive ou de mudança de credenciais são descartadas.
- SyncAllRepositories continua fazendo fetch HTTP paralelo e aplica os resultados na ordem original.
- O rebuild sintético também protege a distinção entre remota transferida para Sideloaded (APK URL mantida; provenance desconhecida) e sideload explícito (APK URL vazio; chave local).

### Bloqueios para habilitar duplicatas de packageName

A tabela extensions ainda mantém UNIQUE(package_name). Antes de criar a migration de rebuild e remover essa unicidade, os seguintes fluxos precisam receber identidade composta, testes e compatibilidade:

1. Variantes: extension_source_variants e sqlcgen/extension_source_variants.go ainda persistem/consultam packageName + sourceId. O novo contrato precisa incorporar repository_key; PersistExtensionVariants deve preservar provenance NULL quando não demonstrável.
2. Obras/fontes: media_sources precisa de repository_key nullable e repository_name snapshot. GetMediaSourceByIdentity e os fallbacks de titles.Store ainda usam packageName + externalId + legacy_source_id.
3. Chaves locais/v1: titles.Key, SplitKey, media_sync_aliases e sync_key ainda usam packageName + externalID. Preservar valores e aliases v1 já emitidos; não reescrevê-los por inferência. Definir a representação v2 separadamente.
4. Backup/restore: backup/restore.go atualmente guarda restore_media_ext apenas com packageName, reanexa extensões e atualiza media.extension_id por packageName, e restaura repos pelo index_url literal. O novo mapeamento deve usar repository_key + packageName e deixar extension_id sem atribuição quando um backup legado não fornece proveniência e há ambiguidade.
5. Upserts/queries: UpsertExtension e UpsertSideloadedExtension ainda usam ON CONFLICT(package_name); GetExtensionSourceVariant ainda recebe packageName + sourceId. Adaptar conflitos, queries e triggers de relink/preferência/remoção de forma coordenada.
6. Runtime: runtimeExtensionBaseID e sandboxExtensionID continuam emitindo ext-{database ID}; runtime_id UUID existe apenas no protótipo sintético. Integrar UUID a nomes de artefatos, cache, locks, RPC e ExtensionRegistry antes de aceitar duas extensões de mesmo package.
7. UI: o cache Moku já opera por ID local e Update All deduplica variantes, mas a interface depende de GraphQL e do backend para apresentar/operar proveniência completa.

### Limite

A identidade composta de extensão ainda não está liberada; a unicidade global de packageName permanece. supportedSyncCapabilities() continua vazio. Não houve Setup, merge ou uso de banco real/Suwayomi como laboratório.


## 101. Restore de backup por repository_key canônica (23/12/2026)

### Implementação

- backend/internal/backup/restore.go guarda em restore_media_ext o packageName junto da repository_key da extensão referenciada pelo título.
- Ao copiar os repositórios do dispositivo atual, o restore reintroduz repositórios do backup apenas quando sua chave canônica ainda não existe; o insert preserva repository_key e archived_at.
- Extensões do backup são associadas ao repositório pelo repository_key, não pelo index_url literal. Uma URL com userinfo, host em caixa diferente, porta padrão ou fragmento diferente não cria um segundo repositório se a chave canônica é igual.
- O remapeamento de media.extension_id prioriza (repository_key, packageName). Para compatibilidade com backups legados e a unicidade global ainda existente, pode reutilizar a única extensão com aquele packageName mesmo se o repositório local for diferente. Quando houver mais de uma correspondência e nenhuma chave canônica igual, a subconsulta não seleciona arbitrariamente uma extensão.
- Credenciais/URL atuais do dispositivo são preservadas quando ele já possui o repositório canônico; também preserva ID local/estado de uma extensão já instalada.
- Fixtures antigos pcDatabase/phoneDatabase agora preenchem repository_key explicitamente. O teste de restore entre dispositivos verifica que nenhum repositório termina com chave NULL.
- Novo teste TestRestoreReusesCanonicalRepositoryIdentityInsteadOfURLLiteral usa URLs canonicamente equivalentes, mas textualmente diferentes, e prova: uma única repository row; mesmo ID local do destino; URL/credenciais atuais mantidos; extensão instalada do dispositivo mantida; título do backup reanexado à extensão local; foreign_key_check limpo.

### CI final

- Tsunagu HEAD 9ca8a7de6114d9273a47c00f697c13e98f2b2dcf.
- Push Action 51372554537 e PR Action 51372567750 concluíram success em backend build/vet/test, sandbox Gradle e cross-compile.
- O bloco anterior de restore, commit fbe3600, também passou push 51372163646 e PR 51372180267 integralmente; falha intermediária do commit a743bb2 foi apenas import repository não usado e removido em fbe3600.

### Limite para a futura migration composta

O restore está pronto para 0041, mas mantém temporariamente NOT EXISTS por packageName para respeitar a constraint global atual. Ao introduzir (repository_id, package_name) em 0042, o insert de extensão do restore precisa mudar para testar a ausência dentro do repositório exato e continuar preservando a regra de que backup legado sem repository_key não pode selecionar package ambíguo.



## 102. Proteção de ownership em variantes e projeção de fontes (23/12/2026)

### Mudanças no Tsunagu

- `ListSourcesOfTitles` agora só associa metadados de variante quando o package da fonte coincide com o package da extensão apontada. O fallback para uma fonte histórica sem `extension_id` só pode escolher uma variante quando existe exatamente uma extensão com aquele package e a variante pertence à mesma linha. Package ambíguo ou provenance inconsistente não empresta ícone/idioma de outro repositório e não duplica a linha da fonte.
- `ListExtensionSourceVariants`, `GetExtensionSourceVariantByExtensionID` e a atualização de disponibilidade por ID exigem que o `extension_id` e o `package_name` da variante correspondam à extensão proprietária.
- O lookup e as mutações legadas por package/source continuam recusando seleção ou alteração quando existem múltiplas extensões com o mesmo package. O teste sintético verifica que ambas as variantes permanecem intactas.
- `UpsertExtensionSourceVariant` agora faz a validação de proprietário na própria instrução `INSERT ... SELECT`. Quando um Extension ID informado não pertence ao package da variante, não grava linha e retorna `ErrExtensionSourceVariantOwnerMismatch`; o caminho válido continua em uma única instrução SQL.
- Os testes do rebuild sintético cobrem package incorreto com ID local existente, fallback de fonte sem provenance ambígua, leituras por ID, mutations legadas ambíguas e rejeição de escrita com proprietário incompatível.

Commits Tsunagu: `986c73cc`, `7fac09a4`, `558a4374` e `a6212fde`.

### CI e estado exato

- HEAD de código validado: `a6212fded9244b92cdf14319cef5eee819d8879f`.
- Push Action `51405398131`: backend build/vet/test success e sandbox Gradle success; cross-compile ainda in_progress na última consulta.
- PR Action `51405408492`: backend build/vet/test success e sandbox Gradle success; cross-compile ainda in_progress na última consulta.
- Portanto o conjunto Go/Gradle passou, mas o CI completo do HEAD ainda não pode ser marcado como verde até ambos os cross-compiles terminarem.

### Limites mantidos

- `extensions` ainda conserva `UNIQUE(package_name)`; `extension_source_variants` ainda conserva a chave antiga por package/source. As mudanças acima são proteções de compatibilidade e não habilitam duplicatas em produção.
- Nenhuma migration 0042 foi criada/aplicada. `supportedSyncCapabilities()` continua vazio, sem transmissão Sync V2.
- Nenhum Setup foi emitido, nenhum merge ocorreu e nenhum banco real ou dado original do Suwayomi foi usado como laboratório.

### Próximos gates

1. Concluir e registrar cross-compile push/PR do HEAD `a6212fd`.
2. Persistir `repository_key` em `extension_source_variants` e `media_sources`, mantendo NULL quando a origem não puder ser demonstrada; converter relink/update/remove/preferência para a chave composta.
3. Adaptar títulos, aliases e restore mantendo a identidade V1 histórica e adicionando identidade V2 sem inferir origem em backups antigos ambíguos.
4. Trocar os upserts para conflito composto e integrar `runtime_id` a arquivos, cache, locks, RPC e ExtensionRegistry.
5. Só depois preparar o rebuild/migration composto em SQLite sintético e validar row counts, FK, rollback, startup repetido, archive/re-add e install/update/uninstall.



## 103. Fechamento de CI — ownership das variantes (23/12/2026)

Esta seção substitui o status parcial de cross-compile registrado na seção 102.

- Tsunagu código HEAD `a6212fded9244b92cdf14319cef5eee819d8879f`: Push Action `51405398131` e PR Action `51405408492` concluíram success.
- Os dois fluxos passaram backend `go build ./...`, `go vet ./...`, `go test ./...`, sandbox Gradle e cross-compile Windows amd64/arm64, macOS amd64/arm64 e Linux amd64/arm64.
- O PR #1 continua open/draft, base `main`, sem merge. O branch recebeu depois apenas atualização documental; nenhum código funcional foi alterado após o HEAD validado.
- Moku permanece sem mudanças funcionais neste marco; o Action documental do milestone anterior `51374762109` passou.

A proteção de projeção, leitura e escrita de variantes agora tem CI completo verde. Permanecem inalterados os gates: `UNIQUE(package_name)` ainda é global, variantes ainda não persistem repository_key no schema de produção, runtime_id ainda não é end-to-end, nenhuma migration 0042/Setup foi criada e `supportedSyncCapabilities()` segue vazio. Nenhum banco real ou dado original do Suwayomi foi usado.


## 104. Proveniência de repositório em fontes e variantes (23/12/2026)

Este marco implementa a primeira camada de proveniência por repositório no **Tsunagu**. O Moku não recebeu alteração funcional neste bloco; os dois contextos continuam compartilhados e idênticos.

### Commits e arquivos

Branch de código do Tsunagu: `work/windows-desktop`.

- `f331d02866fbf15cd73756ff479aac0f623ef7f8` — `feat(db): persist repository provenance for source variants`.
- `bdb3024b1d40fc67966ebb23edf203c2722553f0` — endurece os lookups, a projeção e os triggers contra associação entre repositórios diferentes.
- `be2cc5a70c495ca5da68fcb81267c8620c4da458` — evita escrita extra em atualizações normais e corrige fixtures do banco sintético.
- `d0387d5705f7d457f1505135257b118af4f7c057` — qualifica todas as colunas dos lookups após o JOIN de repositório.

Arquivos alterados:
- `backend/internal/db/migrations/0042_source_repository_provenance.sql` (novo).
- `backend/internal/db/repository_source_provenance_test.go` (novo).
- `backend/internal/db/queries/media_sources.sql`.
- `backend/internal/db/sqlcgen/media_sources.sql.go`.
- `backend/internal/db/sqlcgen/extension_source_variants.go`.

### O que a etapa entrega

- A migration 0042 adiciona `repository_key` às variantes e às fontes de obras e `repository_name` às fontes.
- O backfill só associa uma origem quando extension ID, package name e proprietário atual demonstram a relação. Fontes detached, package-less ou com proprietário incompatível continuam sem chave.
- Uma extensão remota movida para Sideloaded e ainda contendo APK URL não é reclassificada como se tivesse nascido local. Sideload explícito sem APK pode usar a identidade Sideloaded já conhecida.
- Triggers de instalação, atualização, remoção e relink preservam a proveniência conhecida. Fontes sem chave ainda podem ser recuperadas quando a identidade do package é única; uma chave conhecida de outro repositório bloqueia o relink.
- Lookups por extension ID/identidade e a projeção da Biblioteca deixam de aceitar metadados de uma variante cujo repositório não corresponde à fonte. O fallback legado sem chave só é aceito quando ambas as pontas não têm proveniência e a identidade permanece inequívoca.
- SQL de consulta e arquivo gerado usam as mesmas 18 colunas explicitamente qualificadas; não foi necessário alterar o shape do modelo `MediaSource`.
- Índices dão suporte aos novos filtros. Os triggers de proveniência de `media_sources` só fazem a escrita de snapshot quando a chave ainda é NULL, evitando uma segunda escrita em atualizações usuais da fonte.
- O upsert customizado de variantes deriva a chave a partir do proprietário validado e falha fechado diante de conflito de proveniência.

### Limites preservados

Esta **não** é ainda a migration de identidade composta. Permanecem intencionais:
- `UNIQUE(package_name)` global em extensions.
- A chave primária histórica `(package_name, source_id)` em variants.
- Compatibilidade de identidade V1 nos dados e backups antigos.
- `supportedSyncCapabilities()` vazio; Sync V2 não é anunciado nem habilitado.
- `runtime_id` ainda não integrado de ponta a ponta em artefatos, cache, locks, RPC e ExtensionRegistry.

Nenhuma unicidade global foi removida e nenhum banco real ou dado original do Suwayomi foi aberto ou alterado.

### Teste e CI

O novo teste `TestRepositorySourceProvenanceMigrationBackfillsOnlyVerifiableOwners` parte de um SQLite sintético migrado até 0040. Ele verifica backfill seguro/inseguro, Sideload explícito, extensão remota movida, recuperação de fonte legada sem chave, bloqueio de snapshot estrangeiro, isolamento dos metadados da Biblioteca e aplicação idempotente da 0042.

Iterações de CI anteriores expuseram:
1. fixture que tentava duplicar variantes padrão já criadas por trigger e trigger que fazia uma escrita adicional em atualização comum;
2. colunas não qualificadas que ficaram ambíguas depois de adicionar o JOIN de repositories.

Esses problemas foram corrigidos nos commits seguintes. No último snapshot verificado deste handoff, no HEAD `d0387d5705f7d457f1505135257b118af4f7c057`:
- Push Action `51420172078`: sandbox success; backend `build / vet / test` ainda in progress.
- PR Action `51420188130`: sandbox success; backend `build / vet / test` ainda in progress.
- O passo de cross-compile (Windows/macOS/Linux, amd64/arm64) ainda não havia começado, pois depende do término do job backend.

**Não considerar o CI completo verde ainda.** Ao retomar, consultar os dois Actions acima e confirmar build, vet, testes e cross-compile antes de avançar a migration de identidade composta.

### Estado do Moku e PR

- Moku permanece sem alteração funcional neste marco; HEAD de código observado: `d07971d17f4cb6b5e1003b8602d852b183322e20`. Push Action `51407290180` estava success.
- Tsunagu permanece no fork `mYagoSec/Tsunagu`, branch `work/windows-desktop`; HEAD de código observado: `d0387d5705f7d457f1505135257b118af4f7c057`.
- PR #1 continua open/draft, base `main`, sem merge.
- Nenhum Setup/instalador foi criado.

### Próxima sequência técnica

1. Fechar e registrar os Actions de push e PR do HEAD `d0387d5`.
2. Adaptar backup export/import/restore para transportar `repository_key` e snapshot de nome quando demonstráveis, preservando identidade V1 e sem adivinhar origem de backups antigos ambíguos.
3. Adaptar títulos, fontes e aliases para identidade V1 + V2 sem perder leitura dos registros históricos.
4. Só então desenhar a migration de identidade composta em SQLite sintético: colisões de package e source ID, rebuild de índices/constraints, contagem de linhas, FKs, rollback, segunda inicialização, archive/re-add, install/update/uninstall e restore.
5. Integrar `runtime_id` de ponta a ponta em artefatos, cache, locks, RPC e ExtensionRegistry. Só depois reavaliar a capability de Sync V2.

Não aplicar o rebuild composto a banco real nem habilitar duplicatas de package antes desses gates.


## 105. Identidade V2 usando proveniência persistida após remoção da extensão (23/12/2026)

Este marco liga a primeira migration de proveniência ao helper experimental de identidade V2, sem habilitar o protocolo V2.

### Commits do Tsunagu

Branch: `work/windows-desktop`.

- `e3afcbbc82448ce99c2f87fa22e0253105a33058` — `feat(sync): retain V2 source identity after extension removal`.
- `b03a720fadc52c998f514754e864c1042ec7a564` — `test(sync): persist legacy source ID before detaching`.

Arquivos:
- `backend/internal/mokusync/source_identity_v2.go`.
- `backend/internal/mokusync/source_identity_v2_test.go`.

### Comportamento

`sourceIdentityForMediaSourceV2` agora:
- lê `media_sources.repository_key` como snapshot primário de origem;
- consegue manter a identidade quando `extension_id` foi removido, desde que a fonte também retenha um `legacy_source_id` positivo;
- prefere o snapshot histórico mesmo se a linha da extensão for arquivada ou posteriormente apontar para outro proprietário;
- sem snapshot, só deriva a chave a partir de uma extensão ativa ligada pelo mesmo `extension_id` e `package_name`;
- mantém a regra estrita para Sideload: somente uma extensão explicitamente local, sem APK URL, recebe `SideloadRepositoryKey`;
- continua recusando inferência para fontes detached sem snapshot, fontes sem package e registros que só compartilham package/Source ID.

O teste `TestSourceIdentityV2UsesPersistedRepositorySnapshotAfterExtensionRemoval` usa SQLite temporário. Ele grava a chave e o ID histórico na fonte, remove a ligação `extension_id` e valida que a identidade composta continua disponível.

A primeira execução de CI em `e3afcbb` apontou uma falha no próprio fixture: o teste não persistia `legacy_source_id` antes de desconectar a extensão. O helper recusou corretamente a identidade sem Source ID retido. O commit `b03a720` corrigiu o fixture, sem alterar código de produção.

### CI final — commit b03a720

<badge color="success">Push e PR verdes</badge>

- Push Action `51439450579`: success completo — backend `build/vet/test`, cross-compile e sandbox.
- PR Action `51439459180`: success completo — backend `build/vet/test`, cross-compile e sandbox.
- Os seis alvos de cross-compile definidos no workflow foram concluídos: Windows, macOS e Linux, cada um em amd64 e arm64.
- O marco anterior da migration 0042 também está validado integralmente: push `51436820415` e PR `51436829881`, ambos success, no commit `d1fd702`.
- O Actions de Moku para o handoff anterior, `51421023635`, concluiu success.

A execução falha de `e3afcbb` foi substituída por `b03a720`; o novo HEAD tem push e PR verdes.

### Limites ainda intencionais

Este helper continua sendo infraestrutura experimental. Não foi integrado ainda aos fluxos de captura, troca e projeção do Moku Sync. Portanto:
- `supportedSyncCapabilities()` continua vazio;
- nenhuma operação de sincronização V2 é anunciada ou emitida;
- a identidade V1 `package_name + external_id` continua preservada para dispositivos antigos;
- `UNIQUE(package_name)` global e a PK histórica `(package_name, source_id)` continuam inalteradas;
- `runtime_id` ainda não está ponta a ponta em arquivos, cache, locks, RPC e ExtensionRegistry.

Nenhum Setup/instalador foi criado. Nenhum banco real ou dado original do Suwayomi foi lido ou alterado.

### Estado dos forks e PR

- Moku HEAD documental: `86bfff7dc4bbd3783282458505ac9eba27200e3f`; sem alteração funcional neste bloco.
- Tsunagu HEAD: `b03a720fadc52c998f514754e864c1042ec7a564`.
- Comparação com `main`: Moku 911 commits à frente, 0 atrás; Tsunagu 882 à frente, 0 atrás.
- PR #1 continua open/draft, base `main`, branch `work/windows-desktop`, sem merge.

### Próxima sequência

1. Levar `repository_key` para o formato de backup portátil Moku (nova versão do manifest, mantendo leitores V1/V2), com identidade de repositório explícita para extensões e variantes.
2. Adaptar backup export/import/restore e aliases para transportar a proveniência quando conhecida; backups Mihon antigos sem origem continuam preservados como órfãos, sem associação numérica adivinhada.
3. Integrar `runtime_id` e identidade composta nos artefatos, cache, locks, RPC, ExtensionRegistry, títulos e aliases.
4. Preparar a migration de unicidade composta somente em SQLite sintético, cobrindo colisões, FKs, rollback, segunda inicialização, archive/re-add, install/update/uninstall e restore.
5. Só depois de todos esses gates implementar capture/serve/project V2 e reavaliar `supportedSyncCapabilities()`. Manter Sync V2 desabilitado até lá.

Velocidade e responsividade continuam como prioridade permanente: mudanças futuras devem preservar caminhos de leitura rápidos, evitar polling de downloads e não introduzir buscas globais por package em operações recorrentes.

## Atualização — backup portátil V3 e proveniência multi-repositório (23/12/2026)

### Estado do marco

O Tsunagu agora exporta e restaura a proveniência de repositórios e fontes no backup portátil Moku, usando o formato de manifesto V3. Este marco foi implementado e passou integralmente pela CI no commit `8a619d3517a3a16d54fa05ddb4c5a4dee1574cde`.

### Commits de implementação

- `87f6438de17d0d9cd39c4dd4854b0bbfc1efd4d6` — `feat(backup): add portable archive v3 source provenance`.
- `2a05704277a97ccc516e3a846ed0f8f69f9ad73f` — `feat(backup): export and restore portable source provenance`.
- `cfb7bfdd13dbf1c53eda577f17050bfe61077044` — `fix(backup): restore source provenance without ownership takeover`.
- `1a456f15007809a0047b3383d6fb5f33ad6cce13` — `fix(backup): preserve detached source snapshots on restore`.
- `8a619d3517a3a16d54fa05ddb4c5a4dee1574cde` — `test(backup): cover V3 provenance export and safe restore`.

### Formato e exportação

- O manifesto portátil passa para versão 3. O leitor continua aceitando V1, V2 e V3.
- `WriteMokuArchive` continua produzindo V2 para manter os fixtures/callers legados explícitos; a nova rota de exportação usa `WriteMokuArchiveV3`.
- Repositórios e extensões carregam `repository_key`; o formato inclui também variantes de fonte e snapshots de proveniência para as fontes da Biblioteca.
- O identificador remoto é validado contra a URL canônica do repositório. Credenciais e fragmentos não participam da identidade; caminho e query continuam relevantes.
- A exportação só inclui a proveniência da Biblioteca quando o par Source ID/URL corresponde exatamente a uma única entrada do backup e a chave/package são verificáveis. Duplicatas ambíguas são omitidas.
- A importação resolve repositórios pela chave, reativa registros arquivados e não reatribui um package globalmente único a outro repositório.
- Variantes/sources históricos cujo dono atual mudou podem preservar o snapshot, mas perdem o vínculo ativo e ficam indisponíveis até existir um owner exato.

### Casos que permanecem sem inferência

Uma extensão remota movida para Sideloaded e que perdeu o snapshot do antigo repositório não é reclassificada como extensão local. O V3 pode preservar o binário com origem desconhecida, mas o restore não instala/reatribui essa extensão sem um owner verificável.

Backups Mihon antigos sem package ou origem verificável continuam sendo importados como órfãos quando necessário. Não inferimos repositório pelo Source ID isolado, coincidência de nome ou package de outra extensão.

### Testes e CI

- `backend/internal/backup/mokuarchive_v3_test.go`: round-trip do V3 e rejeição de extensão cuja chave não corresponde ao repositório declarado.
- `backend/internal/api/rest/portable_backup_v3_test.go`: testes SQLite temporários para URL canônica/reativação de repositório, exportação só de fontes verificáveis, detach de owner estrangeiro, preservação de variante histórica e bloqueio de conflito.
- Push Action `51455146331`: success completo no SHA `8a619d3`.
- PR Action `51455157681`: success completo no SHA `8a619d3`.
- Ambas executaram backend `go build ./...`, `go vet ./...`, `go test ./...`, sandbox `gradle test` e cross-compile de Windows/macOS/Linux em amd64/arm64.
- Uma execução intermediária do commit `2a05704` falhou porque o handler já chamava as rotinas de restore antes de elas entrarem no commit seguinte. As rotinas foram adicionadas/hardening em `cfb7bfdd`; o HEAD final `8a619d3` tem push e PR verdes.

### Limites mantidos

- `UNIQUE(package_name)` global continua em vigor; ainda não há suporte a duas extensões de mesmo package pertencentes a repositórios diferentes.
- A PK de variantes continua histórica em `(package_name, source_id)`; conflitos com uma chave já conhecida são bloqueados, não sobrescritos.
- `runtime_id` ainda não está integrado ponta a ponta em arquivos, cache, locks, RPC e ExtensionRegistry.
- O helper V2 continua experimental; não foi ligado aos fluxos de capture/serve/project.
- `supportedSyncCapabilities()` permanece vazio; Sync V2 continua desabilitado.
- O V3 atual é compatível para leitura de backups antigos, mas versões anteriores do aplicativo não conhecem o manifesto V3.

### Estado dos forks

- Tsunagu `work/windows-desktop`: HEAD funcional `8a619d3517a3a16d54fa05ddb4c5a4dee1574cde`.
- Moku `work/windows-desktop`: HEAD `d3325e4575823cdf219ab2081d93387ce7897824`; este marco adicionou documentação, sem alterar código funcional do Moku.
- Tsunagu PR #1 permanece aberto em draft, base `main`, sem merge.
- Nenhum Setup/instalador foi criado e nenhum banco real/perfil do Suwayomi foi lido ou modificado.

### Próxima sequência recomendada

1. Fazer uma revisão final do contrato V3/restore e adicionar casos de regressão se surgirem novos formatos legados concretos.
2. Integrar `runtime_id`/identidade composta nos artefatos, cache, locks, RPC, ExtensionRegistry e projeção da Biblioteca.
3. Preparar uma migration de unicidade composta somente em SQLite sintético, cobrindo colisões, FKs, rollback, segunda inicialização, archive/re-add, install/update/uninstall e restore.
4. Só depois integrar capture/serve/project V2 e reavaliar `supportedSyncCapabilities()`; manter V2 desabilitado até os gates completos.
5. Em paralelo, continuar os P0 do Moku para prontidão real: corrigir os bloqueios do leitor e da Biblioteca e medir desempenho no perfil isolado do Windows, sem tocar no banco do usuário.

Velocidade, responsividade, preservação de dados e compatibilidade continuam sendo requisitos permanentes; não liberar duplicatas de package nem anunciar Sync V2 antes de concluir essas etapas.

## Atualização — runtime IDs no backend/sandbox e preservação de sideload legado (23/12/2026)

### Identidade que já está implementada

Esta auditoria atualiza e substitui as constatações antigas da seção 52 que diziam que o ExtensionRegistry ainda usava packageName como chave central.

- O backend endereça instalações por ID local de linha (ext-<rowID>), com @<sourceID> para variante. As rotas GraphQL usam os helpers runtimeExtensionID/runtimeExtensionBaseID; operações novas no Syncer têm caminhos por Extension ID.
- ExtensionRegistry mantém extensions, pendingFiles, loadLocks e accessGates por runtime ID, não pelo nome declarado no APK.
- A fronteira gRPC recebe o runtime ID; o Extension.id retornado pelo sandbox é esse ID local, enquanto Extension.name mantém o packageName declarado.
- Arquivos novos são gravados sob nomes derivados do runtime ID. NovelPluginLoader usa o nome do artefato como namespace de PluginStorage, e caches/locks do sandbox recebem o runtime ID.
- Esses IDs são locais ao banco/dispositivo (ext-<rowID>), não UUIDs globais nem identidade de sincronização. Não confundir esse avanço com conclusão da identidade composta.

### Defeito de migração legado corrigido

O carregamento inicial ainda migrava arquivos antigos sideload-<nanos>.js para <plugin id>.js. Quando o destino já existia, o código apagava o arquivo legado. Isso podia descartar um artefato se o packageName declarado coincidisse com o nome de um runtime-ID já instalado.

O commit f80ba843f75bd1d867e0dd086258585ed54cf05f corrige o comportamento:

- Se o destino não existe, a migração histórica continua renomeando o arquivo.
- Se o destino já existe, o arquivo antigo é preservado com seu nome sideload-<nanos>.js e indexado por esse ID legado. Nenhum dos dois artefatos é sobrescrito ou excluído.
- O teste legacySideloadMigrationPreservesFilesWhenDeclaredIdCollidesWithRuntimeId verifica os dois caminhos: preservação do arquivo em colisão e migração normal quando o nome está livre.

Limite da solução: preservar o artefato não cria, por si só, uma associação confiável entre o nome antigo sideload-<nanos> e a linha de extensão do banco. A reconciliação de arquivos legados com Extension IDs precisa de um vínculo explícito/inequívoco; não inferir por nome quando há colisão.

### Cobertura de isolamento já existente

sandbox/src/test/kotlin/tsunagu/registry/ExtensionRegistryTest.kt já cobre:
- duas instalações com packageName igual sob runtime IDs distintos;
- carregamento de artefatos byte-idênticos com instâncias e classloaders independentes;
- update/uninstall de um runtime sem encerrar o outro;
- e, agora, colisão de um arquivo legado com um artefato nomeado por runtime ID.

backend/internal/sync/runtime_extension_id_test.go e testes GraphQL cobrem a construção de IDs locais por linha/variante. A unicidade global do banco ainda impede duas linhas com packageName repetido até a migration composta ser concluída.

### Estado real da negociação de Sync

A seção 52 também estava desatualizada ao dizer que Hello só retornava node e que a prova de capability ainda faltava. O protocolo já tem:
- GET /api/sync/v1/peer/hello, com node, nome, protocolVersion e capabilities;
- HTTPPeer.Hello compatível com peers legados que respondem somente {"node":"..."};
- preflight antes de enviar operações V2 e validação local antes de aplicar resposta recebida;
- rejeição no servidor de operações V2 incompatíveis, inclusive operações de saída que o peer não declarou suportar.

Os testes dessa proteção estão em backend/internal/mokusync/http_test.go (Hello novo/legado, preflight, respostas V2, guard local e HTTP 409). supportedSyncCapabilities() permanece vazio: nenhuma capability de identidade V2 é anunciada e nenhuma operação V2 é emitida. O handshake está testado; a integração de captura/projeção V2 ainda não foi concluída.

### CI e estado

- Push Action 51467217727: success no commit f80ba843.
- PR Action 51467228436: success no commit f80ba843.
- Backend go build ./..., go vet ./..., go test ./...; sandbox gradle test; cross-compile Windows/macOS/Linux amd64/arm64: tudo verde nos dois eventos.
- Moku funcional não mudou neste marco; a mudança de código está no Tsunagu sandbox. Nenhum banco/perfil do usuário foi acessado ou alterado.

### Limites e próxima sequência

- UNIQUE(package_name) global e a PK histórica de extension_source_variants(package_name, source_id) continuam inalteradas.
- IDs ext-<rowID> resolvem isolamento local no backend/registry, mas ainda não substituem uma identidade composta estável entre dispositivos.
- Arquivos sideload antigos preservados em colisão ainda exigem reconciliação explícita com a linha local.
- Sync V2 permanece desabilitado até capture/serve/project, migration e matriz de regressão passarem.

Próximos gates: (1) desenhar/testar a reconciliação de artefatos legados sem inferência perigosa; (2) concluir identidade composta no banco em SQLite sintético, cobrindo duplicatas, FKs, rollback, archive/re-add e restore; (3) integrar repository_key/runtime identity em capture/serve/project; (4) só então anunciar capability V2. Em paralelo, manter os P0 do leitor/Biblioteca e desempenho Windows como gates separados.


## Atualização — recarga de extensões no startup usa runtime ID local (24/12/2026)

### Defeito encontrado

A função `reloadInstalledExtensions()` em `backend/internal/server/http.go` ainda enviava `PackageName` como `ExtensionId` ao iniciar o sandbox e agrupava as respostas pelo mesmo nome. O restante do runtime já usa `ext-<rowID>` (e `@<sourceID>` para variantes). Assim, o startup podia carregar uma extensão sob uma chave que GraphQL e os caminhos atuais do backend não consultam; pacotes repetidos também podiam colapsar no mapa de associação.

### Correção

Commit Tsunagu `6f6050b72c03c93396bfc215b2e982cdb11b6e0f` (`fix(startup): reload extensions by local runtime identity`):

- O helper exportado `sync.RuntimeExtensionID` reutiliza a mesma construção de identidade local já usada pelo Syncer.
- `startupExtensionLoadBatch` envia `ext-<ID>` e mantém o registro do banco indexado pelo mesmo runtime ID.
- As variantes retornadas são agrupadas por `Extension.id`; apenas grupos que correspondem a uma linha solicitada são persistidos para essa linha. Respostas antigas identificadas somente pelo package não são mescladas.
- Testes em `backend/internal/server/http_test.go` cobrem duas linhas com o mesmo package, caminhos de artefato associados à linha certa, sideload sem JarPath e agrupamento de respostas legadas sem mistura.

### Validação

- Tsunagu PR #1 — Action `51505872955`: **success** no commit `6f6050b`. Backend `build / vet / test`, sandbox `gradle test` e cross-compile concluídos com sucesso.
- Action de push `51505865424`: ainda em execução na última verificação; sem falha reportada. Não registrar como verde até concluir.
- A PR #1 continua aberta como draft, base `main`; não foi mesclada.

### Escopo e pendências preservadas

- A correção cobre entradas instaladas com `JarPath` válido, que são recarregadas pelo backend. Registros de sideload sem `JarPath` continuam dependendo dos arquivos já indexados pelo sandbox.
- Artefatos legados com basename de package ou `sideload-<nanos>` ainda não têm associação demonstrável com a linha local; reconciliação explícita e conservadora continua pendente. Colisões e múltiplos candidatos devem continuar preservados, sem inferência.
- Não houve migration SQLite, mudança na unicidade global, alteração do fluxo de backup, Setup, acesso ao perfil real ou mudança de Sync V2. `supportedSyncCapabilities()` continua vazio.
- Esta é uma correção de identidade/recarga, não uma alegação de melhoria de desempenho. Os P0 de leitor e Biblioteca ainda exigem validação no Moku Test do Windows com logs e métricas correlacionados.


## 56. Reconciliação segura de artefatos legados no startup (24/12/2026)

### Problema fechado nesta etapa

Após a recarga inicial passar a usar `ext-<rowID>`, os artefatos antigos em `SANDBOX_EXTENSIONS_DIR` que não possuíam `JarPath` ainda precisavam de uma associação confiável com a linha local do banco. Associar apenas por basename/package poderia trocar o proprietário ou fazer dois artefatos colidirem.

### Implementação no Tsunagu

Commits em `mYagoSec/Tsunagu`, branch `work/windows-desktop`:

- `55840061206f35ed6f9cecf78bea4985cb61cbca` — mapa explícito de identidade e reconciliação no sandbox.
- `256d8db89ae1009eeb99d330abc6fc61f18cab31` — endurecimento contra colisões entre formatos e IDs/runtime repetidos; snapshot da lista de arquivos antes da migração.
- `ef03c46dbc7e2634f619a96fc828658e4842dadc` — testes de mapeamentos package/runtime duplicados.
- `8799f1c485860406df54efa5a779bcbe064aa9c9` — teste integrado do mapa a partir de SQLite sintético.
- `60f1871ae3428cc63453461a34d2f914d544bf40` — restringe o mapa ao repositório local de sideload e mantém a contagem de package global para recusar qualquer colisão remota/local.

O backend agora gera um arquivo temporário de conteúdo determinístico (permissão 0600) com packageName → runtime ID somente para extensões de `repositories.index_url='local:sideload'`, instaladas, habilitadas, sem JarPath e cujo packageName seja único em toda a tabela `extensions` (incluindo outros repositórios). O arquivo é passado apenas ao sandbox gerenciado; variáveis herdadas com o mesmo nome são removidas antes de configurar o processo. O cleanup ocorre depois do encerramento do sandbox.

O sandbox valida o packageName declarado pelo próprio artefato e só migra quando há exatamente um candidato físico para aquele package e nenhum artefato APK/JAR/JS já ocupa o runtime ID. Candidatos duplicados, proprietários ambíguos, colisões entre formatos e arquivos desconhecidos permanecem intactos sob seus nomes antigos. A reconciliação registra duração e contagens sem expor conteúdo da biblioteca.

### Testes e CI observado

- Backend: teste SQLite temporário com migrations reais cobre a seleção do sideload instalado/habilitado sem JarPath, exclusão de cache/disabled/not-installed e de extensão remota sem JarPath, conteúdo do mapa, diretório de armazenamento e permissão 0600.
- Sandbox: testes cobrem mapa inválido/duplicado, dois arquivos físicos para o mesmo package, colisão entre formatos, confirmação de metadata do APK e preservação de artefatos sem associação.
- Moku HEAD `cc2592a43f5dba099de3508eef5b2bf0fde05280`: Action `51507120077` success.
- Tsunagu commit `60f1871ae3428cc63453461a34d2f914d544bf40`: push Action `51510223903` e PR Action `51510232428` concluíram **success**. Backend `build / vet / test`, sandbox `gradle test` e os seis cross-compiles Windows/macOS/Linux (amd64/arm64) passaram nos dois eventos.
- PR #1 segue aberta como draft, base `main`, sem merge.

### Limites preservados

- Esta correção termina a associação segura dos artefatos legados, mas não habilita múltiplas extensões com o mesmo packageName.
- `extensions.package_name` continua globalmente único; `extension_source_variants` ainda mantém a chave histórica global `(package_name, source_id)`.
- A migration 0042 já adiciona `repository_key` às variantes/fontes e `repository_name` às fontes, com backfill conservador; ela não remove as restrições globais nem constitui a migration composta.
- `runtime_id` continua local `ext-<rowID>`, não UUID persistente entre dispositivos. Sync V2 continua desabilitado e `supportedSyncCapabilities()` permanece vazio.
- Não houve migration em banco real, Setup/instalador, acesso ao perfil Moku Test ou alteração de dados originais do Suwayomi. Este marco não demonstra melhoria de desempenho do leitor ou da Biblioteca.

### Próxima sequência

1. Confirmar conclusão das duas execuções de cross-compile deste HEAD.
2. Continuar o trabalho de identidade composta em um bloco coordenado: schema/constraints, variants, sources, triggers, queries/sqlc, operações GraphQL por Extension ID, backup/restore, runtime/artefatos e Moku UI.
3. Testar o rebuild apenas em SQLite sintético, incluindo colisões, row counts, foreign keys, rollback, segunda inicialização, archive/re-add, install/update/uninstall e restore.
4. Só integrar capture/serve/project V2 e reavaliar capabilities depois da matriz; manter Sync V2 desligado até lá.
5. Manter os P0 do Moku independentes: seek/Chapter Picker, Biblioteca em cache frio/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e round-trip do backup no ambiente Windows isolado.


### Fechamento da reconciliação local (24/12/2026)

A correção final de escopo em `60f1871` faz JOIN com `repositories` e filtra exatamente `index_url='local:sideload'`. A subconsulta de unicidade continua contando todas as linhas de `extensions`: se existir o mesmo package em qualquer outro repositório, o mapa não é gerado. O teste SQLite inclui deliberadamente uma extensão remota instalada/habilitada sem JarPath e prova que ela não é associada. O CI do commit final foi integralmente verde em push (`51510223903`) e PR (`51510232428`), incluindo os seis cross-compiles. PR #1 continua aberta como draft e sem merge.

A reconciliação legada está encerrada dentro desse escopo conservador; arquivos sem mapeamento único continuam preservados, sem associação inventada. Isso não libera package duplicado no schema nem conclui a migration composta.


## 58. Rebuild sintético — fonte sem Source ID e preservação do Sync V1 (24/12/2026)

### Lacunas fechadas no protótipo de SQLite

O trabalho permaneceu exclusivamente em `backend/internal/db/repository_identity_v2_migration_test.go`, dentro de banco temporário criado pelas migrations reais até 0040. Nenhuma migration de produção, schema em uso ou banco/perfil do usuário foi alterado.

- O índice sintético de identidade de `media_sources` agora usa `COALESCE(legacy_source_id, 0)` junto de `repository_key`, `package_name` e `external_id`. Assim, duas fontes sem Source ID conhecido não podem duplicar a mesma identidade dentro do mesmo repositório; a mesma tupla desconhecida pode continuar existindo em repositórios diferentes.
- Fixtures com `legacy_source_id IS NULL` em A e B, e outra linha com Source ID diferente, verificam a distinção.
- A variante do repositório A é marcada indisponível/disponível outra vez. O teste confirma que o processo não inventa vínculo para as linhas sem Source ID nem para a linha cujo Source ID é diferente.
- O protótipo remove a trigger histórica `title_sources_relink`, que religava por `packageName` sem considerar o repositório. Depois de excluir e reinstalar a extensão no repositório A, o teste exige que fontes desconhecidas e a fonte de B permaneçam sem owner incorreto; a fonte A com identidade exata volta a ser ligada.
- O teste grava um `media.sync_key` e um alias no formato V1 original (`packageName + 0x1f + externalID`) antes do rebuild e verifica que ambos permanecem byte a byte iguais depois dele.

### Codec V2 — auditoria, sem duplicação

A auditoria mais profunda encontrou o codec canônico já existente em `backend/internal/mokusync/key_v2.go`, junto de `source_identity_v2.go`. Ele já:
- valida `repository_key` (hash canônico ou namespace sideload), package, Source ID e external IDs;
- serializa tuplas sem concatenação ambígua e oferece decode canônico;
- vincula chapter key à source key completa;
- deriva a identidade de fonte a partir da proveniência armazenada ou de um vínculo exato ainda verificável.

O helper temporário que havia sido criado em `titles` foi removido por duplicar o codec e usar prefixo incompatível. A implementação oficial em `mokusync` é a única a manter. `supportedSyncCapabilities()` continua vazio; V2 não é anunciado nem integrado aos fluxos capture/serve/project.

### Commits e CI

- `44617dff76998a94068c36d1a1b02a1694dccac9` — testes para Source ID nulo e preservação do Sync V1.
- `6bf27cbfa0899e011c4d356afbdf8684aa845841` — correção do fixture para testar os bytes V1 exatos.
- `5d47b03cd1ae07913e4fe530ea042b9ac08f2000` — remove a relink histórica por package e verifica que reinstalação não reassocia fontes ambíguas.
- HEAD do Tsunagu no registro deste marco: `5d47b03cd1ae07913e4fe530ea042b9ac08f2000`.
- Push Action `51512561587`: backend `build / vet / test` ainda em andamento; Gradle já concluiu.
- PR Action `51512566810`: sandbox/Gradle success; backend `build / vet / test` ainda em andamento. Não registrar o CI integral como verde até ambos terminarem, incluindo os cross-compiles subsequentes.
- PR #1 segue aberta como draft, base `main`, sem merge.

### Limites e próximo bloco

- Este marco melhora a prova do rebuild sintético, mas não cria/aplica migration de produção, não remove `UNIQUE(package_name)` nem a chave global antiga de variantes.
- Restore permanece um gate: `restore.go` ainda usa compatibilidade global por package em partes da reinserção. A futura schema composta exigirá resolver extensões por `repository_key + package_name` e tratar `runtime_id` como identidade local sem importar estado local indevido de outro dispositivo. Isso precisa de teste integrado em DB sintético antes da migration definitiva.
- Depois do restore, revisar as queries/upserts/triggers restantes com package-only fallback, completar capture/serve/project V2 e só então reconsiderar a capability. Sync V2 permanece desabilitado.
- Em paralelo, Moku mantém os P0 independentes: leitor/seek/Chapter Picker, Biblioteca em cache frio/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e round-trip de backup no Windows isolado.
- Nenhum Setup foi gerado, nenhum perfil Moku Test foi acessado e nenhum dado original do Suwayomi foi modificado. Este bloco não demonstra melhoria de desempenho.

## 59. Restore compatível com identidade composta e runtime IDs locais (24/12/2026)

### Implementação no Tsunagu

Commit final do bloco em `mYagoSec/Tsunagu`, branch `work/windows-desktop`:

- `16428131b7243bd7473ace27c39eec6455cffe4c` — exige correspondência exata de repositório ao remapear mídia no restore composto e corrige a detecção da constraint composta.

O trabalho começou em `b6c23793bdf299d54de43704b3b763181e2f024a`; a revisão subsequente corrigiu a comparação da chave composta e removeu o fallback global no esquema novo. O HEAD que deve ser validado é `16428131...`.

- `extensionRestoreIdentityMode` inspeciona as constraints únicas reais de `extensions` pelo PRAGMA SQLite. Reconhece o schema legado `UNIQUE(package_name)` e o futuro schema `UNIQUE(repository_id, package_name)`; falha fechado se não reconhecer nenhum dos contratos. Também detecta a presença de `runtime_id`.
- `restoreMissingExtensions` preserva a compatibilidade legada: o schema antigo continua conciliando por packageName global, como antes. No schema composto, a existência é verificada por `repository_id + package_name`, permitindo importar o mesmo package de repositórios diferentes sem colapsar os proprietários.
- O remapeamento de `media.extension_id` usa a mesma regra: no schema composto, exige o repository_key exato da origem; o fallback de packageName só existe quando o banco realmente mantém a unicidade global antiga.
- Extensões importadas recebem estado não instalado e não recebem os caminhos locais do dispositivo de origem. Se `runtime_id` existir, cada importação recebe UUID v4 novo, gerado localmente.
- Num restore para dispositivo sem banco anterior, todos os `runtime_id` do snapshot são regenerados. Num restore sobre dispositivo existente, os runtime IDs, estado instalado e artefatos das extensões locais já presentes são preservados.

### Cobertura adicionada

Em `backend/internal/backup/restore_test.go`, foram adicionados fixtures SQLite sintéticos com schema composto:

- Backup com o mesmo packageName em dois repositórios e dispositivo receptor com o mesmo packageName em um terceiro. O teste exige três extensões independentes, mídia ligada ao repositório correto, runtime IDs locais novos nas importadas e preservação da extensão instalada do aparelho receptor.
- Restore em dispositivo novo exige runtime IDs diferentes dos IDs do backup, únicos entre si e estado de instalação/caminhos locais limpos.
- Os testes antigos do schema global permanecem; nenhuma migration de produção foi registrada ou executada.

### CI e estado do branch

- Commit de código: `16428131b7243bd7473ace27c39eec6455cffe4c`.
- Push Action `51516659881` e PR Action `51516666445`: backend `build / vet / test` ainda em andamento na última consulta. O job sandbox/Gradle da PR concluiu success; o sandbox do push ainda estava em andamento. **Não declarar CI integral verde** até backend, Gradle e cross-compile concluírem.
- PR #1 continua aberta como draft, base `main`, sem merge.
- Os dois `PROJECT_CONTEXT.md` permanecem sincronizados por este commit documental. `USER_FEEDBACK_AND_REMEDIATION_PLAN.md` do Moku não foi alterado porque este bloco não corrige regressão do cliente.

### Limites e próximo gate

- Esta mudança prepara o restore para o schema composto, mas o schema de produção ainda mantém `UNIQUE(package_name)`. Nenhuma migration composta foi criada/aplicada.
- Permanecem globais: `UpsertExtension` e `UpsertSideloadedExtension` usam `ON CONFLICT(package_name)`; `extension_source_variants` ainda faz upsert/chave por `(package_name, source_id)`; `GetMediaSourceByIdentity` ainda exige unicidade global do package; triggers de 0042 ainda contêm fallbacks/contagens package-only. Esses caminhos precisam mudar juntos com SQLC, serviços e APIs.
- Próximo bloco: fechar contrato de extensão por repository + package, variantes por repository_key + package + Source ID, leitura/relink de media_sources com provenance, triggers, GraphQL/REST e runtime_id nos arquivos/cache/locks/RPC/registry. Depois rodar a matriz sintética integrada de install/update/uninstall, archive/re-add, backup/restore e FKs.
- Sync V2 continua desabilitado; `supportedSyncCapabilities()` permanece vazio até capture/serve/project completos e negociação bidirecional.
- Nenhum Setup foi gerado, nenhum perfil Moku Test foi acessado e nenhum dado original do Suwayomi foi modificado. Os P0 de desempenho do Moku continuam independentes e sem alegação de melhoria neste bloco.



## 60. Variantes e recuperação de fontes com identidade de repositório (24/12/2026)

### Alterações no Tsunagu

Commit em \`mYagoSec/Tsunagu\`, branch \`work/windows-desktop\`:

- \`3647cce365cdcb4b638d01150139d4750169b4a3\` — \`Scope source variants and media relinking to repository identity\`.

Arquivos alterados:
- \`backend/internal/db/sqlcgen/extension_source_variants.go\`: detecta a constraint real da tabela para manter compatibilidade com o índice global atual e selecionar a chave composta no futuro schema; faz upsert por repository_key/package/Source ID quando essa chave existe; preserva provenance conhecida e só promove NULL quando a associação é comprovável; conflitos de owner/provenance falham sem takeover.
- \`backend/internal/db/sqlcgen/models.go\`: inclui repository_key no modelo interno de variante.
- \`backend/internal/db/queries/media_sources.sql\` e \`backend/internal/db/sqlcgen/media_sources.sql.go\`: adicionam \`GetMediaSourceByExtensionIdentity\`, que resolve fontes destacadas a partir do Extension ID local e do repository_key exato.
- \`backend/internal/titles/titles.go\` e \`backend/internal/titles/store.go\`: usam o novo lookup exato em ForSource e Attach, em vez de recorrer a packageName isolado.
- \`backend/internal/db/repository_scoped_source_identity_test.go\`: fixtures SQLite sintéticos para duas origens com o mesmo packageName e Source ID, refresh/availability isolados, promoção de provenance desconhecida apenas quando única, bloqueio de takeover e fallback de media_sources por repository_key.

### Validação observada

- Push Action \`51523898173\` e PR Action \`51523905539\` no commit \`3647cce...\`.
- Nos dois eventos, backend \`build / vet / test\` concluiu success e sandbox \`gradle test\` concluiu success, sem falha reportada.
- O passo \`cross-compile\` ainda estava em andamento na última consulta para ambos. Portanto o CI integral permanece **pendente**, não marcado como verde.
- PR #1 continua open/draft, base \`main\`, sem merge.

### Limites preservados

- A implementação escolhe a chave com base no schema que realmente está aberto. O banco de produção continua com \`UNIQUE(package_name, source_id)\` em \`extension_source_variants\` e \`UNIQUE(package_name)\` em \`extensions\`; o teste de coexistência usa apenas uma fixture sintética, não migra o banco real.
- \`UpsertExtension\` e \`UpsertSideloadedExtension\` ainda usam conflito global por packageName. Os triggers de 0042 e os demais fluxos de archive/re-add, install/update/uninstall, cache/runtime e RPC ainda precisam ser coordenados antes do rebuild composto.
- \`GetMediaSourceByIdentity\` permanece como lookup legado com bloqueio de ambiguidade; os caminhos internos de títulos que já têm Extension ID passaram ao lookup novo.
- Sync V2 continua desabilitado; \`supportedSyncCapabilities()\` permanece vazio até capture/serve/project e negociação bidirecional estarem completos.
- Nenhuma migration de produção foi criada/aplicada; nenhum Setup foi gerado; nenhum perfil local Moku Test ou dado original do Suwayomi foi acessado/modificado.

### Próximos gates

1. Fechar e registrar o resultado final dos cross-compiles do commit \`3647cce...\`.
2. Coordenar \`UpsertExtension\`/\`UpsertSideloadedExtension\` e semântica de colisão com sideload usando a identidade composta, sem takeover implícito.
3. Atualizar queries, triggers 0042, source lookup, GraphQL/REST e lifecycle para repository_key + package + Source ID; manter wrappers package-only estritos diante de ambiguidade.
4. Só depois executar o rebuild/migration composta em bancos SQLite sintéticos com row counts, FKs, rollback, startup repetido, archive/re-add, install/update/uninstall e backup/restore.
5. Integrar Sync V2 apenas quando capture/serve/project estiverem completos. Manter os P0 de desempenho do Moku separados: seek/Chapter Picker, Biblioteca fria/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e backup round-trip em perfil isolado.



## 61. Upserts de extensão por repositório e UUID local compartilhado (24/12/2026)

### Implementação concluída no branch de trabalho

- Tsunagu avançou os métodos `UpsertExtension` e `UpsertSideloadedExtension` para selecionar o comportamento a partir dos índices únicos reais de SQLite, detectados por `pragma_index_list` e `pragma_index_info`. A detecção é cacheada por instância de `Queries`; se a tabela estiver em um formato desconhecido ou `runtime_id` não tiver unicidade própria, a operação falha fechada.
- Enquanto a chave global `UNIQUE(package_name)` ainda existir — inclusive durante uma eventual transição em que a chave global e a composta coexistam — o wrapper preserva o comportamento legado. Uma sincronização remota não toma a linha de outro repositório; o sideload mantém o takeover legado apenas nesse modo.
- Quando a chave composta `UNIQUE(repository_id, package_name)` for a identidade ativa, cada repositório remoto passa a possuir sua própria linha para o mesmo package. O sideload usa a linha de `local:sideload`, coexistindo com os registros remotos e sem deslocá-los. Os dois upserts também validam o namespace do repositório no modo composto.
- Se a coluna `runtime_id` estiver presente, novas linhas recebem um UUID v4 local e conflitos preservam o ID que já pertence à linha. A geração foi extraída para `backend/internal/runtimeid`; o restore e os upserts usam agora `runtimeid.New()`, eliminando implementações duplicadas.
- `backend/internal/db/extension_identity_upsert_test.go` cobre schema legado, schema de transição com as duas chaves, coexistência de repositories com o mesmo package, linha sideload independente, atualização sem troca de row ID/runtime ID, namespace incorreto e schema composto sem a coluna de runtime. `backend/internal/runtimeid/runtime_id_test.go` verifica formato UUID v4, bits de versão/variante e unicidade.
- A implementação está no commit final `94466ad1a2f203cbb871eee188bca840ec04a8b8` (quatro commits cumulativos a partir do head anterior): `a67ba6c` iniciou os wrappers dinâmicos; `0c26337` corrigiu a expressão SQL intermediária; `d6db2b3` unificou a geração de UUID com o restore; `94466ad` removeu o import não utilizado. Os commits intermediários foram supersedidos pelo head final.

### CI do head final — estado observado em 24/12/2026

- Push workflow `51527715334` e PR workflow `51527724272`, ambos no head `94466ad1a2f203cbb871eee188bca840ec04a8b8`: backend `build / vet / test` concluído com sucesso e sandbox `gradle test` concluído com sucesso.
- O passo `cross-compile` estava em execução nas duas rodadas na última consulta, sem falhas reportadas. Não considerar o CI completo aprovado até o fechamento dos dois jobs backend e seus passos de cleanup.
- A primeira rodada sobre um commit intermediário foi corretamente rejeitada por erro de sintaxe na expressão UUID; a expressão foi abandonada em favor do pacote compartilhado. Outra rodada intermediária apontou import não utilizado, removido no head final. Esses resultados não pertencem ao head atual e não devem ser confundidos com sua validação.

### Limites que permanecem intencionais

- Nenhuma migration de produção foi criada/aplicada neste marco. O schema instalado ainda é global e os triggers de `0042_source_repository_provenance.sql` não foram reescritos.
- A coluna `runtime_id` ainda não foi conectada ao modelo SQLC `Extension`, ao cálculo de IDs no backend, ao mapeamento RPC nem ao runtime/cache do sandbox. O fluxo atual ainda usa `ext-<rowID>` e o sufixo de variante `@<sourceID>`; a linha do banco e o runtime ID futuro não podem ser considerados já integrados.
- As queries de repository, os caminhos de archive/re-add, lifecycle de install/update/uninstall, triggers de variants/media sources, GraphQL/REST e o mapeamento de artefatos legados precisam ser coordenados antes do rebuild composto.
- Nenhum Setup foi gerado. Nenhum perfil local Moku Test, banco original do Suwayomi, backup ou cache do usuário foi acessado ou modificado. A PR #1 de Tsunagu permanece aberta como draft, baseada em `main`; não foi mesclada.

### Próximos gates

1. Fechar e registrar o resultado final dos workflows push e PR deste head, incluindo cross-compile e cleanup.
2. Integrar `runtime_id` ao modelo de extensão e ao caminho backend → RPC → sandbox, com fallback compatível para bancos/artefatos legados e testes de duas extensões com o mesmo package em runtimes independentes.
3. Atualizar de forma coordenada as queries e triggers da identidade de repositório, incluindo archive/re-add, variants/media sources, install/update/uninstall, restore e aliases legados; não alterar isoladamente os triggers de 0042.
4. Só depois fazer o rebuild/migration composta em bancos SQLite sintéticos com row counts, FKs, rollback, startup repetido, archive/re-add, lifecycle e backup/restore. Não aplicar migration em banco real antes de todos esses gates.
5. Manter Sync V2 desabilitado até capture/serve/project e negociação bidirecional estarem completos. Os P0 de desempenho do Moku continuam separados: seek/Chapter Picker, Biblioteca fria/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e backup round-trip em perfil isolado.


## 62. Runtime ID persistente no backend, GraphQL e sandbox (24/12/2026)

### Implementação concluída no branch de trabalho

- O modelo interno SQLC `Extension` agora carrega `RuntimeID` como campo interno (não serializado em JSON). A hidratação é condicional à existência da coluna `runtime_id` e exige um índice único completo, não parcial. Em bancos antigos sem a coluna, o campo fica vazio e não há leitura adicional por extensão.
- A detecção da coluna runtime tem cache próprio por instância de `Queries`; o cache também é copiado para Queries ligadas a transações. Leituras unitárias usam uma consulta indexada; listas são hidratadas em lotes de até 400 IDs, evitando N+1. Isso foi separado da detecção da identidade de package para não bloquear leituras em bancos legados sem índice único de package.
- O backend agora escolhe o ID de sandbox a partir de UUID v4 persistido quando disponível, com fallback `ext-<rowID>` somente quando o banco não tem `runtime_id`. Variantes de source continuam usando o sufixo `@<sourceID>`.
- Instalação, atualização, sideload, consulta de detalhes/capítulos/páginas/episódios, operações de source, cache de imagens/capas, startup/reload e chamadas internas do GraphQL usam o mesmo ID persistente. Os IDs públicos do GraphQL continuam sendo os IDs numéricos locais de linha e seus sufixos de variante; o UUID é interno e não muda a identidade exposta à interface.
- A recuperação de artefatos legados usa UUID persistido da linha exata `local:sideload` quando disponível. Um package igual publicado por outro repositório não bloqueia essa associação, pois o UUID identifica a linha sideload. Sem coluna/UUID, permanece a regra antiga de package globalmente único; UUID vazio, inválido ou candidatos físicos ambíguos não provocam renomeação automática.
- O leitor do sandbox aceita somente IDs legados `ext-<número>` ou UUID v4 canônico no mapa de aliases. O registry já aceita UUID como base e a variante `@<sourceID>`; não foi necessário alterar o protocolo gRPC.
- Testes adicionados/estendidos: validação UUID v4; hidratação de resultados de upsert, leitura individual e listagem; isolamento de IDs em duas linhas; instalação/atualização/desinstalação com UUID persistido e nomes de artefato estáveis; agrupamento no startup; aliases legados com UUID, incluindo package duplicado em outro repositório; parser do sandbox para UUID válido e UUID malformado.
- O bloco está no head final `a7bedb2d94f50c0722d448ca02362638a281659d`. Commits cumulativos do runtime: `6ae6d71` (modelo/hidratação), `c0fe05d` (backend/GraphQL/startup), `4f0105b` (cobertura de ciclo de vida e mapa de artefatos), `7179b6e` (parser de UUID no sandbox), `3ac89ff` (corrige escapes da fixture Kotlin), `28c0d48` (desacopla leitura runtime da chave package e corrige fixture archived_at), `a7bedb2` (permite alias UUID sideload quando há package duplicado remoto).

### CI do head final — estado observado em 24/12/2026

- Push workflow `51550619245` e PR workflow `51550629405`, ambos no head `a7bedb2d94f50c0722d448ca02362638a281659d`: backend `build / vet / test` concluído com sucesso e sandbox `gradle test` concluído com sucesso.
- Os dois workflows concluíram integralmente com sucesso: push `51550619245` e PR `51550629405`, incluindo backend `build / vet / test`, cross-compile e cleanup. O marco de runtime está validado no push e na PR.
- As falhas dos heads intermediários foram corrigidas e supersedidas: primeiro o Kotlin test tinha escapes de tab/newline duplicados; depois o backend revelou hidratação acoplada à chave package e um fixture sem `archived_at`; por fim foi reforçada a regra de alias quando um package tem uma cópia remota e outra sideload. Não misturar os resultados dessas rodadas antigas com o head atual.

### Limites que permanecem intencionais

- Nenhuma migration de produção foi criada ou aplicada. O banco de produção ainda não recebeu a coluna `runtime_id` nem a restrição única correspondente; até a migração coordenada, a compatibilidade usa `ext-<rowID>`.
- A identidade composta de extensão ainda depende do rebuild futuro da tabela e da atualização coordenada dos triggers de `0042_source_repository_provenance.sql`, queries e operações de repository. Nenhum trigger de 0042 foi alterado neste marco.
- Nenhum Setup foi gerado. Nenhum perfil local Moku Test, banco original Suwayomi, backup ou cache do usuário foi acessado ou modificado. A PR #1 do Tsunagu continua aberta como draft, baseada em `main`; não foi mesclada.

### Próximos gates

1. Fechar os cross-compiles e cleanups do push e da PR para o head `a7bedb2`.
2. Coordenar o rebuild/migration que adicionará UUID v4 local e índice único por linha, com backfill seguro para todas as extensões legadas e preservação de arquivos/runtime existentes.
3. Atualizar em conjunto os triggers 0042, variants/media sources, archive/re-add, install/update/uninstall, queries, REST/GraphQL e backup/restore para repository + package + source ID; evitar qualquer migration isolada que deixe caminhos com chave global.
4. Validar o rebuild em bancos SQLite sintéticos com row counts, FKs, rollback, startup repetido, archive/re-add, lifecycle, runtime IDs e backup/restore antes de considerar migration para qualquer banco real.
5. Manter Sync V2 desabilitado até capture/serve/project e negociação bidirecional estarem completos. Os P0 de desempenho do Moku continuam separados: seek/Chapter Picker, Biblioteca fria/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e backup round-trip em perfil isolado.


## 63. Rebuild sintético — provenance nula e triggers de relink Mihon (24/12/2026)

### Cobertura adicionada

- Commit Tsunagu `4fb4711765bd23e1718e394292f3dd5a4ac2efe3`, arquivo `backend/internal/db/repository_identity_v2_migration_test.go`. O commit amplia exclusivamente o teste SQLite sintético do futuro rebuild composto; não altera migration de produção nem aplica mudanças a qualquer banco real.
- Os triggers sintéticos `extension_source_variant_relink_insert_v2` e `extension_source_variant_relink_update_v2` agora testam a promoção conservadora de `media_sources.repository_key IS NULL`: aceitam a associação quando o `extension_id` já aponta para a extensão exata ou quando o package ainda tem um único proprietário; continuam exigindo igualdade de package e Source ID e não capturam fontes de outro repositório.
- `extension_source_variant_removed_v2` também desanexa fontes cujo provenance era nulo quando a variant correspondente é removida, registrando `extension_removed_at`, sem desanexar a fonte da outra repository.
- Foram acrescentados os triggers sintéticos Mihon `mihon_source_relink_insert_v2` e `mihon_source_relink_source_id_v2`. Eles promovem provenance nula somente quando inequívoca, respeitam repository + package + Source ID, e incluem proteção contra colisões de identidade de `media_sources`.
- A suíte distingue uma extensão originalmente remota que foi movida para o namespace Sideloaded (mantém `apk_url` histórica) de um arquivo realmente sideloadado (sem `apk_url`). Alterar o Source ID da extensão movida não pode classificá-la por engano como sideload explícito.
- A cobertura mantém os casos de preferência de Source ID por repository, atualização de disponibilidade, package duplicado entre repositories, archive sem mover extensões instaladas, projeção de fontes com package incompatível/ambíguo e verificação final de `PRAGMA foreign_key_check`.
- As definições de trigger acima pertencem ao script temporário dentro do teste. `0042_source_repository_provenance.sql` e o schema de produção continuam inalterados.

### CI do head de teste — estado observado em 24/12/2026

- Push workflow `51554028822` e PR workflow `51554040088`, ambos no head `4fb4711765bd23e1718e394292f3dd5a4ac2efe3`.
- Estado histórico no momento do primeiro registro: Gradle da PR concluído e os demais jobs ainda em execução. O head `4fb4711` foi supersedido por correções de fixture nos commits `8728e4c` e `ff33c67`; a validação integral posterior está registrada na seção 64.
- O CI integral do marco de runtime anterior está fechado com sucesso no push `51550619245` e na PR `51550629405`, ambos incluindo backend, sandbox, cross-compile e cleanup.

### Limites e gates seguintes

- Este commit aumenta a confiança do rebuild sintético, mas não fecha a migração composta. Upserts globais `UpsertExtension`/`UpsertSideloadedExtension`, archive/re-add, queries e todos os caminhos de lifecycle/REST/GraphQL ainda precisam ser coordenados com as novas chaves.
- Nenhum trigger de produção foi substituído; nenhuma migration foi criada ou aplicada. Não usar este protótipo como autorização para migrar banco real.
- Próximo gate: validar integralmente CI do head `4fb4711`; em seguida fechar upserts e operações de repository para a chave composta e UUID local, ampliar testes de backup/restore e lifecycle; só então preparar rebuild/migration de produção com row counts, índices, FKs, rollback e startup repetido.
- Sync V2 permanece desabilitado até capture/serve/project e negociação bidirecional completos. Os P0 de desempenho Moku continuam independentes: seek/Chapter Picker, Biblioteca fria/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e backup round-trip em perfil isolado.


## 64. Runtime IDs, provenance dos leitores e fechamento do rebuild sintético (24/12/2026)

### BrowserCookies com identidade local

- Commits Tsunagu `5c25f5e931624a73f27727d138e700b2b23dd000` e `30b3eac11f0531fe0c1a7a813fc739b70cc35c0f`: foi adicionada resolução de `BrowserCookies` por runtime ID persistido UUID v4, alias local legado `ext-<rowID>` e sufixo opcional `@<sourceID>`.
- A validação mantém fallback de compatibilidade para package name somente quando ele identifica exatamente uma extensão; nomes duplicados entre repositórios continuam rejeitados. IDs inválidos, UUID inexistente e source ID não positivo não são aceitos.
- O teste de schema sintético cobre UUID, UUID com source suffix, aliases legados e banco antigo sem coluna `runtime_id`. O ajuste do commit `b466b112b0bae2c62799d6d1a0c7a572f8aacc57` manteve ativo o placeholder de `fmt.Sprintf` para montar o schema do fixture.

### Provenance ao ler variants

- Commit `4f575a79b1989a8e74ac86a29caa50ac2a1c4870`: `ListExtensionSourceVariants`, `GetExtensionSourceVariant` e `GetExtensionSourceVariantByExtensionID` agora juntam a extensão e o repositório proprietário e validam `repository_key` antes de devolver idioma/ícone/metadados.
- Um snapshot com key estrangeira não pode ser mostrado a outra extensão. A leitura por package continua exigindo owner globalmente único. Provenance `NULL` continua disponível apenas nos caminhos de recuperação legada permitidos.
- A exceção de uma extensão remota movida para `local:sideload` foi preservada: a linha local exata pode continuar usando variants com a key histórica quando conserva `apk_url`; sideload explícito (sem APK remoto histórico) não aceita key estrangeira.
- O teste `TestExtensionSourceVariantReadersRespectRepositoryProvenance` cobre key estrangeira, package duplicado, legado `NULL`, package único, extensão remota movida e sideload explícito. O fixture usa somente as colunas realmente presentes no schema sintético mínimo.

### Proteção dos triggers sintéticos

- Commit `a766d46142729ddab4fe449f3a871afed36ceb50`: os triggers sintéticos de relink de variants conferem que o `extension_id` aponte para uma extensão cujo package e repositório correspondam à identidade declarada pela variant, antes de relinkar uma `media_source`.
- Commit `125b90ba3ed52a1c1666b69ff4035961136c7d45`: a remoção de variant usa comparação null-safe `repository_key IS OLD.repository_key`. Uma variant sem provenance não desanexa um snapshot cuja repository key é conhecida e diferente.
- Commit `7db9cdf3b7afc7be3d0a58b1a1702495e501c332`, corrigido pelo fixture final `ff33c67305d330060a1608f24e2245ee1f5ea636`: os testes de INSERT e UPDATE tentam usar uma variant que declara o repository A mas aponta para uma extensão existente do repository B. A fonte permanece desanexada, conserva sua key e o marcador de remoção. A fixture usa o owner real `id=11`, package `org.example.independent`; nenhuma FK foi relaxada.
- Os testes foram ajustados em `87797c2bd2423830ee55de114ae3224cf6257d0c` para não inserir colunas inexistentes no schema mínimo, preservando o teste da exceção de extensão movida para Sideloaded.

### CI integral do head atual

- Head Tsunagu: `87797c2bd2423830ee55de114ae3224cf6257d0c`.
- Push workflow `51558600355`: sucesso integral, incluindo backend `build / vet / test`, cross-compile, Gradle e cleanup.
- PR workflow `51558608558`: sucesso integral com os mesmos jobs e cleanup.
- A PR #1 continua aberta como draft, base `main`, sem merge.

### Limites e próximos gates

- Os testes de triggers continuam sendo executados em schema SQLite sintético e não substituem `0042_source_repository_provenance.sql`. Nenhuma migration de produção foi editada ou aplicada.
- A implementação de runtime UUID já está integrada às leituras SQLC, lifecycle de instalação/atualização/remoção, chamadas ao sandbox, startup, GraphQL interno e validação BrowserCookies. Banco legado permanece com `ext-<rowID>`; o UUID só é exigido quando a coluna e o índice único existem.
- Próximo gate estrutural: fechar o conjunto completo de caminhos de operações/repository, lifecycle, REST/GraphQL e backup/restore sobre a chave composta, executando rebuild repetido, contagens antes/depois, índice único, `PRAGMA foreign_key_check` e rollback em fixtures. Só depois avaliar uma migration real.
- Sync V2 permanece desabilitado até capture/serve/project e negociação bidirecional completos.
- Os P0 de desempenho Moku continuam independentes e prioritários: seek/Chapter Picker, Biblioteca fria/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e backup round-trip em perfil isolado.


## 65. Moku — preservar cache LRU do leitor entre capítulos (24/12/2026)

### Diagnóstico e alteração

- A auditoria encontrou uma limpeza global de `resolvedUrlCache` em toda chamada de `loadChapter`, apesar de o cache de blobs já ter limite LRU de 48 entradas e o cache de URLs resolvidas ter limite de 96. Isso descartava também URLs de páginas de outros capítulos que ainda poderiam ser reaproveitadas.
- Os commits Moku `d194fb3dbfcfd265394ba2f1fc2219ef5eac5f37` e `51825b6fde055109f7591c384467122a0624ca10` retiram a limpeza global da navegação normal. A limpeza integral continua no encerramento do leitor; a troca de capítulo revoga somente páginas do capítulo de saída e prefetches descartados.
- `imageCache.revokeBlobUrl` agora emite o mesmo evento de invalidação usado pelo LRU quando uma URL é removida explicitamente. Assim, o mapa derivado de URLs resolvidas não conserva uma referência a um blob já revogado.
- O barramento de eventos ficou isolado em `blobCacheEvents.ts`, com testes de notificação a múltiplos consumidores e cancelamento de inscrição. Os limites de cache não foram aumentados.

### Validação e limites

- GitHub Actions Moku push `51566870382`, no HEAD `51825b6fde055109f7591c384467122a0624ca10`: **success** em diagnóstico Svelte/TypeScript, traduções, suíte unitária e build estático de produção.
- O workflow intermediário do primeiro commit foi cancelado pelo push corretivo; a validação verde é a do HEAD final, não a do commit intermediário.
- Não foi executado benchmark Windows nem medição fria/quente. Tratar a mudança como redução de invalidação desnecessária, não como ganho percentual já comprovado.
- Nenhum Setup/instalador foi gerado. Nenhum perfil, banco do usuário, dado do Suwayomi ou repositório original foi acessado/modificado.

### Próxima validação

- No perfil isolado do Moku Test, navegar A → B → A e repetir a troca, observando tempo até a primeira página útil e se páginas previamente carregadas são reaproveitadas.
- Cobrir `useBlob` ligado/desligado, PDF, Long Strip, retry de página e encerramento/reabertura do leitor. Confirmar que nenhum blob revogado é reutilizado e que o LRU permanece limitado.
- Manter pendentes os demais P0: regressões manuais do seek/Chapter Picker, Biblioteca fria/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e backup round-trip.
- Não gerar build de teste/Setup somente por esta mudança; agrupar a validação manual com o próximo conjunto funcional substancial.


## 66. Tsunagu — cachear descoberta do schema de variantes de extensão (24/12/2026)

### Problema confirmado

- `UpsertExtensionSourceVariant` consultava `pragma_index_list('extension_source_variants')` e `pragma_index_info` em cada gravação para redescobrir se a chave real era global ou composta. Uma extensão pode expor várias variantes e a persistência ocorre dentro de transações de atualização/startup; a mesma estrutura SQLite era inspecionada repetidamente embora não mude durante a vida normal do servidor.
- A descoberta também precisava sobreviver a `Queries.WithTx`, pois as gravações operam sobre query sets vinculados à transação.

### Correção implementada

- Tsunagu commit funcional `0606e22028d142cb8b18e25d13d686c7d66219a7` adiciona cache de schema por query set, com ponteiro compartilhado entre `New` e `WithTx`.
- A inspeção é protegida por mutex e somente resultados bem-sucedidos ficam em cache. Erros de consulta/cancelamento continuam permitindo nova tentativa; não são armazenados como modo válido.
- A lógica de detecção e as regras de conflito legacy/composite/NULL-provenance permanecem as mesmas. Não muda o schema, não cria migration e não altera a forma como variantes são atribuídas aos seus owners.
- Commit de testes `93672e048fa54d836e4a87a60d9b0cfe26b86e31`: três upserts repetidos verificam uma única inspeção de `pragma_index_list`; um teste em `sqlcgen` verifica que o cache é compartilhado com query sets transacionais.

### CI e limites

- Push workflow Tsunagu 51573705599 e PR workflow 51573714125, ambos no head funcional 93672e048fa54d836e4a87a60d9b0cfe26b86e31: sucesso integral em backend build/vet/test, cross-compile, Gradle e cleanup.
- A execução documental da PR Tsunagu 51574072306, no head 18023897c05b675af1ff74a9891240617466f5e7, terminou com sucesso. A execução documental Moku 51574059654 também terminou com sucesso.
- Nenhum benchmark real de inicialização foi executado; não registrar porcentagem de ganho. A redução confirmada é de introspecções repetidas por query set.
- Nenhuma migration, alteração no banco do usuário, acesso aos dados Suwayomi ou mudança nos repositórios originais. A PR #1 continua draft e não deve ser mesclada.

### Próximos passos

- O cache de introspecção está validado no CI. A auditoria prosseguiu para coexistência de package/source ID duplicados, archive/re-add, preservação do artefato instalado e resolução de variantes por identidade completa; os testes e commits desse avanço estão na seção 67.
- Não criar migration de produção nem habilitar Sync V2 antes de fechar os caminhos restantes de identidade composta e validar rebuild, rollback, contagens, índices e foreign keys em fixtures.
- No Moku, os P0 de seek/Chapter Picker continuam aguardando captura Windows; não alterar o mapeamento sem os diagnósticos do caso 13/36. O cache LRU do leitor também aguarda validação manual fria/quente no perfil Moku Test isolado.


## 67. Tsunagu — preservar identidade composta em archive/re-add, GraphQL e restore (24/12/2026)

### Archive e reativação do repositório

- Os commits Tsunagu dd74a911dad2b065d221c1d71bf83b475da6cba4 e 4defb0d9dd968899f359f6fcfc303576cd7190b8 adicionam a fixture SQLite de chave composta e o teste TestCompositeRepositoryArchiveReaddPreservesExtensionAndVariantIdentity.
- O cenário cria dois repositórios com o mesmo package e Source ID. Arquiva e reativa um deles usando URL canônica equivalente, atualiza o índice e confirma que repository ID, runtime ID, instalação/artefato local e variantes permanecem ligados ao dono correto; o outro repositório não é alterado.
- A prova é sintética. Nenhuma migration de produção ou base real foi aplicada.

### Identidade de extensão e variante nos caminhos GraphQL

- A auditoria encontrou que a migração de títulos resolvia a extensão por ID, mas depois chamava o wrapper legado por package name, perdendo a identidade local e ficando ambígua quando dois repositórios publicavam o mesmo package.
- Os commits 0c1528db032a33f3639d5c12ff8c8490f097c27f e ebb37d22168b9cee2ce2c5378a26744fb52c4c96 corrigem os caminhos migrateOne e AddMediaSource. Agora ambos propagam extension ID e Source ID até AttachSourceByVariantID.
- AttachSourceByVariantID carrega a linha proprietária exata e, para variantes não preferidas, recupera a variante por extension ID + source ID e valida o owner antes de sobrepor idioma, SupportsLatest e Base URL. AttachSourceByID mantém compatibilidade para a variante padrão; o wrapper antigo por package continua estrito e rejeita nomes ambíguos.
- O commit 4e271c6c9e75025e686b6214dae3abbab7ccb352 expande TestResolveExtensionByIDDisambiguatesSharedPackageNames. IDs numéricos e IDs variant-aware no formato extensionID@sourceID resolvem o reader certo, incluindo idioma/Base URL/flags próprios; lookup legado só por package falha de forma segura quando duplicado.
- O teste TestExtensionForSourceVariantKeepsRepositoryAndSelectedVariant comprova que dois repositórios podem ter o mesmo package e Source ID, sem misturar os metadados da variante ou aceitar um Source ID inexistente.

### Backup e restore de variantes

- O commit 93a1dddfe4509610db308c259ba79693a469d058 amplia o fixture de TestRestoreCompositeIdentityPreservesDeviceExtensionsAndRegeneratesImportedRuntimeIDs com extension_source_variants em chave composta e o trigger sintético de default insert.
- O restore agora é testado com o mesmo package e Source ID padrão em dois repositórios do backup e no repositório local do dispositivo. As variantes padrão são religadas à linha de extensão local exata; variantes suplementares do snapshot mantêm repository key, idioma e Base URL, sem serem associadas prematuramente ao reader errado.
- O fixture continua isolado em SQLite sintético. O teste não muda restore.go nem a migration de produção; variantes suplementares só passam a ter owner instalado quando o runtime da extensão as publicar novamente.

### Validação e limites

- O commit de teste 93a1dddfe4509610db308c259ba79693a469d058 inicialmente falhou nos workflows push 51577724230 e PR 51577733329. A causa foi apenas uma consulta ambígua no fixture (SELECT id após JOIN entre extensions e repositories), não uma falha na lógica de restore. O log identificou TestRestoreCompositeIdentityPreservesDeviceExtensionsAndRegeneratesImportedRuntimeIDs em restore_test.go.
- O commit corretivo 479f0f7579048f99d06c718a34bdd5b4e8c7dd2a qualifica a consulta como SELECT e.id. O diff desse commit é só essa linha no teste; não houve mudança na lógica de produção.
- No head 479f0f7579048f99d06c718a34bdd5b4e8c7dd2a, o push workflow 51578348955 e a PR workflow 51578356477 concluíram com sucesso integral: backend build/vet/test, cross-compile, Gradle e cleanup.
- As execuções documentais também concluíram com sucesso: Moku 51579522224 e Tsunagu PR 51579557782. Ambas validaram o handoff sincronizado após a correção.
- Os heads anteriores dd74a911dad2b065d221c1d71bf83b475da6cba4, 4defb0d9dd968899f359f6fcfc303576cd7190b8, 0c1528db032a33f3639d5c12ff8c8490f097c27f, ebb37d22168b9cee2ce2c5378a26744fb52c4c96 e 4e271c6c9e75025e686b6214dae3abbab7ccb352 passaram suas validações de código em push/PR; em particular, 4e271c6 concluiu push 51576804959 e PR 51576814343 com sucesso integral.
- O schema real ainda usa identidade global legada para extensions; os testes representam o contrato composto futuro. Nenhuma migration de produção foi criada ou aplicada, nenhum banco real ou dado Suwayomi foi tocado, nenhum Setup foi gerado e nenhum repositório upstream/main foi alterado.
- A PR #1 permanece aberta como draft, base main, sem merge.


### Próximos gates

- Fechar a Action da PR 51578356477 e a nova Action documental gerada por esta sincronização; corrigir qualquer falha antes de avançar.
- Continuar a auditoria dos caminhos restantes SQL, REST, GraphQL, installer/sideload, índices e backup/restore para garantir que cada operação preserve repository ID + extension ID + source ID. Os wrappers por package devem permanecer somente como compatibilidade estrita para owner único.
- Só após todos os caminhos e testes sintéticos de rollback, índices e foreign keys estarem fechados, avaliar a migration real. Sync V2 permanece desabilitado.
- Os P0 de desempenho Moku seguem independentes e aguardam medições/diagnósticos Windows em perfil Moku Test isolado.




## 68. Tsunagu — provar rollback de rebuild após DDL destrutivo (24/12/2026)

### Lacuna coberta

- O commit Tsunagu 7fdf224fb564f65668587e58f97fc793564f02be fortaleceu TestRepositoryIdentitySyntheticRebuildRollsBackForeignKeyViolation. O fixture adiciona uma coluna a uma tabela existente, atualiza um registro, remove uma tabela preexistente e só então cria uma referência estrangeira inválida para forçar o migrateRebuild a abortar.
- O commit a56ee5f7cd76339978136f153f91bd197a0a3c43 amplia as asserções: a tabela removida e seu conteúdo original voltam, a coluna e o update parciais desaparecem, a tabela criada durante a tentativa também desaparece, e os PRAGMAs retornam ao estado original.

### Invariantes exigidas

- A coluna adicionada e a atualização parcial desaparecem; a tabela removida e seu conteúdo original são restaurados; a tabela criada durante a tentativa falha também desaparece.
- O nome e os dados do repositório permanecem intactos, a migration não é registrada como aplicada e PRAGMA foreign_keys volta a 1 e legacy_alter_table a 0.
- O teste usa SQLite sintético, sem aplicar migration de produção ou tocar em base existente. A prova integral do rebuild composto foi adicionada no head 799e4c8928d7c03f3f570276258858bb78b96196.

### Próximos gates

- Confirmar push e PR do head 799e4c8 e corrigir eventual falha antes de ampliar a matriz.
- Não registrar migration 0043 de produção nem habilitar Sync V2 sem fechar migration real ensaiada em cópia sintética, backfill, rollback, índices únicos, triggers e foreign_key_check.
- Os P0 do Moku permanecem pendentes de captura Windows isolada; esta rodada não altera frontend nem gera Setup.

## 69. Tsunagu — rollback transacional da migration 0042 de provenance (24/12/2026)

### Cenário de falha tardia

- O commit 06eef7664247392619ac2a4787d612cb326ddd38 adicionou TestRepositorySourceProvenanceMigrationRollsBackPartialDDL em repository_source_provenance_test.go.
- O commit a56ee5f7cd76339978136f153f91bd197a0a3c43 fortaleceu a falha tardia: o fixture abre o schema até 0041 e cria um trigger UPDATE preexistente com o nome usado pela migration 0042. A 0042 executa os ALTERs, cria índices e consegue criar o trigger INSERT; depois falha ao tentar criar o trigger UPDATE duplicado.
- O teste exige que a transação restaure colunas e índices, preserve o trigger UPDATE que já existia, remova o trigger INSERT criado durante a tentativa e não registre 0042 como aplicada.

### Validação e limites

- O teste usa a migration 0042 real somente em uma base temporária que chegou até 0041. Não altera migration SQL, schema do usuário nem dados existentes.
- A validação final da sequência está no head 799e4c8928d7c03f3f570276258858bb78b96196; push workflow 51584682594 e PR workflow 51584692656 foram iniciados e ainda estavam pendentes na última consulta.
- Os heads anteriores 06eef76 e 7fdf224 passaram em push/PR, incluindo backend e Gradle. O head final substitui as validações intermediárias a56/e556.

### Próximos gates

- Confirmar os dois workflows do head 799e4c8.
- Permanecem bloqueados migration de produção 0043 e Sync V2 até o script composto completo demonstrar backfill, índices únicos, triggers, contagens e foreign_key_check em fixture isolada.

## 70. Tsunagu — rollback integral do rebuild composto sintético (24/12/2026)

### Reutilização do script de migração sintética

- O commit e556c1084a0e6cceffc9e2c7c670019018e05005 extrai a montagem do script de TestRepositoryIdentityV2SyntheticSQLiteRebuild para o helper compartilhado syntheticRepositoryIdentityV2Script.
- O teste de sucesso existente e o novo TestRepositoryIdentityV2SyntheticSQLiteRebuildRollsBackLateForeignKeyViolation executam o mesmo script. O caminho negativo acrescenta uma FK inválida em chapters somente depois de todas as recriações de tabelas, backfill, índices e triggers, provocando a falha final em foreign_key_check.
- O commit 799e4c8928d7c03f3f570276258858bb78b96196 confirma também valores concretos após o rollback: URL/nome do repositório, extensão instalada e caminho do artefato local, source owner/package/external ID e campos do capítulo permanecem exatamente como antes do rebuild.

### Invariantes cobertas

- A contagem das nove tabelas de domínio volta exatamente ao estado inicial.
- Colunas de repository_key/archived_at/runtime_id, índices e triggers da forma composta não sobrevivem ao rollback; o trigger legado volta a existir.
- A migration sintética não é gravada como aplicada, foreign_key_check volta a zero e os PRAGMAs foreign_keys/legacy_alter_table retornam a 1/0.
- O teste usa apenas uma base SQLite temporária iniciada até 0040. Não altera migrations reais, base do usuário, dados Suwayomi ou upstreams.

### Validação

- Push workflow 51584682594 e PR workflow 51584692656 foram iniciados no head 799e4c8928d7c03f3f570276258858bb78b96196; na última consulta ambos estavam em build/vet/test e Gradle, sem falhas reportadas. Resultado integral ainda pendente.

### Próximos gates

- Fechar o CI do head 799e4c8.
- Depois, avaliar colisão dos índices parciais somente se houver estado legado válido que consiga produzi-la; não construir fixture impossível sob as constraints antigas.
- Migration de produção 0043 e Sync V2 permanecem bloqueados até todas as invariantes estarem verificadas.



## 71. Tsunagu — verificar preservação de dados no caminho de sucesso do rebuild composto (24/12/2026)

### Cobertura adicional

- O commit Tsunagu `890ea0bfa0650b23f86590e424822451aac018e2` amplia o teste `TestRepositoryIdentityV2SyntheticSQLiteRebuild`.
- Antes, o caminho de sucesso verificava contagens de linhas, identidade de repositório, runtime IDs, chaves Sync V1, procedência e comportamento de relink. Isso não comprovava diretamente que alguns valores importantes das tabelas dependentes continuavam intactos.
- Foram adicionadas asserções de preservação para o título e external ID da mídia; source link e external ID do capítulo; progresso e estado de conclusão da leitura; chapter ID e status do download; nome da pasta e vínculo media-folder; e base URL da variante de extensão.
- Essa camada complementa, sem substituir, o teste de rollback que já verifica valores concretos de repositório, extensão instalada, source owner e capítulo após uma falha tardia.

### Segurança e escopo

- A alteração é exclusivamente de teste e usa a mesma base SQLite temporária iniciada na migration 0040.
- Nenhuma migration de produção foi criada/aplicada; nenhuma base real, backup, instalação Moku Test ou dado Suwayomi foi aberto ou modificado.
- Nenhum arquivo do upstream ou branch `main` foi alterado. O trabalho segue apenas em `mYagoSec/Tsunagu:work/windows-desktop`.

### Validação

- O CI do head anterior `799e4c8928d7c03f3f570276258858bb78b96196` foi confirmado integralmente verde depois do registro dos checkpoints 68–70: push `51584682594` e PR `51584692656`, ambos com backend build/vet/test, cross-compile e Gradle/sandbox concluídos com sucesso.
- A Action documental do Tsunagu PR, `51584998770`, e a Action documental do Moku, `51584965904`, também concluíram com sucesso.
- Para o novo teste `890ea0bfa0650b23f86590e424822451aac018e2`, push workflow `51640065214` e PR workflow `51640073261` foram iniciados. Ambos estavam em execução na última consulta; não registrar esta nova camada como aprovada até os dois terminarem.

### Próximos gates

- Aguardar o resultado integral dos workflows `51640065214` e `51640073261`; investigar qualquer falha antes de ampliar o rebuild.
- Depois, continuar a matriz de índices/constraints apenas com cenários que possam ocorrer sob o schema legado real. Não inventar colisões impossíveis sob as constraints antigas.
- Migration de produção 0043 e Sync V2 permanecem bloqueados até que os caminhos de identidade, backfill, índices únicos, triggers, rollback, archive/re-add, restore e foreign-key checks estejam demonstrados.
- Os P0 do Moku — seek/Chapter Picker e medições de Biblioteca/leitor no Windows — continuam aguardando diagnóstico e validação no perfil Moku Test isolado. Este bloco não altera o frontend Moku nem gera Setup.



## 72. Moku — impedir que buscas antigas repovoem o cache do leitor (24/12/2026)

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


### Estado dos branches após os checkpoints 71–72

- `mYagoSec/Moku:work/windows-desktop`: 940 commits à frente de `main`, 0 atrás, no momento desta atualização.
- `mYagoSec/Tsunagu:work/windows-desktop`: 966 commits à frente de `main`, 0 atrás, no momento desta atualização.
- `PROJECT_CONTEXT.md` segue mantido byte a byte idêntico nos dois forks. O PR #1 do Tsunagu permanece draft e sem merge.
- O novo teste de sucesso do rebuild composto (`890ea0b`) já passou em build/vet/test e Gradle nos fluxos push/PR; os cross-compiles ainda estavam em execução na última consulta. Não tratar como CI integral verde até o encerramento dos jobs.


## 73. Moku — impedir que respostas antigas repovoem o cache de páginas do capítulo (24/12/2026)

### Corrida confirmada

- A auditoria de `src/lib/core/cache/pageCache.ts` encontrou que `clearPageCache` removia o registro de uma requisição em andamento, mas não invalidava o trabalho assíncrono. Quando a resposta antiga terminava, o `.then` ainda podia gravar a lista no LRU e iniciar o prefetch de uma página já obsoleta.
- O `.finally` antigo removia `inflight[chapterId]` sem conferir se a Promise ainda era a atual; uma resposta antiga podia apagar a referência de uma busca mais nova do mesmo capítulo.

### Correção e testes

- Moku commit `1374acc9ca093e7cf5fe80ee03a22d9b25b223f0` adiciona tokens por capítulo usando o `createRequestTokenStore` já existente.
- A resposta só aquece `pageCache` ou inicia o prefetch prioritário se o token continuar atual. A limpeza por capítulo invalida apenas aquele token; a limpeza global invalida todos.
- A finalização só remove a entrada de `inflight` quando a Promise finalizada ainda é a Promise registrada para o capítulo.
- Foi adicionado um teste assíncrono em `requestTokenStore.test.ts` que deixa a resposta antiga terminar depois da substituta e comprova que o valor novo permanece publicado.

### Validação e limites

- GitHub Actions Moku push `51643025683` (#797), no HEAD `1374acc9ca093e7cf5fe80ee03a22d9b25b223f0`: **success integral** em diagnósticos Svelte/TypeScript, traduções, testes unitários e build de produção.
- A alteração não muda a ordem, identidade ou construção das URLs, nem amplia limites de memória. O cache LRU continua com os mesmos limites.
- Não foi executado benchmark nem teste manual no Windows. Nenhum Setup foi gerado; a validação integrada continua agrupada para uma rodada substancial no perfil Moku Test isolado.
- Isto fecha uma corrida de cache, mas não fecha os P0 de seek/Chapter Picker, Biblioteca fria/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas ou backup round-trip.

### Estado atual do Tsunagu e dos branches

- Tsunagu HEAD verificado: `569ebb2e24c64ed1711dac100e1be82d36da06bb`. O teste funcional mais recente, commit `890ea0bfa0650b23f86590e424822451aac018e2`, acrescenta verificações de preservação dos valores concretos de mídia, capítulo, progresso, download, pasta e variante no caminho de sucesso do rebuild composto sintético.
- Tsunagu push Action `51641171491` (#1229) concluiu success com backend e sandbox. A PR Action `51640289847` (#1228) também concluiu success em backend e sandbox; os fluxos push/PR do commit funcional `890ea0b` (`51640065214` e `51640073261`) passaram.
- A auditoria do rebuild confirmou a cobertura de constraints compostas, variantes, fontes com provenance nula, archive/re-add, triggers, rollback, contagens e foreign keys. A migration definitiva de identidade composta e o anúncio de Sync V2 permanecem bloqueados; os testes de rebuild continuam exclusivamente em SQLite temporário.
- No momento da verificação, ambos os branches estavam 0 commits atrás de `main`. Nenhum `main`, upstream, banco real ou dado do Suwayomi foi alterado.
- Tsunagu PR #1 permanece aberta como draft, base `main`, head `work/windows-desktop`, sem merge.

### Próximos passos

1. Agrupar a validação manual do Moku Test: navegação A → B → A, troca fria/quente, recarga de uma página com request anterior ainda ativo, PDF, Long Strip, retry e teardown.
2. Retomar o seek/Chapter Picker e as medições frias/quentes de Biblioteca e startup com a captura Windows já pendente; não adivinhar o mapeamento do seek sem evidência.
3. No Tsunagu, continuar a auditoria de estados legados que possam realmente existir sob as constraints antigas. Não criar/aplicar migration de produção 0043 nem habilitar Sync V2 antes de fechar todos os gates de preservação, índices, triggers, rollback e restore.


## 74. Moku — limitar a captura do click nativo do seek e limpar estados abandonados (24/12/2026)

### Fragilidade confirmada

- `ReaderProgressBar.svelte` armava um listener global `window.click` após `pointerup` para suprimir o click nativo que pode ser emitido no ancestral comum entre segmentos do trilho.
- O listener só era removido quando um click de ponteiro chegava. Se uma sequência de arraste terminasse sem produzir esse click, a guarda permanecia pendente e poderia consumir um clique posterior e independente em outro controle.

### Correção implementada

- Moku commits `cfe42ab5314c1747b1508ab22af8a0b3210aee77`, `e1cfdd3ff74b56610b295db4845c977fcfefe318` e `9918c3ad9ce1413354f00f326c6529e03ddebc04`.
- A captura é limitada ao container atual dos controles de progresso, seja a barra horizontal ou vertical. Um click fora desse container limpa o estado pendente sem cancelar a ação independente.
- Um watchdog de **250 ms** remove listener/estado caso o navegador não emita o click esperado. Um novo gesto de ponteiro também desarma qualquer captura anterior antes de iniciar.
- O helper puro `consumeSeekRootClick` implementa a regra de escopo e é usado pela UI. Três testes cobrem click fora do container, click nativo dentro do container e preservação de ativação por teclado.
- A importação de `consumePointerGeneratedClick`, ainda usada no click individual de cada segmento, foi restaurada no commit `9918c3a` após a análise estática detectar sua ausência.

### CI e limites

- Moku Action #800 (`51644670061`), no commit intermediário `e1cfdd3`, falhou apenas no diagnóstico Svelte/TypeScript por falta dessa importação. Os demais passos foram pulados; não é validação do código final.
- Moku Action #801 (`51644827641`), no HEAD `9918c3ad9ce1413354f00f326c6529e03ddebc04`: **success integral** em Svelte/TypeScript, traduções, testes unitários e build de produção.
- A mudança não altera o cálculo de slot, o mapeamento Single/Double/Long Strip, a lista de capítulos, as URLs ou os dados do leitor. Não declara resolvidos os saltos de seek relatados no Test #28; é uma correção do ciclo de vida da supressão do click duplicado.
- Nenhum benchmark ou teste visual Windows foi executado. Nenhum Setup foi criado e nenhum perfil/banco ou dado Suwayomi foi acessado/modificado.

### Estado dos dois projetos

- Tsunagu docs push Action #1230 (`51643362058`), HEAD `4d3750f454390ff9e48c8e0edc8fb4726f40f4c1`: **success integral** em backend build/vet/test, cross-compile e sandbox/Gradle.
- Tsunagu não recebeu alteração funcional neste bloco. A migration de identidade composta continua apenas em fixtures SQLite temporárias; Sync V2 segue desabilitado.
- Tsunagu PR #1 permanece aberta, draft, base `main`, head `work/windows-desktop`, sem merge.
- No compare verificado após os commits funcionais: Moku está 947 commits à frente / 0 atrás de `main`; Tsunagu 968 à frente / 0 atrás. Nenhum `main`, upstream ou branch original foi alterado.

### Próximo passo

- Agrupar o teste manual do Moku Test isolado: seek nos casos históricos, clique/arraste no trilho horizontal e vertical, liberação dentro/fora do trilho, clique rápido em controles vizinhos, teclado e troca de capítulo durante o gesto. Repetir Single, Double e Long Strip.
- Capturar Session Performance JSON e Backend Log da mesma sessão somente nessa rodada integrada. Não gerar Setup por esta correção isolada.
- Continuar os P0 de Biblioteca fria/quente, startup/Ready, Busca/Popular, fontes/FlareSolverr/capas e backup round-trip. No Tsunagu, manter migration 0043/Sync V2 bloqueados até todos os gates de identidade e preservação estarem fechados.

## 75. Moku — adiar a sincronização automática de repositórios até a tela de Extensões (24/12/2026)

### Evidência e decisão

- Em cada conexão bem-sucedida, `handleProbeSuccess()` iniciava `tsunagu.syncRepositories()`, mesmo quando a pessoa só pretendia abrir a Biblioteca.
- `SyncAllRepositories` busca índices remotos em paralelo e aplica os resultados ao SQLite em ordem determinística. Isso pode disputar leituras/escritas com a hidratação fria da Biblioteca. Os logs antigos registram contenção `SQLITE_BUSY` e trabalho de aplicação de índices no período de inicialização.
- Essa concorrência é um custo desnecessário removível, mas não prova que ela seja a causa dos 173 s observados na Biblioteca; a investigação do gargalo principal continua aberta.

### Implementação

- Moku commit `6f71750ca6e76ead77bac35baa51a2c4e36991a7`.
- Removido o disparo global de `syncRepositories()` do caminho de conexão/boot.
- A tela de Extensões consulta os metadados dos repositórios somente depois que a consulta inicial das extensões instaladas termina. A conferência e eventual sincronização acontecem em segundo plano e não bloqueiam a exibição dos cards.
- Política de frescor: sem repositórios configurados, não sincroniza; se pelo menos um índice não tem data válida, tem data futura ou foi sincronizado há 6 horas ou mais, atualiza os repositórios. Se todos estão dentro da janela, não faz trabalho de rede.
- A sincronização automática e o botão manual compartilham uma única Promise em andamento, evitando duplicação. O botão manual continua forçando a sincronização, e a adição de um repositório continua usando a sincronização direcionada daquele repositório.
- Novo helper puro `repositorySyncPolicy.ts` e seis testes cobrindo lista vazia, janela fresca, limite de 6 h, data ausente/inválida, repositório stale entre outros frescos e data futura.

### Validação e limites

- GitHub Actions Moku #803 (`51647171842`) no commit funcional: **success** em Svelte/TypeScript, verificações de tradução, testes unitários e build estático de produção.
- Nenhum benchmark ou teste manual no Windows foi realizado; nenhum Setup foi gerado.
- Nenhum banco, perfil Moku Test, backup ou dado do Suwayomi foi alterado.
- A correção remove uma sincronização automática do caminho de inicialização. Não deve ser contabilizada como resolução do P0 de Biblioteca fria até nova medição no Windows, com métricas de operação/campos GraphQL e Backend Log da mesma sessão.

### Próximo passo

Repetir o diagnóstico integrado da Biblioteca fria e quente sem a sincronização de repositórios concorrendo com o boot; usar os novos perfis GraphQL para localizar o custo real de cada campo/resolver. Manter o trabalho de recarga das extensões instaladas separado até haver medição que justifique alterar seu ciclo de vida.


## 76. Tsunagu — carregar extensões instaladas somente na primeira utilização (24/12/2026)

### Evidência e decisão

- O backend iniciava um preload em lote de todas as extensões instaladas depois de registrar o GraphQL. A sessão diagnóstica anterior tinha 76 extensões e registrava mais de um minuto de recarga em segundo plano; esse trabalho concorria com o uso normal do sandbox e elevava consumo de CPU/memória após o boot.
- O sandbox Kotlin já indexava os artefatos em pendingFiles e carregava fontes sob demanda no ExtensionRegistry.acquire(). O custo adicional vinha do backend enviar LoadExtensions para todas as linhas instaladas sem esperar uma chamada real de fonte.
- O desenho agora é sob demanda por extensão: o boot não lista nem dispara recarga em lote; o catálogo de InstalledExtensions volta a ser uma leitura do banco e dos metadados persistidos, sem acionar o sandbox.

### Implementação

- Tsunagu commits principais: 4160c127 (primeira carga sob demanda), adcec4f9 (serialização pelo runtime ID canônico), 8c4c99b (restauração dos helpers ainda usados fora do preload), 7c12a2b (expectativas finais dos testes) e 4de753f (remoção do teste antigo de preload e limpeza de import).
- Cada instância de sandbox.Client mantém seu próprio cache de extensões carregadas; esse cache nasce vazio em uma nova conexão/JVM, portanto um restart não confunde estado antigo com fontes carregadas no processo novo.
- A primeira RPC que precisa de uma extensão resolve o ID local pelo runtime ID; chamadas antigas por nome de pacote usam fallback estrito que só aceita uma correspondência única. Não há escolha heurística quando o pacote pertence a várias instalações.
- A extensão e o sourceId são tratados separadamente: idiomas/variantes compartilham a carga do mesmo runtime ID-base e a chamada final preserva o sufixo da variante.
- Para extensões de repositório, o resolver encontra o JarPath no cache e o sandbox instala/carrega esse artefato na pasta persistente do runtime. Para sideloads sem JarPath externo, o sandbox continua usando seu índice pendingFiles e a carga Kotlin já existente.
- singleflight compartilha a primeira carga; um mutex por runtime ID canônico também serializa nomes legados concorrentes, LoadExtensions explícito e UnloadExtension. Depois de obter esse bloqueio, o caminho do JAR é resolvido novamente para não instalar um caminho antigo que ficou obsoleto enquanto aguardava.
- Atualização usa o LoadExtensions explícito, cujo installAndUse substitui o artefato sob o bloqueio exclusivo já existente no registro Kotlin; removido o intervalo separado de unload/reload. Instalação explícita continua registrando o resultado no cache; unload invalida aliases relacionados.
- Erros gRPC e respostas sem nenhuma variante válida (sourceId > 0) não são memorizados como sucesso. A próxima chamada pode repetir a carga. Isso cobre a resposta vazia que o serviço Kotlin pode retornar quando uma extensão falha individualmente.
- Após a primeira carga bem-sucedida, todas as variantes são persistidas com PersistExtensionVariants; Moku Sync recebe ExtensionsChanged(). Uma flag protegida por mutex preserva a notificação caso a primeira extensão seja carregada antes de mokusync.Open() terminar.
- Removidos o helper de recarga em lote no servidor e o antigo mapa de tentativas do resolver. Preservado o helper de métricas gerais de inicialização, ainda usado para outras etapas do boot.

### Testes e validação

- Novos testes do cliente cobrem: carga única para idiomas concorrentes; aliases legados e runtime ID canônico concorrentes; retry após erro gRPC; retry após resposta gRPC vazia; cache após instalação explícita; invalidação e recarga após unload; e a validade do SourceID retornado.
- O registro Kotlin continua coberto por seus testes de ciclo de vida, que verificam carga preguiçosa, isolamento por runtime ID, atualização e unload sem compartilhar classloaders entre instalações.
- GitHub Actions #1253 (51670270690, push) e #1254 (51670277518, pull request) no SHA 4de753f6fcbb1ed8fda58e5c7816b2c2869111ed concluíram com sucesso em backend build/vet/test, cross-compile e sandbox Gradle. As falhas de #1251/#1252 eram de revisões intermediárias e foram corrigidas nos commits seguintes.
- Nenhum benchmark ou teste manual de Windows foi realizado ainda. Não afirmar que o atraso de 60+ s do preload foi removido em uma medição real nem que o P0 de Biblioteca fria (histórico de ~173 s) foi resolvido; isso requer teste integrado no Moku Test com Backend Log e métricas da mesma sessão.
- Sem Setup/installer; sem alteração de banco, perfil Moku Test, backup ou dado Suwayomi. Nenhuma migration foi criada e Sync V2 permanece desabilitado. Tsunagu PR #1 permanece aberta/draft, sem merge.

### Próximo passo

Depois do CI do SHA final terminar verde, agrupar a validação manual no Moku Test: boot frio com a biblioteca, abrir Extensões e Buscar/Popular, trocar entre variantes/idiomas, ler detalhes/capítulos/páginas, baixar e abrir streams conforme o tipo de fonte, instalar/atualizar/remover uma extensão e confirmar que o Moku Sync observa as variantes carregadas. Capturar Performance JSON e Backend Log da mesma sessão; comparar tempo de boot, consumo e primeira utilização de uma fonte fria.
## 77. Tsunagu — retry seguro de sideload e profiling da revarredura local (24/12/2026)

### Retry de extensões sideload

- A auditoria do ciclo de vida revelou duas falhas de retry distintas: se a carga preguiçosa falhasse, o registro Kotlin removia o JAR de pendingFiles; e se a instalação explícita copiasse o artefato para a pasta persistente, mas a criação do classloader falhasse, o arquivo ficava no disco sem ser reindexado.
- Commit Tsunagu f3b75f5 mantém o artefato pendente e o lock por runtime ID quando a primeira carga preguiçosa falha. Chamadas enfileiradas/futuras podem repetir a carga sem reiniciar o sandbox.
- Commit Tsunagu 74f0e11 faz installAndUse devolver o artefato durável para pendingFiles quando a carga da instalação explícita falha e repropaga o erro original; o próximo first-use RPC pode tentar novamente.
- Testes Kotlin de ciclo de vida cobrem falha transitória seguida de sucesso tanto na carga preguiçosa quanto na instalação explícita, incluindo a persistência do arquivo e a liberação das leases. Actions #1255/#1256 (51672292113/51672297894) e #1257/#1258 (51673147954/51673157094) concluíram verdes em backend e sandbox.

### Profiling de RescanLocalMedia e medição do boot

- A chamada Moku rescanLocalMedia é iniciada no sucesso do probe e executa Scanner.Scan, que percorre as pastas locais, calcula stamps dos títulos, enumera entradas e faz prune de caminhos dentro do root. O comportamento não foi atrasado, removido ou alterado: primeiro vamos medir antes de decidir qualquer mudança de agendamento.
- Commit Tsunagu 86ba586 adiciona local_source_scan_perf com duração e contagens agregadas: títulos verificados, títulos sem mudança, entradas de capítulo examinadas, mídias tocadas, capítulos adicionados, arquivos ligados e linhas podadas. Nenhum nome de série, caminho, ID ou mensagem de erro é incluído.
- O perfil GraphQL da operação RescanLocalMedia inclui duração total, status, espera do pool e tempo do campo Mutation.rescanLocalMedia. Commit ba5c0c3 também habilita os DataLoaders dessa operação, como LibraryChapterMetricsByMedia.
- No Moku, commits 105514b, 4761ded e 2c14015 adicionam o parser/export seguro localSourceScanEntries, permitem a operação/campo/loader RescanLocalMedia e testam os três eventos da mesma mutação. O relatório limita a 100 entradas recentes e mantém apenas valores numéricos/nomes de campo allowlisted.
- O resultado histórico de 6,497 s para RescanLocalMedia é uma amostra antiga e não deve ser tratado como baseline atual. A nova medição deve ser feita na mesma sessão do Backend Log e Performance JSON para separar scanner, field resolver e DataLoader.

### Validação e limites

- Moku Actions #805/#806/#807 (51674213841/51674722921/51674922281) concluíram verdes, incluindo testes e build estático.
- Tsunagu Actions #1260/#1261/#1262 (51674217486/51674716442/51674721867) concluíram verdes, cobrindo a instrumentação local e a liberação dos DataLoaders de RescanLocalMedia.
- No SHA funcional mais recente 6cff0b5f45918b72e763e6a8cef9dc8a4aefe100, Actions #1263 (51675202101, push) e #1264 (51675209556, pull request) concluíram com sucesso: backend build/vet/test, cross-compile e sandbox Gradle. O SHA está validado por ambas as execuções.
- A varredura local mantém exatamente sua semântica anterior; esta etapa só acrescenta logs e contadores. Nenhum banco, perfil Moku Test, backup ou dado Suwayomi foi alterado. Sem Setup/installer, migration nova ou ativação de Sync V2.
- Tsunagu PR #1 permanece aberta/draft e não foi mergeada.

### Próxima validação

Depois do CI do SHA final ficar verde, fazer uma única rodada agregada no perfil Moku Test: boot frio com a biblioteca, primeira Library, revarredura local, Extensões, Busca/Popular, variantes/idiomas, detalhes/capítulos/páginas, downloads/streams e ciclo de instalar/atualizar/remover. Exportar Backend Log e Performance JSON da mesma sessão. Comparar Library SQL, campos GraphQL, DataLoaders, RescanLocalMedia, local_source_scan_perf, SQLite transactions e consumo/tempo de boot. Só então decidir se o scanner local deve ser adiado, particionado ou mantido no boot.
## 78. Tsunagu — fases da revarredura local e evitar UPDATEs sem alteração (24/12/2026)

### Instrumentação por fase

- O profiling inicial registrava a duração total de `RescanLocalMedia`, contagens de títulos/entradas e operações GraphQL/DataLoader, mas não separava custo de ingestão, cálculo de stamp, escrita de capítulos e prune.
- Tsunagu commit `5a5c2b481ddbf333ee2cdb086eb5259bcccc75ea` acrescentou `ingest_ms`, `prune_ms`, `title_stamp_ms`, `chapter_ingest_ms`, `tx_begin_ms`, `tx_body_ms` e `tx_commit_ms` ao evento agregado `local_source_scan_perf`. Os tempos de `titleStamp`, capítulo e transação são subfases de `ingest_ms`; não devem ser somados com a fase pai. `tx_body_ms` mede a função de ingestão dentro da transação (pode incluir leitura de arquivo/arquivo compactado, além de SQL).
- `Result` mantém esses tempos como campos internos `json:"-"`; não altera o contrato GraphQL nem os dados persistidos. O log continua agregado por execução, não por capítulo.
- Moku commit `d2d2ccef7031ea8dc987922c8791ea1810ba0603` estendeu o parser/exportador com as fases e mantém compatibilidade com registros antigos sem os novos campos. Action #808 (51678505079) concluiu success em frontend checks, testes e build estático.

### Evitar escritas sem alteração

- A revarredura consultava cada mídia local e sempre executava `UpdateLocalMedia`, mesmo quando o título e o caminho efetivo da capa eram iguais. A query só altera `title` e `cover_local_path`; `cover_arg` nulo preserva a capa existente via `COALESCE`.
- Tsunagu commit `11618fbaef1b1049866c07756cecf515117936b8` compara os valores já retornados por `GetLocalMediaByExternalID` e retorna a linha atual sem `UPDATE` quando nada mudou. Se a capa foi removida, `cover_arg` inválido preserva a semântica anterior; se uma capa nova/substituta aparece, a escrita continua.
- `TestScanSkipsUnchangedMediaWritesAndPersistsCoverChanges` cria um banco temporário e um trigger de auditoria exclusivo da fixture: a segunda varredura precisa gerar zero updates; trocar `cover.jpg` por `cover.png` precisa gerar exatamente um update, mesmo com stamp de capítulo inalterado. Nenhuma migration ou alteração em banco real.

### CI e limites

- Tsunagu #1265 push (51678500418) e #1266 PR (51678505507), SHA `5a5c2b481ddbf333ee2cdb086eb5259bcccc75ea`: success integral, backend build/vet/test, cross-compile e Gradle.
- Moku #808 (51678505079), SHA `d2d2ccef7031ea8dc987922c8791ea1810ba0603`: success.
- Tsunagu #1267 push (51679791132) e #1268 PR (51679795716), SHA `11618fbaef1b1049866c07756cecf515117936b8`: **ambos success integral**, com backend build/vet/test, cross-compile e sandbox/Gradle. O teste de auditoria passou nos dois workflows.
- Sem Setup/instalador, sem mudança de schema/migration, sem alteração de perfil Moku Test, banco do usuário, backup ou dados do Suwayomi. PR #1 continua aberta/draft, sem merge.

### Próxima validação

Após CI integralmente verde, a próxima sessão agregada no Moku Test deve incluir boot frio, primeira Library e RescanLocalMedia. Comparar `ingest_ms`, `prune_ms`, `title_stamp_ms`, `chapter_ingest_ms`, tempos de transação e quantidade de títulos inalterados; verificar se a redução de writes aparece na duração/contensão. Exportar Backend Log e Performance JSON da mesma sessão. Não adiar ou particionar a varredura antes desses dados.

## 79. Tsunagu — reutilizar a listagem do título na descoberta de capas (25/12/2026)

### Custo redundante identificado

- Em cada título local, `ingestKind` chamava `findCover`, que podia executar até cinco `os.Stat` sequenciais (um por nome de capa), e em seguida fazia outro `os.ReadDir` no mesmo diretório para enumerar capítulos.
- O custo era repetido na revarredura iniciada após conexão, inclusive para títulos sem qualquer arquivo de capa. O objetivo deste bloco foi remover essa consulta de filesystem duplicada sem mexer no agendamento ou na semântica do scanner.

### Implementação

- Tsunagu commit `f1314f66bd24c924789a48353697f001a6e92118` adicionou `findCoverFromEntries`. `ingestKind` agora faz uma única leitura do diretório do título e reutiliza as entradas para procurar uma capa e para montar a lista de capítulos.
- A prioridade existente foi preservada exatamente: `cover.jpg`, `cover.jpeg`, `cover.png`, `cover.webp`, `cover.avif`. Os nomes continuam com correspondência exata e a confirmação final da existência do candidato continua usando `os.Stat`, como antes. Sem candidato na listagem, não há chamadas `Stat` para os cinco nomes ausentes.
- Se `ReadDir` falhar, o caminho antigo de descoberta da capa continua como fallback. Entradas parciais retornadas junto de um erro continuam disponíveis para a enumeração, preservando o comportamento anterior.
- Não foram alterados o cálculo do stamp, a ordenação natural, o parser de arquivos, a ingestão de capítulos, o prune, a sincronização local nem o momento em que a revarredura acontece.

### Teste e commits

- O teste `TestScanSkipsUnchangedMediaWritesAndPersistsCoverChanges` agora coloca `cover.jpg` e `cover.png` simultaneamente e confirma que JPG continua sendo escolhido primeiro. Depois remove JPG e confirma que PNG passa a ser persistido mesmo com o stamp de capítulos inalterado.
- O mesmo teste mantém o trigger de auditoria em SQLite temporário: uma revarredura sem alteração deve emitir zero UPDATEs na mídia; a substituição de capa deve emitir exatamente um.
- Commits cumulativos no Tsunagu: `f1314f66` (reuso da listagem), `e54e6a16` (regressão da prioridade e substituição) e `63b9a3b9` (preservar entradas parciais); o commit `a082aff5` corrigiu a reutilização da variável no teste.
- O head intermediário `63b9a3b9` falhou nos workflows push `51732072865` e PR `51732077444`: `go vet` e compilação apontaram `no new variables on left side of :=` na linha 327 do teste, causado pela redeclaração de `media`. O commit `a082aff5` corrigiu o teste usando atribuição (`=`), sem alterar código de produção.
- No head final de código `a082aff5f20eb3470ad78ecc5281a4fca1387d79`, Actions push `51732287540` e PR `51732294367`: `backend / build-vet-test` e `sandbox / gradle test` concluíram **success** nos dois workflows. Os dois workflows encerraram com **success integral**, incluindo backend build/vet/test, cross-compile e sandbox/Gradle (Actions push `51732287540` e PR `51732294367`).
- O bloco anterior de profiling e eliminação de UPDATEs redundantes continua validado: Tsunagu `11618fba`, push #1267 `51679791132` e PR #1268 `51679795716`, ambos success integral.

### Estado, limites e próxima validação

- A redução de I/O é objetiva pelo caminho do código (evita até cinco buscas de nome/caminho quando não existe capa), mas não há medição de milissegundos nem benchmark equivalente antes/depois. Não declarar percentual de aceleração.
- Moku permanece no head documental `628a05008af31015c935bf91505dabfcce4f638d`; seu último commit funcional relacionado ao scanner de diagnóstico é `d2d2ccef7031ea8dc987922c8791ea1810ba0603`, Action #808 `51678505079` success.
- Compare com `main` no snapshot da auditoria de código, antes dos commits documentais deste handoff: Moku **960 ahead / 0 behind**; Tsunagu **998 ahead / 0 behind**. Os commits documentais desta sessão também ficam somente nas branches dos forks. Nenhum `main` ou repositório original foi alterado.
- Tsunagu PR #1 permanece aberta como draft, base `main`, head `work/windows-desktop`, sem merge. Nenhuma migration de produção, alteração de banco/perfil, backup, dados originais do Suwayomi ou Setup/instalador foi feita.
- Próxima tarefa: fechar push/PR do head `a082aff5`; depois, na rodada integrada do Moku Test isolado, comparar scanner frio/quente usando Backend Log e Performance JSON da mesma sessão, especialmente `ingest_ms`, `prune_ms`, `title_stamp_ms`, `chapter_ingest_ms`, fases de transação, títulos inalterados, CPU e RAM. Manter seek/Chapter Picker e demais P0 pendentes até validação manual Windows.

## 106. Tsunagu + Moku — decompor o custo do prune da varredura local (25/12/2026)

### Diagnóstico necessário

- O evento local_source_scan_perf já media prune_ms no total, mas não mostrava quantas linhas de páginas de manga, conteúdos de novel, streams de anime e stamps de título eram lidas a cada RescanLocalMedia.
- O prune consulta as três tabelas de caminhos, percorre os resultados, e só verifica/exclui arquivos pertencentes à pasta local configurada. Sem contadores por tipo e tempos separados, uma sessão integrada não revela se o custo está na leitura/transferência de linhas SQLite, nas verificações de filesystem/arquivos compactados ou nas exclusões.
- Não foi presumida uma causa nem alterado o conjunto de linhas que o scanner examina.

### Tsunagu — instrumentação sanitizada

- Commit d0fc6eed67ae9f6fe48deb22fd3ee38533158e91 adiciona contadores internos para stamps, linhas de páginas, novel e episódios, além de três durações agregadas: prune_db_read_ms, prune_fs_check_ms e prune_db_write_ms.
- prune_fs_check_ms mede root check, os.Stat, validação de path e leitura de nomes de arquivos compactados; o tempo de operações de exclusão é subtraído para não sobrepor a duração de escrita. prune_db_read_ms agrega as quatro consultas de listagem; prune_db_write_ms agrega remoção de stamps e linhas órfãs.
- Commit 58f9f728fa46468ace08115106d3582536031581 adiciona TestScanReportsPruneWorkByContentKind, que verifica os contadores por tipo e confirma que paths externos ao root local permanecem intactos.
- Commit 549a474cf772fe18ba9976be60a4d1acd33e8751 marca todos os novos contadores com json:"-": a instrumentação é interna, não altera o JSON da API, schema SQLite, conteúdo persistido ou semântica de prune.
- O log continua agregado e sanitizado: não registra títulos, paths, IDs, URLs ou conteúdo dos arquivos.

### Moku — exportar os novos campos

- Commit f6162b5357f41ee97eddbaa29e5919df5cef0e48 estende LocalSourceScanPerformanceEntry e o parser do evento para incluir contagens de stamps/manga/novel/episódios e tempos de leitura/escrita/check do filesystem.
- Commit 53d7153a22ef386f076d91688c1c8c02a2f5c850 cobre os valores novos e a compatibilidade com eventos antigos, que recebem zero nos campos adicionais.
- Commit corretivo 9062e05480bf97fd1186ec2c0e2d3b9b84162ec8 remove escapes duplicados da expressão regular, restaurando os padrões de whitespace e dígitos. A revisão do source confirmou a expressão regular final com escapes corretos.
- O relatório mantém schemaVersion 2 e inclui somente agregados numéricos. Nenhum caminho privado é copiado para o Performance JSON.

### CI, limites e próxima medição

- Tsunagu head de código 549a474cf772fe18ba9976be60a4d1acd33e8751; Actions push 51735066527 e PR 51735074346 concluíram **success integral**, com backend build/vet/test, cross-compile e Gradle.
- Moku head de código 9062e05480bf97fd1186ec2c0e2d3b9b84162ec8; Action 51735008686 concluiu **success integral**, incluindo Svelte/TypeScript, traduções, unit tests e build estático de produção. A Action documental do head mais novo é independente e não substitui esse resultado.
- Os commits intermediários com parser ainda contendo escapes duplicados foram supersedidos; a validação válida deve ser a Action do head final 9062e05.
- Esta rodada somente acrescenta instrumentação e exportação; não declara menor latência nem altera o agendamento do RescanLocalMedia. Sem Setup, migration, modificação de banco/perfil Moku Test, backup ou dados originais do Suwayomi.
- Próximo passo: preparar uma build Windows de teste específica e isolada para os forks; em seguida, medir uma sessão fria/quente agregada no perfil Moku Test. Comparar os totais de linhas examinadas com as linhas efetivamente dentro do root, prune_db_read_ms, prune_fs_check_ms, prune_db_write_ms, prune_ms, CPU/RAM e tempos de Library/RescanLocalMedia. Só então decidir se a consulta precisa ser filtrada, transmitida em streaming ou mantida como está.


## 107. CI integral verde e auditoria do caminho seguro para build Windows de teste (25/12/2026)

### Validação automática concluída

- Moku código `9062e05480bf97fd1186ec2c0e2d3b9b84162ec8`, Action push `51735008686`: **success integral** em diagnósticos Svelte/TypeScript, verificações de tradução da interface, testes unitários e build estático de produção.
- Tsunagu código `549a474cf772fe18ba9976be60a4d1acd33e8751`: Action push `51735066527` e PR `51735074346` concluíram **success integral**. Ambos passaram backend build/vet/test, cross-compile e Gradle; a etapa de benchmark condicional foi corretamente ignorada porque o commit não era um commit diagnóstico de benchmark.
- Esses resultados validam os conjuntos correspondentes, mas não equivalem a compilar ou executar o instalador Tauri Windows. A CI do Moku atual só faz build estático do frontend.

### Auditoria do empacotamento Windows

- O workflow existente `.github/workflows/release.yml` não pode ser usado para a build do fork: o job `prepare` faz checkout explícito de `main`, altera versões, cria commit/tag, faz push para `main` e publica um draft release. O job Windows também baixa os artefatos do repositório original `moku-project/Tsunagu`, não do fork `mYagoSec/Tsunagu`. **Não executar esse workflow para testes dos forks.**
- `src-tauri/tauri.windows.conf.json` já define o nome e o identificador separados de Moku Test, o que permite diretório de configuração independente.
- O hook NSIS herdado `src-tauri/installer-hooks.nsh` encerra processos pelo nome global `Moku.exe`/`tsunagu.exe` e manipula a regra de firewall compartilhada `Moku Sync`. Uma build de teste não deve herdar essas ações, pois podem interferir com a instalação normal. O instalador de teste precisa usar hooks próprios sem efeitos globais.
- O CI padrão do Tsunagu já prova build/vet/test, cross-compile do servidor e testes do sandbox; ainda precisamos empacotar o servidor, `sandbox.jar`, runtime Java reduzido e frontend Tauri em um instalador NSIS x64 na mesma execução Windows.

### Decisão e próximo marco

- Criar um caminho de build de teste dedicado, restrito à branch `work/windows-desktop`, que compila Moku e Tsunagu dos forks, produz apenas um artefato de Actions e não cria tag/release nem escreve em `main` ou upstream.
- Isolar os hooks do instalador de teste para não finalizar processos nem criar/remover a regra de firewall da instalação normal.
- Antes da entrega, verificar que o instalador contém o backend Windows, `sandbox.jar` e JRE, usa o identificador/configuração de Moku Test e não contém ZIP aninhado ou pacote de release. A validação manual de desempenho só começa depois dessa build.
- Nenhum instalador foi gerado nesta etapa. Nenhum recurso, banco, perfil, backup ou dado do Suwayomi foi modificado; PR #1 do Tsunagu continua aberta/draft e sem merge.

## 108. Auditoria externa, limpeza técnica e continuidade de sessão (25/12/2026)

### Registro e preservação do histórico

- O usuário compartilhou a auditoria técnica produzida pelo Claude em 25/12/2026. O relatório foi lido integralmente a partir do conteúdo colado no chat e confrontado com os commits correntes dos dois forks.
- Esta seção e `CURRENT_HANDOFF.md` registram decisões, evidências, commits, limites e próximas tarefas desta conversa. **Não são uma transcrição palavra por palavra do chat.** Não afirmar que cada mensagem foi arquivada literalmente.
- Os dois `PROJECT_CONTEXT.md` devem permanecer byte a byte idênticos. Atualizar ambos no mesmo marco e conferir seus blob SHAs.

### Conclusão de direção

- Não há recomeço nem descarte do trabalho anterior. A prioridade passa a ser consolidar a base existente antes de adicionar novas funcionalidades: retirar trabalho desnecessário comprovado, corrigir regressões P0 e medir o resultado no Windows.
- Não fazer uma faxina de linhas de código por estética. Preservar testes, cache, carga preguiçosa, proteção contra resultados obsoletos, limites de concorrência e instrumentação útil até haver prova de que são redundantes ou incorretos.
- Nenhuma alegação de ganho de velocidade pode ser feita apenas com leitura do código ou benchmarks sintéticos. Comparar sessão integrada Windows com baseline fria/quente.

### Auditoria independente — achados conferidos

- `downloadFolderPath`: a listagem da Biblioteca solicita o campo em `LIST_ITEM_FIELDS`, embora a necessidade principal seja abrir a pasta apenas após ação do usuário. Candidato prioritário a lazy lookup. Preservar o comportamento de novels, mangás e obras sem downloads; a query de detalhes em `discovery.ts` é separada e não deve ser removida por engano. Os números de 105/425 ms e 0,3 ms no relatório são sintéticos e não equivalem a benchmark Windows ou comparação semanticamente idêntica.
- SQLite `ResolveUniqueExtensionByPackageName`: confirmado que a implementação antiga abre uma transação, embora faça uma leitura, e o driver desktop usa `_txlock=immediate`. Foi substituída nesta sessão por uma leitura limitada a duas linhas; o retorno continua detectando 0, 1 ou múltiplos matches e hidrata `runtime_id`. Adicionado teste com writer concorrente. Validar em CI.
- FlareSolverr: confirmado que Moku define `MOKU_AUTO_FLARESOLVERR=1` e que Tsunagu já possui caminho demand-driven e encerramento por ociosidade. **Não mudar o padrão sem testar Cloudflare**; o always-ready foi uma preferência operacional anterior para evitar falha na primeira tentativa.
- Scanner local: confirmado que o prune lista caminhos de várias tabelas e depois verifica o root local. Primeiro comparar `prune_db_read_ms`, linhas examinadas e filesystem no Windows; só então filtrar SQL/adiar. Não alterar a semântica de preservação de downloads.
- Backup/identidade: confirmado que `.mokubackup` V3 ainda rejeita extensões repetidas por `packageName` e nomeia binários com esse campo. Identidade composta permanece incompleta; sem migration, sem Sync V2 e sem prometer coexistência ponta a ponta até isolamento e backup serem concluídos.

### Trabalho iniciado nesta sessão

- Moku `db1192e6076862976dd77175c085f119d862e113`: corrigido `.github/workflows/windows-test-build.yml` para passar retries Gradle por `GRADLE_OPTS`, não por argumentos `-D` diretamente enviados pelo PowerShell. A execução do instalador deve confirmar o resultado; não considerar resolvido antes de NSIS x64 e artefato íntegro.
- Tsunagu `78f1f5d4992e68bc976c765a4b8968161590691b`, seguido de `7713bbce91653f8939becc26d73efe0908d9bef9`: lookup de packageName movido para query única sem transação; SQL e código sqlcgen alinhados por projeção explícita; teste de concorrência incluído.
- Moku Desktop Validation do commit de workflow: run `51748820871` passou. Windows Test Installer run `51748820870` estava em execução no último snapshot; consultar novamente antes de relatar.
- A CI do Tsunagu para o head final `7713bbce...` ainda precisa ser confirmada pelo GitHub Actions. Não inferir sucesso de runs anteriores nem do commit intermediário.

### Próxima ordem de trabalho

1. Fechar CI do Tsunagu e build Windows do Moku Test; se falhar, inspecionar log da etapa exata e corrigir sem contornar a validação.
2. Obter instalador isolado e estabelecer baseline Windows fria/quente antes de otimizações perceptíveis.
3. Implementar lazy `downloadFolderPath` na lista da Biblioteca e resolver caminho apenas no clique; acrescentar teste de GraphQL/seleção de campo e manter detalhe compatível.
4. Medir e reduzir o trabalho do prune local com filtro seguro pelo root; medir antes/depois.
5. Investigar modo FlareSolverr sob demanda com teste real de primeira resolução Cloudflare, mantendo o default atual até prova.
6. Fechar seek/Chapter Picker P0 com casos de clique, arraste, fim/início de capítulo, Long Strip e Double.
7. Portar melhorias selecionadas de thumbnails e limites de memória do upstream, uma frente por vez.
8. Só depois concluir identidade composta (preferências, cookies, runtime, API, backup/restauração e testes); não ativar Sync V2 antecipadamente.
9. Upscale, tradução e Prepare Chapters continuam planejados e externos ao caminho crítico do leitor.

### Restrições permanentes e segurança

- Só `mYagoSec/Moku` e `mYagoSec/Tsunagu`, branch `work/windows-desktop`. Não alterar `main`, upstreams nem repositório original.
- Tsunagu PR #1 permanece aberta como draft, base `main`, sem merge.
- Não alterar dados originais do Suwayomi, banco/perfil real, backups ou arquivos pessoais. Builds de teste devem usar identificador, dados e hooks isolados; somente Setup Windows x64, sem ZIP portátil.
- Não publicar releases/tags nem criar migration de produção nesta fase.
- O usuário quer trabalho em blocos coesos, com testes, CI e handoff após os marcos; não pedir repetidamente para testar alterações pequenas.

## 109. Verificação do primeiro bloco de limpeza e ressalvas para as próximas otimizações (25/12/2026)

### CI e build — checkpoint observado

- Moku Windows Test Installer run `51748820870` (#31): checkout, Go backend, JAR do sandbox, JRE reduzido via jlink e validação dos componentes staged concluíram com sucesso. A etapa `Build isolated Windows desktop app` (Tauri/Windows) continuava em andamento; **ainda não há instalador/artefato confirmado**.
- Moku Desktop Validation run `51748820871` (#817): success.
- Moku handoff/docs validation run `51749243934` (#818): frontend diagnostics, translation checks, unit tests e production build concluíram com sucesso.
- Tsunagu CI run `51748991497` (#1284): sandbox tests passaram; backend `build / vet / test` passou e a etapa de cross-compile estava em andamento. Não registrar CI como integralmente verde até o job concluir.
- Tsunagu PR #1 foi rechecado: permanece open + draft, base `main`, head `work/windows-desktop`, sem merge.

### Ressalvas adicionadas antes de mexer nos caminhos

- Scanner local: `local_path` não contém somente caminhos de arquivos comuns. `ZipPagePath` encapsula caminho de CBZ/ZIP e `DocxBookPath` encapsula caminho DOCX. `pruner.gone` desempacota esses formatos antes de aplicar `inRoot`. Um filtro SQL ingênuo por prefixo pode excluir caminhos locais arquivados/DOCX ou alterar a semântica. Nenhum filtro foi implementado nesta sessão. Manter os testes de dados fora da raiz, CBZ corrompido, arquivo removido e contadores por tipo.
- `downloadFolderPath`: o campo é calculado por DataLoader somente quando GraphQL solicita o campo; a listagem Moku atualmente o solicita para cada item. A consulta raiz existente `media(id)` não é apropriada como lookup lazy porque dispara `EnsureChapters`, `EnsureHydrated` e `TouchMediaViewed`. A solução correta precisa buscar só o caminho sem marcar visualização nem iniciar sync de capítulos; não remover o campo da listagem até a alternativa estar implementada e testada.

### Primeiro corte realizado

- Tsunagu: `ResolveUniqueExtensionByPackageName` agora busca até duas linhas completas com uma única consulta somente leitura e mantém erro para pacotes ambíguos, retorno único e hidratação do runtime ID. Teste concorrente mantém uma escrita ativa e exige que a leitura não espere pelo lock.
- O driver continua com `_txlock=immediate` para transações que realmente escrevem; não alterar o default global do SQLite.
- Moku: workflow Windows encaminha propriedades Gradle via `GRADLE_OPTS`; a falha anterior de Gradle como nome de tarefa não se repetiu. A etapa Tauri ainda precisa fechar para validar o instalador.

### Regra da próxima rodada

- Finalizar os dois Actions antes de declarar o marco completo.
- Baseline fria/quente no Windows vem antes de afirmar ganho de desempenho. A próxima otimização de biblioteca exige query lazy dedicada e testes de que abrir pasta não atualiza histórico/chapters; a otimização do prune exige equivalência para caminhos comuns, ZIP/CBZ, DOCX, caminho fora da raiz, raiz ausente e Windows case/separator handling.

## 110. Caminho da pasta de downloads sob demanda (25/12/2026)

### Implementação

- Moku `72616b4a46036a4def17232c354f3eb0b718ce3a`: removeu `downloadFolderPath` de `LIST_ITEM_FIELDS`, usado nas consultas paginadas de Library e OrphanedDownloads. O campo permanece em `queryLibraryEntry` para telas de detalhe.
- A ação `openMangaFolder` busca o caminho somente quando o usuário escolhe abrir a pasta e não tem um caminho já disponível no objeto. Erros de API preservam o toast de localização; resposta sem caminho mantém as mensagens de pasta inexistente/downloads ausentes.
- Tsunagu `04c14b1db4ded4c476e48aab93134d7f088eac0b`: adicionou GET autenticado `/api/library/download-folder-path/{mediaID}`. A rota chama `AnyDownloadedPathByMediaIDs` em leitura simples, não inicia `EnsureHydrated`, não agenda `EnsureChapters` e não chama `TouchMediaViewed`.
- A função compartilhada `localsource.DownloadFolderFromPath` mantém uma só regra de diretório para o novo handler REST e para o resolver GraphQL já existente; cobre manga comum/CBZ, novels e anime. O endpoint retorna JSON com `folderPath: null` se não houver caminho.
- Testes adicionados para as quatro formas de caminho, incluindo CBZ, para a rota REST com e sem download e para entradas HTTP inválidas.
- O endpoint está sob `/api` e continua protegido pelo middleware de autenticação global. Não abrir permissão pública nem retornar caminho de outro mediaId.

### Validação observada

- Moku Desktop Validation #820 (`51751070534`): success, incluindo Svelte/TypeScript, i18n, unit tests e build de produção.
- Moku Windows Installer #32 (`51751070475`): em execução; build deve empacotar o Tsunagu atual depois de resolver o SHA da branch. Não liberar até Setup x64, manifest e upload final passarem.
- Moku Windows Installer #31 (`51748820870`) concluiu success e publicou um artefato de 124,745,297 bytes, mas seu head é anterior à busca lazy (`db1192e...`). É uma confirmação do pipeline, não o instalador desta mudança.
- Tsunagu CI #1288 (`51751015825`): sandbox concluiu success; backend `build / vet / test` estava em execução no snapshot. Não declarar a CI completa até backend tests e cross-compile passarem.

### Decisão de desempenho

- A listagem continua trazendo `downloadCount`, mas deixa de buscar o caminho de pasta de todos os títulos. A consulta do caminho ocorre apenas sob ação explícita de abrir pasta.
- O caminho não é colocado em cache global no cliente; evita servir path obsoleto depois que downloads são movidos/removidos. Os detalhes ainda podem devolver o campo no seu carregamento normal.
- Medir no Windows depois do Setup: comparar query Library antes/depois e observar `DownloadFolderPath` só em ações de clique. Não alegar redução de tempo perceptível até obter medidas equivalentes.


## Atualização de validação — 25/12/2026 — CI da pasta de downloads sob demanda

### Código e branches

- Moku: branch `work/windows-desktop`, head documental atual antes deste registro `984cd358c1fe0785d29dd79e7daee91de1420847`; alteração funcional sob build Windows `72616b4a46036a4def17232c354f3eb0b718ce3a`.
- Tsunagu: branch `work/windows-desktop`, head documental atual antes deste registro `c5ea09750183e81b3cd20b875f8a097ba1652c5d`; alteração funcional `04c14b1db4ded4c476e48aab93134d7f088eac0b`.
- Os dois `PROJECT_CONTEXT.md` e os dois `CURRENT_HANDOFF.md` foram conferidos byte a byte antes desta atualização.

### CI confirmado

- Moku Desktop Validation #820 (`51751070534`): **success**.
- Moku Docs/Validation #819 (`51751406592`): **success**.
- Moku Windows Test Installer #32 (`51751070475`), head funcional `72616b4a`: compilação Go do Tsunagu, build Gradle do sandbox JAR, criação/verificação do runtime Java reduzido e validação dos componentes staged concluíram **success**. A etapa Tauri Windows ainda estava **in_progress** no último snapshot; nenhum artefato havia sido publicado. Não declarar Setup concluído antes de verificar o run final.
- Tsunagu CI push #1288 (`51751015825`), commit funcional `04c14b1d`: backend `build/vet/test`, cross-compile e Gradle sandbox concluíram **success integral**.
- Tsunagu CI do PR no head atual `c5ea09750183e81b3cd20b875f8a097ba1652c5d`, run `51751420586`: sandbox e backend `build/vet/test` concluíram **success**; cross-compile ainda estava **in_progress** no último snapshot. O push verde do commit de código não substitui a checagem do head atual do PR.

### Isolamento do instalador Moku Test

- Configuração Windows usa productName `Moku Test` e identificador `io.github.MokuProject.Moku.Test`, separado do identificador do Moku normal.
- Target de build: `x86_64-pc-windows-msvc`.
- Hooks `installer-hooks-test.nsh` não executam encerramento de processos normais nem alteram firewall compartilhado.
- O workflow só publica o artefato após encontrar exatamente um instalador NSIS, gerar SHA-256 e escrever `BUILD-MANIFEST.txt` com os SHAs Moku/Tsunagu.

### Limite atual e próxima etapa

- Nenhum ganho de desempenho foi presumido ou medido ainda.
- Não iniciar otimização do scanner/prune nem mudar o modo do FlareSolverr antes da baseline Windows.
- Próximo marco: concluir Moku Installer #32, baixar e inspecionar o artefato, conferir nome/arquitetura/manifesto/checksum e confirmar os SHAs compilados. Só então entregar o Setup Moku Test para validação manual isolada e coletar baseline fria/quente.
- Tsunagu PR #1 permanece aberta como draft, base `main`; não fazer merge. Nenhuma tag, release, migration ou alteração em dados reais do Suwayomi.


## Atualização de validação — 25/12/2026 — Setup Moku Test #32 concluído

### CI e artefato

- Moku Windows Test Installer #32 (run `51751070475`, head funcional `72616b4a46036a4def17232c354f3eb0b718ce3a`): **success integral**. Todas as etapas passaram: checkout exato dos forks, Go backend, Gradle sandbox JAR, jlink runtime, staged-component checks, Tauri Windows, NSIS installer verification e artifact upload.
- Moku Desktop Validation #820 e Docs/Validation #819: **success**.
- Tsunagu push #1288 (`51751015825`, código `04c14b1db4ded4c476e48aab93134d7f088eac0b`): backend build/vet/test, cross-compile e sandbox: **success integral**.
- Artefato Actions ID `17835212346`, nome `Moku-Test-Windows-x64-72616b4a46036a4def17232c354f3eb0b718ce3a`, tamanho `124749850` bytes, expiração em 08/01/2027.
- O ZIP foi baixado e inspecionado: exatamente três entradas (`BUILD-MANIFEST.txt`, `Moku-Test_0.16.0_x64-setup.exe.sha256`, `Moku-Test_0.16.0_x64-setup.exe)); nenhum ZIP aninhado, caminho inseguro ou arquivo extra.
- Manifesto confirma Moku `72616b4a46036a4def17232c354f3eb0b718ce3a`, Tsunagu `04c14b1db4ded4c476e48aab93134d7f088eac0b`, `MOKU_TEST_BUILD: 1` e hooks NSIS sem ações globais.
- Instalador extraído: `Moku-Test_0.16.0_x64-setup.exe`, 125013257 bytes. SHA-256 validado contra arquivo `.sha256`: `573806ac411d3a35dcf2ed78540f6a8ce9baa5adea45a27949a4fe7028131489`.
- O stub externo NSIS é um PE32 x86 (bootstrap do instalador); isso não altera o target de compilação do app, explicitamente `x86_64-pc-windows-msvc` no workflow e bundle nomeado `x64`. Não confundir o tipo do bootstrap com a arquitetura do aplicativo empacotado.

### Tsunagu PR #1

- Continua aberta, draft, base `main`, sem merge.
- CI atual no head documental `9ff9b2d488f09d30595387f487693182d00d7b18`, run `51752630042`: sandbox e backend build/vet/test concluíram **success**; cross-compile ainda estava **in_progress** no último snapshot. A execução push do commit funcional foi integralmente verde; não marcar o PR como CI integralmente verde enquanto esse cross-compile não terminar.

### Próximo marco

- O Setup foi construído e o artefato passou pela verificação estática; ainda não houve instalação ou validação runtime no PC do usuário.
- Próximo passo: instalar somente Moku Test, mantendo o Moku normal e os dados reais do Suwayomi intactos; depois uma rodada agregada de baseline fria/quente (biblioteca/capas, abertura/primeira página, seek e Chapter Picker, CPU/RAM/disco e repouso).
- Não alterar scanner/prune, FlareSolverr, identidade de extensões ou outras áreas antes da baseline; não declarar ganho de desempenho sem comparação observada.


## 111. Retomada verificada — estado GitHub e próximo gate manual (25/12/2026)

### Estado dos forks e CI confirmado nesta retomada

- Moku `work/windows-desktop`: HEAD documental `e47e4f7e9b05908edb65c47897556efa766df380`; compare com `main`: **987 commits ahead / 0 behind**.
- Tsunagu `work/windows-desktop`: HEAD documental `a7e952c720e3f66d93d4ed6f75b24384e28bbdcf`; compare com `main`: **1016 commits ahead / 0 behind**.
- Moku Desktop Validation no HEAD atual: run `51753706289`, **completed/success**.
- Moku Windows Test Installer #32: run `51751070475`, **completed/success** no código funcional Moku `72616b4a46036a4def17232c354f3eb0b718ce3a` + Tsunagu `04c14b1db4ded4c476e48aab93134d7f088eac0b`.
- Artefato Actions `17835212346` continua disponível (não expirado), expira em **08/01/2027**. Setup `Moku-Test_0.16.0_x64-setup.exe`; SHA-256 `573806ac411d3a35dcf2ed78540f6a8ce9baa5adea45a27949a4fe7028131489`. Manifesto e pacote já foram verificados estaticamente; isso **não** comprova instalação ou execução no Windows.
- Tsunagu PR #1: run `51753736190` no HEAD atual `a7e952c720e3f66d93d4ed6f75b24384e28bbdcf`, **completed/success**. PR permanece **open + draft**, base `main`, sem merge.

### Revisão estática do seek/Chapter Picker

- Foram revistos `ReaderProgressBar.svelte`, `MangaReader.svelte`, `seekActivation.ts`, seus testes, `pageGroups.ts` e `navigation.ts`.
- O fluxo já contém identificação do slot no DOM, preferência pelo slot realmente sob o ponteiro no pointer-up, proteção contra o click nativo duplicado, invalidação de gesto iniciado em outro capítulo/layout e mapeamento explícito de páginas Double e Long Strip.
- A revisão não encontrou uma divergência estática comprovada que explique os saltos reportados. **Não foi feita alteração especulativa na geometria do leitor.** O P0 permanece aberto até reprodução integrada no Windows.
- Casos obrigatórios: Single/Double, clique e arraste, RTL e LTR, incluindo os alvos 20/33, 28 e 34/46; testar também seleção/abertura do Chapter Picker (obra com 36 capítulos, capítulo 13 e região do capítulo 28), Long Strip e limites de capítulo. Conferir página/capítulo realmente abertos, não apenas o valor temporário da barra.

### Próximo gate — medição integrada antes de nova otimização

1. Instalar/abrir **somente Moku Test**, mantendo o Moku normal e o perfil/dados originais do Suwayomi intactos.
2. Fazer uma rodada agregada de biblioteca/capas, retorno de Search/Popular, abertura da ficha, primeira página, seek e Chapter Picker; registrar também CPU, RAM, disco e repouso.
3. Comparar cache frio e quente e exportar o Session Performance Measurements JSON e o Backend Log integral da mesma sessão. O JSON baseline anterior já está registrado; não pedir seu reenvio.
4. Só após a amostra decidir se o próximo bloco deve atacar Library/DataLoader, scanner/prune ou startup/FlareSolverr. Preservar as ressalvas de ZIP/CBZ/DOCX no prune e ownership de serviço no FlareSolverr.
5. Não gerar um novo Setup para ajustes isolados. O Setup #32 já está disponível para esta rodada; um novo instalador só após um bloco funcional substancial e CI verde.

Nenhuma migration de produção, alteração de dados reais do Suwayomi, mudança em `main`/upstream ou merge do PR #1 foi feita nesta retomada.


## 112. Registro dos commits documentais da retomada (25/12/2026)

- Moku `8212d123bd3f4f778b1cff8b59c569b19ee38457`: sincronizou `PROJECT_CONTEXT.md`, `CURRENT_HANDOFF.md` e a atualização de estado do plano ativo.
- Moku `098c199d05ef0884961205b4b225632555a43851`: reconciliou o cabeçalho do `USER_FEEDBACK_AND_REMEDIATION_PLAN.md` com o estado atual, removendo status antigo duplicado.
- Tsunagu `670ef003306b6e8f248fb94a8505d36ce8865ef8`: sincronizou `PROJECT_CONTEXT.md` e `CURRENT_HANDOFF.md`.
- Os commits são somente documentais e estão na branch `work/windows-desktop`; não alteraram código funcional, `main`, upstream, migrations ou dados do Suwayomi.


## 113. Feedback integrado do usuário — Moku Test #32 (25/12/2026)

### Avaliação geral

- O usuário testou a última build Windows Moku Test #32 e ficou muito satisfeito; considerou a build muito melhor, com destaque especial para a busca global e para a migração. Disse que pretende começar a usar o programa.
- A busca global e os fluxos de migração são resultados positivos a preservar. O carregamento progressivo da pesquisa foi percebido como grande melhoria: resultados passaram a aparecer sem a espera longa das versões antigas.
- Esta é uma avaliação qualitativa. Nesta retomada foram recebidos o screenshot da Home, o Session Performance Measurements JSON e um trecho do Backend Log; a análise detalhada e os commits estão registrados na atualização de 25/12/2026 ao final deste arquivo.

### Desempenho observado nesta sessão

- Primeira abertura da Biblioteca demorou bastante e, após terminar a espera, a tela inicialmente parecia vazia; depois de carregada, a navegação ficou razoavelmente rápida.
- Capas da Biblioteca às vezes demoram a aparecer. Ao abrir uma obra pela Biblioteca, a capa já conhecida deveria aparecer imediatamente a partir do dado/cache disponível, sem ícone de imagem quebrada ou placeholder vazio. O usuário observou que algumas capas e detalhes também já tinham aparecido em Search.
- A abertura da ficha e a carga de capítulos variam: algumas obras aparecem rapidamente; outras levam mais tempo. O usuário aceita que fontes sejam variáveis, mas quer que os dados já disponíveis (principalmente capa e detalhes persistidos) apareçam sem aguardar o restante.
- Busca global teve um episódio intermitente de lentidão/travamento e depois recuperou; em uma ocasião carregou primeiro somente parte dos resultados, depois o restante. O usuário relatou uma travada no próprio PC e pico observado próximo de 20% de CPU do Moku, com queda posterior. A relação causal não está estabelecida: investigar CPU, WebView2, backend, disco, fontes e cache antes de escolher correção.
- O usuário quer sensação geral de fluidez e responsividade, incluindo scroll suave (*soft scrolling*) e ausência de microtravadas/jumps ao percorrer listas longas.
- Não recebeu relato de problema de conteúdo incorreto nas capas que finalmente carregaram; a regressão relatada é latência/placeholder e atualização.

### Ajustes de comportamento/UI solicitados

1. **Biblioteca:** ao trocar de pasta, começar no topo em vez de copiar a porcentagem/offset de scroll da pasta anterior.
2. **Search:** preservar/restaurar o scroll e o estado ao entrar numa ficha e voltar à pesquisa.
3. **Ficha/capa:** reutilizar e exibir logo a capa já conhecida/cacheada; permitir abrir a capa em visualização ampliada, sem alterar a imagem. A edição continua exclusivamente em Manage.
4. **Home/capas:** quando a capa de uma obra for alterada na ficha, refletir a nova capa na Home/Recent Activity e invalidar apenas o cache derivado necessário.
5. **Directory Library:** fechar o popover/modal de seleção de pasta ao clicar fora, além do botão X.
6. **Extensões:** mostrar os contadores da biblioteca ao abrir a tela, sem exigir clicar numa extensão para desencadear a atualização.
7. **ActivityHeatmap:** ocupar toda a área/altura útil do painel correspondente. O usuário pretende enviar uma captura; usar a captura para conferir tamanho, alinhamento e limites exatos antes do CSS final.
8. **Home stats:** substituir o rótulo `Chapters / Episodes` por uma indicação somente de leitura, como `Chapters`. Não remover o contador nem ressuscitar recursos de anime.

### Roadmap futuro — explicitamente não imediato

- **Hero da Home:** mostrar a descrição/sinopse persistida da obra atual; criar uma apresentação visual com cor dominante extraída da capa e blur sutil. Mostrar os dados disponíveis sem bloquear a Home.
- **Destaques da Home:** opção configurável para quantidade de obras em destaque (até 10), pins que garantam prioridade e indicação clara do limite configurado, rotação automática com intervalo configurável (exemplos discutidos: 5–10 s) e transição animada suave. Preservar navegação manual por setas.
- **Tracking:** apresentar estatísticas do AniList e MyAnimeList próximas ao Hero/Up Next quando cada serviço estiver conectado; corrigir o estado MyAnimeList atualmente apresentado como “sync is not available yet / coming soon”. Definir layout quando um ou ambos estiverem conectados. Não declarar MAL funcional antes de auditar OAuth/API e sincronização.
- **Autenticação de fontes:** avaliar janela/WebView isolada para login em fontes que dependem de sessão, com cookies e domínios isolados, sem transformar o leitor num browser persistente.
- **Busca global:** estudar uma fonte confiável de metadados/catálogo para estimar o número oficial de capítulos de uma obra (para comparar resultados entre fontes). Isto é uma referência externa, não inventar contagem nem atrasar os resultados principais. Verificar se a experiência já apresenta Missing Chapters e, se não, desenhar a integração sem misturar total oficial com lacunas inferidas.

### Política de downloads e uso de recursos

- O usuário normalmente não baixa obras para leitura comum. **Não remover nem simplificar funcionalidades de download.**
- Downloads permanecem importantes para a futura preparação de capítulos: baixar conteúdo para processamento prévio, upscale opcional e tradução pré-processada dos próximos capítulos; não é uma tradução literal em tempo real.
- Evitar que fila, sync, scanner ou trabalho automático de downloads disputem CPU/disco/SQLite/rede com a navegação e o leitor. Só otimizar esse caminho quando logs/medição demonstrarem impacto real; não sacrificar a funcionalidade futura.

### Evidências solicitadas para fechar o diagnóstico

Na mesma sessão em que apareceram as lentidões, solicitar:
- arquivo completo **Session Performance Measurements JSON**;
- **Backend Log integral** (Copy all, não apenas trecho), para correlacionar GraphQL, SQLite, sandbox, sync e trabalho de background;
- captura de tela da Home mostrando o ActivityHeatmap e o espaço disponível no painel.

O JSON baseline anterior já foi recebido e está documentado; não pedir reenvio. Comparar sessão fria/quente e distinguir latência de primeira inicialização, cache, fontes lentas, CPU/WebView2 e disco antes de implementar novas otimizações. Não pedir benchmark artificial adicional ao usuário antes de analisar estes arquivos.

### Próxima ordem de execução

1. Receber/ler os três artefatos da sessão #32; correlacionar as operações lentas com o Backend Log e comparar com baseline anterior.
2. Investigar primeira Library load/estado vazio, reuso imediato de capa na ficha, e latência intermitente de Search/ficha.
3. Em paralelo, revisar os ajustes locais de UI de risco baixo (scroll por pasta vs Search, fechamento por clique externo, contadores de extensões, Home labels), com testes antes de agrupar numa build.
4. Ajustar ActivityHeatmap depois de inspecionar a captura.
5. Priorizar fluidez/scroll sem animações pesadas nem impacto na virtualização; medir scrolling em listas longas.
6. Manter Hero expandido, destaques rotativos, integração MAL, WebView de login e catálogo oficial de capítulos no roadmap futuro, sem misturá-los ao bloco de correções imediatas.

Nenhuma alteração funcional foi feita com base apenas nesta avaliação; nenhuma build nova foi gerada. O objetivo deste registro é preservar o feedback e guiar a próxima rodada com evidências.


## Atualização — evidências da sessão #32 e primeiro bloco de correções (25/12/2026)

### Diagnóstico dos artefatos recebidos

- Recebidos: screenshot da Home, Session Performance Measurements JSON e trecho de Backend Log colado na conversa. A imagem confirma o heatmap muito pequeno no canto inferior esquerdo do painel. O trecho de log termina durante atividade de sincronização; tratá-lo como o material disponibilizado, sem presumir que contém todo o Copy All.
- JSON: **1.648 requests / 164 falhas**. `Search` teve 320 chamadas, 95 falhas, média 4,36 s e máximo 79,65 s (última 48,53 s). `PopularManga` teve 336 chamadas, 68 falhas, média 2,52 s e máximo 36,86 s. Não misturar falhas de `PopularManga` com falhas da busca global nem inferir uma causa única.
- `Library`: 32 chamadas, sem falhas registradas, média 10,37 s, máximo **176,85 s**, última 2,12 s. No log, o SQL da listagem foi aproximadamente 1,40 s (421 ms de count, 1 ms de página de IDs, 976 ms de hidratação). O GraphQL total foi 176,83 s. Isso aponta para resolvers/DataLoaders auxiliares, não para a query raiz de IDs.
- Na mesma operação, `LibraryChapterMetricsByMedia` teve lotes de 165,68 s e 175,39 s; `LatestChapterByMedia` teve dois lotes perto de 61,5 s. O pool de SQLite reportou somente 252 ms de espera acumulada no primeiro `Library`; isso não explica sozinho a duração. As somas de `graphql_field_perf` são tempos agregados entre chamadas e podem se sobrepor, não devem ser somadas como tempo de parede.
- Os loads posteriores foram muito menores: o `Library` no log chegou a cerca de 7,17 s e o frontend registrou amostras de `library.load` entre 1,87–2,72 s; a última amostra foi 2,14 s. Há uma diferença marcante entre carga fria e quente.
- Startup: schema pronto em 34,49 s; a migration `0042_source_repository_provenance` levou 29,28 s. É custo de migração inicial/upgrade, não evidência de que cada abertura repetirá esse tempo.
- Concorrência observada no trecho: sincronização de repositórios por ~75,95 s (incluindo ~61,72 s de upserts para 1.767 extensões num repositório), várias operações `syncSourceChapters` e pedidos de capas locais que chegaram a ~18,5 s apesar de `cache_hit`. É plausível que trabalho simultâneo e armazenamento contribuam para a latência fria, mas o trecho ainda não estabelece causalidade por operação.
- `ExtensionLibrary` no JSON: média 6,66 s, máximo 42,23 s. A tela já inicia `loadExtensionLibrarySnapshot()` no carregamento e preenche os contadores de forma assíncrona; o estado inicial com zero é enquanto o snapshot ainda não chegou. Não duplicar a consulta nem prender toda a tela nessa espera. Investigar depois uma agregação leve de contagens/cache.
- O JSON registrou cinco interações de seek: quatro `applied` e uma `same_slot`, sem divergência de slot. Não há evidência nesta sessão para mudar o mapeamento do leitor.

### Implementações commitadas — ainda sem build integrada para uso

**Moku** — commit `312629def621b242e8c053429785a621ce9b1441` na branch `work/windows-desktop`:
- Heatmap: remove o teto artificial de 10 px e permite células até 16 px, respeitando a área calculada; testes ajustados e ampliados.
- Estatística renomeada para `Chapters` em inglês e chinês, preservando o valor.
- Biblioteca: mudar de pasta zera o scroll da lista virtualizada.
- Source: clicar no backdrop fecha o diálogo de pasta, exceto enquanto a gravação está em andamento.
- Desktop Validation #828 (`51763544794`): **success**. O Windows Test Installer #33 (`51763544767`) foi iniciado automaticamente pelo workflow do branch; não entregar esse artefato nem tratar como build de teste concluída.

**Tsunagu** — commit `84fe2fbe8f8b6fcd2d4f0cee8099a8b4523ab946` na branch `work/windows-desktop`:
- `LatestChapterByMediaIDs` passou de uma subconsulta correlacionada ao capítulo candidato para um lookup dirigido pela linha de fonte ativa de cada obra.
- Migration `0043_latest_chapter_lookup_index.sql` cria `idx_chapters_source_number_order` para apoiar o lookup ordenado.
- Teste novo verifica fonte ativa, desempate por `source_order` e uso do índice pelo plano de consulta; benchmark novo cobre 12/48/100 obras em fixture descartável.
- Em experimento SQLite sintético local (456 obras × 300 capítulos), o SQL antigo ficou aproximadamente em 0,19–0,27 s; a consulta reescrita sem índice ficou em 0,087–0,114 s e com o índice em ~0,0025–0,008 s. É um diagnóstico de fixture sintética, não promessa nem medição do banco do usuário.
- A query `LibraryChapterMetricsByMediaIDs` continua sem alteração: uma reescrita simples do filtro de fonte para JOIN não melhorou a fixture. O pico de 165–175 s exige investigação mais profunda, perfil com banco real e validação da nova CI antes de uma mudança ampla.

### CI e limites

- Moku Desktop Validation #828: **success**. Windows Installer #33: em andamento no último estado consultado.
- Tsunagu push CI #1296 (`51764010759`) e PR CI #1297 (`51764015909`): ambos em andamento no último estado consultado. PR #1 permanece aberta, draft, base `main`, sem merge.
- Preservar Search e migração; não mexer nos seus fluxos neste bloco.
- Nenhum Setup novo está aprovado para distribuição. Não alterar `main`, upstreams nem dados originais do Suwayomi.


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


## Home heatmap e Discord Rich Presence — 25/12/2026

### ActivityHeatmap: rótulos dos meses

- O problema visual foi identificado: o componente colocava um item de texto por semana, mas cada nome de mês ocupava apenas uma coluna de semana. O restante do nome era cortado pelo overflow, por isso apareciam letras soltas como `D F M A M...`.
- Commit Moku `59d8ee2e3965eedfc6321f54da82fae207abe693`: novo helper `heatmapMonthLabels.ts` agrupa as colunas de semanas por mês e atribui um `colSpan` ao rótulo; abreviações localizadas ficam com até três caracteres (`Dec`, `Jan`, `Mar`; em pt-BR, `Dez`, `Jan`, `Mar`). Foram adicionados testes para transições de ano, spans e pt-BR.
- O label agora fica sobre a largura real das semanas daquele mês, sem aumentar a largura do heatmap ou comprimir as células.

### Discord Rich Presence: investigação

- A revisão do caminho completo confirmou que `MangaReader` chama `setReading(manga, chapter)` ao mudar o capítulo e `NovelReader` também atualiza a presença; as rotinas `setReading` e `buildReadingPresence` seguem a estrutura do repositório upstream. Portanto, a integração de leitura não estava simplesmente ausente.
- A fragilidade encontrada está no adaptador Tauri: ele chamava `setActivity`/ `clearActivity` com `catch(() => {})`, descartando qualquer erro. O plugin Discord RPC usado pelo Moku expõe `discord-rpc://error` quando o Discord rejeita uma atividade, mas o Moku não escutava esse evento. Assim, uma atividade Browsing já aceita podia permanecer visível enquanto a atualização de leitura falhava silenciosamente.
- A presença de leitura usava também uma imagem pequena hospedada fora do aplicativo, além da capa remota. Removi essa dependência adicional. A capa principal agora só é enviada quando é uma URL HTTPS pública válida: primeiro a capa de metadados, depois a capa da fonte ativa; caso contrário, usa a arte interna `moku_logo`.
- Commit Moku `59d8ee2e3965eedfc6321f54da82fae207abe693`: o adaptador passa a escutar os eventos `connected`, `ready` e `error`, registrar mensagens úteis e, se uma presença de leitura for rejeitada, tentar uma única vez a mesma presença sem imagens remotas. O retry preserva título, capítulo, timestamp e botões, trocando apenas a arte pela logo interna; o limite evita loop de tentativas.
- Foram adicionados testes unitários para seleção/validação da capa, fallback e preservação dos campos de leitura.

### Discord Rich Presence: ciclo de vida do leitor

- Commit Moku `f2b41912f47acd9e371dd4776b9ac47252bd0bd0`: o callback de inicialização só aplica Browsing se a rota atual não for `/media`; uma conexão RPC que termine depois da abertura do leitor não deve substituir a presença de leitura.
- Os efeitos de mangá e novel agora também observam a configuração `discordRpc`. Ativar a opção com um capítulo já aberto volta a enviar a presença do capítulo atual, sem exigir fechar e reabrir o leitor.

### Validação e distribuição

- Moku Desktop Validation #832 (`51767062939`) para `59d8ee2`: **success**, incluindo Svelte/TypeScript diagnostics, testes unitários, checagem de traduções e build estática.
- Moku Desktop Validation #833 (`51767431878`) para `f2b4191`: build frontend e testes concluídos com sucesso no último estado consultado; o workflow ainda estava finalizando a etapa.
- O instalador #34 (`51767062864`), criado para `59d8ee2`, foi cancelado automaticamente quando a correção de ciclo de vida gerou o commit `f2b4191`.
- O instalador #35 (`51767431977`) está em andamento para `f2b4191). Seu manifesto ainda precisa confirmar o SHA exato de Tsunagu e o sucesso da compilação; não compartilhar nem instalar antes dessa conferência.
- Tsunagu push CI #1299 (`51764703017`) e PR CI #1300 (`51764707739`) para `acfe33c7098671b92c1636573c8f0d717454268b`: **success** nos jobs sandbox, backend e cross-compile. PR #1 continua open + draft, base `main`, sem merge.
- Nenhuma mudança foi feita em `main`, upstream, Search ou nos dados originais do Suwayomi.


## 16. Consolidação, build #35 e gates antes do upscale/tradução — 25/12/2026

### Build integrada mais recente

- Moku Windows Test Installer #35 — run `51767431977`: **success**. Moku Desktop Validation #833 (`51767431878`) e #834 (`51767672532`): **success**.
- Artefato Actions ID `17841297710`, nome `Moku-Test-Windows-x64-f2b41912f47acd9e371dd4776b9ac47252bd0bd0`, tamanho 124.745.440 bytes, expira em 08/01/2027.
- Conteúdo do ZIP inspecionado após download: exatamente `Moku-Test_0.16.0_x64-setup.exe`, o sidecar `.sha256` e `BUILD-MANIFEST.txt`; nenhum ZIP aninhado ou outra entrada. Manifesto: Moku `f2b41912f47acd9e371dd4776b9ac47252bd0bd0`, Tsunagu `06ba84901d3f42dbd79746e7759b8861eeb85400`, `MOKU_TEST_BUILD: 1`, hooks `installer-hooks-test.nsh` sem ações globais. SHA-256 do Setup conferido contra o sidecar: `b8778bd72754099826e75c72f31fdc56bfc67ec8953088039042ff37e3b6b790`.
- Tsunagu CI #1302 (`51765401848`) no commit `06ba849` e #1303 (`51767684248`) no head documental `052854e`: **success**. O primeiro contém a correção de backend `acfe33c` e está no histórico do commit compilado.
- Tsunagu PR #1 permanece open + draft, base `main`, sem merge. Sync V2 e migration composta de produção continuam bloqueados.

### Estado dos itens encontrados pela auditoria Claude

**Implementado no código e incluído no histórico da build:**
- Busca lazy de `downloadFolderPath`: a listagem não carrega caminhos de todas as obras; endpoint REST separado consulta só ao clicar, sem EnsureChapters/TouchMediaViewed.
- Lookup de compatibilidade SQLite `ResolveUniqueExtensionByPackageName`: query read-only limitada a dois matches, sem abrir transação `immediate` para leitura; mantém detecção de ambiguidade e teste com writer concorrente.
- Busca automática/preload em lote das extensões foi retirada do caminho de boot; o sandbox carrega sob demanda. A CI valida a implementação, mas o impacto no boot ainda precisa de medição Windows.
- Instrumentação da revarredura local e do prune foi adicionada (tempos/contagens agregados), sem mudar a semântica de preservação.
- Correção da invalidação global de URLs/blob cache do leitor: a navegação normal deixa de limpar recursos válidos de outros capítulos, mantendo os limites LRU e a invalidação por capítulo.
- ActivityHeatmap recebe células maiores, rótulos completos de mês (Dez/Jan/Fev etc.) e span por semanas; o rótulo de estatística é `Chapters`.
- Mudar de pasta na Biblioteca retorna ao topo; diálogo de escolha de pasta em Source fecha pelo backdrop.
- `LatestChapterByMediaIDs` usa lookup pela fonte ativa e índice da migration 0043; testes de semântica/plano passaram no backend/sandbox CI.
- Discord Rich Presence passa a expor rejeições, tentar fallback de imagem, proteger a presença de leitura contra corrida no handshake e atualizar ao ligar a opção com leitor aberto.

**Ainda exige validação manual ou correção:**
- Seek e Chapter Picker seguem P0 aberto: o exame estático não reproduziu o salto; precisa matriz integrada Windows (Single/Double, Long Strip, RTL/LTR, clique/arraste, limites e mudança de capítulo durante o gesto).
- Biblioteca fria/quente: a sessão #32 chegou a 176,85 s em Library; os DataLoaders `LibraryChapterMetricsByMedia` foram os grandes suspeitos (~165–175 s), e `LatestChapterByMedia` teve lotes perto de 61,5 s. O segundo caminho recebeu otimização; `LibraryChapterMetricsByMedia` continua sem reescrita validada. Repetir com perfil real e log completo antes de alterar.
- Busca/Popular: preservar o comportamento atual, que recebeu elogio. A sessão #32 mostrou picos/falhas intermitentes, mas não prova uma causa única nem justifica reescrita especulativa.
- Startup, sync de repositórios, prune/scanner local, CPU/disco e FlareSolverr ainda exigem comparação fria/quente e teste real da primeira resolução Cloudflare. Não trocar o padrão always-ready sem testar a fonte protegida.
- Home heatmap: meses foram corrigidos e células aumentadas no código; conferir no painel em escala normal se tamanho, alinhamento e preenchimento ficaram visualmente bons.
- Discord: teste no Windows ainda precisa confirmar estado Reading + título + capítulo + capa + timer, troca de capítulo, retorno a Browsing e reconexão com Discord fechado/aberto.
- Capas da ficha: reusar imediatamente a imagem já conhecida/cacheada da Biblioteca/Search; preview ampliado somente leitura; propagar troca de capa à Home/Recent Activity. Ainda pendente.
- Biblioteca/Search: Search deve preservar resultados e scroll ao abrir/voltar de ficha; mudar pasta da Biblioteca deve resetar ao topo (já implementado). Soft scrolling/virtualização longa ainda requer teste e possível ajuste.
- Extension Library: o snapshot de contagens já inicia no mount, mas a UI fica com zeros enquanto o snapshot assíncrono chega (até 42 s no JSON #32). Corrigir estado de carregamento/consulta leve/cache sem duplicar requests nem bloquear a tela.
- Confirmar visualmente e por teste as mudanças pequenas de Chapters e backdrop do diálogo Source.

### Próximo gate manual recomendado — uma única rodada no Moku Test #35

1. Instalar/abrir somente Moku Test, mantendo Moku normal e dados do Suwayomi intactos; não apagar perfil nem reinstalar do zero.
2. Boot frio e quente: primeira Biblioteca, tempo até primeiro conteúdo útil, carga completa, capas e contador de extensão. Observar CPU, RAM e disco, incluindo repouso.
3. Navegar Library → Search/Popular → ficha → voltar: validar capa imediata, estado/scroll da Search, pasta resetando ao topo e abertura progressiva da ficha.
4. Testar seek/Chapter Picker no conjunto Single/Double/Long Strip, RTL/LTR e clique/arraste, incluindo os alvos históricos 20/33, 28 e 34/46; conferir capítulo/página realmente aberto.
5. Testar Discord Rich Presence com capítulo aberto, mudança de capítulo, fechar leitor, toggle da configuração e reconexão do Discord.
6. Testar uma fonte Cloudflare na primeira resolução; testar extensão fria e um ciclo de instalar/atualizar/remover somente se isso couber naturalmente na sessão.
7. Exportar Session Performance Measurements JSON e Backend Log integral (Copy All) da mesma sessão; anexar screenshot da Home se o heatmap ainda parecer desproporcional.

### Critérios para abrir upscale, tradução e Prepare Chapters

- Não precisamos esperar que cada ajuste visual futuro esteja perfeito, mas antes da implementação integrada devemos fechar o P0 do leitor/seek, verificar que a Biblioteca fria/quente não tem mais um gargalo impeditivo, preservar Search/migração e comprovar que trabalho em background não degrada leitura/scroll.
- Fazer primeiro uma prova de conceito de upscale de uma página/capítulo curto com o Upscayl instalado via CLI, modelo Anime detectado e Vulkan verificado; medir qualidade, tempo, VRAM/RAM, CPU e I/O no hardware atual. Não embutir modelos grandes nem automatizar GUI.
- Antes de escalar, validar a apresentação do derivado upscaled em Tamanho visual original: manter o master 2x/4x intacto e aplicar apenas redução visual de alta qualidade na renderização, sem gerar cópia reduzida destrutiva. Implementar comparação original/derivado e cache por hash + engine/modelo/versão/parâmetros.
- `Prepare Chapters` é o guarda-chuva de Downloads/Preparação: download original, upscale, tradução ou cadeia combinada, com estados por capítulo/etapa, pause/cancel/retry, concorrência conservadora, retomada e limites de CPU/GPU/RAM/disco. Começar manual por intervalos pequenos; prefetch automático é posterior.
- Tradução integrada vem depois do upscale: detectar/segmentar texto, OCR, tradução contextual/glossário, inpainting e lettering PT-BR na resolução final. Processar offline/background; nunca no caminho crítico de virar página; preservar sempre original e derivados separadamente.
- Identidade composta de extensões/backup V3/Sync V2 é uma trilha arquitetural separada. A PR #1 do Tsunagu continua draft; não fazer migration de produção nem ativar Sync V2 antes da matriz sintética e do round-trip estarem fechados. Isso não precisa impedir a prova de conceito local de upscale, mas impede prometer coexistência de pacotes duplicados/sync robusto.



## 17. Feedback manual do Moku Test #35 e correções no próximo candidato — 25/12/2026

### Resultado do teste integrado #35
O usuário validou os principais fluxos no Moku Test #35 e aprovou o desempenho geral:
- Leitura e abertura de obras, Biblioteca inicial, Search, Popular Right Now, informações de obras e listagem de extensões estão rápidas e funcionando bem.
- Bibliotecas muito grandes ainda apresentam travadinhas durante a rolagem.
- Na Search Global, primeiras respostas chegam rápido; capas de itens distantes demoram mais em listas grandes. O usuário sugeriu arrastar horizontalmente a faixa de resultados com mouse, como gesto touch, e pediu revisão do carregamento/paginação.
- ActivityHeatmap ainda parece visualmente não corrigido no painel do usuário. Não presumir que as mudanças anteriores resolveram a aparência.
- Cover Picker retorna títulos sem relação com a consulta; após trocar a capa, o Hero da Home continuava mostrando a imagem anterior.
- Cloudflare/FlareSolverr segue inconclusivo: JSON registrou 23 operações CloudflareSolver sem falhas, média aproximada 10,5 ms, mas também classificou erros SOURCE_CLOUDFLARE em Kagane PT-BR/EN e OniSaga PT-BR. Isso não prova que o desafio foi superado.

### Diagnóstico de código e correções feitas após #35
Moku, branch work/windows-desktop, avançou do baseline 7424f3d63c1de377a828820d4ed21f95f1994ca7 para 066857601adc7b49229778418e811b1cf1710618 em cinco commits, somente na branch de trabalho:
- cbd737db42b16fd2c651842bbfa0377f18782f26: filtro/ordenação da busca de capas por relevância; Home Hero passa a usar o helper de capa atual; telemetria de frame gap na Biblioteca e virtualização por mudança de linha.
- bd4d556fc84f7f611ac0b832a529367f29d09c19, e76cd00f846aeaeac2554ee800b1482756f62a80, b9d0c3e2f32cbec2a1e077c74aa5c384a8959be4, 066857601adc7b49229778418e811b1cf1710618: correções na normalização Unicode/pontuação e alinhamento de testes.

**Cover Picker**
- Causa confirmada: a busca global consultava as extensões e incluía qualquer resultado com thumbnail, sem conferir correspondência entre título e consulta.
- Novo helper coverSearchRelevance.ts normaliza Unicode, diacríticos e pontuação; pontua título exato, prefixo, frase e tokens significativos; títulos sem correspondência são excluídos. Resultados aceitos são ordenados por relevância e acrescentados progressivamente, preservando a seleção atual.
- Testes cobrem título exato/prefixo, subtítulo, ordem de palavras, exclusão de resultados irrelevantes e parciais, acentos, caracteres não latinos e consultas vazias.
- A regra é conservadora para impedir resultados aleatórios. Títulos alternativos/traduzidos sem termos em comum ainda podem exigir uma segunda consulta por alias.

**Home**
- Causa confirmada: o Hero usava a capa da Biblioteca ou a URL histórica da sessão, mas não consultava a preferência explícita de capa personalizada.
- Hero agora reutiliza resolveActivityFeedCover e dá precedência ao override explícito; ActivityFeed já utilizava o mesmo helper. A preferência é reativa, então a capa deve propagar sem reiniciar.
- Correção revisada no código, ainda requer confirmação visual/runtime na próxima build.

**Biblioteca / telemetria**
- Antes, LibraryGrid atualizava scrollTop reativo em cada callback de animation frame, recalculando janela virtual e slice repetidamente mesmo sem atravessar uma linha.
- Agora scrollTop só muda quando a rolagem atravessa uma linha virtual; testes cobrem avanço/retorno entre linhas e medidas inválidas.
- Nova amostra library.scroll.frame_gap registra o maior intervalo entre callbacks RAF durante uma sessão de rolagem e marca amostra parcial quando algum intervalo é >=32 ms.
- Isso reduz atualizações reativas desnecessárias e coleta evidência; não prova que toda a causa do jank foi corrigida. Thumbnail decode/cache, layout e pressão de recursos ainda precisam ser distinguidos.

### CI e build candidata
- Moku Desktop Validation #841, run 51821856254, commit 066857601adc7b49229778418e811b1cf1710618: success. Svelte/TypeScript, traduções, testes unitários e build de produção passaram.
- Windows Test Installer #40, run 51821856282: em andamento no momento do registro. Backend Go, setup Go/Rust/Node/pnpm, dependências e Gradle já passaram; sandbox JAR ainda em execução. Não declarar instalador pronto antes de confirmar conclusão, artefato, manifesto e SHA.
- Tsunagu não recebeu mudança funcional neste bloco. PR #1 continua open + draft, base main, sem merge.
- Setup #35 permanece a última build entregue/testada manualmente. 0668576 é candidato, ainda sem validação runtime no PC do usuário.

### Próxima validação manual focada
Depois que uma build candidata for concluída e verificada, pedir apenas:
1. Cover Picker: buscar Naruto, One Piece e JoJo; confirmar resultados correspondentes e ausência de títulos alheios.
2. Escolher uma nova capa e conferir atualização imediata no Hero da Home e na Recent Activity, sem reiniciar.
3. Abrir pasta grande da Biblioteca, rolar para cima/baixo e exportar Performance Measurements JSON; procurar library.scroll.frame_gap.
4. Informar se o scroll melhorou, pois CI não substitui validação visual no hardware Windows do usuário.

### Pendências fora deste bloco
- Search Global: arraste horizontal com mouse, paginação/carregamento progressivo e prioridade para capas visíveis, preservando primeira resposta rápida.
- ActivityHeatmap: rever visual no painel real, pois a correção anterior não foi aprovada visualmente.
- Cloudflare: teste ponta a ponta com fonte confiável; não alterar padrão always-ready somente com as métricas atuais.
- Validar busca de capas e scroll antes de marcar consolidação concluída. Não iniciar upscale, tradução ou Prepare Chapters antes do gate de confiabilidade.


## 18. Correção estrutural do ActivityHeatmap — 25/12/2026

### Relato confirmado pelo usuário
- ActivityHeatmap continua visualmente bugado desde a mudança do zoom da Home; o problema persiste inclusive com zoom em 100%.
- O pedido não é apenas corrigir nomes de meses ou aumentar células: o gráfico inteiro precisa preencher o quadrante/área reservado no layout, sem ficar concentrado num canto e sem sobrar grande faixa vazia.
- Não considerar a tarefa encerrada por ajuste de labels; exigir confirmação visual do usuário.

### Causa confirmada no código
- `Home.svelte` limitava o `.activity-panel` a exatamente 152 CSS px, via `height`, `min-height` e `max-height`, todos compensados pelo zoom. O conteúdo não podia crescer para acompanhar um quadrante largo.
- `homeZoom.ts` fixava 52 colunas, calculava célula usando a altura disponível e impunha teto de 16 px. Em janelas largas, as 52 semanas ficavam num subconjunto da largura, deixando espaço vazio.
- `ActivityHeatmap.svelte` ainda permitia overflow horizontal; portanto o grid podia permanecer menor que a área do contêiner em vez de preencher seu espaço.

### Correção na branch Moku work/windows-desktop
- Commits funcionais `1c43acdb08b28872ff924675bedf11b8d2302e70` e `e3baf6f4be92f4eaa777e66c71b726259cc1276e`.
- O painel de atividade deixou de ter altura fixa de 152 px; a altura passa a ser natural e derivada da geometria do Heatmap.
- `calculateHomeHeatmapLayout` agora calcula tamanho de célula quadrada a partir da largura real do contêiner, mantém as 52 semanas, calcula a altura necessária para 7 linhas + nomes de meses + legenda e converte dimensões para CSS pixels usando a compensação de zoom.
- `ActivityHeatmap` aplica a altura calculada e remove o scroll horizontal interno. O `ResizeObserver` recalcula quando a largura do quadrante ou zoom muda.
- Os testes foram reescritos para verificar a ocupação da largura, crescimento de células/altura em área ampla, altura derivada das sete linhas, uso compacto e compensação de zoom.
- Exemplos cobertos pelos testes: 720 px → células 12 px; 900 px → 15 px; 1.400 px → 25 px. A altura correspondente cresce de 118 para 139 e 209 px, respectivamente, antes do padding/label do painel. Os números são do helper isolado, não uma medição de runtime no PC do usuário.

### CI e estado
- Moku Desktop Validation #844 (run `51824136671`) foi cancelado automaticamente quando o commit documental sincronizado disparou a validação mais recente. Moku Desktop Validation #845 (run `51824225343`), no head documental `d6afd59f84a493d31a9be89cf39c0ccfe29bc7f6` com o código funcional `e3baf6f4be92f4eaa777e66c71b726259cc1276e`, concluiu **success**: Svelte/TypeScript, i18n, testes unitários e build de produção. Windows Test Installer #42 (run `51824136604`) também concluiu **success**: backend Tsunagu, sandbox JAR, runtime Java, componentes fork e instalador NSIS. Artefato `17864341964` (`Moku-Test-Windows-x64-e3baf6f4be92f4eaa777e66c71b726259cc1276e.zip`, 124.748.035 bytes; digest SHA-256 do ZIP `f60fd814fe85b36c6ee7dd91df039a35eb82d350b71e3e3aa5c78596ce25a03f`; expira em 08/01/2027 18:00:27 UTC) contém somente Setup, `.sha256` e `BUILD-MANIFEST.txt`. Manifesto confirma Moku `e3baf6f4be92f4eaa777e66c71b726259cc1276e`, Tsunagu `7ae37dc8c29e32a58ee5033458fa3d9f4eae769d`, `MOKU_TEST_BUILD: 1` e `installer-hooks-test.nsh` sem ações globais de processo/firewall. Setup extraído `Moku-Test_0.16.0_x64-setup.exe` (125.011.447 bytes) confere com o SHA-256 publicado: `7d2f4d9b9b4aa20da370361d7a8024182522e73dc11c75a1cdec235507317728`. Log NSIS confirma `Target: x64` e app compilado para `x86_64-pc-windows-msvc`; o launcher externo do instalador usa stub NSIS x86-unicode. A compilação emitiu warning NSIS 6040 para `choowHowToInstall` ausente no idioma English, mas finalizou com sucesso. O Setup #42 está verificado e pronto para validação manual; a aparência do Heatmap ainda depende de conferência no Windows do usuário.
- A candidata anterior #40/commit `0668576` não deve ser usada para validar este ajuste; a #35 continua a última build testada manualmente, e a #42 será a candidata com o Heatmap corrigido.
- Nenhum código funcional foi alterado no Tsunagu neste bloco. PR #1 continua open + draft, base `main`, sem merge.

### Validação visual pendente
Depois de build/artefato verificado, o usuário deve olhar Home em zoom 100% e, se usar outros níveis, também num zoom diferente:
1. O Heatmap ocupa quase toda a largura do quadrante, sem grande espaço vazio à direita.
2. As 52 semanas aparecem juntas, sem scrollbar horizontal.
3. As células continuam quadradas e alinhadas nas 7 linhas.
4. A altura do painel acompanha o conteúdo sem cortar meses ou legenda.
5. Ao redimensionar a janela, o gráfico recalcula sem sobrepor painel vizinho, estatísticas ou Activity Feed.

Se a aparência ainda não corresponder ao quadrante real, pedir somente screenshot dessa área para medir e ajustar; não marcar como concluído com base apenas na CI.


## 19. Feedback do usuário após testar Moku Test #42 — 25/12/2026

### Confirmações positivas
- O usuário relatou que o programa está respondendo mais rápido: abrir obras e carregar a área de leitura melhorou perceptivelmente.
- Cover Picker agora retorna títulos mais relevantes; ao trocar a capa, a Home atualiza corretamente. Preservar esses comportamentos e não regredir a rapidez de navegação/leitura.

### Problemas que continuam abertos
- O screenshot fornecido em zoom 125% mostra todas as 52 colunas semanais, mas a apresentação ainda está densa: quadrados próximos demais, tipografia dos rótulos muito pequena e legenda inferior cortada. O usuário não conseguiu enviar uma segunda imagem; a correção deve ser dimensionada por fórmula, para todos os níveis de zoom, e não por ajuste exclusivo de 100%/125%.
- Explicação de UX: “52 semanas” são 52 colunas verticais, cada uma com sete células diárias, representando aproximadamente um ano; o requisito visual é manter as 52 colunas visíveis sem scroll horizontal e preencher o quadrante com proporção/alinhamento polidos.
- O scroll da Biblioteca continua oscilando perto do final em bibliotecas grandes: a posição dá pequenos saltos para cima/baixo e só estabiliza quando se volta à região inicial. A causa ainda não foi confirmada. Solicitar o Performance Measurements JSON do build #42, coletado durante a reprodução; o Backend Log não é necessário inicialmente.
- Ao abrir pela Biblioteca, a ficha da obra ainda não priorizava a capa já conhecida/cacheada no row snapshot. O detalhe deve pintar imediatamente o registro local e usar a mesma capa de metadados alternativa que a grade já oferece.
- O total de capítulos não aparecia ao lado do seletor de ordenação. O requisito é só o número + “chapter(s)” (ex.: “700 chapters”), sem mensagem descritiva adicional.
- O usuário reconsiderou o pedido anterior de esconder a mensagem de missing chapters quando não há lacunas e pediu para deixar como está. Não modificar esse texto/comportamento.

### Código alterado em Moku
- Commit 0681bbc70d181bfc8aea4aac2d6d3f21a801437c: redesenhou o cálculo do Heatmap com dimensões explícitas para rótulos/legenda, compensação responsiva, sem clipping/overflow interno; desabilitou scroll anchoring nativo no contêiner da Biblioteca virtualizada; usa o snapshot local da Biblioteca ao entrar no detalhe; introduz o contador simples ao lado do seletor de ordenação.
- Commit d7a4a28fc7ba95054cad3c514cb31d36f1193f19: compensa CSS zoom em ambas as direções, mantendo o grid no espaço real medido em todos os níveis.
- Commit f5a4bb7e3cc5310da5a62f9942b9bc054e251971: detalhe e prévia usam fallback da capa de metadados, loading eager, prioridade alta e ID para reaproveitar o cache da miniatura.
- Commit 1ba8836c5fe252649476e806fc92bb6f8bedb604: estabelece gap adaptativo; em larguras comuns mantém cada célula aproximadamente quatro vezes mais larga que o intervalo, limitado em quadrantes largos, preservando todas as 52 semanas.
- O contador reutiliza a pluralização existente series.sources.chapters e só aparece quando já há capítulos carregados.
- O ajuste de scroll neste marco é uma mitigação candidata (overflow-anchor: none); não declarar a oscilação resolvida até medir o comportamento no Windows e examinar o JSON.
- Não foi feita alteração funcional no Tsunagu.

### CI e estado
- Moku Desktop Validation #51863726629 no commit 1ba8836c5fe252649476e806fc92bb6f8bedb604 concluiu success: diagnósticos Svelte/TypeScript, traduções, testes unitários e build de produção.
- Windows Test Installer #51863726651 concluiu **success**. Artefato `17878044800`, nome `Moku-Test-Windows-x64-1ba8836c5fe252649476e806fc92bb6f8bedb604`, tamanho do ZIP 124.741.822 bytes, retenção até 08/01/2027 23:35:51 UTC. O digest SHA-256 do ZIP `567c33ee0f017e5b66dc3c9f1d8c18ab6013021ac8696e73d9212001b188cc02` foi verificado. O ZIP contém somente `Moku-Test_0.16.0_x64-setup.exe`, o `.sha256` e `BUILD-MANIFEST.txt`, sem ZIP aninhado/caminhos extras. Manifesto confirma Moku `1ba8836c5fe252649476e806fc92bb6f8bedb604`, Tsunagu `103cf9539cfd50dfaecc8b8366340fa5accbbd4d`, branch `work/windows-desktop`, `MOKU_TEST_BUILD: 1` e hooks NSIS de teste sem ações globais de processos/firewall. Setup extraído tem 125.005.238 bytes e SHA-256 `cca44067fe305724416ef12faae7f00efb69f4b78156ab7707a8fbf9db63c895`, conferido contra o `.sha256`. Log NSIS confirma Target x64 e compilação `x86_64-pc-windows-msvc`. Setup #43 está verificado e pronto para a validação manual focalizada.
- A confirmação visual do Heatmap ainda está pendente; o JSON de medições de scroll ainda não foi recebido.
- Tsunagu PR #1 permanece open + draft, base main, sem merge.

### Validação manual focalizada após Setup verificado
1. Instalar o Setup #43 verificado somente por cima do Moku Test isolado; não desinstalar o Moku principal, não limpar dados e não apagar perfil.
2. Verificar o Heatmap em 125% (zoom habitual) e em outro nível: quadrados separados e alinhados, rótulos/legenda inteiros, 52 colunas visíveis, sem barra horizontal, sem invadir outros painéis.
3. Abrir uma obra salva pela Biblioteca e verificar se a capa já conhecida aparece imediatamente; confirmar também a capa alternativa de metadados quando necessária.
4. Confirmar o total junto ao seletor de ordenação em formato simples (N chapters).
5. Reproduzir a oscilação da Biblioteca se persistir e colar o Performance Measurements JSON gerado em Configurações → Performance → Recent Measurements → Copy Measurements. Não solicitar Backend Log, salvo indício de erro/operação lenta de backend.

## 20. Bloco integrado — inicialização, histórico anual e Discord — 26/12/2026

### Alterações em Moku
Head funcional de referência: `a9ca71e0abd47e54ce55d3dd4c7b38b2740acc74`, branch `work/windows-desktop`.

- **Inicialização:** a varredura local deixa de competir com a primeira abertura da Home/Biblioteca. A atualização automática APP_OPEN também sai do caminho crítico. Ambas usam `scheduleIdleTask`: exigem 20 s sem interação, janela visível, rota Home, Biblioteca já carregada e `appState.status === 'ready'`. Não há prazo forçado; o PIN lock impede a manutenção.
- **Concorrência:** tarefas de manutenção são serializadas. Se o usuário continuar interagindo ou permanecer noutra rota, o início é adiado em vez de ser forçado por timeout.
- **Biblioteca:** a virtualização mede o pitch pela distância real entre o início de duas linhas montadas, mantém seis linhas de overscan e decodifica de forma assíncrona as capas fora do primeiro viewport. A oscilação perto do fim ainda é uma hipótese de correção, não uma resolução confirmada: falta teste no Windows com biblioteca grande e Performance Measurements JSON.
- **Heatmap:** calendário por ano completo, com navegação para anos que possuem histórico e para o ano atual. O calendário respeita a semana domingo–sábado e inclui os dias de borda; os meses são selecionáveis. O detalhe mensal consulta as sessões persistidas no Tsunagu e as agrupa por dia/obra/capítulo, mantendo os totais diários e o histórico legado.
- **Detalhe diário:** apresenta obra, capítulo, horário local e página final quando disponível; preserva o aviso para capítulos históricos sem sessões detalhadas.
- **Discord Rich Presence:** a capa selecionada da obra tem precedência quando é um URL HTTPS público válido. A presença mais recente é reaplicada no evento READY/reconexão, e uma arte fallback aceita passa a ser a presença canônica para a próxima reconexão.

### Tsunagu
Nenhuma alteração funcional no backend neste bloco. A consulta mensal do Moku reaproveita o resolver de sessões existente, com o intervalo de mês convertido para meia-noite local e sem mexer no banco ou nas sessões persistidas. Os dois `PROJECT_CONTEXT.md` continuam byte a byte idênticos.

### Validação
- Moku Desktop Validation #906 (run `51884841060`), no head `a9ca71e0abd47e54ce55d3dd4c7b38b2740acc74`: **success** em diagnósticos Svelte/TypeScript, i18n, testes unitários e build de produção.
- Windows Test Installer #93 (run `51884841073`): ainda em execução na etapa de instalação do toolchain; nenhum Setup foi considerado verificado ou entregue neste registro.
- Nenhuma alteração foi feita em `main`, e nenhum PR foi mesclado.

### Aceitação manual após Setup verificado
1. Atualizar somente o Moku Test isolado, preservando o perfil e o Moku normal.
2. Na Home, navegar entre ano atual e anos com histórico; abrir mês e dia; conferir totais, nomes e continuidade entre dezembro/janeiro.
3. Rolar a Biblioteca grande até o final e observar se a posição ainda oscila. Se persistir, exportar Performance Measurements JSON durante a reprodução; não pedir Backend Log sem indício de lentidão do backend.
4. Deixar o Moku parado na Home e confirmar que manutenção só começa depois da inatividade; confirmar que não começa durante interação nem enquanto o app está bloqueado.
5. Testar Rich Presence ao abrir o Moku antes do Discord e ao reconectar/abrir o Discord durante uma leitura, inclusive com capa customizada.


## 21. Variantes de source, saúde por idioma e Popular estável — 26/12/2026

### Feedback do usuário
- Ao abrir diretamente uma source em PT-BR, a ficha e os capítulos não podem cair para EN ou para a variante ativa global da obra.
- Na variante ALL, quando a mesma obra já possui fontes associadas em ALL, EN e PT-BR e esses idiomas estão habilitados, os capítulos devem ser combinados e identificados pelo idioma da origem; não deduzir idioma pelo nome do capítulo ou scanlator.
- A saúde das extensões deve verificar somente variantes instaladas em ALL, EN e PT-BR. Outros idiomas ficam fora do painel, scan geral, contagem e verificação manual.
- Popular Right Now deve amostrar fontes e obras aleatoriamente, com seleção e ordem estáveis durante navegação, buscas temporárias e retorno. Só reinício do app ou Shuffle cria outra ordem.

### Código entregue em Moku
Head funcional: 59bd04db6cfe482fd12f91480fa7540c71ab8c5d, branch work/windows-desktop.
- Abrir uma source usa o ID exato da variante extension@sourceId e resolve metadados preferindo a source clicada; a consulta de capítulos passa extensionId + externalId para o resolver source-scoped existente do Tsunagu.
- PT-BR/EN selecionados diretamente permanecem isolados. ALL combina variantes ALL/EN/PT-BR já associadas à obra no catálogo de sources do Tsunagu e habilitadas na preferência global, seguindo a prioridade configurada. Cada capítulo recebe o idioma real da variante de origem e o leitor exibe a sigla.
- Cache de capítulos diferencia a assinatura do conjunto de sources. Ao mudar de variante, o inventário anterior é limpo antes da nova consulta; uma atualização genérica da source ativa não pode substituir o inventário source-scoped. Abrir pela Biblioteca reseta explicitamente para o conjunto ativo padrão.
- Deduplicação considera idioma + número, preservando por exemplo capítulo 1 EN e capítulo 1 PT-BR.
- Saúde das extensões aceita somente ALL/EN/PT-BR não vazios e instalados. Painel, resumo, check individual e scan completo usam o mesmo conjunto elegível.
- Popular usa uma página por source habilitada para formar uma amostra fixa da sessão; randomiza fontes e resultados por fonte, espera contribuições de pelo menos três fontes (ou todas quando há menos) e intercala a prévia. Shuffle reordena a amostra atual; scroll não busca páginas adicionais. Snapshot de resultados, ordem, posição e estado do Shuffle são restaurados durante buscas e navegação; reiniciar o processo cria nova amostra.

### Código entregue em Tsunagu
Head funcional: f73f4cc10c21861b73e01326cc4ba5b68245b81e, branch work/windows-desktop.
- ResolveMediaForExtension sincroniza capítulos na linha MediaSource exata da variante solicitada, em vez de chamar a sincronização da source ativa da obra. Valida que a linha pertence à mídia esperada antes de sincronizar.
- Sem alteração no protocolo do sandbox ou schema de capítulos necessária para esta correção: o resolver source-scoped de capítulos já existia.

### Limite conhecido / cautela
- A composição ALL usa as variantes já anexadas ao registro da obra em MediaSource. Não há ainda busca geral de títulos equivalentes em todas as extensões para inferir fontes que o catálogo não associou a essa obra. A aceitação deve testar uma obra conhecida com EN/PT-BR efetivamente associados. Não atribuir idioma quando a source não fornece um idioma válido.
- Popular busca uma página inicial por cada source elegível/habilitada. A amostra pode variar em tamanho conforme fontes e resultados disponíveis; não continua expandindo ao rolar.
- Nenhuma mudança foi feita em main; nenhum PR foi mesclado. Dados/perfil do Moku normal não foram tocados.

### Validação de código
- Moku Desktop Validation run 51889345602, head 59bd04db6cfe482fd12f91480fa7540c71ab8c5d: success — diagnósticos Svelte/TypeScript, i18n, testes unitários e build frontend de produção.
- Tsunagu CI run 51887377535, head f73f4cc10c21861b73e01326cc4ba5b68245b81e: success — backend e sandbox.
- Windows Test Installer run 51889345612, Moku head 59bd04db6cfe482fd12f91480fa7540c71ab8c5d: pendente no momento deste registro; nenhum instalador desse bloco foi aprovado para distribuição ainda.

### Aceitação manual focalizada após Setup verificado
1. Instalar somente sobre o Moku Test isolado; não remover/alterar o Moku normal, seu perfil nem dados.
2. Abrir uma obra clicando numa variante PT-BR e confirmar que ficha e capítulos permanecem em português; repetir em EN.
3. Abrir a variante ALL de uma obra com fontes EN e PT-BR associadas e habilitadas; confirmar capítulos das variantes disponíveis e sigla por capítulo. Números iguais em idiomas distintos devem continuar presentes.
4. Abrir Saúde das Extensões: conferir que somente ALL, EN e PT-BR aparecem e entram na contagem; testar check manual e scan total.
5. Registrar obras e ordem do Popular; navegar para busca global/Biblioteca e voltar, confirmando que nada mudou. Pressionar Shuffle deve mudar a ordem sem trocar para páginas adicionais; reiniciar o Moku deve gerar nova amostra.
6. Comunicar título + nome da source caso uma variante esperada não esteja associada à obra no modo ALL, para investigar a ligação dos registros em vez de inferir idiomas.


## 22. Complemento de aceitação — controles de saúde nas variantes — 26/12/2026

- Moku commit `d2e846bd42854d171185a6fac8da9739a489ef5b` complementa a filtragem da Saúde: além do painel/resumo/scan, os cartões principais e as linhas de variantes ocultam badges, estados e botões para qualquer idioma fora de ALL/EN/PT-BR. A regra usa o mesmo helper central `isHealthCheckLanguage`, evitando divergência entre UI e scan.
- Moku Desktop Validation run `51892373103`, head `d2e846bd42854d171185a6fac8da9739a489ef5b`: **success**.
- Windows Test Installer run `51892373076`, head `d2e846bd42854d171185a6fac8da9739a489ef5b`: **success**. Artefato `17890357213`; ZIP `Moku-Test-Windows-x64-d2e846bd42854d171185a6fac8da9739a489ef5b.zip`, 124.753.139 bytes, SHA-256 `4eff844a176227c7eed82583f29b57d072187ab607a40d1d544c50a08f6fe85c`; expira em 09/01/2027 03:56:52 UTC. ZIP contém somente Setup + `.sha256` + `BUILD-MANIFEST.txt`, sem ZIP aninhado; `unzip -t` passou. Setup `Moku-Test_0.16.0_x64-setup.exe`, 125.016.548 bytes, SHA-256 `259014907933c4e83c09c9708b8a4a0a8db39d0aa7f313668f85b242b3686e95`, conferido contra sidecar e manifesto. Log confirma `--target x86_64-pc-windows-msvc` e NSIS `Target: x64`; manifesto confirma Moku `d2e846bd42854d171185a6fac8da9739a489ef5b`, Tsunagu `fd16d8eb06de6bcb8946532690cd9985a12e0498`, `MOKU_TEST_BUILD: 1` e hooks sem ações globais de processo/firewall. O commit Tsunagu do manifesto é documental, filho do commit funcional `f73f4cc10c21861b73e01326cc4ba5b68245b81e`.


## 23. Setup final verificado — variantes, Saúde e Popular — 26/12/2026

- Moku Desktop Validation run `51892373103`: **success** no head funcional `d2e846bd42854d171185a6fac8da9739a489ef5b`.
- Windows Test Installer run `51892373076`, job `160436573442`: **success**; 26 etapas concluídas, sem falhas. Artefato `17890357213`, nome `Moku-Test-Windows-x64-d2e846bd42854d171185a6fac8da9739a489ef5b`, tamanho ZIP 124.753.139 bytes, retenção até 09/01/2027 03:56:52 UTC.
- ZIP inspecionado localmente: contém exatamente `Moku-Test_0.16.0_x64-setup.exe`, seu `.sha256` e `BUILD-MANIFEST.txt`; `unzip -t` sem erros. SHA-256 do ZIP `4eff844a176227c7eed82583f29b57d072187ab607a40d1d544c50a08f6fe85c`.
- Setup tem 125.016.548 bytes e SHA-256 `259014907933c4e83c09c9708b8a4a0a8db39d0aa7f313668f85b242b3686e95`, idêntico ao manifesto e sidecar. Log confirma build `--target x86_64-pc-windows-msvc` e NSIS `Target: x64`. Manifesto: Moku `d2e846bd42854d171185a6fac8da9739a489ef5b`, Tsunagu `fd16d8eb06de6bcb8946532690cd9985a12e0498`, `MOKU_TEST_BUILD: 1`, hooks isolados sem ações globais de processo/firewall.
- O commit Tsunagu incluído no manifesto é documental, filho direto do funcional `f73f4cc10c21861b73e01326cc4ba5b68245b81e`; o diff contém somente `PROJECT_CONTEXT.md` e `CURRENT_HANDOFF.md`, sem diferença no código backend de sync por variante.
- Manual acceptance pendente: instalar somente no perfil Moku Test isolado e testar PT-BR/EN/ALL, Saúde restrita inclusive nos cartões expandidos e sessão Popular fixa/Shuffle/restart. Não alterar Moku normal ou perfil principal.


## 24. Retomada integrada — fontes indisponíveis, variantes e controle de CI — 26/12/2026

### Estado dos forks e comparação com main (02:55 BRT)
- Trabalho restrito a `mYagoSec/Moku` e `mYagoSec/Tsunagu`, branch `work/windows-desktop`. Nenhum commit foi feito em `main` ou nos repositórios originais.
- Moku: último commit funcional verificado `437476bb7c7944d0222836bd7ffa049e727c27e2` (`fix: preserve source diversity when shuffling popular`).
- Tsunagu: último commit funcional `bce21f725bbab6c37ee39c21bb9ecb5885abf689`.
- Comparação com `main`: Moku `ahead 1096 / behind 0`; Tsunagu `ahead 1047 / behind 0`. Os dois forks estão sem commits atrás de `main`.
- PR #1 do Tsunagu permanece `open` e `draft`, base `main`, head `work/windows-desktop`; não foi mesclado.
- Antes deste registro, os dois `PROJECT_CONTEXT.md` e os dois `CURRENT_HANDOFF.md` estavam byte a byte idênticos. Esta atualização deve manter a mesma condição.

### Moku — implementação confirmada no código
- `744cad0f3caddf868e580233451dad2645674f7e`: a Biblioteca de Extensões expõe obras que têm sources de extensão indisponíveis como grupo próprio para migração; contagem de obras afetadas; obras locais deixam de absorver títulos que ainda possuem vínculo de extensão.
- `e536a850aec7de70ae6a9721dd951c268eadc4bb`: preserva grupos por variante exata e torna fontes destacadas/removidas migráveis. A busca de migração usa o ID real da variante, não só o package name; adiciona testes unitários para agrupamento e exclusão de sources disponíveis/locais.
- `fb6aeea602dd3a1a6335b2a38dcb1ddf6cab380a`: corrige testes/fixtures da Biblioteca de Extensões e a precedência de idioma na prévia, priorizando o idioma da extensão instalada; mantém o objeto de obra já carregado antes da consulta assíncrona de capítulos.
- `1786e6c65e906ac7e66309b69f02a101cecf6ff6`: preserva a source selecionada na prévia de variantes, publica o lote do Popular de forma estável após colher as fontes e organiza o cabeçalho do ActivityHeatmap.
- `437476bb7c7944d0222836bd7ffa049e727c27e2`: Shuffle do Popular randomiza fonte e obras dentro de cada fonte, depois intercala os resultados para preservar diversidade; testes cobrem diversidade com múltiplas fontes e o caso de fonte única.
- A validação Moku run `51904469502`, no HEAD funcional `437476b`, concluiu `success`: diagnósticos Svelte/TypeScript, validações de tradução, testes unitários e build de produção.

### Tsunagu — integridade de variantes
- `2d29aea08c0be4ca0c8a2e771f23f67c7355611d`: resolução de mídia respeita a proveniência da extensão/repositório local, evitando associar um resultado a outra instalação com package name compartilhado.
- `06eabcd5c2e0f0e1742dbd687ef0d8682e537e9a`: quando um vínculo de source desaparece durante atualização da extensão, tenta restaurar a variante exata selecionada antes de sincronizar capítulos; valida que ela continua ligada à mesma mídia.
- `5bd1b3b5e002319af4ecbdb64e92f3eae8e6bb47`: filtra variantes não disponíveis da lista de extensões instaladas e impede resolver explicitamente uma variante marcada como indisponível.
- `801df7adade775f73569c15bf0a2b7318529f918`: atualiza o schema fixture dos testes de migração para conter a coluna `available` que o catálogo de variantes passou a consultar.
- `bce21f725bbab6c37ee39c21bb9ecb5885abf689`: valida que a variante pertence à linha instalada exata e permanece disponível antes da resolução ou refresh; uma source explícita indisponível não pode cair silenciosamente para a variante preferida. Teste de isolamento confirma que marcar uma extensão indisponível não altera a variante de outra linha/repositório.

### CI integrada — ressalva que precisa permanecer visível
- Tsunagu em `bce21f7`: runs push `51905760001` e PR `51905765007`. No último polling, os jobs `backend` já tinham concluído `build / vet / test` com `success`; os testes do sandbox também concluíram `success`. Somente o passo `cross-compile` do backend ainda estava `in_progress`; portanto o workflow completo ainda não podia ser marcado como verde.
- A falha antiga de `5bd1b3b` foi localizada em fixture/compilação de teste (`undefined: sql`). Depois, os runs do commit `624b72617c48d14979b5f9332e5542ad574b3a01` (`51904115968` push e `51904119784` PR) falharam em teste porque o schema fixture de migração não tinha a coluna `v.available`; o commit `801df7a` adicionou a coluna ao fixture. Não houve indicação de perda de dados ou corrupção do banco real nesses erros de teste.
- **Atenção ao instalador Moku:** Windows Test Installer run `51904469491` concluiu `success` no Moku `437476b`, mas o log registra que resolveu e fixou o Tsunagu em `624b72617c48d14979b5f9332e5542ad574b3a01` às 05:42:40Z — antes dos commits `801df7a` e `bce21f7`. O workflow compila o backend e o JAR, mas não executa a suíte Go do Tsunagu (usa `go build` e `gradle shadowJar -x test`). Portanto esse artefato não é prova de integração com o HEAD atual e não deve ser apresentado como candidato manual verificado.
- O pipeline atual apenas fixa o HEAD do Tsunagu; ainda não espera a CI correspondente ficar verde. Próxima correção técnica: adicionar ao `.github/workflows/windows-test-build.yml` um gate que localize a execução push da CI para o SHA fixado e só continue depois de `conclusion == success`; registrar também o SHA e o run ID da CI do Tsunagu no `BUILD-MANIFEST.txt`. Não introduzir commit vazio só para gerar Setup; a mudança deve ser integrada ao próximo bloco relevante e o build deve validar código Moku + Tsunagu já testados.
- O artefato `17895711631` de `51904469491` existe, mas não deve ser distribuído como build candidata. O Setup anterior `d2e846bd` continua sendo apenas o último pacote historicamente verificado no registro anterior; não contém o bloco funcional inteiro de variantes/migração/Popular deste checkpoint.

### Aceitação manual ainda não substituída por CI
- Validar source PT-BR e EN diretamente, sem troca para a variante ativa de outro idioma.
- Validar ALL com variantes ALL/EN/PT-BR já associadas à obra, rótulos de idioma e deduplicação por idioma + número.
- Confirmar Saúde das Extensões apenas em ALL/EN/PT-BR inclusive nos cartões/ações individuais.
- Confirmar Popular estável ao buscar/navegar/retornar; Shuffle altera a ordem preservando diversidade de fontes; reiniciar cria nova amostra.
- Confirmar Biblioteca de Extensões agrupa obras com source indisponível e migra pela variante exata, sem cruzar repositórios.
- Os gates visuais/performance anteriores continuam abertos: verificar ActivityHeatmap em zoom habitual e outro nível; rolar Biblioteca grande até o fim e, se a posição oscilar, recolher Performance Measurements JSON. Não declarar scroll resolvido por CI.
- Preservar também os testes de manutenção ociosa e Discord do bloco anterior. Nenhum teste manual novo foi alegado nesta retomada.

### Limites de integridade
- Nenhuma migração destrutiva foi solicitada ou executada. Não alterar, limpar, sobrescrever ou reimportar dados originais do Suwayomi.
- Não desinstalar nem modificar o Moku principal/perfil principal. Builds futuras continuam isoladas como Moku Test.


## 25. Integridade do instalador — gate de CI do Tsunagu — 26/12/2026

### Alteração no workflow do Moku
- Commit final do workflow: `70c9cd62e607236a01718a2e8f338167d9c593ed`, branch `work/windows-desktop`.
- `.github/workflows/windows-test-build.yml` foi reconstruído a partir da última versão íntegra e contém agora uma única etapa `tsunagu_ci`, depois de resolver o SHA remoto do branch e antes do checkout/compilação do Tsunagu.
- A etapa consulta Actions do fork `mYagoSec/Tsunagu` e só permite continuar quando encontra CI `push` ou `pull_request` concluída com `success` para o SHA exato fixado. Uma falha para esse SHA interrompe o instalador; espera por até 45 minutos antes de falhar por timeout.
- O manifesto agora registra o SHA fixado do Tsunagu, o run ID/evento de CI que o validou e o SHA efetivamente testado. Isso impede que um instalador verde apenas por compilar embale um backend que não passou pelos testes.
- O arquivo foi conferido no branch: 18 etapas, uma única ocorrência de checkout do Tsunagu e IDs únicos. Commits intermediários do workflow que foram rejeitados pelo GitHub foram substituídos pela versão limpa; nenhum código de aplicação foi revertido.

### CI verificada nesta atualização
- Moku Desktop Validation run `51907059118`, commit `70c9cd6`: **success** — Svelte/TypeScript, traduções, testes unitários e build de produção.
- Moku Windows Test Installer run `51907059112`, commit `70c9cd6`: **in_progress**, bloqueado na etapa `Wait for successful CI on the pinned Tsunagu revision`. Nenhum artefato foi entregue ou considerado válido.
- Tsunagu CI de PR run `51906556967`, head `96680eea8d94426f49a211d4f31e83cbbbf402c2`: no último polling, job sandbox **success**, `build / vet / test` do backend **success** e somente `cross-compile` ainda `in_progress`.
- Tsunagu push CI run `51905760001`, commit funcional `bce21f7`: **success**. O head atual `96680ee` contém dois commits posteriores exclusivamente documentais; mesmo assim o novo gate exige CI para o SHA exato atual, que está sendo avaliado pelo run de PR acima.
- A etapa do gate já iniciou normalmente no job do instalador; isso confirma que o YAML está válido e que a execução deixou de falhar antes da criação de jobs.

### Estado de branch e proteção
- Moku HEAD `70c9cd62e607236a01718a2e8f338167d9c593ed`; Tsunagu HEAD `96680eea8d94426f49a211d4f31e83cbbbf402c2`.
- Não foi alterado `main`, nenhum repositório original, PR não foi mesclado e nenhum dado original do Suwayomi foi tocado.
- O último instalador verde anterior (`51904469491`) continua não sendo candidato para validação manual, porque pinou Tsunagu `624b726`, cujo CI falhou no fixture de migração e cuja suíte Go não foi executada pelo workflow de instalador.

### Próximo passo
- Aguardar a conclusão do cross-compile no run `51906556967` e confirmar que o gate no run `51907059112` registra esse CI com sucesso e prossegue para compilar/validar o pacote.
- Só depois de o instalador terminar, conferir artefato, conteúdo, manifesto e hashes; ainda não solicitar teste manual ao usuário.
- A aceitação manual dos fluxos de variantes PT-BR/EN/ALL, Saúde, Popular/Shuffle, Biblioteca de Extensões/migração, Heatmap, scroll, manutenção ociosa e Discord continua pendente conforme as seções anteriores.

## 26. CI do Tsunagu validada; empacotamento integrado em andamento — 26/12/2026

- Tsunagu PR CI run 51906556967 terminou success para o SHA exato 96680eea8d94426f49a211d4f31e83cbbbf402c2. Os jobs sandbox (gradle test) e backend (go build, go vet, go test e cross-compile) concluíram success.
- Moku Windows Test Installer run 51907059112, no commit Moku 70c9cd62e607236a01718a2e8f338167d9c593ed, passou no gate de CI do Tsunagu e fez checkout do SHA validado. Go, Rust, pnpm, Node, instalação frontend, compilação do backend Go Windows, Java 21 e Gradle concluíram success.
- No último polling, a etapa Build sandbox JAR from the same Tsunagu revision estava in_progress. Runtime Java reduzido, validação dos componentes, build Tauri/NSIS, manifesto e upload permanecem pendentes. Ainda não há artifact.
- Moku Desktop Validation run 51907240017 no HEAD documental b498991a2ddf1b1ce2d90a9cc43d7c80804e445f terminou success.
- HEADs consultados: Moku b498991a2ddf1b1ce2d90a9cc43d7c80804e445f; Tsunagu fb8c490d6f887f8dd03c6c3ec1778e9a57006dca. Os commits Tsunagu depois do SHA pinado 96680ee são atualizações documentais; o build usa o SHA 96680ee que já passou CI.
- Comparação com main: Moku ahead 1108 / behind 0; Tsunagu ahead 1051 / behind 0. PR #1 Tsunagu segue open + draft, sem merge.
- Os dois PROJECT_CONTEXT.md permanecem byte a byte idênticos (blob 102a47cb8926ea22b855905069c77ef9bc2df90f); os dois CURRENT_HANDOFF.md também (blob 6ec969f2597889bbcb97e3979b8231bb8e11a02d).

### Próxima tarefa exata
- Continuar acompanhando run 51907059112 a partir da etapa Build sandbox JAR from the same Tsunagu revision.
- Confirmar runtime Java, validação de componentes, build Tauri/NSIS e upload. Após o upload, inspecionar ZIP, Setup, BUILD-MANIFEST.txt, SHA-256 e comprovar que o manifesto registra Tsunagu SHA 96680ee e CI run 51906556967 com success.
- Não entregar Setup como build candidata nem solicitar teste manual antes da inspeção do artefato.
- Depois do artefato verificado, agrupar os testes manuais pendentes: PT-BR/EN/ALL, Saúde, Popular/Shuffle, fontes indisponíveis e migração, Heatmap, scroll, manutenção ociosa e Discord.

### Proteções
- Nenhuma alteração em main, upstream, dados originais do Suwayomi, Moku normal ou perfil principal.
- O artefato antigo do run 51904469491 continua não sendo candidato: ele pinou Tsunagu 624b726, cujo CI falhou no fixture de migração.
## 27. Build Tauri/NSIS em andamento — checkpoint de continuidade

- Run Windows Test Installer 51907059112 no Moku commit 70c9cd62e607236a01718a2e8f338167d9c593ed continua in_progress, sem falhas registradas e sem artifact publicado.
- O gate de CI Tsunagu e checkout do SHA 96680eea8d94426f49a211d4f31e83cbbbf402c2 passaram; Go, Rust, pnpm, Node, instalação de dependências, backend Go para Windows, Java 21, Gradle, sandbox JAR, runtime Java reduzido e validação de componentes concluíram success.
- A etapa ativa é Build isolated Windows desktop app, iniciada às 06:13:58Z. No último polling, 16/26 etapas do job estavam concluídas. Verificação do instalador/manifesto e upload ainda pendentes.
- Nenhum instalador foi declarado pronto nem enviado para teste. Não usar o artifact antigo do run 51904469491, que incorporou Tsunagu 624b726 com CI falha.
- Tsunagu CI exata run 51906556967 no SHA 96680ee: success incluindo testes do sandbox e backend e cross-compile. Moku Desktop Validation run 51907607288 no commit documental 62f2677: success.
- Os dois PROJECT_CONTEXT.md e CURRENT_HANDOFF.md devem seguir byte a byte idênticos. A última leitura antes deste checkpoint confirmou ambos idênticos.

### Próxima ação
- Retomar o run 51907059112 na etapa Build isolated Windows desktop app. Em seguida validar Verify installer and write build manifest e Upload test installer.
- Inspecionar o ZIP baixado: exatamente o Setup, sidecar SHA-256 e BUILD-MANIFEST.txt; confirmar Moku SHA 70c9cd6, Tsunagu SHA 96680ee, CI run 51906556967 e hash do Setup. Conferir também o binário extraído e logs NSIS x64.
- Só após essa inspeção oferecer a atualização no perfil Moku Test isolado. Não tocar no Moku normal.

## 28. Cover Picker/Home — busca relevante e propagação de capa (26/12/2026)

- Moku commit `747e88adb84e24f9da2bff54b9eddce1b0615205` (`fix: tighten cover search and propagate refreshed covers`), branch `work/windows-desktop`.
- Cover Picker: a busca global deixou de aceitar títulos apenas porque os tokens existem em ordem arbitrária. Tokens significativos agora precisam ocorrer na mesma ordem do título, com lacunas pequenas e pontuação decrescente. Testes rejeitam termos invertidos e lacunas longas; preservam correspondência exata, prefixo, pontuação e diacríticos.
- Confirmar uma capa usa o `thumbnailUrl` retornado pelo backend. A ação de refetch da fonte agora limpa primeiro o override do servidor (`setMediaCover(mediaId, null)`) e a preferência local `mangaPrefs.coverUrl`, invalida o cache e depois solicita a capa atual da source. Não altera identidade da obra, fontes, capítulos, progresso ou histórico.
- A ficha de obra atualiza imediatamente a linha correspondente da Biblioteca via `libraryState.patchItem`. A Home Hero usa o mesmo helper de cache-busting por media ID na imagem e no backdrop CSS; `Thumbnail` compartilha a função pura `withCoverBust`. Novos testes verificam preservação de parâmetros existentes, fragmento e token.

### CI e Setup integrado verificado
- Moku Desktop Validation run `51909088809`, HEAD `747e88a`: **success** — Svelte/TypeScript, traduções, unit tests e production build.
- Tsunagu CI run `51907920614`, SHA exato `e549a5d0d41144aa180496407fcac3c1ae1a3891`: **success**. O gate do instalador confirmou o run e o SHA antes de fazer checkout/compilar o Tsunagu.
- Moku Windows Test Installer run `51909088781`, HEAD `747e88a`: **success**, todas as etapas concluídas. Tauri compilou para `x86_64-pc-windows-msvc`; log NSIS confirma `Target: x64` e gera `Moku-Test_0.16.0_x64-setup.exe`.
- Artifact GitHub ID `17896273835`, nome `Moku-Test-Windows-x64-747e88adb84e24f9da2bff54b9eddce1b0615205`, tamanho 124.753.155 bytes, expira em 09/01/2027 06:35:41Z.
- O ZIP baixado passou `unzip -t` e contém exatamente `BUILD-MANIFEST.txt`, `Moku-Test_0.16.0_x64-setup.exe` e o sidecar `.sha256`; sem ZIP interno ou arquivo extra.
- SHA-256 do Setup, conferido no manifesto, sidecar e binário extraído: `259413b51340a147e4b2e0271edd397a294203fccf1e42d75a270f7ce21ec1fb`. SHA-256 do ZIP de artifact: `bccb5f00640679c910492644e175e34ac4edfea52bfa00e905ebe6744d628968`.
- Manifesto prova o pareamento: Moku `747e88a`; Tsunagu `e549a5d`; Tsunagu CI run `51907920614` (pull_request), `success`; branch `work/windows-desktop`; `MOKU_TEST_BUILD=1`; hooks NSIS de teste sem ações globais de processo/firewall.

### Aceitação manual ainda não executada
- A CI não confirma o comportamento visual no Windows. Próxima rodada direcionada no perfil Moku Test: Cover Picker com `Naruto`, `One Piece`, `JoJo` e consultas sem relação; confirmar que resultado invertido/desconexo não aparece.
- Selecionar uma capa e verificar a atualização imediata em detalhe, Biblioteca, Recent Activity e Hero/backdrop da Home sem reiniciar. Depois usar `refetch source` e confirmar que o override local e do backend foi removido e que a capa da source voltou.
- Preservar a bateria agregada já pendente: variantes PT-BR/EN/ALL e idioma dos capítulos; Saúde (ALL/EN/PT-BR); Popular/Shuffle e estabilidade; migração de sources indisponíveis; ActivityHeatmap; scroll de Biblioteca grande; manutenção apenas ociosa; Discord READY/reconexão com capa customizada. Os P0 de seek/Chapter Picker também continuam sem aceite manual.
- Instalação deve atualizar apenas o Moku Test isolado. Fechar Moku normal e confirmar que `Moku.exe`/`tsunagu.exe` terminaram antes de iniciar; não apagar perfis, não importar/exportar e não alterar dados originais do Suwayomi.

### Proteções e continuidade
- Nenhuma alteração em `main`, upstream, PR #1/merge, dados originais do Suwayomi, Moku normal ou perfil principal.
- Nesta atualização, o código alterado está apenas no fork Moku; o Tsunagu foi fixado e validado no SHA registrado. Os dois `PROJECT_CONTEXT.md` e os dois `CURRENT_HANDOFF.md` continuam obrigatoriamente byte a byte idênticos.
- Próxima decisão técnica após o teste: corrigir apenas regressões reproduzidas. Medir antes/depois e não inferir ganhos de CPU/RAM ou latência a partir do CI.


## 29. Review manual da build anterior — diagnósticos e correções posteriores (26/12/2026)

### Proveniência e limites
- O Performance JSON foi gerado em `2026-12-26T04:45:57.215Z` (01:45:57 no horário de Brasília). O backend informa Tsunagu `0.6.0-test`. Esses logs não carregam o SHA do Moku nem o manifesto do Setup; portanto, a revisão é seguramente anterior aos commits listados abaixo, mas o SHA exato da build testada não fica provado apenas por eles.
- A revisão antecede Moku `1786e6c` (05:17:40Z), Moku `744cad0` / `e536a85` / `fb6aeea` (05:18–05:24Z), Moku `437476b` (05:42Z) e Tsunagu `06eabcd` / `bce21f7` (05:27–05:54Z). Esses commits posteriores integram o código que chegou ao Moku `747e88a`; o Setup `747e88a` foi gerado depois, às 06:26:31Z. O usuário ainda não testou esse Setup.
- O commit Moku `747e88a` alterou apenas Cover Picker/Home cover propagation; não reverteu nem reescreveu os commits de variante, Popular, migração ou backend citados abaixo.

### Feedback observado na build anterior
- Inicialização do servidor e carregamento da Biblioteca foram percebidos como mais rápidos. O Home, entretanto, passou a poder criar scroll em outros níveis de zoom porque o controle de ano do Heatmap ocupava uma linha própria.
- Sources multilíngues: abrir PT-BR podia mostrar capítulos EN ou ALL; ALL também podia abrir somente EN; metadados/descritivo podiam estar no idioma correto enquanto capítulos vinham de outra variante. MangaDex e MangaBall foram exemplos. Algumas obras apareciam sem capítulos.
- Preview do Popular: abrir cartões frequentemente terminava em estado de capítulos indisponíveis / biblioteca local; grupos com várias obras consecutivas da mesma source; a ordem mudava durante a sessão e não transmitia consistência.
- Obras vinculadas a uma extensão removida/desinstalada ficavam na Biblioteca, mas não no grupo que permite migrá-las.
- Scroll da Biblioteca melhorou, mas ainda apresentava travadas perto do fim e dificuldade ao voltar para cima.
- O usuário observou mensagens de erro de carregamento lazy de extensões (`Load extension ... on first use` / `something went wrong`) e falhas em fontes que antes funcionavam. O trecho de backend fornecido não contém as linhas de erro correspondentes a todos esses IDs; não classificar todos como falha de carregamento do JAR sem novos dados.
- Discord Rich Presence passou a conectar/funcionar; capas das obras carregavam em velocidades muito diferentes.
- Alguns capítulos e capas demoravam mais que outros.

### Evidência do Performance JSON
- Total: 1.163 requests; 62 falhas. As falhas agregadas distribuem-se exatamente em `PopularManga` 39/323 (média 885 ms, máximo 10.020 ms), `ResolveMediaEntry` 12/100 (média 1.279 ms, máximo 11.114 ms) e `LatestUpdates` 11/91 (média 954 ms, máximo 4.673 ms). `Chapters` teve 0 falhas em 99 chamadas; isso não elimina erro em ResolveMediaEntry ou sincronização parcial antes da consulta de capítulos.
- Biblioteca: `library.load` 3.455 ms; carga primária 3.389 ms. `Library` teve 16 chamadas, média 2.468 ms e máximo 3.829 ms. `StorageInfo` teve uma chamada de 12.023 ms.
- Scroll: `library.scroll.frame_gap` registrou 323,7 ms, 3 amostras, status `partial`; isso confirma que a oscilação de scroll ainda não podia ser considerada resolvida.
- Sources: primeira página de MangaDex PT-BR levou 4.673 ms; MangaDex EN ficou aproximadamente entre 773 e 920 ms nas outras amostras; MangaPill EN 748 ms e Manga Ball EN 650 ms. Parte da espera é dependente da source/remoto e não deve ser confundida automaticamente com latência interna do Moku.
- `series.chapter_inventory` chegou a 3.233 ms em uma sincronização bem-sucedida e também teve uma amostra parcial de 330 ms associada a falha em `ResolveMediaEntry`.

### Evidência do backend log
- Startup do Tsunagu: listener e banco prontos em cerca de 12 ms. O sandbox iniciou e indexou 104 arquivos/118 entradas em aproximadamente 1,4 s. As linhas de `load_extensions_perf` visíveis no trecho relatam sucesso para ext-97, ext-185, ext-100, ext-1248, ext-365, ext-158 e ext-1337; isso não prova sucesso para todos os IDs reportados pelo usuário.
- O erro concreto de Berserk foi: pacote `eu.kanade.tachiyomi.extension.all.mangaball`, source ID `1448906013733277368`, media `13188`, `sql: no rows in result set` ao resolver a source. Isso aponta para vínculo/identidade da variante ausente ou não resolvível, não demonstra por si só que o JAR da extensão falhou ao carregar.
- A amostra registra sincronização de 230 capítulos para source 18382 em 154 ms, com sucesso. Logo, a falha não era universal a todas as extensões.
- Duas capas de media 145/146 no host `static.mfcdn.cc` expiraram o timeout HTTP de 15 s e retornaram 502. O trecho é do proxy geral de capas; sem correlação adicional não atribuir esses dois timeouts especificamente ao transporte de Rich Presence do Discord.
- Os loaders de métricas da Biblioteca chegaram a 1.407–2.204 ms para lotes de 86–372 mídias; campos `chapterCount`, `unreadCount`, `downloadedCount` e `bookmarkedCount` tiveram custos acumulados altos. É uma linha de investigação prioritária para o carregamento da Biblioteca e possíveis picos no scroll.

### Correções posteriores já presentes no código da build 747e88a
- Heatmap: Moku `1786e6c` moveu Activity e a navegação de ano para o mesmo cabeçalho, deixando os controles de ano à direita e removendo a linha vertical extra.
- Variante na prévia: Moku `1786e6c` passou a buscar a inventory da source clicada no Preview, privilegiar o idioma da extensão instalada e preservar a identidade exata da variante em vez de herdar cegamente a source ativa da Biblioteca. A ficha principal também mantém a variante escolhida.
- Popular: Moku `1786e6c` deixou de publicar previews parciais dominados pelas sources que respondem primeiro; acumula as contribuições do lote e publica uma rodada estável intercalada. Moku `437476b` passou a embaralhar grupos por source e intercalá-los no Shuffle, evitando sequências artificiais de uma única origem quando há várias sources com resultados.
- Fontes removidas/migração: Moku `744cad0` criou grupo específico de obras com sources indisponíveis na Biblioteca de Extensões; `e536a85` preservou a variante e usa o ID exato da source nas buscas de migração, além de não tratar obra remota destacada como conteúdo local; `fb6aeea` corrigiu carregamento assíncrono e testes dessa área.
- Vínculo de source/erro SQL: Tsunagu `06eabcd` recupera/reatribui a source variante exata caso a linha tenha desaparecido durante uma atualização, antes de sincronizar capítulos, sem cair silenciosamente na variante ativa. Tsunagu `2d29aea` reforçou a proveniência do repositório nas consultas de resolução; `5bd1b3b` e `bce21f7` passaram a rejeitar variantes indisponíveis no resolver e nos caminhos de refresh.
- Essas alterações têm CI automatizada, mas ainda dependem de aceitação manual no Windows. Não marcar como visualmente ou funcionalmente aprovadas antes da rodada com Moku Test `747e88a`.

### Pendências reais após separar o que já foi implementado
- Confirmar no Moku Test `747e88a` a seleção PT-BR/EN/ALL, preview de Popular com capítulos e rótulos, estabilidade do lote e Shuffle; confirmar também migração de obras com source indisponível e o comportamento do caso Berserk/MangaBall. Não pedir ao usuário para repetir testes já feitos na build anterior; esta é uma validação de uma build posterior que contém correções específicas.
- `PopularManga` e `LatestUpdates` ainda têm falhas agregadas sem detalhes por source no JSON enviado. Precisamos tornar identificável qual extensão/variante falha e por quê antes de atribuir a causa ao sandbox, ao endpoint remoto ou ao código Moku.
- O frame gap de 323,7 ms permanece um sinal de scroll não resolvido. Medir/inspecionar os loaders de métricas da Biblioteca e a virtualização, mantendo os ganhos de inicialização e evitando reduzir overscan de forma que cause saltos.
- Os timeouts em `static.mfcdn.cc` requerem distinguir imagem de capa geral, cache e Discord artwork; não presumir que a correção do READY resolveu a entrega/latência das imagens.
- A demora de MangaDex PT-BR e `StorageInfo` deve ser separada de regressões de UI por medições adicionais, não por suposição.

### Integridade
- Nenhuma ação foi executada sobre dados do Suwayomi, Moku normal ou perfil principal. Nenhuma fonte/extensão foi removida ou reinstalada nesta análise.
- Não gerar Setup novo apenas para repetir o mesmo teste. Primeiro fechar auditoria e alterações coerentes para as pendências que realmente continuam abertas.


## 30. Popular global interleave, biblioteca ativa e diagnóstico por source (26/12/2026)

### Contexto
- Continuação do review da build anterior registrado na Seção 29. O JSON/log anterior é baseline; não confundir com aceitação da build mais recente.
- Branches continuam exclusivamente `work/windows-desktop`. Código do Moku no checkpoint desta seção: `6d6c7701757bc570ca8f5cf49bf03c44872a86ca`. Código Tsunagu: `e7b7774d1cdb6f6f7faf3a3f4a89f9f32cd4e7ed`.
- O Setup `747e88a` ainda não foi testado pelo usuário. A nova rodada de mudanças descrita aqui também aguarda aceitação manual.

### Moku — Popular
- `caab731` passou a recolher o resultado de todo o source pool em uma rodada global antes de intercalar. Evita publicar lotes parciais de oito sources que podiam produzir blocos de obras da mesma origem quando fontes vizinhas respondiam vazias ou falhavam.
- `bce4e65` substituiu o batch size por um worker pool global limitado a quatro requisições concorrentes. O pool inteiro é processado sem abrir uma enxurrada de requests.
- `bebc943` adicionou teste de regressão para a intercalação entre fontes que anteriormente cairiam em batches distintos.
- Trade-off ainda a validar: o primeiro conjunto visível espera a rodada global terminar. Isso melhora a estabilidade da ordem, mas pode aumentar o tempo até o primeiro cartão com muitas fontes lentas. A amostra `browse.popular.first_page` mede esse tempo; não considerar a responsividade aprovada até comparar no Windows.

### Moku — scroll da Biblioteca
- `ab60c71` mudou a coleta de `library.scroll.frame_gap`: o sampler agora acompanha `requestAnimationFrame` continuamente durante o scroll e encerra após 450 ms de inatividade.
- A medição antiga dependia dos intervalos entre eventos de scroll e podia confundir pausa entre eventos de mouse/touch com frame bloqueado. A amostra antiga de 323,7 ms continua como baseline histórico, mas pode não representar uma queda real de frames.
- Esta mudança corrige a instrumentação, não o scroll. Não reduzir overscan nem declarar a travada do fim da Biblioteca resolvida por este commit.

### Moku — diagnóstico por source
- `f44f5ba` / `3a0801f` / `6d6c770` adicionaram agregação por source e por operação no Performance JSON.
- O schema passa de v2 para v3 e inclui `browseSourceOperations` para Popular, Latest e Search: contagem, sucessos, resultados vazios, falhas, cancelamentos, parciais, duração média/máxima/última e chamadas GraphQL.
- As fontes são agrupadas pelo `displayName` sanitizado, com até 120 grupos; labels que pareçam URL/caminho são exportados como `Other source`. Nenhum ID interno, query, payload, URL ou mensagem de erro é incluído neste agregado.
- `SourceTab` agora distingue `popular`, `latest` e `search` no nome das amostras. Popular do feed geral mantém a própria categoria.
- Isso resolve a limitação do JSON v2 em que 160 amostras recentes podiam descartar as ocorrências anteriores de uma fonte, embora o contador global ainda mostrasse falhas. Não diagnostica sozinho falhas de carregamento JAR no sandbox; essas continuam exigindo a linha `load_extensions_perf`/erro correspondente no backend log.

### Tsunagu — índice de métricas da Biblioteca
- `4102761` adicionou a migration `0044_library_active_chapter_metrics_index.sql`, índice `idx_chapters_media_source_number(media_id, source_id, number)`, para a consulta de métricas que filtra capítulos pela mídia e pela source ativa.
- `f7d012d` acrescentou teste que verifica a presença do índice no SQLite após aplicar as migrations.
- O objetivo é permitir que a consulta das métricas da Biblioteca localize diretamente os capítulos da source ativa, em vez de percorrer todas as linhas da mídia por um prefixo menos específico. A alteração é aditiva; não reescreve nem remove dados de capítulos.
- CI benchmark no Tsunagu SHA `e7b7774`, run push `51915419149`, executou `BenchmarkLibraryChapterMetrics` e `BenchmarkQueryLibraryPage` com PASS. CI PR exata run `51915424039`: success nos jobs backend e sandbox.
- Comparação da fixture sintética (100 mídias, 300 capítulos por mídia e uma source por mídia): o loader agregado atual, mediana de três execuções, ficou em ~15,50 ms para 12 mídias, ~56,38 ms para 48 e ~116,53 ms para 100. A estratégia antiga de quatro consultas independentes ficou em ~277,80 ms, ~1.083,37 ms e ~2.282,12 ms, respectivamente. Em 48 mídias, alocações foram ~18,7 KB/135 contra ~32,7 KB/360; em 100, ~34,9 KB/251 contra ~63,0 KB/628.
- Limitação importante: esse benchmark compara loader agregado com as quatro consultas antigas e usa fixture descartável de uma source por mídia. Ele valida a vantagem do loader agregado, mas não isola a contribuição específica do índice 0044 nem reproduz o banco real do usuário com múltiplas variantes. Não atribuir toda a diferença ao índice; o ganho real da migration ainda deve ser observado no Performance JSON do Windows.

### CI e entrega no checkpoint
- Moku Desktop Validation run `51916134413`, SHA `6d6c770`: success (diagnósticos Svelte/TypeScript, testes unitários e build de produção).
- Tsunagu push CI run `51915419149`, SHA exato `e7b7774`: success, incluindo backend, sandbox, benchmark e cross-compile. Tsunagu PR run `51915424039` também success.
- Moku Windows Test Installer run `51916134419`, Moku SHA `6d6c770`: gate para o Tsunagu passou, checkout do SHA exato validado e backend Go, sandbox JAR, runtime Java reduzido e validação staged passaram. No momento deste checkpoint, a etapa Tauri/Windows estava em progresso; manifesto/artefato ainda não publicados. Não distribuir esse run antes da verificação final do Setup e SHA-256.

### Próxima validação manual — somente Moku Test isolado
- Confirmar fontes PT-BR/EN/ALL e o caso concreto Berserk/MangaBall (media 13188); verificar que capítulos e labels respeitam a variante clicada e que a source ausente é recuperada pela identidade exata, sem fallback silencioso para EN/ALL.
- Abrir vários cartões do Popular e validar Preview/capítulos, diversidade da ordem e Shuffle; medir tempo do primeiro resultado e scroll do feed.
- Validar obras de sources removidas no grupo de migração e migrar pela variante exata.
- ActivityHeatmap em zoom habitual e alternativo, sem criar scroll no Home.
- Rolar Biblioteca grande até o fim e voltar; comparar `library.scroll.frame_gap`, duração GraphQL `Library` e métricas por lote com o baseline.
- Repetir a primeira utilização das extensões que mostraram erro genérico; se persistir, relacionar as falhas por source do JSON v3 com o backend log do sandbox. Não concluir falha do JAR sem evidência.
- Comparar capas que demoram no Discord com o proxy geral de capas; os dois timeouts antigos em `static.mfcdn.cc` não provam causa específica do Discord.

### Integridade
- Nenhuma alteração em `main`, upstream, PR #1 não mesclado, dados Suwayomi, Moku normal ou perfil principal.
- Não apagar, restaurar, importar ou reescrever dados pessoais. Setup continua destinado apenas ao perfil isolado Moku Test.



## 30. Fechamento da build integrada Moku Test 0.16.0 (26/12/2026)

### Status final — substitui o checkpoint anterior que dizia que Tauri/Setup ainda estavam em andamento
- Moku código: `6d6c7701757bc570ca8f5cf49bf03c44872a86ca` (branch `work/windows-desktop`).
- Tsunagu incluído: `e7b7774d1cdb6f6f7faf3a3f4a89f9f32cd4e7ed`.
- Moku Desktop Validation: run `51916134413`, success.
- Tsunagu push CI: run `51915419149`, success; PR CI: run `51915424039`, success. O manifesto usa o PR CI `51915424039` e confirma que testou o SHA exato do Tsunagu.
- Moku Windows Test Installer: run `51916134419`, success. Gate do Tsunagu, Go backend Windows, frontend, sandbox JAR, runtime Java reduzido, staged validation, Tauri/Windows, NSIS, manifesto e upload concluídos.

### Artefato verificado
- GitHub artifact ID: `17899828137`, nome `Moku-Test-Windows-x64-6d6c7701757bc570ca8f5cf49bf03c44872a86ca`; tamanho `124,752,996` bytes; expira em `2027-01-09T07:45:27Z`.
- ZIP baixado e testado: `unzip/testzip` sem erro; SHA-256 `c8679eca27fcf3345e42c049a20e3cb21f4ad5f73a36e7dc5570a44d449a5ff2`.
- Conteúdo do ZIP contém exatamente três itens: `BUILD-MANIFEST.txt`, `Moku-Test_0.16.0_x64-setup.exe` e `Moku-Test_0.16.0_x64-setup.exe.sha256`; nenhum ZIP aninhado ou arquivo extra.
- Executável extraído: `Moku-Test_0.16.0_x64-setup.exe`, `125,016,365` bytes; SHA-256 `731e98dd6f4068d5a6167ec7b48889d05510e142a9804c18af41ab8a51b0439f`.
- Hash do executável confere byte a byte com o manifesto e o sidecar. Manifesto confirma Moku SHA acima, Tsunagu SHA acima, Tsunagu CI run `51915424039`, event `pull_request`, tested commit exato e `MOKU_TEST_BUILD: 1`. NSIS hook: `installer-hooks-test.nsh`, sem ações globais de processo/firewall.

### O que a build contém
- Fixes posteriores ao review importado: layout Activity/Heatmap, identidade da variante escolhida no Preview, recuperação de source exata antes da sync, lista/migração de títulos com source indisponível e diversidade Shuffle no Popular.
- Correção complementar nesta rodada: Popular agora intercalado sobre o source pool completo com concorrência limitada a quatro; sampler de scroll medido por RAF contínuo; Performance JSON schema v3 com agregação de falhas/duração por source e operação; migration 0044 para lookup ativo de capítulos por media/source/number.
- O benchmark CI confirma a superioridade do loader agregado sobre quatro queries independentes em fixture sintética. Não isola o ganho da migration 0044. O sampler de scroll não é um fix da travada; Popular ainda precisa validar time-to-first-card.

### Aceitação ainda pendente
- Build, CI, manifesto e integridade do pacote estão aprovados automaticamente; não existe aceitação visual/funcional no Windows. O usuário ainda não testou esta build.
- Testar somente no perfil isolado Moku Test. Não tocar Moku normal, dados Suwayomi ou perfil principal; não resetar, importar, exportar nem apagar dados.
- Rodada integrada: sources PT-BR/EN/ALL + caso Berserk/MangaBall (media 13188); Preview/capítulos e diversidade/Shuffle do Popular + time-to-first-card; migração de obras com source indisponível; Heatmap em zooms; scroll de Biblioteca até o fim e volta; primeira utilização das extensões com erro genérico; capas do Discord versus proxy geral.
- Exportar Performance JSON v3 e Backend Log após a rodada caso sintomas persistam. Não solicitar repetição do review na build antiga; esta validação é somente da build posterior.

## 31. Correções de variantes PT-BR/EN, pastas e ajustes pontuais da Home (26/12/2026)

### Baseline real do usuário
- Build em teste: Moku Test 0.16.0 Windows x64; Moku 6d6c7701757bc570ca8f5cf49bf03c44872a86ca + Tsunagu e7b7774d1cdb6f6f7faf3a3f4a89f9f32cd4e7ed.
- Relatos: Source 97 resolved to a different title; SQLITE_BUSY ao colocar a mídia 2124 em pasta; idiomas inconsistentes em fontes multivariante (Mangabal, X-Comic e outras); filtro de idioma Installed; possível scroll/zoom da Home.

### Diagnóstico e alterações no Moku
- 6ae869fdf2cbd610fd7ea27f26d7c6abc452809e: chapterSourceSelection propaga @sourceId quando uma rota antiga/base seleciona uma source row específica por idioma. Teste cobre PT-BR e EN.
- 9364e25f7d7a93a9089f1ef121241968d5b5fd7d: filtro de idioma Installed passa somente variantes realmente correspondentes ao filtro. Antes, bastava um irmão combinar para o cartão inteiro permanecer visível. Shuffle/Revert em Popular e Recent/Latest: ordem original preservada, Revert retorna a ela e páginas carregadas durante o shuffle são incorporadas sem perder a ordem canônica. Helper puro e teste determinístico adicionados.
- ed4ffcb86e667a3333808ce3997b793a1aa62885: seleção de variante centralizada em sourceVariantSelection.ts, usada por SeriesDetail e MediaPreview. Variante explícita vence; rota base seleciona idioma correspondente; rota de biblioteca com mid pode priorizar a source ativa. O rótulo da ficha acompanha a variante realmente consultada. Testes cobrem idioma, source ativa e sufixo explícito.
- O guard Source ... resolved to a different title em series.svelte.ts foi mantido deliberadamente. Ele impede anexar capítulos de outra mídia à obra salva. Não remover nem enfraquecer sem provar a identidade exata da variante. Se Berserk/Source 97 persistir, registrar extension ID, source ID, external ID e media IDs de origem/resolução.
- O cabeçalho do Activity Heatmap compensa zoom pelo --home-zoom-compensation; o texto do ano foi reduzido ao nível do rótulo Activity. A geometria do grid/calendário não foi alterada. A eliminação do scroll em 125% requer teste manual no Windows.

### Diagnóstico e alterações no Tsunagu
- 5df0bcc672dd17f6f63926f550badbcf89871682: AddMediaToFolder consulta a mídia e só chama SetInLibrary se ela ainda não estiver salva; itens existentes deixam de receber UPDATE redundante em added_at. O resolver GraphQL evita iniciar sandbox para obra já enriquecida ou local.
- O primeiro CI desse commit encontrou erro no teste novo: import ausente de database/sql. Corrigido em fdcede825c1f2b32acd29614c472ab6809c40637, incluindo setup do teste com comandos SQLite separados. A falha era de compilação do teste, não do código de produção.
- O fix reduz escrita concorrente desnecessária e remove causa plausível para o wrapper add media ... database is locked. Não prova que todo SQLITE_BUSY esteja resolvido; se persistir, investigar transações concorrentes/WAL e aplicar retry curto, limitado e somente em operações idempotentes após diagnóstico.

### Validação automática
- Moku Desktop Validation run 51924658874, SHA ed4ffcb86e667a3333808ce3997b793a1aa62885: success (diagnósticos Svelte/TypeScript, i18n, testes unitários e build frontend).
- Moku Windows Test Installer run 51924658505, SHA ed4ffcb86e667a3333808ce3997b793a1aa62885: workflow automático de push, em andamento no checkpoint; nenhum pacote verificado nem entregue. Run intermediário 51924280639 foi cancelado após novo push.
- Tsunagu CI push 51924362055 e PR 51924366887, SHA fdcede825c1f2b32acd29614c472ab6809c40637: em andamento no checkpoint; sandbox do push passou, backend ainda em build/vet/test. O PR CI anterior 51924341414 falhou no SHA antigo 5df0bcc exclusivamente pelo import ausente; não usar essa falha como resultado do commit corrigido.
- Baseline Tsunagu e7b7774 permanece com CI push 51915419149 e PR 51915424039 verdes.

### Validação manual pendente
1. No perfil isolado Moku Test, verificar Berserk/Source 97 e a mensagem de identidade. Se continuar, coletar IDs precisos e investigar resolver; a proteção de identidade é obrigatória.
2. Verificar obras PT-BR e EN (incluindo Mangabal e X-Comic): capítulos, etiqueta de source na prévia, etiqueta na ficha e filtro Installed devem apontar para a mesma variante. Testar rota base de biblioteca e sufixo explícito.
3. Em Popular e Recent/Latest, testar Shuffle, carregar mais resultados e Revert; confirmar retorno exato à ordem original.
4. Adicionar à pasta uma obra já salva e uma nova obra; confirmar que não aparece SQLITE_BUSY nem duplicação.
5. Conferir Home em 125%: scrollbar causado pelo cabeçalho do heatmap deve desaparecer sem deformar semanas/células. Scroll da Biblioteca grande permanece inconclusivo porque o usuário relatou carga de CPU em background; retestar ocioso antes de alterar virtualização/overscan.
6. Se erro de pastas ou identidade persistir, exportar Performance JSON v3 e Backend Log juntos, sem misturar conclusões com medições sob carga.

### Próximas prioridades
- Estabilidade, desempenho, cache e consistência de identidade permanecem prioridades máximas.
- Projetar Home Highlights: até 10 itens visíveis e até 5 pins; origens Last read, Latest added, Popular Now (sources selecionáveis), Random, Most read e biblioteca/pasta escolhida. Deduplicar por media ID, pins prevalecem, cachear resultados e não consultar todas as fontes na abertura da Home.
- Planejar ambiência progressiva: Home já usa capa desfocada com scrim. Reaproveitar backdrop no topo/painel do preview e Series Detail, com cor dominante cacheada da capa, contraste e fallback barato. Configuração proposta: Off / Home / Home + Preview / All title pages; padrão Home only. Evitar wallpaper global que prejudique leitura ou performance.
- Highlights e ambiência são propostas para próximo bloco, não fazem parte dos commits acima.

### Integridade
- Alterações exclusivamente nos forks mYagoSec/Moku e mYagoSec/Tsunagu, branch work/windows-desktop.
- main, upstream, dados originais Suwayomi, Moku normal e perfil principal não foram modificados.
- PR #1 do Tsunagu permanece aberto/draft e não foi mesclado.
- Nenhum instalador foi verificado ou entregue nesta rodada.

## 32. Roadmap aprovada: Home Highlights/ambiência, identidade por repositório e Chapters (26/12/2026)

### Ordem oficial de execução
1. **Fechar estabilidade e a experiência Home**: terminar a aceitação dos bugs já relatados (variantes PT-BR/EN, Source 97, foldering/SQLite_BUSY, Installed filter, Shuffle/Revert e scroll/zoom); então implementar Home Highlights, descrição/sinopse e ambiência.
2. **Separação real de repositórios no Moku/Tsunagu**: esta é a etapa estrutural final da experiência de extensões antes de iniciar Chapters. Cada extensão pertence ao repositório de origem e pode coexistir com outra extensão de nome/pacote igual vinda de outro repositório.
3. **Chapters — tradução e upscale**: só iniciar após a identidade por repositório estar implementada, migrada e validada, com obras antigas preservadas.

### Home — escopo aprovado pelo usuário
- Highlights configuráveis por uma engrenagem na própria seção da Home.
- Até 10 destaques visíveis; permitir até 5 pins manuais. Pins têm prioridade e não podem gerar duplicatas.
- Fontes configuráveis: últimas lidas, últimas adicionadas, Popular Now (com seleção individual de fontes/repositórios e ações de ligar todas/desligar todas), aleatórias, mais lidas pelo usuário e uma biblioteca/pasta escolhida.
- Exibir a descrição/sinopse da obra selecionada na Home junto dos dados do destaque. O HeroStage atual já renderiza heroManga.description com Markdown; preservar essa capacidade e garantir que o novo modelo de Highlights não retire a descrição nem a deixe dependente de uma nova consulta bloqueante. Se não houver sinopse, recolher o espaço sem placeholder vazio.
- Configuração da ambiência acessível na Home e também em Settings: Off / Home / Home + Preview / All title pages (nomes finais localizados). Padrão conservador: Home.
- Home Highlights usa IDs canônicos de mídia, deduplicação, cache/TTL e refresh em background. Popular Now deve usar o cache de resultados/browse existente quando possível; não abrir a Home fazendo fan-out para todas as extensões. Configurar sources explícitas; concorrência limitada e stale-while-revalidate; não bloquear o primeiro paint nem o scroll.
- Preservar ambiência atual do Hero: capa existente em cache, blur moderado e scrim. Em Preview e Series Detail, reutilizar backdrop local na área superior, incluir cor dominante da capa com extração/cacheada uma vez por imagem, fallback imediato e contraste. Não aplicar wallpaper ao app inteiro nem decodificar/analisar imagens repetidamente no caminho crítico.
- Destaques devem permitir ativar/desativar ambiência e suas origens sem recriar toda a tela. Respeitar zoom, janela estreita, acessibilidade, navegação por teclado e performance.

### Separação de repositórios — requisito estrutural, ainda não implementado em produção
- Exemplo obrigatório: MangaDex do Repositório A e MangaDex do Repositório B coexistem e são exibidos como duas extensões independentes, cada uma identificada pelo repositório. Instalar/atualizar/desinstalar uma não pode alterar o JAR, estado instalado ou source da outra.
- O mesmo nome visível e até o mesmo package_name podem existir em repositórios diferentes. A identidade de extensão deve ser composta pelo repository identity + package name (e a identidade local da linha); source variants devem ser compostas por repository_key + package_name + source_id. Não usar display name, package_name isolado ou source_id isolado para resolver um dono quando há mais de um candidato.
- A UI Moku deve mostrar o repositório em cartões, filtro e abas de Sources/Extensions, permitir filtrar por repositório e distinguir duplicatas com nomes iguais. Navegação, Search, Preview, capítulos, pin/favorito, install/update/uninstall e associações devem passar a identidade da linha de extensão/repositório, não procurar a primeira extensão com package name igual.
- Diagnóstico confirmado no código de produção em 26/12/2026: extensions ainda deriva de UNIQUE(package_name); UpsertExtension e UpsertSideloadedExtension usam ON CONFLICT(package_name); extensão de outro repositório resulta em no-row/skip no applyRepoIndexForSnapshot; extension_source_variants ainda usa PRIMARY KEY(package_name, source_id). Isto explica por que uma segunda cópia do mesmo pacote não é representada independentemente hoje.
- Base já existente: repositories.repository_key (migration 0041); media_sources.repository_key/repository_name e provenance de extension_source_variants (migration 0042); rotas de instalação por extension row ID; teste repository_archive_composite_test.go simula UNIQUE(repository_id, package_name) e PRIMARY KEY(repository_key, package_name, source_id), mas isso é fixture de teste, não migração de produção. Não declarar separação pronta até a migration real e os fluxos UI/API estarem concluídos.
- A migration futura deverá reconstruir extensions removendo a unicidade global e criando UNIQUE(repository_id, package_name); reconstruir extension_source_variants com identidade composta repository_key + package_name + source_id, incluindo política segura para repository_key NULL/identidade desconhecida; atualizar todas as queries, índices e triggers de relink/removed/default/preferred. Backfill só por ownership comprovável (extension_id e repository_id/repository_key exatos). Linhas ambíguas permanecem sem resolução automática; nunca adivinhar por nome.
- media_sources já guarda repository provenance quando demonstrável. Todos os lookups, attach/sync/reinstall e source variant selection precisam exigir o repositório correto. APIs antigas por package_name podem continuar apenas para compatibilidade enquanto houver um único candidato; com duplicata devem falhar explicitamente como ambiguous, sem fallback silencioso.
- Preservação obrigatória na migração: manter IDs de extensões existentes, runtime_id, installed state, jar_path, versões e dados instalados; manter media IDs, media_sources, source IDs, external IDs, chapters, reading progress, bookmarks, downloads, pastas, tags, gêneros, capas/overrides, links e tracker records. A primeira extensão existente não pode ser transferida/reatribuída ao novo repositório. A cópia nova recebe nova linha/ID/runtime namespace e instalação independente. Não apagar, fundir ou reidentificar obras salvas por mera coincidência de nome/título.
- Se duas sources representam comprovadamente a mesma obra, preservar a mídia canônica e anexar outra media_source por identidade exata. Se a equivalência não for comprovada, manter separadas e oferecer fluxo explícito de link/merge já existente; nunca auto-merge por título.
- Backup/import/export deve preservar repository URL/key/name, extensão proprietária e provenance dos sources; quando o dono não puder ser provado, preservar como unknown/unavailable e oferecer relink manual em vez de vincular à primeira extensão com o mesmo pacote.
- Testes de aceitação obrigatórios: dois repositórios com mesmo package_name e nome exibido; mesmo source_id presente nos dois; install/update/uninstall independentes; sync concorrente sem cruzar owner; archive/delete/re-add de um repositório sem tocar no outro; mídia antiga aponta ao repositório original após migration; source desconhecida continua sem link; import/export de backups não troca dono; capítulos/progresso/folders/bookmarks intactos; Windows x64 build e Performance JSON sem regressão.
- Não iniciar a separação antes de concluir e testar as correções atuais e a Home. Não alterar main/upstream nem fazer migração destrutiva no perfil do usuário. Planejar backup/rollback e executar testes em DBs descartáveis antes da primeira build de teste.

### Chapters — etapa posterior
- Após a separação por repositório estar CI-verde, migrada e aceita manualmente, iniciar a etapa Chapters para tradução e upscale.
- Tradução deve ser opcional, preservar o conteúdo original e permitir comparar/retornar ao original; cachear por capítulo/página, idioma e versão do mecanismo. Não substituir nem sobrescrever páginas/texto original.
- Upscale deve ser opcional, preservar imagem original, cachear resultados por página e parâmetros, executar fora do caminho crítico de navegação e respeitar o hardware disponível. O leitor deve continuar rápido e utilizável sem upscale/tradução.
- O desenho técnico (provedor de tradução, processamento de imagens, cache, controles, privacidade e custo computacional) será pesquisado e definido quando a etapa começar; não adicionar dependências pesadas agora.

### Checkpoint técnico e CI desta roadmap
- Moku code head permanece ed4ffcb86e667a3333808ce3997b793a1aa62885; documentação atualizada em 0e750a77ae387ac592663bab3b720600724cc1b0. Moku Desktop Validation run 51924925669 no commit documental 0e750a7: success.
- Tsunagu code head fdcede825c1f2b32acd29614c472ab6809c40637; documentação atualizada em ed854328086dc0bfc0e798290dc0f002da20c839. Push CI 51924362055 e PR CI 51924366887 no código fdcede8: success; PR CI 51924946574 no commit documental ed85432: success.
- Moku Windows Test Installer run 51924658505 ainda estava em andamento, já havia passado gate do Tsunagu, checkout dos SHAs e validação staged; compilação Tauri/Windows ainda em execução. Não entregar artefato antes de verificar manifesto, conteúdo do ZIP, SHA-256 e SHA dos forks. O workflow foi acionado automaticamente, não é aceitação manual.


## 32. Home Highlights configurável e ambiência — implementação frontend (26/12/2026)

**Implementado no Moku; validação CI integral aprovada. A aceitação visual/interativa no perfil isolado Moku Test continua pendente.**

### Funcionalidades implementadas

- A engrenagem na área do Hero abre **Home highlights**. As preferências são salvas pelo mecanismo de Settings existente e normalizadas ao carregar instalações com preferências antigas; não foi criada migration de banco.
- Limite configurável de 1 a 10 itens visíveis (padrão 10) e até cinco pins manuais (somente títulos presentes na biblioteca). Pins são exibidos primeiro e mantêm a ordem em que foram adicionados.
- Fontes selecionáveis: **Recently read**, **Recently added**, **Popular Now**, **Random titles**, **Most read by you** e **Your library or a folder**. A prioridade de composição é fixa e independe da ordem em que as caixas foram marcadas: pins → últimas lidas → últimas adicionadas → Popular Now → aleatórias → mais lidas → biblioteca/pasta.
- A lista remove repetições por ID e também por chave de título normalizada (Unicode NFKC, caixa, espaços e pontuação). O primeiro item de maior prioridade vence.
- **Popular Now** tem seleção individual de fontes instaladas, busca e ações Select all/Select none. Só as fontes escolhidas são consultadas; conteúdo ANIME é excluído conforme o escopo atual do fork; filtros/ordem de idioma global são reutilizados. As requests são limitadas a três fontes em concorrência; uma fonte com erro não impede o restante.
- Snapshot Popular em memória com TTL de 10 minutos e stale-while-revalidate; cache é escopado pelo conjunto de IDs de fontes, não faz fan-out no mount da Home e é publicado imediatamente quando já existe.
- Rotação automática padrão de 8 segundos, configurável em Off/5/8/10/15/30 segundos. Pausa quando o mouse ou foco de teclado está no Hero e enquanto a janela de configuração está aberta.
- A rotação automática **não** carrega inventários de capítulos de cada título. Capítulos são carregados para o item inicial e quando o usuário navega manualmente entre destaques; isso evita sincronizações sucessivas no background.
- A descrição existente do Hero continua sendo renderizada em Markdown. Quando o item ativo não traz descrição no objeto já disponível, apenas a obra ativa solicita metadados em segundo plano; resultados ausentes/falhas são cacheados durante a sessão para não repetir requests a cada rotação. Não há fan-out de sinopses para os dez itens nem bloqueio do first paint. Sem sinopse, o bloco não ocupa espaço vazio.
- Ambiência com quatro opções: Off / Home / Home + Preview / All title pages; padrão Home. Home preserva capa/blur/scrim. Preview e ficha usam o mesmo componente local de backdrop, sem wallpaper global. A capa é usada da URL já resolvida; uma amostra 16×16 tenta calcular cor dominante em idle time, com cache LRU em memória de até 128 itens e fallback para accent quando decode/CORS/canvas não permite análise.
- A extração de cor não modifica nem reencoda capas; não executa leitura de pixels no primeiro paint. A falha da extração é não-fatal e o backdrop continua funcional com fallback.
- Houveram testes unitários de normalização de settings, limites, prioridade dos pins, feeds, folder, random estável, ordenação por endedAt, dedupe Popular e dedupe cruzada entre feeds, TTL/cache Popular, extração de cor dominante e fallbacks.

### Limitações conhecidas que devem permanecer explícitas

- O histórico carregado pelo cliente atualmente tem limite de 1.000 sessões (HISTORY_LIMIT). **Most read by you** é calculado sobre esse histórico disponível, não representa garantia de agregação vitalícia além das 1.000 sessões carregadas. Uma agregação histórica completa por obra exigiria endpoint/consulta agregada dedicada em etapa futura.
- O cache Popular e de cor dominante é em memória e reinicia junto com o app; não foi adicionado cache persistente em disco.
- A deduplicação por título é uma heurística adicional ao ID; títulos idênticos podem representar edições/obras diferentes. Se uma ocorrência legítima for escondida no uso real, ajustar a regra para usar identidades externas comprovadas, não remover a validação de identidade por completo.
- A configuração está ligada à engrenagem da Home; ainda não existe um painel separado de preferências globais para a ambiência.

### Validação e estado dos forks

- Moku HEAD funcional: 6c635e3b3f69bfdb749443006d03a4c99fc59d9d na branch work/windows-desktop.
- Moku Desktop Validation run 51931907403: **completed/success** — Svelte/TypeScript, checagem de traduções, unit tests e build frontend de produção.
- Moku Windows Test Installer run 51931907390: **em execução** no último checkpoint; gate de CI do Tsunagu, checkout dos SHAs exatos, instalação do Go e instalação do Rust já passaram/estavam em progresso conforme a etapa. Ainda não há artefato validado nem Setup liberado.
- Tsunagu permanece sem alterações funcionais neste marco, HEAD c7cd05bb64cd6e815028b0ad10cfabab22456e5a. O instalador aguarda/usa a CI verde da branch Tsunagu e compila backend/JAR/runtime a partir do fork.
- Sem alterações em main, upstream, bancos do usuário, dados Suwayomi, migration de produção ou perfil Moku normal.

### Próxima validação manual obrigatória

No perfil isolado Moku Test, sem reset/import/export e sem tocar no perfil principal: testar 1/10 itens, cinco pins e persistência após reinício; ativar feeds isoladamente e em combinação; Popular Now com uma fonte, várias, Select all/none e fonte indisponível; prioridade estável/dedupe; item aleatório e pasta selecionada; rotação/pause por hover/teclado/modal; sinopse presente/ausente; os quatro modos de ambiência em Home/Preview/ficha; zoom 125%/150%, contraste, scroll, CPU/RAM e comportamento ao voltar de ficha. Confirmar que rotação automática não aciona carga de capítulos de todos os títulos.

**Não iniciar separação independente de repositórios nem Chapters antes de esta rodada ser aceita manualmente.**


### 32.1. Correção final do cache Popular (26/12/2026)

- A revisão identificou que, se **todas** as fontes selecionadas falhassem numa atualização, a implementação anterior poderia publicar lista vazia e substituir um snapshot stale válido. Foi corrigido: agora a Home só publica/substitui o snapshot quando ao menos uma fonte retorna uma resposta válida. Uma resposta válida com zero resultados continua podendo limpar o snapshot; falha total preserva o último conteúdo.
- A regra está isolada em shouldReplaceHomePopularSnapshot e coberta por teste de contagens 0, negativa e positiva.
- Moku final de código: 26a6740f9fe0a7831e1b4dcb6989f0053ecd63ec. Desktop Validation run 51932415694: completed/success, incluindo Svelte/TypeScript, i18n, testes unitários e build de produção.
- Installer run 51932415662 está em execução, aguardando o CI da revisão documental Tsunagu fe2064673d318224e384143169a84d476c7846b0. Tsunagu sandbox/Gradle já concluiu success; backend build/vet/test/cross-compile ainda está em progresso no último checkpoint.
- A Home permanece sem aceite manual. Não entregar Setup até a execução fechar, conferir manifesto/SHAs e validar a integridade do artefato; não considerar CI como aceite visual.


### 32.2. Setup Windows Moku Test gerado e verificado (26/12/2026)

**O instalador foi concluído, baixado e inspecionado.** Artefato GitHub Actions `17907335218`, workflow run `51932415662`, concluído com success; Moku funcional exato `26a6740f9fe0a7831e1b4dcb6989f0053ecd63ec`.

- Arquivo: `Moku-Test_0.16.0_x64-setup.exe`, 125,030,017 bytes.
- SHA-256 do EXE: `2c7f853578a3bee24ce72b7cf03c1ed2b659d195728226f0196105adf9b39235`. O sidecar `.sha256`, o manifesto e o hash calculado novamente após download coincidem.
- SHA-256 do ZIP de artefato Actions: `fde8585bde19dc2c23c3a6a8ba861feb4b0f29b517ce067b4e69e1e663e3148e`.
- O ZIP contém exatamente três arquivos soltos na raiz: Setup, sidecar SHA e `BUILD-MANIFEST.txt`; sem ZIP interno, wrapper aninhado ou estrutura extra.
- Manifesto vincula Moku `26a6740f9fe0a7831e1b4dcb6989f0053ecd63ec`, Tsunagu `fe2064673d318224e384143169a84d476c7846b0` e CI Tsunagu run `51932269953`.
- Tsunagu CI run `51932269953`: **completed/success** para sandbox/Gradle, backend build/vet/test e cross-compile.
- Build log confirma `pnpm tauri build --target x86_64-pc-windows-msvc`, Cargo release target `x86_64-pc-windows-msvc`, binário app em `target/x86_64-pc-windows-msvc/release/moku.exe` e NSIS `Target: x64`. O EXE externo é um bootstrapper NSIS PE32 (x86-unicode), comportamento normal do stub; a target de instalação e o binário Moku incluído são x64.
- Manifesto confirma `MOKU_TEST_BUILD: 1` e `installer-hooks-test.nsh` sem ações globais de processo/firewall.
- O workflow `51932415662` terminou completed/success; upload foi finalizado. A inspeção pós-download foi concluída; não houve teste runtime nesta máquina Windows/Linux de CI.

**Próximo passo:** o usuário deve instalar este Setup como Moku Test e fazer o teste manual da seção 32, mantendo o perfil Moku normal e dados Suwayomi intocados. O build já está disponível; não criar outro instalador para a mesma revisão sem necessidade.


## Atualização de retomada — revisão de uso: idioma, novels, Home e leitor (26/12/2026)

### SHAs e validação de código
- Moku `work/windows-desktop`: `a7ffffa97503ef8ceac4c69eba10771b3a2cd496`.
- Tsunagu `work/windows-desktop`: `54b613afd2150ff9884a100f6570b64e03a65ff8`.
- Moku Desktop Validation run `51945443445`: completed/success no SHA Moku acima; diagnósticos Svelte/TypeScript, checagem i18n, unit tests e production frontend build passaram.
- Tsunagu CI run `51944639835`: completed/success no SHA Tsunagu acima; backend build/vet/test, cross-compile e sandbox Gradle passaram.
- Moku Windows Test Installer run `51945443433`: ainda em execução no último checkpoint, compilando o sandbox JAR a partir do SHA Tsunagu exato. Nenhum artefato desta revisão foi baixado ou inspecionado ainda; o Setup #36 anterior não contém estas correções.

### Raiz da divergência PT-BR/EN e reparo
- O caminho de migração do Tsunagu podia reencontrar uma fonte legacy já ligada ao mesmo extension row, mas sem `legacy_source_id`. `titles.Store.Attach` só atualizava a identidade quando `extension_id` mudava; como o extension ID já era o mesmo, a variante selecionada não era gravada. A sincronização subsequente caía no `ext.SourceID` preferido (frequentemente inglês), embora a UI exibisse PT-BR.
- `sourceIdentityNeedsUpdate` agora atualiza a identidade também quando a fonte selecionada tem `SourceID > 0` diferente/ausente, tanto para attach na mesma obra quanto em migração/merge de outra obra.
- Novo teste `TestAttachPersistsExplicitLanguageVariantOnLegacySourceRows` cobre os dois cenários e confirma que a fonte é resolvida com o ID PT-BR antes de chapter sync.
- No Moku, `chapterSourceSelection` infere variante em registro legacy só quando há exatamente uma candidata do mesmo extension base, mesmo pacote e idioma. Quando o pacote é multilíngue e a variante inferida é necessária, `chaptersSyncedAt=null` obriga resolver/sincronizar o inventário exato antes de exibir a lista antiga.
- Sem pacote conhecido, com candidatos ambíguos ou com outra procedência, não inferir nem atribuir. Pacote de variante única não dispara refresh repetido; isso também protege novels.

### Novels
- Plugins JS de novels têm legitimamente `sourceId=0`. `ContainsLoadedExtension` agora aceita esse caso somente para `ContentType_NOVEL`; extensões MANGA/ANIME ainda exigem source ID positivo.
- O sandbox informa `NovelPlugin.lang` e `NovelPlugin.name`, em vez de rotular o plugin como `all`. Os testes do sandbox e da validação de source type passaram.

### Home e leitor
- Ambiência ficou restrita a Home: somente Off/On, sem Preview nem páginas de obra.
- Rotação tem indicador visual de progresso; ícones das fontes Popular Now usam componente de extensão com fallback; modal de Home Highlights mantém tamanho fixo e rola por dentro.
- Reader `fitWithinWindow`: limite de renderização via CSS ao tamanho real do viewer, sem reencodar ou modificar o arquivo original.
- Reader `normalizePageSize`: normaliza apenas proporções portrait próximas (até 12% da mediana, mínimo de 3 amostras); páginas landscape/double spreads e outliers ficam intocados.
- Longstrip captura a página de referência antes de mudar placeholder para proporção real e antes/depois da normalização. A âncora usa busca binária pela página sob a linha de leitura, evitando uma varredura O(n) do capítulo a cada carga.

### Estado de aceitação
- O código e CI estão verdes, mas ainda falta teste manual do comportamento real no Windows/Moku Test, especialmente Xcomic PT-BR, MangaBowl PT-BR, novels, scroll longo, rotação/ambiente Home e as duas novas opções do leitor.
- Não declarar a divergência de idioma aceita só pela label PT-BR: confirmar nomes/números dos capítulos e páginas realmente servidos pelo source PT-BR.
- Não iniciar repository isolation nem o roadmap Chapters antes dessa rodada manual. Não alterar perfil Moku normal nem dados do Suwayomi.
