# PROJECT_CONTEXT.md — Moku + Tsunagu

> Documento principal de continuidade do projeto. Deve ser lido no início de qualquer nova conversa que continue este trabalho. Existe uma cópia deste arquivo na raiz dos dois forks. As duas cópias devem permanecer coerentes e ser atualizadas sempre que houver uma mudança importante, decisão, requisito, teste ou descoberta.

**Última revisão:** 17/12/2026  
**Estado atual:** biblioteca real importada e conferida no Moku Test isolado (453 obras; auditoria do .tachibk confirmou 67.185 capítulos, 820 históricos e 423 imagens em cache, com 30 sem bytes locais); biblioteca original intacta. Remoção de filtros de conteúdo concluída. Fase 2 de navegação por fonte implementada, mas validação manual no Windows pendente. Pesquisa global agrupada por fonte; AND/OR, metadados ausentes, filtros combinados, enriquecimento progressivo, shuffle local, histórico global local, atalhos de autor/artista e paginação independente do Popular Right Now implementados. Moku CI #49946010342, #49957914312, #49958501187, #49959077127, #49959720376, #49960705418 e #49961249431 passaram; o último concluiu diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build estático. Tsunagu sem alteração funcional nesta rodada; backend/sandbox CI #49922700263 aprovado. As decisões aprovadas em 17/12/2026 estão em implementação incremental: histórico recente independente por fonte concluído; contagem de capítulos e indicador conservador de lacunas integrados à busca global e à busca da migração; fluxo Show entry/Migrate na busca de migração implementado e validado; restauração da busca global por palavra-chave após abrir uma ficha completa implementada e validada; filtros por obra (ordenação, lido/não lido, baixado/não baixado e favoritado/não favoritado, além dos filtros de scanlator já existentes) também implementados e validados em CI; diagnósticos de duplicatas por nomes normalizados/metadados, capas ausentes e fontes originais removidas agora implementados no painel da biblioteca; detector de lacunas na biblioteca implementado no painel, com fallback para fontes alternativas anexadas quando a origem falha; CI aprovado. Migração em lote agora pesquisa até três páginas por fonte, permite correspondência manual por obra e cancelamento individual; restauração de estado nas abas Tag, Source e Popular implementada e validada em CI; rascunho de revisão da migração em lote preservado ao fechar/reabrir o modal, com revalidação de destinos instalados; retomada de jobs persistentes também recupera a conclusão ocorrida enquanto o modal estava fechado e preserva os dados mínimos de capítulos/bookmarks para concluir a transferência sem repetir itens já processados; validação manual no Moku Test/Windows segue pendente. Correção dos filtros GraphQL de Source/Tag implementada em Moku (commit cddf41542c7a593d4a21aca3276cd28bcdc888b8) e CI #143 aprovado; validação manual no Windows pendente. Correção das variantes multi-idioma `ALL` em andamento: Tsunagu expõe cada Source ID como variante própria no Browse e encaminha Search/Popular/Latest/Filters/Source Preferences/ResolveMedia para a variante exata; a variante preferida mantém seu ID numérico antigo para preservar configurações existentes. Commit funcional atual `180a9757e9cb6b479f7e688422f76ca91fc96288`; CI #100 (push) e #101 (PR) sobre este commit em execução; validação manual no Moku Test/Windows pendente.

## 46. Leitura correta de variantes multi-idioma e recuperação de fontes importadas (17/12/2026)

### Sintoma e causa
- Obras salvas de uma extensão multi-idioma podiam falhar ao abrir capítulos com “no installed source has this chapter”, mesmo quando o APK/JAR estava instalado.
- O carregador Kotlin só conservava a variante preferida (normalmente inglês) de SourceFactory/AnimeSourceFactory; as demais fontes criadas pelo mesmo pacote eram descartadas.
- O banco mantinha um único extensions.source_id por pacote, enquanto cada idioma pode ter seu próprio Source ID. A importação Mihon podia guardar uma fonte indisponível com o ID original, mas sem package_name, o que impedia uma reconexão posterior baseada só no pacote.
- A busca/criação de títulos também precisava tratar duas variantes do mesmo pacote/URL como fontes diferentes de uma única obra, não como duas obras duplicadas.

