# Moku Test — diagnóstico JSON + Backend Log
**Data:** 21/12/2026  
**Escopo:** diagnóstico apenas; nenhum código, banco ou preferência do usuário foi alterado.

## Arquivos
- JSON de desempenho gerado em 07:18:02 BRT (2026-12-21T10:18:02.969Z): 1.017 requests e 316 falhas (31,1%).
- Backend Log: BACKEND_LOG_INBOX.txt, enviado pelo usuário neste fork. Janela observada: 06:58:01–07:08:54 BRT.
- Os arquivos cobrem a mesma sessão ampla de teste, mas o JSON contém amostras ~10 minutos posteriores ao fim do Backend Log. Não parear requests individuais sem trace IDs comuns.

## JSON — números importantes
- About: 239 falhas em 241 chamadas (99,2%). O Backend Log não contém a operação nem o erro correspondente; causa desconhecida.
- Library: média 195,2 s, máximo 224,9 s, último 172,8 s. Amostra library.load de 172,86 s agrega 79 requests no caminho primário.
- ExtensionLibrary: média 172,7 s. extensions.library_counts agrega 139 requests em 190,974 s. Investigar fan-out/serialização/batching, sem presumir quais requests representam.
- PopularManga: 22 falhas em 297, média 4,08 s, máximo 54,54 s. Search: 37 falhas em 71. Há fontes individuais com amostras de 30–34 s.
- SetInLibrary: 41,6 ms na única amostra; os dados não apontam esta mutation como gargalo primário.

## Backend — evidências confirmadas
- library_sql_perf: consulta fria de 455 títulos em 17,989 s; hydrate_ms=17,041, count_ms=945, id_page_ms=0. Consulta posterior levou 257 ms (hydrate 12 ms). Hidratação fria é um gargalo, mas não explica sozinha requests GraphQL de 150–225 s.
- Há POSTs GraphQL de 63,1 s, 154,5 s e 224,8 s. A captura não identifica a operação de cada POST; HTTP 200 só confirma o transporte.
- SQLite está sob contenção real: BeginTx de sync de capítulos falhou após ~5 s em duas ocasiões; commits observados em 37,810 s (121 summaries) e 18,682 s (352 summaries); ForSources teve commit de 15,783 s; também há SQLITE_BUSY/database is locked na automação. O writer responsável e a contribuição para cada request interativo ainda precisam ser identificados.
- Startup do sandbox/extensões: API ficou pronta em ~3 s. Sandbox levou 65,8 s até Ensure concluir; indexou os 76 arquivos em 37,1 s; lote carregou 76/76 extensões em 33,4 s; persistência de variantes levou 15,4 s; total de startup reportado 114,6 s. Não bloqueou a readiness HTTP até terminar, mas pode disputar CPU/disco.
- BlNovels teve SOURCE_CLOUDFLARE após FlareSolverr Managed não ficar pronto em 45 s; mais tarde houve request de FlareSolverr de 66,7 s.
- Foram registradas falhas concorrentes ao substituir plugin-storage/cookies.json (could not replace). Corrigir persistência/serialização compatível com Windows; provável impacto em cookies/sessões, não evidência de causa do leitor de manga.
- cover_candidate_perf mede downloads de URLs candidatas, em geral bem-sucedidos, com alguns casos ~10,8 s. Não registra título + media ID + URL final nem qual campo forneceu a capa; não prova a origem das capas trocadas.

## Leitor — auditoria estática e hipótese de ordenação
- MediaViewer.svelte monta leitores distintos: NOVEL usa NovelReader, MANGA usa MangaReader. A alteração de normalização de idioma LNReader não modifica diretamente o carregador de páginas do manga; correlação temporal não prova causalidade.
- Moku usa readerChapterList ordenada por sourceOrder; o backend preenche source_order conforme a ordem entregue pela extensão. Em sync.go, chaptersAreNewestFirst é avaliado antes de chapternum.Resolve extrair números do título. Quando todos os números vêm ausentes/zero e não há timestamps utilizáveis, a função aplica a convenção padrão newest first e inverte. Isso é um cenário de risco real para determinadas fontes, mas não prova que a obra testada tenha esse formato.
- Criar testes para número ausente/zero com título numerado; timestamps ausentes ou iguais; ordenação mista; capítulos especiais; fonte que já entrega ordem ascendente.
- ContentHandler valida que chapter pertence ao mediaId antes de servir páginas. O log não registra a sequência de IDs e page numbers das rotas /content; adicionar diagnóstico com mediaId, chapterId, sourceId, sourceOrder, capítulo ativo/lista adjacente e pageNumber, sem gravar conteúdo ou credenciais.

## Capas — preservar dados
- O código atual resolve a imagem pela preferência coverUrl (override) ou pela capa própria da obra. O proxy Tsunagu prioriza cache local e depois override, cover_path e metadata.
- Não limpar nem sobrescrever cover_override, cover_path, cover_local_path, preferências ou metadados para tentar corrigir. Instrumentar a origem exata (campo/ID/URL) e identificar cada associação título↔capa primeiro.
- O CoverPicker atual não oferece busca global por outra obra; essa melhoria continua pendente e deve aplicar somente a imagem como override, sem migrar identidade, fonte ou capítulos.

## Próximas tarefas
1. P0: rastrear identidade/ordem de capítulos e corrigir o leitor com testes de abertura do capítulo 1, avanço/retorno, long-strip, double-page e cancelamento de loads.
2. P0: perfilar About, Library e ExtensionLibrary por operação/campo/DataLoader; reduzir fan-out com batching/cache e concorrência limitada.
3. P0: identificar writers SQLite e reduzir contenção sem alterar pragmas/pool/dados por suposição.
4. P0: mapear a origem das capas erradas sem tocar nos overrides/dados existentes.
5. P1: melhorar Popular progressivo e isolar fontes lentas; corrigir FlareSolverr e persistência concorrente de cookies.
6. P1: concluir UX da membership/pastas e adicionar pesquisa global ao CoverPicker.
7. Sem novo Setup até fechar e validar os P0 com métricas equivalentes.

**Estado desta rodada:** diagnóstico feito; nenhum código, dado do usuário ou instalador foi alterado. Nenhum teste novo ou CI novo foi iniciado.


