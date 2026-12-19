# Feedback do usuário e plano de correção — Moku Test 0.16.0

**Data:** 17/12/2026  
**Origem:** teste manual feito pelo usuário no instalador Windows x64 Moku Test 0.16.0.  
**Status:** diagnóstico e especificação para orientar implementação. **Nenhuma correção funcional desta lista foi aplicada nesta etapa.**

Este documento complementa PROJECT_CONTEXT.md. Registra o que o usuário observou, os pontos de código já inspecionados, as causas confirmadas ou prováveis, decisões de produto e critérios objetivos de aceite. O plano se aplica genericamente às extensões; os nomes MangaDex, X Comic e Nyad são exemplos de regressão, não exceções especiais.

## 1. Resumo do teste

O usuário gostou da experiência geral e, em particular, da pesquisa global agrupada por fonte e do shuffle do Popular. A pesquisa global atual deve ser preservada como base e não pode perder fontes ou resultados por causa de um controle de Popular.

### Problemas observados pelo usuário

1. Ao abrir os filtros de uma fonte aparece: “Cannot spread fragment FilterNodeFields within itself. Retry”. A fonte abre e os resultados aparecem; o problema está no carregamento dos filtros.
2. Os controles para desligar fontes do Popular também as retiram da pesquisa global. O usuário quer controlar essas duas listas separadamente.
3. A pesquisa global mostra inicialmente apenas seis obras por fonte, mesmo quando a fonte devolveu mais resultados. Ele quer ver imediatamente todos os resultados que já chegaram na primeira página.
4. As capas, as contagens de capítulos, os detalhes, a tela de extensões e as ações de pasta demoram muito. Foram relatados tempos acima de 10, 20 e 30 segundos e, numa ação de pasta, perto de um minuto.
5. Não foi possível encontrar como migrar uma obra individual. O usuário quer uma ação clara “Migrar” na própria página da obra, com busca geral pelo título, Show entry para inspecionar e retorno ao mesmo ponto, e Migrate para efetivar a troca. Não quer confundir isso com Merge titles.
6. Os cartões mostram um total de capítulos ausentes, como 30, mas a lista de capítulos não mostra esse total nem o intervalo entre os capítulos que delimitam a lacuna.
7. Extensões com idioma All não aparecem ao filtrar PT-BR/inglês ou aparecem como uma única fonte rotulada “All”. O usuário quer separar os resultados por idioma sempre que a extensão oferecer uma forma real de identificar/filtrar o idioma, genericamente para qualquer extensão.
8. O botão rápido Add to Library de um resultado de fonte falhou com HTTP 404 num exemplo, embora a obra pudesse ser aberta e salva pela página de detalhes.
9. O usuário não quer Add to Library colocando obras automaticamente na lista geral sem organização. Quer escolher a pasta antes de salvar; Saved/All pode existir como uma opção explícita.
10. O menu Add to Folder no modal de detalhes fica recortado pelo próprio modal quando a lista de pastas é grande. Também falta uma confirmação clara do nome da pasta de destino.
11. O painel de diagnósticos já existe, mas o usuário não conseguiu encontrá-lo.
12. A Home ainda apresenta movimento/rolagem vertical indesejada. Precisa ajustar-se ao espaço real da janela e ao zoom, sem virar uma página web aninhada quando maximizada.
13. O usuário quer aviso quando uma extensão exigir e-mail, usuário, senha, token, cookie ou outra credencial.

### O que foi aprovado pelo usuário

- A pesquisa global agrupada por fonte foi considerada boa e deve ser mantida.
- O shuffle no Popular foi confirmado funcionando.
- A navegação da fonte abre e mostra as obras; o erro reportado nessa área é o filtro.
- A contagem de lacunas já aparece nos cartões de pesquisa, mas precisa ser explicada também no detalhe.
- O modal de migração em lote pareceu interessante, mas o usuário não conseguiu descobrir como iniciar a migração individual.
- O painel Diagnósticos não foi avaliado funcionalmente porque não foi encontrado.

## 2. Causas técnicas confirmadas e hipóteses

### 2.1. Filtros — fragmento GraphQL recursivo (P0, causa confirmada)

**Arquivo:** src/lib/server-adapters/tsunagu/discovery.ts  
**Símbolo:** FILTER_NODE_FRAGMENT / filterOptions.

O fragmento GraphQL FilterNodeFields inclui GroupFilter e tenta reutilizar a si próprio em children. GraphQL rejeita ciclos de fragmentos. Isso corresponde diretamente ao texto do erro observado, não é apenas uma hipótese.

O TagTab também consulta filterOptions para construir filtros nativos. Portanto, a falha pode afetar filtros de Source e a parte da busca por tags que dependa desses filtros.

**Correção proposta:**
- Remover o ciclo de fragmentos.
- Para árvores aninhadas, usar uma consulta GraphQL finita e não recursiva com profundidade máxima explícita, ou criar uma rota/serialização de backend que devolva a árvore como JSON. Não manter um fragmento cíclico.
- Validar profundidade/estrutura de entrada e preservar a conversão recursiva de FilterNode para FilterInput.
- Distinguir “a fonte não oferece filtros” de erro de rede/Cloudflare.
- Preservar fallback de Tag para extensões sem filtros nativos, sem inventar filtros que a extensão não oferece.

**Aceite:** consultas sem ciclos; testes para filtros simples, grupos aninhados, Select, Text, CheckBox, TriState e Sort; Source aplica filtros; Tag continua funcionando tanto em extensões com quanto sem filtros nativos.

### 2.2. Pesquisa global limitada a seis cartões (P0, causa confirmada)

**Arquivo:** src/lib/components/browse/KeywordTab.svelte.

O código usa GROUP_RENDER_PAGE = 6, reinicia kw_renderCount em seis quando a busca começa e renderiza apenas row.mangas.slice(0, kw_renderCount), aumentando o limite mais tarde por observador de rolagem. Isso explica por que uma fonte que informou 25 resultados mostra somente seis no começo.

O campo de pesquisa também usa debounce próximo de dois segundos, contribuindo para a espera antes de iniciar a consulta.

**Correção proposta:**
- Remover o limite inicial arbitrário de seis.
- Mostrar imediatamente todos os itens que chegaram na primeira página daquela fonte; a paginação adicional da API pode continuar progressiva.
- Reduzir o debounce para aproximadamente 200–300 ms e cancelar buscas antigas.
- Nunca deixar respostas de consultas anteriores substituírem a consulta mais recente.
- Não remover a paginação do backend nem carregar o catálogo inteiro de uma vez.

**Aceite:** se uma fonte devolver 25 resultados na primeira página, os 25 ficam visíveis imediatamente; digitação rápida não mistura resultados; páginas adicionais continuam carregando sem duplicação.

### 2.3. Fontes desligadas removem resultados da pesquisa global (P0, causa confirmada)

**Arquivo:** src/lib/components/browse/KeywordTab.svelte.  
**Configuração atual:** disabledSearchSourceIds.

kw_visibleSources filtra a lista usando disabledSearchSourceIds, e o controle do painel avançado grava essa preferência. Assim, desligar uma fonte nesse controle a remove da pesquisa global.

**Decisão do usuário:** visibilidade no Popular e participação na pesquisa global são duas opções independentes.

**Correção proposta:**
- Criar preferências distintas, por exemplo disabledPopularSourceIds e disabledSearchSourceIds, ou equivalentes positivos.
- A lista de extensões instaladas é a base; Popular e pesquisa global derivam subconjuntos independentes.
- Alterar o Popular não pode alterar a busca global, e vice-versa.
- Migrar as configurações antigas sem fazer fontes desaparecerem silenciosamente.
- Deixar claro na interface qual controle afeta Popular e qual afeta pesquisa global.

**Aceite:** desligar uma fonte do Popular não a remove da busca global; ligar/desligar a fonte apenas na busca global não altera Popular; ambos os estados persistem.

### 2.4. Fontes sem resultados: opção de ocultar (P1)

**Status em 18/12/2026 — implementado no Moku; CI aprovado; teste visual pendente.**

- O toggle “Somente fontes com resultados” já existia, mas a regra anterior mantinha erros visíveis mesmo ligado. Agora, com o filtro ligado, fontes continuam visíveis enquanto carregam, desaparecem depois de concluir vazias ou com erro, e permanecem visíveis quando retornam ao menos um resultado.
- Desligado, todas as fontes consultadas continuam listadas, incluindo vazias e falhas. O toggle é puramente de apresentação: alternar não dispara consultas nem muda a participação das fontes.
- Commit funcional: `f2ba9ef815fadb57f66d8605c4f65a5033a8197e` — `feat(search): filter empty sources and drag result rails`.
- Testes em `searchRails.test.ts` cobrem fontes carregando, vazias, com resultados e modo mostrar todas.
- A validação automática do commit #243 / run `50407851532` passou. A correção de acessibilidade posterior está no commit `bfc9f690c658f360e867949cfb06056d47890b63`; Actions #244 / run `50408269294` também **success**.
- A fonte permanece oculta apenas na apresentação; resultados/erros não são apagados do estado nem as consultas são refeitas.

**Validação manual pendente:** alternar o filtro com fontes vazias, em carregamento, com resultado parcial e com erro/Cloudflare no perfil Moku Test/Windows.


## 3. Pesquisa global: largura, idiomas e prioridade

### 3.1. Trilhos horizontais full-width por fonte (P1)

**Status em 18/12/2026 — implementado no Moku; CI aprovado; validação visual pendente.**

- A pesquisa por palavra-chave agrupa os resultados por fonte e agora mostra um trilho horizontal independente por grupo, usando a largura disponível sem limite fixo em pixels.
- Cada trilho funciona com trackpad, barra de rolagem e teclado; também permite arraste direto com o mouse. O estado de pointer/scroll é isolado em cada elemento, e o movimento acima do limiar de arraste suprime o clique do cartão para evitar abrir uma obra por acidente.
- Os trilhos têm região acessível, nome baseado na fonte e `tabindex=0`; `aria-pressed` do toggle representa o estado real.
- Commits funcionais: `f2ba9ef815fadb57f66d8605c4f65a5033a8197e` e `bfc9f690c658f360e867949cfb06056d47890b63`.
- `searchRails.ts` e `searchRails.test.ts` testam filtro de fontes, limiar do arraste, cálculo independente de scroll e limite esquerdo.
- Moku Actions #243 / run `50407851532` e #244 / run `50408269294`: **success**, incluindo diagnósticos, traduções, testes e build.

**Validação manual pendente:** 1920×1080, 2560×1080, janela estreita/restaurada; arraste de cada trilho, trackpad, barra, foco/teclas, clique após arraste e rolagem independente; confirmar que o último cartão alcança a extremidade direita.


### 3.2. Extensões com idioma All (P0)

