# PROJECT_CONTEXT.md — Moku + Tsunagu (contexto ativo)

**Revisado em:** 20/12/2026  
**Objetivo deste arquivo:** ponto de entrada curto e autoritativo para continuar o desenvolvimento. Leia este arquivo e o README do repositório antes de trabalhar. O histórico detalhado foi preservado integralmente em [PROJECT_CONTEXT_ARCHIVE_2026-12-20.md](PROJECT_CONTEXT_ARCHIVE_2026-12-20.md); consulte-o somente quando precisar recuperar uma decisão, implementação ou teste histórico específico.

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
4. Não pedir informações/logs já fornecidos. O relatório de métricas e o Backend Log do teste #18 já foram recebidos; não pedir reenvio.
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

## 6. Estado verificado dos forks em 20/12/2026

- Moku HEAD documental: `cad5f0a3bb98db516a0d243fcef569a99e0373b9`.
- Tsunagu HEAD documental: `c4aaef82f2ea78c45cedba70aedbf81e12332296`.
- Os commits documentais anteriores passaram: Moku run `50692481342` (Desktop Validation, success); Tsunagu PR run `50692491944` (CI, success).
- Tsunagu PR #1 continua open/draft, base `main`, sem merge.
- Não foi gerado Setup #19. O teste integrado #18 é o baseline pendente de regressões; a próxima build deve agrupar correções reais e só ser preparada depois da validação de código/CI.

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

Hipóteses ainda não fechadas:
- A carga GraphQL de Library pode estar dominada por resolvers/campos/dataloaders e/ou paginação, não pela consulta SQL principal; medir cada parte antes de mudar seleção ou semântica.
- A disputa SQLite pode amplificar latência, mas é preciso identificar transações/escritores e provar a relação com Library.
- O carregamento das 76 extensões e startup sandbox pode afetar responsividade; descobrir exatamente o que bloqueia API/UI e considerar lazy/background startup com contratos corretos.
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

Critérios gerais: nenhuma falha silenciosa, nenhum resultado inventado, nenhuma recarga integral desnecessária, nenhum trabalho pesado de fundo dominando a interação, progressos/estados corretos e navegação precisa. Não prometer desempenho instantâneo sem medir, mas tratar qualquer espera de dezenas de segundos/minutos para UI local como bloqueio prioritário a explicar e corrigir.

## 11. Próxima tarefa exata

Continuar a investigação no código atual das branches, começando pelo caminho completo da query `Library` (GraphQL + resolvers/dataloaders + SQL) e pelas escritas SQLite concorrentes; paralelamente rastrear startup sandbox/FlareSolverr e a URL de capa inválida. Em seguida corrigir os fluxos de Search/Popular, navegação de resultado e leitor. Manter cada diagnóstico classificado como confirmado ou hipótese e adicionar testes de regressão. Não gerar novo instalador antes de concluir a rodada e passar CI.

## 12. Histórico e documentos de apoio

- Histórico completo e preservado, sem exclusão: [PROJECT_CONTEXT_ARCHIVE_2026-12-20.md](PROJECT_CONTEXT_ARCHIVE_2026-12-20.md).
- Plano ativo e conciso para feedback/regressões do Moku: [USER_FEEDBACK_AND_REMEDIATION_PLAN.md](USER_FEEDBACK_AND_REMEDIATION_PLAN.md).
- Histórico anterior desse plano, preservado: [USER_FEEDBACK_AND_REMEDIATION_ARCHIVE_2026-12-20.md](USER_FEEDBACK_AND_REMEDIATION_ARCHIVE_2026-12-20.md).
- `README.md` de cada repositório continua sendo a referência de instalação/desenvolvimento daquele projeto; ele não precisa duplicar o histórico nem a telemetria.