### Correções no Tsunagu
- sandbox/src/main/kotlin/tsunagu/loader/ExtensionLoader.kt: LoadedExtension conserva todas as fontes criadas pela factory, mantendo inglês como variante preferida compatível.
- sandbox/src/main/kotlin/tsunagu/registry/ExtensionRegistry.kt: RPCs com packageName@sourceId selecionam a implementação linguística exata.
- sandbox/src/main/kotlin/tsunagu/grpc/ExtensionServiceImpl.kt: loadExtensions e listLoadedExtensions publicam todas as variantes.
- Migrações 0034_extension_source_variants.sql a 0036_relink_imported_language_sources.sql: catálogo persistente por pacote/Source ID, idioma, ícone e metadados; reconexão tanto de variantes já conhecidas quanto de imports antigos com package_name vazio.
- backend/internal/sync/sync.go: persiste o catálogo completo; sincroniza capítulos com o Source ID específico; resolve metadados e detalhes pela variante correta.
- backend/internal/db/queries/chapters.sql: o contexto de capítulo encaminha packageName@sourceId e continua legível quando a extensão não está instalada.
- backend/internal/titles/titles.go: variantes do mesmo pacote/URL reutilizam uma única linha de obra e criam linhas de media_sources separadas, com listas de capítulos independentes.
- backend/internal/db/queries/media_sources.sql e backend/internal/api/graph/sources.graphqls: expõem nome, Source ID, idioma e ícone da variante, além de indicar corretamente disponibilidade.
- Importação de backup: quando a fonte volta a ser reconhecida, a busca agora encontra o registro por Source ID original e URL, completa extensão/pacote e reutiliza a mesma obra em vez de criar duplicata.

### Correções no Moku
- src/lib/components/media/manga/MangaReader.svelte, PageView.svelte e ReaderControls.svelte: mostram a fonte/idioma da obra; o erro de fonte ausente apresenta nome, ícone e atalho para a área de extensões.
- src/lib/server-adapters/tsunagu/library.ts e src/lib/server-adapters/types.ts: consultam e tipam sourceId, extensionIconUrl e extensionLang, carregando também media.sources ao abrir a obra.
- SourcesPanel.svelte: lista as fontes com seus ícones e idiomas, mesmo quando uma delas não está disponível.

### Testes e estado
- Testes adicionados/atualizados:
  - backend/internal/titles/titles_test.go: duas variantes do mesmo pacote/URL compartilham a mesma obra, mas mantêm fontes e rotas de capítulo distintas; também valida a reconexão de uma fonte importada sem pacote.
  - backend/internal/db/extension_source_variants_test.go: testa reconexão no primeiro cadastro de variante e na atualização de uma variante de catálogo já existente, conferindo disponibilidade, idioma PT-BR e ícone.
- Moku: branch work/windows-desktop, HEAD f8c0ebd17ba7a4c5203e3c55fe93b40d244639c3; CI #50087818334 concluído com sucesso.
- Tsunagu: branch work/windows-desktop, commit funcional 994790b2168cbf1f682c4e53f14e30a4dd5bdd31; CI #50097405947 concluído com sucesso: backend build/vet/test, cross-compile e sandbox gradle test. O commit posterior db634b008ca5810eb9de603674e3dad431d60bfc altera apenas PROJECT_CONTEXT.md.
- Os commits funcionais mais recentes do Tsunagu incluem d6fd0ded06ebd4b01703cdc093566f61dac78277, 6763d701d74f606d6143350a807b536772fee555, b87677d030c7be2e5fb71739f8d099d9a0d67bc2, 6dea758ed263c763d5649a874716d422d24259b8, 6863ec4053c67ccfd95487c329ee8ba2a59439e4, c2111e6af9726bb1d2ab2005f01854de3e3acaad, 2a37f93447c42af8c7a6fc1dddedd27909c54121 e 994790b2168cbf1f682c4e53f14e30a4dd5bdd31.
- Validação manual no Windows continua pendente: instalar uma build com estes commits, abrir uma obra salva da variante portuguesa e outra de variante inglesa/ALL; confirmar sincronização de capítulos, carregamento de páginas, nome/ícone/idioma e comportamento quando a extensão é removida e reinstalada.
- Nenhum banco de dados da instalação original do Suwayomi foi acessado ou alterado. As migrações serão aplicadas apenas quando uma build nova do Tsunagu for iniciada no ambiente correspondente.