## Continuidade técnica — correções após o diagnóstico

### Moku — identificação das operações GraphQL
- Commit Moku `79a190ec44c1212f10f3b25803f1177367a0a5ab`: o cliente já extraía o nome da operação para as métricas locais, mas enviava o POST GraphQL sem o campo `operationName`. O gqlgen recebe `OperationName` pelo envelope HTTP; sem ele, o profiler do Tsunagu não conseguia classificar a chamada e os registros `graphql_operation_perf`/`graphql_field_perf` não eram emitidos para operações nomeadas.
- O cliente agora envia `operationName` somente para operações nomeadas; consultas anônimas continuam sem esse campo. Testes cobrem os dois casos.
- Moku CI run `50784928739`: **completed/success** (checagem frontend, testes e build estático).
- Isso corrige a instrumentação; não prova nem corrige a causa funcional das 239 falhas de `About`. A próxima captura deve mostrar o erro do resolver/campo.

### Tsunagu — inventário de capítulos
- Commit `27257f2314ff73f287cb136d1be582cb4d47516d`: números são resolvidos a partir dos títulos antes de inferir se a extensão entregou a lista do mais recente para o mais antigo. Testes cobrem listas com números ausentes, ordem ascendente/descendente, decimais e números explícitos autoritativos.
- Commit `18f052346dd1b12c0d11b2959edbaea23efb6a74`: parser reconhece prefixos PT-BR `Capítulo`, `Capitulo`, `Cap.`, `Episódio`, `Episodio` e `Ep.`; números fornecidos pela extensão continuam prioritários.
- Tsunagu CI push `50784677400` e PR `50784686391`: **completed/success** (backend build/vet/test, cross-compile e Gradle).

### Tsunagu — contenção de escrita durante Moku Sync
- Commit `8de14d23a7b2120b5949577d3269487825ae803f`: compaction passou de uma transação única para lotes de 64 tombstones, liberando o lock entre lotes.
- Commit `0e72fdaf0382d8f5676918461215b57a3feaa52c`: pagina a leitura dos tombstones por cursor `(origin, seq)` e `ORDER BY origin, seq LIMIT 64`, evitando reiniciar a varredura desde o início a cada lote. Testes cobrem três lotes e o loop público.
- CI push/PR de `8de14d2`: **completed/success** (backend build/vet/test, cross-compile e Gradle).
- CI push/PR de `0e72fdaf`: **completed/success**. A melhoria limita o tempo de cada transação e dá oportunidade a gravações interativas entre lotes; ainda precisa de medição integrada no Windows para provar redução de espera e ausência de `SQLITE_BUSY`.

### Tsunagu — proveniência das capas
- Commit `18dba8513966de7a3231cc82ef9e08e14fb134a0`: adiciona `cover_source_perf` para registrar, sem URL ou título, a origem efetivamente servida (`cover_local_path`, `cover_override`, `media.cover_path`, `metadata.cover_url` ou cache da capa original), status e duração. O ID é o ID técnico já usado pelos logs anteriores.
- Adiciona teste para garantir que a linha de diagnóstico identifica a origem sem expor URL.
- CI push `50785520197` e PR `50785528148`: **completed/success**. Em ambos, backend build/vet/test, cross-compile e sandbox Gradle concluíram sem falhas.

### Limites e segurança do trabalho
- Nenhuma preferência de capa, override, URL armazenada, banco do usuário, biblioteca do Suwayomi ou dado de leitura foi apagado, reescrito ou migrado.
- Não foi gerado Setup de release/produção. Um candidato isolado Moku Test com pin anterior de Tsunagu (`18dba85`) foi construído, mas descartado como candidato final após a melhoria de `About`; não foi entregue para teste.
- A causa raiz das capas trocadas e de todos os relatos do leitor ainda requer captura integrada pós-correção. O parser/ordenação e a contenção de compaction foram corrigidos em código, mas o runtime do usuário ainda não foi validado.

### Tsunagu — About sem acesso SQLite desnecessário
- Commit `3278274e13de13a6c6cec39cd218ed0677707bbd`: `Query.About` só lê/cria `instance_id` quando o cliente seleciona `instanceId`. O Moku pede apenas `name`, `version` e `buildTime`; portanto, essa operação deixa de fazer uma leitura/gravação SQLite desnecessária. A detecção usa `graphql.FieldRequested`, compatível com fragmentos e `@skip/@include`.
- Testes: About sem `instanceId` funciona sem DB inicializado; seleção explícita continua criando/preservando o ID de 32 caracteres; chamada sem contexto GraphQL não tenta acessar SQLite.
- Tsunagu CI push `50789737956`: **completed/success** (backend build/vet/test, cross-compile Windows/macOS/Linux x64/ARM64 e Gradle).
- A hipótese de que essa dependência SQLite contribuiu para as 239/241 falhas anteriores é plausível e foi removida no código; só uma captura integrada pode confirmar se eliminou as falhas em runtime.

### Moku Test — build integrada com a versão validada
- Commit Moku `835447cbdadeed19185db3f5047e2cbe8763b512` atualiza `.github/workflows/windows-test-build.yml` para fixar Tsunagu em `3278274e13de13a6c6cec39cd218ed0677707bbd`.
- Moku Desktop Validation run `50790833252`: **completed/success** (diagnósticos, traduções, testes e build frontend).
- Windows Test Installer run `50790832989`: **completed/success**. Compilou o Tsunagu `3278274`, o sandbox JAR do mesmo checkout, validou SHA-256 do runtime Java e concluiu o Tauri/NSIS.
- Artifact ID `17433647720`, `Moku-Test-Windows-x64-835447cbdadeed19185db3f5047e2cbe8763b512`; ZIP íntegro (um único arquivo, sem ZIP aninhado). Instalador extraído: `Moku Test_0.16.0_x64-setup.exe`, 124,937,764 bytes, SHA-256 `9827ea17abd9bc841ac16ea7d85102d6b71557905eac11722f80a177690efa7b`; assinatura PE/MZ validada.
- O arquivo foi publicado como candidato de teste, não release de produção. A execução integrada com biblioteca copiada ainda depende de teste manual no Windows.
- O build usa o identificador separado `io.github.MokuProject.Moku.Test` e aceita `TSUNAGU_DATA_DIR` para apontar exclusivamente para uma cópia offline do diretório de dados.
- Nenhum dado/perfil do usuário foi aberto ou alterado durante CI/build. Teste integrado em Windows com cópia isolada ainda pendente.
- Helper local preparado: `Preparar-Moku-Test-Isolado.ps1` (PowerShell 5.1, SHA-256 `1a28d3e67fb3ad7147d9180243d44184d544b7431341f7f0ae599695a884564d`). Ele copia `%APPDATA%\\Tsunagu` uma única vez para `%APPDATA%\\Tsunagu-MokuTest-3278274`, recusa cópia enquanto Moku/Tsunagu estiverem ativos, cria atalho que sempre define `TSUNAGU_DATA_DIR` e reusa o diretório isolado em aberturas seguintes. O script ainda não foi executado na máquina do usuário.