Arquivos já inspecionados:
- src/lib/components/browse/Search.svelte
- src/lib/components/browse/KeywordTab.svelte
- src/lib/components/browse/SourceTab.svelte
- src/lib/components/extensions/Extensions.svelte
- src/lib/components/extensions/ExtensionFilters.svelte
- src/lib/server-adapters/tsunagu/extensions.ts
- src/lib/server-adapters/types.ts.

Hoje, KeywordTab aceita uma fonte LANG_ALL quando o usuário seleciona idiomas concretos, mas ainda a rotula como All. SourceTab, ao contrário, filtra com igualdade estrita e exclui a fonte All quando PT-BR ou inglês são selecionados. Isso corresponde aos problemas relatados.

**Correção proposta, genérica para todas as extensões:**
1. Modelar um destino de consulta por extensão + idioma solicitado, sem inventar uma nova identidade de extensão.
2. Inspecionar filtros e preferências nativas de cada extensão para descobrir se ela realmente aceita uma língua de catálogo/conteúdo.
3. Quando houver filtro de idioma, consultar separadamente cada idioma escolhido e apresentar resultados agrupados como extensão (PT-BR), extensão (EN) etc.
4. Quando não houver filtro, só separar resultados quando houver metadados confiáveis que identifiquem o idioma. Não duplicar a mesma resposta para rotulá-la artificialmente como português e inglês.
5. Se o idioma não puder ser determinado, mostrar “idioma não identificado” ou estado equivalente; não usar All como se fosse idioma de leitura.
6. Disponibilizar seleção de idiomas por extensão. A preferência inicial pedida é português PT-BR e inglês; usuário pode habilitar/desabilitar outros idiomas.
7. Aplicar a semântica na busca global, Source, Tag/Popular quando aplicável e escolha de destinos de migração.
8. Variantes de uma mesma extensão em diferentes idiomas devem continuar distintas.

A prioridade de idioma já existe parcialmente via searchLanguageOrder e setas dentro de Advanced. Deve ficar mais fácil de descobrir, operar sobre consultas reais por idioma e persistir. Não reordenar silenciosamente.

**Aceite:** qualquer extensão que ofereça filtro real consegue devolver variantes separadas; selecionar PT-BR/inglês funciona; nenhum resultado é falsamente duplicado ou rotulado; testes cobrem capacidades genéricas, usando MangaDex, X Comic e Nyad apenas como exemplos de regressão.

## 4. Capítulos ausentes e desempenho da checagem

### 4.1. Exibir intervalos na lista de capítulos (P0)

Arquivos:
- src/lib/core/chapterGaps.ts
- src/lib/core/chapterInventory.ts
- src/lib/components/shared/manga/ChapterCompleteness.svelte
- src/lib/components/series/ChapterList.svelte
- src/lib/components/series/SeriesDetail.svelte.

A implementação atual conta lacunas inteiras, ignora especiais/decimais e duplicações por scanlator. ChapterCompleteness mostra somente total agregado nos cartões. ChapterList recebe a lista de capítulos, mas não recebe intervalos de lacunas; por isso o detalhe não mostra separadores entre capítulos.

**Correção proposta:**
- Criar helper que devolve cada intervalo, por exemplo: after=3, before=34, missingCount=30, firstMissing=4, lastMissing=33.
- Derivar o total da soma desses intervalos, sem duplicar a lógica.
- Mostrar resumo total no topo da lista/detalhe e um marcador entre os dois capítulos que delimitam cada intervalo.
- Na grade, oferecer indicador equivalente ou resumo acessível.
- Só afirmar lacuna quando a sequência for confiável; especiais/decimais, duplicatas de scanlator e numeração irregular não podem gerar falsos positivos.
- Deixar claro quando o dado é indisponível ou a checagem é inconclusiva.
- Reutilizar o mesmo inventário no cartão global, detalhe e migração.

**Aceite:** sequência 1,2,3,7,8 mostra três ausentes (4–6) entre 3 e 7; sequência 3,34,35,36,37,38 mostra 30 entre 3 e 34 quando a regra de numeração confirma a continuidade; total no topo igual à soma dos intervalos; números especiais não geram lacunas falsas.

**Status em 18/12/2026 — implementado no Moku (`6f7465da7b89355bbaceaa49b92b2740e7914edb`):**
- `analyzeMissingChapterNumbers()` agora devolve os intervalos completos (`after`, `before`, `missingCount`, `firstMissing`, `lastMissing`); o total é calculado pela soma desses intervalos.
- A regra conservadora foi mantida: números decimais/especiais são ignorados, cópias de scanlators são deduplicadas, e saltos sem nenhum passo unitário observado permanecem inconclusivos.
- O número original da fonte é preservado em `sourceChapterNumber`, separado do número que o Moku pode inferir do título; a checagem não usa números inventados a partir do texto do capítulo.
- A lista de capítulos mostra o resumo e os intervalos no detalhe; no modo lista há um marcador na divisória da faixa e no modo grade há um indicador acessível. Marcadores só aparecem quando as duas extremidades estão visíveis e a ordenação é por número; filtros/ordenações não numéricas não colocam separadores em posições enganosas.
- Busca global e migração continuam compartilhando o cache limitado de `chapterInventory.ts`; o detalhe analisa o inventário de capítulos que o Moku já sincronizou no carregamento normal, usando o mesmo helper, sem disparar uma segunda sincronização remota paralela.
- Testes cobrem as sequências de referência, intervalos múltiplos, scanlators duplicados, decimais/especiais, sequências inconclusivas e posicionamento do marcador com ordenação ascendente/descendente e filtros.
- Moku Actions #230 / run `50398962870`: **success** em diagnóstico Svelte/TypeScript, checagem de interface, testes unitários e build de produção.

### 4.2. Resultado e capa primeiro, capítulos em segundo plano (P0)

ChapterCompleteness solicita mangaInfo(..., true) quando o componente entra na viewport. chapterInventory.ts limita concorrência a três inventários e armazena cache temporário. A pesquisa não deve esperar a checagem completa.

**Correção proposta:**
- Mostrar título e capa imediatamente.
- Usar chapterCount já retornado pela busca quando confiável.
- Só pedir inventário completo quando necessário para determinar lacunas ou quando o usuário abrir detalhes.
- Priorizar os cartões visíveis e reutilizar inventários/cache.
- Não sincronizar todos os capítulos de todos os resultados apenas para exibir a primeira tela.
- Limitar concorrência respeitando rate limits/Cloudflare; não aumentar sem medir.
- Mostrar “checando lacunas” enquanto contagem agregada já está visível.

**Aceite:** resultados e capas aparecem antes de chamadas lentas; abrir a mesma obra reutiliza cache; falha de uma fonte não congela a busca.

## 5. Migração individual e migração em lote

### 5.1. Migração individual — fluxo desejado (P0)

Arquivos:
- src/lib/components/series/SeriesHeader.svelte
- src/lib/components/series/SeriesDetail.svelte
- src/lib/components/shared/manga/MigrateModal.svelte
- src/lib/state/series.svelte.ts.

A ação de troca de fonte existe, mas está na seção recolhível Manage e pode aparecer como Switch source. Quando a obra tem várias fontes, a área Sources fica separada; Merge titles está em outra ação. O modal começa por uma etapa de seleção de fonte quando não existe sessão salva. Isso torna o fluxo difícil de encontrar.

O modal já possui resultados agrupados, Show entry e Migrate, e a sessão de retorno parcial já existe. A correção precisa preservar essa base, mas mudar o ponto de entrada e o começo do fluxo.

**Fluxo obrigatório:**
1. Abrir uma obra e encontrar uma ação claramente visível chamada Migrar na página de detalhes, sem procurar dentro de menus profundos.
2. Ao clicar, usar o título atual como consulta e pesquisar globalmente em todas as fontes elegíveis, sem exigir escolha inicial de extensão.
3. Mostrar resultados agrupados por extensão e idioma, incluindo capa, título, idioma, contagem/lacunas de capítulos e identidade da fonte.
4. Cada resultado possui Show entry e Migrate.
5. Show entry abre a obra candidata normalmente; ao voltar, a consulta, resultados, filtros, seleção e posição são restaurados.
6. Migrate seleciona e efetiva a troca depois de comparação/confirm.
7. Preservar progresso, bookmarks e preferências suportados; transferir uma única vez; avisar sobre o que não pôde ser mapeado.
8. Após a conclusão, abrir a obra de destino e atualizar a biblioteca sem duplicações ou exclusões silenciosas.

**Separar conceitos:**
- Migrar = trocar a fonte ativa da obra.
- Show entry = inspecionar obra candidata e voltar.
- Merge titles = combinar fichas distintas; não substitui migração.
- Adicionar fonte = anexar uma origem sem substituir a ativa.
- Migração em lote = ação complementar para obras de uma extensão, mantida no painel da extensão.

**Aceite:** botão individual visível “Migrar”; busca global automática pelo título; retorno de Show entry preserva estado; Migrate efetiva; Merge titles e Adicionar fonte continuam distintos; bookmarks/progresso transferidos uma vez.

### 5.2. Migração em lote

Manter o fluxo que já permite selecionar extensões de destino, idioma, candidatos manuais, excluir obras e retomar a revisão ao fechar/reabrir modal. Tornar mais fácil encontrar o botão e explicar que ele atua em lote sobre obras daquela extensão. Não substituir a migração individual por esse fluxo.

## 6. Biblioteca, Quick Add e pastas

### 6.1. Quick Add deve resolver a identidade e pedir a pasta (P0)

Arquivos:
- src/lib/components/browse/SourceTab.svelte
- src/lib/components/browse/lib/searchFilter.ts (toBrowseManga)
- src/lib/server-adapters/tsunagu/library.ts
- src/lib/state/library.svelte.ts.

O botão rápido pega m.id do resultado convertido e chama setInLibrary(id, true). A mutação setInLibrary recebe um mediaId interno. A página de detalhes resolve/carrega a obra antes de operar. A incompatibilidade entre ID da busca e ID interno é causa provável do 404 relatado; precisa ser confirmada no teste da fonte específica.

**Correção proposta:**
- Criar uma operação backend que receba extensionId + sourceEntryId, resolva/crie a mídia e a salve na pasta escolhida; ou resolver primeiro a identidade interna com a API atual.
- Não presumir que o ID de SearchResult seja sempre mediaId interno.
- Clique em Add to Library abre seletor de pasta antes de salvar.
- Oferecer pastas reais e Saved/All como escolha explícita. Cancelar não adiciona.
- Depois do sucesso, atualizar estado e exibir toast com título da obra e nome exato da pasta.
- Em erro, não marcar como salvo.
- Alinhar Plus e Check verticalmente e manter os desenhos do mesmo tamanho relativo.

**Aceite:** obra que abre também pode ser salva pelo Quick Add; sem 404 com identidade válida; pasta escolhida respeitada; Saved/All só se escolhido; toast confirma destino.