## 47. Correção de filtros GraphQL recursivos em Source e Tag (17/12/2026)

### Causa confirmada
- O frontend Moku consultava FilterNode usando o fragmento GraphQL FilterNodeFields, que tentava espalhar a si próprio em GroupFilter.children.
- Como GraphQL não permite ciclos de fragmentos, a consulta era rejeitada com o erro observado pelo usuário ao abrir filtros de uma fonte. A mesma consulta alimenta filtros nativos de Source e Tag.

### Implementação no Moku
- src/lib/server-adapters/tsunagu/discovery.ts: removido o fragmento autorreferente; filterOptions agora incorpora uma seleção de campos finita.
- src/lib/server-adapters/tsunagu/filterQuery.ts: novo gerador de seleções inline para todos os tipos de FilterNode (HeaderFilter, SeparatorFilter, SelectFilter, TextFilter, CheckBoxFilter, TriStateFilter, SortFilter e GroupFilter).
- A consulta suporta até 8 níveis de grupos aninhados. Na fronteira, busca os __typename dos filhos; se a árvore tiver mais conteúdo além da profundidade coberta, a função sinaliza erro explícito em vez de apresentar filtros parcialmente truncados.
- src/lib/server-adapters/tsunagu/filterQuery.test.ts: seis testes verificam ausência de fragmento recursivo, cobertura de todos os tipos/campos, profundidade suportada, detecção de profundidade excedida, grupo vazio e entradas incompletas.

### Commits e validação
- Moku work/windows-desktop: commit final cddf41542c7a593d4a21aca3276cd28bcdc888b8 (fix(filters): correct finite filter query selection syntax). Os commits anteriores da mesma correção foram 412fe8093cf063a4b790231b06b39bdf8258ea84 e 5b90baf68f837ef5a42deefd4a05b4e8392dd0cf; a validação abaixo corresponde ao commit final.
- Moku GitHub Actions Moku Desktop Validation #143, run 50123138140: success. Passaram instalação congelada de dependências, diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build estático de produção.
- Tsunagu não recebeu alterações funcionais nesta etapa. Branch permanece em 35157b0ddb8ba98c909d7decee7fd469a476d22b; o PR de validação #1 permanece aberto como draft e não deve ser mesclado. O CI push/PR mais recente documentado, #96, passou nos jobs backend e sandbox.
- Nenhum instalador foi gerado. Nenhum banco, backup ou arquivo da biblioteca original do Suwayomi foi acessado ou modificado.

### Validação manual pendente
- No Moku Test/Windows, abrir os filtros nativos de uma fonte e confirmar que não aparece mais o erro de fragmento GraphQL.
- Testar os controles Select, Text, CheckBox, TriState e Sort, incluindo pelo menos um grupo aninhado; aplicar os filtros em Source e Tag e confirmar que os resultados são filtrados pela fonte corretamente.
- Caso alguma extensão produza árvore com mais de 8 níveis de grupos, a UI deve apresentar o erro explícito de profundidade, não filtros incompletos. Aumentar o limite somente se houver exemplo real e teste correspondente.

### Próxima tarefa
- Seguir a prioridade P0 seguinte do plano: separar as preferências/controles de fontes habilitadas no Popular das fontes participantes da pesquisa global. As duas listas devem persistir de forma independente e alterações numa não podem remover resultados da outra.


## 48. Exposição das variantes linguísticas ALL no Browse e resolução exata por Source ID (17/12/2026)