## Moku Test — retorno manual e próxima otimização de carregamento (21/12/2026)

### Retorno do teste isolado do usuário
- A Biblioteca abriu normalmente e, nesta sessão, as capas estavam associadas às obras corretas. Isso indica que a regressão visual anterior não foi reproduzida neste teste; não prova ainda que todos os casos estejam resolvidos.
- O usuário conseguiu abrir capítulos e ler normalmente nas obras testadas. Uma obra específica apresentou lentidão, mas o problema não se repetiu ao abrir outras. Classificação atual: leitor sem falha reproduzível nesta sessão; manter sob observação, sem declarar validação completa.
- O Popular Now permaneceu lento e irregular: a tela foi preenchida gradualmente; após esperar, só a primeira fileira e parte da segunda estavam carregadas, com a terceira ainda ausente. O usuário também relatou demora ao abrir a prévia/detalhes sem entrar na página completa da obra.
- O usuário não prioriza novos ajustes de Novel: o funcionamento anterior já era suficiente para ele. Foco de desempenho permanece manga, manhwa, HQ e comics.
- Este retorno foi verbal; não veio acompanhado de Session Performance JSON nem Backend Log da mesma execução. Portanto, não há medição numérica nova nem correlação por request.

### Alterações de desempenho incorporadas no Moku
- Commit `c3340c4d7c412eaa2808b4fa4ac986625a627d75`: o Popular deixa de publicar apenas um card por fonte concluída durante o fan-out. Agora publica um preview limitado a até seis itens por fonte, intercalados, conforme cada resposta chega. O pool continua limitado a quatro requisições simultâneas; cursores, checkpoints, deduplicação, cancelamento e paginação permanecem.
- O teste `popularPagination.test.ts` foi atualizado para verificar a publicação de até seis cards por fonte e impedir que uma fonte isolada publique mais do que esse limite antes das demais.
- `MediaPreview.svelte` inicia a leitura do inventário de capítulos já armazenado localmente em paralelo com a consulta de metadados. A atualização remota dos capítulos continua aguardando o timestamp autoritativo retornado pelos metadados; a alteração não força uma sincronização remota prematura.
- Moku Desktop Validation run `50807753500`: **completed/success**. Svelte/TypeScript diagnostics, checagem de traduções, testes unitários e build de produção passaram.
- Essas alterações ainda não foram medidas no Windows do usuário; CI verde valida compilação/testes, não comprova ganho perceptível em runtime. Nenhum novo Setup foi gerado neste registro.

### Próxima validação
- O próximo Moku Test deve medir se as primeiras fileiras do Popular aparecem mais cedo e se a prévia mostra capítulos armazenados sem esperar a consulta completa de metadados.
- Comparar a abertura de uma obra da Biblioteca e uma do Popular; registrar a duração de `preview.metadata`, o carregamento de capítulos, `browse.popular.first_cover` e a conclusão da primeira página. Capturar Backend Log e Session Performance JSON da mesma sessão.
- Continuar observando a integridade das capas e a leitura, mas não limpar cache, modificar overrides, relinkar obras ou apagar dados para tentar acelerar o teste.

## Moku Test — ficha rápida com snapshot da Biblioteca (21/12/2026)

- Moku commit `ad11ed041fea3336b63e0e6a24201afeef13b580`: o adapter da Biblioteca também solicita `author` e `artist` junto dos demais campos simples da obra.
- `MediaPreview.svelte` agora procura um snapshot já carregado em `libraryState.items`. Quando a obra salva já tem `description` no snapshot, a prévia usa esses dados em memória e não repete a consulta completa `loadSeriesMetadata`/Query.Media só para exibir a ficha rápida. A leitura local dos capítulos continua independente; se estiver vazia, a política `if-empty` pode sincronizar depois.
- Obras que ainda não estão na Biblioteca continuam usando a consulta detalhada normal. A alteração não muda a navegação para a página completa da obra nem o fluxo de metadados de outros ecrãs.
- Moku Desktop Validation run `50809071445`: **completed/success**; Svelte/TypeScript, traduções, testes unitários e build de produção passaram.
- A melhoria ainda precisa de teste manual: comparar a ficha aberta a partir da Biblioteca com uma ficha de obra ainda não salva, e verificar se autor/artista/descrição continuam corretos. Não há medição runtime no Windows nem novo Setup distribuído neste registro.

## Moku Test — instalador com otimizações de Popular e prévia (21/12/2026)