**Status em 18/12/2026 — implementação concluída no Moku, validação real pendente:**
- Commit funcional: `9e80c8ce6c660d53435c9aa590c97b97e5773aca` — `feat(source): add safe quick add folder picker`.
- Contrato confirmado no GraphQL: os resultados de busca são objetos `Media`; `id` identifica a mídia interna e `externalId` identifica a obra na extensão. Mesmo assim, a ação resolve novamente por `extensionId + sourceEntryId` usando `mangaInfo(..., false)` e exige ID interno não vazio, o mesmo extensionId e o mesmo externalId antes de chamar a mutação.
- O botão Add abre um modal com pastas `custom` compatíveis com o tipo do conteúdo, caminho completo para pastas aninhadas e opção explícita `Saved / All`. Carregar as opções é somente leitura; Cancelar/fechar/Escape não resolve nem grava a obra.
- Salvar em pasta usa `setInFolder`/a operação única `addEntryToFolder`, que também coloca a obra na biblioteca. `Saved / All` usa `setInLibrary`. Não há inclusão duplicada nem estado otimista antes de o servidor confirmar.
- Após sucesso, o resultado da busca recebe o ID interno resolvido e o estado salvo; o toast identifica o título e o destino exato. Em erro, o cartão não é marcado como salvo. Remoção também re-resolve a identidade antes de operar.
- Novo módulo `quickAdd.ts` e testes de identidade exata, rejeição de IDs/identidades divergentes, compatibilidade por tipo de conteúdo e caminho de pastas aninhadas. Novas mensagens no inglês e chinês simplificado.
- Moku Actions #231 / run `50400785012`, commit `9e80c8c`: **success** — Svelte/TypeScript, checagem de traduções, testes unitários e build de produção.
- O erro HTTP 404 anterior ainda precisa ser reproduzido com a mesma fonte no perfil Moku Test/Windows. A resolução por identidade protege a mutação, mas a causa histórica não será declarada confirmada sem esse teste.

### 6.2. Menu de pastas não pode ficar preso dentro do modal (P1)

**Arquivo:** `src/lib/components/shared/manga/MediaPreview.svelte`.

**Status em 18/12/2026 — implementado no Moku; CI aprovado; validação visual pendente.**
- Commit funcional: `c05f2267c69cdf3a0d3472f0404abada360418dc` — `fix(preview): portal folder menu and confirm updates`.
- Reutiliza `src/lib/core/ui/selectPortal.ts`, que move o menu para `document.body`, usa posição fixa em relação ao botão e recalcula em scroll/redimensionamento, respeitando o zoom da aplicação.
- O menu tem altura máxima e rolagem interna e usa a camada `z-popover`, escapando do `overflow:hidden` do modal.
- O clique-fora agora reconhece tanto o botão quanto o nó portado; interação dentro do menu não o fecha. Escape fecha o menu.
- Cada pasta fica ocupada/desabilitada durante a mutação, evitando cliques duplicados. Após confirmação do servidor, a UI recebe toast com título da obra e nome exato da pasta; criação de pasta também confirma o destino. Em erro, a seleção não é marcada como concluída.
- A atualização visual ocorre após a resposta da mutação (sem estado otimista especulativo); o helper compartilhado aplica a mudança de membership e agenda a atualização da biblioteca. Isso evita precisar reverter visualmente um estado que o servidor não aceitou.
- Novas traduções em inglês e chinês simplificado.
- Moku Actions #232 / run `50401417746`, no commit `c05f226`: **success** — Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build.

**Validação manual pendente no Moku Test/Windows:** abrir perto da borda inferior e conferir que o menu se posiciona acima quando necessário; testar lista grande, rolagem interna, zoom, redimensionamento, clique dentro/fora e Escape; adicionar/remover e criar pasta; confirmar o toast com o nome correto.

**Aceite restante:** validação visual no Windows. Não gerar instalador separado para esta pequena alteração.
### 6.3. Diagnósticos mais fáceis de localizar (P1)

LibraryDiagnostics.svelte e o handler da Biblioteca já existiam; o problema era que a única entrada visual era um ícone de estetoscópio sem texto.

**Status em 18/12/2026 — implementado no Moku; CI aprovado.**
- Commit funcional: `05eb27cd6be347956536e8ff6d6ac107b7de05b7` — `ui(library): make diagnostics entry explicit`.
- A toolbar da Biblioteca agora mostra ícone + rótulo “Diagnostics”, com `aria-label` localizado. Em viewport abaixo de 1050 px, o rótulo some e a entrada volta ao botão compacto, para preservar a barra.
- O painel e seu conteúdo read-only não foram alterados; nenhuma ação destrutiva, mesclagem ou exclusão foi adicionada.
- Traduções novas em inglês e chinês simplificado.
- Moku Actions #233 / run `50401876468`, commit `05eb27c`: **success** — Svelte/TypeScript, traduções, testes unitários e build de produção.

**Validação visual pendente:** conferir rótulo no desktop, modo compacto em janela estreita e que o painel permanece somente leitura.

## 7. Performance de detalhes, extensões e ações

### 7.1. Detalhes básicos não podem esperar sincronização completa de capítulos (P0)

A auditoria confirmou que `mangaInfo(..., true)` já não era o bloqueio atual: o resolver usa `false`. O gargalo restante era `loadSeries()`, que aguardava `seriesState.loadChapters()` terminar antes de devolver metadados ao `MediaPreview`.

**Status em 18/12/2026 — separação implementada no Moku; CI aprovado; validação com fonte lenta pendente.**
- Commit funcional: `01011c01f024bb521163a35636a01c6da14b6d96` — `perf(preview): render title before chapter sync`.
- Novo `loadSeriesMetadata()` compartilha `CACHE_KEYS.MANGA` e retorna após resolver metadados + `libraryEntry`, sem esperar a sincronização de capítulos.
- `MediaPreview.loadDetail()` usa o helper rápido, aplica os dados da ficha e dispara `seriesState.loadChapters()` em segundo plano; a lista de capítulos tem seu indicador próprio.
- A sincronização secundária só inicia depois de conferir que a mesma obra continua aberta. Resultado de metadata obsoleto após fechar/substituir o preview não altera a ficha nem inicia um novo sync.
- `loadSeries()` mantém o contrato anterior para leitor e página completa: chama `loadSeriesMetadata()`, aguarda `loadChapters()` e só então retorna.
- Um sync já iniciado não é cancelado porque o store é compartilhado; pode concluir no cache da obra sem bloquear fechar/abrir outro preview.
- Moku Actions #234 / run `50402177560`, commit `01011c0`: **success** — Svelte/TypeScript, traduções, testes unitários e build de produção.

**Validação manual pendente:** abrir obra de fonte rápida e lenta/Cloudflare com cache frio; conferir ficha antes dos capítulos; fechar e abrir outra obra durante metadata/sync; confirmar que capítulos aparecem depois e que cache quente reabre mais rápido.

### 7.2. Lista de extensões deve aparecer antes das contagens da biblioteca (P1)

A tela já liberava a lista instalada antes das contagens globais. O trabalho restante era evitar que Search e Extensions fizessem consultas duplicadas e garantir que o cartão afetado fosse atualizado assim que a mutação fosse confirmada.

**Status em 18/12/2026 — implementado no Moku; CI validado.**
- Commits funcionais: `f0ac94a878a45092795f3ee1cf230f2b3adb2991` — `perf(extensions): share installed extension catalog cache`; `09451f2` — `fix(extensions): refresh expired catalog after mutation`.
- Criado `src/lib/core/installedExtensionsCache.ts` e o estado compartilhado `src/lib/state/installedExtensions.svelte.ts`. Busca e Extensões agora usam o mesmo `tsunagu.installedExtensions()`, com cache de 30 segundos e deduplicação de chamadas simultâneas.
- A lista da tela Extensions continua aparecendo sem esperar as estatísticas globais. As contagens de obras permanecem fora do cache e são atualizadas separadamente por `tsunagu.library()`.
- Install/update/uninstall atualizam o snapshot pela resposta completa da mutação confirmada e sincronizam imediatamente a lista local/cartão antes de recalcular as contagens. Instalação por arquivo força leitura canônica, porque o endpoint só devolve a identidade do pacote.
- Refresh de repositórios força atualização do catálogo. O snapshot só aceita mutation-upsert se ainda estiver dentro do TTL; se venceu, a próxima operação exige leitura completa, não renova uma lista parcial.
- Testes cobrem single-flight, TTL, force refresh, upsert/remove por pacote, imutabilidade da lista anterior, proteção contra resposta in-flight obsoleta e mutação após expiração.
- Moku Actions #236 / run `50403479348`, no commit `09451f2`: **success** — cache expiration guard + unit tests, Svelte/TypeScript, translation checks and production build.

### 7.3. Metas de desempenho e medição (P1)

**Status em 18/12/2026 — instrumentação local implementada; validação com fontes reais pendente.**

Commits Moku:
- `a65d560422f85eb7a23d2535eb94529c72598f61` — coletor local, instrumentação inicial e tela de desempenho.
- `8c9b1e17f34d089971691b432ed7c47c00846237` — separação entre primeira resposta e primeiro resultado útil, com medição por fonte.
- `b5512baf1b56424d7fa071be015ce7218bc00e02` — correção do import do helper de medição na mutação de pastas.

**O que está implementado:**
- Novo `src/lib/core/performance/performanceMetrics.ts`: spans nomeados com duração, status e quantidade de requests iniciados dentro da janela; resumo GraphQL por nome da operação (quantidade, falhas, média e máximo); histórico recente limitado em memória.
- `src/lib/graphql/client.ts` inicia a contagem no início de cada request e registra a latência ao concluir. Não retém URL, título, query GraphQL, variáveis, resultados, termo de busca, capa ou ID de obra.
- O coletor é local e transitório: somente memória da sessão, sem telemetria/rede e sem persistência. A limpeza incrementa a geração e descarta spans e requests antigos que terminem depois, evitando que medições pré-limpeza reapareçam.
- `Settings > Performance` mostra totais/falhas GraphQL, contagem e latência média/máxima por operação, além dos spans recentes com duração, requests na janela e status. Há atualização manual e limpeza independente dos caches do aplicativo.
- Fases instrumentadas: `preview.metadata`, `series.metadata` (inclui indicação de cache hit), `series.chapter_inventory`, `extensions.installed_catalog` (inclui cache hit), `extensions.library_counts`, `library.folder_mutation`, primeira página/primeira capa do Popular, primeira resposta/primeiro resultado não vazio/primeira página completa/primeira capa da pesquisa por palavra-chave e primeira resposta/página/capa da busca por fonte.
- Keyword, Popular e Source também registram duração por fonte instalada para localizar extensões lentas. Os rótulos usam apenas o nome público da extensão e ficam na memória da sessão.
- A interface avisa que janelas de medição sobrepostas podem incluir requests de tarefas de fundo concorrentes; o número é uma observação da janela, não uma atribuição causal perfeita.