### Causa confirmada
- O catálogo de variantes multi-idioma já era persistido em extension_source_variants, mas a consulta GraphQL installedExtensions devolvia somente a linha principal de extensions (um idioma/Source ID preferido).
- O Moku usa o id recebido em installedExtensions como identificador da fonte ao pesquisar, consultar Popular/Latest, carregar filtros e abrir uma obra. Como o identificador era somente o ID principal da extensão, as outras variantes não eram apresentadas como idiomas próprios e as chamadas podiam cair na fonte preferida, em vez da variante da obra.
- O leitor já tinha a recuperação por packageName@sourceId no sandbox e o armazenamento do Source ID original nos capítulos; faltava propagar a identidade da variante desde a lista de fontes até os resolvers GraphQL.

### Implementação no Tsunagu
- backend/internal/api/graph/schema.resolvers.go: InstalledExtensions agora carrega/atualiza o catálogo de variantes das extensões instaladas e devolve cada Source ID atualmente registrado como uma entrada de idioma própria. Variantes indisponíveis preservadas para recuperação de backups não são anunciadas como instaladas.
- backend/internal/api/graph/convert.go: resolveExtension reconhece IDs compostos extensionDatabaseId@sourceId, valida que o Source ID pertence à extensão instalada e recupera idioma/metadados da variante; runtimeExtensionID constrói o identificador exigido pelo sandbox.
- Search, PopularManga, LatestUpdates, FilterOptions, SourcePreferences e SetSourcePreference agora enviam ao sandbox o Source ID selecionado. ResolveMedia chama ResolveMediaForSource com o Source ID exato.
- Compatibilidade: a variante preferida mantém o ID numérico antigo da extensão; somente variantes adicionais usam IDs compostos. Isso preserva favoritos e preferências já guardados pelo Moku para a fonte preferida.
- backend/internal/api/graph/extension_variant_test.go: cobre parsing de IDs de variantes, formato de ID do sandbox e preservação do ID numérico para a variante preferida.

### Commits e validação
- Tsunagu work/windows-desktop: commit funcional 51b3c250b759563d3e41f3d489a1177090af6836 (fix(extensions): preserve language variants through source browsing and reading) e ajuste de compatibilidade 180a9757e9cb6b479f7e688422f76ca91fc96288 (fix(extensions): preserve preferred variant source identifiers).
- CI anterior sobre 51b3c25: runs #98/#99. O job sandbox terminou com sucesso e build / vet / test do backend passou; cross-compile ainda estava em execução na última consulta.
- CI do commit final 180a975: runs #100 (push) e #101 (PR) estavam em execução na última consulta. Não registrar como aprovados até ambos os jobs relevantes concluírem.
- Moku não precisou de alteração funcional nesta etapa: seu Browse já usa o ID/idioma recebido em installedExtensions e encaminha o mesmo identificador nas operações de fonte.
- PR Tsunagu #1 permanece aberto como draft, base main; não mesclar.

### Validação manual pendente
- No Moku Test/Windows, instalar uma extensão multi-idioma que declare lang=ALL e confirmar que Browse apresenta as variantes com seus idiomas reais; conferir chips/seleção de idioma e lista Source em ALL, PT-BR e EN.
- Pesquisar uma obra e navegar pelo Popular/Latest em cada variante; abrir a obra encontrada em cada idioma e conferir que não aparece “fonte não instalada”, que a lista de capítulos sincroniza e que páginas/conteúdo abrem usando o Source ID certo.
- Abrir também uma obra da variante preferida e uma extensão antiga sem factory multi-idioma para confirmar compatibilidade. Reinstalar a extensão e conferir que a associação da fonte original continua íntegra.
- Nenhum instalador foi gerado; nenhum banco, backup ou arquivo da biblioteca original do Suwayomi foi acessado ou modificado.

### Próxima tarefa
- Depois de validar esta etapa, retomar la próxima prioridade P0 documentada: separar as preferências de fontes habilitadas no Popular das fontes participantes da pesquisa global, mantendo as duas listas independentes.