- Moku code included in candidate: commits `c3340c4d7c412eaa2808b4fa4ac986625a627d75` (Popular progressive preview and concurrent local chapter inventory), `ad11ed041fea3336b63e0e6a24201afeef13b580` (Library quick-preview snapshot), and workflow/documentation tip `c36e3653981a843b0faabdbb3055d770efaa897c`.
- Moku Desktop Validation run `50809569826`: **completed/success**. Windows Test Installer run `50809569788`: **completed/success**. The installer workflow compiled the pinned Tsunagu fork revision `3278274e13de13a6c6cec39cd218ed0677707bbd`, built its sandbox JAR, downloaded and validated the Java runtime, built Tauri/NSIS, and uploaded the installer successfully.
- Artifact ID `17442606197`, name `Moku-Test-Windows-x64-c36e3653981a843b0faabdbb3055d770efaa897c`, ZIP size 124,674,816 bytes. ZIP integrity check passed and it contains exactly one installer: `Moku Test_0.16.0_x64-setup.exe` (124,938,917 bytes). Extracted Setup SHA-256: `1b1b1bd8311269c1342c6644eb5eb57552e3ae1e2c0db99382e5a5cd8addf031`. Artifact ZIP SHA-256: `0aa1b667be473cc2b27e40e0fb7c95c5afdadd8addc292785e54950dc44715e3`. The executable's MZ/PE signatures were checked.
- This is an isolated Moku Test candidate, not a production release. No user profile/database was accessed during CI. Runtime speed improvements and the current cover/reader behavior still require the user's Windows test with the isolated data directory; do not mark them resolved from CI alone.


## Atualização de continuidade — retorno do usuário e melhorias posteriores (21/12/2026)

- No teste manual do candidato `c36e365`, o usuário informou que a Biblioteca abriu normalmente, as capas estavam corretas e conseguiu ler capítulos nas obras testadas. Um título isolado foi lento. Leitor e capas ficam como **não reproduzidos nessa sessão / monitorar**, sem declarar resolução geral.
- O problema que continuou perceptível foi o Popular: carregou a primeira fileira e parte da segunda, mas a terceira continuou ausente após espera. Não houve novo JSON nem Backend Log, então não há medição pós-correção.
- Moku recebeu os commits `87f93c6`/`a57c980` (migração via busca global e exclusão da fonte ativa), `8e0986f` (membership/pastas), `dac5796` (pesquisa global de capas, somente override), `c8cee36` (activity heatmap/feed) e `ed892d6` (relatório de saúde/feedback de pesquisa). Os validations `50824810097` até `50828646634` concluíram success.
- Nova inspeção identificou que `Search.svelte` marcava os primeiros 50 Popular cards com prioridade positiva, e `Thumbnail.svelte` traduz qualquer valor positivo para `fetchpriority=high`. Isso pode fazer muitas capas disputarem prioridade alta. Moku `d63c4868` limita prioridade alta às primeiras oito capas via helper testável; `ffa95cf8` adiciona testes; `7b61ea51` usa o helper na grade. É uma otimização de prioridade de requisição, não uma redução do número de downloads; precisa de comparação de runtime.
- Tsunagu `57f6e050` corrige contagem total para contar todos os registros de capítulo e mantém a lógica de unread agrupada por número; teste de DB adicionado/atualizado. Push e PR CI `50825052126`/`50825065639` terminaram success.
- Moku workflow de teste isolado agora fixa Tsunagu em `57f6e050` (`dff04b62`). Windows Test Installer run `50829998901` estava in_progress na última checagem; confirmar a conclusão, os steps e o conteúdo do artifact antes de qualquer entrega.
- Sem novo Setup entregue nesta atualização. Não apagar nem alterar `cover_override`, `cover_path`, `cover_local_path`, URLs persistidas, biblioteca ou dados de progresso. Continuar pedindo um JSON de Performance e Backend Log da mesma sessão somente quando o usuário fizer novo teste integrado.

## Popular — ajuste adicional de justiça entre lotes (21/12/2026)

- `Search.svelte` organizava fontes em lotes de 20 e terminava até três páginas de cada lote antes de avançar. Isso criava uma barreira: respostas lentas dentro das primeiras 20 podiam atrasar a entrada de fontes subsequentes, apesar da publicação progressiva dos resultados.
- Moku `1c2af268` define `POPULAR_SOURCE_BATCH_SIZE=8`; `ab1e6960` consome a política em `Search.svelte`; `ee720c7a` acrescenta teste. Mantém quatro workers e todos os checkpoints/páginas por fonte. Não aborta fontes lentas nem altera dados/cache.
- Moku Desktop Validation run `50831463763` no HEAD `ee720c7a` estava in_progress; validar resultados completos antes de declarar verde.
- Windows Test Installer run `50829998901` (Moku `dff04b62`, Tsunagu pin `57f6e05`) avançou para `Build isolated Windows desktop app`, mas continuava in_progress e sem artifact na consulta. Este candidato não incorpora o novo lote de oito fontes.
- Tsunagu CI run `50830349838`: sandbox success; backend build/vet/test concluídos e cross-compile em execução. A PR #1 segue aberta como draft.
- Próximo teste: comparar o Popular com pool equivalente em cache frio/quente, registrar primeira resposta/cartão/capa e as primeiras três fileiras, além de identificar fontes lentas. Não declarar melhoria sem o JSON de desempenho e Backend Log da mesma sessão.

## Migração — inventário de capítulos limitado aos candidatos visíveis (21/12/2026)

- `99126966`: adiciona `eager` a `ChapterCompleteness`; no modo migração, `IntersectionObserver` agenda inventário de capítulos apenas nos cards próximos ao viewport, com prioridade background. O serviço `loadChapterInventory` já limita background a uma tarefa concorrente, mantém limite total de três e compartilha cache de 15 min.
- `2101ee8d`: foco em card com inventário background em fila inscreve um consumidor interativo da mesma chave para promover a tarefa, sem duplicar a consulta.
- CI Moku `50831750258` falhou com `Expected 2 arguments, but got 1` porque o markup não passava `eager` à action. Corrigido em `4039d33c` com `use:observeUserInterest={eager}`; Validation `50831934597` passou integralmente.
- `d50aa8ea` adiciona atualização da IntersectionObserver quando o argumento `eager` muda sem remontar o componente e permite promoção após hover sustentado. `03aa538f` adiciona teste de compartilhamento/promoção da mesma chave, garantindo um único fetch.
- Moku Validation `50832319201` no HEAD `03aa538f` estava queued/in_progress na última consulta. Não classificar como verde até todos os steps.
- Ainda precisa de teste manual no fluxo de migração: contar capítulos dos cards à medida que entram no viewport, promover por foco/hover, verificar que cards fora da tela não geram fan-out e que a migração mantém obra/fonte/capítulos originais.

## Atualização de CI — assinatura da action e build #27 (21/12/2026)