**Testes e CI:**
- Novo `performanceMetrics.test.ts` cobre extração do nome da operação, contagem/falhas/latência, idempotência de spans, limite do histórico, limpeza durante requests em voo e contagem pelo momento de início do request.
- Moku Actions #239 / run `50405445097`, commit `b5512ba`: **success** — Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build.
- O primeiro run #237 falhou porque faltava o import de `startPerformanceSpan` em `library.svelte.ts`; corrigido no commit `b5512ba`. O run #238 foi cancelado automaticamente quando a revisão corrigida entrou. O resultado final aprovado é #239.
- Tsunagu não recebeu alteração funcional neste bloco.

**Validação real pendente:**
- Abrir Settings > Performance, fazer uma busca Keyword, Popular e Source, abrir uma obra, aguardar a sincronização de capítulos e alterar uma pasta. Atualizar o painel para conferir cada amostra.
- Comparar cache frio e quente (catálogo de extensões, ficha e inventário), e medir pelo menos uma fonte rápida, uma lenta e uma protegida por Cloudflare. Registrar os resultados observados antes de tirar conclusões ou aumentar concorrência.
- Repetir as medições na build integrada Moku Test/Windows, não em uma instalação/dados originais do Suwayomi.
- O sistema mede duração e requests; ele ainda não grava benchmarks automáticos nem define metas numéricas de latência. Isso depende das medições reais.

**Aceite restante:** executar a rodada integrada com fontes reais e confirmar que operações secundárias não bloqueiam a tela e que cache quente reduz chamadas/tempo. Não introduzir concorrência maior até ter esses dados.
## 8. Configuração de extensões que exigem credenciais (P1)

**Status em 18/12/2026 — heurística e máscara implementadas no Moku; CI aprovado; validação real pendente.**

**Limitação descoberta no sandbox:**
- O protobuf/Kotlin de `SourcePreference` só expõe key, title, summary, type, entries, entryValues, currentValue e defaultValue. Não existem flags nativas `required` ou `sensitive` nos contratos inspecionados.
- Portanto, o cliente não deve afirmar que uma extensão exige login nem que uma autenticação falhou. As classificações são inferências a partir do texto dos campos.

**Implementação:**
- Novo `extensionCredentialHints.ts` normaliza chave/título/resumo e reconhece padrões conservadores de username, e-mail, login, senha, token, API key, client secret, cookie e equivalentes em português/inglês.
- Termos explícitos de obrigatório permitem a categoria “obrigatório segundo o texto da extensão”; um campo secreto vazio sem indicação de opcionalidade recebe apenas “pode precisar de configuração”. Campos explicitamente opcionais não geram aviso.
- O cartão só é sinalizado depois que as preferências daquela extensão/variante foram efetivamente abertas e analisadas; a tela Extensions não dispara consultas a todas as extensões automaticamente.
- O selo oferece um atalho Configure para abrir as configurações do grupo/variante.
- Campos EDIT_TEXT classificados como segredo não mostram o valor na lista nem ecoam o valor antigo ao abrir o editor; usam input password e permitem substituir o segredo. Campo vazio ao salvar não envia valor vazio nem apaga o segredo existente. Cancelar, Escape, trocar de fonte, fechar painel e restaurar padrão limpam o texto temporário.
- Mensagens de erro de gravação de segredo não exibem o valor digitado. Testes cobrem padrões, camelCase, campos opcionais, placeholders padrão, valores configurados e agregação de estado.
- Commits funcionais: `8df80e2e9ada923a75d955d8b04d40d82d9d64e9`, `496c1dff3de21b885d2f060197c80f32da30ee0c` e `b4712e2fa29d46e3585dce3aa16adeb2960c211c`.
- Moku Actions #241 / run `50406890657` e #242 / run `50407166919`: **success**.

**Limite de segurança importante:** a máscara é na interface. O GraphQL atual ainda entrega `currentValue` ao cliente Moku para permitir a configuração; portanto, essa mudança não protege contra inspeção da resposta na rede/devtools e não equivale a armazenamento ou transporte secreto. O Moku não adiciona logs/telemetria de valores sensíveis, mas uma proteção de transporte exigiria um contrato backend próprio.

**Validação manual pendente:** abrir configurações de fontes com senha/token/API key, validar falsos positivos de campos opcionais e IDs de conta, salvar/substituir/reabrir/restaurar, confirmar que badges aparecem somente após inspeção e que Configure abre o grupo correto. Não confundir o selo com autenticação confirmada.


## 9. Home responsiva com zoom e maximização (P1)

**Status em 18/12/2026 — implementação no Moku registrada na seção 70 do PROJECT_CONTEXT; validação visual pendente.**

- Commit funcional já existente: `d46a9e9952a5e4e6cfa4b90dbd48cae17ca1b117` — `fix(home): keep the dashboard fitted across UI zoom levels`.
- A implementação preserva a composição e ordem do HeroStage, ActivityFeed/Heatmap e StatsGrid, compensa dimensões estruturais no zoom-in sem reduzir texto, remove rolagem aninhada desnecessária e recalcula a grade do heatmap com geometria visual real.
- Moku Actions #213 / run `50376699351`: **success** (conforme a seção 70 do contexto).

**Validação manual pendente:** 100%, 125%, 150% e 200%; janela maximizada/restaurada/pequena; 1920×1080 e 2560×1080; texto longo, Hero/capa, heatmap, estatísticas e scroll. Não declarar encaixe visual concluído antes da rodada Windows.


## 10. Prioridades de implementação

### P0 — concluído no código e aprovado no CI; validação manual pendente
1. **Migração individual e pesquisa global pelo título:** commit Moku `ecb034a2ace9fbd145d2c73e590c0c7d8d25d6c5`; Actions #245 **success**. O botão Migrar ficou visível na ficha; no modo de troca, o modal inicia a pesquisa pelo título em todas as fontes compatíveis, idioma All e sem selecionar uma extensão. Sessão salva do Show entry continua tendo prioridade e restaura a pesquisa anterior.
2. **Primeira leva da Keyword Search e debounce:** commit Moku `151617e4346a77b85a66169d2aebdad783f32d56`; Actions #246 **success**. O primeiro lote visual passa de 6 para 12 resultados por fonte, a expansão incremental também avança em 12, snapshots antigos com 6 são atualizados para 12 sem perder listas já expandidas, e o debounce cai de 2.000 ms para 450 ms. Cada nova tecla aborta imediatamente a consulta anterior e deixa apenas um novo debounce pendente.

### P1 — implementado, com validação integrada pendente
3. Toggle “Somente fontes com resultados” — Moku #243/#244 **success**; validar estados vazios/erros/carregamento no Windows.
4. Trilhos por fonte horizontais, full-width e arrastáveis — Moku #243/#244 **success**; validar ultrawide, janela restaurada, trackpad, teclado e isolamento de scroll.
5. Detalhes/metadados antes da sincronização de capítulos — Moku #234 **success**; validar fontes lentas/Cloudflare.
6. Lista instalada antes das estatísticas e catálogo compartilhado — Moku #235/#236 **success**; validar comportamento frio/quente e pós-instalação.
7. Menu de pastas fora do recorte — Moku #232 **success**; validar bordas, zoom, Escape e toast.
8. Diagnósticos acessíveis — Moku #233 **success**; validar desktop e viewport estreito.
9. Indicadores heurísticos de credenciais e máscara de segredos — Moku #241/#242 **success**; validar fontes reais e falsos positivos.
10. Home responsiva ao zoom — Moku #213 **success**; validar janela/zoom/resoluções no Windows.
11. Metas de desempenho e medição — instrumentação local Moku #239 **success**; medir fontes reais antes de definir metas ou aumentar concorrência.

### P2 — refinamentos recentes e restante integrado
12. **Concluído:** Plus/Check substituídos por ícones Phosphor da mesma família, tamanho 14 e mesma caixa 27×27 px. Commit Moku `f7fcd2caa97c0de30996cfcbd772fa62533d5c4b`; Actions #247 **success**.
13. **Concluído:** resumo de busca parcial separa fontes carregando, concluídas vazias, com resultados e com erro; mostra progresso e falhas durante a busca, e mantém um atalho para revelar fontes falhas quando “somente fontes com resultados” está ligado. Commit Moku `a736453d7d2b4667c6dff47dcb0e9580af348f0d`; Actions #248 **success**.
14. **Auditoria de código concluída; teste integrado pendente:** ContextMenu com foco real, setas/Home/End, submenus, Escape, aria-haspopup/aria-expanded e retorno do foco; Quick Add e Configurações da extensão com focus trap; toggles de preferências e botões de ícone das pastas com nomes acessíveis; removido papel de botão duplicado em controle aninhado. Commits Moku 544b88be37e8db5c0358243f5b857a98a90db528, 17feda8b5ffe93d1030a352a7c4eb96b5f7b2820 e c049b6a6fec41daf5b5973d913536eb5a912c6f7; Actions #249–#251 **success**. Falta validar no Windows com teclado, foco, Escape, zoom, janela estreita e tecnologias assistivas.

## 11. Matriz mínima de testes e aceite

### Pesquisa
- Busca com muitos resultados; pelo menos os primeiros 12 cards por fonte surgem na primeira leva visual; a renderização cresce em blocos de 12.
- Digitação contínua deve esperar 450 ms após a última tecla; cada alteração aborta a busca anterior e nenhuma resposta obsoleta pode substituir a consulta atual.
- Progresso deve distinguir respostas recebidas, fontes vazias, fontes com resultados e fontes com erro; falha/Cloudflare nunca deve ser apresentada como “sem resultados”.
- Com “somente fontes com resultados” ligado, a busca ainda deve informar erros parciais e permitir revelar as fontes que falharam.
- Popular off/on sem alterar busca global; busca global off/on sem alterar Popular.
- Toggle “somente fontes com resultados” ligado/desligado com fonte vazia, erro, Cloudflare e carregamento.
- Arrastar cada trilho horizontal independentemente até o último cartão em ultrawide; validar foco/teclado e que um arraste não abre o card.
- PT-BR, inglês e ambos em fontes multi-idioma; alterar prioridade e reiniciar.
- Uma extensão sem filtro nativo deve ser identificada honestamente, sem idioma inventado.

### Source e Tag
- Filtros nativos simples e aninhados; seleção/checkbox/texto/ordenação.
- Fonte sem filtro, fonte com erro e Cloudflare.
- Tag em fontes com filtros nativos e sem filtros nativos.
- Selecionar PT-BR/inglês em extensão LANG_ALL.

### Capítulos
- Sequência contínua, lacuna simples, várias lacunas, decimal/especial, duplicata de scanlator, numeração irregular.
- Total no topo igual à soma de separadores.
- Título/capa aparecem antes do inventário.
- Cache evita requests duplicados.

