# Moku + Tsunagu — estado atual e próxima etapa

**Atualizado:** 26/12/2026  
**Finalidade:** este é o resumo de retomada rápida para uma nova conversa. Leia este arquivo antes dos READMEs e do `PROJECT_CONTEXT.md`. O histórico técnico detalhado continua no `PROJECT_CONTEXT.md`, nos arquivos de arquivo histórico e no plano de feedback do Moku.

## Em uma frase

Não estamos recomeçando. Estamos entrando numa fase de consolidação: eliminar trabalho desnecessário comprovado, corrigir os P0 do leitor e da inicialização, medir o resultado no Windows e só depois expandir com upscale/tradução.

## Repositórios e limites

| Repositório | Branch | Código funcional incluído no Setup atual |
|---|---|---|
| [mYagoSec/Moku](https://github.com/mYagoSec/Moku) | `work/windows-desktop` | `f2b41912f47acd9e371dd4776b9ac47252bd0bd0` |
| [mYagoSec/Tsunagu](https://github.com/mYagoSec/Tsunagu) | `work/windows-desktop` | `06ba84901d3f42dbd79746e7759b8861eeb85400` |

**Regras:** não tocar em `main`, upstreams ou nos dados originais do Suwayomi. Tsunagu PR #1 continua aberta como draft e não pode ser mesclada. Moku Test é separado da instalação normal; builds Windows são Setup x64 isolados, sem Portable ZIP, tags ou releases.

## O que esta conversa decidiu

O usuário leu e compartilhou a auditoria do Claude de 25/12/2026. A conclusão foi aproveitada, mas com ressalvas: o relatório não executou testes, não validou o Windows e usa benchmarks SQLite sintéticos. Ele serve como mapa técnico, não como prova de velocidade.

A estratégia aprovada é **limpar primeiro, consolidar depois, expandir por último**. Isso não significa apagar código antigo em massa. Preservar testes, caches, proteções contra respostas stale, controle de concorrência, lazy-loading e instrumentação que ainda ajuda a diagnosticar.

### Achados de maior prioridade

1. **`downloadFolderPath` calculado na listagem:** remover o campo da query da lista e buscá-lo só quando o usuário clicar para abrir a pasta. Manter compatibilidade de manga/novel e casos sem download; a consulta de detalhe da obra é distinta.
2. **Leitura SQLite que abria transação `immediate`:** correção já implementada no Tsunagu. O lookup legado por packageName agora faz uma query limitada a dois registros, preserva erro para ambiguidades e hidrata `runtime_id`.
3. **Scanner local/prune:** hoje lê paths de múltiplas tabelas e depois verifica o root local. Medir contagem e `prune_db_read_ms` primeiro; então filtrar com cuidado e preservar downloads comuns.
4. **FlareSolverr always-ready:** Moku força `MOKU_AUTO_FLARESOLVERR=1`; Tsunagu já possui gestão demand-driven e timeout ocioso. Não alterar padrão até validar a primeira resolução Cloudflare. A configuração sempre pronta foi uma preferência operacional anterior para evitar desafios falhos.
5. **Seek/Chapter Picker:** permanece bloqueador funcional e deve receber validação integrada, com cenários de clique/arraste, limites de capítulo, Long Strip e Double.
6. **Identidade de extensões:** ADR está parcialmente implementada, mas banco/API/sandbox/prefs/cookies/backup ainda não fecham o isolamento. Não fazer migration de produção nem ativar Sync V2 ainda.

### O que não remover

Não apagar testes existentes, cache do leitor, carga preguiçosa, proteções contra resultados obsoletos, controle de concorrência, ou métricas úteis por parecerem complexos. A limpeza deve remover trabalho duplicado/adiantado ou simplificar caminho provadamente desnecessário, com testes.

## Trabalho já iniciado nesta retomada

### Moku

- Commit `db1192e`: alterado `.github/workflows/windows-test-build.yml`. As propriedades de retry do Gradle agora são passadas por `GRADLE_OPTS`, evitando que PowerShell encaminhe `-D...` como nome de tarefa.
- Run Moku Desktop Validation `51748820871`: **success**.
- Windows Test Installer run `51748820870`: **em execução no último snapshot**. Verificar conclusão e logs; ainda não existe confirmação de Setup funcional ou artefato liberado.

### Tsunagu

- Commit `78f1f5d` iniciou o lookup sem transação.
- Commit `7713bbce` alinhou a projeção SQL com o código gerado.
- Alterados `backend/internal/db/queries/extensions.sql`, `backend/internal/db/sqlcgen/extensions.sql.go`, `backend/internal/sync/sync.go` e `backend/internal/sync/extension_package_identity_test.go`.
- Teste novo mantém uma transação de escrita ativa e verifica que o lookup somente leitura não espera pelo lock.
- A CI do head final ainda precisa ser consultada. Não afirmar sucesso sem Actions verde.

## Próximos passos exatos

1. Consultar o resultado do Windows Test Installer run `51748820870` e a CI do Tsunagu head `7713bbce`; corrigir erros a partir dos logs.
2. Conseguir um Setup Moku Test x64 isolado e verificar backend, JAR, JRE, identificador, hooks NSIS e artefato antes de qualquer teste manual.
3. Registrar baseline fria/quente no Windows: primeiro conteúdo/capa da biblioteca, biblioteca completa, abertura e primeira página, seek, GraphQL p50/p95, CPU/RAM e disco em repouso.
4. Implementar a busca lazy de `downloadFolderPath`, com testes, sem mudar semântica; medir.
5. Auditar o prune local com os novos contadores já disponíveis e reduzir leitura só se a evidência justificar.
6. Testar FlareSolverr demand-driven em extensão Cloudflare, mantendo a preferência atual até prova.
7. Fechar P0 do leitor e então portar melhorias selecionadas de thumbnail/memória do upstream.
8. Retomar identidade composta somente com protótipo de isolamento de preferências/cookies e aceitação ponta a ponta; backup V3 precisa suportar pacotes repetidos antes de liberar coexistência.

## Contexto técnico essencial

- Moku: Svelte 5/WebView2 + Tauri/Rust. Tsunagu: Go + GraphQL + SQLite WAL. Sandbox: JVM/Kotlin com classloader por extensão.
- Prioridade máxima permanente: responsividade e reprodução estável; RAM baixa não é objetivo isolado. Evitar carga/polling/trabalho de fundo que disputa SQLite, CPU ou disco com leitura e navegação.
- Usuário usa Windows 10, Ryzen 5 2400G, RTX 2060, 16 GB RAM 2400 MHz e sistema em HDD externo; não sugerir compras de hardware.
- Upscale e tradução: avaliar motores externos no PC primeiro (Upscayl/Koharu etc.), sem embutir modelos e sem executar processamento no caminho crítico do leitor. Prepare Chapters fica para depois.

## Sobre o histórico

Este resumo preserva decisões, estado técnico, commits, CI, riscos e próximos passos desta conversa. **Não é a transcrição literal de cada mensagem.** A história mais antiga e os detalhes de implementações/testes continuam no `PROJECT_CONTEXT.md`, `PROJECT_CONTEXT_ARCHIVE_2026-12-20.md` e `USER_FEEDBACK_AND_REMEDIATION_ARCHIVE_2026-12-20.md`. Não pedir ao usuário para recontar o que já está registrado.

## Atualização do bloco de trabalho — 25/12/2026

### Verificações mais recentes

- Moku Windows Test Installer #31 (`51748820870`): Gradle sandbox JAR, jlink runtime e validação dos componentes staged passaram. A compilação Tauri/Windows ainda estava rodando no último snapshot; nenhum instalador foi liberado.
- Moku Desktop Validation #817 (`51748820871`): passou.
- Moku Docs/Validation #818 (`51749243934`): verificações Svelte/TypeScript, traduções, testes unitários e build de produção passaram.
- Tsunagu CI #1284 (`51748991497`): testes do sandbox passaram, build/vet/test do backend passaram, cross-compile estava em andamento.
- PR #1 Tsunagu continua aberta como draft, base `main`, sem merge.

### Cuidados técnicos confirmados

- Não filtrar prune somente por prefixo simples: caminhos CBZ/ZIP e DOCX são encapsulados e precisam ser desempacotados conforme `ZipPagePath`/`DocxBookPath` antes de aplicar `inRoot`. Manter dados fora da biblioteca intactos.
- Não usar a query GraphQL `media(id)` para obter a pasta sob demanda: ela chama `EnsureHydrated`, agenda `EnsureChapters` e marca `TouchMediaViewed`. A busca lazy deve ser dedicada e sem esses efeitos.
- A primeira otimização SQLite não altera `_txlock=immediate` global; remove somente a transação desnecessária do lookup de compatibilidade.

### Estado

A correção de Gradle superou a etapa em que falhava antes, mas ainda aguardamos o resultado final do instalador. O backend test/vet passou, mas o cross-compile precisa concluir. Não iniciar baseline manual até o Setup Moku Test passar pelas verificações finais de integridade.

## Próximo marco — pasta de downloads sob demanda (25/12/2026)

### Implementação commitada

- Moku `72616b4a46036a4def17232c354f3eb0b718ce3a`: remove `downloadFolderPath` da query paginada da biblioteca e do OrphanedDownloads; mantém o campo na consulta de detalhe. A ação Abrir pasta busca o caminho só no clique.
- Tsunagu `04c14b1db4ded4c476e48aab93134d7f088eac0b`: novo GET autenticado `/api/library/download-folder-path/{mediaID}`; SELECT read-only, sem histórico de visualização ou sincronização de capítulos.
- Regra de pasta compartilhada entre REST e o resolver GraphQL existente; testes para manga, CBZ, novel, anime, sem download e HTTP inválido.

### CI atualizado

- Moku Desktop Validation #820 (`51751070534`): passou.
- Moku Windows Installer #32 (`51751070475`): em andamento no último snapshot. Não usar o artefato antigo.
- Moku Windows Installer #31 (`51748820870`): terminou success e gerou artefato, mas usa head anterior à mudança de pasta sob demanda.
- Tsunagu CI #1288 (`51751015825`): sandbox success; backend build/vet/test ainda em execução no último snapshot.

### Observação de compatibilidade

O novo endpoint precisa existir no Tsunagu conectado. Em servidores antigos, o clique falha com o aviso de localização; **não fazer fallback automático para `media(id)`**, porque essa consulta marca a obra como vista e inicia o fluxo de capítulos. O campo de detalhe continua no GraphQL para clientes compatíveis; a listagem agora é leve.


## Atualização de retomada — 25/12/2026 — CI e Setup Moku Test

### Resultado mais recente

- **Tsunagu push #1288: success integral** no commit `04c14b1db4ded4c476e48aab93134d7f088eac0b`: backend build/vet/test, cross-compile e sandbox.
- **Tsunagu PR atual #1:** run `51751420586` no head `c5ea09750183e81b3cd20b875f8a097ba1652c5d`; sandbox e backend build/vet/test passaram, cross-compile estava em andamento no último snapshot.
- **Moku Desktop Validation #820** e **Docs/Validation #819** passaram.
- **Moku Windows Test Installer #32** (`51751070475`) passou por Go backend, Gradle sandbox JAR, jlink Java runtime e validação dos componentes. Tauri Windows ainda estava compilando; nenhum artefato estava disponível no último snapshot.
- Moku branch head `984cd358c1fe0785d29dd79e7daee91de1420847`; o código funcional desta build é `72616b4a46036a4def17232c354f3eb0b718ce3a`. Tsunagu branch head `c5ea09750183e81b3cd20b875f8a097ba1652c5d`; alteração funcional `04c14b1db4ded4c476e48aab93134d7f088eac0b`.

### O que falta antes do teste no PC

1. Aguardar a conclusão do run Moku #32 e o upload do artefato.
2. Baixar o artefato do próprio run; conferir `BUILD-MANIFEST.txt`, SHA-256 e os dois SHAs compilados. Confirmar que há exatamente um Setup x64 e que o arquivo corresponde ao checksum.
3. Só depois instalar Moku Test, mantendo a instalação normal e os dados do Suwayomi intactos.
4. Fazer uma rodada integrada de baseline fria/quente (biblioteca, capas, abertura/primeira página, seek, CPU/RAM/disco e repouso).
5. Usar os dados para decidir sobre scanner/prune e demais otimizações. Não alterar esses caminhos antes da baseline.

**Nenhum artefato foi entregue neste snapshot.** PR #1 permanece draft, base `main`, sem merge. Sem tags/releases, migration ou alteração em dados reais.


## Atualização de retomada — Setup Moku Test validado estaticamente

### Build e arquivo

- Moku Windows Test Installer #32 (`51751070475`): **success integral**, incluindo Tauri, verificação NSIS e upload.
- Artefato Actions ID `17835212346`, expira em 08/01/2027. ZIP inspecionado, três arquivos exatos, sem ZIP aninhado.
- Setup extraído: `Moku-Test_0.16.0_x64-setup.exe` (125013257 bytes).
- SHA-256: `573806ac411d3a35dcf2ed78540f6a8ce9baa5adea45a27949a4fe7028131489`, confirmado contra o checksum do pacote.
- Manifesto vincula Moku `72616b4a46036a4def17232c354f3eb0b718ce3a` e Tsunagu `04c14b1db4ded4c476e48aab93134d7f088eac0b`.
- Target do app: x64 Windows. O executável de instalação tem stub NSIS PE32 x86; não é a arquitetura do aplicativo instalado.

### CI Tsunagu e limites

- Push #1288: success integral. PR #1 permanece draft e aberta, base `main`; run atual do head documental `9ff9b2d` tinha sandbox e backend build/vet/test verdes, cross-compile ainda ativo no último snapshot.
- A build ainda não foi instalada nem testada em runtime. Baseline e qualquer reivindicação de melhora continuam pendentes.

### Próximo passo

Instalar apenas Moku Test e executar uma única rodada integrada de validação/baseline. Não modificar o Moku normal nem dados Suwayomi; não alterar scanner/prune/FlareSolverr antes dos dados reais. PR #1 sem merge, sem tags/releases e sem migrations.


## Retomada verificada — 25/12/2026

### Estado atual confirmado no GitHub

- Moku branch HEAD: `e47e4f7e9b05908edb65c47897556efa766df380`; **987 ahead / 0 behind** de `main`.
- Tsunagu branch HEAD: `a7e952c720e3f66d93d4ed6f75b24384e28bbdcf`; **1016 ahead / 0 behind** de `main`.
- Moku Desktop Validation no HEAD atual: run `51753706289` — **success**.
- Moku Windows Test Installer #32: run `51751070475` — **success**; o artefato `17835212346` está disponível até 08/01/2027. Setup `Moku-Test_0.16.0_x64-setup.exe`, SHA-256 `573806ac411d3a35dcf2ed78540f6a8ce9baa5adea45a27949a4fe7028131489`. Manifesto: Moku `72616b4a46036a4def17232c354f3eb0b718ce3a`, Tsunagu `04c14b1db4ded4c476e48aab93134d7f088eac0b`.
- Tsunagu PR CI no HEAD atual: run `51753736190` — **success integral**. PR #1 continua aberta, draft, base `main`, sem merge.

### Revisão e decisão sobre o leitor

O caminho de seek foi revisto estaticamente (progress bar, gesture guard, conversão dos slots, Double/Long Strip e navegação). Há proteções para pointer-up/click duplicado e gestos stale; não foi encontrada causa comprovada que justifique alterar o mapeamento sem reproduzir o bug. O seek/Chapter Picker continua P0 e não será “corrigido” por tentativa.

### Próxima tarefa concreta

O Setup #32 ainda requer validação runtime no Windows. Instalar/abrir apenas Moku Test e fazer uma única rodada agregada: Library/capas; abrir ficha e primeira página; voltar a Search/Popular; seek 20/33, 28 e 34/46 (clique/arraste, Single/Double, RTL/LTR); Chapter Picker e Long Strip; CPU/RAM/disco e repouso. Exportar JSON de Session Performance Measurements e Backend Log integral da mesma sessão. O JSON baseline anterior já consta no contexto; não pedir novamente.

Até essa baseline, não alterar scanner/prune (incluindo caminhos ZIP/CBZ/DOCX), default/ownership do FlareSolverr ou identidade composta, e não declarar ganho de desempenho. Nenhum novo Setup será produzido para ajustes pequenos; não houve alteração em `main`, upstream, dados do Suwayomi, migration ou merge do PR #1.


## Registro dos commits documentais desta retomada

- Moku: `8212d123bd3f4f778b1cff8b59c569b19ee38457` (contexto/handoff/plano) e `098c199d05ef0884961205b4b225632555a43851` (reconciliação final do cabeçalho do plano).
- Tsunagu: `670ef003306b6e8f248fb94a8505d36ce8865ef8` (contexto e handoff).
- São commits documentais na branch `work/windows-desktop`; nenhum código funcional, dado do Suwayomi, `main` ou upstream foi alterado.


## Feedback real do Moku Test #32 — 25/12/2026

### Avaliação e resultado

O usuário gostou muito desta build, destacou Search e migração como grandes melhorias e pretende começar a usar Moku. Não reverter nem degradar esses fluxos. Ainda não recebemos os arquivos diagnósticos desta sessão.

### Problemas/ajustes imediatos relatados

- Primeira abertura da Biblioteca demorou muito e aparentou vazia até concluir. Depois de carregada, ficou razoavelmente rápida.
- Algumas capas demoram; na ficha deve aparecer imediatamente a capa já disponível/cacheada, em vez de placeholder/ícone quebrado. Permitir visualizar a capa ampliada (somente visualização; edição continua em Manage).
- Carga de ficha/capítulos é variável por obra/fonte; exibir progressivamente os dados já conhecidos e não esperar pela resposta remota para desenhar capa/detalhes persistidos.
- Search teve lentidão intermitente e depois se recuperou. Houve travada do próprio PC e pico observado perto de 20% de CPU do Moku; causa ainda não estabelecida. Correlacionar JSON e backend log.
- O usuário quer fluidez geral, soft scrolling e menos microtravadas na biblioteca longa.
- Troca de pasta na Biblioteca deve começar no topo; retorno de ficha a Search deve preservar o scroll/estado da pesquisa.
- Directory Library deve fechar ao clicar fora.
- Contadores de biblioteca das extensões devem carregar assim que a tela abrir, não só depois de clicar numa extensão.
- ActivityHeatmap deve preencher o espaço completo do painel (ajustar com base no screenshot).
- Home stats deve apresentar apenas `Chapters`, sem `/ Episodes`; manter o contador.

### Roadmap futuro, não para o bloco imediato

Hero da Home com sinopse + cor dominante/blur da capa; destaques configuráveis até 10, pins, rotação automática com intervalo configurável e transições suaves; estatísticas AniList/MAL na região Hero/Up Next e auditoria/correção da integração MyAnimeList; janela WebView isolada para login de fontes; catálogo confiável para mostrar total oficial de capítulos na busca e confirmar se Missing Chapters está presente.

### Downloads

Não remover funcionalidades de download. O usuário não baixa normalmente para leitura, mas pretende usar downloads na futura preparação de capítulos, upscale e tradução pré-processada. Apenas impedir que trabalhos de background degradem UI/leitor quando houver evidência.

### Arquivos necessários da sessão #32

Solicitar o screenshot da Home/ActivityHeatmap, o arquivo completo Session Performance Measurements JSON e o Backend Log integral (Copy all), idealmente todos da mesma sessão. O JSON baseline anterior já está registrado; não pedir novamente. Diagnosticar antes de mexer em Library/Search/SQLite/scroll/perf. Não gerar Setup novo para pequenos ajustes; acumular correções e validar em CI.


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
- Antes de escalar, corrigir/entender a perda de nitidez reportada ao mudar zoom. Implementar comparação original/derivado, cache por hash + engine/modelo/versão/parâmetros e modo Tamanho visual original sem substituir o original.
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

## 18. Marco técnico — manutenção ociosa, histórico anual e Discord — 26/12/2026

- Moku head `a9ca71e0abd47e54ce55d3dd4c7b38b2740acc74` em `work/windows-desktop` inclui adiamento da varredura local e do update APP_OPEN até 20 s de inatividade, Home visível, Biblioteca pronta e app desbloqueado. Não há deadline que force execução enquanto o usuário está ativo. As tarefas são serializadas.
- Biblioteca: pitch de linha medido entre linhas, seis linhas de overscan, decode assíncrono para capas fora da primeira tela. Scroll no fim de bibliotecas grandes ainda depende de validação manual e medições.
- Heatmap tem navegação anual, meses clicáveis e detalhe mensal baseado nas sessões já persistidas no Tsunagu; detalhes diários acrescentam horário e página final sem remover dados legados.
- Discord respeita a capa customizada pública, reaplica presença no READY/reconexão e persiste o fallback aceito para replays futuros.
- Desktop Validation #906 / run `51884841060`: **success** completo (Svelte/TypeScript, i18n, testes, build de produção).
- Windows Test Installer #93 / run `51884841073`: em execução no momento deste handoff; não compartilhar artefato até concluir e inspecionar ZIP, manifesto e SHA-256.
- Tsunagu sem mudanças funcionais; PROJECT_CONTEXT duplicado permanece idêntico. Nenhum merge em main.

### Próximo gate manual
Depois do Setup #93 verificado: testar navegação anual/mensal e detalhe do histórico; scroll até o fim da Biblioteca; confirmar manutenção sem competir com uso ativo e bloqueio por PIN; confirmar Discord READY/reconexão e capa customizada. Se o scroll oscilar, recolher Performance Measurements JSON da mesma sessão.


## 19. Novo bloco — variantes de source, saúde por idioma e Popular fixo — 26/12/2026

### Estado implementado
- Moku head funcional 59bd04db6cfe482fd12f91480fa7540c71ab8c5d; Tsunagu head funcional f73f4cc10c21861b73e01326cc4ba5b68245b81e; ambos em work/windows-desktop.
- Abrir source usa variante clicada; consulta source-scoped de capítulos e cache por assinatura evitam misturar idioma ativo. PT-BR/EN diretos ficam isolados. ALL combina fontes da obra já associadas em ALL/EN/PT-BR e habilitadas, com etiqueta de idioma por capítulo.
- Saúde das extensões filtra estritamente variantes instaladas ALL/EN/PT-BR, em resumo, painel, scan e check individual.
- Popular cria amostra aleatória de uma página por source elegível, com variedade entre fontes; o conjunto fica fixo pela sessão e é preservado na busca/navegação. Shuffle troca a ordem; restart produz nova amostra.

### Limite a validar
ALL não procura automaticamente equivalentes não associados ao registro da obra: agrega somente variantes já vinculadas em MediaSource. O usuário deve validar com obra que tenha EN e PT-BR anexados; idioma sem metadado não é presumido. Scroll e Biblioteca continuam com os gates manuais antigos, sem declarar resolvidos.

### CI
- Moku Desktop Validation 51889345602: success no head funcional 59bd04db6cfe482fd12f91480fa7540c71ab8c5d.
- Tsunagu CI 51887377535: success em backend e sandbox no head f73f4cc10c21861b73e01326cc4ba5b68245b81e.
- Windows Test Installer 51889345612: aguardando execução/conclusão; não distribuir builds anteriores como se contivessem este bloco. ZIP/manifesto/SHA ainda não verificados.
- Nenhuma alteração em main/merge; Moku normal e seus dados preservados.

### Rodada de teste depois do instalador
Instalar somente no Moku Test isolado. Testar PT-BR exato, EN exato, ALL com variantes anexadas, idiomas do painel Saúde, estabilidade do Popular ao navegar/buscar, botão Shuffle e nova amostra após reiniciar o app. Informar título/source quando a variante não estiver anexada ao registro.


## 20. Complemento — saúde também nos cartões — 26/12/2026

- Commit Moku `d2e846bd42854d171185a6fac8da9739a489ef5b`: ExtensionCard aplica `isHealthCheckLanguage` tanto ao estado/badge quanto aos botões de check da source primária e de cada variante. Idiomas não suportados deixam de aparecer como objetos da verificação mesmo dentro do cartão expandido.
- Desktop Validation `51892373103`: **success**.
- Windows Test Installer `51892373076`: **success** para o mesmo head. Artefato `17890357213` verificado; ZIP `Moku-Test-Windows-x64-d2e846bd42854d171185a6fac8da9739a489ef5b.zip` (124.753.139 bytes; SHA-256 `4eff844a176227c7eed82583f29b57d072187ab607a40d1d544c50a08f6fe85c`; expira 09/01/2027 03:56:52 UTC). Contém somente Setup + sidecar + manifesto e passou `unzip -t`. Setup `Moku-Test_0.16.0_x64-setup.exe` (125.016.548 bytes; SHA-256 `259014907933c4e83c09c9708b8a4a0a8db39d0aa7f313668f85b242b3686e95`) confere com sidecar/manifesto; log comprova alvo x64 (`x86_64-pc-windows-msvc`, NSIS Target x64).


## 21. Setup verificado — código funcional d2e846bd — 26/12/2026

- Moku Validation `51892373103`: **success**. Windows Test Installer `51892373076`: **success**, job `160436573442`.
- Artefato `17890357213`: `Moku-Test-Windows-x64-d2e846bd42854d171185a6fac8da9739a489ef5b.zip`, 124.753.139 bytes, SHA-256 `4eff844a176227c7eed82583f29b57d072187ab607a40d1d544c50a08f6fe85c`, expira 09/01/2027 03:56:52 UTC. ZIP com exatamente Setup + sidecar + manifesto; teste ZIP passou.
- Setup `Moku-Test_0.16.0_x64-setup.exe`, 125.016.548 bytes, SHA-256 `259014907933c4e83c09c9708b8a4a0a8db39d0aa7f313668f85b242b3686e95`; sidecar e manifesto conferem; log confirma Windows x64 e NSIS Target x64.
- Manifesto aponta Moku `d2e846bd42854d171185a6fac8da9739a489ef5b` e Tsunagu `fd16d8eb06de6bcb8946532690cd9985a12e0498` (commit documental; pai funcional `f73f4cc10c21861b73e01326cc4ba5b68245b81e`).
- Instalar somente por cima do Moku Test isolado; não tocar no Moku normal/perfil principal. Rodada: testar source PT-BR e EN diretamente; ALL com variantes associadas, capítulos rotulados; Saúde só ALL/EN/PT-BR também nos cartões de variantes; Popular mantém mesma lista/ordem após busca/Biblioteca, Shuffle muda a ordem e reiniciar cria outra amostra.


## Atualização de retomada — 26/12/2026, 02:55 BRT

### Estado que o próximo chat deve considerar
- Branch de trabalho: `work/windows-desktop` nos dois forks; nenhum merge ou alteração de `main`/upstream.
- Moku: código funcional no commit `437476bb7c7944d0222836bd7ffa049e727c27e2`; validação Desktop run `51904469502` verde.
- Tsunagu: código funcional no commit `bce21f725bbab6c37ee39c21bb9ecb5885abf689`; no último polling, backend build/vet/test e sandbox passaram, mas cross-compile ainda estava em execução. Runs push/PR `51905760001` e `51905765007`.
- PR #1 Tsunagu segue open + draft, base `main`, head `work/windows-desktop`.
- Comparação: Moku 1096 commits ahead / 0 behind; Tsunagu 1047 ahead / 0 behind.
- Os contextos e handoffs dos dois repositórios estavam idênticos antes desta sincronização; continuar mantendo essa igualdade byte a byte.

### Bloco de código concluído nesta retomada
Moku agora expõe obras com sources indisponíveis para migração e mantém a identidade exata da variante; a prévia preserva a source selecionada; a publicação do Popular é estável e o Shuffle mantém diversidade entre fontes. Tsunagu agora valida disponibilidade e pertencimento da variante à extensão local antes de resolver ou atualizar mídia, restaura o vínculo da variante exata quando necessário e preserva a proveniência do repositório.

Commits Moku relevantes: `744cad0`, `e536a85`, `fb6aeea`, `1786e6c`, `437476b`.
Commits Tsunagu relevantes: `2d29aea`, `06eabcd`, `5bd1b3b`, `624b726`, `801df7a`, `bce21f7`.

### Atenção: o último instalador verde não é candidato integrado
Windows Test Installer run `51904469491` terminou `success`, mas seu log prova que fixou Tsunagu `624b726`; esse commit teve falha de CI por fixture de migração sem a coluna `available`. O installer workflow não roda os testes Go do Tsunagu, apenas compila o backend. Não entregar esse artefato nem chamá-lo de build atual. O commit `801df7a` corrigiu o fixture e `bce21f7` contém a validação atual; a CI deste último ainda precisava concluir cross-compile na última consulta.

### Próxima tarefa técnica
1. Confirmar conclusão dos runs push e PR do Tsunagu no SHA `bce21f7`.
2. Corrigir `.github/workflows/windows-test-build.yml` para esperar o run push de CI do SHA exato do Tsunagu fixado pelo instalador, falhando claramente se o CI falhar ou expirar. Adicionar SHA e run ID da CI ao manifesto.
3. Quando o workflow for acionado por um avanço funcional relevante, conferir que o manifest pinou o Tsunagu já testado. Não gerar build por mera documentação/no-op.
4. Depois do candidato integrado verificado, agrupar em uma rodada manual os testes de variantes PT-BR/EN/ALL, Saúde, Popular, fontes indisponíveis/migração e os gates antigos de Heatmap/scroll/idle/Discord. Para scroll, pedir Performance Measurements JSON apenas se a oscilação persistir.

### Regras que não podem ser esquecidas
- Nunca alterar dados originais do Suwayomi.
- Nunca alterar main ou repos originais.
- Não tocar no Moku normal/perfil principal.
- Não considerar a validação CI como substituta dos testes visuais/performance no Windows.
- Não gerar instaladores para correções pequenas; preferir um bloco coerente e significativo.


## Atualização de retomada — 26/12/2026, 03:08 BRT

### Estado atual confirmado
- Moku branch `work/windows-desktop`, HEAD `70c9cd62e607236a01718a2e8f338167d9c593ed`.
- Tsunagu branch `work/windows-desktop`, HEAD `96680eea8d94426f49a211d4f31e83cbbbf402c2`.
- Moku Desktop Validation run `51907059118`: **success** no HEAD atual.
- Moku Windows Test Installer run `51907059112`: em execução; está parado no gate aguardando CI verde para o SHA de Tsunagu que fixou.
- Tsunagu PR CI run `51906556967`, head `96680ee`: sandbox verde, backend build/vet/test verde, cross-compile ainda em execução no último polling. Push CI `51905760001` do commit de código `bce21f7` já concluiu success.
- Nenhum instalador foi liberado ou marcado como build candidata nesta atualização.

### Proteção nova do instalador
- Commit `70c9cd6` reconstruiu `.github/workflows/windows-test-build.yml` a partir da última versão íntegra e adicionou um único gate `tsunagu_ci` antes do checkout/compilação do backend e sandbox.
- O gate espera um run push/PR concluído com success no SHA exato pinado, falha em caso de CI falha e tem limite de 45 minutos. O manifesto registra Tsunagu SHA, run ID, evento e SHA testado.
- O job do instalador iniciou o passo de gate, então o workflow já passou da validação estrutural. A etapa aguarda o cross-compile do Tsunagu; não presumir sucesso ainda.
- Não confundir o artefato antigo de run `51904469491` com um Setup candidato: ele foi compilado usando Tsunagu `624b726`, antes das correções/CI verde e sem executar os testes Go.

### Próxima tarefa exata
1. Verificar se Tsunagu PR run `51906556967` concluiu success no SHA `96680ee`; investigar o cross-compile caso falhe.
2. Confirmar que Moku Installer run `51907059112` saiu do gate usando o run ID/evento corretos.
3. Quando o instalador terminar, conferir artefato e manifesto; verificar SHA-256 do Setup e estrutura do ZIP antes de compartilhar.
4. Só então preparar uma única rodada de aceitação manual no perfil Moku Test isolado; preservar Moku normal e seus dados.

### Aceitação manual ainda pendente
- Source PT-BR e EN diretas, ALL combinado e etiqueta de idioma/deduplicação.
- Saúde somente ALL/EN/PT-BR também nos cartões e checks individuais.
- Popular estável em busca/navegação, Shuffle diversificado e amostra nova ao reiniciar.
- Biblioteca de Extensões: obras com source indisponível agrupadas e migráveis pela variante exata.
- Heatmap em zoom habitual e alternativo; scroll de Biblioteca grande (Performance Measurements JSON apenas se continuar oscilando).
- Manutenção só em inatividade/rota elegível/app desbloqueado; Rich Presence Discord incluindo READY/reconexão e capa customizada.

### Limites
- Nenhuma mudança em `main`, upstream, dados Suwayomi, Moku normal ou perfil principal.
- Os dois `PROJECT_CONTEXT.md` e os dois `CURRENT_HANDOFF.md` permanecem byte a byte idênticos.

## Checkpoint de retomada — 26/12/2026 — build integrado em andamento

### Estado atual
- Moku branch work/windows-desktop, HEAD documental b498991a2ddf1b1ce2d90a9cc43d7c80804e445f; Moku Desktop Validation run 51907240017: success.
- Tsunagu branch work/windows-desktop, HEAD documental fb8c490d6f887f8dd03c6c3ec1778e9a57006dca.
- Tsunagu CI PR run 51906556967: success no SHA exato 96680eea8d94426f49a211d4f31e83cbbbf402c2; sandbox tests, backend build/vet/test e cross-compile concluíram success.
- Moku Windows Test Installer run 51907059112 (Moku commit 70c9cd6): passou pelo gate, fez checkout do Tsunagu validado; Go, Rust, pnpm, Node, deps frontend, backend Go Windows, Java 21 e Gradle passaram. Último estado: Build sandbox JAR from the same Tsunagu revision in_progress. Ainda sem artifact.

### Próxima ação exata
1. Consultar jobs/steps do run 51907059112 a partir de Build sandbox JAR from the same Tsunagu revision.
2. Validar runtime Java reduzido, componentes staged, build Tauri/NSIS, manifesto e upload.
3. Baixar o ZIP e verificar estrutura, Setup, sidecar SHA-256 e BUILD-MANIFEST.txt. Manifesto precisa registrar Tsunagu SHA 96680ee e CI run 51906556967 com success.
4. Só então oferecer o Setup para a rodada manual única no perfil isolado Moku Test; nunca modificar o Moku normal.

### Ainda pendente para aceitação manual
- Source PT-BR e EN diretas, ALL combinado e capítulos rotulados/deduplicados por idioma.
- Saúde somente ALL/EN/PT-BR, inclusive cartões e checks individuais.
- Popular estável em busca/navegação; Shuffle diversificado; nova amostra ao reiniciar.
- Obras com source indisponível visíveis e migráveis pela variante exata.
- Heatmap em zoom habitual e alternativo; scroll de Biblioteca grande (pedir Performance Measurements JSON apenas se persistir a oscilação).
- Manutenção somente em inatividade/rota elegível/app desbloqueado; Discord READY/reconexão e capa customizada.

### Limites
- Nenhuma mudança em main/upstream, dados originais do Suwayomi, Moku normal ou perfil principal.
- PROJECT_CONTEXT.md e CURRENT_HANDOFF.md permanecem idênticos entre os forks.
## Estado mais recente — Tauri/NSIS em andamento

- Installer run: 51907059112 (Moku 70c9cd62e607236a01718a2e8f338167d9c593ed), status in_progress, sem falhas e sem artifacts. O job concluiu 16/26 etapas; etapa ativa Build isolated Windows desktop app, iniciada 2026-12-26T06:13:58Z.
- Passaram: gate de CI do Tsunagu, checkout do SHA pinado, instalação Go/Rust/pnpm/Node/dependências, backend Go Windows, Java 21, Gradle, sandbox JAR, runtime Java reduzido e validação staged.
- CI do Tsunagu run 51906556967 no SHA 96680eea8d94426f49a211d4f31e83cbbbf402c2: success (sandbox tests, backend build/vet/test e cross-compile).
- Moku Desktop Validation run 51907607288 no SHA documental 62f2677: success.

### Retomada obrigatória
1. Conferir run 51907059112 até concluir Tauri/NSIS, manifesto e upload.
2. Baixar e inspecionar o ZIP, sidecar SHA-256, BUILD-MANIFEST.txt e Setup x64. O manifesto precisa comprovar Tsunagu SHA 96680ee e CI run 51906556967.
3. Não entregar nem testar antes dessa conferência. Depois, atualizar somente o Moku Test isolado e executar a rodada manual integrada pendente.

### Nenhuma alteração destrutiva
- main/upstream e PR #1 não foram mesclados; dados do Suwayomi, Moku normal e perfil principal permanecem intocados.
- PROJECT_CONTEXT.md e CURRENT_HANDOFF.md dos dois forks permanecem byte a byte idênticos.
- O artifact antigo de 51904469491 não é candidato, pois pinou o Tsunagu 624b726 com CI falha.

## Checkpoint final — Cover Picker/Home corrigidos; Setup verificado (26/12/2026)

### Código e CI
- Moku branch `work/windows-desktop`, commit `747e88adb84e24f9da2bff54b9eddce1b0615205`: `fix: tighten cover search and propagate refreshed covers`.
- Moku Desktop Validation run `51909088809`: **success** (Svelte/TypeScript, i18n, unit tests e production build).
- Tsunagu fixado pelo instalador no SHA `e549a5d0d41144aa180496407fcac3c1ae1a3891`; CI run `51907920614`: **success**. O gate do Moku aceitou esse SHA exato.
- Moku Windows Test Installer run `51909088781`: **success**, todas as etapas concluídas. NSIS confirmou `Target: x64` e gerou versão 0.16.0.

### Artefato conferido
- GitHub artifact ID: `17896273835` — `Moku-Test-Windows-x64-747e88adb84e24f9da2bff54b9eddce1b0615205`, 124.753.155 bytes, validade até 09/01/2027 06:35:41Z.
- ZIP baixado e testado: contém exatamente `BUILD-MANIFEST.txt`, `Moku-Test_0.16.0_x64-setup.exe` e `Moku-Test_0.16.0_x64-setup.exe.sha256`; `unzip -t` sem erros.
- Setup SHA-256: `259413b51340a147e4b2e0271edd397a294203fccf1e42d75a270f7ce21ec1fb` — bate com manifesto e sidecar. ZIP SHA-256: `bccb5f00640679c910492644e175e34ac4edfea52bfa00e905ebe6744d628968`.
- Manifesto registra Moku SHA `747e88a`, Tsunagu SHA `e549a5d`, CI run `51907920614` e conclusão `success`, branch correta e `MOKU_TEST_BUILD=1`.

### Mudanças a validar em runtime
- Cover Picker: resultado agora exige ordem dos termos e pequena lacuna; testes novos rejeitam `Blue Lock` → `Lock Blue Academy` e resultados excessivamente distantes.
- Ao aplicar capa, a ficha usa o `thumbnailUrl` real do backend e atualiza a row da Biblioteca. Hero/backdrop da Home e `Thumbnail` compartilham cache-busting por media ID.
- `Refetch source` limpa override do backend e preferência local antes de buscar a capa original da source.

### Próxima ação no Windows
1. Instalar somente no perfil isolado **Moku Test**. Antes, fechar Moku normal e confirmar que `Moku.exe`/`tsunagu.exe` terminaram. Não apagar perfil, não reinstalar do zero e não tocar no Moku normal.
2. Testar Cover Picker com `Naruto`, `One Piece`, `JoJo` e uma consulta sem relação; confirmar que os resultados são pertinentes e na ordem correta.
3. Trocar a capa: validar detalhe, Biblioteca, Recent Activity, Hero e backdrop sem reiniciar. Depois acionar `refetch source` e confirmar que o override local/servidor foi removido e a capa da extensão voltou.
4. Agrupar com a aceitação pendente: PT-BR/EN/ALL; Saúde ALL/EN/PT-BR; Popular/Shuffle; migração de sources indisponíveis; Heatmap; scroll; manutenção ociosa; Discord READY/reconexão e capa customizada; seek/Chapter Picker.
5. Se algo falhar, coletar screenshot/reprodução e Performance Measurements JSON quando for sintoma de scroll/performance. Não coletar Backend Log sem indicação de problema backend.

### Integridade
- Nenhuma alteração a `main`, upstream ou dados Suwayomi; nenhuma alteração no Moku normal/perfil principal. Nenhum merge do PR #1 Tsunagu.
- `PROJECT_CONTEXT.md` e `CURRENT_HANDOFF.md` dos dois forks permanecem byte a byte idênticos.
- Não declarar o comportamento visual corrigido antes da confirmação manual.


## Continuidade — review importado da build anterior (26/12/2026)

### O que foi conferido
- Performance JSON gerado às 01:45:57 BRT e backend log foram ligados à cronologia do branch. Os logs não contêm o SHA exato da build testada; não afirmar que era um SHA específico sem manifesto.
- A revisão aconteceu antes dos commits Moku `1786e6c`, `744cad0`, `e536a85`, `fb6aeea`, `437476b` e Tsunagu `06eabcd`, `2d29aea`, `5bd1b3b`, `bce21f7`. Essas mudanças posteriores fazem parte da base do Setup Moku Test `747e88a` (Tsunagu `e549a5d`), que o usuário ainda não testou.
- O commit Moku `747e88a` é somente Cover Picker/Home cover propagation e não contém reversão dos fixes de variante, Popular, migração ou backend.

### Próxima linha de trabalho
1. Não tratar o review como feedback da build `747e88a`; ele pertence a uma build anterior. Não pedir repetição dos problemas na build antiga.
2. Auditar e preparar correções apenas para pendências ainda abertas no código: diagnóstico por source das falhas Popular/Latest, latência dos loaders de métricas da Biblioteca, scroll no fim da lista e timeout/caching de capas. Preservar as correções de variante exata, Preview, migração e Heatmap já presentes.
3. Fazer uma rodada de CI após o bloco coerente. Não gerar Setup para pequenas alterações. O Setup `747e88a` já está verificado, mas ainda não tem aceitação manual do usuário.
4. Quando a rodada integrada for feita, incluir o caso Berserk/MangaBall e variantes PT-BR/EN/ALL, Popular Preview/Shuffle, migração de unavailable sources, Heatmap com zoom, scroll até o fim e imagens Discord/capa numa validação única.

### Sinais quantitativos a preservar como baseline
- 1.163 requests / 62 falhas; PopularManga 39/323, ResolveMediaEntry 12/100, LatestUpdates 11/91.
- Library load 3.455 ms; GraphQL Library 1.765–2.249 ms; loaders de métricas 1.407–2.204 ms; frame gap do scroll 323,7 ms.
- MangaDex PT-BR 4.673 ms; StorageInfo 12.023 ms; dois fetches de capa em `static.mfcdn.cc` expiraram em 15 s.
- Backend resolve Berserk: media 13188, MangaBall `all`, source ID `1448906013733277368`, `sql: no rows in result set`.

### Proteções
- Perfil Moku Test isolado apenas; não apagar/resetar/importar dados e não tocar no Moku normal ou Suwayomi original.
- Sem merge do PR #1 do Tsunagu; sem alterações em main/upstream.
- `PROJECT_CONTEXT.md` e `CURRENT_HANDOFF.md` dos dois forks devem continuar byte a byte idênticos.


## Checkpoint de continuidade — diagnóstico por source e otimização da Biblioteca (26/12/2026)

### Código no branch
- Moku HEAD `6d6c7701757bc570ca8f5cf49bf03c44872a86ca`: Popular global interleave com concorrência 4 e teste; scroll frame sampler contínuo; Performance JSON schema v3 com resumo por source e operação.
- Tsunagu HEAD `e7b7774d1cdb6f6f7faf3a3f4a89f9f32cd4e7ed`: migration 0044 para índice composto de capítulos por media/source/number; teste de migration; benchmark diagnóstico.
- As correções anteriores de Heatmap, variante do Preview, fontes indisponíveis/migração e recuperação de source variante do Berserk continuam incluídas. Não regredir esses commits.

### Validação automática
- Moku Desktop Validation run `51916134413`: success no SHA Moku `6d6c770`.
- Tsunagu CI push run `51915419149` e PR run `51915424039`: success no SHA exato `e7b7774`, incluindo benchmark e cross-compile.
- Moku Windows Installer run `51916134419`: gate de CI Tsunagu e componentes Go/Rust/frontend/sandbox/runtime passaram. No último checkpoint, Tauri Windows ainda estava compilando; nenhum Setup foi aprovado/entregue neste ponto. Retomar pelo passo Tauri, depois manifesto, upload e inspeção de artefato.

### Baseline e ressalvas
- Review anterior: 1.163 requests / 62 falhas; PopularManga 39/323, ResolveMediaEntry 12/100, LatestUpdates 11/91; Library 3.455 ms; DataLoader metrics 1,4–2,2 s; frame-gap 323,7 ms (métrica anterior baseada em eventos, não RAF); Berserk/MangaBall falhou com SQL no rows.
- Benchmark sintético: loader agregado mediana ~56,38 ms/48 mídias e ~116,53 ms/100, vs quatro queries ~1.083,37 ms e ~2.282,12 ms. Fixture de uma source por mídia; não é medida do banco real nem isolamento do índice.
- Popular espera o source pool completo para intercalar; verificar time-to-first-card. Scroll instrumentation nova não é correção do scroll. O índice é aditivo e precisa ser validado no perfil real, sem atribuir a ele toda a melhoria do benchmark.

### Próximos passos
1. Fechar/validar o Setup do run `51916134419` e conferir que seu manifesto fixa Moku `6d6c770`, Tsunagu `e7b7774` e CI Tsunagu `51915419149` ou `51915424039` no SHA exato.
2. Inspecionar ZIP, conteúdo, manifest, sidecar SHA-256 e binário x64 antes de compartilhar.
3. Executar uma única rodada manual no perfil Moku Test isolado: PT-BR/EN/ALL + Berserk/MangaBall; Popular Preview/ordenação/Shuffle; migração de sources indisponíveis; Heatmap/zoom; scroll até o fim e volta; primeira carga de extensões; Discord e latência de capas.
4. Exportar Performance JSON v3 e Backend Log após a rodada se os problemas persistirem. O JSON agora identifica Popular/Latest/Search por source; não inclui erros brutos.

### Proteções
- Não mexer no perfil Moku principal, no Suwayomi original ou em dados de biblioteca; nada de reinstalação destrutiva/import/export.
- Sem alterações em main/upstream e sem merge de PR #1.
- PROJECT_CONTEXT.md e CURRENT_HANDOFF.md devem continuar byte a byte idênticos nos dois forks.



## Checkpoint final — Setup integrado pronto para aceitação manual (26/12/2026)

### Fonte da verdade
- Moku code SHA: `6d6c7701757bc570ca8f5cf49bf03c44872a86ca`.
- Tsunagu SHA: `e7b7774d1cdb6f6f7faf3a3f4a89f9f32cd4e7ed`.
- Moku Desktop Validation run `51916134413`: success.
- Tsunagu CI push `51915419149` e PR `51915424039`: success no SHA exato; o manifesto fixa run PR `51915424039`.
- Moku Installer run `51916134419`: success, todas as etapas completas.

### Setup e integridade
- Artifact ID `17899828137`, nome `Moku-Test-Windows-x64-6d6c7701757bc570ca8f5cf49bf03c44872a86ca`; expiração `2027-01-09T07:45:27Z`.
- ZIP SHA-256 `c8679eca27fcf3345e42c049a20e3cb21f4ad5f73a36e7dc5570a44d449a5ff2`; três arquivos somente (manifest, Setup, checksum), teste ZIP sem erro.
- Setup `Moku-Test_0.16.0_x64-setup.exe`, 125,016,365 bytes, SHA-256 `731e98dd6f4068d5a6167ec7b48889d05510e142a9804c18af41ab8a51b0439f`; manifesto, sidecar e binário extraído conferem.
- Manifesto fixa Moku `6d6c770`, Tsunagu `e7b7774`, Tsunagu CI `51915424039`, tested commit exato e `MOKU_TEST_BUILD=1`. Build x64 NSIS com hooks Test sem ações globais de processo/firewall.

### Código incluído e cautelas
- Inclui correções de variantes PT-BR/EN/ALL, Preview, source recovery, unavailable sources/migration, ActivityHeatmap e Shuffle já implementadas após o review anterior.
- Inclui Popular global interleave com pool concorrente 4, scroll RAF instrumentation, Performance JSON v3 agregado por source e migration 0044 de métricas de capítulos por media/source/number.
- Benchmark é sintético e não isola a contribuição do índice 0044. Scroll instrumentation não garante scroll corrigido; Popular global pode elevar time-to-first-card. Ambos são pontos de aceitação.

### Próxima ação
- Uma única rodada no perfil Moku Test isolado, cobrindo Berserk/MangaBall + PT-BR/EN/ALL; Preview/chapters, Popular order/Shuffle/time-to-first-card; migração; Heatmap/zoom; scroll fim/retorno; lazy extension errors; Discord artwork/capas.
- Se persistir, exportar Performance JSON schema v3 e Backend Log. Não repetir o review na build antiga e não tratar o pacote como funcionalmente aprovado antes do teste Windows.
- Proteções: não tocar Moku normal, Suwayomi original ou dados da biblioteca; não resetar/importar/exportar/apagar; sem main/upstream/merge de PR #1. Manter estes handoffs byte a byte idênticos.

## Checkpoint de continuidade — correções PT-BR/EN, foldering e Home (26/12/2026)

### HEADs dos forks
- Moku work/windows-desktop: ed4ffcb86e667a3333808ce3997b793a1aa62885.
- Tsunagu work/windows-desktop: fdcede825c1f2b32acd29614c472ab6809c40637.
- Build que o usuário está testando: Moku Test 0.16.0; Moku 6d6c7701757bc570ca8f5cf49bf03c44872a86ca + Tsunagu e7b7774d1cdb6f6f7faf3a3f4a89f9f32cd4e7ed.

### Commits desta rodada
Moku:
- 6ae869f: propaga ID exato @sourceId em rota base; teste PT-BR/EN.
- 9364e25: Installed language filter passa só variantes correspondentes; Shuffle/Revert em Popular e Recent/Latest com paginação e restauração da ordem original.
- ed4ffcb: helper compartilhado de variante usado por SeriesDetail e MediaPreview; labels coerentes; ajuste pequeno nos controles/label do Heatmap no zoom sem alterar grid.

Tsunagu:
- 5df0bcc: evita SetInLibrary redundante ao atribuir pasta a obra já salva e evita iniciar sandbox desnecessariamente.
- fdcede8: corrige o teste do fix (import database/sql e setup SQLite em Execs separados).

### CI
- Moku Desktop Validation 51924658874 em ed4ffcb: success.
- Moku Windows Test Installer 51924658505 em ed4ffcb: disparado automaticamente por push; estava em andamento no último checkpoint. Não baixar/distribuir sem inspeção completa de manifesto, ZIP, Setup e hash. Run intermediário 51924280639 foi cancelado.
- Tsunagu push 51924362055 e PR 51924366887 em fdcede8: em andamento; push sandbox success, backend build/vet/test em execução.
- Tsunagu PR run 51924341414 em 5df0bcc falhou por undefined: sql no teste novo; corrigido em fdcede8. Baseline e7b7774: push 51915419149 e PR 51915424039 success.

### Estado funcional e pendências
- Source ID mismatch: Moku preserva o ID exato da variante e mantém a proteção contra resolução que retorne outro media ID. Testar Source 97/Berserk antes de qualquer relaxamento.
- Idioma: SeriesDetail e MediaPreview compartilham seletor; labels acompanham a fonte consultada; Installed filter deixa de mostrar irmãos de outros idiomas. Testar Mangabal/X-Comic PT-BR e EN.
- Foldering: obra salva não recebe UPDATE redundante em added_at ao ganhar pasta; sandbox não inicia para título local/enriquecido. CI corrigido ainda pendente no checkpoint.
- Shuffle/Revert: preserva ordem canônica, incorpora novas páginas e permite retorno à ordem original. Teste manual pendente.
- Home 125%: somente cabeçalho do heatmap dimensionado conforme zoom; grid/calendário preservados. Scroll da Biblioteca não confirmado: usuário estava com carga em background.
- Ambiência extra em preview/detail e Highlights ainda são próximos itens de design/implementação.
- Não criar build/installer nesta rodada para estes ajustes. Workflow Windows foi disparado automaticamente por push; nenhum artefato inspecionado ou entregue.

### Próxima tarefa
1. Confirmar CI atualizado do Tsunagu fdcede8 e corrigir qualquer falha real antes de considerar o fix concluído.
2. Confirmar resultado de Moku Desktop Validation/installer automático. Não distribuir Setup sem inspeção do artefato.
3. Depois do CI verde, preparar rodada manual única no Moku Test isolado: Source 97, variantes PT-BR/EN, Installed filter, Shuffle/Revert, foldering e Home zoom. Não tocar perfil principal nem dados Suwayomi.
4. Só depois da aceitação dos fixes fechar marco e decidir o agrupamento seguinte para Highlights e ambiência.

## Checkpoint aprovado — escopo Home, separação por repositório e Chapters (26/12/2026)

### Ordem acordada
1. Fechar regressões atuais e concluir Home Highlights + sinopse/descrição + ambiência.
2. Fazer a separação real por repositório em Moku/Tsunagu como última etapa da arquitetura de extensões.
3. Só então iniciar Chapters com tradução e upscale.

### Home — requisitos registrados
- Highlights com engrenagem/configurações, até 10 itens e no máximo 5 pins.
- Fontes: últimas lidas, últimas adicionadas, Popular Now com seleção de sources, aleatório, mais lidas e biblioteca/pasta escolhida.
- Mostrar a descrição/sinopse do item em destaque. O HeroStage atual já apresenta heroManga.description em Markdown; preservar e integrar esse conteúdo ao sistema de Highlights, sem fetch bloqueante.
- Ambiência configurável Off/Home/Home + Preview/All title pages, padrão Home. Reutilizar o backdrop já em cache, blur + scrim e cor dominante extraída/cacheada uma vez. Nada de wallpaper global ou processamento de imagem em cada render.
- Cache/TTL, deduplicação por media ID, refresh background e sem fan-out de todas as fontes ao abrir Home.

### Separação de repositórios — requisito futuro
- O usuário quer, por exemplo, MangaDex Repo A e MangaDex Repo B como extensões separadas e simultaneamente instaláveis. Obras salvas no A continuam no A; novas obras do B não podem sobrescrever identidade, chapters ou estado instalado de A.
- Diagnóstico confirmado: em produção ainda existe UNIQUE(package_name) na tabela extensions, ON CONFLICT(package_name) nos upserts e PRIMARY KEY(package_name, source_id) em extension_source_variants. O index sync ignora uma cópia de package_name que pertence a outro repo. Campos repository_key/provenance já existem em migrations 0041/0042; teste repository_archive_composite_test.go simula chaves compostas desejadas, mas não é migração de produção.
- Solução precisa usar repository_key + package_name + source_id para variant identity e repository_id + package_name para extensão, com migration real e atualização de todos os triggers/queries/API/UI. Passar extensão/repositório exatos em Search/Preview/chapters/install/update/uninstall/attach; não usar lookup ambíguo por package name.
- Preservar extension IDs/runtime IDs/instalação existente, media IDs e toda a biblioteca (media_sources, chapters, leitura/progresso/bookmarks/downloads, folders/tags/genres, capas, links e trackers). Nova cópia de outro repo ganha linha/ID/runtime independente. Backfill só quando o repo for comprovável; fontes ambíguas ficam unknown, não adivinhar nem auto-merge por título.
- Fazer teste descartável + backup/rollback antes de aplicar. Aceitação precisa cobrir duplicatas iguais, IDs de source iguais em repos diferentes, ciclo independente de instalação, archive/re-add, import/export e preservação de mídia antiga.

### Chapters — após repository isolation
- Tradução e upscale serão a etapa seguinte, não começar antes da separação estar CI-verde e aceita.
- Tradução opcional, preservar original, permitir retorno/comparação e cache por capítulo/página/idioma/versão.
- Upscale opcional, preservar original, cache por página/configuração e processamento fora do caminho crítico; app/reader funciona rápido com os recursos desligados.
- Pesquisar provedor/método, custo computacional e UI quando a etapa for iniciada; sem adicionar dependência pesada antecipadamente.

### Estado de CI conhecido
- Moku Desktop Validation 51924925669, SHA 0e750a7: success.
- Tsunagu push 51924362055 e PR 51924366887, SHA fdcede8: success; Tsunagu PR 51924946574, SHA documental ed85432: success.
- Moku Windows Test Installer 51924658505 no Moku ed4ffcb: gate Tsunagu, checkout, Go/Rust/Node/pnpm, backend, sandbox JAR, runtime Java e staged validation passaram; Tauri/Windows ainda compilando no último check. Nenhum pacote verificado/entregue.
- Moku/Tsunagu PROJECT_CONTEXT.md e CURRENT_HANDOFF.md devem permanecer byte a byte idênticos. PR #1 permanece draft; sem merge, sem main/upstream.

### Próxima execução
- Continuar validando Source 97, idiomas, foldering, Shuffle/Revert e Home zoom/scroll no Moku Test isolado.
- Então implementar Highlights + integração da descrição/sinopse + ambiência, com testes/cache e sem afetar first paint.
- Só depois de teste manual satisfatório da Home iniciar migration e UI de separação por repositório, com backup/rollback e fixtures reais de duplicatas.

## Correção de escopo — Missing Chapters e apresentação do upscale (26/12/2026)

- **Contagem de páginas/imagens por capítulo:** descartada; o usuário não tem interesse nesse recurso. Não incluir em roadmap ou UI.
- **Missing Chapters:** já existe. A pendência é acelerar cálculo/consulta e exibição, sem recriar a função ou acrescentar chamadas externas que atrasem a ficha.
- **Nitidez/tamanho do upscale:** o requisito é específico para derivados 2x/4x. Um derivado de maior resolução deve ser apresentado aproximadamente nas mesmas dimensões físicas/visuais que a página original teria, evitando que fique enorme no leitor.
- Manter o original e o master upscaled integralmente intactos. Aplicar o fator inverso apenas na renderização, em uma etapa de alta qualidade; não gerar nem salvar uma cópia reduzida/reencodada do derivado. Ao ampliar, continuar usando o master completo.
- Downsampling para caber na mesma quantidade de pixels de tela combina amostras e não preserva matematicamente cada pixel individual; o requisito é zero perda destrutiva dos arquivos e nenhuma degradação visual perceptível evitável.
- Não transformar isso numa tarefa genérica de nitidez de zoom de imagens originais. É parte do fluxo de upscale e do modo **Tamanho visual original**.


## Atualização de retomada — Home Highlights e ambiência (26/12/2026)

### Estado de código e validação

- **Moku HEAD:** 6c635e3b3f69bfdb749443006d03a4c99fc59d9d, branch work/windows-desktop.
- **Moku Desktop Validation:** run 51931907403 completed/success. Svelte/TypeScript, i18n, unit tests e production build passaram no SHA exato.
- **Windows Test Installer:** run 51931907390 ainda em execução no último checkpoint. Gate do Tsunagu e checkout dos SHAs exatos passaram; nenhuma build ou artefato foi entregue/inspecionada ainda. Não usar pacotes de SHAs intermediários.
- **Tsunagu HEAD:** c7cd05bb64cd6e815028b0ad10cfabab22456e5a; nenhum código funcional alterado neste marco.

### O que está implementado

- Home Highlights pela engrenagem no Hero; até dez itens e cinco pins de obras da biblioteca; settings persistentes via Settings atual, sem migration.
- Feeds: Recently read, Recently added, Popular Now com seleção de sources e Select all/none, Random, Most read by you, biblioteca/pasta.
- Pins sempre primeiro; ordem fixa dos feeds; dedupe por media ID e chave de título normalizada.
- Popular só consulta sources escolhidas, concorre no máximo três, respeita filtros/ordem de idioma global, snapshot in-memory TTL 10 min e stale-while-revalidate.
- Rotação default 8s configurável; pause por hover/foco/modal. Auto-rotation não consulta capítulos; capítulos são carregados só no item inicial e navegação manual.
- Sinopse continua Markdown. Se ausente no item ativo, metadados são buscados em background apenas para esse item, sem fan-out e sem bloquear first paint. Sem sinopse, sem espaço vazio.
- Ambiência Off/Home/Home+Preview/All title pages, default Home; componente compartilhado com blur/scrim e cor dominante extraída de amostra 16×16 durante idle, cache LRU 128 em memória e fallback accent.
- CI cobre model/settings, feeds, dedupe, cache TTL e dominant color.

### Limitações a respeitar

- Most read usa as sessões de leitura disponíveis no cliente (máximo atual 1.000), não uma agregação vitalícia por mídia.
- Cache Popular/cor é em memória, não persistente em disco.
- Dedupe por título é heurístico; observar falsos positivos em edições diferentes com mesmo título.
- A ambiência é controlada pela engrenagem da Home, não por um painel geral separado.
- Nenhuma validação visual/manual no Windows ainda; não declarar a Home aceita.

### Próxima tarefa

1. Acompanhar o run 51931907390; só disponibilizar Setup depois de confirmar sucesso, manifesto, SHA-256, Setup x64 e SHAs Moku/Tsunagu.
2. Instalar apenas no Moku Test isolado e executar a rodada manual descrita no fim da seção 32 de PROJECT_CONTEXT.md.
3. Corrigir regressões que surgirem e manter CI verde.
4. Somente após aceite manual da Home, iniciar migração de identidade composta e UI de extensões/repositórios. Chapters (tradução/upscale/Prepare Chapters) permanece depois desse marco.


## Atualização final do bloco — cache stale e SHAs definitivos (26/12/2026)

- Moku código: 26a6740f9fe0a7831e1b4dcb6989f0053ecd63ec. CI run 51932415694: **completed/success integral**, com Svelte/TypeScript, traduções, unit tests e production frontend build.
- Correção incluída: falha de todas as fontes selecionadas em Popular Now não apaga snapshot stale válido. Só uma resposta bem-sucedida (inclusive resposta vazia legítima) substitui o cache. Teste próprio passou.
- Tsunagu branch HEAD: fe2064673d318224e384143169a84d476c7846b0, documentação sincronizada, sem código funcional novo. A CI desse SHA está no run 51932269953: sandbox success; backend build/vet/test e cross-compile ainda em andamento no último checkpoint.
- Windows Test Installer run 51932415662, exato Moku SHA 26a6740: **in_progress**, aguardando o gate de CI do Tsunagu. Nenhum artefato foi inspecionado ou liberado.
- Moku/Tsunagu PROJECT_CONTEXT.md e CURRENT_HANDOFF.md permanecem byte a byte idênticos pelos mesmos Git blob SHAs nos dois forks. O próximo trabalho imediato é acompanhar o gate do Tsunagu e o Setup; depois, validação manual no Moku Test isolado.


## Setup Moku Test — concluído e artefato verificado (26/12/2026)

- **Workflow:** [Moku Windows Test Installer #51932415662](https://github.com/mYagoSec/Moku/actions/runs/51932415662), completed/success.
- **Artefato:** ID `17907335218`, nome `Moku-Test-Windows-x64-26a6740f9fe0a7831e1b4dcb6989f0053ecd63ec`.
- **EXE:** `Moku-Test_0.16.0_x64-setup.exe`, 125,030,017 bytes.
- **SHA-256:** `2c7f853578a3bee24ce72b7cf03c1ed2b659d195728226f0196105adf9b39235`. Conferido contra o manifesto, sidecar e cálculo do arquivo após download.
- **Layout ZIP:** somente EXE, .sha256 e BUILD-MANIFEST.txt na raiz. Sem ZIP aninhado/wrapper adicional.
- **Moku code SHA:** `26a6740f9fe0a7831e1b4dcb6989f0053ecd63ec`.
- **Tsunagu tested SHA:** `fe2064673d318224e384143169a84d476c7846b0`, CI run `51932269953` success completo.
- **Target x64 comprovado pelo log:** Tauri build/Cargo target `x86_64-pc-windows-msvc`, NSIS `Target: x64`. O bootstrapper NSIS tem PE32 x86-unicode, mas contém build x64; isso é normal para o stub NSIS.
- `MOKU_TEST_BUILD=1`; hooks NSIS de teste não executam ações globais em processos/firewall.
- Artifact SHA-256 ZIP: `fde8585bde19dc2c23c3a6a8ba861feb4b0f29b517ce067b4e69e1e663e3148e`.

### Próxima rodada

Instalar no ambiente isolado Moku Test e validar: persistência após reinício; 1/10 destaques; cinco pins; seis feeds e ordem/dedupe; Popular com uma/várias fontes, Select all/none e falha de fonte; pasta; rotação/pausa; sinopse com e sem metadata; quatro modos de ambiência em Home, Preview e ficha; zoom 125/150%, scroll, contraste e CPU/RAM. Confirmar ausência de carregamento de capítulos em lote na rotação automática. Não resetar nem modificar o perfil principal ou dados do Suwayomi. Só após aceite manual avançar para separação de repositórios.


## Retomada — correções após review de uso (26/12/2026)

- SHAs finais de código: Moku `a7ffffa97503ef8ceac4c69eba10771b3a2cd496`; Tsunagu `54b613afd2150ff9884a100f6570b64e03a65ff8`.
- Moku Desktop Validation `51945443445`: success integral. Tsunagu CI `51944639835`: success integral (backend, cross-compile e sandbox).
- Moku Installer `51945443433`: ainda construindo o sandbox JAR no último checkpoint; aguardar finalização e só então baixar/conferir manifesto, SHAs, layout ZIP e checksum. O Setup #36 é anterior e não deve ser apresentado como versão com estas correções.
- Corrigido o caminho de migração/attach que reutilizava fonte legacy sem persistir o `SourceID` PT-BR; agora `Attach` atualiza a identidade se o ID da variante estiver ausente/diferente, mesmo quando o extension row é o mesmo. Teste cobre attach na mesma obra e merge entre obras.
- Moku infere uma única variante instalada do mesmo pacote/idioma para registros legacy sem `sourceId` e força refresh exato do inventário; ambiguidades e pacote-less continuam sem inferência. Variante única não dispara refresh repetido.
- Novels: `sourceId=0` legítimo aceito só em `NOVEL`, idioma/nome recuperados do `NovelPlugin`.
- Home: ambiência Off/On apenas na Home; barra de progresso da rotação, ícones Popular com fallback e modal de altura fixa/scroll interno.
- Leitor: fit ao tamanho da janela e normalização conservadora de páginas; preservação de posição durante reflow do longstrip.
- Próxima etapa é validar no Moku Test isolado os casos reais de Xcomic/MangaBowl/novels e o scroll/leitor. Ainda não existe aceite manual. Perfil normal/Suwayomi intocados; repository isolation continua bloqueado até o usuário aceitar a Home e as correções atuais.