- Moku run `50832319201` (#612) falhou em TypeScript porque o retorno `update` da Svelte Action recebia indevidamente dois argumentos. `3002a262` retirou o parâmetro DOM e alinhou a assinatura `update(nextLoadVisibleCard: boolean)`.
- Run Moku `50832641894` (#613) foi cancelado antes dos testes por novo push. Não tratar como falha.
- Moku commit `38909d13` alterou apenas o comentário do workflow Windows para gerar nova execução integrada. Run #614 `50832681540` estava in_progress (setup); Windows Test Installer #27 `50832681517` estava in_progress (checkout Tsunagu); sem resultado/artifact na última consulta.
- Windows Test Installer #26 `50829998901` estava sem artifact e apontado a Moku `dff04b62`; não contém o Popular batch-size 8 nem inventário de capítulos para migração. O candidato atual é #27.
- Tsunagu CI #648 `50830349838` está concluído success nos dois jobs: backend build/vet/test/cross-compile e sandbox Gradle.
- O build #27 fixa o código Tsunagu em `57f6e050`; o Tsunagu HEAD posterior `c706e505` contém apenas atualização documental e a PR #1 continua aberta draft.

## Fechamento CI de código — Moku #614 (21/12/2026)

- Moku run `50832681540` (#614), commit `38909d13`: **completed/success**. Svelte/TypeScript diagnostics, interface translations, unit tests e production frontend build passaram (13/13 steps no job).
- Moku Windows Test Installer `50832681517` (#27) ainda estava in_progress, na etapa Install Rust, sem artifact na última consulta. Build usa Moku commit `38909d13` e Tsunagu pin `57f6e050`.
- Tsunagu CI #648 `50830349838` terminou success em backend e sandbox.
- Próximo passo: concluir build #27, verificar artifact e testar o instalador no diretório Moku Test isolado. Não inferir resultado de runtime a partir do CI.

## Build isolada Moku Test #27 concluída — artefato verificado (21/12/2026)

- Run `50832681517` (#27): **success**. Logs confirmam checkout exato do Moku `38909d13b0d89e1dce07686ec43cfdfc52394358` e Tsunagu `57f6e05042b8346fa93722be6f236acc7b9caf80`; a workflow compilou backend, sandbox e aplicativo desktop Windows, e publicou o artifact.
- Artifact `17452766627`: `Moku-Test-Windows-x64-38909d13b0d89e1dce07686ec43cfdfc52394358`; ZIP 124679127 bytes; SHA-256 `5d111fa437642a900ec5d931e0be2fa86f9b9dea416989b8ae0edcea2a2eaedf`.
- ZIP íntegro: exatamente um Setup `Moku Test_0.16.0_x64-setup.exe`, 124943220 bytes; SHA-256 do executável `21507cb9b3157b1c6164293059039b49ef1f326de57cf249ce6cfb67fc4e1cf0`. A workflow define target `x86_64-pc-windows-msvc`; o arquivo foi reconhecido como Windows GUI/NSIS. Authenticode não verificado. Retenção do artifact: até 04/01/2027.
- Moku Validation #614: success; diagnostics Svelte/TypeScript, traduções, unit tests e frontend production build. Tsunagu CI #648: success em backend e sandbox.
- No momento desta conferência, o compare do candidato de código Moku `38909d13` até o branch mostrou nove commits, com alterações restritas aos três arquivos documentais Moku (`PROJECT_CONTEXT.md`, `MOKU_TEST_DIAGNOSTICS_2026-12-21.md`, `USER_FEEDBACK_AND_REMEDIATION_PLAN.md`); o compare do pin de código Tsunagu `57f6e050` mostrou oito commits, restritos aos dois arquivos documentais Tsunagu (`PROJECT_CONTEXT.md` e `MOKU_TEST_DIAGNOSTICS_2026-12-21.md`). Nenhum código funcional posterior diverge do candidato #27. Os `PROJECT_CONTEXT.md` seguem idênticos byte a byte.
- Aviso não bloqueante do runner: actions que declaram Node.js 20 foram executadas sob Node.js 24. Não bloqueou a build.

### Teste de runtime pendente
- Instalar como Moku Test, em diretório/perfil dedicado, sem tocar na base principal.
- Popular: primeira resposta/card/capa, três fileiras, cache frio/quente e fontes lentas.
- Migração: só inventariar candidatos visíveis/próximos; hover/foco promovem a tarefa sem fetch duplicado; confirmar mídia, fonte, capítulos, progresso, histórico e biblioteca preservados.
- Regressão: Biblioteca, capas, leitor e abertura de capítulos.
- Anexar Session Performance JSON e Backend Log da mesma sessão. Não declarar ganho/resolução apenas por CI.


### Segurança do perfil isolado — condições do teste
- O build usa identificador Tauri separado `io.github.MokuProject.Moku.Test`; `MOKU_TEST_BUILD` direciona os dados/backend Tsunagu para a pasta de configuração própria do app. O armazenamento Moku também utiliza o app data dir do identificador. Isso não compartilha a raiz de perfil da instalação normal.
- Ainda não há coexistência simultânea: `src-tauri/src/lib.rs` compartilha IPC `127.0.0.1:47823` e handshake `MOKU:1` entre os builds; o backend também possui portas locais padrão. Não iniciar Moku e Moku Test ao mesmo tempo.
- O hook NSIS atual usa `taskkill /F` para `Moku.exe` e `tsunagu.exe` por nome. Antes de instalar/atualizar/desinstalar Moku Test, fechar graciosamente o Moku normal pela bandeja e confirmar que os dois processos terminaram; não manter operações de escrita ativas. Fechar Moku Test antes de retornar à instalação normal.

## Política de continuidade — blocos maiores e validação manual agregada (21/12/2026)

- Preferência do usuário: não fazer pequenas rodadas de teste manual nem criar Setup por correções isoladas. Agrupar correções funcionais relacionadas em marcos maiores; CI de código continua normalmente, mas Windows Test Installer só após avanço substancial, conjunto de regressões e CI integral verde.
- O candidato #27 está concluído e inspecionado, mas não deve ser enviado como tarefa de teste imediato. É uma referência de build; não gerar novo Setup neste estágio.
- Próximo marco recomendado: auditoria/correção em conjunto das regressões P0 de leitor e identidade/proveniência de capas, com proteção de ID/ordem/overrides e testes de regressão. Depois reunir Popular/ficha e migração em bloco coerente antes de nova instalação de teste.
- Coletar Session Performance JSON e Backend Log juntos na rodada final integrada, se necessários para explicar Popular/ficha; não pedir arquivos para cada commit.
- Último teste real permanece c36e365: biblioteca/capas/leitura funcionaram nos títulos testados; um título lento isolado; Popular ainda incompleto. Não generalizar nem declarar regressões antigas universalmente resolvidas.
- Manter PROJECT_CONTEXT.md e este diagnóstico byte a byte idênticos entre Moku e Tsunagu. Preservar perfil original, cover_override, cover_path, cover_local_path, URLs, identidade e progresso.
## Bloco funcional integrado — leitor, seek e cache/proveniência de capas (21/12/2026)

### Moku
- A auditoria confirmou que ReaderState.activeChapterList já é alias da lista de fonte; o sort visual da Biblioteca não foi confirmado como causa do salto de capítulo.
- 485977b8: long-strip usa loader partilhado getPagesForChapter (inclui PDF), cancela append stale e revalida mídia/capítulo/último chunk/próximo capítulo antes de anexar.
- cf6d60f6: pointer seek é descartado quando capítulo/layout/inventário muda durante o arraste. O click nativo permanece consumido. Testes de regressão adicionados.
- Moku Validation #618 (50869344199) e #619 (50870716073) terminaram success.

### Tsunagu
- eaf044ce: lock por media ID e CAS do snapshot da capa antes de persistir cover_local_path; alteração do source cover invalida cache do proxy sem tocar override.
- CI #650 (50867608310) encontrou placeholder mismatch em UpdateSourcelessMedia; corrigido em 4dea428f com query fonte e código gerado alinhados. CI push #652 terminou success.
- 2b49df85: renova cover_path metadata somente quando o path anterior era vazio/metadata; invalida apenas arquivo descartável padrão do proxy. Preserva arquivo importado moku-*, capa explícita de fonte e override do usuário.
- PR CI #655 (50869158269) e push CI #654 (50869148812) terminaram success no head 2b49df8, incluindo backend/cross-compile e sandbox.

### Setup integrado #28
- Workflow Moku commit 810df29f0a189afd58abb07eafbc1870f164a641 atualiza o pin Tsunagu para 2b49df858754d14a38e9929ca5cd04e9eaa09d40.
- Windows Installer #28 (50870716123): checkouts Moku/Tsunagu, toolchains Go/Rust/Node/pnpm, dependências frontend, compilação Go Tsunagu, Java 21, Gradle, sandbox JAR e validação do runtime Java terminaram success. Build isolated Windows desktop app ainda estava in progress no checkpoint; nenhum artifact publicado.
- Moku Validation #619 terminou success. O Moku funcional do candidato é cf6d60f; o pin Tsunagu é 2b49df8. Confirmar SHAs nos logs após o build terminar.
- Ainda não houve teste manual/runtime do candidato. Não declarar ganho de velocidade só por CI.

## Windows Test Installer #28 — resultado final e inspeção do pacote (21/12/2026)

- Run `50870716123` terminou **completed/success**; job `Build isolated Moku Test installer` concluiu todos os passos de build e upload.
- Logs confirmam checkout Moku `810df29f0a189afd58abb07eafbc1870f164a641`, código funcional Moku `cf6d60f6fa3a2587f6b617ecace6433f65138837`, e Tsunagu fixado em `2b49df858754d14a38e9929ca5cd04e9eaa09d40`.
- Tauri recebeu target `x86_64-pc-windows-msvc`; produziu `Moku Test_0.16.0_x64-setup.exe`.
- Artifact ID `17469306566`; nome `Moku-Test-Windows-x64-810df29f0a189afd58abb07eafbc1870f164a641`; ZIP com `124679991` bytes; SHA-256 do ZIP `7a7947c0d24f53d33cc763cdbfb7050f3970f77d73980f4060970b5e214cb54f`. Retenção até 04/01/2027 18:50 UTC.
- O ZIP baixado foi validado: contém somente `Moku Test_0.16.0_x64-setup.exe`, com `124944086` bytes; SHA-256 do executável `9c2572d57476598d488528533b874025986b1a64ff12faf1c02e652ff60f9837`. Nenhum arquivo interno/ZIP adicional.
- O Tauri build target é x86_64. O stub do instalador NSIS é PE32/i386; não inferir a arquitetura do aplicativo pelo cabeçalho do Setup. Assinatura Authenticode não verificada.
- Warning NSIS 6040: `LangString "choowHowToInstall"` ausente na tabela de idioma English; build prosseguiu com sucesso. Também houve avisos não bloqueantes de depreciação de setup-java v4 e actions que declaram Node.js 20 (executadas em Node.js 24).
- Moku Validation #619 (run `50870716073`) terminou success: diagnósticos Svelte/TypeScript, traduções, unit tests e build de produção do frontend.
- **Não houve teste de runtime Windows nesta etapa.** O sucesso comprova compilação/empacotamento, não instalação correta, ganho de performance ou ausência de regressões em execução.
- Manter rodada manual agregada, sem testes por commit: Popular/fontes lentas; migração/inventário e preservação; Biblioteca/navegação; leitor single/double/long-strip/PDF e seek; proveniência de capas/overrides.
- Moku Test usa diretório de dados separado, mas não pode coexistir com Moku normal devido IPC `47823`, handshake `MOKU:1` e portas locais partilhadas. Fechar graciosamente Moku/tsunagu antes de acionar o Setup; o hook NSIS termina processos genéricos por nome.
- PR Tsunagu #1 permanece aberta/draft e não deve ser mergeada.


## Feedback manual integrado — Moku Test #28 (21/12/2026)

### Resultados positivos relatados
- Capas agora carregam significativamente mais rápido; manter essa melhoria e continuar otimizando sem enfraquecer proveniência/cache.
- Primeiros resultados/capas do Popular Right Now e capítulos da busca global também aparentam carregar mais rápido.
- UI de migração foi elogiada (Pro badge, scrollbar, capítulos, In Library/remover), mas nenhuma migração real foi executada.
- Não houve confirmação de execução funcional de login Blackout/Discord ou de solver para cada fonte.

### Regressões observadas em runtime
- ActivityHeatmap/Home continua minúsculo e desalinhado. Código da regressão: commit `c8cee365`, altura fixa de 152 px no painel, 52 colunas com células 6–10 px e legenda Less–More suscetível a compressão. Corrigir sem repor espaços verticais desnecessários.
- Recent Activity mantém miniatura antiga mesmo quando a capa já atualizou corretamente na ficha e Biblioteca. Possível URL de thumbnail congelada no histórico; ainda sem causa confirmada.
- Seek não está resolvido: em obra com 36 capítulos, alvo 13 levou a 30/21 antes de chegar ao 13 após várias tentativas; clicar perto de 28 chegou a avançar ao capítulo seguinte. `cf6d60f6` não fecha o bug.
- Long-strip apresenta áreas pretas temporárias no fim/inferior da rolagem contínua. Avaliar prefetch/decode ahead e placeholder estável.
- Popular ao voltar da ficha refaz carregamentos, altera a ordem e troca cards. Manter snapshot, scroll e ordem durante a navegação; atualização/rotação somente em nova visita/refresh intencional. Remover Shuffle manual se presente.
- Detalhe vindo do Popular demora em metadata/capítulos e estado “Checking for missing chapters”. Scan deve ser background e não bloquear o conteúdo inicial. Page count solicitado não aparece.
- Busca Global rola com pequeno lag; usuário observou ~1 GB+ RAM e CPU crescendo/picando conforme desce a lista e depois reduzindo. Não há evidência suficiente para chamar de leak; medir retenção de cards, imagens decodificadas, fetch e render.
- Migração volta ao topo ao retornar de uma ficha; restaurar scroll/seleção.
- Installed Extensions só revela contagem de obras depois de abrir uma extensão; preencher via consulta local agregada na primeira renderização.
- Usuário viu extensões que acreditava ter removido reaparecerem após uso do backup; auditar a diferença entre catálogo/repositório/backup/instalado e impedir reinstalação silenciosa.
- Menu New Folder mostra dois sinais “+”; menu contextual limita as pastas com “More folders N”. Mostrar todas, mantendo Remove da pasta atual no topo e ordem configurada; um só sinal +.

### Fontes — mensagens reportadas (revalidar, não desinstalar por uma única falha)
- Behind Cloudflare: Kagane, Saga, Oni Saga, Rage Comics.
- Source unreachable: Argus Scan, BR Scans, Kurumagas, Lee Kang Toons, Niadd, Yomu Comics.
- Yomu Mangás: HTTP 502 / temporarily unavailable.
- Something went wrong: Comic Fury, Not on Level, Comic Car, Unoriginal e Shoujo Comics. Associação exata fonte/status pode estar ambígua na transcrição.
- “No results from source” significa busca vazia, não falha.
- Verificar configuração e readiness do solver. Captura anterior: FlareSolverr Managed não ficou pronto em 45 s para uma fonte; depois houve request ao solver de 66,7 s. Não concluir que está desativado; avaliar enablement, porta, readiness, timeout e integração por fonte. Preferir solver on-demand e classificação de erro; não remover automaticamente extensões.
- Blackout Comics (quatro títulos na biblioteca) pede “login and link Discord in WebView”, mas não há fluxo visível de configuração/login. Investigar autenticação interativa numa janela Tauri/WebView2 secundária isolada, sob demanda, com allowlist de domínio e cookies por extensão; nunca manter WebView pesada aberta durante a leitura. Capas borradas: distinguir NSFW filter de comportamento da fonte.

### Ideias futuras e limites
- ActivityHeatmap: só “Chapters”, não “Episodes”; cada data pode abrir histórico filtrado daquele dia (lista de obras/capítulos e contagem).
- Missing chapters: gap explícito entre capítulos numerados ausentes + resumo total no topo; só se a inferência for confiável.
- Page count: obter de metadata/endpoint leve/cache; não abrir todas as páginas em background para contar e não atrasar ficha.
- Preparação prévia de capítulos: action na ficha e no leitor para selecionar faixa (ex. 5–15), escolher tradução e/ou upscale e criar jobs na aba Downloads com tipo, progresso real, pause/cancel/retry, ETA apenas quando fundamentado e notificação clicável.
- Tradução bem diagramada exige OCR, segmentação, tradução contextual, inpainting e lettering; OCR em tempo real no leitor não é recomendável. Processar em background e preservar original.
- Upscale opcional 2x exige teste de qualidade e custo GPU/CPU/memória/disco; começar com página atual/poucas seguintes, cache derivado e limites.
- WebView não deve ser um navegador genérico sempre ativo; provar fluxo Blackout e contrato de cookies da extensão antes de implementar.
- Consultar seção 16 de `USER_FEEDBACK_AND_REMEDIATION_PLAN.md` para a matriz P0/P1/P2, critérios de aceite e fluxo recomendado.

**Estado:** feedback documentado; nenhum código funcional foi alterado, nenhuma fonte/extensão foi removida, nenhuma migração foi executada e nenhum novo instalador foi criado.



## Esclarecimento técnico — FlareSolverr Managed e preferência always-ready (21/12/2026)

- O Setup #28 do Moku Test não foi construído com FlareSolverr simplesmente desativado: src-tauri/src/backend.rs passa MOKU_AUTO_FLARESOLVERR=1; Tsunagu server.Start promove disabled para managed em builds Moku desktop se não houver modo External explícito.
- Managed é demand-driven no estado atual: não inicia/instala browser em startup; começa no primeiro desafio Cloudflare. Limite de espera da request = 45 s; health-check de start = até 120 s; idle stop do processo filho = 2 min após último uso. Uma primeira request pode falhar antes de a recuperação em background terminar.
- Diagnóstico histórico registrou que a porta 8191 já respondia por outro FlareSolverr e Managed não conseguiu iniciar; esse conflito é consistente com o usuário manter seu FlareSolverr manual já aberto. A evidência não prova que todos os erros da rodada #28 são por essa causa.
- O pin Tsunagu do #28 2b49df858754d14a38e9929ca5cd04e9eaa09d40 contém 716c481a34d12fed554c322c1672ff8263924253: detecta/reutiliza FlareSolverr local existente somente se /health for saudável e / retornar versão; não adota nem encerra processo externo. Verificar o log recente para confirmar se o processo manual passou nesses checks.
- Preferência confirmada: manter o endpoint FlareSolverr pronto durante toda a sessão Moku. Proposta: iniciar/validar assincronamente ao startup, manter servidor em idle até o encerramento do Moku, exibir status Installing/Starting/Ready/Error, usar browser apenas para challenges e limitar concorrência. Opcional Stop after idle; não usar sessões persistentes sem política de fechamento. Oferecer modo External para serviço independente e nunca matar o processo externo.
- Não classificar HTTP 502/source unreachable como Cloudflare sem evidência. O interceptor tenta o solver para 403/503 reconhecidos como Cloudflare challenge; problemas diferentes devem manter classificação própria. Próxima telemetria deve registrar mode/health/readiness/port/host/status sem cookies/tokens/conteúdo protegido.

## Upscayl — engine CLI e pipeline proposto (21/12/2026)

- O usuário já possui Upscayl instalado e deseja que Moku automatize o processamento de páginas. O projeto oficial documenta CLI upscayl-ncnn; a distribuição desktop contém um binário de engine invocável por argumentos (upscayl-bin), incluindo input/output, modelo, escala, GPU, formato e tile. Preferir subprocesso/CLI e autodetecção do executável/modelos; não automação de GUI nem assumir que o CLI já está no PATH.
- NCNN/Vulkan requer GPU compatível. Upscale é inferencial: melhora ou estima detalhes, não recupera pixels/linhas originais perdidas. Prova de qualidade e custo primeiro.
- Pipeline: original preservado → upscale derivado → OCR/detecção de texto (original e opcionalmente ampliado) → tradução contextual → inpainting sobre o derivado ampliado → lettering PT-BR na resolução final. Upscale antes da composição de lettering; OCR pode comparar as duas fontes. Nunca sobrescrever original.
- Resultados ficam em cache derivado separado, indexados por hash da origem/modelo/escala/idioma/parâmetros; o leitor usa o derivado se pronto e compatível, caso contrário lê o original sem bloquear.
- Downloads exibem fila tipada por capítulo/etapa e progresso real, com pause/cancel/retry e ETA apenas após amostras. Preparação manual pode abranger intervalos grandes; prefetch automático inicia com 2–3 capítulos configuráveis/adaptativos para não sufocar CPU/GPU/memória/disco.
- Nenhum código alterado nesta etapa. Próxima prova técnica deve usar poucas páginas e a instalação existente do usuário; só depois avaliar processamento de faixa completa.

## Escopo aprovado pelo usuário — upscale, zoom, leitor e preparação (21/12/2026)

Este é roadmap aprovado, não código já implementado.

- **Upscayl:** integrar a CLI/engine já instalada no Windows; usar o modelo Anime como alvo padrão. Auto-detectar instalação/modelos/compatibilidade e não presumir caminho. O usuário escolhe uma página específica ou aleatória da obra. Testar o original 1x e fatores 2x, 3x e 4x que o modelo/engine suportar; diferenciar fator nativo de upscale+downsample. Comparar exatamente a mesma página, com zoom/pan/escala sincronizados, lado a lado ou com slider. Usuário escolhe resultado e salva perfil por obra; fatores podem variar entre séries.
- **Tamanho visual original:** após upscale, compensar automaticamente a escala de pixel para conservar aproximadamente o tamanho aparente pré-upscale. Manter opções distintas Pixels 1:1 e Ajustar à largura, além de possível pequeno aumento confortável. Não forçar zoom manual a cada capítulo.
- **Nitidez do zoom:** regressão reportada fortemente tanto no Moku quanto no Suwayomi quando o zoom muda pouco. Causa não confirmada. Medir/testar zoom-in/out e retorno a 100%; investigar CSS/canvas/interpolation, escala fracionária, DPI/texture, reamostragem cumulativa, downsample e cache de bitmaps. Não aplicar nearest-neighbor cegamente. Preferir renderização final direta a partir da melhor origem raster e nitidez estável depois do gesto.
- **Original e derivados:** nunca sobrescrever imagem original; cache derivado por hash da origem + modelo/versão/fator/parâmetros. Reader usa derivado somente se pronto e compatível; caso contrário exibe original imediatamente.
- **Central de preparação:** Downloads diferencia offline original, upscale, tradução e tarefa combinada; seleção de intervalo inclusivo (ex. 5–15), ações na ficha e leitor, estado/progresso real por etapa, pause/cancel/retry/prioridade, ETA fundamentado, notificação clicável; usuário continua lendo durante o processamento. Concorrência e I/O limitados; prefetch inicial 2–3 capítulos configurável/adaptativo.
- **Pipeline tradução:** original → upscale derivado → segmentação/OCR → tradução contextual/glossário → inpainting → lettering final PT-BR. OCR não roda ao vivo no leitor; nunca upscale sobre lettering traduzido; preservar original.
- **Roadmap adicional:** comparação original/processado com escala sincronizada; gerenciador de espaço para originais/derivados/cache; saúde de fontes com classificação correta e retry/backoff; histórico diário clicável no ActivityHeatmap, com label “Chapters” em vez de “Episodes”.
- **Ordem aprovada:** (1) auditar/corrigir zoom/nitidez; (2) POC Upscayl Anime; (3) laboratório por obra/perfil de fator; (4) Tamanho visual original; (5) integração transparente com fallback original; (6) fila adaptativa; (7) gerenciador de armazenamento e saúde de fontes. Tradução fica como marco próprio, por ser significativamente mais complexa.
- **Guardrails:** prova isolada antes de integrar; medir qualidade/tempo/GPU/RAM/CPU/disco no equipamento real; não bloquear leitura, não alterar originais, não fazer lote silencioso, não iniciar processamento em massa sem escolha; respeitar os P0 já abertos de seek, ActivityHeatmap, Recent Activity e Popular. Nenhuma dessas novas funções foi implementada nesta atualização.