### Migração
- Botão Migrar visível na obra e inicia pesquisa global pelo título com idioma All, sem seleção inicial de extensão.
- Pesquisa global mantém concorrência limitada e não reinicia quando volta de Show entry.
- Show entry abre detalhe normal; voltar restaura busca/posição/filtros/resultados.
- Seleção manual continua disponível; Migrate efetiva a troca e Merge titles continua distinto.
- Progresso/bookmarks/preferências transferidos uma vez.
- Migração em lote mantém seleção manual, exclusões, retomada e estado.

### Biblioteca/pastas/extensões
- Quick Add em fonte que anteriormente devolveu 404.
- Selecionar pasta, cancelar, selecionar Saved/All explicitamente.
- Menu longo de pastas próximo às bordas do modal.
- Toast informa título e pasta; estado atualiza imediatamente.
- Extensions mostra instaladas sem aguardar contagens.
- Extensão com senha/login/token e extensão sem credencial.
- Diagnósticos é localizado e só lê dados.

### Menus, diálogos e controles
- ContextMenu aberto por mouse/context menu: foco inicial no primeiro item habilitado; setas percorrem somente itens ativos; Home/End; foco visível.
- Submenus: ArrowRight entra, ArrowLeft volta ao item pai; Escape fecha o submenu e, novamente, o menu; foco retorna ao acionador ao encerrar.
- Quick Add e Configurações da extensão: foco inicial, Tab/Shift+Tab em ciclo, foco externo contido, Escape/Cancelar/fechar e retorno ao acionador.
- Toggles: verificar nome acessível, estado on/off anunciado, teclado Space/Enter apropriado e foco visível.
- Repetir com opções desabilitadas, listas vazias, erro de carregamento, zoom 125%/150% e viewport estreito.

### Home
- Maximizado/restaurado; zoom 100%, 125%, 150%; resolução normal, ultrawide e janela pequena.
- Scroll da página e das áreas internas sem saltos.

## 12. Estado atual e orientação para próximas conversas

- O teste relatado é da build Moku Test 0.16.0 no Windows do usuário.
- Causas confirmadas por inspeção: fragmento GraphQL recursivo; limite GROUP_RENDER_PAGE=6; disabledSearchSourceIds filtrando a busca global; LANG_ALL tratado de forma inconsistente entre KeywordTab e SourceTab; fila MAX_CONCURRENT_INVENTORIES=3; possível sincronização mangaInfo(..., true) antes de metadados básicos; carga sequencial de installedExtensions e tsunagu.library na tela Extensions.
- O Quick Add agora re-resolve a obra por `extensionId + sourceEntryId` antes de salvar/remover e valida a identidade interna. A causa do HTTP 404 histórico continua sem confirmação até reproduzir a mesma fonte no Moku Test/Windows.
- A migração individual existe parcialmente, mas o ponto de entrada está escondido e o modal começa na escolha de fonte; implementar o fluxo do usuário acima preservando Show entry e retorno.
- O tratamento de idioma precisa se basear nos filtros/preferências reais de cada fonte. Não escrever exceções específicas para MangaDex/X Comic/Nyad nem duplicar resultados sem evidência.
- LibraryDiagnostics já existe, mas o ponto de entrada não foi encontrado pelo usuário.
- O documento mantém a matriz original de aceite e as seções históricas, mas o estado atual foi atualizado em 18/12/2026: migração individual global, primeira leva Keyword de 12 cards, debounce 450 ms, Plus/Check alinhados e feedback de resultados parciais foram implementados nos commits `ecb034a`, `151617e`, `f7fcd2c` e `a736453`; Actions #245–#248 **success**.
- Próxima etapa de código: auditoria de acessibilidade de menus flutuantes/toggles e foco/teclado, corrigindo apenas lacunas reproduzíveis. Depois, completar a validação integrada no Moku Test/Windows para busca/migração, Quick Add, capítulos, pastas, diagnósticos, credenciais, zoom e desempenho.
- Trabalhar somente nos forks e na branch work/windows-desktop. Não alterar main/upstream, Moku normal, dados originais do Suwayomi ou biblioteca de produção.


## 13. P0.2 — Fontes do Popular e da pesquisa global independentes (17/12/2026)

**Status:** implementação concluída no Moku; CI frontend aprovado. Validação manual no Moku Test/Windows pendente.

- O painel avançado agora separa explicitamente os controles “Popular Sources” e “Global Search Sources”, com listas persistentes diferentes.
- `disabledPopularSourceIds` controla exclusivamente a fila Popular. `disabledSearchSourceIds` continua controlando exclusivamente a pesquisa global.
- Configurações antigas preservam `disabledSearchSourceIds` como exclusão da pesquisa global. A lista Popular começa vazia, deixando todas as fontes ativas na primeira atualização, porque o formato antigo não permite inferir com segurança uma preferência Popular independente.
- A aba Tag continua usando todas as fontes instaladas, sem herdar exclusões de Popular ou da pesquisa global.
- Mudanças da lista Popular reiniciam apenas seus resultados e cursores. O reset do filtro de tipo de conteúdo também limpa a identidade anterior da fila Popular.
- Commits Moku: `8a33c0e06dfeba209efaececed9c67339e1437d3` e `661af546fc8081dd5d528eb70c7c14bf43e52349`.
- CI #147 (`50133957632`) e #148 (`50134203698`) concluíram com sucesso: Svelte/TypeScript, traduções, testes unitários e build estático.
- Testar no Windows a independência em ambas as direções, persistência após reiniciar, estado com todas as fontes Popular desligadas e troca de tipo de conteúdo.
- Próxima etapa: validação manual de variantes `ALL` no Windows e continuação do P0 relativo a intervalos/lacunas de capítulos.


## 14. Integração gerenciada do FlareSolverr no Moku/Tsunagu (17/12/2026)

**Status:** implementação funcional no Moku/Tsunagu. Moku frontend CI aprovado (#50142076483). A integração inicial do Tsunagu passou em backend build/vet/test, cross-compile e sandbox (#50141626911). A revisão adicional de ciclo de vida também passou: #50147124326 (push) e #50147137986 (PR), incluindo backend build/vet/test, cross-compile e sandbox Gradle. Testes manuais no Windows continuam pendentes.

### Critérios de aceite
- Selecionar Gerenciado no Moku deve persistir a escolha, baixar a release suportada se necessário e iniciar FlareSolverr junto com Tsunagu/Moku, sem janela de CMD.
- O processo gerenciado deve ser supervisionado, reportar falha/saída inesperada e encerrar a árvore de processos no fechamento do Tsunagu/Moku.
- O startup do Tsunagu não deve ficar bloqueado pelo download ou pela inicialização do FlareSolverr.
- O status no Moku deve mostrar modo, estado, progresso, versão, endereço, conectividade e erro; atualizar enquanto o serviço está habilitado.
- Managed: instalar, iniciar/reiniciar quando necessário e remover. Remover deve desativar o modo antes de excluir arquivos.
- External: mostrar o endereço configurado e testar o endpoint `/health`, sem tentar iniciar ou remover o processo externo.
- Disabled: nenhum processo FlareSolverr deve ser iniciado.
- Requisições das extensões devem continuar passando pelo CloudflareInterceptor existente, que só chama o solver quando identifica um desafio compatível.
- Corrigir a resposta GraphQL da remoção para respeitar o Boolean declarado no schema.
- Testes unitários cobrem /health real, rejeição de resposta HTTP 200 genérica e estados External saudável/não alcançável.

### Matriz de validação
- Managed na primeira execução: baixar, instalar, iniciar, verificar saúde e estado no painel.
- Managed em reinicializações seguintes: iniciar sem baixar novamente e sem abrir CMD.
- Shutdown do Moku: não deixar FlareSolverr/Chrome órfãos.
- Testar erro de download, falta de Chrome/Chromium, processo que encerra antes de ficar saudável e conflito na porta 8191.
- External com endpoint saudável e inválido, incluindo endereço sem esquema/porta incorreta.
- Desativar/remover e confirmar que a preferência e o processo correspondem ao estado escolhido.
- Confirmar que o modo Disabled permanece o padrão e não baixa o pacote sem escolha explícita.

### Observações
- Não embutir automaticamente o grande pacote Windows no instalador principal: o download gerenciado ocorre apenas quando o usuário escolhe Managed.
- A disponibilidade do FlareSolverr não significa que todo Cloudflare, CAPTCHA ou proteção de origem será resolvido.
- CI automatizado backend/sandbox do Tsunagu e frontend do Moku aprovado. Não marcar como totalmente validado até a matriz de ciclo de vida ser executada no Windows real.


### Revisão de ciclo de vida pós-implementação (17/12/2026)
- Download, extração e startup agora pertencem ao contexto de vida do Tsunagu. Ao fechar o backend, o contexto é cancelado e o shutdown espera tarefas registradas terminarem; não deve ocorrer start tardio do FlareSolverr.
- O processo e o canal de `cmd.Wait` são supervisionados até o encerramento. A remoção sincroniza com instalação/startup.
- O managed mode só considera saudável um FlareSolverr que responda /health e cujo processo filho tenha sido iniciado pelo Manager. Uma instância externa na porta 8191 é tratada como conflito, não como Managed.
- Testes incluídos: shutdown cancela background work e impede novos trabalhos; listener externo não é adotado; teste Linux inicia processo auxiliar e filho e confirma a conclusão do reaper no shutdown.
- Commits: `c7fa433ae8c4fa4208137758ca8403b25bca62aa`, `31e74236e0739cc2c1f406ab2d4cf7a945956e88`, `9791f4e39bc3895412d7099e8f2f9162bfc69d1d`, `1791f4c060e79ec9af3f5ad8d43745897a6628a7`, `6e799253eceba70e19a10f2c5c80961d7b9d23dc`.
- CI da revisão adicional (#50147124326 push e #50147137986 PR): **success** nos jobs backend build/vet/test, cross-compile e sandbox Gradle. A validação manual no Windows continua pendente.
- Ajuste final de janela no Windows, commit `a8bd414fe0b99af0337bd097090205322fc85744`: o helper `taskkill /T /F` também recebe `HideWindow`, evitando mostrar uma janela de console durante o encerramento. CI desse commit: #50154777804 (push) e #50154788900 (PR), ambas **success** em backend build/vet/test, cross-compile e sandbox Gradle.
- UX do sandbox corrigida nos commits `f697c6faf1a14824548d56db3362c0159e7ac95d` e `06624f2198b7cf6918951cc7e724c20ce12d05b5`: quando o solver está desativado e uma extensão encontra um desafio Cloudflare, a mensagem agora aponta para Configurações > Servidor e Managed/External, sem pedir configuração manual de `flaresolverr_url`. Teste garante a orientação nativa e confirma que o solver não é chamado nesse caso.
- Estado `STARTING` adicionado ao Manager no commit `8b3ae4d6bc066ccca55199c6d0930b2cdae1fd4e`, com teste de status em `56dd0c7f273d186166ca2de74ec26fb52f9e03ee`. Ele aparece enquanto o processo gerenciado já existe, mas ainda não respondeu ao endpoint `/health`, evitando exibir falsamente “Instalado” com botão “Iniciar”.
- Contrato GraphQL atualizado para aceitar `STARTING`: schema `21aa97d3d5b351ffe3c9564f47174e022978dc51`, modelo gerado `b9068bcda93f1f15351a54d9111f8a425cd1be2d` e teste de enum `7fad76d8fcae86f6c3f8751b9e037febb340bae7`. Moku acompanha o mesmo estado no tipo TS, painel e traduções en/zh-CN.
- CI Moku: #50156474150 e #50157464641 **success**, incluindo diagnóstico Svelte/TypeScript, testes, validação de traduções e build de produção.
- CI Tsunagu para o commit funcional `7fad76d8fcae86f6c3f8751b9e037febb340bae7`: push #50157087754 concluiu **success** em backend build/vet/test, cross-compile e sandbox Gradle. No PR #50157096536, backend build/vet/test e sandbox Gradle também concluíram **success**; o cross-compile ainda estava em execução na última verificação, sem falhas reportadas.
- A validação manual no Windows 10 continua pendente: instalação gerenciada, início automático, uso real por extensão, fechamento completo do processo e filhos, modo External e conflito da porta 8191. Não declarar a integração totalmente validada até esse teste.
- Branches atuais: Tsunagu `7fad76d8fcae86f6c3f8751b9e037febb340bae7`; Moku `c5d2d43f74701d3c93ae6d719b8f1b1321091d14`. PR Tsunagu #1 segue aberto como draft, base `main`, sem merge. Nenhum instalador foi gerado; nenhum banco ou dado de biblioteca foi alterado.


## 15. Regressões do Moku Test — primeira bateria real no Windows (18/12/2026)

**Status:** build de teste concluída; usuário reportou falhas bloqueantes em busca, extensões, detalhes e inventário. Diagnóstico estático encontrou causas concretas para parte do problema. Correções funcionais ainda não aplicadas nesta etapa.

### Build e segurança dos dados
- Windows Test Installer #16 / run `50417227322` concluiu com success e publicou `Moku-Test-Windows-x64-3403fc026b69abdf9441b199add6b123b9278a5a` (126.795.844 bytes). Esse build usa Tsunagu `b9d4abdfcaba197db115bfae653e9c9d2151488d`.
- A configuração de teste tem identificador próprio e o backend usa o diretório de dados específico do Moku Test; não usar o banco da instalação normal.
- O usuário não adicionou obras nem importou o backup. A biblioteca original do Suwayomi permanece intacta.

### Feedback observado
- Demora severa ao abrir Extensões, instalar uma fonte e pesquisar globalmente; em uma tentativa, a busca ficou aproximadamente três minutos sem resultados visíveis.
- Separação de idiomas no catálogo de extensões esconde variantes quando não coincidem com o idioma global configurado.
- Abertura de obra apresenta erros de detalhes/carga e “internal system error”; a leitura não foi validada.
- Cards mostram inventário de capítulos indisponível; isso representa falha na consulta, não total zero nem prova de que a obra não possua capítulos.
- Busca por Tags não chegou a produzir resultado em tempo aceitável durante o teste.
- Filtros de fonte agora funcionam. Pedido de UX: colocar o controle mais acima, perto de Popular/Recentes.

### Diagnóstico no código
- Confirmado: `Extensions.svelte` filtra o catálogo de instalação por `enabledExtensionLangs` e `groupExtensions()` aplica a mesma lista novamente. O catálogo precisa ser independente da preferência global; listar todas as variantes por padrão e deixar o filtro de idioma local à tela.
- Confirmado: Keyword inicia todas as fontes visíveis por `Promise.allSettled` sem limitador. Também continua podendo competir com o Popular, que a página inicia separadamente e não aborta ao digitar consulta. Corrigir para concorrência limitada, cancelamento/pausa de Popular e timeout por fonte.
- Candidato forte: a aba Tags pré-carrega três páginas de Popular por fonte e enriquece até 80 obras com consultas de detalhe; o fluxo de tags também consulta filtros e detalhes. Reduzir/lazy-load e priorizar primeiro resultado.
- Candidato forte: cada `ChapterCompleteness` card chama `mangaInfo(..., true)` ao entrar no viewport; o inventário limita três pedidos simultâneos, mas pode acumular fila de sincronização remota. Mover para uma fila secundária e não bloquear busca/abertura.
- Sem causa-raiz comprovada: mensagens genéricas da abertura de obra podem vir da resolução remota, GraphQL, sandbox, sincronização de capítulos ou banco. Exigir logs/mensagem GraphQL antes de escolher uma correção definitiva.
- Instalação envolve download do pacote, carregamento JVM e registro de variantes. A primeira chamada `installedExtensions` também pode carregar catálogos de todas as extensões no sandbox. Instrumentar fases antes de otimizar às cegas.

### Próxima tarefa funcional delimitada
- Implementar primeiro o desacoplamento de idiomas do catálogo de extensões, com testes cobrindo EN/PT-BR/All e combinações de preferência global. Não alterar a semântica atual de All na Busca global sem uma decisão explícita separada.
- Na etapa seguinte, corrigir a concorrência da Keyword/Popular com limite e cancelamento testados; depois aliviar a fila do inventário. A abertura de obra só deve ser corrigida após capturar o erro real.

Nenhum instalador normal foi gerado; nenhum dado ou banco original do Suwayomi foi alterado.


## 16. Implementação — catálogo independente e concorrência Keyword (19/12/2026)

- Implementado no Moku: catálogo de extensões não usa mais a lista global de idiomas para esconder variantes. EN/PT-BR/All permanecem disponíveis; a ordem global apenas prioriza a variante principal. O filtro dentro do catálogo permanece local.
- Implementado no Moku: consultas Keyword são executadas por worker pool com teto de quatro fontes simultâneas; Popular é resetado/cancelado assim que uma query é digitada e pode ser carregado novamente quando a query é limpa.
- Adicionados testes para agrupamento de variantes, tipos de conteúdo, concorrência e cancelamento; atualizados testes existentes para refletir a nova regra.
- CI #261 identificou uma asserção de ordenação incorreta no teste antigo; corrigida em `1424353a`. CI #266 / run `50435115816` estava pending/queued na última consulta. Não marcar esta etapa como validada até o CI terminar com sucesso.
- Nenhum instalador novo foi gerado e nenhuma validação manual Windows foi feita.
- Próximos P0: desacoplar inventário de capítulos da grade e investigar a falha de abertura usando logs/erros GraphQL reais. Não tocar na biblioteca original Suwayomi.


## 17. Implementação — inventário de capítulos secundário e cancelável (19/12/2026)

- Mantido o limite de três sincronizações de inventário simultâneas.
- Acrescentada prioridade para tarefas: seleções explícitas/interativas são executadas antes de enriquecimentos de cartões que continuam na fila.
- Adicionado cancelamento por consumidor com `AbortSignal`. Ao sair da região observada, um cartão cancela seu interesse; a tarefa pendente é removida apenas quando não restam outros consumidores. Tarefas já iniciadas não são interrompidas pelo adaptador remoto atual, mas deixam de prender o estado visual do cartão e ainda podem completar o cache.
- O observador do cartão continua ativo para permitir retomada ao voltar para a viewport. Deduplicação de requisições compartilhadas foi preservada.
- Testes novos cobrem remoção de tarefas sem consumidores e precedência de operações interativas.
- Commits Moku: `73a1f43d35c6da041072a107609a9b8b7d2a468c`, `cd1edb0ce4651df49ebe977db833a234c6a73b85`, `ed996809a5f8d6614bc99859c830e01d8a764d38`.
- CI #271 / run `50435594023`: **success** — Svelte/TypeScript, checagens de idioma, testes e build de produção.
- Nenhum instalador gerado e nenhum teste Windows local. Nenhum dado da instalação original do Suwayomi foi alterado.

### Próxima tarefa
- Investigar a falha de abertura de obras a partir de erro GraphQL/log real. Depois, avaliar renderizar metadados imediatamente e carregar capítulos em segundo plano, sem remover a indicação de progresso nem descartar capítulos em cache. Em seguida, reduzir o pré-carregamento de Tags e instrumentar a instalação de extensões.


## 18. Implementação — abertura da obra sem aguardar sincronização de capítulos (19/12/2026)

- Alterado somente o fluxo `SeriesDetail.open()`: agora aguarda `loadSeriesMetadata()`, aplica os metadados à página e dispara `seriesState.loadChapters()` sem bloquear o retorno da abertura.
- O indicador de carregamento da lista já existente continua ativo enquanto não há capítulos. A sincronização continua usando o fallback para capítulos previamente armazenados.
- A API antiga `loadSeries()` permanece intacta para outros consumidores.
- Commit Moku: `e2b9f27977d7752ddd1b210bacceb131f291641c`.
- CI #274 / run `50435800740`: **success** — diagnósticos Svelte/TypeScript, checagens i18n, testes unitários e build de produção.
- Não é uma correção comprovada do erro GraphQL original: ainda falta uma captura do erro real no ambiente onde ocorre.
- Nenhum instalador, teste manual de Windows ou alteração nos dados originais do Suwayomi.

### Próxima tarefa
- Capturar/registrar o erro GraphQL da abertura e seguir sua origem até o resolver/backend. Em paralelo, investigar o custo da hidratação de gêneros e Tags no carregamento da busca; não eliminar metadados necessários para filtros.


## 19. Implementação — recuperação de Tags e redução de trabalho em segundo plano (19/12/2026)

- A falha ao consultar `filterOptions` de uma extensão deixou de eliminar aquela fonte da busca. Quando a árvore nativa não está disponível, a consulta continua pelo endpoint textual; a filtragem/verificação local de metadados permanece.
- Criado cache compartilhado de árvores de filtros por 15 minutos (máximo 256 entradas), com deduplicação in-flight, expiração, ordem de uso e retry após falha.
- Montagem do cache Popular e enriquecimento secundário de gêneros agora usam concorrência 2; busca direta mantém o padrão 4. O primeiro lote automático de enriquecimento caiu de 80 para 24; lotes adicionais continuam acessíveis pelo botão atual.
- O worker pool foi movido para módulo sem dependências Svelte para permitir teste isolado; cobertura inclui limite de concorrência, deduplicação, sucesso e retry.
- Commits: `4c7475f1fe94e399374b48799436a58eea7df3a7`, `c7b0a5c1243e081c9914fe8c633d9ecc595d4a40`, `ebe086a7b75b621ddcbe1fa5a6bac6f24781fcc3`, `98a128492fbcd75d3946cb9ac91c56e967aa896d`, `be45768a5f3158e029bf8dc8f1f83e40bc43bf04`, `f22f29b927d6bc8cb0fe5779cd4178d5780e27e9`, `246fffc57ecfa13c3f385eb0130fc4b115f52fb4`, `380d20453e97ef7fc5716e5121593d3634486d17`, `6b5a4e1fdbac6cb6d7ab604102cb841f9995c499`, `9f4210c476e4f03fd66ea26b1c341c897787ac80`, `3a24715b8aca51f16591a844da5ff6f1e2396ac7`.
- CI final #288 / run `50436497102`: **success** — diagnósticos Svelte/TypeScript, checagens i18n, testes e build estático. A falha intermediária #285 foi resolvida pela extração do worker pool puro.
- Sem instalador, sem teste manual no Windows e sem alteração dos dados do Suwayomi.

### Próxima tarefa
- Exibir o estado de erro da sincronização de capítulos na página de obra e permitir tentar novamente. Depois, investigar mensagens GraphQL concretas e melhorar a telemetria da instalação de extensões.


## 20. Implementação — erro de sync de capítulos visível e repetição sem sync duplicado (19/12/2026)

- A página de obra agora lê e mostra `seriesState.chapterError(mediaId)` em um banner, junto à lista, com botão `Retry`.
- Retry chama a rotina central `loadChapters(mediaId, true)`, que sincroniza a fonte e conserva/faz fallback para capítulos previamente armazenados quando a fonte falha.
- O botão Atualizar não chama mais `syncChapters` antes de `loadChapters(force)`; isso eliminou duas tentativas remotas consecutivas para uma única ação.
- Commit: `a970f0415a9732c67afc14049d94f57e3a5fbc1d`.
- CI #291 / run `50436790872`: **success** — diagnóstico Svelte/TypeScript, checagens i18n, testes e build de produção.
- Nenhum instalador, teste manual Windows ou alteração de dados do Suwayomi.
- Limite: o banner torna falhas de sincronização observáveis, mas a causa-raiz dos erros GraphQL originais ainda depende de uma captura real do erro no ambiente do usuário.

### Próxima tarefa
- Coletar mensagem/log real de GraphQL e correlacionar resolver e extensão. Depois, reorganizar os filtros da busca para ficarem junto de Popular/Recent e instrumentar as etapas de instalação de extensões.


## 21. Implementação — barra de filtros junto de Popular/Recent (19/12/2026)

- Movido o controle de filtros da aba Fontes para dentro de `sourceModeBar`, ao lado de Popular/Recent e Ocultar salvos.
- Preservados os estados e ações existentes: loading, contagem, filtro ativo, erro, Retry, painel, reset, aplicar e filtros salvos.
- A barra pode quebrar linha em telas estreitas; o texto do erro limita largura para proteger o layout.
- Commit Moku: `bd7558c048220bacf295c4bfe15afefbdc81979c`.
- CI #294 / run `50437054558`: **success** — Svelte/TypeScript, i18n, testes e build de produção.
- Próximo foco: instrumentação por estágio de instalação de extensões. O backend já divide download/registro e carregamento no sandbox; a telemetria ainda precisa ser adicionada.
- Sem instalador, teste manual no Windows ou alteração de dados do Suwayomi.


## 22. Implementação — medição cliente das etapas de instalação de extensões (19/12/2026)

- Adicionada uma função de medição local, com status de sucesso/erro, para chamadas e atualizações da tela de extensões.
- Amostras: `extensions.install.server_mutation`, `extensions.update.server_mutation`, `extensions.uninstall.server_mutation`, `extensions.install_external.server_mutation`, `extensions.install_file.server_mutation` e `extensions.catalog_refresh`.
- As métricas existentes `extensions.installed_catalog`, `extensions.library_counts` e contadores de requisição GraphQL completam o lado cliente.
- Amostras locais em Configurações → Desempenho; nenhum payload GraphQL, URL, caminho ou conteúdo é guardado.
- Commit Moku: `fbdcb7cbe53ad4bac7964b2fde0a3ee434d3a150`.
- CI #297 / run `50437428873`: **success** — Svelte/TypeScript, i18n, testes e build de produção.
- A decomposição de download/registro/carregamento do sandbox ainda requer logs no Tsunagu; não foi fingida como concluída.

### Próxima tarefa
- Adicionar logs de duração por fase no backend (sem valores variáveis), validar no CI e usar o Backend Log do Moku para localizar gargalos de instalação.


## 23. Instrumentação backend por fase da instalação (19/12/2026)

- Tsunagu commit `673ddadb6e3011d3ed5769b65d207547ff4dcc30`: adiciona linhas locais `extension_perf` para lock, lookup, seleção do artefato, cache/download, update do banco, sandbox ensure/load/unload, persistência de variantes e notify do catálogo.
- `DownloadExtensionFile` distingue hit de cache, download e erro. Os logs novos registram apenas operação, etapa, duração e resultado; sem nome de pacote, URL, caminho ou conteúdo.
- O Backend Log do Moku mostra essas linhas; as medidas da chamada GraphQL total e do refresh do catálogo ficam em Configurações → Desempenho.
- CI Tsunagu #202 / `50437844753` (push) e #203 / `50437848113` (PR) ainda pendentes na última consulta. O sandbox do push já passou; backend build/test e a validação completa ainda pendentes. Não considerar validado antes de sucesso em ambos.
- A base anterior #200 / `50437229696` tinha passado backend, cross-compile e sandbox antes desta alteração.
- Sem alteração funcional da instalação; nenhum instalador ou teste manual Windows; dados originais Suwayomi intocados.

### Próxima tarefa
- Fechar #202/#203, corrigir se necessário e então coletar durações reais para identificar o estágio lento. Depois, investigar um erro GraphQL real da abertura de obra.


## 24. Diagnóstico seguro de falhas GraphQL e resolução inicial de obra (19/12/2026)

- Moku registra cada falha GraphQL como amostra local `graphql.failure.<operação>.<categoria>`; categorias limitadas a códigos conhecidos, HTTP status, rede, autenticação, abort ou erro genérico. Não armazena texto de exceção, query, variáveis, URL ou resposta do servidor.
- A categoria é anexada ao callback da requisição, preservando a proteção por geração: chamadas que terminam depois de `clearPerformanceMetrics()` não reintroduzem contagens nem amostras.
- Novo span `series.resolve_media_id` separa a resolução de ID do carregamento de metadados e capítulos já medidos.
- Commits Moku: `f41a1aa5a9e2925868997bcf6fdaf27aee245d09`, `0b117013bdc1b3792d561d53148346b1fbecdc63`, `3e1779bd26582eeda4db4b7b93af7d2e10734f69`.
- CI #303 / run `50439059246`: **success** — diagnóstico Svelte/TypeScript, i18n, testes unitários e build.
- Tsunagu `673ddad`: push #202 success; PR #203 backend, cross-compile e Gradle test passaram, com apenas encerramento de cache pendente na última consulta.
- Nenhum instalador/teste manual Windows; dados Suwayomi originais não alterados.

### Próxima tarefa
- Reproduzir abertura da obra com o app e olhar amostras em Configurações → Desempenho; depois correlacionar com as etapas `extension_perf` do Backend Log. Corrigir a fase concreta apontada pelos dados.


## 25. Telemetria de instalações externas e sideload por arquivo (19/12/2026)

- Tsunagu commit `988d5e9d1e359e990d92bade3dc195b8ef66732c` completa a medição:
  - URL externa: temporário, download, inspeção no sandbox, repositório sideload e gravação no banco.
  - Upload de arquivo REST: multipart, temporário, escrita, sandbox ensure e registro; a rotina sideload mede também inspeção, repositório e banco.
- Logs registram somente operação, etapa, duração e sucesso/erro; não incluem URL, nome de arquivo, caminho, pacote ou conteúdo.
- CI push #206 / run `50439390591` e PR #207 / run `50439394887`: **success** em backend `build / vet / test`, cross-compile e sandbox Gradle.
- CI dos documentos Moku #305 / `50439716385` e Tsunagu #208 / `50439724549`: **success**.
- Commit de código validado por CI; execução real e tempos de instalação ainda não foram medidos no Windows. Nenhum instalador criado, nenhum teste manual alegado e os dados originais do Suwayomi permanecem intocados.

### Próxima tarefa
- Na próxima build integrada de teste, usar os três fluxos (catálogo, URL externa e arquivo local) e comparar `extension_perf` do Backend Log com as amostras cliente em Configurações → Desempenho. Aproveitar a mesma rodada para reproduzir a abertura de uma obra problemática e correlacionar `series.resolve_media_id`, `graphql.failure.*`, `series.metadata` e `series.chapter_inventory`. Corrigir a causa indicada pelos dados, sem suposições e sem gerar instalador para cada ajuste pequeno.


## 26. Biblioteca progressiva e medição da primeira carga (19/12/2026)

- Identificado no código: o carregamento inicial aguardava três consultas em um `Promise.all` — lista principal, downloads órfãos e pastas — antes de publicar os itens. A consulta principal podia terminar e, mesmo assim, a interface continuar sem lista por causa de uma consulta auxiliar.
- Moku agora publica as obras logo após `tsunagu.library()` concluir e aplica downloads órfãos/pastas em seguida. A promise de `loadLibrary()` mantém o contrato de aguardar o conjunto completo para os chamadores existentes.
- Preservados migração de preferências antigas, IDs, deduplicação por identidade do objeto, downloads órfãos já visíveis e associações de pastas. Falha auxiliar não descarta a lista principal; erro é exposto e a ausência de TTL bem-sucedido permite tentar novamente.
- Adicionados spans `library.load`, `library.load.primary` e `library.load.auxiliary`; helper sem dependência de Svelte e três testes de ordem/falhas.
- Commits Moku: `03a584c157685ccb2ef7560af3ba9413d5c0d64b` e `687bec96d3fe74ffc80e1ec5e708220c37b337ca`.
- CI Moku #309 / run `50447778358`: **success** em Svelte/TypeScript, i18n, testes unitários e build de produção.
- Ainda não há medição de uma sessão real do usuário; portanto, a causa raiz do tempo de abertura permanece a confirmar. Sem instalador, teste manual Windows ou alteração dos dados do Suwayomi.

### Próxima tarefa
- Na próxima rodada integrada, abrir Biblioteca após inicialização limpa e comparar `library.load.primary`, `library.load.auxiliary` e `library.load`. Usar a diferença para decidir se o gargalo está no backend/paginação, consultas auxiliares ou processamento/renderização do frontend. Na mesma sessão, reproduzir a abertura de obra problemática e guardar amostras GraphQL/chapters e Backend Log das instalações de extensão.


## 27. Build Moku Test integrada concluída — próxima validação manual (19/12/2026)

### Instalador disponível
- Windows Test Installer #17 / run `50450744952`: **success**, incluindo build Tauri e upload do artefato. Commit Moku empacotado: `b04112653be62128b17c85000527786a20966f10`; Tsunagu/sandbox fixados em `988d5e9d1e359e990d92bade3dc195b8ef66732c`.
- Artefato `Moku-Test-Windows-x64-b04112653be62128b17c85000527786a20966f10`, 126.800.471 bytes, expira em 2 de janeiro de 2027. SHA-256 ZIP: `5b65a901d71237f45cfc6828811a28f7e4d2bd111a8b84d10ecfa5c245f5a530`.
- ZIP baixado e hash local conferido. Contém `Moku Test_0.16.0_x64-setup.exe`, 127.063.920 bytes; PE signature validada. SHA-256 do EXE extraído: `df1b10e62fdb4057ab28c6c3d9bca690bbd08e724925e223aef8a6def5836858`.
- Um aviso não fatal do NSIS informa que `choowHowToInstall` não tem string inglesa na tabela de idioma. O setup foi gerado e enviado apesar do aviso.
- Moku CI #322 e Tsunagu CI #214–#216: **success**.

### Isolamento estático confirmado
- A configuração Windows define `Moku Test` e identificador `io.github.MokuProject.Moku.Test`.
- O workflow compila com `MOKU_TEST_BUILD=1`.
- `backend.rs` usa o diretório de configuração da aplicação de teste e uma subpasta `Tsunagu`, em vez de reutilizar a pasta compartilhada do backend normal. Isso confirma a separação configurada no código, mas precisa ser conferida em execução.
- Nunca importar backup nem selecionar os dados da instalação original durante esta bateria.

### Roteiro da validação integrada
1. Instalar Moku Test lado a lado com o normal, confirmar nome e diretório de dados exclusivo.
2. Testar Biblioteca (inicialização fria), obra problemática, inventário/carga de capítulos e retry.
3. Testar Keyword, Popular e Tags; catálogo de extensões e variantes EN/PT-BR/All.
4. Testar os caminhos de instalação do catálogo, URL externa e arquivo local.
5. Copiar apenas Configurações → Desempenho → Copy JSON e Backend Log → Copy extension timings. Compartilhar ambos e o resultado/erro resumido.
6. Decidir a próxima correção pelas métricas de `library.load.*`, `series.resolve_media_id`, `graphql.failure.*`, `series.metadata`, `series.chapter_inventory`, `extensions.*` e `extension_perf`. Uma build aprovada no CI não substitui esse teste manual.
7. Agrupar correções e fazer a próxima compilação integrada após a coleta, sem gerar instalador para mudanças pequenas isoladas.

### Segurança
- Nenhuma validação manual do Windows foi presumida. A aplicação ainda não foi executada na máquina do usuário.
- Dados, banco, backups e biblioteca original do Suwayomi não foram tocados. `main` e upstreams permanecem intocados.

## 28. Abertura de obras, inventário de capítulos e capas — comparação upstream/fork (19/12/2026)

### Causas confirmadas no código

1. Corrida de sincronização de capítulos: a abertura GraphQL de Media inicia EnsureChapters em segundo plano. O novo fluxo do Moku também chama a mutação explícita SyncChapters. O backend antigo só coalescia o caminho automático; a mutação explícita não partilhava o bloqueio e podia gravar a mesma lista em paralelo. Corrigido com chapterFetches por mediaID e testes de coalescência, paralelismo entre títulos e propagação de erros.
2. ID de variante perdido em resultados: toSearchResponse podia devolver o ID base da extensão em vez do ID composto usado na consulta, fazendo a abertura resolver outra variante/idioma. Corrigido passando o extensionID original em Search, Popular e Latest e preservando-o nos resultados.
3. URL de imagem sem autenticação: o Thumbnail do fork não usava serverImageUrl; elementos img não enviam o header Authorization. A função oficial foi portada para serverFetch.ts, e Thumbnail passou a utilizá-la.

### FlareSolverr

- O interceptor tenta o acesso normal primeiro e só usa FlareSolverr quando identifica um desafio Cloudflare. A divergência local em relação ao upstream são os timeouts estendidos e a mensagem de erro; não é prova de que FlareSolverr seja a causa geral.
- Requests de detalhes/capítulos ainda podem ser desafiados por uma extensão específica. Se o teste real continuar falhando depois das correções estruturais, usar os relatórios filtrados e a mensagem da fonte para separar challenge, erro do source, timeout ou erro local.

### Commits e CI

- Tsunagu código atualizado: 4b38a4907a0f15e7301f18a18dd349b326761e9a.
- Moku imagem/autenticação: bf6cf8a9c3c0576754f8cb928aaa4b58530ad35e e c249553a707e3ca03de8b0b93c3014c6587d4b18.
- Moku Desktop Validation #325: sucesso, incluindo Svelte/TypeScript, traduções, testes unitários e build de produção.
- Tsunagu CI #228: backend build/vet/test e sandbox/Gradle passaram; o cross-compile ainda estava em execução no último registro.
- Não reutilizar o instalador Moku Test #17 para validar estas correções: ele contém o backend pinado antigo.

### Próximos passos

1. Confirmar sucesso integral do Tsunagu CI #228.
2. Atualizar o pin do Tsunagu em .github/workflows/windows-test-build.yml para o commit validado.
3. Gerar uma única build integrada do Moku Test, sem instalar sobre a aplicação normal.
4. Testar obra fora da biblioteca, detalhes, capítulos, abertura do leitor, busca em variantes EN/PT-BR/All e primeira carga de capas.
5. Manter banco, backup e biblioteca originais intocados. Registrar separadamente qualquer falha residual; ainda não houve validação manual desta build na máquina do usuário.

## 29. CIs completos; instalador integrado #18 em andamento (19/12/2026)

- Tsunagu CI #228 foi concluído com sucesso no commit de código 4b38a4907a0f15e7301f18a18dd349b326761e9a; todos os jobs, incluindo cross-compile, passaram.
- Moku Desktop Validation #328 foi concluído com sucesso; TypeScript/Svelte, traduções, testes unitários e build de produção passaram.
- Windows Test Installer #18 (run 50483851829) foi acionado após atualizar o pin do backend para o commit Tsunagu validado.
- Checkout dos dois forks, Go, Rust, Node/pnpm, dependências, build do backend Go, JAR do sandbox e runtime Java verificado passaram.
- Na última consulta, Tauri/NSIS ainda estava compilando; Upload installer não havia começado e a lista de artefatos estava vazia. Não compartilhar o instalador #17 antigo como se contivesse esta correção.
- Próximo passo: aguardar conclusão #18; se sucesso, baixar, conferir ZIP SHA-256, extrair e conferir assinatura PE/hash do EXE. Depois enviar link verificado e executar a bateria manual isolada. Nenhuma leitura real foi confirmada ainda.


## 30. Instalador Windows #18 concluído; somente Setup EXE (19/12/2026)

- Windows Test Installer #18 (run 50483851829) concluiu com sucesso; todas as 15 etapas principais passaram.
- Foi publicado o build Moku Test 0.16.0 a partir do commit Moku `b948c977f148bce04a0f2dc08c7d0ddd7d712595`, usando Tsunagu `4b38a4907a0f15e7301f18a18dd349b326761e9a`.
- O artefato automático do GitHub contém somente `Moku Test_0.16.0_x64-setup.exe` (127060020 bytes). MZ/PE verificados. SHA-256 do Setup: `54bfe3e1bdb4fcf77b34cf78089f69fd930dd5a5f11d7dd97a800d57c9c241d6`.
- Decisão do usuário: distribuir apenas o instalador normal `.exe` (Setup). Não implementar, compilar, manter ou oferecer uma edição portátil/alternativa ZIP. O invólucro ZIP automático da plataforma de artefatos do GitHub é somente transporte e não é um formato de distribuição do Moku.
- O workflow atual já filtra e envia apenas `*-setup.exe`; nenhuma alteração no processo de build é necessária para remover uma opção portátil.
- A build Moku Test permanece isolada. O teste manual real ainda está pendente: instalar ao lado do Moku normal sem importar backup nem selecionar dados antigos; testar abertura de obra, detalhes, inventário/capítulos, leitor, variantes e capas. CI e inspeção PE não equivalem a validação em runtime na máquina do usuário.


## 31. Falha persistente após Moku Test #18 — coleta antes da próxima build (19/12/2026)

### Feedback confirmado
- O usuário testou o Setup #18 e relatou que a falha de detalhes, o erro interno de abertura da série e o inventário de capítulos indisponível continuam iguais.
- O carregamento das obras e a instalação/adição de extensões/fontes ficaram mais lentos que na versão anterior.
- Tratar o teste #18 como falha de runtime. CI verde não equivale a validação funcional.

### Correções adicionais já comprometidas
- Moku: leitura do inventário de capítulos local primeiro; sincronização remota somente para inventário vazio ou refresh/retry manual. Progresso de leitura preservado em consulta leve paralela. Corrigida também a condição de cache vazio recente.
- Tsunagu: evitar que InstalledExtensions carregue novamente, no mesmo processo, uma extensão que InstallExtension/UpdateExtension acabou de carregar. O carregamento de todos os JARs continua necessário após reiniciar o backend.
- Commits Moku: e4b3fc034738a25b3cdcb3e05a3e60db8f6ae156, 8ed265e2509b46c3e9caedec5679fa74535ad4ff.
- Commits Tsunagu: 89efcbf2091a3978050eedcccf55aaa6c5c5df12, bc0cdbcdac412cb0624f616c10f9e7b59275b7cd.

### CI
- Moku Desktop Validation run 50488038945: sucesso no commit final Moku 8ed265e2509b46c3e9caedec5679fa74535ad4ff.
- Tsunagu CI runs 50488042898 (push) e 50488048408 (PR) para o commit final bc0cdbcdac412cb0624f616c10f9e7b59275b7cd: backend/cross-compile ainda em execução na última captura. Esperar a conclusão integral.

### Diagnóstico obrigatório antes do Setup seguinte
- A falha de detalhes pode estar em ResolveMedia/GetDetails, antes do inventário de capítulos; a causa concreta ainda não foi isolada.
- Antes de disparar Setup #19, usar o Moku Test #18 já instalado para copiar Configurações -> Desempenho -> Copy Measurements depois de abrir uma obra e adicionar/instalar uma extensão/fonte, e Backend Log -> Copy extension timings.
- Analisar series.resolve_media_id, series.metadata, series.chapter_inventory, extensions.*, graphql.failure.* e extension_perf para identificar a etapa/categoria que falha.
- Não pedir log integral e não enviar outro instalador apenas para mudanças pequenas. Agrupar a correção do erro principal e das regressões de desempenho em uma única build integrada.

### Formato de distribuição
- Somente instalador normal .exe (Setup). Não gerar, manter ou oferecer versão portátil ZIP.
