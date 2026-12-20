# PROJECT_CONTEXT.md — Moku + Tsunagu

> Documento principal de continuidade do projeto. Deve ser lido no início de qualquer nova conversa que continue este trabalho. Existe uma cópia deste arquivo na raiz dos dois forks. As duas cópias devem permanecer coerentes e ser atualizadas sempre que houver uma mudança importante, decisão, requisito, teste ou descoberta.

**Última revisão:** 20/12/2026  
**Estado atual:** Etapa 76 concluída. Moku Desktop Validation #456 (run `50691687230`) passou em Svelte/TypeScript, traduções, testes unitários e build de produção. Tsunagu no head funcional `1b398ac627a57114201f46d50cb98e86acab408e`: push #50691520457 e PR #50691524693 concluíram com **success** em Gradle, backend build/vet/test e cross-compile. O commit documental atual da PR #1, `79b3e373074bcd67514a060b43f621bfd9886a1f`, também passou no PR CI #50691696722. PR #1 continua aberta como draft, base `main`, sem merge. Não há nova build Moku Test: a próxima instalação integrada continua bloqueada pelo diagnóstico real da falha persistente e da lentidão reportadas no Setup #18. Nenhum instalador foi gerado; dados Suwayomi, `main` e upstreams não foram alterados.
**Branch de trabalho:** \`work/windows-desktop\` nos dois repositórios.  
**Destino:** Windows Desktop x64 como plataforma principal.

---

## 1. Objetivo geral

Construir uma versão personalizada do Moku que ofereça uma experiência visual mais refinada, agradável e premium, mas sem perder a profundidade, confiabilidade e praticidade funcional que o usuário já encontra no Suwayomi.

O Suwayomi é a referência funcional: a biblioteca, as extensões, os filtros, as pesquisas, a paginação, a migração e o gerenciamento de capítulos já atendem muito bem ao usuário. O principal motivo para usar o Moku é obter uma interface desktop mais moderna e uma experiência mais agradável. Portanto:

- Não reinventar funcionalidades que o Suwayomi já resolve bem sem uma razão concreta.
- Não reduzir a capacidade das extensões nem substituir filtros nativos por filtros genéricos incompletos.
- Reutilizar a arquitetura atual do Moku e do Tsunagu sempre que for sólida.
- Corrigir lacunas e bugs, preservar recursos já existentes e aprimorar a interface sem descaracterizar sua organização.
- Não transformar o projeto numa reescrita completa.
- Trabalhar de forma incremental, com mudanças bem testadas e documentadas.

O resultado esperado é que o usuário possa abandonar o Suwayomi como interface do dia a dia sem sentir falta das funcionalidades importantes que já utiliza nele.

## 2. Repositórios, branches e referência de código

### Forks do usuário

- Moku: https://github.com/mYagoSec/Moku
- Tsunagu: https://github.com/mYagoSec/Tsunagu
- Branch de trabalho em ambos: \`work/windows-desktop\`
- Branch \`main\`: manter como referência limpa do fork; não usar para o desenvolvimento normal.

### Repositórios originais

- Moku upstream: https://github.com/moku-project/Moku
- Tsunagu upstream: https://github.com/moku-project/Tsunagu
- Suwayomi Server: https://github.com/Suwayomi/Suwayomi-Server
- Suwayomi WebUI: https://github.com/Suwayomi/Suwayomi-WebUI
- Mihon (referência do formato de backup): https://github.com/mihonapp/mihon

### Commits de referência verificados em 16/12/2026

- Moku upstream main: \`e8b252e0890be2f6391604bee47e069190ad7607\`
- Tsunagu upstream main: \`0ff8d647c4ff88593045ee0fcbc123be2b468357\`
- Suwayomi Server consultado: \`4081b05f02456ec099c85127dfa5253e968d48a7\`
- Suwayomi WebUI consultado: \`fa1a4900ee71769a866123b2a15a0dfc97ce8ba7\`
- Mihon consultado: \`2cf5477dd03632af1ba30b5a1a5da0dfaedb8637\`

Os forks Moku e Tsunagu foram conferidos após a criação e estavam idênticos aos respectivos \`main\` upstreams, sem commits à frente ou atrás. As branches \`work/windows-desktop\` foram criadas a partir desses \`main\`. Nenhuma mudança de código havia sido feita até esta revisão.

**Regra:** nunca presumir que o fork está atualizado. Conferir os commits e comparar com upstream antes de integrar novidades. Não sobrescrever trabalho do usuário ou alterações próprias que já existam nos forks.

## 3. Plataforma e forma de distribuição

### Escopo de produto

O uso pretendido pelo usuário é exclusivamente o **Moku Desktop no Windows**, inicialmente Windows x64. O usuário utiliza Windows 10. O foco de desenvolvimento, testes de interface, empacotamento e validação deve ser Windows Desktop.

- Não gastar esforço implementando ou otimizando builds Linux/macOS para este projeto.
- Não remover suporte ou arquivos de outras plataformas sem necessidade. O código compartilhado deve continuar compilando quando possível; apenas não é objetivo entregar ou testar essas plataformas como produto principal.
- No Tsunagu, o escopo é o backend necessário ao Moku Windows. O projeto possui outras partes, incluindo mobile; não investir em recursos mobile/Android neste trabalho, salvo quando uma mudança compartilhada for indispensável.
- Não transformar o produto em uma aplicação web hospedada como objetivo principal. A prioridade é o aplicativo desktop com backend integrado.

### O que foi confirmado sobre o pacote Windows

Na release upstream \`v0.16.0\`, publicada em 15/12/2026, há um instalador Windows x64 \`Moku_0.16.0_x64-setup.exe\` e uma build ARM64. Não foi encontrado um pacote portátil oficial nessa release.

A configuração Tauri atual usa o target NSIS e define \`installMode: currentUser\`, ou seja, instalação por usuário. O workflow de release para Windows prepara o executável do Tsunagu, o sandbox JAR e o runtime Java, inclui esses recursos no aplicativo e gera o instalador NSIS. O backend é iniciado como processo filho do desktop.

**Decisão inicial:** manter o instalador Windows x64 como caminho suportado e principal. Não criar nem prometer uma versão portátil antes de investigar se ela pode funcionar corretamente.

### Investigação futura de versão portátil

É desejável verificar se uma edição portátil pode ser criada sem sacrificar estabilidade. Antes de implementá-la, investigar:

- Localização do banco de dados, configurações, cache, extensões, capas e downloads.
- Se o backend e o runtime Java conseguem ser iniciados a partir de uma pasta extraída.
- Como atualizações, permissões, caminhos com espaços/acentos, pastas somente leitura e múltiplas instâncias funcionariam.
- Como evitar misturar dados portáteis com dados de uma instalação normal.
- Como fazer backup, migração e desinstalação sem perda de dados.
- Se o formato de distribuição pode ser mantido no GitHub Actions sem hacks frágeis.

Caso uma edição portátil não seja segura ou confiável, continuar com o instalador NSIS atual. Não sacrificar a integridade dos dados para oferecer portabilidade.

## 4. Divisão de responsabilidades

### Moku — frontend e aplicativo Windows

Moku é a camada de interface em Svelte/SvelteKit, empacotada como aplicativo desktop por Tauri/Rust. Responsabilidades principais:

- Interface, navegação, Home, biblioteca, busca e páginas de detalhes.
- Experiência de uso das extensões e filtros.
- Pesquisa global e por fonte.
- Fluxo visual de migração.
- Preferências, zoom, responsividade, configurações e apresentação de diagnósticos.
- Integração com a API do Tsunagu.
- Build e distribuição desktop Windows.

### Tsunagu — backend

Tsunagu é o backend do Moku, implementado principalmente em Go, com banco de dados, API GraphQL, processamento de mídia, fila de downloads, sincronização e integração com o sandbox JVM usado para executar extensões.

Responsabilidades principais:

- Importar/exportar backups e persistir a biblioteca.
- Gerenciar extensões, fontes, metadados, capítulos e progresso.
- Expor operações de pesquisa, filtros, capítulos e detalhes para o Moku.
- Gerenciar fontes indisponíveis e dados preservados de extensões removidas.
- Coordenar operações de migração e sincronização.
- Fornecer dados precisos para diagnósticos e estatísticas.

Mudanças que envolvam os dois repositórios devem ser coordenadas. A interface não deve simular ou inventar dados que o backend não consegue garantir.

## 5. Contrato permanente de trabalho

Estas regras são obrigatórias para qualquer continuação:

1. **Uma tarefa funcional delimitada por vez.** Fazer trabalho substancial e completo dentro da tarefa escolhida; não dividir artificialmente uma melhoria em alterações cosméticas minúsculas apenas para responder várias vezes.
2. **Não implementar tudo de uma vez.** Seguir a ordem de prioridade, concluir uma etapa, executar verificações e só então passar à próxima.
3. **Resumo ao usuário.** Ao concluir cada etapa, explicar de forma curta o que foi feito, o que foi testado, o que ainda falta e se é necessário o usuário testar. O usuário prefere resumos, não relatórios enormes no chat.
4. **Aguardar o sinal de continuidade.** O usuário revisará o resumo e responderá “continue” ou indicará ajustes antes da próxima etapa relevante.
5. **Não pedir novamente informações já dadas.** Ler este arquivo e o arquivo companheiro antes de perguntar qualquer coisa.
6. **Não trabalhar em background nem prometer entrega futura.** Todo trabalho anunciado deve ser feito nesta etapa da conversa.
7. **Somente nos forks do usuário.** Não abrir PRs, commits ou alterações nos projetos upstream. Não trabalhar na biblioteca original Suwayomi.
8. **Branch de desenvolvimento.** Fazer alterações na branch \`work/windows-desktop\` ou em branches de tarefa criadas a partir dela; manter \`main\` sem alterações experimentais.
9. **Documentar nos dois projetos.** Atualizar este arquivo no Moku e no Tsunagu sempre que houver decisão, descoberta técnica relevante, requisito, implementação, commit, teste, falha, bloqueio ou mudança de prioridade. O conteúdo compartilhado deve permanecer coerente. Informar os dois commits de documentação/implementação.
10. **Testar antes de declarar concluído.** Não dizer que algo funciona apenas porque o código foi escrito. Separar testes executados, testes que passaram, testes pendentes e verificações que dependem do ambiente do usuário.
11. **Mudanças pequenas e revisáveis.** Preferir alterações focadas, sem reescrever componentes ou APIs inteiras quando uma adaptação localizada resolver.
12. **Não destruir dados.** Nenhuma remoção, desativação, substituição ou migração automática de biblioteca/extensão sem ação explícita do usuário.
13. **Sem dados inventados.** Não criar capítulos, páginas, autores, números, URLs, capas ou metadados sem evidência. Marcar incerteza com clareza.
14. **Preservar o que já funciona.** Não remover uma função existente por conveniência. Comparar com o comportamento anterior e incluir regressões nos testes.
15. **Proteger o upstream.** Não fazer merge cego de novidades. Revisar diferenças e conflitos antes de incorporar atualizações.
16. **Manter o produto Windows em mente.** Validar o comportamento real de desktop, caminhos locais, permissões e processos Windows; não assumir que um teste web valida o aplicativo Tauri.

Antes de encerrar qualquer etapa, atualizar a seção de progresso deste documento nos dois forks.

## 6. Requisitos funcionais completos

### 6.1. Importação completa da biblioteca Suwayomi — prioridade máxima (P0)

**Estado: validado manualmente pelo usuário no Moku Test isolado em 16/12/2026.** A biblioteca original do Suwayomi não foi alterada e o pacote de migração permanece um artefato local do usuário.

#### Auditoria do backup real

O usuário executou o script local de auditoria e conferiu o backup automático `.tachibk`:

- 453 obras no backup e 453 na biblioteca local.
- 453 correspondências exatas por `sourceId + URL`; nenhuma obra sem correspondência, nenhum registro local ausente do backup e nenhuma identidade duplicada.
- 67.185 capítulos, 820 registros de histórico e 46 fontes listadas.
- 423 arquivos de capa presentes no cache local e associados a obras; 30 obras não tinham arquivo de capa no cache no momento da auditoria.
- O pacote `Moku-Library-Backup.mokubackup` foi gerado com `backup.tachibk`, `manifest.json`, capas e hashes SHA-256. A criação foi concluída sem modificar o backup ou o cache original.

O usuário instalou o Moku Test com backend Tsunagu integrado, importou o pacote e confirmou que todas as obras e capas apareceram. Os números exibidos nas abas da biblioteca foram:

| Categoria | Quantidade confirmada |
|---|---:|
| Manga | 188 |
| Manwhas | 95 |
| HQ | 3 |
| Aquelas crocancias | 167 |
| **Total** | **453** |

#### Implementação preservadora concluída

- O Tsunagu reconhece backups `.tachibk` normais e arquivos `.mokubackup`.
- Obras sem extensão correspondente instalada são preservadas como mídia e fonte indisponível, com `legacy_source_id`, metadados, capítulos e identidade externa disponíveis; não são descartadas por falta da extensão.
- As categorias são associadas pelo valor `BackupCategory.Order`.
- O importador processa em lotes, preserva datas de inclusão e associa progresso/bookmarks disponíveis.
- O pacote complementar valida o arquivo, os caminhos, a assinatura das imagens e os hashes SHA-256. As capas são associadas por `sourceId + URL`, gravadas no cache próprio do Tsunagu e não sobrescrevem uma capa personalizada ou um arquivo local já existente.
- Há testes de importação, reimportação, round-trip, identidade e restauração idempotente de capas.
- O Moku permite escolher `.tachibk` e `.mokubackup` no fluxo de importação.

#### Limites que ainda não devem ser presumidos

A confirmação manual cobre as 453 obras, a exibição das capas e os totais de categoria. Ainda não houve confirmação do usuário sobre a correspondência individual de todo o histórico, progresso, bookmarks e todos os capítulos de cada obra. O backup contém 820 entradas de histórico e 67.185 capítulos, mas esses totais de origem não devem ser confundidos com uma conferência visual campo a campo no Moku. O fato de 30 obras não possuírem arquivo de capa no cache original também deve permanecer documentado, mesmo que o usuário tenha visto capas em todas as obras depois da importação.

**Critério de aceite da etapa principal atingido:** o usuário confirmou 453/453 obras visíveis no Moku Test e os totais de categoria acima. Não é necessário pedir novamente o backup ou qualquer arquivo privado ao usuário.

### 6.2. Pesquisa global — prioridade alta (P1)

A pesquisa global atual do Moku consulta várias fontes, mas achata os resultados numa grade única e deduplica por ID/título. Isso pode esconder a ocorrência de uma obra em outra extensão.

Requisitos:

- Agrupar resultados por extensão/fonte.
- Mostrar apenas fontes que retornaram resultados.
- Exibir nome, ícone e idioma da extensão e a quantidade de resultados quando disponível.
- Ao clicar no nome da extensão, abrir a pesquisa daquela consulta exclusivamente dentro dela.
- Não descartar silenciosamente resultados de outra fonte por deduplicação global. Duplicidades devem ser identificadas de forma explícita e preservar a possibilidade de escolher a fonte.
- Permitir selecionar quais extensões participam da pesquisa.
- Configurar preferências/prioridade de idioma, incluindo português, multi, inglês e outros idiomas disponíveis.
- Permitir uma ordem de preferência clara, sem depender acidentalmente da ordem do array de fontes.
- Melhorar a precisão da pesquisa comparando resultados com o Suwayomi para consultas reais escolhidas pelo usuário.
- Preservar pesquisa, filtros e posição ao entrar e voltar de detalhes, quando aplicável.
- Carregar páginas progressivamente sem solicitar todo o catálogo de uma vez.

A pesquisa deve apresentar resultados úteis, sem permitir que uma fonte com muito mais títulos domine completamente a experiência.

Aprimoramentos aprovados para a apresentação da pesquisa global:

- Cada fonte deve ter sua própria seção/linha horizontal de resultados, com rolagem horizontal ou carrossel independente, mantendo visíveis nome, ícone, idioma e quantidade de resultados da extensão. Não voltar a achatar tudo numa grade única.
- Respeitar uma ordem de fontes configurável/priorizada e, quando houver, fontes fixadas pelo usuário; não depender da ordem em que as respostas de rede chegam.
- Manter fontes sem resultados fora da lista principal, sem apagar ou esconder resultados de outras fontes.
- Melhorar a relevância dentro de cada fonte: correspondência exata, título normalizado, títulos alternativos/aliases e correspondências aproximadas devem ser avaliados de forma previsível. Não fundir resultados de fontes diferentes.
- Em cada resultado, mostrar a quantidade total de capítulos da obra naquela fonte, para que o usuário compare versões e escolha a mais completa sem abrir uma por uma.
- Quando a análise confiável identificar lacunas, exibir junto da contagem o número de capítulos ausentes, por exemplo: “Naruto — 700 capítulos (12 capítulos ausentes)”. Quando não houver capítulos ausentes, mostrar somente “Naruto — 700 capítulos”, sem rótulo ou contador de ausências.
- Se a fonte não fornecer dados suficientes para contar capítulos, não inventar zero nem uma contagem; mostrar que a contagem está indisponível ou ainda sendo carregada. Não afirmar ausência quando a análise for inconclusiva.
- A contagem e as lacunas devem aparecer tanto na pesquisa global normal quanto na pesquisa de destino durante a migração. Também devem ser reutilizadas na pesquisa individual por fonte quando o resultado for apresentado no mesmo formato.
- Obter/enriquecer contagens e lacunas em lotes limitados, com cache e cancelamento de consultas obsoletas. Não disparar uma consulta de detalhes para todos os resultados simultaneamente nem deixar a pesquisa inutilizável enquanto os metadados chegam.
- Ao abrir uma obra a partir da pesquisa normal e retornar, restaurar a consulta, filtros, fontes selecionadas, páginas já carregadas e a posição exata do scroll. Não reiniciar a lista no topo nem perder resultados já carregados.

### 6.3. Navegação e pesquisa dentro de uma fonte — prioridade alta (P1)

Esta exigência foi explicitamente acrescentada pelo usuário.

Na tela de uma extensão específica:

1. **Carregamento infinito por rolagem:** eliminar o botão \`Load more\`. Ao chegar perto do fim da lista, carregar automaticamente a próxima página. Carregar em blocos/páginas conforme necessário, nunca buscar o catálogo inteiro ao abrir.
2. Implementar proteção contra solicitações duplicadas, falhas, mudança de consulta e troca rápida de extensão. Cancelar requisições obsoletas e não misturar resultados de pesquisas diferentes.
3. **Filtros nativos da extensão:** oferecer os filtros que a própria fonte disponibiliza, como ocorre no Suwayomi. Não limitar aos poucos exemplos mencionados pelo usuário (autor, status etc.); a implementação precisa suportar a variedade real do sistema de filtros.
4. Cobrir filtros de texto, seleção, checkbox, tri-state, ordenação, cabeçalhos, separadores e grupos aninhados, conforme os tipos já representados pela API.
5. Aplicar os filtros à busca da extensão, com estado claro, botão de aplicar/limpar e tratamento de erros.
6. Não inventar filtros que a extensão não suporta nem tratar uma pesquisa textual como se fosse equivalente ao filtro nativo.
7. **Pesquisas salvas:** guardar consulta e filtros associados a cada extensão, com nome editável, reutilização e remoção explícita.
8. **Ocultar obras já salvas na biblioteca:** opção durante navegação/pesquisa por fonte.
9. **Ações rápidas:** permitir adicionar/remover da biblioteca diretamente no card quando seguro, com indicação clara do estado.
10. **Verificação de duplicidade:** não adicionar cegamente uma obra que já esteja representada na biblioteca ou por outra fonte.
11. **Popular e Recentes:** oferecer uma área de obras populares e outra de lançamentos recentes, quando a fonte suportar essas operações, além da pesquisa.
12. Mostrar estados de carregamento, fim dos resultados, erro e repetição de tentativa de forma claros.

Descoberta confirmada: o adaptador \`discovery.ts\` já possui \`filterOptions()\`, \`latestUpdates()\` e \`search(..., filters)\`; a API GraphQL do Tsunagu declara \`search(extensionId, query, page, filters)\` e \`filterOptions(extensionId)\`. Em 16/12/2026, \`SourceTab.svelte\` recebeu infinite scroll com \`IntersectionObserver\`, carregamento incremental, bloqueio de chamadas simultâneas, cancelamento de requisições obsoletas, verificação da identidade da fonte/consulta e deduplicação entre páginas. O botão manual \`Load more\` foi removido do fluxo normal. Moku CI #49920648885 passou integralmente. A etapa seguinte é integrar a renderização recursiva dos filtros nativos (incluindo grupos aninhados) e encaminhar os \`FilterInput[]\` à busca real da fonte.

### 6.4. Popular Right Now — prioridade média

O recurso atual já busca populares em várias fontes. Melhorar:

- Seleção explícita das fontes que alimentam a seção.
- Mistura equilibrada entre fontes.
- Evitar que uma extensão com muitos resultados monopolize a lista.
- Embaralhar resultados e oferecer nova mistura/atualização.
- Respeitar preferências de idioma.
- Evitar duplicatas sem apagar a possibilidade de descobrir a mesma obra em outra fonte.
- Não carregar tudo de uma só vez.

### 6.5. Tags e gêneros — prioridade alta

A navegação por tags deve funcionar de forma confiável.

Descobertas já confirmadas:

- \`Search.svelte\` contém \`enrichGenres(_signal)\` vazio.
- \`TagTab.svelte\` chama \`tsunagu.filterOptions\`, mas erros são capturados silenciosamente.
- Há caminhos de pesquisa alternativa que podem retornar obras sem metadados de gênero; um filtro posterior pode removê-las, deixando a categoria vazia.
- O matching depende de nomes comuns e pode não cobrir sinônimos ou aliases de cada fonte.

Objetivos:

- Corrigir a função de enriquecimento e o fluxo de cache/metadados.
- Tratar erros de filtro de forma visível e recuperável.
- Normalizar nomes, aliases e sinônimos com cuidado.
- Respeitar metadados realmente fornecidos pela fonte.
- Testar categorias como Fantasia e outras tags comuns em múltiplas extensões e idiomas.
- Não classificar uma obra como pertencente a um gênero sem evidência.

### 6.6. Migração de obras entre fontes — prioridade alta

O fluxo atual não satisfaz a experiência exigida.

O usuário quer um processo semelhante ao Suwayomi, porém com uma tela de inspeção melhor:

1. Ao escolher migrar uma obra, pesquisar seu nome em todas as extensões disponíveis, não apenas numa extensão escolhida previamente.
2. Apresentar os resultados agrupados por extensão, com nome, ícone, idioma e cards das obras encontradas.
3. Não migrar automaticamente ao clicar num resultado.
4. Clicar num resultado abre uma página completa de detalhes daquela versão na fonte: capa, título, descrição, autores/artistas, status, gêneros/tags, quantidade de capítulos e lista de capítulos quando disponível.
5. Possibilitar abrir um capítulo de amostra para verificar qualidade antes de decidir.
6. Ao voltar, retornar exatamente à tela de migração da mesma obra, preservando consulta, filtros, resultados, posição de rolagem, seleção e estado de carregamento.
7. Exigir confirmação explícita antes de executar a migração.
8. Mostrar a quantidade de capítulos no resultado e comparar com a origem.
9. Em cada resultado, oferecer ações separadas equivalentes a “Show entry” e “Migrate”. “Show entry” abre a página completa daquela obra naquela fonte; “Migrate” inicia o fluxo de migração para aquela correspondência, sem executar a migração imediatamente.
10. A página “Show entry” deve permitir inspecionar capa, título, descrição, autores/artistas, status, gêneros/tags, quantidade e lista de capítulos, informações da fonte e abrir/ler capítulos quando disponíveis. Deve ser possível voltar à mesma lista e então escolher “Migrate”.
11. A lista da pesquisa de migração também deve exibir total de capítulos e, quando a análise for confiável, o número de capítulos ausentes; quando não houver lacunas, omitir completamente o rótulo “capítulos ausentes”.
12. Na migração em lote, manter estado e resultado por obra, com concorrência controlada, filas independentes por fonte, cancelamento individual, retry, possibilidade de escolher manualmente uma correspondência alternativa e retomada após interrupção. Distinguir pelo menos aguardando, pesquisando, encontrada, sem correspondência, desatualizada, falhou, pronta, migrando, concluída e cancelada; não aceitar silenciosamente o melhor resultado sem revisão quando houver dúvida.
9. Identificar possíveis lacunas numéricas com cautela.

A comparação de capítulos não deve acusar ausência quando houver especiais, capítulos extras, numeração decimal, duplicatas de scanlator ou convenções diferentes. Exibir como “possíveis lacunas numéricas” e fornecer detalhes, não como certeza absoluta.

O fluxo deve buscar detalhes e capítulos de forma progressiva/lazy quando possível, evitando rajadas excessivas de requisições.

Ao entrar em “Show entry” a partir da pesquisa de migração, guardar o estado completo da tela de origem. Ao voltar, restaurar consulta, filtros, fontes, resultados já carregados, página/cursor, seleção, estado de carregamento e posição exata do scroll. O mesmo princípio vale para a pesquisa normal: abrir e fechar detalhes não pode levar o usuário de volta ao topo.

A migração não deve excluir automaticamente a origem nem alterar a biblioteca até a confirmação do usuário. Relatar claramente o que será preservado (progresso, favoritos, categorias, histórico) e o que depende da fonte de destino.

Arquivos atuais relevantes: \`MigrateModal.svelte\` e \`SourceMigrateModal.svelte\`. O fluxo individual atual consulta a extensão selecionada e oferece preview limitado; a migração em lote procura apenas na fonte-alvo e pode aceitar o melhor resultado com limiar de similaridade. Isso precisa ser revisto com segurança.

### 6.7. Saúde e manutenção das extensões — prioridade média

Criar uma tela/indicador de diagnóstico de extensões.

Distinguir pelo menos:

- Operacional.
- Cloudflare / bloqueio anti-bot.
- Fonte não encontrada ou extensão removida.
- Indisponibilidade do serviço.
- Limitação de taxa/rate limit.
- Falha de rede/timeout.
- Erro de parsing.
- Erro interno/desconhecido.

Exibir última verificação/último erro quando houver dados confiáveis, e permitir uma verificação manual ou sob demanda. Evitar testar todas as extensões agressivamente ou em intervalos curtos.

**Regras obrigatórias do usuário:**

- Nunca desinstalar ou desativar automaticamente uma extensão.
- Se uma extensão não tiver nenhuma obra salva, pode recomendar opcionalmente desinstalar/desativar, sem executar a ação.
- Se a extensão tiver obras salvas, recomendar preservar e migrar essas obras antes de considerar remoção.
- Nunca sugerir a remoção de uma extensão com obras vinculadas sem alertar sobre essas obras e oferecer uma rota de migração.
- Não confundir Cloudflare com extensão definitivamente quebrada.
- O usuário sempre decide.

O Moku já possui categorias de erro em \`sourceErrors.ts\`, e os cards de extensão já exibem contagem da biblioteca. Reutilizar e ampliar essa estrutura.

### 6.8. Zoom e layout da Home — requisito visual específico

O usuário corrigiu expressamente a interpretação anterior. **Não quer mudar a posição, a ordem ou a organização dos componentes.**

A Home no zoom aumentado deve continuar sendo a mesma Home de 100%, com os mesmos elementos nas mesmas áreas e na mesma composição. O objetivo é que a escala maior encaixe perfeitamente.

Requisitos:

- Preservar a composição, ordem e posição relativa dos elementos.
- Aumentar os elementos com o zoom, mas ajustar dimensões internas, espaços, proporções e limites dos componentes para não ultrapassarem suas áreas.
- Capas, cards, textos, colunas, botões e painéis devem continuar bem encaixados.
- Evitar scroll horizontal e scroll vertical desnecessários causados apenas pelo zoom.
- Não resolver escondendo, removendo ou movendo conteúdo para outra posição.
- Não fazer redesign ou reordenar a Home como reação ao zoom.
- Continuar responsivo dentro dos limites reais da janela. Em escala fisicamente impossível para a resolução disponível, preservar conteúdo e permitir apenas o comportamento inevitável, sem sobreposição ou corte.
- Testar 100% e vários valores acima/abaixo, em diferentes tamanhos de janela.
- Preservar o zoom específico do leitor, sem misturá-lo com o zoom geral da interface.

O layout atual usa zoom global em \`+layout.svelte\` e existem elementos com dimensões fixas, por exemplo na Home/HeroStage. A solução deve corrigir a causa dos transbordamentos, com dimensões e limites bem definidos, sem mudar a composição desejada.

### 6.9. Biblioteca e organização

A biblioteca precisa permanecer integralmente visível e navegável. O usuário aceita carregamento/paginação diferente na biblioteca: a prioridade é conseguir consultar toda a coleção, não impor a mesma estratégia de carregamento progressivo usada na navegação de fontes.

Melhorias aprovadas para investigação:

- Ferramentas para identificar obras duplicadas, capas ausentes e fontes indisponíveis.
- O detector de duplicatas deve agrupar candidatos por título normalizado e títulos alternativos/aliases, considerar diferenças de caixa, espaços, pontuação e variações comuns sem declarar duplicidade apenas por semelhança fraca.
- Exibir os grupos para revisão manual, permitindo abrir e comparar cada obra e sua fonte. Usar processamento em segundo plano/lotes para não bloquear a interface.
- Nunca mesclar, remover ou substituir obras automaticamente. A decisão final e qualquer operação de limpeza pertencem ao usuário.
- Opções para filtrar/ordenar por status, não lidas, recentemente lidas, atualizadas e categorias/pastas, mantendo as funcionalidades atuais.
- Ações em lote para operações seguras em múltiplos títulos/capítulos.
- Não alterar ou apagar dados automaticamente durante uma limpeza.
- Preservar categorias e ordem da biblioteca importada.

### 6.10. Capítulos, leitura e progresso

Investigar e, quando faltar, melhorar:

- Filtros de capítulos lidos/não lidos, baixados, favoritos e outros estados disponíveis.
- Ordenação e filtros por scanlator quando a fonte fornece essa informação.
- Operações em lote para marcar como lido/não lido, baixar ou favoritar, sempre com ação explícita.
- Preservar progresso, posição, histórico e bookmarks durante backup, sincronização e migração.
- Não tratar releases de scanlators diferentes como capítulos ausentes sem comparação adequada.
- Não criar páginas/capítulos falsos nem mudar o progresso sem autorização.
- Ampliar os filtros da lista de capítulos: lidos/não lidos, baixados/não baixados, favoritos/bookmarks, scanlator e demais estados realmente fornecidos; permitir ordenação por ordem da fonte, número do capítulo e data de envio/publicação quando disponível.
- Permitir salvar preferências de filtros/ordenação por obra, sem alterar a configuração de outras obras.
- Criar um detector de capítulos ausentes que encontre lacunas numéricas entre capítulos existentes e apresente a quantidade e os números envolvidos para revisão.
- O detector deve lidar com capítulos especiais, numeração decimal, sequências irregulares, nomes sem número e releases duplicadas de scanlators diferentes. Só contar uma lacuna quando houver evidência suficiente; não confundir diferença de scanlator, especial ou convenção de numeração com capítulo realmente ausente.
- A contagem total e as lacunas devem ser calculadas por fonte/obra, não misturadas entre versões de fontes diferentes. Se a verificação não for confiável, omitir a contagem de ausências em vez de inventar um número.

### 6.11. Histórico de pesquisa e atalhos de descoberta

Ideias adicionais aprovadas para entrar no escopo de investigação:

- Histórico de pesquisas recentes global e por fonte, com opção de repetir e limpar.
- Manter um histórico recente independente para cada extensão, separado do histórico global e separado das pesquisas salvas com filtros. Permitir reutilizar uma consulta individual, remover uma entrada e limpar o histórico daquela fonte; manter também as opções equivalentes do histórico global.
- Estado atual: o histórico global recente já foi implementado; pesquisas salvas por extensão já existiam/foram implementadas, mas não substituem o histórico recente independente por fonte. A parte recente por extensão permanece pendente.
- Atalhos na página da obra para pesquisar por autor, artista, gênero ou tag clicável.
- Permitir decidir se a pesquisa relacionada acontece na fonte atual ou em todas as fontes.
- Pesquisas salvas devem preservar filtros nativos e idioma/escopo quando isso fizer sentido.

### 6.12. Aparência geral

Manter a identidade visual premium do Moku. Priorizar legibilidade, consistência, hierarquia visual, proporções, alinhamentos, estados de carregamento/erro e interação com mouse e teclado.

Não fazer mudanças cosméticas sem necessidade funcional. Não alterar a organização de telas que o usuário não pediu para redesign. Em especial, não confundir a correção do zoom com um novo layout.

---

## 7. Descobertas técnicas iniciais já verificadas

Esta seção guarda descobertas do exame do upstream para orientar a implementação. Confirmar se os arquivos ainda mantêm a mesma lógica ao trabalhar em branches futuras.

### Tsunagu — importação

- \`backend/internal/backup/import.go\`: filtra fontes para instaladas e source ID não zero; ignora obra sem correspondência e emite \`matching source not installed\`.
- \`backend/internal/db/queries/extensions.sql\`: consulta usada para listar fontes instaladas.
- \`backend/internal/db/migrations/0026_title_sources.sql\`: modelo de múltiplas fontes permite preservar referências e extensão removida.
- \`backend/internal/backup/export.go\`: exportação usa fontes/capítulos ativos em parte do processo; revisar preservação de relações multi-source.
- A importação precisa preservar obras órfãs em vez de pular.


### Tsunagu — primeira implementação de importação preservadora (em validação)

Na branch `work/windows-desktop`, foi iniciada a primeira correção do fluxo Mihon:

- `backend/internal/db/migrations/0032_mihon_unavailable_sources.sql`: adiciona `media_sources.legacy_source_id`, índice e triggers para associar posteriormente fontes preservadas quando uma extensão com o mesmo source ID for adicionada ou receber seu source ID.
- `backend/internal/db/sqlcgen/backup_import.go`: helpers manuais de SQL para listar extensões com source ID mesmo desinstaladas, criar mídia/fonte indisponível, preservar data de inclusão e localizar a fonte órfã para reimportação idempotente. O arquivo é manual, não gerado pelo sqlc.
- `backend/internal/backup/import.go`: usa todas as extensões conhecidas com `source_id != 0`, mesmo que estejam desinstaladas; quando a extensão não existe, cria uma obra de biblioteca com metadados disponíveis, capítulos, gêneros, categorias e ID legado da fonte em vez de incrementar `MangaSkipped`. O nome vem de `Backup.Sources`; se não existir, usa um rótulo explícito com o ID, sem inventar package name. Entradas locais (`source=0`) também atualizam capa, descrição, status, autor e artista.
- Categorias agora são mapeadas por `BackupCategory.Order`, não pela posição do array.
- A data original de inclusão é restaurada quando a obra está sendo adicionada pela primeira vez; reimportações não sobrescrevem a data já existente.
- Reimportação de uma fonte ainda ausente procura o registro legado existente para não criar outra obra.
- Entradas locais também preservam os metadados disponíveis e a data original.
- Foram adicionados testes no `TestImportDBInBatches` para fonte conhecida desinstalada, fonte ausente, entradas locais, metadados, gêneros, datas, capítulos/progresso/bookmarks, categorias fora de ordem, reimportação idempotente e relink posterior.
- O workflow `.github/workflows/ci.yml` agora também contempla `push` na branch `work/windows-desktop` e `workflow_dispatch`, além de `main` e `pull_request`. O gatilho manual só aparecerá na interface depois que essa versão do workflow existir no branch padrão; para validar esta branch agora, o gatilho aplicável é `push`.
- Sanity checks executados com SQLite isolado: migração aplicada, relink por INSERT e por UPDATE, proteção contra colisão de identidade, SQLs auxiliares de INSERT/RETURNING, lookup idempotente, mapeamento de extensão desinstalada e preservação de datas. Isso não substitui os testes Go/integração.

**Limitações ainda abertas desta etapa:**

- As execuções #49738914853 (`push`) e #49738923451 (`pull_request`) do commit `2223e35f4c8d51131c504a31b27d0f0b4915f448` terminaram com sucesso completo. Nos dois eventos, `build / vet / test`, `cross-compile` e `gradle test` passaram. O código atual está validado por CI; continua pendente somente a auditoria de uma cópia real do backup `.tachibk` do usuário e a comparação dos registros relatados.
- O clone local não pôde ser obtido neste ambiente por indisponibilidade de DNS para github.com; portanto, não foi possível executar `gofmt`, `go test`, `go vet` ou `go build` localmente.
- O backup real do usuário ainda não foi inspecionado. Os totais 453/172/281 continuam sendo números relatados, não um relatório produzido a partir do arquivo.
- Registros `source=0` cujo URL não siga o formato `local:manga/...`, `local:novel/...` ou equivalente reconhecido ainda são contabilizados como ignorados com aviso, pois o tipo do conteúdo não pode ser inferido com segurança.
- Obras com fonte desconhecida recebem content type `manga` neste primeiro caminho porque o formato não fornece um tipo de conteúdo direto no registro de manga; a preservação de novels e outros tipos exige uma decisão/validação separada.
- Um registro sem package name não participa ainda de toda a sincronização de fontes/capítulos como uma fonte normal. A sincronização de progresso de obras órfãs entre dispositivos precisa de uma etapa própria.
- Campos do backup ainda não totalmente restaurados incluem histórico individual, notas, último page read, excluded scanlators, preferências do viewer e demais flags/version metadata.
- Capas ainda preservam a URL disponível; bytes de cache do Suwayomi ainda precisam ser encontrados/exportados.
- A associação automática por source ID evita colisão de package/external ID; quando já existe outra obra com a mesma identidade de fonte, o vínculo legado não é fundido automaticamente. Esse caso deve permanecer seguro e ser tratado como possível duplicata, não resolvido por merge silencioso.

### Tsunagu — exportação preservadora de fontes indisponíveis (validação pendente)

A revisão do fluxo de exportação encontrou uma perda de identidade no round-trip: antes da extensão retornar, uma fonte órfã tem `media.extension_id = NULL`. O exportador usava apenas esse campo para calcular `BackupManga.Source`, gravando `0` para uma obra remota. Na importação seguinte, `Source=0` é reservado para entradas locais e uma URL remota não passa pelo parser local.

- `backend/internal/db/sqlcgen/backup_import.go`: helper manual `ListUnavailableSourcesForBackup` lista apenas fontes de extensão ativas (`priority=0`), ainda órfãs, pertencentes à biblioteca e fora do tipo anime.
- `backend/internal/backup/export.go`: usa `legacy_source_id` para preencher `BackupManga.Source` e inclui o nome da fonte em `Backup.Sources`, sem alterar a lógica de fontes normais ou locais.
- `backend/internal/backup/roundtrip_test.go`: `TestUnavailableSourceExportImportRoundTrip` importa uma fonte órfã, exporta e reimporta em outro banco isolado; confere ID/nome da fonte, título, capítulo, bookmark e progresso.
- Commit Tsunagu: `9748de91dc8aa2d71b0be9725128ddc45a05c99b` — [Fix: Keep Unavailable Mihon Sources in Backup Exports](https://github.com/mYagoSec/Tsunagu/commit/9748de91dc8aa2d71b0be9725128ddc45a05c99b).
- O teste foi executado como parte de `go test ./...` e passou no commit `2223e35` (execuções #49738914853 e #49738923451); a validação total do backend ainda depende da etapa `cross-compile`.
### Tsunagu — filtros e últimas atualizações

- \`backend/internal/api/graph/schema.graphqls\`: declara \`search\` com argumento \`filters\` e \`filterOptions\`.
- \`schema.resolvers.go\`: implementa \`FilterOptions\`.
- Moku \`src/lib/server-adapters/tsunagu/discovery.ts\`: já possui métodos \`search(..., filters)\`, \`filterOptions()\` e \`latestUpdates()\`.
- A tela de fonte no Moku ainda não usa o potencial de filtros e não apresenta Recentes nessa área.

### Moku — pesquisa e tags

- \`src/lib/components/browse/SourceTab.svelte\`: botão Load more e pesquisa sem filtros na navegação da fonte.
- \`src/lib/components/browse/KeywordTab.svelte\`: pesquisa global consulta fontes, mas achata resultados e faz deduplicação global; precisa agrupar por fonte.
- \`src/lib/components/browse/Search.svelte\`: \`enrichGenres()\` está vazia.
- \`src/lib/components/browse/TagTab.svelte\`: depende de filterOptions e tem tratamento de falhas que pode ocultar problemas.
- \`src/lib/components/browse/lib/searchFilter.ts\`: funções de filtro/gêneros que precisam de testes e revisão.

### Moku — migração

- \`src/lib/components/shared/manga/MigrateModal.svelte\`: migração individual limitada à extensão selecionada e preview parcial.
- \`src/lib/components/extensions/panels/SourceMigrateModal.svelte\`: fluxo de migração por fonte-alvo; pesquisa uma página e pode aceitar automaticamente a melhor correspondência. Revisar para atender à confirmação e inspeção exigidas.

### Moku — fontes e erros

- \`src/lib/core/sourceErrors.ts\`: já classifica diversos erros, incluindo Cloudflare, indisponibilidade, rate limit, rede, parsing e interno.
- \`src/lib/components/extensions/ExtensionCard.svelte\`: mostra quantidade de obras salvas e ações de extensão.
- Ampliar diagnósticos com cuidado e sem remoção automática.

### Moku — zoom

- \`src/routes/+layout.svelte\`: aplica zoom ao documento.
- \`src/lib/components/home/HeroStage.svelte\`: possui dimensões fixas na composição da Home.
- A solução deve preservar a mesma composição em escalas distintas.

### Distribuição Windows

- \`src-tauri/tauri.conf.json\`: Tauri configura bundle NSIS e \`installMode: currentUser\`.
- \`.github/workflows/release.yml\`: prepara o executável Tsunagu e sandbox/runtime Java, gera instalador Windows x64 e ARM64.
- \`src-tauri/tauri.windows.conf.json\`: substitui os recursos incluídos para o backend Windows.
- \`src-tauri/installer-hooks.nsh\`: encerra os processos durante instalação/desinstalação e configura a regra de firewall do Moku Sync.
- Release upstream \`v0.16.0\`: pacote oficial Windows publicado é setup EXE; nenhum ZIP portátil Windows foi encontrado nos assets consultados.

---

## 8. Roadmap e ordem de execução

A prioridade pode ser ajustada por uma decisão explícita do usuário, mas não se deve saltar a segurança da biblioteca.

### Fase 0 — Preparação e segurança

- [x] Confirmar os forks e permissões.
- [x] Confirmar que os forks estavam alinhados ao upstream.
- [x] Criar branch \`work/windows-desktop\` nos dois forks.
- [x] Gravar este documento nos dois repositórios.
- [x] Auditar a estrutura inicial dos forks e confirmar alinhamento inicial com upstream.
- [x] Identificar os comandos de build/teste e revisar os workflows Windows/backend; execução automatizada ainda pendente.
- [ ] Definir estratégia de integração entre Moku e Tsunagu.

### Fase 1 — Auditoria e correção da importação (P0)

- [ ] Obter/inspecionar uma cópia do backup \`.tachibk\` real do usuário.
- [ ] Criar auditoria que conte obras, categorias, referências de fontes e dados presentes.
- [ ] Comparar os 453 itens esperados com os importados atuais.
- [ ] Corrigir mapeamento de categorias por \`Order\`.
- [ ] Implementar preservação de obras sem extensão instalada.
- [ ] Preservar referência de fonte original e permitir relink posterior.
- [ ] Auditar e preservar capas/cache de imagens.
- [ ] Revisar exportação e round-trip.
- [x] Ampliar testes automatizados para fontes instaladas, conhecidas mas desinstaladas, ausentes, categorias fora de ordem, reimportação idempotente e relink posterior (ainda não executados).
- [ ] Executar os testes Go/build/vet numa cópia de dados; nunca substituir o banco ou a biblioteca original do usuário.
- [ ] Produzir relatório final de correspondência, sem descartes silenciosos.

### Fase 2 — Navegação por fonte (P1)

- [x] Implementar filtros nativos em todos os tipos suportados pela API (código implementado; validação manual pendente).
- [x] Conectar estado de filtro à pesquisa real no backend (código implementado e CI aprovado).
- [x] Substituir Load more por infinite scroll com paginação incremental (código implementado e CI aprovado).
- [x] Adicionar pesquisas salvas por extensão, com salvar, aplicar, renomear e excluir (validação manual pendente).
- [x] Adicionar opção de ocultar obras já presentes na biblioteca (validação manual pendente).
- [x] Adicionar ação rápida segura de adicionar/remover obras à biblioteca (validação manual pendente).
- [x] Adicionar os modos Popular, Recentes (quando suportado pela fonte) e Pesquisa.
- [x] Tratar erros, cancelamento, duplicação de páginas e estado vazio.

### Fase 3 — Pesquisa global, tags e populares

- [x] Agrupar pesquisa global por extensão (já existente em `KeywordTab.svelte`, com estado e paginação por fonte).
- [x] Manter resultados agrupados por fonte, sem fazer uma fonte desaparecer por deduplicação de outra.
- [x] Controles de fontes/idiomas e priorização configurável já disponíveis na pesquisa por palavra-chave.
- [ ] Melhorar precisão e comparar amostras com o comportamento do Suwayomi.
- [ ] Exibir resultados em seções/linhas horizontais por fonte e oferecer ordem/prioridade configurável e relevância por título/alias.
- [ ] Mostrar contagem total de capítulos nos cards da pesquisa normal e, apenas quando confiável, a contagem de capítulos ausentes.
- [ ] Preservar integralmente pesquisa, filtros, fontes selecionadas, páginas carregadas e scroll ao abrir uma obra e voltar.
- [ ] Adicionar histórico recente independente por extensão, sem substituir o histórico global nem as pesquisas salvas da fonte.
- [x] Corrigir a semântica de seleção de várias tags em AND/OR e filtros nativos parciais.
- [x] Recuperar gêneros/status ausentes na busca por tags, distribuir detalhes em rodízio por fonte e oferecer enriquecimento progressivo do cache local em lotes de até 80, com retry e sem repetição de itens já consultados.
- [x] Adicionar shuffle local ao Popular Right Now, preservando itens já carregados, paginação de renderização e resultados que chegam depois sem refazer chamadas de rede.
- [x] Manter cursores independentes do Popular Right Now por fonte e deixar de consultar fontes esgotadas; testes do helper e CI aprovados.
- [ ] Continuar avaliando a qualidade e a contribuição de fontes com volumes diferentes para o Popular Right Now.
- [x] Adicionar histórico local de pesquisas globais, reutilização/limpeza e atalhos de autor/artista para pesquisa global.

### Fase 4 — Migração

- [ ] Pesquisa de correspondências em todas as fontes.
- [ ] Agrupamento por extensão.
- [ ] Página de detalhes de inspeção antes da migração.
- [ ] Amostra de capítulo.
- [ ] Preservação de estado da tela de migração ao voltar.
- [ ] Contagem e comparação cuidadosa de capítulos, incluindo lacunas numéricas confiáveis no resultado da pesquisa de migração.
- [ ] Ações separadas “Show entry” e “Migrate” para cada correspondência.
- [ ] Ficha “Show entry” completa, com detalhes, tags, lista de capítulos e possibilidade de abrir/ler uma amostra.
- [ ] Retornar da ficha à pesquisa preservando exatamente scroll, páginas, filtros, fontes e estado.
- [ ] Migração em lote com estado por obra, concorrência controlada, cancelamento individual, retry, escolha manual de alternativa e retomada.
- [ ] Confirmação explícita e resumo das alterações antes de executar.
- [ ] Testes com títulos iguais, traduções, especiais e scanlators diferentes.

### Fase 4A — Filtros e completude de capítulos

- [ ] Filtros de lidos/não lidos, baixados, favoritos e scanlator, com ordenação por fonte/número/data quando disponível.
- [ ] Salvar filtros e ordenação separadamente por obra.
- [ ] Detectar lacunas numéricas com tratamento de especiais, decimais, numeração irregular e releases de scanlators diferentes.
- [ ] Reutilizar a análise segura de capítulos na pesquisa normal e na pesquisa de migração.

### Fase 5 — Diagnóstico de extensões e manutenção

- [ ] Indicador de saúde com classificação de erros.
- [ ] Última verificação e detalhes do erro.
- [ ] Recomendações contextuais baseadas no número de obras salvas.
- [ ] Ferramentas de duplicatas, capas ausentes e fontes órfãs.
- [ ] Agrupar duplicatas candidatas por título normalizado/aliases e exigir revisão explícita; nunca mesclar ou remover automaticamente.
- [ ] Nenhuma desinstalação/desativação automática.

### Fase 6 — Layout, zoom e acabamento

- [ ] Corrigir zoom sem mudar posição/composição da Home.
- [ ] Testar escala 100% e escalas maiores/menores.
- [ ] Evitar overflow e scroll desnecessários.
- [ ] Revisar proporção, alinhamento e estados das telas relevantes.
- [ ] Garantir que zoom geral e zoom do leitor sejam independentes.

### Fase 7 — Qualidade e Windows release

- [ ] Rodar testes do frontend e backend.
- [ ] Rodar verificações de tipos, lint/checks e builds aplicáveis.
- [ ] Compilar o aplicativo Tauri Windows x64 com o Tsunagu integrado.
- [ ] Conferir integridade do executável, sandbox e runtime Java incluídos.
- [ ] Testar abertura, encerramento, atualização, banco de dados, caminhos Windows e Sync.
- [ ] Verificar GitHub Actions e artefatos antes de disponibilizar build para o usuário.
- [ ] Investigar pacote portátil apenas depois de estabilizar o instalador.

---

## 9. Critérios de qualidade e testes

Toda mudança deve ter critérios objetivos de aceite.

### Testes de dados

- Contagem antes/depois.
- Categorias e ordem corretas.
- Nenhuma obra descartada sem registro/explicação.
- Fontes ausentes preservadas.
- Capas verificadas como bytes/arquivo ou URL válida, sem falsa indicação de sucesso.
- Progresso e bookmarks comparados.
- Importar/exportar e reimportar numa base de teste.

### Testes de busca

- Testar uma mesma consulta em várias fontes e idiomas.
- Verificar resultados agrupados e ausência de perda por deduplicação.
- Verificar busca com filtros variados e filtros agrupados.
- Paginação incremental sem duplicatas, páginas puladas ou chamadas repetidas.
- Trocar fonte/consulta rapidamente e confirmar que resultados antigos não aparecem.

### Testes de migração

- Fonte com muitos resultados e fonte sem resultados.
- Resultado semelhante, mas não correspondente.
- Títulos alternativos/traduzidos.
- Capítulos especiais, decimais e duplicados por scanlator.
- Voltar dos detalhes mantendo a pesquisa e a posição.
- Confirmar que nada muda antes da confirmação final.

### Testes de interface

- Windows Desktop em diferentes dimensões de janela.
- Escala de 100%, abaixo e acima de 100%.
- Sem elementos cortados, sobrepostos ou fora do container.
- A mesma organização da Home deve ser mantida no zoom.
- Mouse, teclado, foco, estados de carregamento, erro e vazio.

### Testes de build Windows

- Aplicativo abre e encerra sem deixar processo Tsunagu órfão.
- Backend integrado inicia corretamente.
- Runtime Java/sandbox e extensões funcionam.
- Banco de dados e pastas locais são preservados em atualização.
- Instalador current-user funciona sem exigir instalação global.
- Regras de firewall e Sync não quebram a experiência.
- Nenhum recurso Linux/macOS/Android alterado sem justificativa.

**Regra de conclusão:** uma etapa só é considerada feita quando o código, os testes e os critérios de aceite correspondentes forem verificados. Testes pendentes devem permanecer marcados como pendentes.

---

## 10. Histórico de decisões e alterações

Manter registro cronológico. Cada entrada deve mencionar data, repositório/branch, resumo, motivo, commit(s), testes e resultado.

### 16/12/2026 — criação do escopo inicial

- Confirmados os forks \`mYagoSec/Moku\` e \`mYagoSec/Tsunagu\`.
- Confirmados os upstreams como pais dos forks.
- Verificado que os forks estavam iguais aos commits upstream consultados.
- Criada a branch \`work/windows-desktop\` em ambos.
- Confirmado foco em Moku Desktop Windows x64.
- Release \`v0.16.0\` consultada: há instalador NSIS x64; nenhum pacote portátil Windows oficial foi encontrado.
- Criada a especificação completa de requisitos, roadmap, descobertas e regras de trabalho.
- Nenhuma funcionalidade foi implementada ainda.

### 16/12/2026 — primeira implementação de preservação da importação (validação pendente)

- Repositório principal alterado: `mYagoSec/Tsunagu`, branch `work/windows-desktop`. O fork Moku não recebeu alterações funcionais nesta etapa.
- Arquivos alterados: `backend/internal/db/migrations/0032_mihon_unavailable_sources.sql`, `backend/internal/db/sqlcgen/backup_import.go`, `backend/internal/backup/import.go`, `backend/internal/backup/importdb_test.go`.
- Implementado: importar extensão conhecida mesmo quando desinstalada; preservar fonte ausente com ID legado; preparar relink; mapear categorias por `Order`; preservar gêneros e data de inclusão; evitar duplicar a fonte órfã em reimportação.
- Testes adicionados/atualizados: fonte desinstalada, fonte inexistente, categorias fora de ordem, metadados, gêneros, data original, entradas locais, capítulos/progresso/bookmark, reimportação sem alteração de data e relink.
- Ajustes adicionais após revisão estática: declaração explícita do escopo de erro no caminho de fonte ausente, propagação de erro de fechamento do cursor SQL, preservação da data existente em reimportações e metadados das entradas locais. O teste passou a usar helper próprio do pacote externo `backup_test`.
- CI atualizado para disparar em `push` da branch de trabalho e por `workflow_dispatch`; a API ainda reportou zero workflow runs/checks.
- Commits Tsunagu desta etapa: `b51efa8cce2499e33cf38c5287be3cf09a015c00`, `bf15c4f60f7d45e0526ba2c85374fd3b38e98399`, `9ca81f2dc74de85e6d2b9e5ab4a4665e7580dc68`, `f44baa398f69901c8cb9639d4dddae98c13a24ab`, `2b460affd2b446f0a3e20d2c23c230ae9c87f256`, `ce99c5bc2b80e215067649b78fb6bc80722d38d4`, `c70f35e75042475b7f1dde5ce2e4162dc032b465`, `38be13cf6561633ca417cb24dfffc690bebdf3ce`, `189c786de5198bcc3edc9a5a4c790a5f85e3ff06`, `4ce7992363f01eda8e6cf840da3e86bdf92e3c40`, `ac7c3b9524789c96713f607edf69f5a0f617c03c`, `995e336c2f2eb6de41ae92f101f00df32ef9f47b`, `aedcaf7c359d7ede0722040f01fa0f4ff0b0e6c8`, `57050705215084af4feb9cd7e0409c246ac85946`, `a2500d6ea5194f387cb104e23603d2f1df667b4b`, `3d0cc7a41e9fd243d5e0f08634ca6b722b8f5aec`, `75c13e8562b6024406e7eadbbc6b92904454606f`, `d240287703ccf9548673ffd2da3d91c25ad08308`, `ff4e0dba03d478e723978e4552cefdb35449203e`.
- PR #1: [WIP validation-only draft](https://github.com/mYagoSec/Tsunagu/pull/1), aberto contra o `main` do próprio fork unicamente para tentar disparar CI; permanece draft e **não deve ser mesclado**.
- Testes executados: sanity checks isolados de SQL/SQLite passaram (migração, triggers de relink, proteção contra colisão, INSERT/RETURNING dos helpers, lookup idempotente, fonte desinstalada e datas de obras remotas/locais). Nenhum resultado de CI/check-run Go foi visível mesmo com workflow atualizado; o clone local falhou por indisponibilidade de DNS. Portanto, `go build`, `go vet`, `go test` e sandbox tests permanecem pendentes.
- Resultado: implementação e testes escritos, ainda não validados. Nenhuma base de dados/biblioteca do usuário foi acessada.
- Próxima etapa: resolver a execução do CI ou obter uma via local de teste; corrigir eventuais falhas; então validar com uma cópia do backup real.

### 16/12/2026 — round-trip de fontes órfãs preservado na exportação

- Repositório alterado: `mYagoSec/Tsunagu`, branch `work/windows-desktop`; nenhuma alteração funcional no Moku nesta etapa.
- Encontrado o caso de perda: antes do relink, o exportador transformava fontes remotas ainda órfãs em `Source=0`, que é reservado para fontes locais no formato Mihon.
- Implementado helper para consultar fontes órfãs ativas da biblioteca; a exportação agora mantém `legacy_source_id` em `BackupManga.Source` e inclui os dados de nome em `Backup.Sources`.
- Adicionado `TestUnavailableSourceExportImportRoundTrip`, com importação, exportação e reimportação entre bancos de teste, incluindo checagem de capítulos, bookmark e progresso. Corrigida também uma mensagem diagnóstica de contagem no teste anterior.
- Arquivos alterados: `backend/internal/backup/export.go`, `backend/internal/db/sqlcgen/backup_import.go`, `backend/internal/backup/roundtrip_test.go`.
- Commit: `9748de91dc8aa2d71b0be9725128ddc45a05c99b`.
- CI `push` #49737915316 e `pull_request` #49737916908 iniciados. Ainda sem conclusão; `go build`, `go vet`, `go test`, cross-compile e Gradle continuam sem aprovação até leitura dos resultados.
- PR #1 permanece aberto, em draft, validation-only e **não deve ser mesclado**.
- Nenhum backup real ou banco do usuário foi acessado.
### Tsunagu — normalização de datas de inclusão importadas (validação pendente)

A primeira execução do Go CI revelou que o helper de importação passava um `time.Time` diretamente ao driver SQLite `modernc.org/sqlite`. O driver usa, por padrão, a representação `String()` do Go para armazenar datas; o sufixo de timezone dessa representação não é aceito de forma consistente pelas funções SQL `strftime`/`datetime`, usadas para validar e manipular `added_at`.

- `backend/internal/db/sqlcgen/backup_import.go`: `UpdateImportedMediaDateAdded` agora converte valores válidos para UTC e grava `YYYY-MM-DD HH:MM:SS.SSS`, mantendo a precisão de milissegundos do `.tachibk` e a compatibilidade com as funções de data do SQLite.
- O teste existente `TestImportDBInBatches` já verifica a data das entradas remota órfã e local, inclusive alteração posterior de um dia; não foi substituído por um teste mais fraco.
- Commit Tsunagu: `2223e35f4c8d51131c504a31b27d0f0b4915f448` — [Fix: Store Restored Mihon Dates in SQLite Format](https://github.com/mYagoSec/Tsunagu/commit/2223e35f4c8d51131c504a31b27d0f0b4915f448).
- As execuções anteriores #49737915316 e #49737916908 falharam em `TestImportDBInBatches` ao ler o timestamp. O job `sandbox` passou. Uma nova execução `push` #49738914853 foi iniciada para o commit da correção; ainda não há resultado final.

### 16/12/2026 — normalização da data restaurada para SQLite

- Diagnóstico obtido dos logs do CI: `TestImportDBInBatches` falhava ao usar `strftime('%s', added_at)` porque o valor de `time.Time` enviado diretamente ao driver ficava em formato textual Go que o SQLite não reconhecia nas funções de data. O valor não deve ser descrito como `NULL` sem distinguir o retorno da função `strftime`.
- `UpdateImportedMediaDateAdded` agora grava timestamp UTC canônico com milissegundos, preservando o valor de `BackupManga.DateAdded` e permitindo o uso de `strftime`/`datetime`.
- Arquivo alterado: `backend/internal/db/sqlcgen/backup_import.go`.
- Commit Tsunagu: `2223e35f4c8d51131c504a31b27d0f0b4915f448`.
- Testes: no CI #49738914853 (`push`) e #49738923451 (`pull_request`), `go build/vet/test` e o job Gradle do sandbox passaram. O `cross-compile` ainda estava em andamento na última consulta.
- Ainda não declarar `go build`, `go vet`, `go test`, cross-compile e Gradle integralmente aprovados até o novo pipeline terminar.

### 16/12/2026 — CI completo aprovado para importação/exportação Mihon

- O ajuste de formato de data do commit `2223e35f4c8d51131c504a31b27d0f0b4915f448` corrigiu a falha encontrada na primeira execução de CI (`TestImportDBInBatches` / `strftime`).
- Execução `push` #49738914853: backend (`build / vet / test` e `cross-compile`) e sandbox (`gradle test`) concluídos com sucesso.
- Execução `pull_request` #49738923451: backend (`build / vet / test` e `cross-compile`) e sandbox (`gradle test`) concluídos com sucesso.
- Após o commit de código validado, somente `PROJECT_CONTEXT.md` foi atualizado nos dois forks com commits `[skip ci]`; nenhum código funcional foi alterado depois da validação.
- PR #1 permanece aberto, em draft, não mesclado e validation-only.
- Limitação: CI verde não substitui auditoria de um backup `.tachibk` real; nenhum arquivo real de backup nem banco de dados do usuário foi acessado nesta etapa.
- Próxima tarefa: obter uma cópia do backup real, analisar os 453 registros relatados e validar preservação em banco isolado.
### Modelo para entradas futuras

~~~text
### AAAA-MM-DD — título da etapa
- Repositórios/branches:
- O que foi alterado:
- Motivo:
- Arquivos principais:
- Commits:
- Testes executados:
- Resultado:
- Pendências/riscos:
- Próxima etapa:
~~~

---

## 11. Estado atual e próxima tarefa exata

**Biblioteca real:** o usuário importou `Moku-Library-Backup.mokubackup` no Moku Test isolado e confirmou 453 obras visíveis, capas aparentes em todas e os totais 188/95/3/167. A biblioteca original Suwayomi permaneceu intacta. Não solicitar novamente o backup privado. A confirmação detalhada de todo o histórico, progresso, bookmarks e capítulos continua pendente.

**Remoção permanente das restrições de conteúdo:**
- Moku commits `b5b75d71ac919c6cc547b87c7ee7c7161248401d` e `dd934dcd0d3a3b60bbdf81a5d69d3b02c414312b`.
- Tsunagu commit `5aad20224f0880233d13b65590ea12407e9b80aa`; teste legado ajustado em `09f7eb5ed977ad71579154f07f89c0109ebca82f`.
- Moku CI #49919284347 passou após remoção dos filtros. Moku CI #49920648885 passou integralmente para infinite scroll.
- Tsunagu CI #49919743768 passou integralmente: `go build`, `go vet`, `go test`, cross-compile e Gradle sandbox.
- PR Tsunagu #1 continua aberto em draft; não fazer merge.

**Fase 2 — navegação por fonte:**
- Infinite scroll implementado em `SourceTab.svelte`, commits `ded2a6182646f03504893a5cf317060342391da8`, `682f0feb48230dbe67174bebec0d18a348a77f79` e `571b57e81c6d80446282d4ae03ff4967e6c6b59c`. CI #49920648885 passou.
- Filtros nativos implementados no Moku nos commits `ae77a6d3e4193940553821d08a9ab3a98086faf1` e `a679a3483a3a6e6422d07e7025d11c465d18df1a`: Header/Separator/Select/Text/Checkbox/TriState/Sort/Group recursivo, envio de `FilterInput[]`, busca apenas por filtros e paginação com os mesmos filtros. O CI #49922304877 passou.
- Pesquisas salvas por extensão implementadas em `SourceTab.svelte`: salvar consulta/filtros, aplicar, renomear e excluir; limite de 50 por extensão.
- Controle para ocultar resultados já presentes na biblioteca implementado.
- Ação rápida de adicionar/remover nos cards implementada; remoção verifica pastas e solicita confirmação antes de alterar a biblioteca.
- Modos Popular, Recentes (quando a extensão anuncia suporte) e Pesquisa já conectados.
- Infinite scroll mantém carregamento incremental, bloqueio de chamadas simultâneas, cancelamento e proteção contra respostas obsoletas, deduplicação e retry de falha na página seguinte.
- Textos dos controles de filtro foram integrados ao sistema de mensagens; inglês é a base e PT-BR é o único idioma adicional que receberá novas traduções neste projeto. O arquivo legado `zh-CN.json` foi deixado como estava e não receberá novas tarefas de tradução. Os commits da correção são `6dd894e53ae91a2a64c6e50cb6b0d25f1bdb6da9`, `b1d2f15b184eb9316fd285ac5f3ab609fb67532a`, `9e88a3a806236b9f04a15a32ecc4b71c53f8d3e0`, `22e87a522e9f43ff64deafb16074d153d33af146` e `69bd731c88af3f9702ef95c18d5bcc662c82441c`.
- O workflow Moku agora inclui `pnpm check:i18n`, como exigido por `CONTRIBUTING.md`. Moku CI #49941576085 passou integralmente: `pnpm check`, `pnpm check:i18n`, `pnpm test` e `pnpm build:static`.
- O instalador isolado #49922305049 terminou com sucesso e gerou artifact, mas foi compilado no commit `a679a348`; não contém os commits mais recentes desta etapa. Ainda não foi gerado instalador para o head atual.
- **Validação manual pendente:** testar em Windows Desktop, com várias fontes reais, filtros simples/tri-state/sort/grupos, busca sem texto usando somente filtros, paginação, salvar/renomear/excluir pesquisa, ocultar salvos, adicionar/remover à biblioteca e Popular/Recentes. Usar exclusivamente o Moku Test isolado; não testar contra nem modificar a biblioteca original do Suwayomi.

**Fase 3 — pesquisa global e tags, estado atual:**
- A pesquisa por palavra-chave já estava agrupada por extensão em `KeywordTab.svelte`. Cada fonte mantém seu próprio grupo/estado de carregamento e paginação; os controles de idioma e prioridade já existem. Esta capacidade foi auditada, não reimplementada.
- A busca por tags em `TagTab.svelte` agora cria uma consulta por tag no modo OR e combina os resultados; no modo AND usa uma tag como conjunto de candidatos e valida as restantes.
- Filtros nativos só são tratados como suficientes quando cobrem a consulta daquela tag. No AND com várias tags, os metadados restantes ainda são conferidos.
- Consultas OR que esgotam suas páginas deixam de receber novas requisições durante a rodada atual; tags repetidas são deduplicadas sem alterar a grafia da primeira ocorrência.
- Testes unitários novos cobrem planos AND/OR, tags repetidas/vazias, navegação só por status e autoridade dos filtros nativos.
- Moku CI #49944689377 passou em diagnóstico, verificação de interface, 36 testes unitários e build estático. O resultado automatizado não substitui teste visual/manual nas fontes reais.

**Próxima tarefa exata:** a validação automatizada corretiva foi concluída. Actions #160 / run `50175707129` e #161 / run `50175716191` falharam porque o commit experimental `9acaa470ad3c9702f52ed29e3a299cba9741fd38` declarou novamente `TitleName`, já definido em `names.graphqls` (log: `Cannot redeclare type TitleName`). A definição duplicada foi removida ao restaurar `backend/internal/api/graph/schema.graphqls` no commit `873771768598d186f43c8c0154a49af2a20d18ba`. Os workflows corretivos Actions #162 / run `50176704864` (push) e #163 / run `50176711381` (PR) concluíram com **success**, incluindo backend build/vet/test, cross-compile e sandbox Gradle. O código está validado pelo CI; ainda falta a confirmação funcional no Windows Desktop.

Depois, fazer a validação manual no Windows 10/11 exclusivamente no Moku Test isolado:
1. Na primeira instalação do FlareSolverr, iniciar uma busca global numa extensão que exija Cloudflare enquanto o download ainda está em andamento; confirmar que a requisição aguarda o download e o health-check, sem erro prematuro. Depois confirmar RUNNING e abrir um capítulo.
2. Encerrar somente o processo FlareSolverr gerenciado enquanto Moku continua aberto; confirmar reinício automático e recuperação de saúde.
3. Fechar Moku completamente e confirmar que Tsunagu, FlareSolverr e processos filhos são encerrados; reabrir e confirmar início automático.
4. Testar External com endpoint saudável e indisponível, confirmar que o Tsunagu não inicia nem substitui processo externo; voltar a Managed.
5. Confirmar que a UI não oferece Desativar/Remover para Managed. Não apagar manualmente arquivos nem reinstalar dados da biblioteca.

A primeira instalação sem o binário exige o download oficial v3.5.2; o cliente sandbox mantém a chamada interna aberta por até 15 minutos. O backend continua subindo sem bloquear a API durante o download inicial.
Depois, validar no Windows a busca global/Popular: prioridade de fonte fixada, idioma preferido com fontes ALL, correspondência por título principal e aliases já registrados, estabilidade das faixas horizontais por fonte, paginação e preservação de resultados duplicados entre extensões. Não testar nem modificar a biblioteca original do Suwayomi.

Trabalhar numa tarefa delimitada por vez, sem tocar na biblioteca original e sem misturar Moku/Tsunagu com outros forks.

## 12. Instruções para qualquer nova conversa

Antes de editar qualquer arquivo:

1. Ler integralmente o \`PROJECT_CONTEXT.md\` do fork Moku.
2. Ler integralmente o \`PROJECT_CONTEXT.md\` do fork Tsunagu.
3. Verificar branches, commits e estado do GitHub Actions.
4. Conferir o histórico recente e os testes antes de repetir trabalho.
5. Respeitar todas as decisões e restrições acima.
6. Atualizar as duas cópias deste documento com progresso e próximos passos.

Se houver divergência entre as duas cópias, reconciliar os documentos antes de implementar. Não apagar requisitos antigos por serem trabalhosos; registrar explicitamente qualquer mudança aprovada pelo usuário.

**A prioridade central permanece: preservar integralmente a biblioteca e o comportamento funcional do Suwayomi, entregando uma experiência Moku Desktop Windows mais refinada.**

---

## 13. Revisão de continuidade — 16/12/2026

### Repositórios e branches conferidos
- Forks: `mYagoSec/Moku` e `mYagoSec/Tsunagu`.
- Branch ativa: `work/windows-desktop` em ambos.
- Os dois `PROJECT_CONTEXT.md` estavam idênticos antes desta atualização (blob SHA `1c9205e241e859be502d602feb8d80517b0e5311`).
- READMEs conferidos: Moku é o frontend/aplicativo desktop Tauri + Svelte; Tsunagu é o backend Go e hospeda a API/sandbox.

### Estado de código verificado
- **Moku:** comparação `main...work/windows-desktop` com 10 commits à frente e 0 atrás. A única diferença de arquivo é `PROJECT_CONTEXT.md`; não há alteração funcional no frontend nesta etapa. Não há PR aberto no fork e a consulta de Actions para a branch retornou zero execuções.
- **Tsunagu:** comparação `main...work/windows-desktop` com 32 commits à frente e 0 atrás. Arquivos funcionais alterados: workflow de CI, importador/exportador Mihon, helpers SQL, migração `0032_mihon_unavailable_sources.sql` e testes de importação/round-trip. O código funcional atual continua sendo o que foi validado no commit `2223e35f4c8d51131c504a31b27d0f0b4915f448`; os commits posteriores no branch são somente documentação.
- Head atual de Tsunagu: `fb04437bb9d23f5b789aceb81fb3e2b914448523`.
- Head atual de Moku: `93054d9dd2d7fd33f58d01063b83b015b432605e`.

### PR e CI
- Tsunagu PR #1: aberto, draft, não mesclado; base `main`, head `work/windows-desktop`. Continua sendo apenas PR de validação e **não deve ser mesclado**.
- Push run #49738914853 e pull-request run #49738923451: ambos concluídos com sucesso no commit funcional `2223e35f4c8d51131c504a31b27d0f0b4915f448`; os jobs `backend` e `sandbox` passaram.
- A tentativa anterior #49737915316/#49737916908 falhou por causa do formato da data SQLite; a correção está incluída no commit verde `2223e35`.
- Nenhum código funcional foi alterado depois dessas execuções verdes.

### Disponibilidade do backup real
- Nesta revisão, foram verificados os anexos da conversa e a biblioteca de arquivos acessível; nenhum arquivo `.tachibk` ou backup Suwayomi/Mihon foi encontrado.
- Portanto, os totais de 453 obras e 281 ausentes continuam sendo números relatados anteriormente, não uma auditoria independente.
- Nenhum arquivo pessoal do computador, banco de dados local ou biblioteca original do usuário foi acessado.
- Não inventar contagens, diferenças, campos ausentes ou resultados de importação para substituir a auditoria real.

### Resultado desta revisão
- Nenhuma alteração funcional foi feita em Moku ou Tsunagu nesta revisão.
- Foi feita somente a atualização deste documento de continuidade, espelhada nos dois forks.
- O próximo passo continua sendo receber uma **cópia** do backup `.tachibk` real, manter o original intacto e executar a auditoria numa base isolada. A partir do conteúdo efetivamente presente no arquivo, verificar os campos ainda não restaurados (histórico individual, última página, notas, excluded scanlators, preferências do viewer e flags/version metadata) e então estudar a preservação dos bytes das capas no cache do Suwayomi.
- Não iniciar a próxima área funcional do Moku antes de fechar a validação P0 da biblioteca e registrar suas limitações.
---

## 14. Auditoria local do JSON e investigação de capas — 16/12/2026

### Relatório gerado localmente pelo usuário
O usuário não consegue anexar arquivos ao ChatGPT no plano atual. Para avançar sem upload, executou localmente um script PowerShell que leu o JSON exportado do visualizador e colou apenas o relatório textual. Portanto, os totais abaixo vêm da leitura local do JSON real, mas o arquivo JSON integral e o .tachibk original ainda não foram recebidos/analisados diretamente.

| Categoria | Obras | Com URL | Sem URL |
|---|---:|---:|---:|
| Default | 0 | 0 | 0 |
| Manga | 188 | 188 | 0 |
| Manwhas | 95 | 95 | 0 |
| HQ | 3 | 2 | 1 |
| Aquelas crocancias | 167 | 166 | 1 |
| **Total** | **453** | **451** | **2** |

As duas obras sem thumbnailUrl são My Milk, Mom's Milk (Aquelas crocancias) e Supergirl - Mulher do Amanhã (2021) (HQ). Não há obras sem categoria no relatório. Os principais hosts relatados incluem bulbasaur.poke-black-and-white.net, xcomic.me, static.mfcdn.nl, static.mangaflix.net, awshc.r2d2storage.com, hentaidatia.com, hentaiteca.net e m9.imhentai.xxx; as contagens informadas são apenas os quatro hosts mais frequentes por categoria, não um inventário completo.

**Interpretação:** 451 URLs presentes não significam 451 imagens acessíveis. O relatório prova que quase todas as obras têm uma referência de capa no JSON, mas não comprova que os endereços ainda respondam ou que os bytes das imagens estejam no backup.

### Testes de acesso relatados pelo usuário
- Uma URL de capa no host n02.mbopg.org falhou com DNS_PROBE_POSSIBLE.
- Outras URLs testadas apresentaram páginas/mensagens 'Sorry, we have been blocked'.
- O usuário relatou que a falha ao abrir diretamente uma URL também ocorreu com pelo menos uma obra cuja capa aparece no visualizador, além de obras cuja capa não aparece.
- Logo, abrir a URL numa nova guia não é um teste conclusivo para determinar se a imagem já foi exibida/carregada pelo visualizador. DNS, bloqueio do host/CDN, política de Referer/hotlink e cache HTTP do navegador são hipóteses distintas; não escolher uma sem evidência adicional.

### Confirmações no código consultado
- O schema Mihon/Suwayomi representa a capa de cada obra como thumbnailUrl (string), não como bytes da imagem.
- O Mihon Backup Viewer usa customThumbnailUrl ou thumbnailUrl diretamente como img.src, com apenas uma substituição específica de domínio para ExHentai. Ele não consulta o cache de imagens do Suwayomi.
- O Moku usa o componente Thumbnail.svelte; URLs relativas são resolvidas através do baseUrl do backend.
- No Suwayomi Server consultado (4081b05f02456ec099c85127dfa5253e968d48a7), getMangaThumbnail() para obras na biblioteca usa ThumbnailDownloadHelper para procurar a cópia persistida, atualizá-la quando considerada antiga e baixá-la se estiver ausente.
- ThumbnailFileProvider guarda essas cópias em ApplicationDirs.thumbnailDownloadsRoot, cujo padrão é dataRoot/downloads/thumbnails (ou a pasta configurada em downloadsPath). Há ainda um cache temporário em java.io.tmpdir/Tachidesk/thumbnails.
- O teste BackupRestoreCoverTest confirma que a restauração preserva os arquivos de capa já existentes quando a URL não muda ou está ausente; quando a URL muda, limpa a cópia antiga para permitir buscar a nova. Isso preserva cache local existente, mas não transporta os bytes da imagem dentro do .tachibk.

Referências de código consultadas:
- Suwayomi-Server/server/src/main/kotlin/suwayomi/tachidesk/manga/impl/Manga.kt
- Suwayomi-Server/server/src/main/kotlin/suwayomi/tachidesk/manga/impl/ThumbnailDownloadHelper.kt
- Suwayomi-Server/server/src/main/kotlin/suwayomi/tachidesk/manga/impl/download/fileProvider/impl/ThumbnailFileProvider.kt
- Suwayomi-Server/server/src/main/kotlin/suwayomi/tachidesk/server/ServerSetup.kt
- Suwayomi-Server/server/src/test/kotlin/suwayomi/tachidesk/manga/impl/backup/proto/handlers/BackupRestoreCoverTest.kt
- Mihon-Backup-Viewer/site/scripts/loadBackup.js e site/scripts/library.js
- Fork Moku: src/lib/components/shared/manga/Thumbnail.svelte

### Próximo passo técnico — capas
1. Identificar com segurança o diretório de dados real da instalação Suwayomi original do usuário, sem modificar/copiar por cima de arquivos originais.
2. Fazer um inventário somente de leitura de downloads/thumbnails e, separadamente, do cache temporário; descobrir como os IDs numéricos dos nomes dos arquivos se relacionam às obras na base de dados.
3. Comparar o inventário com as 453 obras e identificar quantas capas ainda existem localmente, inclusive para fontes/extensões indisponíveis.
4. Só então desenhar a exportação/importação de um pacote complementar de capas, com associação estável à obra, integridade verificada e compatibilidade com o fluxo de backup do Moku/Tsunagu.

### Decisões e limites
- Não criar ainda um fork separado do Suwayomi apenas por causa do visualizador.
- Não concluir que o visualizador está simplesmente com bug: ele usa URLs diretas, enquanto o Suwayomi pode entregar uma cópia local em cache.
- Não afirmar que URLs presentes são imagens recuperáveis.
- Não tocar no banco, nas pastas de dados ou no cache original do usuário. Toda auditoria futura deverá começar em modo somente leitura e trabalhar com cópias.
- Esta etapa foi apenas investigação e atualização documental; nenhum código funcional foi alterado em Moku ou Tsunagu.


### Complemento — correspondência exata do cache de capas (16/12/2026)

#### Inventário local e associação com a biblioteca
O usuário executou localmente, em modo somente leitura, um inventário de `%LOCALAPPDATA%\Tachidesk\downloads\thumbnails` e uma consulta GraphQL ao servidor Suwayomi em `http://127.0.0.1:4567/api/graphql`. A associação foi feita pelo nome-base numérico de cada arquivo (ID da obra) com o `id` retornado pela biblioteca.

Resultado informado:
- Obras na biblioteca: **453**.
- Arquivos no diretório: **423**; todos são imagens identificadas.
- Distribuição: 177 `.webp`, 233 `.jpg`, 3 `.gif`, 10 `.png`.
- Capas cujo ID corresponde a uma obra da biblioteca: **423**.
- Obras sem arquivo de capa nesse diretório: **30**.
- Arquivos sem obra correspondente: **0**.
- Cobertura confirmada: **423/453 = 93,38%**.

**Conclusão confirmada:** os 423 arquivos desse diretório correspondem todos a obras da biblioteca atual, sem sobras. O padrão de nomes numéricos corresponde aos IDs internos das obras. Isso confirma uma cópia local persistente de 423 capas; não significa que os bytes estejam dentro do backup `.tachibk`.

IDs das 30 obras sem arquivo correspondente (nomes mantidos no relatório local, mas os IDs são a chave estável):
`19, 20, 31, 37, 38, 40, 41, 42, 43, 44, 45, 47, 48, 49, 50, 51, 52, 53, 57, 58, 59, 60, 61, 62, 65, 72, 73, 137, 311, 48461`.

A obra de ID `311` é `My Milk, Mom's Milk`, também identificada no levantamento anterior do JSON como uma das obras sem URL de thumbnail. As outras 29 entradas sem cache precisam ser cruzadas com as URLs atuais; não se deve presumir que todos os sites de origem ainda respondam.

#### Relação com o JSON de backup
O relatório local anterior do JSON encontrou 451 obras com `thumbnailUrl` e 2 sem URL. URLs presentes e arquivos locais em cache são coisas diferentes: a presença de URL não garante uma imagem já baixada ou acessível. Há também um ponto de reconciliação pendente entre o JSON e a lista atual de IDs sem cache; não assumir identidade perfeita entre os dois snapshots sem cruzar os IDs/títulos.

#### Segurança e integridade
- Foram feitas somente consultas e enumerações; nenhum arquivo do cache, banco de dados, backup ou biblioteca foi movido, sobrescrito ou apagado.
- Nenhum dos 423 arquivos ficou sem associação; nenhum arquivo excedente foi identificado.
- A análise foi feita localmente pelo usuário via relatório textual/clipboard; o conteúdo integral do backup e as próprias imagens não foram enviados ao ChatGPT.
- Ainda não foi implementada qualquer funcionalidade de empacotamento/importação de bytes de capas.

#### Próximo passo exato
Consultar, pela API GraphQL local, o campo `thumbnailUrl` das 30 obras sem arquivo de cache e classificar cada uma como: URL presente, URL ausente ou endpoint local. Depois verificar, sem alterar os dados originais, se existem bytes dessas 30 capas em outros caches locais ou se será necessário buscar novamente nas fontes. A partir dessa classificação, especificar o pacote complementar de capas para Moku/Tsunagu, usando IDs estáveis e verificação de integridade. Não começar a implementação do pacote antes de fechar essa auditoria.


### Correção — significado de GraphQL `thumbnailUrl` nas 30 entradas (16/12/2026)

A segunda consulta local do usuário retornou `/api/v1/manga/{id}/thumbnail` para as 30 obras sem arquivo de cache. **Isso não comprova que as 30 tenham uma URL de imagem original registrada ou que as imagens possam ser recuperadas.** O campo GraphQL `MangaDataClass.thumbnailUrl` é um endereço de proxy gerado pelo próprio Suwayomi via `proxyThumbnailUrl(mangaId)`; não é a coluna persistida `MangaTable.thumbnail_url` com o endereço da extensão. A coluna do banco `thumbnail_url` é o endereço original da fonte, enquanto o GraphQL expõe o endpoint local de thumbnail. Referência técnica: Suwayomi Server, `MangaList.kt: proxyThumbnailUrl`, `MangaTable.kt: thumbnail_url` e `MangaTable.toDataClass`; também conferido na documentação técnica indexada em https://deepwiki.com/Suwayomi/Suwayomi-Server/3.1-manga-system (linhas 102, 119 e 135).

Assim, o resultado correto da consulta é:
- 30 obras sem arquivo na pasta persistente de thumbnails;
- 30 obras com uma rota local de proxy gerada pelo GraphQL;
- quantidade de URLs originais não determinada;
- disponibilidade efetiva das imagens não determinada.

A afirmação anterior de que “30 têm URL registrada” deve ser desconsiderada. O resultado anterior de **423 arquivos, todos associados a obras da biblioteca e zero arquivos excedentes**, continua válido.

#### Próxima investigação segura
1. Obter, em modo somente leitura, os valores reais da coluna `MangaTable.thumbnail_url` para os 30 IDs, consultando uma cópia do banco de dados ou outro mecanismo comprovadamente não mutável.
2. Não testar os 30 endpoints locais `/api/v1/manga/{id}/thumbnail` diretamente na instalação original antes de entender seu comportamento: o fluxo de thumbnail do servidor pode atualizar/baixar e gravar o cache, alterando o estado que estamos tentando auditar.
3. Só depois de conhecer os endereços originais, classificar cada item como URL ausente, URL presente ou referência local; testes de rede devem ser feitos de maneira controlada e sem substituir os dados existentes.

Nenhuma imagem foi solicitada ao endpoint nesta etapa, e nenhum arquivo/cache/banco original foi alterado. Nenhum código funcional foi modificado nos forks.


## 15. Regra de preservação independente de fonte e migração posterior — 16/12/2026

O usuário esclareceu o comportamento esperado da biblioteca: **preservar a obra é independente de a fonte/extensão continuar funcionando**. A presença de uma extensão ativa, de capítulos disponíveis ou de metadados recuperáveis na fonte não pode ser pré-requisito para importar/manter uma obra que consta no backup.

### Comportamento obrigatório
- Importar todas as obras presentes no backup, inclusive quando a extensão original foi removida, está quebrada, deixou de existir ou perdeu os dados.
- Manter esses registros visíveis na biblioteca como obras preservadas com fonte indisponível/órfã. Não descartá-los, não exigir recadastro e não tentar reativar/reinstalar automaticamente a extensão.
- Preservar todos os metadados realmente presentes no backup e a identidade de origem que puder ser comprovada. Não inventar capítulos, páginas, URL, descrição ou outros dados.
- A capa é independente da disponibilidade da fonte: se houver arquivo local em cache associado à obra, importar/preservar os bytes da imagem; se não houver, manter a obra normalmente sem capa (placeholder/estado sem imagem).
- A ausência da capa também não pode bloquear a importação.
- Migração/relink para outra fonte é uma tarefa posterior, explícita e controlada pelo usuário. Deve atualizar/associar a origem da obra preservada sem exigir que a obra seja cadastrada novamente e sem apagar seu histórico/metadados locais preservados.

### Consequências para o pacote de capas
- Os 423 arquivos encontrados em `downloads/thumbnails` estão associados um a um às obras atuais pelos IDs internos do Suwayomi e devem ser preservados como imagens locais, sem depender das URLs das extensões.
- Os 30 registros sem arquivo nesse diretório também devem ser importados normalmente. Não fazer a migração de fonte nem tentar buscar capas como condição para a importação.
- O pacote complementar de capas precisa carregar um manifesto que associe cada imagem à identidade correta da obra do backup; não confiar apenas no ID interno do Suwayomi caso a importação crie novos IDs no banco do Moku/Tsunagu. Investigar uma chave de correspondência verificável entre os dados do backup e o inventário local (por exemplo, identidade de fonte + URL da obra, com título como validação secundária), tratando duplicidades/ambiguidade explicitamente.
- O formato `.tachibk` deve continuar compatível. A proposta atual é um pacote complementar de imagens/manifesto, ou uma extensão compatível e documentada, mas a decisão de formato depende da auditoria de como correlacionar sem ambiguidade as obras do backup com os IDs locais.

### Limites do levantamento atual
- `database.mv.db` é o banco H2 da instalação e não deve ser aberto como SQLite. Ainda não é necessário consultá-lo para afirmar a regra de preservação.
- O resultado confirmado é: 453 obras na biblioteca; 423 arquivos de capa no cache, todos correspondentes a obras; 30 sem arquivo no diretório. O GraphQL retornou rotas locais `/api/v1/manga/{id}/thumbnail` para as 30, o que não prova que exista URL original nem bytes recuperáveis.
- Não acessar endpoints de thumbnail como teste de leitura na instalação original sem verificar antes se podem baixar/gravar imagens no cache.
- Nenhum dado original deve ser alterado durante as próximas auditorias.

Esta decisão refina o P0 e tem precedência sobre qualquer interpretação anterior que condicionasse a preservação da obra à disponibilidade da extensão ou da URL/capa.


### Auditoria estática do importador de fontes ausentes — 16/12/2026

Foi relido o código atual de `mYagoSec/Tsunagu`, branch `work/windows-desktop`, nos arquivos `backend/internal/backup/import.go`, `export.go`, `importdb_test.go`, `roundtrip_test.go` e migração `0032_mihon_unavailable_sources.sql`.

Confirmações no backend:
- Quando `bm.Source` não corresponde a uma extensão conhecida no banco do Tsunagu, o importador cria `media` + `media_sources` como fonte indisponível, retendo o nome conhecido (ou rótulo `Unavailable source #ID`), `legacy_source_id`, `external_id`, título e metadados disponíveis no backup.
- O registro é adicionado à biblioteca mesmo sem extensão ativa.
- Capítulos, bookmarks, estado lido/progresso, categorias, gêneros e data de inclusão são processados depois da criação da obra preservada.
- A exportação mantém o `legacy_source_id` em `BackupManga.Source` e o nome da fonte em `Backup.Sources`; testes de round-trip cobrem reimportação e relink posterior sem duplicar o registro.
- A migração instala triggers para associar a fonte órfã se uma extensão com o mesmo source ID for adicionada futuramente, sem fazer merge silencioso quando já existir uma fonte concorrente com a mesma identidade.

Limitação confirmada:
- O valor `CoverPath` da obra órfã continua recebendo `bm.ThumbnailUrl` (URL/referência do backup), não os bytes da imagem no cache local. O código atual não exporta nem injeta os 423 arquivos de `downloads/thumbnails`; o pacote complementar de capas continua sendo trabalho pendente.
- O ramo de fonte local (`Source=0`) ainda descarta a entrada quando `ParseLocalExternalID(bm.Url)` não reconhece o identificador. Isso deve ser avaliado contra o backup real antes de declarar que absolutamente todo registro, inclusive entradas locais incomuns, é preservado.
- A inspeção foi estática; nenhum teste novo foi executado nesta revisão e nenhum código funcional foi alterado.

Conclusão: a base atual do Tsunagu já implementa o comportamento central pedido para fontes de extensão ausentes. O trabalho pendente é provar a importação integral do backup real, resolver eventuais exceções como entradas locais não reconhecidas, integrar os bytes das capas locais e validar a apresentação no Moku Desktop. A existência do registro órfão não deve ser confundida com capacidade de buscar capítulos/páginas na fonte antiga.


### Backups automáticos locais encontrados — 16/12/2026

O usuário localizou, sem enviar arquivos, backups automáticos do Suwayomi em `C:\Users\Yago\AppData\Local\Tachidesk\backups`. Foram listados:
- `org.suwayomi.tachidesk.auto_2026-12-04_18-47.tachibk` — 1,49 MB
- `org.suwayomi.tachidesk.auto_2026-12-05_00-00.tachibk` — 1,68 MB
- `org.suwayomi.tachidesk.auto_2026-12-06_00-00.tachibk` — 1,68 MB
- `org.suwayomi.tachidesk.auto_2026-12-12_14-54.tachibk` — 1,68 MB
- `org.suwayomi.tachidesk.auto_2026-12-14_00-00.tachibk` — 1,73 MB
- `org.suwayomi.tachidesk.auto_2026-12-15_00-00.tachibk` — 1,74 MB
- `org.suwayomi.tachidesk.auto_2026-12-16_00-00.tachibk` — 1,74 MB

Também foi localizado o banco H2 `database.mv.db` (69,11 MB), mas ele não deve ser tratado como SQLite nem manipulado diretamente. As consultas anteriores ao JSON e à API GraphQL foram somente de leitura.

**Decisão de privacidade e fluxo:** não solicitar que o usuário publique o backup `.tachibk`, o JSON completo ou a base de dados em forks públicos/GitHub. Esses arquivos podem conter biblioteca, fontes, URLs e histórico/progresso de leitura. Fazer a próxima auditoria localmente com scripts somente de leitura, retornando apenas relatórios derivados mínimos por clipboard. O usuário não consegue anexar arquivos no plano atual; não insistir em upload.

O relatório do JSON já confirmou 453 registros e a distribuição por categoria, com 451 referências `thumbnailUrl` e 2 ausentes. Isso ainda não substitui a leitura/validação integral do arquivo `.tachibk` mais recente.

**Próxima tarefa P0:** escolher o backup automático mais recente (16/12/2026) como candidato, mantendo-o intacto; confirmar localmente que sua estrutura/contagem corresponde ao relatório JSON de 453 obras; então produzir uma associação local e verificável entre as entradas do backup e os 423 arquivos de capa identificados pelos IDs do Suwayomi. Não iniciar upload público, nem alterar o backup ou cache. Se a correspondência não puder ser feita sem ambiguidade apenas com os relatórios atuais, criar um script local para gerar um manifesto derivado, minimizando títulos/URLs expostos no chat.


### Auditoria integral local do backup e associação das 423 capas — 16/12/2026

O usuário executou localmente o script de auditoria sobre o backup automático mais recente, sem enviar backup, JSON, banco ou imagens ao GitHub/ChatGPT. Arquivo analisado: `org.suwayomi.tachidesk.auto_2026-12-16_00-00.tachibk` (1,74 MB compactado; 7,57 MB descompactado).

**Correspondência de biblioteca — resultado conclusivo:**
- Obras no backup: **453**.
- Obras na biblioteca local: **453**.
- Correspondências exatas por `sourceId + URL`: **453**.
- Obras do backup sem correspondência: **0**.
- Obras locais ausentes do backup: **0**.
- Identidades duplicadas no backup: **0**.
- Identidades duplicadas na biblioteca: **0**.

**Capas — resultado conclusivo:**
- Capas associadas pelo inventário local ao backup: **423**.
- Obras sem arquivo de capa local: **30**.
- Arquivos de capa não usados pelo backup: **0**.
- Total de arquivos no cache: **423**.
- Backup com `thumbnailUrl`: **451**; sem `thumbnailUrl`: **2**.
- Portanto, cada arquivo de imagem do cache corresponde a uma das 453 obras do backup, sem sobras; as 30 restantes são registros válidos sem bytes de capa nesse cache e devem ser importadas mesmo assim.

**Outros dados encontrados no backup:**
- Capítulos: **67.185**.
- Registros de histórico: **820**.
- Obras de fonte local (`sourceId=0`): **0**.
- Fontes listadas: **46**.

**Categorias efetivamente presentes neste .tachibk:**
- Default: 0
- Manga: 191
- Manwhas: 95
- HQ: 3
- Aquelas crocancias: 168
- Total: 453

**Reconciliação importante:** o relatório de um JSON de visualização anterior indicava Manga=188 e Aquelas crocancias=167. O backup `.tachibk` mais recente auditado agora indica Manga=191 e Aquelas crocancias=168; os totais gerais continuam em 453, mas três entradas foram distribuídas diferentemente entre essas categorias. Para a validação de importação, usar a estrutura e categorias do `.tachibk` escolhido (191/95/3/168) como referência, e tratar o relatório JSON anterior como outro snapshot/exportação ou representação divergente, não como autoridade para sobrescrever o backup.

**Decisão:** a fase de auditoria de correspondência de biblioteca e cache está concluída. Não é necessário pedir ao usuário JSON, `.tachibk`, banco H2 ou imagens. Todo o conteúdo permanece local. O fluxo de implementação pode avançar para um pacote suplementar de capas, com manifesto estável baseado na correspondência exata `sourceId + URL` (e título como validação auxiliar), sem condicionar a importação das 30 obras sem imagem.

**Próxima tarefa técnica:** projetar e implementar o formato de pacote de capas e a integração import/export no Tsunagu. Primeiro inspecionar o fluxo de backup/API/armazenamento existente, definir compatibilidade explícita com `.tachibk`, validar arquivo/manifesto/hash e testes de importação; então adicionar o fluxo UI correspondente no Moku caso seja necessário. Não alterar o `.tachibk` original nem escrever no banco do Suwayomi.


### Primeira integração do pacote `.mokubackup` — 16/12/2026 (CI push aprovado)

#### Tsunagu — backend
Commits na branch `work/windows-desktop`:
- `74a91b16cef6902079cdb8a50174a0e33262734d`: parser do pacote `.mokubackup`, decodificação de bytes `.tachibk`, manifesto versionado, associação exata por `sourceId + URL`, SHA-256 do backup e das imagens, validação de estrutura ZIP/caminhos/tamanhos e assinaturas de imagem, mais testes iniciais do parser.
- `cc73d5c2fe5cd6e3f5bcf5dec130185be3c28afb`: importação de capas para o diretório de covers do servidor e extensão do endpoint REST para aceitar `.tachibk` tradicional ou `.mokubackup`; ligação por `media_sources.legacy_source_id` ou `extensions.source_id`; preserva cover override e capa local existente; restauração idempotente; teste de uma fonte órfã.
- `7b5fd76b51c2f70cff37de78e7fdba02ce006d4c`: limpeza dos arquivos temporários multipart após upload.

Formato definido: ZIP com `backup.tachibk`, `manifest.json` e imagens em `covers/`. O backup Mihon dentro do pacote permanece um `.tachibk` normal e verificável. O manifesto vincula cada imagem ao backup por source ID e URL, não pelo ID interno que será gerado na base do Moku. O servidor grava apenas o `.tachibk` extraído na pasta de backups e associa os bytes das imagens aos registros importados. As 30 obras sem imagem continuam importadas sem capa.

O endpoint `POST /api/backups/import-file` aceita os dois formatos. O limite total de upload é 256 MiB. Uma falha ao restaurar capas não cancela uma importação de biblioteca que já terminou: o resultado retorna aviso/contadores de capas.

#### Moku — frontend/desktop
Commit `30dfe0339286a3cf4145bdaecbf2f6443fa27a9a`:
- Diálogo Tauri aceita `.tachibk` e `.mokubackup`.
- Adaptador web aceita ambos.
- O importador identifica o ZIP pelo cabeçalho e envia o nome de arquivo adequado ao endpoint.
- A descrição da interface lista os dois formatos e o toast informa as capas restauradas/preservadas.

#### Gerador local do pacote
Foi criado em ambiente de trabalho o script `Criar-Pacote-Moku.ps1`, destinado a ser executado localmente pelo usuário no Windows. Ele seleciona especificamente o backup auditado `org.suwayomi.tachidesk.auto_2026-12-16_00-00.tachibk`, consulta a biblioteca GraphQL local, associa os 423 arquivos pelo ID atual e grava um pacote ZIP com manifesto e hashes na Área de Trabalho. O script não modifica o backup, o cache, o banco H2 nem envia arquivos à internet; a consulta GraphQL é local. O usuário executou o script com sucesso em 16/12/2026: relatório final `Obras verificadas: 453`, `Capas incluídas: 423`, `Obras sem imagem: 30`; pacote criado em `Desktop\\Moku-Library-Backup.mokubackup`. O relatório confirma a saída do script e não modifica o backup/cache originais. Não compartilhar o pacote `.mokubackup` em repositório público.

#### Validação
- CI Tsunagu push #49906988543 para `7b5fd76b51c2f70cff37de78e7fdba02ce006d4c`: **concluído com sucesso**. `build / vet / test`, `cross-compile` e `gradle test` passaram.
- CI Tsunagu pull-request #49907002067 para o mesmo commit: sandbox `gradle test` passou; job backend ainda executava `cross-compile` na última consulta. A aprovação final do PR run ainda será conferida.
- CI Moku push #49907587586 para `85c3e34a7c24a1d51bd16d61ceac8fd76950e1bd`: **concluído com sucesso**. `pnpm check`, `pnpm test` e `pnpm build:static` passaram.
- O workflow Moku cobre o frontend; o binário Tauri/Windows e o filtro Rust do diálogo não foram compilados nesta etapa.
- Nenhuma biblioteca, backup, capa ou banco original foi modificado. Nenhum arquivo particular do usuário foi enviado ao GitHub.


### Validação automatizada do frontend Moku — 16/12/2026

- Criado `.github/workflows/ci.yml` em `mYagoSec/Moku`, restrito à branch `work/windows-desktop` para push e pull request. O workflow executa `pnpm install --frozen-lockfile`, `pnpm check`, `pnpm test` e `pnpm build:static`.
- Commit do workflow: `85c3e34a7c24a1d51bd16d61ceac8fd76950e1bd`.
- Execução #49907587586: **concluída com sucesso**. Instalação de dependências, verificação Svelte/TypeScript, testes unitários e build frontend estático passaram.
- Limite da validação: esse workflow cobre o frontend; não é um build completo do binário Tauri/Windows. O filtro Rust do diálogo foi alterado para aceitar os dois formatos, mas o binário Windows ainda não foi compilado nesta etapa.


### Instalador Windows isolado para validar importação do pacote — 16/12/2026

Foi acrescentado um fluxo de build de teste, separado do release normal:
- `.github/workflows/windows-test-build.yml` compila o backend Go diretamente de `mYagoSec/Tsunagu`, branch `work/windows-desktop`.
- O sandbox usa os artefatos oficiais do runtime/Sandbox da versão já pinada `0.9.0`, verificando SHA-256 antes do build.
- O instalador é deliberadamente identificado como **Moku Test**, com o identificador Tauri `io.github.MokuProject.Moku.Test`. Isso o separa de uma instalação regular do Moku e evita misturar os respectivos diretórios de dados.
- O workflow publica apenas o instalador como artifact da execução do Actions por 14 dias; não cria release nem faz merge. Como o repositório é público, não tratar esse artifact como armazenamento privado.
- Destinado à validação do pacote local `Moku-Library-Backup.mokubackup` antes de considerar qualquer migração para a instalação principal.


### Instalador Windows isolado para validar importação do pacote — 16/12/2026

Foi acrescentado um fluxo de build de teste, separado do release normal:
- `.github/workflows/windows-test-build.yml` compila o backend Go diretamente de `mYagoSec/Tsunagu`, branch `work/windows-desktop`.
- O sandbox usa os artefatos oficiais do runtime/Sandbox da versão já pinada `0.9.0`, verificando SHA-256 antes do build.
- O instalador é deliberadamente identificado como **Moku Test**, com o identificador Tauri `io.github.MokuProject.Moku.Test`. Isso o separa de uma instalação regular do Moku e evita misturar os respectivos diretórios de dados.
- O workflow publica apenas o instalador como artifact da execução do Actions por 14 dias; não cria release nem faz merge.
- Destinado à validação do pacote local `Moku-Library-Backup.mokubackup` antes de considerar qualquer migração para a instalação principal.


### Isolamento de dados do instalador Moku Test — 16/12/2026

Durante a revisão de segurança do instalador isolado, foi identificado que o caminho de dados padrão do processo Tsunagu no Windows é `%APPDATA%\\Tsunagu`, independente do identificador do app Tauri. Apenas mudar o identificador do Moku Test não isolaria o banco.

Correção aplicada:
- No build de teste, a variável de compilação `MOKU_TEST_BUILD=1` faz `src-tauri/src/backend.rs` usar `app.path().app_config_dir()/Tsunagu`, que deriva do identificador exclusivo `io.github.MokuProject.Moku.Test`.
- Builds normais não definem essa variável e continuam usando o caminho original. Nenhuma base existente é migrada ou tocada.
- O workflow Windows Test Installer passa `MOKU_TEST_BUILD=1` somente ao compilar o aplicativo de teste.
- A primeira execução do build Windows foi iniciada antes dessa correção e não deve ser usada; o novo push deve cancelá-la e iniciar uma compilação com o isolamento corrigido.


## 14. Revisão de continuidade — importação confirmada e remoção permanente de restrições (16/12/2026)

### Confirmação da biblioteca real

Os números exibidos pelo Moku Test foram informados pelo usuário após a importação: Manga 188, Manwhas 95, HQ 3, Aquelas crocancias 167, total 453. O usuário também confirmou que as capas apareceram em todas as obras. A primeira contagem menor no Moku (178/93/3/79, total 353) era resultado do filtro `Moderate`, não perda de registros. Ao escolher `Unrestricted`, os 453 itens apareceram.

### Decisão do usuário: eliminar a filtragem de conteúdo

O usuário pediu expressamente remover Strict/Moderate/Unrestricted, retirar a aba Content e não ocultar obras por gênero, marcação NSFW ou fonte. A aplicação deve permanecer permanentemente irrestrita.

Implementação:
- Moku removeu a seção Content das configurações, a tela `ContentSettings.svelte`, os tipos e os defaults das opções de conteúdo. A migração de preferências apaga as chaves antigas `contentLevel`, `sourceOverridesEnabled`, `nsfwAllowedSourceIds` e `nsfwBlockedSourceIds`.
- A navegação por gênero, palavra-chave, popular, fonte e tags não descarta mais resultados classificados como NSFW. A seleção de fontes em busca de tags inclui todas as fontes. `shouldHideNsfw` ficou apenas como shim de compatibilidade que sempre retorna `false`.
- Tsunagu removeu a configuração persistida `content_filter_level`, a leitura de nível de configuração, os hooks de rerank do startup/import e a condição SQL por `content_block_rank` da consulta da biblioteca. `SetLevel` não faz nada, `Level` sempre retorna `Unrestricted` e `BrowseAllowed` sempre permite o título.
- As colunas/tabelas antigas `media.content_block_rank` e `content_filter_rules` são mantidas para compatibilidade com bancos existentes; não há migração destrutiva nem exclusão dos dados antigos. Esses campos não devem voltar a esconder obras.
- O CI Moku #49919284347 passou. O CI Tsunagu #49919743768 deve ser verificado antes de declarar a etapa concluída. O workflow Windows Test Installer #49919284524 também precisa terminar antes de disponibilizar um novo instalador.


## 15. Continuidade — infinite scroll na navegação por fonte (16/12/2026)

### Implementação

Em `src/lib/components/browse/SourceTab.svelte`, o botão manual `Load more` foi substituído por um sentinel observado via `IntersectionObserver`, com margem de pré-carregamento. A paginação continua incremental; não busca o catálogo inteiro ao abrir a fonte.

Proteções adicionadas:
- Bloqueio de nova página enquanto uma busca inicial ou outra página está ativa.
- Cancelamento da requisição anterior ao iniciar outra fonte/consulta.
- Verificação da fonte ativa e da consulta depois de cada resposta, impedindo que resultados atrasados apareçam em outra tela.
- Deduplicação de itens repetidos entre páginas usando identidade de extensão e ID externo.
- Preservação dos resultados já carregados quando uma página adicional falha, com retry explícito.
- Recriação do sentinel após cada página usando keyed block para continuar observando enquanto ele permanecer próximo da área visível.
- Tratamento preservado do estado vazio quando a extensão retorna SOURCE_NOT_FOUND.

### Commits e validação
- Moku commits: `ded2a6182646f03504893a5cf317060342391da8`, `682f0feb48230dbe67174bebec0d18a348a77f79`, `571b57e81c6d80446282d4ae03ff4967e6c6b59c`.
- Moku CI #49920648885: diagnósticos Svelte/TypeScript, testes unitários e build de produção passaram.
- Tsunagu CI #49919743768: `go build`, `go vet`, `go test` e Gradle sandbox passaram; cross-compile ainda estava em execução na última verificação.
- Instalador Windows Test #49920648775 estava em execução. O teste manual no Windows ainda depende desse artefato.

A etapa visual/funcional do infinite scroll está validada pelo CI, mas a experiência real de scroll em múltiplas fontes deve ser confirmada pelo usuário no próximo Moku Test antes de encerrar a subfase.

## 16. Continuidade — filtros nativos de extensões (16/12/2026)

### Implementação inicial

Moku commit `ae77a6d3e4193940553821d08a9ab3a98086faf1` adicionou:
- Carregamento de `filterOptions(extensionId)` ao selecionar uma extensão, com proteção contra resposta obsoleta quando a pessoa troca de fonte.
- Componente `SourceFilters.svelte` com suporte aos tipos reais anunciados pelo backend: cabeçalho, separador, select, texto, checkbox, tri-state, sort e grupos recursivos.
- Conversão dos valores selecionados para a árvore `FilterInput[]` esperada pela API GraphQL.
- Aplicação de filtro com ou sem texto de busca.
- Reutilização dos mesmos filtros em cada página do infinite scroll.
- Reset dos filtros para os valores iniciais da extensão e tratamento visível de erro no carregamento.

O adaptador `discovery.ts` e o resolver GraphQL do Tsunagu já suportavam `filterOptions` e `search(..., filters)`; não foi preciso inventar nem ampliar o contrato de API.

### Validação pendente
- Moku CI #49921777097 está em execução.
- Windows Test Installer #49921776675 está em execução.
- A etapa manual ainda precisa confirmar a renderização e aplicação de vários filtros de fontes reais. Não considerar concluído antes do CI e do teste no aplicativo.


### Complemento da revisão dos filtros — 16/12/2026

O commit `a679a3483a3a6e6422d07e7025d11c465d18df1a` preserva também os nós estruturais (Header/Separator) e grupos vazios quando converte `FilterNode` em `FilterInput`. Isso mantém a mesma posição e identidade dos filtros originais na aplicação dos estados pelo backend. Uma busca sem texto só é aceita quando há ao menos um controle interativo. CI #49922304877 passou em diagnóstico, testes e build final. O instalador #49922305049 está em execução.


## 17. Continuidade — i18n dos filtros nativos e CI obrigatório (16/12/2026)

### Repositórios, branches e estado verificados
- Moku: `mYagoSec/Moku`, branch `work/windows-desktop`, head `69bd731c88af3f9702ef95c18d5bcc662c82441c`, 56 commits à frente e 0 atrás de `main`.
- Tsunagu: `mYagoSec/Tsunagu`, branch `work/windows-desktop`, head `2983abb8d3041804c7dc25d8305eea161633c7e9`, 57 commits à frente e 0 atrás de `main`.
- A branch `main` não foi alterada. Os dois forks continuam separados.
- As cópias de `PROJECT_CONTEXT.md` em Moku e Tsunagu estavam idênticas antes desta atualização (blob SHA `677c623fd29d895a904f9703f8e961a135cb3bc9`).

### Correção implementada no Moku
- `SourceTab.svelte`: os rótulos de filtros, retry, mensagem de ausência de filtros, reset e aplicar agora usam `t()`.
- `SourceFilters.svelte`: fallback de grupos, estados Ignore/Include/Exclude, opção Default e tooltip de ordenação agora usam `t()`.
- `src/lib/i18n/locales/en.json` e `zh-CN.json`: adicionadas as chaves correspondentes para os textos acima.
- `.github/workflows/ci.yml`: adicionado o passo `pnpm check:i18n` após `pnpm check`, seguindo `CONTRIBUTING.md`.
- Uma varredura estática dos dois componentes alterados não encontrou texto visível remanescente fora do sistema de tradução.

### Commits e validação
- Commits Moku desta correção: `6dd894e53ae91a2a64c6e50cb6b0d25f1bdb6da9` (SourceTab), `b1d2f15b184eb9316fd285ac5f3ab609fb67532a` (SourceFilters), `9e88a3a806236b9f04a15a32ecc4b71c53f8d3e0` (en.json), `22e87a522e9f43ff64deafb16074d153d33af146` (zh-CN.json) e `69bd731c88af3f9702ef95c18d5bcc662c82441c` (workflow de CI).
- Moku Actions #49941576085: **concluído com sucesso**; passaram diagnósticos Svelte/TypeScript (`pnpm check`), verificação de traduções (`pnpm check:i18n`), testes unitários (`pnpm test`) e build frontend de produção (`pnpm build:static`).
- Tsunagu não recebeu alteração de código nesta tarefa. A execução #49922700263 foi conferida: os jobs `backend` e `sandbox` terminaram com sucesso.
- Tsunagu PR #1 continua aberto, em draft, com base `main` e head `work/windows-desktop`; **não mesclar**.
- O registro desta etapa foi espelhado nos dois forks em commits somente documentais: Moku `948f1215ca9cd630dcd62233c787d1237d663949` e Tsunagu `7e7ad2bf46cea688a84b61c4f39af53de4962734`; os dois alteram apenas `PROJECT_CONTEXT.md`.
- O artifact do instalador Moku Test #49922305049 terminou com sucesso, mas pertence ao commit anterior `a679a348`, não ao head atual `69bd731`. Não usá-lo como validação da interface mais recente.

### Resultado e pendências
- Os textos novos dos filtros agora são localizáveis e o CI protege contra regressões de strings sem tradução.
- O código frontend, os testes e o build estático estão validados no head atual.
- A experiência real no aplicativo Windows ainda depende de um novo Moku Test construído a partir do head atual e de teste manual com várias fontes. O workflow de instalador é executado manualmente e não foi disparado nesta etapa.
- Nenhum backup, banco de dados, cache ou conteúdo privado do Suwayomi foi acessado ou alterado.
- Próximo foco, depois da validação manual da navegação por fonte: pesquisa global agrupada, tags/gêneros e comparação de resultados entre fontes.

## Regra permanente — projeto pessoal e idiomas (16/12/2026)

Este fork é um projeto **pessoal, feito para o uso do usuário**, não um esforço de localização comunitária nem um produto cujo objetivo seja atender a vários públicos. Priorizar as necessidades, o Windows e a experiência de uso do próprio usuário. Não gastar tempo de desenvolvimento com demandas comunitárias, suporte a idiomas que ele não utiliza ou expansão de escopo sem benefício concreto para ele.

**Idiomas da interface que devem receber trabalho neste projeto: somente português brasileiro (pt-BR) e inglês (en).** O inglês pode permanecer como idioma-base/fallback; quando houver trabalho de localização, o destino é pt-BR. Não criar, traduzir, revisar, testar ou manter traduções para chinês, espanhol, japonês ou qualquer outro idioma. Não executar tarefas de localização comunitária nem verificações extras cujo único propósito seja dar suporte a idiomas fora de pt-BR e en.

Há conteúdo de outros idiomas que já existia ou foi adicionado anteriormente no repositório (incluindo `zh-CN.json`). **Deixar como está.** Não gastar tempo removendo, revertendo ou limpando esse conteúdo só por existir. Ele não deve ser ampliado nem virar foco de manutenção. A interface padrão também não deve passar a exibir chinês: manter inglês como fallback para idiomas do sistema sem tradução pt-BR e, quando a localização brasileira for implementada, usar pt-BR para o usuário no Brasil. A presença de um arquivo legado de idioma não é motivo para iniciar uma limpeza.

Essa regra vale para Moku e Tsunagu e prevalece sobre orientações genéricas de contribuição/localização comunitária. Só ampliar esse escopo mediante pedido explícito do usuário.

## 18. Continuidade — pesquisa global agrupada e semântica de tags (16/12/2026)

### Estado dos repositórios e escopo
- Moku: `mYagoSec/Moku`, branch `work/windows-desktop`, head funcional/documental consultado após a implementação: `563f9ccb81272094b5b5713866988e88d51947ab`; 67 commits à frente e 0 atrás de `main`.
- Tsunagu: `mYagoSec/Tsunagu`, branch `work/windows-desktop`, head `adfac5f2174ac164bf735a2c8c84c9506166e832`; 60 commits à frente e 0 atrás de `main`.
- As duas cópias deste contexto estavam idênticas antes desta atualização. Continuam obrigadas a permanecer idênticas.
- Nenhum código funcional do Tsunagu foi alterado nesta tarefa. Nenhum banco, backup ou cache do Suwayomi foi acessado.
- Tsunagu PR #1 segue aberto, draft, não mesclado, validation-only; não mesclar.

### Auditoria sem duplicar o que já existia
- `KeywordTab.svelte` já agrupava resultados de pesquisa global por extensão/fonte, mantendo estado/paginação individuais. Os controles de idiomas, filtros de fontes e priorização também já existiam. Essa parte foi conferida, não recriada.
- `Search.svelte` constrói o cache Popular por fonte e enriquece uma amostra equilibrada de gêneros por extensão. A cobertura completa de gêneros/status ainda merece revisão separada; não considerar essa parte concluída.

### Correção no Moku — AND/OR e filtros nativos
- Problema encontrado: em OR, fontes sem filtros nativos pesquisavam apenas a primeira tag selecionada, perdendo resultados de outras tags. Em AND, um filtro nativo parcial podia ser tratado como se cobrisse todas as tags selecionadas.
- `tagSearch.ts`: plano de busca puro e isolado para facilitar testes. OR gera uma consulta para cada tag única; AND consulta uma tag candidata e valida as restantes; tags vazias/repetidas são removidas mantendo a primeira grafia.
- `TagTab.svelte`: consulta cada tag no OR e une resultados com deduplicação; no AND, verifica as tags restantes usando os gêneros retornados ou enriquecidos por `mangaInfo`. Um filtro nativo só é autoritativo para a consulta individual que realmente representa. Planos que esgotam as páginas deixam de ser consultados novamente na rodada atual.
- `searchFilter.ts`: reexporta os helpers puros e importa o tipo compartilhado.
- `searchFilter.test.ts`: testes para planos AND/OR, tags repetidas/vazias, status-only, autoridade de filtros nativos e semântica local AND/OR.

### Commits finais relevantes no Moku
- `3f5d0ede3706a91ebd274a76d01c95eb4d0e4ac1` e `bacd3cad96903abea13081835296e5889a8e31bc`: implementação e ajuste da paginação dos planos por tag em `TagTab.svelte`.
- `4bf685f7167983e847ab10d75dba1ba21668ab9f` e `e9694220b8a15147326cf5ac993a65ee66fc5044`: isolamento/exportação dos helpers e ajuste da importação do tipo em `searchFilter.ts`.
- `e0bb9349fb53458c2b4cb01272b896b530101b15` e `563f9ccb81272094b5b5713866988e88d51947ab`: módulo `tagSearch.ts`, preservando a primeira grafia de cada tag.
- `9e001ea5c829f4ea009553bdf18c6338e4e23432`: testes unitários para o planejamento e a semântica das tags.

### CI e validação
- Moku Actions #49944689377: **success**. Passaram `pnpm check`, `pnpm check:i18n`, `pnpm test` e `pnpm build:static`.
- O conjunto de testes terminou com 36 testes aprovados e nenhum teste falho.
- Os resultados anteriores com falha eram tentativas intermediárias que identificaram e permitiram corrigir a importação JSON no ambiente Node, a importação do tipo `TagMode` e a preservação da grafia na deduplicação; a execução final acima foi verde.
- Nenhum instalador Windows foi produzido nesta tarefa. A validação visual no Windows das Fases 2 e 3 continua pendente.
- Nenhuma tradução nova para idioma além de inglês/PT-BR foi planejada. O arquivo legado `zh-CN.json` foi deixado intocado, conforme a regra permanente de projeto pessoal.

### Próxima tarefa
- Tratar status ausente na resposta de pesquisa sem descartar obras antes de tentar obter metadados de detalhe.
- Revisar `GenreDrillPage.svelte` para verificar que filtros de várias tags se aplicam a resultados remotos e a páginas carregadas depois.
- Continuar depois o aprimoramento da cobertura de enriquecimento de gêneros, mantendo chamadas limitadas e equilibradas por fonte.

## 19. Continuidade — enriquecimento de status/gêneros em busca por tags (16/12/2026)

### Correção no Moku
- Problema: `TagTab.svelte` descartava resultados cujo status vinha vazio antes de tentar obter `mangaInfo`. Isso escondia obras válidas quando o campo de busca não trazia status, mesmo que o endpoint de detalhes pudesse retornar essa informação.
- A mesma regra passou a reconhecer o texto `UNKNOWN` como informação ainda insuficiente quando o usuário seleciona um status específico. Nesses casos, busca os detalhes e prefere um status detalhado válido. Se o endpoint também não informa status, o item não é classificado incorretamente como ONGOING/COMPLETED/etc.; a limitação é contabilizada como não verificada.
- O status ausente é interpretado como `UNKNOWN` quando o próprio usuário seleciona o filtro UNKNOWN.
- A busca por tags combina essa validação de status com a validação de gêneros. O enriquecimento continua limitado a um orçamento de até 80 detalhes por rodada de busca e usa a concorrência já controlada.
- `filterSourceCache` agora usa o mesmo helper `matchesStatus`, para que o cache local e os resultados remotos tratem status ausente da mesma forma.

### Arquivos e testes
- `src/lib/components/browse/TagTab.svelte`: hidrata status ausente/UNKNOWN via `mangaInfo` e só inclui o resultado quando a informação final satisfaz os filtros.
- `src/lib/components/browse/lib/tagSearch.ts`: helpers puros para correspondência de status, necessidade de detalhes e validação final.
- `src/lib/components/browse/lib/searchFilter.ts`: importa/reexporta os helpers e padroniza a filtragem do cache.
- `src/lib/components/browse/lib/searchFilter.test.ts`: casos para status ausente, status UNKNOWN que deve ser enriquecido, status específico que não precisa de detalhes, UNKNOWN como filtro e correspondência simultânea entre gênero/status.

### CI
- Moku Actions #49945517114: **success** para o head `8e839eac64403bee32128459c352565a71a3380e`.
- Passaram `pnpm check`, `pnpm check:i18n`, `pnpm test` e `pnpm build:static`.
- As tentativas anteriores interrompidas ou com falha foram intermediárias; a execução acima validou o conjunto final de alterações desta tarefa.
- Nenhum código funcional do Tsunagu foi necessário nesta correção. Não houve acesso ou alteração ao backup, banco de dados ou cache original do Suwayomi.
- Nenhum instalador foi gerado: a mudança ainda faz parte da etapa de implementação da busca por tags, não de um marco para distribuição.

### Próxima tarefa
- Corrigir a página de navegação por gênero/tag `GenreDrillPage.svelte`: aplicar todas as tags combinadas aos resultados remotos e não apenas à biblioteca; garantir que a paginação use a mesma combinação.
- Verificar enriquecimento limitado via `mangaInfo` quando a fonte não retornar gêneros, evitando tanto falsos positivos quanto exclusão prematura de obras.
- Depois revisar a distribuição de solicitações de enriquecimento entre fontes, sem sobrecarregar uma única extensão.

## 20. Continuidade — filtros combinados na página de gênero (16/12/2026; CI aprovado)

### Problema encontrado
- `GenreDrillPage.svelte` aplicava todas as tags aos itens da biblioteca, mas resultados remotos das extensões não eram filtrados por todas as tags.
- A consulta remota e a paginação utilizavam somente a primeira tag (`primaryTag`), então os resultados carregados depois também podiam exibir obras que não atendiam à combinação inteira.
- Resultados sem gêneros na resposta resumida não tinham validação confiável.

### Implementação no Moku
- Extraído `matchesAllTags` para `tagSearch.ts`, preservando a semântica AND exata (sem diferenciar maiúsculas/minúsculas) e permitindo testes puros; `searchFilter.ts` reexporta o helper para os consumidores existentes.
- Criados testes para combinação completa, comparação sem distinção de caixa, ausência de gêneros e filtro vazio.
- `GenreDrillPage.svelte` continua consultando a primeira tag para encontrar candidatos, mas agora valida todas as tags nos metadados de cada resultado remoto, tanto na carga inicial quanto em `Mostrar mais`.
- Quando a resposta de pesquisa não traz gêneros, tenta completar por `mangaInfo` com um limite de 80 chamadas por rodada de carga. Resultados sem gênero confiável não aparecem como correspondências confirmadas.
- Falhas de detalhe e itens não verificáveis são contabilizados e apresentados em aviso na própria página. Nenhum gênero é inventado.
- A concorrência de chamadas de detalhe é limitada pelo processamento dentro dos quatro workers de fontes já existentes; não foram criados workers paralelos adicionais.

### Arquivos alterados
- `src/lib/components/browse/GenreDrillPage.svelte`
- `src/lib/components/browse/lib/tagSearch.ts`
- `src/lib/components/browse/lib/searchFilter.ts`
- `src/lib/components/browse/lib/searchFilter.test.ts`

### Commits e estado de validação
- Helper e testes: `a9a3b8f2a2a6820bcf1bdda7f90e066fd945fe36`, `732d54096f5d6a0d2bae06b4d9db8b14eec875e4`, `4974f79b7da3d4e35ff85e9093c7251cfc59061f`.
- Página de gênero: `46c0129954f852ef5a11a83de1c9cdf896e997ee`.
- Moku CI #49946010342: **success**. Passaram pnpm check, pnpm check:i18n, pnpm test e pnpm build:static.
- Nenhuma alteração de código do Tsunagu, nenhum instalador criado e nenhum backup/banco/cache original acessado.
- O head Moku permanece na branch `work/windows-desktop`; `main` segue como referência limpa. O documento foi espelhado nos dois forks.

### Próximo passo
- O resultado do CI #49946010342 está verde e a navegação combinada na página de gênero foi validada automaticamente.
- A distribuição das consultas mangaInfo de TagTab.svelte foi corrigida em rodízio por fonte e validada no CI #49957914312; ver seção 21.
- A validação manual do Windows continua pendente e usa apenas o Moku Test isolado.

## 21. Continuidade — rodízio justo do enriquecimento por fonte (16/12/2026; CI aprovado)

### Correção do orçamento na busca por tags
- Problema encontrado em TagTab.svelte: as fontes pesquisavam concorrentemente e cada worker consumia o mesmo orçamento global de até 80 chamadas mangaInfo. As primeiras fontes a responder podiam usar a maior parte do orçamento, deixando fontes mais lentas com menos oportunidade.
- Agora cada worker recolhe uma fila de candidatos que precisam de detalhes, agrupada por obra e fonte. No modo OR, a mesma obra encontrada por várias tags tem seus requisitos de validação combinados e recebe uma única consulta de detalhes.
- Depois de concluir as consultas de busca, takeFairSourceTasks seleciona os detalhes por rodízio entre as fontes: primeira obra de cada fonte, depois segunda obra de cada fonte, até alcançar o limite global de 80.
- As chamadas de detalhes continuam limitadas por runConcurrent e pela concorrência existente. Não há aumento do limite global nem novas filas de workers paralelas.
- Obras não verificáveis continuam contabilizadas. Erros de detalhe continuam distintos dos casos que excederam o orçamento; nenhum status/gênero é inventado.
- O cache inicial de Search.svelte já usa amostragem em rodízio com até oito itens por fonte, mas continua sendo uma amostra inicial limitada. Não marcar a cobertura completa do cache como concluída.

### Helper e cobertura de testes
- tagSearch.ts: função genérica takeFairSourceTasks, que preserva a ordem interna de cada fonte e escolhe em rodízio até um limite.
- searchFilter.ts: reexporta a função para os componentes.
- searchFilter.test.ts: adicionados testes de rodízio entre três fontes, filas com tamanhos diferentes, preservação da ordem e limites vazios/negativos/fracionários.
- TagTab.svelte: coleta, deduplica e processa as filas de detalhes depois da busca das fontes; o limite de 80 é aplicado à seleção justa, em vez de ser consumido dentro dos workers.

### Commits e validação
- Helper justo: ce447a372386ae8143ca0aebfa2008ee13b0b994.
- Testes do rodízio: 2962c43a30ac2c4e9711d04461d9a6b94b636253.
- Implementação em TagTab: d4545218c51fc2686254c4899c286867864e1ab1.
- Exportação do helper: f00cbf3da078c3f26916f4374d6f52a6ff245291.
- Narrowing explícito de sourceEntryId: 822ae187a22d60dc8099493ae0e521064eaaf4fe.
- Moku CI #49957914312: **success**. Passaram diagnóstico Svelte/TypeScript, pnpm check:i18n, testes unitários e build frontend estático.
- A primeira execução #49957816314 encontrou uma falha de tipagem porque sourceEntryId é opcional no tipo Manga; foi adicionada a checagem explícita antes da chamada, e a execução final #49957914312 passou.
- Moku CI #49946010342 para a correção anterior de GenreDrillPage.svelte: **success**.
- Nenhum código funcional de Tsunagu alterado, nenhum instalador gerado e nenhum banco/backup/cache original do Suwayomi acessado.

### Estado dos forks e próximos passos
- As alterações de código ficam em mYagoSec/Moku, branch work/windows-desktop; a branch main permanece referência limpa.
- Tsunagu recebeu apenas a atualização documental sincronizada; PR #1 continua aberto em draft, não mesclado e validation-only.
- Próxima tarefa: ampliar progressivamente o enriquecimento do cache local em Search.svelte, preservando rodízio por fonte e limites de chamadas, sem repetir consultas para metadados já resolvidos.
- A validação manual da navegação por fonte e da busca por tags ainda deverá ocorrer no Moku Test isolado.

## 22. Continuidade — cache local de gêneros em lotes progressivos (16/12/2026; CI aprovado)

### Comportamento anterior e problema
- Search.svelte construía um cache de até três páginas populares por extensão, mas enrichGenres() enriquecia somente uma amostra inicial de até oito obras por fonte.
- Não existia controle para pedir as próximas obras do cache. Quando não havia falhas técnicas, a maioria das obras permanecia sem gêneros e a filtragem local ficava incompleta.
- O retry antigo podia selecionar novamente as mesmas obras com falha em vez de avançar para as restantes.

### Implementação no Moku
- Search.svelte mantém uma fila independente por sourceId, com cursor por fonte; a ordem dos itens é estabilizada por título.
- O primeiro lote é iniciado automaticamente após a construção do cache. Cada lote seleciona até 80 obras por rodízio entre fontes, com a mesma função takeFairSourceTasks já testada na busca por tags.
- Os cursores avançam ao selecionar as obras, de modo que sucessivos lotes não repetem itens já tentados.
- Itens com detalhes obtidos com sucesso são marcados genreEnriched mesmo quando a extensão retorna uma lista de gêneros vazia; assim, fontes que não fornecem gêneros não provocam chamadas repetidas.
- Falhas são mantidas numa fila separada. Ao usar o controle da interface, as falhas são tentadas novamente antes de avançar para o lote seguinte.
- O progresso contabiliza itens ainda na fila, falhas e consultas em andamento. A interface mostra quantas obras ainda podem ser verificadas e alterna o botão entre “Load more metadata” e “Retry metadata”.
- A mudança de contentType limpa filas, cursores, falhas e progresso; o AbortController existente preserva o cancelamento das consultas.
- A concorrência continua limitada por runConcurrent, sem aumentar o máximo de 80 chamadas por lote.

### Arquivos alterados
- Search.svelte: filas de enriquecimento, cursores por fonte, lote progressivo, retry prioritário e contador de progresso.
- TagTab.svelte: passa a exibir obras restantes, erros e controle para continuar/repetir o enriquecimento.
- src/lib/i18n/locales/en.json: novas mensagens browse.tag.metadataPending e browse.tag.loadMoreMetadata.
- searchFilter.test.ts: teste de lotes sucessivos em rodízio, sem repetir itens selecionados.

### Commits finais
- Search.svelte lote progressivo: 972069ea265d49cb321694f930a9b5918adf6b72.
- TagTab progress UI: a7de58a84c50ebc8c432d0753ec8e24922869808.
- en.json labels: cbed433faef5e603ac8a9b818a55a6a1dd1b82a8.
- Search.svelte prop binding: ce5c59c262c97ecb29528b247f98ff364893a201.
- Tracking de tarefas em andamento: 65376c1a658b7c39740a726d585f502a5d71fe81.
- Teste de lotes sucessivos corrigido: 77977cea972c26e2ab1c005bae641678effc0533.

### CI e resultado
- Moku Actions #49958501187: **success**. Passaram pnpm check, pnpm check:i18n, pnpm test e pnpm build:static.
- O CI verificou a nova propriedade Svelte, os textos adicionados e o helper genérico de rodízio.
- Nenhum código funcional do Tsunagu foi alterado. Nenhum instalador foi gerado nesta tarefa.
- Nenhum backup, banco, biblioteca original ou cache privado do Suwayomi foi acessado.

### Próxima tarefa
- Auditar Popular Right Now na Home/browse e verificar se já existe shuffle parcial.
- Implementar shuffle sobre os resultados já carregados, sem repetir chamadas de rede, sem duplicatas e preservando paginação.
- Validar com helper puro e testes; manter o estado estável durante carregamento.
- A validação manual da navegação por fonte e da busca por tags permanece pendente em Moku Test isolado.

## 23. Continuidade — shuffle local do Popular Right Now (16/12/2026; CI aprovado)

### Auditoria anterior
- O Popular Right Now é exibido na aba de pesquisa por palavra-chave de KeywordTab.svelte, com dados fornecidos pelo estado popular_results em Search.svelte.
- Não havia ação de shuffle; a lista seguia a ordem de inserção dos resultados provenientes das fontes.
- A paginação de rede e a paginação de renderização são independentes: onPopularLoadMore busca novas páginas por fonte, enquanto pop_renderCount/pop_renderObserver só expõem mais itens já carregados.

### Implementação no Moku
- Criado o helper puro shuffleItems em src/lib/components/browse/lib/shuffle.ts, baseado em Fisher–Yates, que retorna uma cópia e recebe fonte aleatória injetável para testes determinísticos.
- Criado reconcileShuffledOrder para preservar a ordem aleatória que o usuário já escolheu, remover IDs que deixaram de existir e embaralhar apenas IDs novos que chegam depois.
- KeywordTab.svelte adiciona um botão Shuffle ao cabeçalho de Popular Right Now quando há pelo menos dois resultados.
- O shuffle altera somente a ordem local de exibição. Não altera popular_raw, não reseta cursors das fontes, não chama onPopularLoadMore e não reinicia a consulta.
- Quando uma nova página de resultados chega, as obras já exibidas mantêm sua posição; apenas os novos IDs são embaralhados e anexados, preservando a paginação incremental.
- Ao esvaziar/trocar o conjunto de resultados, o estado de shuffle é limpo e a próxima lista volta à ordenação normal.
- O cabeçalho usa a chave browse.keyword.shuffle em en.json. Nenhum arquivo de idioma legado foi modificado.

### Arquivos e cobertura de testes
- src/lib/components/browse/lib/shuffle.ts: shuffleItems e reconcileShuffledOrder.
- src/lib/components/browse/KeywordTab.svelte: botão, ordem local estável e reconciliação com páginas novas.
- src/lib/components/browse/lib/searchFilter.test.ts: testes de cópia sem mutação, permutação, lista vazia/unitária, limite superior de random, preservação da ordem anterior, deduplicação e append de novos IDs.
- src/lib/i18n/locales/en.json: browse.keyword.shuffle = "Shuffle".

### Commits e CI
- Helper de shuffle inicial: 89ac6ba900753cfb110292fe91179449f695f88f.
- Integração visual inicial: 2548ca751658bd29c1537586d66a2af506a0e63d.
- Chave de interface: 79795ba655ae3cb19bfcd8d662259a9ad8f1530c.
- Importação dos testes: 6b53c90c2e8c718a46c7c7949345d43ae8b4bc66.
- Limite superior do índice: bb1e78b28ab359cb297d4b1c68124367d406b321.
- Reconciliação de IDs/ordem: 3da7ca4ea9f2f15aeceac70f7ef52ffcf1a31ae2.
- Testes de reconciliação: b01cd312f2f724abacc3555bfc732b0cbf9726be.
- Integração que preserva a ordem ao receber novas páginas: e51db9b501a6f75f16054f72f55a7c855af6924c.
- CI Moku #49959077127: **success**. Passaram diagnóstico Svelte/TypeScript, pnpm check:i18n, testes unitários e build frontend estático.
- Nenhum código funcional do Tsunagu alterado. Nenhum instalador produzido nesta tarefa. Nenhum banco/backup/cache original do Suwayomi acessado.

### Próxima tarefa
- Auditar se já existe histórico/reutilização de pesquisa e atalhos por metadados no Moku; não duplicar funções.
- Caso não exista, desenhar primeiro um histórico local limitado, reutilizável e apagável, sem consultas automáticas ou envio de pesquisas para fora do dispositivo.
- Revisar atalhos a partir da tela de pesquisa/detalhes com foco em uso real e sem inventar novos acessos à rede.
- A validação manual das Fases 2 e 3 continua pendente no Moku Test isolado.

## 24. Continuidade — histórico local de pesquisa global e atalhos por criador (16/12/2026; CI aprovado)

### Auditoria e escopo
- A pesquisa global já era agrupada por extensão, mas não havia histórico global recente. As buscas salvas existentes em SourceTab.svelte pertencem a uma extensão e guardam filtros nativos; não substituem o histórico da pesquisa global.
- O cabeçalho SeriesHeader.svelte já exibia gênero como atalho para a navegação por gênero, mas autor/artista eram texto sem ação.
- Search.svelte passa o parâmetro q da URL para KeywordTab.svelte, mas o componente não sincronizava esse valor com seu estado local, então links com q não preenchiam o campo automaticamente.

### Implementação no Moku
- Novo tipo SearchHistoryEntry e campo searchHistory nas Settings, com valor padrão vazio.
- Novo helper src/lib/core/searchHistory.ts normaliza a lista, remove entradas inválidas/vazias/duplicadas por consulta sem diferenciar caixa e normaliza espaços para deduplicação, mantém no máximo 12 consultas e move a consulta repetida para o topo com timestamp atualizado.
- settings.svelte.ts normaliza os dados ao carregar configurações antigas. O histórico usa a persistência local de Settings do Moku e não é enviado ao Tsunagu nem a serviço externo.
- KeywordTab.svelte grava consultas globais efetivamente disparadas, exibe pesquisas recentes quando o campo está vazio, permite reutilizá-las e limpar todo o histórico. Alterações automáticas de fontes/idiomas não geram novas entradas.
- KeywordTab.svelte sincroniza a propriedade query recebida da URL com o campo local. Isso cobre links externos e os atalhos de criador; pesquisa vazia limpa resultados locais sem criar entrada no histórico.
- SeriesHeader.svelte transforma autor e artista em botões de atalho para abrir /browse?tab=keyword&q=...; SeriesDetail.svelte fornece o callback. Os atalhos de gênero existentes foram preservados.
- en.json recebeu browse.keyword.recentSearches, browse.keyword.clearSearchHistory e series.header.searchByCreator. Nenhum arquivo de idioma legado foi modificado.

### Arquivos
- src/lib/types/settings.ts
- src/lib/state/settings.svelte.ts
- src/lib/core/searchHistory.ts
- src/lib/core/searchHistory.test.ts
- src/lib/components/browse/KeywordTab.svelte
- src/lib/components/series/SeriesHeader.svelte
- src/lib/components/series/SeriesDetail.svelte
- src/lib/i18n/locales/en.json

### Commits e validação
- Histórico e helper: 7dbaa75c05bbaa06b3b9a9de6f7cd5ae55b93f21.
- Testes do histórico: e3cb0534d4349ca967c03b94c6fdb88fc5ada78a.
- Tipo e persistência Settings: ce7a91730ae70223363080b338d9d09195b32072 e 7760b5527f7417266b01b0dae803f568ac63ce9a.
- Interface e sincronização da query: 3a2e59a5471f995fd1f64890a7f2aab1ecb49ea5.
- Atalhos de criador e integração da rota: 6234cc78256d51939631481dde1f285515930f91 e 3bc1d7c8e280d1b89af1d0e8fd640b9531745577.
- Traduções: 876d3fa72c04ea84927ca55d855d6a5c20696063.
- Ajuste de SeriesHeader para derivar os criadores no script Svelte: f9a7806cb2e4a0f9e58cb07bda1ea5124393ef26.
- Moku CI #49959720376: **success**. Passaram pnpm check, pnpm check:i18n, pnpm test e pnpm build:static.
- Nenhum código funcional do Tsunagu alterado; nenhum backup, banco ou cache original do Suwayomi acessado. Nenhum instalador produzido.

### Próxima tarefa
- Corrigir paginação do Popular Right Now com cursor individual por fonte e estado esgotado persistente por rodada/coleção.
- Garantir que fontes com hasNextPage=false não recebam chamadas em rodadas posteriores, enquanto as restantes continuam.
- Preservar deduplicação por ID/título, limite POPULAR_CEILING, lotes e shuffle local.
- Criar helper puro e testes para fontes esgotadas, cursores independentes e recomeço da paginação quando o usuário pede mais resultados.
- A validação manual das Fases 2 e 3 continua pendente no Moku Test isolado.

## 25. Continuidade — paginação independente e intercalagem do Popular Right Now por fonte (16/12/2026; CI pendente)

### Problema anterior
- Search.svelte calculava uma faixa global de páginas baseada em popular_round e aplicava a mesma faixa a todas as extensões.
- Se uma extensão retornava hasNextPage=false numa página anterior, ela parava naquele ciclo, mas não era marcada como esgotada. Quando o usuário carregava mais resultados para continuar outras fontes, a extensão encerrada podia receber uma chamada de página futura.
- Falhas de rede também não preservavam explicitamente a página pendente para uma tentativa posterior.

### Implementação no Moku
- Novo helper popularPagination.ts mantém um cursor por sourceId. O valor zero significa fonte esgotada; números positivos identificam a próxima página a solicitar.
- Cada resposta atualiza apenas o cursor da própria fonte. hasNextPage=true avança para page+1; hasNextPage=false marca a fonte como esgotada.
- Uma resposta de página obsoleta não consegue alterar um cursor que já avançou.
- Search.svelte mantém os lotes originais de fontes e continua fazendo até SEARCH_PAGES chamadas por fonte em cada rodada. Fontes esgotadas são ignoradas sem chamadas ao Tsunagu.
- Ao carregar mais, a paginação reinicia o cursor dos lotes, mas cada extensão continua de sua própria próxima página. Extensões que terminaram continuam marcadas como esgotadas.
- Em caso de erro de rede, o cursor não avança. A próxima ação de carregar mais tenta novamente a mesma página, sem saltar resultados.
- A condição global de esgotamento depende de não existir nenhuma fonte com página pendente, ou do limite POPULAR_CEILING ter sido alcançado. Uma rodada com apenas duplicatas não é suficiente para declarar que todas as fontes terminaram.
- Mantidos o teto de 3.000 obras, deduplicação global por ID/título, lotes de fontes e shuffle local já implementado. O contador global de rodada foi removido por não ser mais necessário.
- Cada rodada de página agora coleta a página atual de todas as fontes do lote e intercala os resultados em round-robin, preservando a ordem interna de cada fonte. Assim uma extensão rápida não preenche sozinha o topo da lista por responder antes das outras.
- O teto de 3.000 itens é aplicado dentro do popular_push antes de acrescentar resultados, mesmo quando uma rodada agrega várias fontes.
- Fontes que falham ficam fora das próximas tentativas automáticas da mesma rodada, mantendo o cursor da página para retry explícito numa ação posterior de carregar mais.
- O estado vazio do Popular agora mostra carregar mais/tentar novamente quando ainda existir uma fonte com página pendente, inclusive quando a primeira rodada não trouxe nenhuma obra.

### Arquivos
- src/lib/components/browse/lib/popularPagination.ts
- src/lib/components/browse/lib/popularPagination.test.ts
- src/lib/components/browse/Search.svelte

### Testes
- Cursores avançam de forma independente entre fontes com comprimentos diferentes.
- Fonte com hasNextPage=false não volta a ser elegível em rodadas posteriores.
- Falhas deixam o número da página inalterado para retry.
- Resposta obsoleta não avança cursor.
- Disponibilidade global de mais resultados só termina quando todas as fontes se esgotam.
- Seeds de página inválidas retornam à primeira página.

### Commits e CI
- Helper de paginação: 6339e6bc57c10ed5dc3ebbe94f1efa774954ae16.
- Testes: 9032044b897df6aa7cea0ba48e874f23a05bf593.
- Integração em Search.svelte: 8b8186ee9f833b65c58516b9d3a4f8951c8eb510.
- Remoção do contador global antigo: 573feb195acbed8f6a1c804ca7fcb3e5c16e5b9c.
- Helper de intercalagem round-robin: 8132ba9e5f7570d9f313d6439baa5823145cee7a.
- Testes de intercalagem: 351bee8d873ec31eb0fd8386d37867e78e13c389.
- Integração de intercalagem por rodada de página: d70057cffce9d4d339f84d6e89680ef3a6c93f1d e 314b11a2c61a3fdf02fdfd0588e6a884f2cb7d08.
- Teto de 3.000 aplicado após intercalagem: 530d2ee87ed9f50b6cb3ca653d629b67210c765d.
- Retry posterior a falha por fonte: a15560858a27e6228395f47fce0b9abba273287b.
- Retry visível mesmo quando ainda não há resultados: 50d0c8df9842fa0225cfede1d2a244373258ee8a e dbfeb3061f77be7449ae68c0d4b98c66a0f000c2.
- Teste adicional da disponibilidade de retry: 9e7088e6b2fb0f686df5a05372d94eb484a2864a.
- Moku CI #49961249431: **success** em 17/12/2026. Passaram diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend estático. A intercalagem/retry dessa etapa está aprovada pelo CI.
- Moku CI #49960705418 para a correção de cursor por fonte anterior: **success**. Passaram diagnóstico Svelte/TypeScript, pnpm check:i18n, testes unitários e build frontend estático.
- Nenhum código funcional de Tsunagu alterado, nenhum instalador gerado e nenhum backup/banco/cache original do Suwayomi acessado.

### Próxima tarefa
- Depois do CI #49961249431 verde, auditar a precisão da busca global e a contribuição de fontes/idiomas ao Popular Right Now, com amostras controladas e sem tocar nos dados privados do Suwayomi.
- Preservar agrupamento por fonte, cursores independentes, intercalagem, shuffle local e deduplicação global.
- A validação manual das Fases 2 e 3 continua pendente no Moku Test isolado.


## 26. Decisões aprovadas pelo usuário — escopo adicional (17/12/2026)

O usuário revisou as oito propostas de funcionalidades inspiradas no Suwayomi e aprovou as propostas **1, 2, 3, 4, 5 e 7**. A aprovação significa que entram no escopo/roadmap; não significa que estejam implementadas. As funcionalidades que já existem parcialmente devem ser ampliadas sem duplicar ou regredir o que funciona.

### Aprovadas

1. **Aprimorar a pesquisa global por fonte:** resultados organizados em seções/linhas horizontais por extensão, identidade visual da fonte e idioma, ordem/prioridade configurável, relevância de título/aliases e preservação das ocorrências em fontes diferentes.
2. **Migração avançada:** pesquisa ampla entre fontes, estado por obra, concorrência controlada, filas independentes, cancelamento individual, alternativas manuais, retry e retomada; manter inspeção completa antes da confirmação.
3. **Filtros avançados de capítulos:** filtros por leitura, download, favoritos e scanlator, ordenação útil e preferências salvas por obra.
4. **Detector de capítulos ausentes:** identificar lacunas numéricas sem falsos positivos por especiais, decimais, numeração irregular ou scanlators diferentes.
5. **Detector de obras duplicadas:** encontrar e agrupar candidatas na biblioteca para revisão manual, sem mesclar ou excluir automaticamente.
7. **Histórico recente por extensão:** cada fonte tem seu histórico próprio, separado do histórico global e das pesquisas salvas; permitir reutilizar/remover entradas e limpar o histórico.

### Exigência específica de completude nos resultados de pesquisa

Ao pesquisar uma obra como “Naruto”, podem aparecer várias versões em diferentes fontes. Cada resultado deve mostrar o total de capítulos daquela versão, permitindo comparar a completude sem abrir individualmente cada obra. Quando houver lacunas numéricas confiáveis, acrescentar “(N capítulos ausentes)”. Quando não houver lacunas, mostrar somente o total de capítulos, sem qualquer rótulo de capítulos ausentes. Nunca converter falta de dados em zero, nem apresentar suspeita inconclusiva como certeza.

Essa apresentação é obrigatória tanto na pesquisa normal quanto na pesquisa realizada durante a migração. A contagem é por obra e por fonte. Deve ser obtida com enriquecimento controlado/cacheado para não sobrecarregar as extensões.

### Fluxo aprovado para inspeção e migração

Na pesquisa de migração, cada correspondência deve oferecer duas ações distintas: **“Show entry”** e **“Migrate”**. “Show entry” abre a ficha completa da obra naquela fonte, permitindo conferir descrição, tags, metadados, capítulos e, quando possível, abrir/ler um capítulo de amostra. O usuário pode voltar à pesquisa e então escolher “Migrate”. Nenhuma migração ocorre apenas por abrir ou selecionar um resultado; a confirmação final continua obrigatória.

Sempre que o usuário abrir uma obra a partir de qualquer lista de pesquisa e voltar, o Moku deve restaurar a posição exata onde estava: consulta, filtros, fontes, páginas/resultados já carregados e offset de scroll. Não voltar para o topo nem descartar páginas previamente carregadas. Isso vale para a pesquisa normal e para a pesquisa de migração.

### Não aprovadas — fora do escopo

- **Filtros de imagem no leitor:** não adicionar os novos controles de brilho, contraste, escala de cinza, matiz, inversão, saturação, sépia ou RGBA sugeridos naquela proposta. Manter os recursos atuais do leitor sem ampliar esse conjunto por causa dessa sugestão.
- **Anotações privadas por obra:** não implementar notas Markdown privadas, edição/exclusão ou armazenamento local específico dessa proposta.

### Estado e ordem de implementação

- Pesquisa global, migração, filtros de capítulos, detector de lacunas, detector de duplicatas e histórico global já possuem componentes/requisitos ou implementação parcial no projeto. Auditar o estado real antes de desenvolver, marcar o que já está concluído com evidência e trabalhar apenas nas lacunas.
- O histórico recente independente por fonte foi implementado e testado na seção 27. A contagem de capítulos e a análise conservadora de lacunas nos cards da busca global e da busca de migração foram implementadas parcialmente na seção 28. A restauração exata do scroll ao abrir/voltar da pesquisa ainda precisa ser implementada e validada.
- Não tratar nenhuma proposta aprovada como concluída sem código, testes adequados e validação. O usuário continua decidindo a ordem das próximas tarefas.

## 27. Histórico recente independente por extensão (17/12/2026; validação posterior concluída)

### Auditoria
- O Moku já possuía histórico global recente em `searchHistory`, armazenado nas configurações locais.
- Também já havia pesquisas salvas por fonte em `savedSourceSearches`, mas elas armazenam nomes, filtros e consultas salvas manualmente; não substituem um histórico automático de pesquisas recentes.
- O usuário aprovou históricos recentes independentes por extensão, sem misturar consultas feitas em fontes diferentes.

### Implementação no Moku
- Novo campo opcional `sourceSearchHistory` em Settings, indexado pelo ID da extensão. A configuração padrão começa vazia.
- Novo helper em `src/lib/core/searchHistory.ts` para normalizar, registrar, remover e limpar o histórico por fonte.
- Cada extensão mantém até 12 pesquisas recentes, deduplicadas sem diferenciar maiúsculas/minúsculas. Consultas vazias, entradas inválidas e IDs reservados/inseguros são descartados na normalização.
- As pesquisas são persistidas apenas nas configurações locais do Moku; não são enviadas ao Tsunagu ou a serviços externos.
- Na navegação de uma fonte, a área de pesquisas recentes aparece quando o campo de pesquisa está vazio. O usuário pode reutilizar uma consulta, remover uma entrada individual ou limpar somente o histórico daquela extensão.
- Pesquisas salvas com filtros nativos e histórico global permanecem separados e inalterados.
- O histórico é atualizado quando uma consulta textual é enviada para a fonte na primeira página, inclusive se a fonte retornar erro; páginas seguintes não criam entradas duplicadas. Navegação Popular/Latest e a fonte local não geram histórico de pesquisa.

### Arquivos e testes adicionados
- `src/lib/core/searchHistory.ts`
- `src/lib/core/searchHistory.test.ts`
- `src/lib/types/settings.ts`
- `src/lib/state/settings.svelte.ts`
- `src/lib/components/browse/SourceTab.svelte`
- `src/lib/i18n/locales/en.json`
- Três testes novos cobrem isolamento entre fontes, normalização/limite por extensão e remoção/limpeza sem afetar outros históricos.

### Commit e validação
- Moku: `f2cd61f934e2fceaec5653ab050c3de6f086f410` — `feat(browse): add per-source recent search history`.
- Moku CI #49970205921 foi cancelado. A implementação foi validada em execução posterior, #49971338103 (success), que executou diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção no estado que já continha este commit.
- Nenhum código funcional do Tsunagu foi alterado. O documento de continuidade é sincronizado nos dois forks e deve continuar byte a byte idêntico.
- A validação manual no Moku Test/Windows continua pendente.

## 28. Contagem de capítulos e lacunas nos resultados de busca e migração (17/12/2026; CI aprovado)

### Auditoria técnica
- O campo `chapterCount` retornado pela busca pode ser zero antes que a lista da extensão seja sincronizada; portanto, não é uma fonte confiável para comparar um resultado recém-descoberto.
- O caminho existente `mangaInfo(extensionId, externalId, true)` chama `resolveMedia(..., syncChapters: true)` no Tsunagu, sincroniza a lista e devolve `chapterCount` junto com os capítulos e seus números/scanlators. O Tsunagu não precisou de alteração funcional nesta etapa.
- A contagem do backend considera um mesmo número de capítulo uma única vez, mesmo se publicado por scanlators diferentes; capítulos sem número continuam sendo contados individualmente.

### Implementação no Moku
- Novo `src/lib/components/shared/manga/ChapterCompleteness.svelte` mostra a contagem e, apenas quando positiva e confiável, o texto de capítulos ausentes. Se a consulta falhar, informa que a contagem está indisponível; não converte falha em zero.
- A busca global por palavra-chave e a pesquisa de destinos na janela de migração usam o mesmo componente. Os resultados próximos da área visível iniciam o carregamento sob demanda via IntersectionObserver; resultados fora da área não provocam sincronização antecipada.
- Novo `src/lib/core/chapterInventory.ts` compartilha a consulta entre o card e a confirmação da migração, limita a três sincronizações simultâneas e mantém o inventário em cache por 15 minutos (até 160 entradas resolvidas). Falhas não ficam em cache.
- A confirmação da migração agora reutiliza o inventário carregado pelo resultado e compara a contagem de capítulos distintos, em vez de contar lançamentos repetidos de scanlators. Capítulos sem número continuam entrando no total individualmente.
- Os textos de resultado são: contagem total de capítulos e, se houver lacunas confirmadas, “N missing chapters”. Se o analisador retornar zero ou não puder determinar a sequência, a indicação de ausências não aparece.

### Regra conservadora de detecção
- Novo `src/lib/core/chapterGaps.ts` combina os números publicados por todos os scanlators daquela fonte e deduplica números iguais.
- Ignora capítulos sem número, valores não finitos, zero/negativos e numeração decimal (capítulos especiais como 10.5). Usa precisão de duas casas decimais, alinhada ao Tsunagu.
- Conta inteiros ausentes apenas entre o menor e o maior número observado. Exige evidência de pelo menos um passo consecutivo de +1 para confirmar que aquela série usa numeração inteira unitária.
- Sequências demasiado esparsas/irregulares retornam “indeterminado”; não se inventa um contador. Uma sequência confirmada sem lacunas retorna zero, que é omitido na interface.
- A análise não consegue inferir lacunas antes do primeiro número ou depois do último número publicado; trata-se de lacunas internas observáveis.

### Arquivos e testes
- `src/lib/core/chapterGaps.ts`
- `src/lib/core/chapterGaps.test.ts` — sete testes cobrem sequência contínua, contagem de lacunas, duplicatas/complementaridade entre scanlators, lacunas omitidas por todos, especiais decimais, sequência irregular e entradas inválidas.
- `src/lib/core/chapterInventory.ts`
- `src/lib/components/shared/manga/ChapterCompleteness.svelte`
- `src/lib/components/browse/KeywordTab.svelte`
- `src/lib/components/shared/manga/MigrateModal.svelte`
- `src/lib/i18n/locales/en.json`; o arquivo de idioma legado zh-CN não foi alterado.

### Commits e validação
- Implementação principal: `562511057ab041b892c2aedae05da78559926811`.
- Ajustes de comparação de contagens únicas e textos: `fd1a22c4c85ef205ac9b60051041ac792fb27a3a` e `ad59bcb8766b8dffd4b795c6b69b03dbd74da87b`.
- Moku CI #49971097879: **success** para a implementação principal.
- Moku CI #49971338103: **success** no commit final `ad59bcb`; passaram diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Nenhum código funcional do Tsunagu foi alterado; nenhum instalador foi gerado; nenhum banco, backup ou cache original do Suwayomi foi acessado.
- A validação manual no Moku Test/Windows continua pendente, em especial conferir resultados de extensões reais com numeração normal, especiais e scanlators diferentes.

### Próxima etapa
- Ações distintas `Show entry` e `Migrate` e o retorno com preservação de estado na pesquisa de migração foram implementados e validados na seção 29.
- A restauração da pesquisa global por palavra-chave foi implementada na seção 30; pesquisa Popular, abas Tag/Source e busca individual dentro da página de uma fonte não foram incluídas nesta etapa.
- Continuar depois com filtros avançados salvos por obra e diagnósticos da biblioteca (lacunas, capas/fontes ausentes e duplicatas), sem repetir o que já existe.

## 29. Inspeção da obra de destino e retorno à busca de migração (17/12/2026; CI aprovado)

### Fluxo implementado no Moku
- Os resultados da busca de migração agora apresentam duas ações independentes: **Show entry** e **Migrate**. A inspeção não seleciona a correspondência para migração nem inicia qualquer alteração na biblioteca.
- **Show entry** abre a rota normal de detalhes do destino, usando o ID interno e a fonte/ID externo do resultado. A página carrega os metadados e a lista de capítulos da fonte; o usuário pode abrir um capítulo pelo leitor existente.
- Na ficha do destino aparece um aviso com a ação **Back to migration search**. Se o usuário abrir o leitor, o retorno normal do leitor leva primeiro de volta à ficha; de lá, o aviso retorna à busca original.
- Antes da navegação, o Moku mantém uma sessão transitória em `seriesState.migrationSession`, com a obra de origem/destino, modo (troca ou adição de fonte), consulta, resultados já carregados, erros por fonte, filtro de idioma, extensão selecionada e offset vertical da lista.
- Ao voltar à rota original, o modal é reaberto somente depois que a obra de origem terminou de carregar. A consulta, os resultados e a posição de scroll são restaurados. O usuário pode então clicar em **Migrate**, que continua exigindo a etapa de confirmação existente.
- A mesma navegação e restauração atende tanto a migração/troca de fonte quanto ao modo de adicionar uma fonte. Fechar o modal, iniciar uma nova ação ou concluir a migração limpa a sessão transitória.
- Os botões das ações permanecem desativados enquanto a busca entre fontes ainda está em andamento, para não interromper buscas pendentes e perder resultados que ainda não chegaram.
- A interface recebeu textos em inglês em `src/lib/i18n/locales/en.json`. Não houve alteração no Tsunagu nem nos dados locais.

### Arquivos alterados
- `src/lib/state/series.svelte.ts` — tipo e armazenamento temporário da sessão de retorno; limpeza no reset do estado.
- `src/lib/components/shared/manga/MigrateModal.svelte` — ações separadas, navegação para a ficha e captura/restauração do estado de pesquisa.
- `src/lib/components/series/SeriesDetail.svelte` — aviso de retorno, fechamento do modal durante a navegação e reabertura ao voltar.
- `src/lib/i18n/locales/en.json` — rótulos para inspeção e retorno.

### Commit e validação
- Moku: `c771d7064dc5087f2f491d342b69dae251d4f35e` — `feat(migration): separate entry inspection from migration`.
- Moku CI #49975195602: **success**. Passaram diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Nenhuma alteração funcional foi feita no Tsunagu; o documento de contexto foi atualizado nos dois forks e permanece byte a byte idêntico.
- Não foi gerado instalador nem feita validação manual no Windows nesta etapa. O retorno visual e a leitura de um capítulo ainda precisam de teste no Moku Test/Windows.

### Limites que continuam pendentes
- A restauração da pesquisa global/normal após abrir uma obra continua separada e ainda não foi implementada nesta etapa.
- A busca de migração atual consulta a primeira página de cada fonte; esta mudança preserva os resultados que já foram carregados, não introduz paginação ou novas páginas.
- A validação manual deve confirmar o comportamento de navegação, retorno pelo leitor, restauração do scroll e aparência dos dois botões em larguras menores.

## 30. Restauração da pesquisa global por palavra-chave após abrir uma ficha completa (17/12/2026; CI aprovado)

### Auditoria
- Abrir apenas a prévia rápida de uma obra mantém `Search.svelte` e `KeywordTab.svelte` montados, portanto não apagava a busca.
- Porém, ao abrir a ficha completa ou o leitor a partir da prévia, a navegação trocava a rota e desmontava `KeywordTab.svelte`. Ao voltar, o componente era criado novamente e refazia a pesquisa, perdendo as páginas já carregadas, o filtro de idiomas, a quantidade de cards expostos e o offset de scroll.
- Os filtros de fontes desativadas e a prioridade de idiomas já são configurações persistentes e não precisaram de outro mecanismo.

### Implementação no Moku
- Novo helper `src/lib/components/browse/lib/keywordSearchSession.ts` mantém um único snapshot transitório em memória, identificado pela consulta normalizada. Não grava estado de navegação em disco, configurações ou histórico.
- Antes de a aba ser desmontada, guarda os resultados separados por fonte, cada página carregada, estado de continuação (`hasMore`), erros, idiomas selecionados, estado aberto/fechado do painel avançado, limite progressivo de cards renderizados e offset de scroll.
- Ao voltar à mesma consulta, o componente reutiliza esses resultados em vez de refazer todas as pesquisas. Apenas as fontes cuja consulta de primeira página ainda estava em andamento são retomadas; resultados completos e páginas já carregadas não são descartados.
- O scroll só é restaurado depois que a lista voltou a ter altura suficiente e as pesquisas interrompidas terminaram, evitando que o navegador limite a posição por falta temporária de conteúdo.
- Snapshots de consulta vazia, consulta diferente e texto que ainda estava no debounce são descartados. Uma consulta nova não herda resultados de outra.
- A lógica se limita à aba global Keyword. Popular, Tag, Source e a pesquisa individual dentro da página de uma extensão não foram incluídas nesta alteração.

### Arquivos e testes
- `src/lib/components/browse/lib/keywordSearchSession.ts` — modelo, snapshot defensivo, validação da consulta e limpeza.
- `src/lib/components/browse/lib/keywordSearchSession.test.ts` — quatro testes para restauração de páginas/filtros/scroll, cópia defensiva, consulta divergente e consulta vazia/parcial.
- `src/lib/components/browse/KeywordTab.svelte` — captura no desmonte, retomada apenas das fontes incompletas e restauração da lista.

### Commit e validação
- Moku: `6d521740d5a6cd70631524dfea9ed6962e7c7ac2` — `feat(search): restore global keyword results after entry navigation`.
- Moku CI #49976027784: **success**. Passaram diagnóstico Svelte/TypeScript, verificação de traduções, testes unitários e build frontend de produção.
- Nenhum código funcional do Tsunagu foi alterado nesta etapa. Os documentos de contexto foram sincronizados nos dois forks e devem permanecer byte a byte idênticos.
- A validação manual da navegação e do scroll no Moku Test/Windows continua pendente.

### Limitações e próxima etapa
- O snapshot é intencionalmente temporário e em memória; não sobrevive ao fechamento completo do aplicativo.
- Se o usuário sair durante o debounce de uma consulta recém-digitada, o snapshot anterior é descartado em vez de restaurar uma consulta que ainda não foi enviada.
- Pesquisa Popular, Tag, Source e busca individual da página de uma fonte precisam de auditoria própria antes de receber restauração equivalente.
- Filtros avançados e preferências de ordenação salvos por obra foram implementados na seção 31. Próximas prioridades aprovadas: detector e diagnósticos de lacunas/inventário da biblioteca e detector de obras duplicadas. Auditar as estruturas existentes antes de adicionar novos componentes.

## 31. Filtros avançados e ordenação salvos por obra (17/12/2026; CI aprovado)

### Auditoria do estado anterior
- Os filtros Prefer/Block por scanlator, com opção Enforce, já eram persistidos em `mangaPrefs[mediaId]`; foram preservados.
- A ordenação por ordem da fonte/número de capítulo/data de upload e a direção ainda vinham de `settings.chapterSortMode` e `settings.chapterSortDir`, compartilhadas entre todas as obras.
- A lista de capítulos ainda não oferecia filtros diretos por leitura, download e favoritos. Os favoritos, por sua vez, são guardados em uma lista separada de bookmarks, não no campo `Chapter.bookmarked` recebido da fonte.

### Implementação no Moku
- Cada obra pode agora sobrescrever o modo e a direção de ordenação em suas próprias preferências. Até o usuário alterar essas opções, a obra continua herdando o padrão global atual; assim, títulos já existentes não perdem seu comportamento.
- Novo painel **Chapter filters** na barra da lista, com três filtros combináveis por AND:
  - Reading status: All / Read only / Unread only.
  - Download status: All / Downloaded only / Not downloaded.
  - Bookmark status: All / Bookmarked only / Not bookmarked.
- Os três estados e a ordenação são persistidos em `mangaPrefs[mediaId]`, sem alterar os filtros nem a ordenação de outras obras. O clear do painel restaura os três filtros de status para All.
- O estado de bookmark é hidratado a partir da lista de bookmarks da obra, incluindo qualquer página marcada do capítulo; isso evita depender de um campo da fonte que não representa os favoritos locais.
- A lista virtualizada mostra uma mensagem de estado vazio quando uma combinação de filtros não encontra capítulos. O progresso, os totais gerais e a lista de capítulos usada pelo leitor continuam baseados no inventário completo, sem serem reduzidos pelos filtros visuais.
- A alteração é somente frontend do Moku; não foi necessária mudança no backend Tsunagu nem migração do formato de dados existente. Os campos novos são opcionais, e títulos sem preferência explícita continuam usando a configuração global.

### Arquivos alterados
- `src/lib/types/settings.ts` — tipos de preferências opcionais por obra para sort e status.
- `src/lib/state/series.svelte.ts` — aplica sort salvo da obra com fallback global e calcula o estado local de bookmark nos itens de lista.
- `src/lib/core/chapterFilters.ts` — filtro puro e combinação AND dos três estados.
- `src/lib/core/chapterFilters.test.ts` — cinco testes para valores padrão, leitura, download, bookmarks e combinação de filtros.
- `src/lib/components/series/SeriesDetail.svelte` — liga preferências, filtros e lista de capítulos.
- `src/lib/components/series/SeriesActions.svelte` — painel e controles por obra.
- `src/lib/components/series/ChapterList.svelte` — mensagem de lista vazia para filtros ativos.
- `src/lib/i18n/locales/en.json` — textos em inglês para o novo painel.

### Commit e validação
- Moku: `543bd43ae4ee1de1dea570c3e5df0eb86589b983` — `feat(chapters): add per-title saved status filters and sorting`.
- Moku CI #49976918074: **success**. Passaram diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Não houve alteração funcional no Tsunagu. Os documentos de contexto são sincronizados e permanecem byte a byte idênticos.
- A aparência e a persistência continuam precisando de teste manual no Moku Test/Windows; CI não substitui esse teste.

### Próxima etapa
- O painel de duplicatas, capas ausentes e fontes removidas foi implementado na seção 32. Próxima etapa: inventário de capítulos e detector de lacunas por obra, reutilizando a análise conservadora já aplicada às buscas. Não apagar, mesclar ou modificar obras automaticamente.

## 32. Painel de diagnósticos da biblioteca: duplicatas, capas e fontes removidas (17/12/2026; CI aprovado)

### Auditoria e reutilização do backend
- A análise do Tsunagu encontrou que o backend já possuía `duplicateSuggestions(limit)` e `dismissDuplicate(mediaId, otherMediaId)`, com comparação de nomes normalizados/nomes alternativos e correspondências pelo mesmo registro de metadados. Os pares de mesma origem de metadados são marcados como mais confiáveis; falsos positivos dispensados deixam de ser sugeridos.
- Não houve necessidade de implementar outra heurística de duplicatas no frontend nem alterar o backend Go do Tsunagu. A interface Moku reutiliza o endpoint existente e reconhece servidores antigos que ainda não oferecem essa consulta.

### Implementação no Moku
- Novo botão de diagnósticos na barra da biblioteca abre o painel **Library diagnostics**.
- Sugestões relacionadas são agrupadas em conjuntos conectados; cada relação continua exibindo sua própria confiança, distinguindo par ligado ao mesmo registro de metadados de par ligado por nome normalizado. Abrir qualquer título leva à ficha normal daquela obra.
- A ação **Not duplicates** chama somente `dismissDuplicate` para dispensar aquela relação. Não há ação de mesclar, excluir, substituir ou alterar capítulos. O painel deixa claro que a revisão é manual e não destrutiva.
- O painel identifica obras sem referência de capa em todas as três origens disponíveis ao Moku: capa da fonte, capa de metadados e sobreposição de capa salva nas preferências daquela obra. A verificação detecta referências ausentes; não tenta buscar imagens nem declarar que uma URL existente está acessível.
- Também sinaliza itens cujo campo `extensionRemovedAt` indica que a extensão usada como fonte original foi removida do servidor. O aviso não presume que todas as fontes alternativas estejam indisponíveis: direciona o usuário à ficha para inspecionar as fontes anexadas.
- O indicador `extensionRemovedAt` já vinha na consulta da biblioteca; foi transportado para o modelo frontend de `Manga`. Itens que são apenas downloads fora da biblioteca (`inLibrary=false`) não entram nos totais de problemas da biblioteca.
- Se o backend for uma versão antiga sem `duplicateSuggestions`, o painel apresenta um aviso de compatibilidade em vez de exibir falsamente uma lista vazia. O restante dos diagnósticos locais continua disponível.

### Arquivos alterados
- `src/lib/types/manga.ts` e `src/lib/core/manga.ts` — preservam `extensionRemovedAt` no modelo frontend.
- `src/lib/server-adapters/types.ts` e `src/lib/server-adapters/tsunagu/library.ts` — tipos e consulta compatível de sugestões de pares e uso da mutação já existente para dispensar falso positivo.
- `src/lib/core/libraryDiagnostics.ts` — agrupamento de pares conectados e checagem de referência de capa.
- `src/lib/core/libraryDiagnostics.test.ts` — três testes de agrupamento/confiança, pares inválidos/vazios e referências de capa.
- `src/lib/components/library/Library.svelte`, `LibraryToolbar.svelte` e novo `LibraryDiagnostics.svelte` — abertura do painel, resumo e revisão das seções.
- `src/lib/i18n/locales/en.json` — textos em inglês do painel.

### Commit e validação
- Moku: `f23c054de63b14727fcda2a275c91ff944e1a274` — `feat(library): add duplicate and integrity diagnostics`.
- Moku CI #49978342213: **success**. Diagnóstico Svelte/TypeScript, verificação de traduções, testes unitários e build frontend de produção passaram.
- Tsunagu: nenhum código funcional alterado nesta etapa; o endpoint e a mutação utilizados já existiam no backend.
- Validação visual e funcional manual no Moku Test/Windows ainda pendente.

### Limitações e próxima etapa
- O backend limita a consulta de sugestões ao número solicitado (100 nesta interface). O painel mostra os pares retornados, não afirma que a lista esteja completa se a biblioteca exceder o limite.
- A checagem de capas só identifica ausência de referência; não faz HEAD/GET das imagens para detectar links quebrados ou arquivos locais ilegíveis.
- Fontes removidas são sinalizadas a partir de `extensionRemovedAt`; a disponibilidade de outras fontes anexadas é verificada manualmente na ficha, não inferida pelo painel.
- O detector conservador de lacunas por obra foi implementado e aprovado em CI na seção 33. Não há exclusão, mesclagem nem alteração automática da biblioteca.
- A verificação de fontes alternativas foi implementada na seção 34. Continuar com melhorias da migração em lote (busca em múltiplas fontes e seleção manual de correspondências) e busca em múltiplas fontes e seleção manual por obra na migração em lote implementadas na seção 35; permanecem pendentes a busca de páginas adicionais por fonte, cancelamento individual por obra e restauração de estado nas abas Tag/Source/Popular.

## 33. Detector conservador de capítulos ausentes na biblioteca (17/12/2026; CI aprovado)

### Fluxo implementado
- O painel **Library diagnostics** agora inclui a seção **Possible missing chapters**. A verificação só começa quando o usuário aciona **Scan chapter gaps**; abrir o painel não sincroniza automaticamente centenas de obras.
- O scanner seleciona títulos que pertencem à biblioteca, têm extensionId e sourceEntryId válidos e não estão marcados com a fonte original removida. Itens locais, downloads fora da biblioteca, IDs ausentes e fontes removidas são ignorados e contabilizados como ignorados.
- Cada título usa o inventário compartilhado loadChapterInventory e mangaInfo(..., true), portanto reaproveita o cache de 15 minutos e o limite global de três sincronizações concorrentes já usado pelas pesquisas. O scanner não cria outra implementação de análise numérica.
- O processamento usa até três workers, mostra progresso e resultados parciais, e o botão **Stop scan** impede que novos títulos sejam despachados. Até três consultas já iniciadas podem terminar. Fechar o painel invalida a execução e impede a fila local de continuar enviando novas obras.
- Só aparecem títulos com uma quantidade positiva e confiável de lacunas internas. Sequências sem lacunas não entram na lista; casos inconclusivos e falhas de carregamento são contabilizados separadamente, sem convertê-los em zero.
- Cada resultado mostra o título, a origem, o total quando disponível e o número confirmado de capítulos ausentes. **Open entry** abre a ficha comum para revisão.
- A análise continua usando chapterGaps.ts: números inteiros positivos são combinados entre scanlators, números repetidos são deduplicados, capítulos decimais/especiais são ignorados e lacunas só são inferidas entre números internos observados. Não se presume conteúdo antes do primeiro capítulo nem depois do último.
- A sincronização pode atualizar o inventário de capítulos recebido da fonte; a verificação não altera pertencimento à biblioteca, progresso de leitura, downloads, nem apaga/mescla obras ou capítulos. O rodapé do painel foi ajustado para explicar isso sem chamar a sincronização de totalmente somente leitura.

### Arquivos e testes
- src/lib/core/libraryDiagnostics.ts — seleção de títulos escaneáveis e criação de resultados apenas para lacunas confirmadas.
- src/lib/core/libraryDiagnostics.test.ts — três testes adicionais cobrem fontes/IDs indisponíveis, títulos fora da biblioteca, exclusão de fontes removidas, omissão de resultados zero/inconclusivos e totais não disponíveis.
- src/lib/components/library/LibraryDiagnostics.svelte — ação explícita, progresso, cancelamento, resultados, estados desconhecidos/falhos e abertura da ficha.
- src/lib/i18n/locales/en.json — textos do scanner e explicação dos efeitos da sincronização. O arquivo legado zh-CN não foi alterado.
- Nenhum código funcional do backend Tsunagu precisou ser alterado.

### Commits e validação
- Moku: 41b2d08feefe92fb2c46cb047dfafba03a1e2660 — feat(library): scan confirmed missing chapter gaps.
- Moku CI #49980590216: **success**. Passaram diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Moku: 5376f5dfa6f35c9ac224cb2929c07e8ee471aee3 — ajuste da descrição geral do rodapé para distinguir sincronização de inventário das verificações que não alteram progresso ou pertencimento.
- Moku CI #49980856337: **success**. Passaram novamente diagnóstico, checagem de traduções, testes unitários e build frontend.
- Tsunagu: nenhum código funcional alterado. Os documentos de continuidade foram atualizados nos dois forks e devem continuar byte a byte idênticos.
- Nenhum instalador foi gerado nem dados originais do Suwayomi foram acessados ou modificados.

### Limites e validação pendente
- No commit original desta etapa, a seleção verificava somente a fonte original; a extensão para fontes alternativas anexadas foi adicionada na seção 34.
- O detector identifica apenas lacunas internas em sequências inteiras confiáveis; especiais e decimais não são contados como lacunas.
- A validação visual e funcional manual ainda precisa conferir uma fonte real com sequência contínua, outra com lacunas confirmadas, uma numeração especial/decimal e um título cuja fonte original esteja removida, mas tenha uma fonte alternativa instalada.

## 34. Fallback para fontes alternativas no detector de lacunas da biblioteca (17/12/2026; CI aprovado)

### Auditoria e escolha técnica
- O backend Tsunagu já expõe `media.sources` via schema `sources.graphqls`, incluindo `kind`, `packageName`, `externalId`, `priority`, `available`, `active` e `extensionRemovedAt`. Não foi necessário alterar código Go nem adicionar endpoint.
- A consulta paginada normal da biblioteca não inclui essas fontes, então o Moku agora faz uma consulta seletiva `media { sources { ... } }` apenas quando a fonte primária não pôde ser usada. Isso evita carregar todos os capítulos e o histórico completo da obra só para descobrir as fontes anexadas.
- A consulta tem compatibilidade própria por servidor: se `media.sources` não existir na versão conectada do Tsunagu, o painel contabiliza a limitação e não assume que a obra não possui alternativas.

### Fluxo implementado no Moku
- O scanner continua priorizando a fonte original. Se não houver um identificador primário utilizável, se a origem estiver marcada como removida ou se a resolução falhar, ele consulta as fontes anexadas àquela obra.
- Somente fontes `kind=extension` com `available=true` e `packageName`/`externalId` válidos são elegíveis. A ordem usa a prioridade configurada pelo Tsunagu. Fontes locais, extensões não instaladas e fontes já indisponíveis não são consultadas.
- Se a tentativa primária falhar, a fonte ativa que acabou de falhar é excluída da lista de fallback; os demais destinos instalados são tentados em ordem, usando `packageName` como identificador estável aceito pelo resolver `resolveMedia`.
- Cada inventário alternativo precisa resolver de volta ao mesmo ID interno da obra da biblioteca. Se o ID for diferente, a consulta é tratada como falha e nenhuma lacuna é atribuída ao título errado.
- O resultado identifica quando a contagem veio de uma fonte alternativa e mostra o nome dessa fonte. Se mais de uma alternativa estiver instalada, cada inventário pode produzir seu próprio resultado, distinguido por chave estável de fonte.
- Progresso continua contado por título da biblioteca; os totais também informam quantos inventários alternativos foram consultados, quantas fontes não puderam ser avaliadas, quantas falharam e quantos títulos não tinham uma fonte elegível.
- O limite global de três consultas simultâneas continua compartilhado pelo inventário em cache. Cancelamento e fechamento impedem que novas obras/fontes sejam despachadas; requisições já iniciadas podem terminar.
- O campo `available` é a autoridade para disponibilidade. Uma data antiga em `extensionRemovedAt` não bloqueia uma fonte que o próprio Tsunagu já sinaliza como instalada/disponível novamente.

### Arquivos e testes
- `src/lib/server-adapters/tsunagu/library.ts` — novo `mediaSources(mediaId)`, consulta enxuta e compatibilidade específica por servidor.
- `src/lib/core/libraryDiagnostics.ts` — criação e ordenação de destinos alternativos, deduplicação por pacote/ID externo e distinção entre resultado primário e alternativo.
- `src/lib/core/libraryDiagnostics.test.ts` — testes de prioridade, fontes locais/indisponíveis, fontes reinstaladas, exclusão da origem ativa que falhou e deduplicação.
- `src/lib/components/library/LibraryDiagnostics.svelte` — fallback por título, validação de identidade da obra, progresso e mensagens de compatibilidade.
- `src/lib/i18n/locales/en.json` — textos de fontes alternativas e de servidores Tsunagu antigos. O locale legado `zh-CN` não foi alterado.
- Tsunagu não recebeu alteração funcional; o Moku usa a API GraphQL existente em `sources.graphqls`.

### Commits e validação
- Moku: `fcb07158e95debf0a588f4588b8803126e0fa47b` — implementação inicial do fallback.
- Moku: `a7f14405e810a0530a0f7d15677387cbe0ee4008` — correção dos testes e separação da compatibilidade da consulta seletiva de fontes.
- Moku CI #49982529666: **success**. Diagnóstico Svelte/TypeScript, checagem de traduções, todos os 90 testes unitários e build frontend de produção passaram.
- Nenhum instalador foi gerado, nenhuma base ou backup original do Suwayomi foi acessado e nenhuma obra foi mesclada ou modificada pelo scanner.

### Limites e próxima etapa
- A verificação de fallback só acontece quando a origem primária não pode ser consultada. Se a origem primária responde normalmente, o scanner não consulta todos os demais catálogos em paralelo; isso evita multiplicar a carga e apresentar resultados duplicados de cada fonte para toda a biblioteca.
- A validação manual ainda precisa cobrir uma obra com origem original removida e duas fontes alternativas instaladas, confirmando prioridade, identidade e resultados separados.
- Próxima prioridade aprovada: melhorar a migração em lote para pesquisar em múltiplas fontes e permitir escolha manual de correspondências alternativas por obra. A auditoria inicial está registrada na continuação do trabalho; não presumir que o `setEntryMatch` existente já é uma interface utilizável.

## 35. Migração em lote: pesquisa em múltiplas fontes e escolha manual por obra (17/12/2026; CI aprovado)

### Auditoria
- O modal antigo permitia escolher somente uma extensão de destino por execução. A pesquisa de cada obra era serial, consultava apenas a primeira página e aceitava automaticamente o primeiro resultado com similaridade maior que 30%.
- O helper `setEntryMatch` existia, mas não havia interface que guardasse e exibisse as alternativas encontradas; o início da migração também enviava o mesmo `toExtensionId` para todos os títulos.
- O backend já aceita `toExtensionId` em cada `MigrationItemInput`, e a execução de trabalho no servidor já oferecia progresso agregado, polling, cancelamento do lote e recuperação de trabalho ativo. Não foi necessária alteração no Tsunagu.

### Implementação no Moku
- O seletor inicial agora permite escolher uma ou várias extensões de destino. A lista mostra cada extensão separadamente, inclusive extensões que têm nome igual mas IDs/idiomas diferentes. O filtro de idioma continua disponível e a ação de selecionar/limpar as fontes visíveis respeita o filtro atual.
- O usuário inicia a pesquisa depois de selecionar os destinos. O Moku pesquisa cada obra em cada fonte selecionada, com até quatro tarefas simultâneas. Cada combinação obra/fonte consulta até três páginas sequenciais, encerrando antes quando `hasNextPage=false`; o limite evita buscas sem fim e mantém uma concorrência global previsível. Requisições são canceladas ao sair/trocar o contexto, e respostas atrasadas de uma execução anterior não alteram a interface.
- Resultados de todas as páginas são mesclados por obra. Resultados da mesma extensão e mesmo ID externo são deduplicados, mas uma mesma obra encontrada em fontes diferentes continua sendo uma alternativa separada. Por fonte, são retidos até seis candidatos, com limite combinado de 24 alternativas por obra para manter a revisão utilizável.
- A melhor correspondência continua sendo pré-selecionada somente quando supera a similaridade conservadora de 30%. A função agora determina a maior similaridade independentemente da ordem original dos candidatos.
- Cada obra mostra sua correspondência atual, a fonte de destino e sua similaridade. O usuário pode abrir **Choose match / Change match** para ver as alternativas retidas e selecionar manualmente outra fonte/obra. Opções abaixo do limite também podem ser escolhidas manualmente. O botão de exclusão permanece disponível.
- Ao iniciar, cada item envia seu próprio `toExtensionId` e `toExternalId`. Isso permite que títulos diferentes do mesmo lote sejam migrados para extensões diferentes. A migração sequencial de compatibilidade também respeita o destino individual.
- A reabertura de um trabalho ativo reconstrói a lista de fontes de destino a partir de `MigrationItem.toExtensionId`; o polling e a retomada foram preservados. A interface também oferece cancelamento de um único título durante o lote: itens pendentes são marcados como `SKIPPED`, e o contexto individual de um item em execução é cancelado sem cancelar os demais. O botão de cancelamento global continua disponível para interromper o lote inteiro.
- O helper `sourceMigrationCandidates.ts` isolou a mesclagem, deduplicação, limite de alternativas e seleção automática para testes puros.

### Arquivos e testes
- `src/lib/components/extensions/panels/SourceMigrateModal.svelte` — seletor de várias fontes, busca com concorrência limitada, progresso total, candidatos separados por obra, seleção manual e destino individual por item.
- `src/lib/components/extensions/lib/sourceMigrationCandidates.ts` — mesclagem/deduplicação de alternativas e seleção da melhor similaridade acima do limite.
- `src/lib/components/extensions/lib/sourceMigrationCandidates.test.ts` — seis testes para IDs externos iguais em fontes diferentes, duplicação dentro da mesma fonte, diversidade/limites, seleção automática e limites de paginação.
- `src/lib/i18n/locales/en.json` — rótulos e mensagens para seleção múltipla, busca cruzada e seleção manual. `zh-CN` legado não foi alterado.
- A pesquisa multi-fonte e a escolha por título foram implementadas no Moku sobre a API de migração já existente. O cancelamento individual precisou de uma extensão funcional no Tsunagu, registrada abaixo.

### Commits e validação
- Moku: `5290fcacb98dab26b485a2a855b5c7e1568cdc3c` — implementação da busca multi-fonte e alternativas manuais.
- Moku: `6d40791b0f08857361d942e890b94422e4ffa691` — seleção automática corrigida para buscar a maior similaridade mesmo quando a entrada não está ordenada.
- Moku CI #49983449368: **success**. Diagnóstico Svelte/TypeScript, checagem de traduções, 94 testes unitários e build frontend de produção passaram para a busca multi-fonte e a seleção manual.
- Moku: `d8ab7f667a70d780ca79ed0d7b6ecdc266a31c67` — `feat(migration): expose per-title cancellation in batch progress`.
- Tsunagu: `864e18f38a1bf163c9519adf57f4ee372ea71ee6` — `feat(migration): allow cancelling individual batch items`; a mutação GraphQL aceita `mediaID` opcional e o backend cancela somente o contexto do título solicitado.
- Tsunagu CI #49984230075: **success**. Os jobs sandbox e backend passaram; no backend passaram build/vet/test e cross-compile, incluindo os dois novos testes de cancelamento individual.
- O primeiro CI #49983172427 falhou em um teste novo porque a função de escolha automática pressupunha uma lista já ordenada. O helper foi corrigido no commit seguinte; o CI final passou completamente.
- Nenhum instalador foi gerado, e nenhum dado original do Suwayomi foi acessado ou alterado.

### Limites que permanecem
- A pesquisa foi ampliada para até três páginas por fonte na seção 36. Não é uma busca exaustiva por todas as páginas da extensão.
- O trabalho do servidor já pode ser retomado, mas o estado visual de seleção manual/candidatos não é persistido depois que o trabalho foi iniciado ou que o modal é fechado; durante a execução a interface mostra progresso e estados por obra.
- A validação manual no Moku Test/Windows ainda precisa conferir o seletor multi-fonte, a escolha manual e um lote real com destinos diferentes por obra.
- A pesquisa paginada e o cancelamento individual foram implementados nas seções 36 e neste histórico. Próxima prioridade: preservar/reconstruir candidatos e escolhas manuais se a janela for fechada durante a revisão e, em seguida, auditar restauração de estado das abas Tag/Source/Popular.

## 36. Paginação limitada na pesquisa de migração em lote (17/12/2026; CI aprovado)

### Implementação
- A busca em lote deixou de consultar somente a primeira página. Cada tarefa de obra/fonte agora percorre até três páginas sequenciais da API de busca; encerra antes se a fonte responder `hasNextPage=false`.
- O limite é deliberado: não varre catálogos inteiros nem deixa uma fonte lenta monopolizar a interface. Continuam existindo no máximo quatro tarefas obra/fonte simultâneas; dentro de cada tarefa, as páginas são buscadas sequencialmente.
- Candidatos da página seguinte são mesclados com os anteriores, deduplicados pela identidade fonte + ID externo e novamente limitados a seis por fonte e 24 por obra. Um candidato com similaridade maior encontrado em uma página posterior pode substituir a seleção automática anterior.
- O progresso continua sendo contado por combinação obra/fonte, não pelo número variável de páginas. Erros em uma página posterior não descartam as alternativas já obtidas em páginas anteriores daquela tarefa.
- O helper `shouldFetchNextSourceMigrationPage` centraliza o limite e os critérios de continuação; a pesquisa respeita o cancelamento da execução e ignora respostas atrasadas.

### Arquivos e testes
- `src/lib/components/extensions/lib/sourceMigrationCandidates.ts` — limite padrão de três páginas e decisão de continuar a paginação.
- `src/lib/components/extensions/lib/sourceMigrationCandidates.test.ts` — dois testes adicionais cobrem a interrupção no limite, ausência de página seguinte, valores inválidos e limites explícitos.
- `src/lib/components/extensions/panels/SourceMigrateModal.svelte` — busca sequencial de até três páginas por tarefa, mesclagem das alternativas e cancelamento do contexto de busca.
- Nenhum código funcional adicional do Tsunagu foi necessário para a paginação; o endpoint já aceita o parâmetro `page` e devolve `hasNextPage`.

### Commit e validação
- Moku: `4f059c6d892a98fd73c0de52c447928346ef4446` — `feat(migration): search additional pages per destination source`.
- Moku CI #49984804350: **success**. Passaram diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Tsunagu: nenhuma alteração funcional nesta etapa de paginação. A alteração do cancelamento individual em `864e18f38a1bf163c9519adf57f4ee372ea71ee6` foi validada separadamente pelo CI #49984230075.
- Nenhum instalador foi gerado e nenhum dado original do Suwayomi foi tocado.

### Limites e próxima etapa
- A busca para em três páginas por fonte. Uma obra que só apareça mais adiante ainda pode não surgir nas alternativas; esse limite protege tempo e carga das extensões.
- O progresso visual mostra tarefas obra/fonte concluídas; não expõe um contador de páginas individual por tarefa.
- A escolha manual e a lista de candidatos ainda não são persistidas quando a revisão é fechada ou o aplicativo é encerrado. A próxima melhoria é preservar esse rascunho de revisão, inclusive fontes selecionadas e opções por obra, sem restaurar seleções inválidas de extensões removidas.
- Depois, continuar a restauração de estado das abas Tag/Source/Popular, separada da busca Keyword que já tem snapshot.

## 37. Restauração das abas Tag e Source após abrir uma ficha (17/12/2026; CI aprovado)

### Auditoria
- `Search.svelte` desmonta `TagTab` e `SourceTab` ao sair da rota `/browse`; ao retornar da ficha de uma obra, filtros, inventários carregados e scroll eram perdidos. O estado de Keyword já possuía snapshot separado na seção 30.
- A busca Tag usa uma lista combinada de resultados das fontes e do cache local, filtros AND/OR por tags/status, paginação em passagens de duas páginas e uma área de resultados virtualmente rolável. A busca Source depende de fonte selecionada, tipo Popular/Latest/Search, consulta digitada e enviada, filtros nativos, resultados/páginas e scroll em mais de um painel.

### Implementação
- Novo helper em `src/lib/components/browse/lib/searchTabSessions.ts` mantém snapshots transitórios em memória separados para Tag e Source, com cópia defensiva de arrays, resultados e filtros aninhados.
- Tag preserva tags/status ativos, modo AND/OR, texto de filtragem da lista de gêneros, resultados já agregados, página atual, `hasMore`, erros de fonte, falhas de metadados, resultados não verificados e posições de scroll da lista de filtros e dos cards.
- Quando a página é desmontada durante a primeira busca, o snapshot guarda que havia uma busca incompleta e a aba repete a primeira passagem ao retornar. Quando o usuário estava carregando mais, retoma a mesma passagem de página em modo append, mantendo os resultados já carregados e usando a deduplicação existente.
- O painel Tag espera a lista de extensões estar disponível antes de decidir restaurar/retomar a pesquisa. A restauração do scroll da grade aguarda o cache local estar pronto e a consulta da aba terminar, evitando que o navegador limite prematuramente o offset.
- Source preserva a fonte selecionada, idioma, resultados, modo Popular/Latest/Search, consulta digitada/enviada, página atual, existência de próximas páginas, erros, definições e valores dos filtros nativos, estado aberto do painel de filtros, campos de salvar/renomear pesquisa e posições de scroll da lista de fontes, resultados e painel de filtros.
- Ao retornar, a fonte salva é reconciliada pelo ID com as extensões atualmente instaladas. Se a fonte não existir mais, o snapshot é descartado. Se a URL contém explicitamente um ID de fonte, o snapshot precisa corresponder a essa fonte e à consulta pré-selecionada; quando o usuário entrou na aba Source manualmente sem ID explícito, um parâmetro `q` residual de Keyword não invalida o snapshot.
- Se uma busca de Source estava carregando mais resultados, a página seguinte ao último número concluído é retomada como append; se a primeira página estava em andamento, ela é refeita. Chamadas de filtro de fonte ainda pendentes são retomadas separadamente.
- Consultas já concluídas retornam do snapshot sem novas chamadas de busca. Os históricos de pesquisa, pesquisas salvas, fontes desativadas e preferências de idioma continuam usando as configurações existentes.
- Os snapshots são temporários em memória; não modificam settings, backend, histórico global, nem dados da biblioteca.

### Arquivos e testes
- `src/lib/components/browse/lib/searchTabSessions.ts` — tipos, save/read/clear para snapshots Tag e Source e validação de URL/fonte.
- `src/lib/components/browse/lib/searchTabSessions.test.ts` — cinco testes para filtros/páginas/scroll, cópia defensiva, consulta de URL divergente e identificação de fonte.
- `src/lib/components/browse/TagTab.svelte` — hidratação, retoma de página interrompida e restauração do scroll.
- `src/lib/components/browse/SourceTab.svelte` — reconciliação da extensão, restauração de filtros/páginas/resultados, retomada e scroll.
- Nenhum código funcional do Tsunagu foi alterado; nenhum texto de locale foi necessário.

### Commits e validação
- Moku: `1ae079e0fab0c2876f4d993a9bedd983596a4525` — implementação inicial dos snapshots de Tag e Source.
- Moku CI #49985748197: **success**. Diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção passaram.
- Moku: `8e7026d13bbf3e34ce8ca21960fd1d2775836325` — ajuste para não comparar um `q` residual quando a aba Source é aberta manualmente sem `source` explícito.
- Moku CI #49986055553: **success**. As mesmas quatro etapas passaram novamente.
- Nenhum instalador foi gerado, nenhum dado original do Suwayomi foi acessado ou modificado e não houve alteração funcional no Tsunagu.

### Limites e próxima etapa
- A aba Keyword com consulta textual, Tag, Source e Popular agora possuem snapshots transitórios separados. A restauração de Popular está documentada na seção 38.
- Os snapshots são efêmeros e não sobrevivem ao encerramento completo do aplicativo. Se o usuário mudar de extensão, aba/filtro ou consulta na URL, estados incompatíveis não devem ser aplicados.
- A validação manual no Moku Test/Windows ainda deve confirmar retorno visual nas abas Tag e Source, inclusive com uma página adicional interrompida, e no modo Popular com shuffle e paginação interrompida.

## 38. Restauração do modo Popular após abrir uma ficha (17/12/2026; CI aprovado)

### Estado preservado
- O modo Popular usa dois componentes: `Search.svelte` contém os resultados intercalados, a fila de extensões, o cursor de lotes e os cursores de próxima página por fonte; `KeywordTab.svelte` contém o número de cards renderizados, ordem embaralhada e scroll da grade.
- O snapshot do container guarda resultados brutos já aceitos, a ordem da fila de fontes, `sourceCursor`, o próximo número de página por extensão e o estado de esgotamento/resumo da busca. A identidade de resultados e títulos já carregados é reconstruída ao retomar.
- O snapshot da apresentação guarda `renderCount`, se a lista está embaralhada, a sequência de IDs embaralhados e o offset de scroll. Se um ID não existir mais na lista restaurada, o helper de reconciliação existente ajusta a ordem sem descartar resultados novos.
- Ambos os snapshots são mantidos em memória por helpers separados em `searchTabSessions.ts`; abrir uma obra e voltar pela navegação do aplicativo não depende de armazenamento persistente nem modifica o histórico.

### Interrupção no meio de uma rodada
- Cada chamada `popular_fanOut` registra o cursor do lote e um checkpoint dos próximos números de página por fonte antes de disparar consultas concorrentes.
- Se a navegação desmontar `Search.svelte` antes que o lote seja concluído, o snapshot salva o checkpoint anterior à rodada. Ao voltar, as requisições daquele lote são refeitas e resultados já presentes em `popular_raw` são deduplicados por ID e título normalizado; assim uma página parcialmente recebida não avança o cursor e não faz conteúdo desaparecer.
- Se a rodada já foi concluída, os cursores avançados são preservados e o carregamento retoma da próxima faixa de fontes. O estado de esgotamento e o limite global de 3.000 resultados também são mantidos.
- O snapshot só é reaproveitado se a lista ordenada de IDs das extensões disponíveis for a mesma. Se a composição/ordem do conjunto de fontes mudou, o Moku descarta cursores incompatíveis e reinicia a consulta Popular.

### Arquivos e testes
- `src/lib/components/browse/lib/searchTabSessions.ts` — snapshots distintos de resultados Popular e estado visual Popular.
- `src/lib/components/browse/lib/searchTabSessions.test.ts` — três testes adicionais para cursores por fonte e retomada, cópias defensivas, shuffle, renderCount e scroll.
- `src/lib/components/browse/Search.svelte` — captura de cursores/resultado antes do abort e restauração da fila e do carregamento.
- `src/lib/components/browse/KeywordTab.svelte` — restauração de shuffle, limite de cards e scroll da grade.
- Não houve alteração funcional no Tsunagu, no backend de busca, nem nos dados da biblioteca.

### Commit e validação
- Moku: `86e930a9c82a4d35383b12417ae01e53810216d8` — implementação inicial do snapshot Popular.
- Moku: `9eb3df4188eddc4dcb960d08282ca4d6fb7cf950` — removida declaração duplicada no helper antes da validação final.
- Moku CI #49986879889: **success**. Diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção passaram.
- Nenhum instalador foi gerado, nenhum dado original do Suwayomi foi acessado ou alterado e nenhum código funcional do Tsunagu precisou ser modificado.

### Limites e próxima etapa
- O snapshot é temporário em memória e não sobrevive ao fechamento completo do aplicativo. Não persiste cache de capas ou cache local de metadados do Search; esses dados são reconstruídos pelos mecanismos existentes.
- Se a lista de fontes instaladas ou sua ordem mudar entre a saída e o retorno, o Moku reinicia Popular em vez de aplicar cursores antigos ao conjunto novo.
- A validação manual no Moku Test/Windows ainda deve conferir ordem embaralhada, rolagem profunda, retomada com um lote interrompido e retorno com fontes inalteradas.
- A preservação do rascunho da revisão de migração em lote foi implementada e validada na seção 39. A próxima etapa é a validação manual no Moku Test/Windows, especialmente fechar/reabrir durante a pesquisa, confirmar a manutenção de candidatos e correspondências manuais e repetir o fluxo depois de desinstalar uma fonte selecionada.

## 39. Rascunho de revisão da migração em lote preservado ao fechar/reabrir o modal (17/12/2026; CI aprovado)

### Estado preservado
- O componente pai `ExtensionLibrary.svelte` agora mantém um snapshot temporário do modal `SourceMigrateModal.svelte`. Fechar a janela, clicar fora ou usar Escape não descarta a revisão: o modal pode ser aberto novamente para o mesmo grupo de origem e a mesma lista de obras.
- O rascunho contém o conjunto de IDs das obras, etapa atual (seleção de destinos ou revisão), extensões de destino selecionadas, filtro de idioma, candidatos encontrados por obra, opção manual selecionada, exclusões e checkpoints de tarefas obra/fonte já concluídas com sucesso.
- Durante a pesquisa, somente combinações obra/fonte que terminaram todas as páginas consultadas entram no checkpoint. Uma consulta interrompida ou que falhou será repetida ao reabrir; candidatos que já estavam no snapshot são mesclados com segurança e deduplicados pela identidade fonte + ID externo.
- As escolhas manuais são marcadas separadamente da correspondência automática. Ao retomar, a escolha manual é mantida se o candidato e a extensão ainda estiverem disponíveis; caso contrário, o Moku volta à melhor alternativa automática que permaneça válida.
- Obras excluídas da migração continuam excluídas ao reabrir. O filtro de idioma e os destinos escolhidos também são restaurados.

### Revalidação e limites de segurança
- O snapshot só é associado ao mesmo `sourceId` e ao mesmo conjunto exato de IDs de obras. Se a biblioteca tiver mudado ou outro grupo for aberto, o rascunho anterior é descartado em vez de aplicar escolhas a títulos diferentes.
- Ao reabrir, as extensões instaladas são consultadas novamente. Destinos que foram removidos deixam de ser selecionados; candidatos e checkpoints vinculados a essas extensões são descartados; uma escolha manual que dependia exclusivamente de uma extensão removida é limpa.
- As fontes/candidatos restantes são religados aos objetos atuais de extensão, e as combinações obra/fonte incompletas são pesquisadas novamente. A busca respeita o limite de três páginas por fonte e a concorrência atual de quatro tarefas simultâneas.
- O rascunho é mantido apenas em memória enquanto o painel pai `ExtensionLibrary` continuar montado. Não é gravado em disco, `localStorage`, configurações, banco Tsunagu ou no servidor; fechar o aplicativo ou sair da própria página da biblioteca ainda descarta o rascunho.
- Quando a migração começa, o rascunho é descartado e o estado de execução/retomada passa a ser controlado pelo trabalho do backend existente. Isso evita que um snapshot de revisão antigo seja reaplicado sobre uma migração já iniciada.

### Arquivos e testes
- `src/lib/components/extensions/lib/sourceMigrationDraft.ts` — identidade do rascunho, chaves seguras de tarefa e revalidação de destinos/candidatos instalados.
- `src/lib/components/extensions/lib/sourceMigrationDraft.test.ts` — quatro testes cobrem identidade do grupo, descarte de extensões removidas, invalidação de escolhas manuais e ausência de colisões nas chaves.
- `src/lib/components/extensions/ExtensionLibrary.svelte` — mantém o snapshot entre o fechamento e a reabertura do modal para o mesmo grupo.
- `src/lib/components/extensions/panels/SourceMigrateModal.svelte` — captura o rascunho, retoma as tarefas incompletas e preserva correspondências manuais/exclusões durante o fim das consultas.
- Nenhuma alteração funcional do backend Tsunagu foi necessária.

### Commits e validação
- Moku: `6541cd5a1b2b4b07ccc570f58e48ea401fba94c3` — `feat(migration): preserve batch review draft between modal opens`.
- O primeiro CI #49987919046 falhou no diagnóstico Svelte/TypeScript por falta da inicialização do cursor dos workers depois do filtro de tarefas concluídas. O erro foi corrigido no commit seguinte.
- Moku: `b7a5ab90a3c4c1fe82ad18335da2cb1b924d20d3` — `fix(migration): initialize task cursor when resuming draft`.
- Moku CI #49988110899: **success**. Passaram diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Tsunagu: nenhum código funcional alterado; os dois `PROJECT_CONTEXT.md` foram sincronizados e permanecem byte a byte idênticos.
- Nenhum instalador foi gerado e nenhum banco, backup ou cache original do Suwayomi foi acessado ou alterado.

### Validação manual pendente
- Fechar/reabrir durante uma busca em andamento e confirmar que só tarefas incompletas são repetidas.
- Escolher manualmente uma fonte alternativa, fechar/reabrir e confirmar que a mesma alternativa continua selecionada.
- Excluir uma obra, fechar/reabrir e confirmar que ela continua excluída.
- Remover uma extensão que estava selecionada e confirmar que os candidatos daquela extensão são descartados sem perder os demais.
- Confirmar que fechar o aplicativo ou sair da página da biblioteca descarta o snapshot, conforme o escopo desta implementação.

## 40. Proteção do fallback legado durante a migração em lote (17/12/2026; CI aprovado)

### Problema encontrado
- Na migração em lote, versões do Tsunagu que oferecem o job persistente permitem fechar/reabrir o modal: o servidor continua sendo a fonte de verdade e a interface pode se reconectar por `migrationJob()`.
- Em servidores antigos, sem suporte ao job em lote, o Moku usa o fallback `migrateHere()`, que migra títulos sequencialmente no frontend. O fechamento do modal desmontava esse fluxo, embora o progresso local não fosse retomável; `buildDraft()` também não salva um estado de migração em execução porque esse caso deveria pertencer ao backend.
- Assim, fechar por X, Escape ou clique no fundo podia deixar a migração legada sem acompanhamento visual.

### Correção implementada no Moku
- Foi criado o helper puro `canCloseSourceMigration(phase, serverRun)` em `sourceMigrationDraft.ts`.
- Durante `phase === "migrating"`, o modal só pode ser fechado quando `serverRun === true`, isto é, quando existe um job do backend que continua fora do componente e pode ser retomado.
- No fallback legado, o botão X fica desabilitado e o próprio handler `close()` bloqueia fechamento por X, Escape e clique no fundo até a execução terminar. Nas fases de seleção/revisão e após a conclusão, o fechamento continua disponível.
- Um teste unitário cobre o fallback legado, o job persistente do servidor e as fases em que o fechamento deve continuar permitido.
- Arquivos: `src/lib/components/extensions/lib/sourceMigrationDraft.ts`, `src/lib/components/extensions/lib/sourceMigrationDraft.test.ts` e `src/lib/components/extensions/panels/SourceMigrateModal.svelte`.

### Commits e validação
- Moku: `605fb537bf7cef4303cf182e2053f8eb3f4d11c0` — `fix(migration): keep legacy batch modal alive while running`.
- Moku GitHub Actions #49989034154: **success**. Passaram instalação de dependências, diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- A validação de referência imediatamente anterior, Moku #49988110899, também estava **success** para o commit que preservou o rascunho da revisão.
- Tsunagu: nenhum arquivo de código funcional foi alterado nesta etapa. Os jobs backend (`build / vet / test`, `cross-compile`) e sandbox (`gradle test`) de #49984230075 e #49984236807 permanecem **success** para o último commit funcional do Tsunagu (`864e18f38a1bf163c9519adf57f4ee372ea71ee6`).
- Nenhum instalador foi gerado. Nenhum backup, banco, cache ou biblioteca original do Suwayomi foi acessado ou modificado.

### Validação manual pendente e próxima tarefa
- No Moku Test/Windows, testar o fluxo com um Tsunagu atual: iniciar uma migração em lote com job no backend, fechar/reabrir o modal e verificar que o progresso continua e é reconectado.
- Testar também o fallback legado: durante a migração sequencial, X, Escape e clique no fundo não devem dispensar o modal; após concluir, o fechamento deve voltar a funcionar.
- Concluir os testes manuais da seção 39: fechar/reabrir durante a pesquisa, preservar correspondências manuais e obras excluídas, remover uma extensão de destino selecionada e verificar que só os candidatos/checkpoints dessa extensão são invalidados, e confirmar que sair da página/app descarta o rascunho transitório.
- Até esses testes serem realizados no ambiente Windows isolado, a validação visual/manual permanece **pendente**. A próxima tarefa prioritária é essa validação; não alterar nem testar a biblioteca original do Suwayomi.

## 41. Retomada da migração em lote depois de o job terminar com o modal fechado (17/12/2026; CI aprovado)

### Lacuna encontrada
- O Tsunagu expõe `migrationJob` como o job em execução ou o último job concluído desde que o servidor iniciou.
- O Moku só reconstruía a tela quando `job.running === true`. Se o usuário fechasse o modal durante a migração e o backend terminasse antes da reabertura, o estado final era ignorado, embora o job ainda estivesse disponível.
- A migração também carrega trabalho de frontend para transferir preferências e bookmarks: o Moku precisa dos IDs/números dos capítulos da origem para remapear bookmarks para os capítulos da nova fonte. Fechar o modal descartava essa referência junto com o componente.

### Implementação no Moku
- `ExtensionLibrary.svelte` agora mantém um contexto de retomada transitório enquanto a página da biblioteca permanece montada. O contexto é vinculado ao ID do job, ao ID da extensão de origem e ao conjunto exato de IDs das obras. Abrir outro grupo invalida a retomada anterior.
- Ao fechar o modal com job persistente, o Moku salva somente os dados mínimos necessários para transferir bookmarks: IDs e números dos capítulos das obras que tinham bookmarks. Não copia títulos completos, conteúdo, banco de dados nem dados da biblioteca.
- O contexto também registra quais IDs de obras já tiveram a transferência de preferências/bookmarks iniciada. Ao retomar, o Moku não dispara novamente essa transferência para os mesmos itens, evitando remapear duas vezes bookmarks quando a origem e o destino mantêm o mesmo ID da obra.
- Ao reabrir o mesmo grupo, o Moku consulta o job atual. Se ainda estiver em execução, reconecta e continua a atualização do progresso; se já estiver concluído e o ID coincidir com o contexto guardado, reconstrói a tela final sem emitir novamente o toast de conclusão.
- Jobs concluídos que não correspondem ao ID guardado não são apresentados como se pertencessem à coleção aberta. A restauração exige a mesma origem e o mesmo conjunto de obras.
- O estado continua em memória no componente pai. Fechar o aplicativo ou sair da própria página da biblioteca descarta o contexto; esta etapa cobre fechar/reabrir o modal enquanto o pai permanece montado.
- Um teste unitário adicional cobre a validação exata do grupo/origem, IDs ausentes/extras e referências de capítulos/títulos fora do conjunto permitido.

### Arquivos e commits
- `src/lib/components/extensions/lib/sourceMigrationDraft.ts` — tipo do contexto de retomada, snapshot mínimo de capítulos e validação de identidade do grupo.
- `src/lib/components/extensions/lib/sourceMigrationDraft.test.ts` — teste de identidade e rejeição de snapshots incompatíveis.
- `src/lib/components/extensions/ExtensionLibrary.svelte` — armazenamento do contexto durante fechar/reabrir e invalidação ao trocar de grupo.
- `src/lib/components/extensions/panels/SourceMigrateModal.svelte` — recuperação de jobs em execução/concluídos e snapshot de chapters/bookmarks.
- `src/lib/components/shared/manga/lib/migrateMedia.ts` — transferência de bookmarks aceita somente os campos `id` e `number` dos capítulos de origem.
- Moku: `02aee48baef96d6f901ef929eb8ecdca34ac212a` — `fix(migration): restore completed jobs after modal reopen`.
- Moku: `67b61e76623670e2396447e86d13b22256b67b85` — `fix(migration): avoid repeating bookmark carryover on resume`.

### CI e validação
- Moku CI #49990149137: **success**. Passaram diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Moku CI #49990324173: **success**. As mesmas quatro verificações passaram após o ajuste para não repetir a transferência de bookmarks.
- A proteção do fallback legado na seção 40 também permanece validada por Moku CI #49989034154 (**success**).
- Tsunagu: nenhum arquivo funcional foi alterado nesta etapa. Backend (`build / vet / test`, `cross-compile`) e sandbox (`gradle test`) continuam aprovados em #49984230075 e #49984236807 para o último commit funcional Tsunagu `864e18f38a1bf163c9519adf57f4ee372ea71ee6`.
- Nenhum instalador foi gerado. Nenhum backup, banco, cache ou biblioteca original do Suwayomi foi acessado ou modificado.

### Limites e próxima tarefa
- A validação manual no Moku Test/Windows ainda precisa confirmar: fechar/reabrir enquanto o job está em execução; deixar o job terminar com o modal fechado e conferir a tela final ao reabrir; verificar que bookmarks e preferências são transferidos apenas uma vez; e trocar de grupo para confirmar que um contexto incompatível é descartado.
- Também continuam pendentes os cenários da seção 39: retomar busca de migração incompleta, manter correspondências manuais/exclusões, revalidar destinos removidos e descartar o rascunho ao fechar o aplicativo/sair da página.
- O contexto de job é transitório e não sobrevive ao encerramento do aplicativo ou à desmontagem de `ExtensionLibrary`. O backend ainda termina a migração, mas uma retomada após reiniciar completamente o aplicativo exigiria persistência adicional; isso não foi implementado nesta etapa.
- Até a validação no Windows isolado, a etapa permanece **implementada e aprovada em CI, com validação manual pendente**. Não usar nem modificar a biblioteca original do Suwayomi.


## 42. Retomada segura da transferência de bookmarks após fechar o modal (17/12/2026; CI aprovado)

### Lacunas encontradas
- O acompanhamento do job marcava uma obra como já transferida antes de carryOver() terminar. Se o usuário fechasse o modal durante a consulta da obra de destino, o snapshot podia gravar esse trabalho como concluído; ao reabrir, a transferência era ignorada mesmo sem ter terminado.
- A consulta migrationJob() retorna o job global do Tsunagu. O Moku reconectava a qualquer job em execução sem confirmar que os IDs das obras pertenciam ao grupo/origem atualmente aberto, podendo mostrar uma migração de outra coleção no modal errado.

### Correções no Moku
- Foi adicionado createSourceMigrationCarryoverTracker(). Ele bloqueia chamadas concorrentes no mesmo modal, mas inclui carriedMediaIds no snapshot somente depois de a transferência de preferências/bookmarks terminar com sucesso.
- Tentativas em andamento ou que falharam não são persistidas como concluídas. Ao reabrir o mesmo grupo, elas podem ser repetidas; as transferências já concluídas continuam protegidas contra duplicação. Se a obra de destino não puder ser consultada, ou se ainda houver bookmarks sem snapshot dos capítulos originais, a operação não é marcada como concluída.
- Foi adicionado isSourceMigrationJobForGroup(). O modal só se reconecta quando o job contém IDs não vazios, sem duplicatas, todos presentes no grupo aberto e vinculados à mesma origem. Jobs de outra coleção são ignorados.
- Testes unitários cobrem job de outra origem, IDs desconhecidos/duplicados, tentativa em andamento, retomada após fechamento antes da conclusão, conclusão bem-sucedida e nova tentativa após falha.

### Arquivos, commit e validação
- src/lib/components/extensions/lib/sourceMigrationDraft.ts — tracker de transferências concluídas e validação de identidade do job.
- src/lib/components/extensions/lib/sourceMigrationDraft.test.ts — novos testes dos dois casos.
- src/lib/components/extensions/panels/SourceMigrateModal.svelte — snapshot após conclusão real da transferência e reconexão condicionada à coleção atual.
- Moku: 2fa7209c070c7bb2665b38b27c0074f3c4c2df88 — fix(migration): persist only completed bookmark carryovers.
- Moku GitHub Actions #49991294874: **success**. Passaram instalação de dependências, diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build frontend de produção.
- Tsunagu: nenhuma alteração funcional nesta etapa; apenas recebe este mesmo registro de contexto.
- Nenhum instalador foi gerado. Nenhum backup, banco, cache ou biblioteca original do Suwayomi foi acessado ou modificado.

### Limites e próxima etapa
- A validação manual continua pendente no Moku Test/Windows isolado: fechar o modal durante uma transferência de bookmarks em andamento, reabrir e confirmar que a operação incompleta é retomada; confirmar que as transferências concluídas não se repetem; abrir outro grupo durante um job ativo e confirmar que ele não é associado à coleção errada.
- Permanecem pendentes os cenários manuais das seções 39, 40 e 41: retomada da busca/revisão, correspondências manuais e exclusões, revalidação de destinos removidos, job ativo/concluído, proteção do fallback legado e validação de bookmarks/preferências.
- Esta etapa está implementada e aprovada em CI, mas ainda não foi validada visualmente/manual no Windows. Não usar nem modificar a biblioteca original do Suwayomi.


## 43. Backup portátil completo do Moku (.mokubackup v2) — prioridade atual (17/12/2026)

### Objetivo e comportamento
- O backup antigo .mokubackup era um contêiner de biblioteca Mihon (.tachibk) e capas locais; as configurações do Moku eram exportadas em outro ZIP e os repositórios/extensões não eram transportados.
- O formato foi evoluído para a versão 2, mantendo o mesmo sufixo .mokubackup e aceitando arquivos v1 já existentes. O importador também continua aceitando .tachibk.
- Um único .mokubackup v2 contém: backup de biblioteca do Tsunagu, capas locais correspondentes às obras exportadas, URLs/nomes/tipo de conteúdo dos repositórios de extensões, metadados das extensões instaladas (package name, source ID, versão instalada e versão de repositório quando disponível, idioma/tipo de conteúdo, repositório de origem e enabled/disabled), binários APK/JAR/JS quando encontrados no diretório/cache do servidor e o JSON de configurações locais do Moku.
- Os binários incluídos são preservados por SHA-256 e restaurados por package name. Quando um binário não foi encontrado no servidor, a restauração tenta baixar a extensão do repositório correspondente; se isso não for possível, gera aviso explícito em vez de afirmar que foi restaurada.
- A exportação é acionada na tela Configurações > Armazenamento por “Exportar backup completo”. O Moku grava configurações pendentes, envia-as para /api/backups/export-file e salva o arquivo retornado como .mokubackup.
- A importação pede confirmação explícita antes de carregar conteúdo de extensões (código executável), adiciona repositórios sem apagar repositórios extras preexistentes, restaura extensões antes da biblioteca para permitir o vínculo das source IDs e aplica as configurações ao final, reiniciando o Moku.
- Extensões desativadas são preservadas como instaladas/desativadas sem serem carregadas. Extensões ativas usam o binário incluído ou o fallback do repositório.
- Antes de restaurar um package name, o serviço remove a cópia anterior do sandbox para impedir que a verificação por tamanho reutilize um APK/JAR antigo com tamanho coincidente; a cópia do arquivo portátil passa a ser a versão instalada.
- Os caminhos do arquivo, nomes de pacotes, quantidade/tamanho dos componentes e SHA-256 são validados no Tsunagu. O importador continua aceitando v1 e .tachibk; a exportação nova é v2.

### Arquivos e commits
- Moku:
  - src/lib/core/backup.ts — exportPortableMokuBackup(), grava configurações pendentes e solicita o arquivo completo ao servidor.
  - src/lib/components/settings/sections/StorageSettings.svelte — botão de exportação, confirmação de código de extensão, contagem de extensões restauradas/falhas e aplicação das configurações.
  - src/lib/i18n/locales/en.json e zh-CN.json — textos da nova funcionalidade.
  - src-tauri/src/commands/backup.rs e src/lib/platform-adapters/tauri/adapter.ts — nome/sufixo .mokubackup preservado no diálogo nativo do Windows.
  - Commits: 36cd9c20c35c27cb677a6f7f16de06c64c73840b e 5b3b8fb394ab2936f5961c8669b90cd9440fe36b.
- Tsunagu:
  - backend/internal/backup/mokuarchive.go e mokuarchive_write.go — parser v1/v2, escritor v2, validação, limites e checksum.
  - backend/internal/backup/mihonfile.go — serialização Mihon para bytes.
  - backend/internal/backup/mokuarchive_v2_test.go — round-trip v2, validação de configurações e rejeição de package name inseguro.
  - backend/internal/api/rest/portable_backup.go — exportação/importação de repositórios, extensões e capas.
  - backend/internal/api/rest/backup.go e backend/internal/server/server.go — integração das rotas /api/backups/export-file e /api/backups/import-file.
  - Commits: 0e8d1196a3e8a0480df57840de32fa17a747d197, 34e5206824cf67bdcfd8f04ca1448b945fe928b2, 77a7e9f8191cb46d46c5b0ecbbab3593fdd9c665, cd131b59cea0954fe73b8845a25b5e25bc1b9b09 e e2a5455d017529d53f9e6083275a2ca1c06420b1.

### CI e validação pendente
- Moku CI #50005880267 (commit 5b3b8fb394ab2936f5961c8669b90cd9440fe36b): **success** — instalação, diagnósticos Svelte/TypeScript, verificações de tradução, testes unitários e build de produção.
- Tsunagu CI #50005463292 (commit cd131b59cea0954fe73b8845a25b5e25bc1b9b09): **success** — backend `build / vet / test`, `cross-compile` e sandbox `gradle test`.
- A correção final para substituir binários antigos está no commit e2a5455d017529d53f9e6083275a2ca1c06420b1; CI #50006834400 (push) e #50006842320 (pull request) estavam em execução neste registro.
- O primeiro CI do Tsunagu apontou uma variável local não usada no fallback por repositório; a referência foi removida no commit cd131b5 e a nova execução passou por build/vet/test. Não considerar a execução anterior como aprovação final.
- Validação manual no Moku Test/Windows continua pendente. Conferir uma exportação v2 real com a biblioteca atual, capas, repositórios, extensões ativas/desativadas e configurações; depois importar o mesmo arquivo em uma instalação/build isolada nova e conferir quantidades, progresso, bookmarks, links de tracking, estado das fontes, capas, configurações e ausência de duplicações. Testar também a leitura de .tachibk e .mokubackup v1.

### Bootstrap único para a biblioteca que já foi testada
- A build atualmente usada para testar a biblioteca ainda não tem a exportação v2; portanto ela não consegue produzir o novo backup completo.
- Na primeira build corrigida, levar primeiro a biblioteca atual para ela usando o .mokubackup v1/.tachibk que já existe (e importar separadamente o antigo ZIP de configurações, caso seja necessário). Confirmar que o banco preservou ou restaurar os repositórios e extensões instaladas/estado enabled. Então gerar uma única exportação “backup completo” nessa build corrigida.
- Depois disso, guardar esse .mokubackup v2 e importar o mesmo arquivo nas próximas builds. Só gerar outro quando biblioteca, repositórios, extensões ou configurações mudarem.
- O arquivo é um backup portátil de dados de aplicativo, não uma cópia bruta do banco nem um clone de servidor: capítulos baixados/offline, cache e dados internos específicos de cada extensão não são incluídos. Nenhum instalador foi gerado; nenhuma biblioteca original do Suwayomi foi acessada ou modificada.


## 44. Instalador isolado Moku Test para validação manual no Windows (17/12/2026)

### Build entregue
- Foi ajustado o gatilho de `.github/workflows/windows-test-build.yml` para disparar uma build quando o próprio workflow mudar, mantendo execução manual para alterações comuns de código. Isso evita uma instalação automática a cada commit de desenvolvimento.
- Moku: commit de workflow `59858726f41efb2f05f47d51b3ae3b8b554b72d5`; código funcional incluído a partir do commit `70c3576a137d74404704c685adeabb0d333a90fe`.
- Tsunagu: branch `work/windows-desktop`, commit `f5b9ed7a34b5c01a76e5042d44bb59cdf8134463`, incluindo a correção de substituição do binário de extensão em `e2a5455d017529d53f9e6083275a2ca1c06420b1`.
- Moku CI #50008297785: **success**. Tsunagu CI #50006974940: **success**, incluindo backend build/vet/test, compilação cruzada e sandbox gradle test.
- Windows Test Installer #50008297969: **success**. Gerado artefato `Moku-Test-Windows-x64`, ID `17094693732`, 126.730.783 bytes; instalador interno `Moku Test_0.16.0_x64-setup.exe` (126.994.253 bytes). SHA-256 do EXE: `3988e18bad142920c8f57a164f37e01c7e4db5d48baa0a751e6b92d5beadefa6`. SHA-256 do ZIP: `59714b7033471471225576b54807945cc9cc336e650ac05a08446f80b949e935`. O ZIP do Actions expira em 31/12/2026.
- O build foi compilado em Windows com o backend Tsunagu compilado diretamente do fork; o sandbox.jar/runtime baixado foi validado por SHA-256 antes do empacotamento. O instalador é NSIS x64 e não foi publicado como release.
- O bundle usa nome/identificador distintos de Moku normal: `Moku Test` / `io.github.MokuProject.Moku.Test`. Com `MOKU_TEST_BUILD=1`, o diretório de dados do Tsunagu passa a ser o diretório de configuração específico desse app, separado do `%APPDATA%\\Tsunagu` usado pelo Moku normal. Ainda assim, o perfil existente de Moku Test é compartilhado com instalações anteriores de Moku Test; fazer backup antes de atualizar.
- Os hooks de instalação encerram processos chamados `Moku.exe` e `tsunagu.exe`; fechar tanto o Moku normal quanto qualquer Moku Test antes de rodar o instalador.

### Roteiro de validação manual
1. Antes de atualizar o Moku Test atual, criar uma cópia de segurança da biblioteca em `.tachibk` e exportar as configurações pelo fluxo antigo; também criar snapshot SQLite se disponível. Guardar os arquivos fora da pasta de dados do app.
2. Instalar `Moku Test_0.16.0_x64-setup.exe` como atualização de Moku Test, sem desinstalar/remover dados manualmente. Não instalar sobre Moku normal. Após iniciar, confirmar que as 453 obras previamente auditadas, fontes/repositórios, extensões e progresso continuam presentes.
3. Em Configurações > Armazenamento > Backup, confirmar a presença de “Export complete Moku backup”. Exportar um `.mokubackup` v2 para uma pasta externa; registrar tamanho, contagens da biblioteca e avisos exibidos.
4. Não importar esse arquivo sobre a biblioteca de produção/teste atual nesta etapa: a rodada de importação completa deve ocorrer num perfil isolado separado, que será preparado depois da exportação v2. Não apagar nem substituir o backup antigo.
5. Validar busca global: agrupamento por fonte, AND/OR, filtros combinados e resultados com metadados ausentes; alternar/shuffle local; conferir histórico global e histórico por fonte; abrir um criador/autor e retornar à busca.
6. Validar navegação: abrir uma obra a partir das abas Tag/Source e Popular e retornar; confirmar que a aba/modo e a consulta são restaurados.
7. Validar biblioteca: filtros/ordenação salvos por obra; painel de diagnósticos (duplicatas, capas, fontes removidas); detector conservador de capítulos faltantes e fallback em fontes alternativas. Confirmar que diagnósticos não removem dados automaticamente.
8. Validar migração em lote num grupo pequeno: escolher mais de uma extensão de destino, filtrar idioma, inspecionar candidatos, escolher manualmente um candidato, excluir uma obra e usar “Show entry/Migrate”. Fechar/reabrir o modal durante a revisão para verificar o rascunho, escolhas manuais e exclusões.
9. Com job do backend iniciado, fechar/reabrir o modal e conferir reconexão/progresso; deixar um job terminar com modal fechado e reabrir para conferir tela final. Verificar que bookmarks/preferências são transferidos uma vez. O teste do fallback legado requer Tsunagu antigo e não faz parte desta build.

### Limites
- CI e empacotamento Windows passaram, mas nenhuma instalação, execução ou teste visual foi realizado neste ambiente; isso depende da máquina Windows do usuário.
- Não realizar importação v2 sobre a mesma biblioteca de 453 obras. Primeiro exportar e preservar o arquivo; depois fornecer/preparar um segundo perfil isolado para o teste de restauração.
- Não abrir, apontar, importar nem modificar a biblioteca, banco ou pastas da instalação original do Suwayomi. O Moku Test usa seu próprio perfil.


## 45. Feedback manual do Moku Test 0.16.0 — especificação de correções (17/12/2026)

- O usuário testou o instalador Windows isolado e relatou problemas em filtros GraphQL, independência entre Popular e pesquisa global, renderização/largura/idiomas da busca, desempenho, lacunas de capítulos, migração individual, Quick Add/pastas, diagnósticos, Home e indicação de credenciais.
- A análise detalhada e os critérios de aceite estão em USER_FEEDBACK_AND_REMEDIATION_PLAN.md na raiz dos dois forks. O documento organiza observações, causas confirmadas/prováveis, prioridades P0/P1/P2 e matriz de testes.
- Causas confirmadas por inspeção: fragmento FilterNodeFields recursivo em src/lib/server-adapters/tsunagu/discovery.ts; limite GROUP_RENDER_PAGE=6 em KeywordTab.svelte; disabledSearchSourceIds removendo fontes da pesquisa global; filtro estrito que exclui fontes LANG_ALL de Source; concorrência de inventários limitada a três; possível sincronização mangaInfo(..., true) antes dos metadados básicos; tela Extensions aguarda installedExtensions e depois tsunagu.library.
- O HTTP 404 do Quick Add é uma hipótese de identidade incompatível a confirmar: o cartão passa o ID do resultado ao setInLibrary(mediaId). O plano exige resolver extensionId + sourceEntryId para a identidade interna antes de salvar e pedir escolha explícita da pasta.
- A migração individual existe parcialmente, mas o botão está escondido em Manage e o modal começa na seleção da fonte. O requisito novo é um botão explícito Migrar na obra, busca global pelo título, Show entry com retorno ao mesmo estado e Migrate distinto de Merge titles.
- Extensões LANG_ALL precisam usar filtros/preferências reais por idioma quando disponíveis. Não duplicar resultados nem rotular a mesma resposta como PT-BR e inglês sem evidência.
- O usuário aprovou a pesquisa global agrupada e o shuffle do Popular; preservar ambos.
- Estado desta revisão: somente análise e documentação; nenhuma correção funcional aplicada. Próxima etapa sugerida: P0.1, filtros GraphQL Source/Tag com testes; depois independência de controles e idioma multi-fonte.
 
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
- O frontend Moku consultava `FilterNode` usando o fragmento GraphQL `FilterNodeFields`, que tentava espalhar a si próprio em `GroupFilter.children`.
- Como GraphQL não permite ciclos de fragmentos, a consulta era rejeitada com o erro observado pelo usuário ao abrir filtros de uma fonte. A mesma consulta alimenta filtros nativos de Source e Tag.

### Implementação no Moku
- `src/lib/server-adapters/tsunagu/discovery.ts`: removido o fragmento autorreferente; `filterOptions` agora incorpora uma seleção de campos finita.
- `src/lib/server-adapters/tsunagu/filterQuery.ts`: novo gerador de seleções inline para todos os tipos de `FilterNode` (`HeaderFilter`, `SeparatorFilter`, `SelectFilter`, `TextFilter`, `CheckBoxFilter`, `TriStateFilter`, `SortFilter` e `GroupFilter`).
- A consulta suporta até 8 níveis de grupos aninhados. Na fronteira, busca os `__typename` dos filhos; se a árvore tiver mais conteúdo além da profundidade coberta, a função sinaliza erro explícito em vez de apresentar filtros parcialmente truncados.
- `src/lib/server-adapters/tsunagu/filterQuery.test.ts`: seis testes verificam ausência de fragmento recursivo, cobertura de todos os tipos/campos, profundidade suportada, detecção de profundidade excedida, grupo vazio e entradas incompletas.

### Commits e validação
- Moku `work/windows-desktop`: commit final `cddf41542c7a593d4a21aca3276cd28bcdc888b8` (`fix(filters): correct finite filter query selection syntax`). Os commits anteriores da mesma correção foram `412fe8093cf063a4b790231b06b39bdf8258ea84` e `5b90baf68f837ef5a42deefd4a05b4e8392dd0cf`; a validação abaixo corresponde ao commit final.
- Moku GitHub Actions **Moku Desktop Validation #143**, run `50123138140`: **success**. Passaram instalação congelada de dependências, diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build estático de produção.
- Tsunagu não recebeu alterações funcionais nesta etapa. Branch permanece em `35157b0ddb8ba98c909d7decee7fd469a476d22b`; o PR de validação #1 permanece aberto como draft e não deve ser mesclado. O CI push/PR mais recente documentado, #96, passou nos jobs backend e sandbox.
- Nenhum instalador foi gerado. Nenhum banco, backup ou arquivo da biblioteca original do Suwayomi foi acessado ou modificado.

### Validação manual pendente
- No Moku Test/Windows, abrir os filtros nativos de uma fonte e confirmar que não aparece mais o erro de fragmento GraphQL.
- Testar os controles Select, Text, CheckBox, TriState e Sort, incluindo pelo menos um grupo aninhado; aplicar os filtros em Source e Tag e confirmar que os resultados são filtrados pela fonte corretamente.
- Caso alguma extensão produza árvore com mais de 8 níveis de grupos, a UI deve apresentar o erro explícito de profundidade, não filtros incompletos. Aumentar o limite somente se houver exemplo real e teste correspondente.

### Próxima tarefa
- Seguir a prioridade P0 seguinte do plano: separar as preferências/controles de fontes habilitadas no Popular das fontes participantes da pesquisa global. As duas listas devem persistir de forma independente e alterações numa não podem remover resultados da outra.


## 48. Exposição das variantes linguísticas `ALL` no Browse e resolução exata por Source ID (17/12/2026)

### Causa confirmada
- O catálogo de variantes multi-idioma já era persistido em `extension_source_variants`, mas a consulta GraphQL `installedExtensions` devolvia somente a linha principal de `extensions` (um idioma/Source ID preferido).
- O Moku usa o `id` recebido em `installedExtensions` como identificador da fonte ao pesquisar, consultar Popular/Latest, carregar filtros e abrir uma obra. Como o identificador era somente o ID principal da extensão, as outras variantes não eram apresentadas como idiomas próprios e as chamadas podiam cair na fonte preferida, em vez da variante da obra.
- O leitor já tinha a recuperação por `packageName@sourceId` no sandbox e o armazenamento do Source ID original nos capítulos; faltava propagar a identidade da variante desde a lista de fontes até os resolvers GraphQL.

### Implementação no Tsunagu
- `backend/internal/api/graph/schema.resolvers.go`: `InstalledExtensions` agora carrega/atualiza o catálogo de variantes das extensões instaladas e devolve cada Source ID atualmente registrado como uma entrada de idioma própria. Variantes indisponíveis preservadas para recuperação de backups não são anunciadas como instaladas.
- `backend/internal/api/graph/convert.go`: `resolveExtension` reconhece IDs compostos `extensionDatabaseId@sourceId`, valida que o Source ID pertence à extensão instalada e recupera idioma/metadados da variante; `runtimeExtensionID` constrói o identificador exigido pelo sandbox.
- `Search`, `PopularManga`, `LatestUpdates`, `FilterOptions`, `SourcePreferences` e `SetSourcePreference` agora enviam ao sandbox o Source ID selecionado. `ResolveMedia` chama `ResolveMediaForSource` com o Source ID exato.
- Compatibilidade: a variante preferida mantém o ID numérico antigo da extensão; somente variantes adicionais usam IDs compostos. Isso preserva favoritos e preferências já guardados pelo Moku para a fonte preferida.
- `backend/internal/api/graph/extension_variant_test.go`: cobre parsing de IDs de variantes, formato de ID do sandbox e preservação do ID numérico para a variante preferida.

### Commits e validação
- Tsunagu `work/windows-desktop`: commit funcional `51b3c250b759563d3e41f3d489a1177090af6836` (`fix(extensions): preserve language variants through source browsing and reading`) e ajuste de compatibilidade `180a9757e9cb6b479f7e688422f76ca91fc96288` (`fix(extensions): preserve preferred variant source identifiers`).
- CI anterior sobre `51b3c25`: runs #98/#99. O job sandbox terminou com sucesso e `build / vet / test` do backend passou; `cross-compile` ainda estava em execução na última consulta.
- CI do commit final `180a975`: runs #100 (push) e #101 (PR) estavam em execução na última consulta. Não registrar como aprovados até ambos os jobs relevantes concluírem.
- Moku não precisou de alteração funcional nesta etapa: seu Browse já usa o ID/idioma recebido em `installedExtensions` e encaminha o mesmo identificador nas operações de fonte.
- PR Tsunagu #1 permanece aberto como draft, base `main`; não mesclar.

### Validação manual pendente
- No Moku Test/Windows, instalar uma extensão multi-idioma que declare `lang=ALL` e confirmar que Browse apresenta as variantes com seus idiomas reais; conferir chips/seleção de idioma e lista Source em `ALL`, PT-BR e EN.
- Pesquisar uma obra e navegar pelo Popular/Latest em cada variante; abrir a obra encontrada em cada idioma e conferir que não aparece “fonte não instalada”, que a lista de capítulos sincroniza e que páginas/conteúdo abrem usando o Source ID certo.
- Abrir também uma obra da variante preferida e uma extensão antiga sem factory multi-idioma para confirmar compatibilidade. Reinstalar a extensão e conferir que a associação da fonte original continua íntegra.
- Nenhum instalador foi gerado; nenhum banco, backup ou arquivo da biblioteca original do Suwayomi foi acessado ou modificado.

### Próxima tarefa
- Depois de validar esta etapa, retomar a próxima prioridade P0 documentada: separar as preferências de fontes habilitadas no Popular das fontes participantes da pesquisa global, mantendo as duas listas independentes.


## 49. Preferências independentes para fontes do Popular e da pesquisa global (17/12/2026; CI aprovado)

### Causa confirmada e comportamento anterior
- O painel avançado de `KeywordTab.svelte` gravava `disabledSearchSourceIds`, e `kw_visibleSources` usava essa lista para determinar as fontes consultadas pela pesquisa global.
- O Popular montava uma fila própria baseada em `allSources`, mas não tinha uma preferência persistente própria nem um controle claramente nomeado. Era necessário explicitar os dois escopos sem misturar as listas.

### Implementação no Moku
- `src/lib/types/settings.ts`: adicionada a preferência persistente `disabledPopularSourceIds`, com lista vazia por padrão. `disabledSearchSourceIds` permanece independente.
- `src/lib/components/browse/lib/sourceParticipation.ts`: novo helper puro para normalizar as duas listas, filtrar fontes habilitadas e alterar a participação de uma fonte sem mutar a outra lista.
- `src/lib/state/settings.svelte.ts`: as configurações antigas preservam as exclusões de `disabledSearchSourceIds`; como o formato antigo não guardava uma escolha Popular independente, `disabledPopularSourceIds` inicia vazia, deixando todas as fontes habilitadas no Popular na primeira atualização. Nenhuma fonte é ocultada por uma migração presumida.
- `src/lib/components/browse/Search.svelte`: o Popular agora constrói sua fila usando exclusivamente `disabledPopularSourceIds`; a pesquisa global e a aba Tag continuam usando seus próprios conjuntos. Alterar a lista Popular invalida apenas os resultados/cursores dessa fila e reconstrói a lista Popular.
- O reset do Popular ao mudar o filtro de tipo de conteúdo também limpa a identidade anterior do conjunto de fontes, garantindo que a nova fila seja carregada mesmo quando os IDs restantes coincidem.
- `src/lib/components/browse/KeywordTab.svelte`: o painel avançado apresenta dois grupos distintos — “Popular Sources” e “Global Search Sources” — cada um com explicação, contador e controles independentes. Se todas as fontes forem desativadas no Popular, a tela informa como reativá-las.
- `src/lib/i18n/locales/en.json` e `zh-CN.json`: adicionadas traduções dos dois controles e do estado sem fontes no Popular.
- `src/lib/components/browse/lib/sourceParticipation.test.ts`: seis testes cobrem migração das preferências antigas, normalização de IDs, listas e filtros independentes, alternância separada e reativação de fonte.

### Commits e validação
- Moku `work/windows-desktop`: `8a33c0e06dfeba209efaececed9c67339e1437d3` (`fix(browse): separate Popular and global search source preferences`) e `661af546fc8081dd5d528eb70c7c14bf43e52349` (`fix(browse): reset Popular source identity on content type changes`).
- Moku CI #147 (`50133957632`) e #148 (`50134203698`): **success**. Passaram diagnóstico Svelte/TypeScript, checagem de traduções, testes unitários e build estático de produção. A execução #148 valida o commit final `661af54`.
- Tsunagu não recebeu alterações funcionais nesta etapa. PR Tsunagu #1 permanece aberto como draft, base `main`, sem merge.
- Nenhum instalador foi gerado; nenhum banco, backup ou arquivo da biblioteca original do Suwayomi foi acessado ou modificado.

### Validação manual pendente no Moku Test/Windows
- Desativar uma fonte somente no Popular e confirmar que ela continua participando da pesquisa global por palavra-chave.
- Desativar uma fonte somente na pesquisa global e confirmar que ela continua aparecendo no Popular.
- Reiniciar o aplicativo e confirmar que os dois estados permanecem salvos separadamente.
- Desativar todas as fontes do Popular: a grade deve mostrar a mensagem explicativa, sem botão de carregar mais nem resultados antigos; a pesquisa global deve continuar funcional.
- Alterar o filtro Manga/Novel/Anime depois de mudar as fontes do Popular e confirmar que o inventário é recarregado sem resultados obsoletos.

### Próxima prioridade
- A validação manual das variantes multi-idioma `ALL` continua pendente no Windows. Depois dos testes manuais desta etapa, seguir a próxima prioridade P0 do plano, relativa aos intervalos/ lacunas de capítulos no detalhe da obra.



## 50. Integração nativa e supervisão do FlareSolverr (17/12/2026; CI pendente)

### Objetivo do usuário
- O FlareSolverr deve deixar de exigir a abertura manual de uma janela CMD separada.
- Ao abrir o Moku Desktop, o Tsunagu já iniciado pelo Moku deve também iniciar e supervisionar o FlareSolverr quando o modo Gerenciado estiver habilitado.
- A área Configurações → Servidor deve mostrar se o serviço está instalado, iniciando, em execução/conectado ou com erro; permitir verificar a conexão e administrar o modo.
- O modo Externo deve continuar disponível para apontar para outra instância FlareSolverr, mas com validação de saúde e endereço visíveis.

### Causa/estado anterior confirmado
- O Tsunagu já possuía um gerenciador próprio em `backend/internal/flaresolverr/manager.go`, downloader e extrator, processo sem janela no Windows (`HideWindow: true`), encerramento da árvore Chrome/FlareSolverr, endpoint interno `/internal/flaresolverr/` e proxy para o sandbox.
- O sandbox já usava `CloudflareInterceptor` no cliente HTTP das extensões e encaminhava desafios para o endpoint interno do Tsunagu, preservando cookies e User-Agent resolvidos.
- A lacuna principal era o início preguiçoso: no modo Gerenciado, o binário era baixado automaticamente, mas só começava a rodar quando uma extensão encontrava o primeiro desafio Cloudflare. Não era iniciado junto com o Tsunagu.
- O GraphQL do Tsunagu já expunha modo, estado, progresso, versão, URL, alcance e erro. O adaptador do Moku descartava parte desses campos. A tela fazia apenas polling durante download e tinha um erro na mutation de remoção: o schema retorna Boolean, não um objeto CloudflareSolver.

### Implementação no Tsunagu
- `backend/internal/flaresolverr/manager.go`: modo Gerenciado chama uma inicialização supervisionada assíncrona durante a inicialização do Tsunagu, sem atrasar a abertura da API. Se necessário, o download é concluído e o serviço é iniciado em seguida.
- O ciclo completo start/health-check é serializado para evitar que chamadas simultâneas iniciem processos duplicados. O encerramento mantém um único proprietário de `cmd.Wait`, evita espera concorrente e registra saída inesperada.
- A validação de saúde agora consulta `GET /health` e exige JSON `status=ok`; uma página HTTP 200 qualquer não é suficiente. Conexões locais não passam por `HTTP_PROXY`, mas URLs externas continuam respeitando o proxy do ambiente.
- O modo Externo agora reporta RUNNING apenas quando o endpoint FlareSolverr configurado responde com saúde; caso contrário, apresenta erro e URL que não respondeu. O modo Gerenciado distingue processo saudável, binário instalado/parado, download e falha.
- O processo gerenciado continua vinculado ao ciclo de vida do Tsunagu e encerrado no shutdown; no Windows o FlareSolverr é iniciado sem janela de console, e a árvore de processos é encerrada.
- `backend/internal/flaresolverr/release.go`: versão gerenciada fixada na release oficial v3.5.2.
- `backend/internal/flaresolverr/health_test.go`: testes para endpoint /health, rejeição de HTTP 200 genérico e status External saudável/não alcançável.

### Implementação no Moku
- `src/lib/server-adapters/types.ts` e `serverSettings.ts`: o Moku agora consome mode, state, downloadProgress, version, url, reachable, error e supportedOnPlatform.
- A tela Configurações → Servidor atualiza o status periodicamente enquanto o modo Externo ou Gerenciado estiver ativo, mostra versão/endereço e oferece ações de baixar/instalar, iniciar/repetir e testar conexão. A atualização da seção 51 retira do fluxo Moku a opção de desativar/remover o solver Gerenciado.
- Antes da atualização always-on, a remoção do binário gerenciado desativava o modo para evitar reinstalação silenciosa. A seção 51 substitui esse fluxo no Moku Desktop: a UI não expõe mais remoção/desativação enquanto a sessão estiver ativa.
- Corrigida a mutation GraphQL de remoção: agora lê o Boolean do Tsunagu e consulta o estado atualizado em seguida.
- Traduções de status e ações adicionadas a `en.json` e `zh-CN.json` (estes são os únicos arquivos de idioma presentes neste fork).
- O Tsunagu standalone mantém o padrão Desativado e não baixa o binário sem opt-in. O Moku Desktop agora passa `MOKU_KEEP_FLARESOLVERR_ACTIVE=1`; em plataformas suportadas, o Tsunagu promove uma configuração `disabled` para `managed` e persiste essa preferência. Uma escolha External explícita é preservada. Para instalação nova, o primeiro download oficial acontece automaticamente no primeiro uso do Moku; nas aberturas seguintes, o binário existente inicia automaticamente.

### Commits desta etapa
- Tsunagu `work/windows-desktop`: `bd58552c353beca4b20e50104d795cf4c835c79b` (início gerenciado no startup), `0876d6db9cee1b60432a3df34c6a058bc4cec328` (pin v3.5.2), `e887150f0df44f5819dd43287382a4ccea20247d` (imports), `f6a92411d2c981064d27ccffc2e73a6ab6aaa7e6` (testes de saúde/status), `4e8aca44a63ae2030cbda73a61d5a16537005679` (proxy externo e corrida de shutdown), `edb74e8ae4c21ec0f5396fb53698a9df841eb502` (versão correta em modo Externo) e `ab7271b15e286593fde1c9e68dfe32249fe4efe5` (teste de versão Externa).
- Moku `work/windows-desktop`: `b52160bf7942af5bfada56a0d82b4caf7bc0da6c` (campos completos), `2075aa0d97c4cc60a905b7e3abfe965fbe564eaa` (mutation Boolean), `572dc86340ff534a3a40490e89e1e890eb758875` (painel e polling), `a0cc1f53df9331c69d7c7a95114a98bcc85768c1`, `7bc596b33a6af4b92d122d2b1cf67ee81dbe0a55`, `cf2ce32c8dc6514233906bdcb9e46fbd92f555bb`, `a416f2d669341eaab9b75e3e03a8d041e86cd63d`, `48481d0e83c951e2b1fd11e51d7ea754197c5d68` (traduções e refinamentos de status) e `63e7e83ab97a03c6ee488fc77414b08b75b87603` (evitar consultas de status sobrepostas).
- Moku CI #50142076483, no head atual `df0eba01db5160ec78cc8689fe5c2e8fc79e5b5b`: **success** em Svelte/TypeScript, checagem de traduções, testes unitários e build estático de produção.
- Tsunagu CI #50141626911, no commit funcional `ab7271b15e286593fde1c9e68dfe32249fe4efe5`: **success** em backend `build / vet / test`, cross-compile e testes do sandbox. Esta execução validou a integração antes da revisão adicional de ciclo de vida abaixo.
- Nenhuma validação manual no Windows foi realizada.
- Não foi gerado instalador nem alterado upstream/main. Nenhum banco, backup ou arquivo da biblioteca do usuário foi acessado ou alterado.

### Validação manual pendente no Moku Test/Windows
- Abrir o Moku com a configuração atual e confirmar promoção automática de `disabled` legado para Managed, download/instalação inicial quando necessário e início sem janela CMD. Após a primeira instalação, confirmar inicialização saudável em cada abertura do Moku.
- Fechar o Moku e confirmar que FlareSolverr, Chrome e processos filhos são encerrados; reabrir e confirmar inicialização automática.
- Confirmar endpoint /health, endereço, versão e estado conectado no painel; simular indisponibilidade e conferir erro/retry.
- Confirmar que uma extensão que realmente encontre um desafio Cloudflare faz a requisição pelo FlareSolverr e que uma extensão sem desafio continua usando o caminho HTTP normal.
- Testar modo Externo com endereço saudável e endereço inválido; confirmar que o teste de conexão reflete o resultado sem iniciar ou remover o serviço externo.
- Encerrar inesperadamente o processo FlareSolverr gerenciado sem fechar Moku; confirmar recuperação automática com novo PID e saúde restaurada. A UI normal do Moku não deve oferecer remoção/desativação do modo Gerenciado.
- Verificar comportamento sem Chrome/Chromium disponível e conflito da porta 8191, sem travar a inicialização do Moku/Tsunagu.

### Observações operacionais
- O instalador principal do Moku não passa a embutir o arquivo de FlareSolverr. O Tsunagu baixa a release oficial quando o usuário opta pelo modo Gerenciado, mantendo o instalador principal menor.
- O pacote Windows x64 v3.5.2 da release consultada tem aproximadamente 378 MB compactado; o espaço extraído é adicional. A integração não elimina os requisitos de navegador do FlareSolverr nem garante resolver todos os desafios/captchas.
- O objetivo é gerenciar o ciclo de vida e a conexão de forma nativa; FlareSolverr continua sendo um processo auxiliar separado, invisível, controlado pelo Tsunagu.



### Revisão adicional de ciclo de vida e encerramento seguro (17/12/2026)
- A auditoria identificou que o download/extração gerenciado usava `context.Background()`; um download iniciado podia continuar depois do fechamento do Tsunagu e tentar iniciar o FlareSolverr após o encerramento.
- `backend/internal/flaresolverr/manager.go` agora tem contexto de ciclo de vida cancelável, registro sincronizado de tarefas em segundo plano e espera dessas tarefas no `Shutdown()`. Download HTTP, extração ZIP/TAR e inicialização do processo são canceláveis.
- A criação do processo é sincronizada com o fechamento do ciclo de vida; depois que o shutdown fecha essa barreira, nenhuma chamada pode iniciar outro filho.
- O encerramento captura o canal de conclusão do único `cmd.Wait` e espera o reaper terminar depois de matar a árvore de processos. A remoção sincroniza com download/extração e inicialização para não apagar arquivos enquanto ainda estão sendo usados.
- `waitHealthy` exige que o processo filho gerenciado continue ativo; uma instância externa que responda na porta 8191 não pode ser adotada como Managed. A detecção de conflito direciona o usuário a fechar a instância ou escolher External.
- A mudança de modo durante a inicialização agora interrompe a espera e não deixa mensagem de erro obsoleta quando o usuário desativa o solver.
- Testes adicionados em `health_test.go` e `lifecycle_test.go`: cancelamento de tarefas no Shutdown, rejeição de novos trabalhos após shutdown e não adoção de listener que não pertence ao manager.
- `manager_process_linux_test.go` (build tag linux): inicia um processo auxiliar com um filho, executa o Shutdown e confirma que o manager espera a conclusão do processo gerenciado.
- Commits Tsunagu: `c7fa433ae8c4fa4208137758ca8403b25bca62aa` (ciclo de vida, cancelamento do download e processo), `31e74236e0739cc2c1f406ab2d4cf7a945956e88` (testes de cancelamento e ownership), `9791f4e39bc3895412d7099e8f2f9162bfc69d1d` (barreira contra spawn após shutdown), `1791f4c060e79ec9af3f5ad8d43745897a6628a7` (evita erro obsoleto após mudança de modo) e `6e799253eceba70e19a10f2c5c80961d7b9d23dc` (teste real de encerramento do processo e filho no Linux).
- CI da revisão adicional aprovado: run #50147124326 (push) e run #50147137986 (PR) concluíram com **success**. Backend build/vet/test, cross-compile e sandbox Gradle passaram; a revisão de ciclo de vida está validada por CI. A validação manual no Windows continua pendente.
- Ajuste final de janela no Windows, commit `a8bd414fe0b99af0337bd097090205322fc85744`: o helper `taskkill /T /F` também recebe `HideWindow`, evitando mostrar uma janela de console durante o encerramento. CI desse commit: #50154777804 (push) e #50154788900 (PR), ambas **success** em backend build/vet/test, cross-compile e sandbox Gradle.
- UX do sandbox corrigida nos commits `f697c6faf1a14824548d56db3362c0159e7ac95d` e `06624f2198b7cf6918951cc7e724c20ce12d05b5`: quando o solver está desativado e uma extensão encontra um desafio Cloudflare, a mensagem agora aponta para Configurações > Servidor e Managed/External, sem pedir configuração manual de `flaresolverr_url`. Teste garante a orientação nativa e confirma que o solver não é chamado nesse caso.
- Estado `STARTING` adicionado ao Manager no commit `8b3ae4d6bc066ccca55199c6d0930b2cdae1fd4e`, com teste de status em `56dd0c7f273d186166ca2de74ec26fb52f9e03ee`. Ele aparece enquanto o processo gerenciado já existe, mas ainda não respondeu ao endpoint `/health`, evitando exibir falsamente “Instalado” com botão “Iniciar”.
- Contrato GraphQL atualizado para aceitar `STARTING`: schema `21aa97d3d5b351ffe3c9564f47174e022978dc51`, modelo gerado `b9068bcda93f1f15351a54d9111f8a425cd1be2d` e teste de enum `7fad76d8fcae86f6c3f8751b9e037febb340bae7`. Moku acompanha o mesmo estado no tipo TS, painel e traduções en/zh-CN.
- CI Moku: #50156474150 e #50157464641 **success**, incluindo diagnóstico Svelte/TypeScript, testes, validação de traduções e build de produção.
- CI Tsunagu para o commit funcional `7fad76d8fcae86f6c3f8751b9e037febb340bae7`: push #50157087754 concluiu **success** em backend build/vet/test, cross-compile e sandbox Gradle. No PR #50157096536, backend build/vet/test e sandbox Gradle também concluíram **success**; o cross-compile ainda estava em execução na última verificação, sem falhas reportadas.
- A validação manual no Windows 10 continua pendente: instalação gerenciada, início automático, uso real por extensão, fechamento completo do processo e filhos, modo External e conflito da porta 8191. Não declarar a integração totalmente validada até esse teste.
- Branches atuais: Tsunagu `7fad76d8fcae86f6c3f8751b9e037febb340bae7`; Moku `c5d2d43f74701d3c93ae6d719b8f1b1321091d14`. PR Tsunagu #1 segue aberto como draft, base `main`, sem merge. Nenhum instalador foi gerado; nenhum banco ou dado de biblioteca foi alterado.
- PR Tsunagu #1 segue aberto como draft, sem merge e com base main. Nenhum instalador foi gerado, nenhum dado de biblioteca foi acessado/alterado.

## 51. FlareSolverr sempre ativo durante a sessão do Moku Desktop (17/12/2026)

### Requisito confirmado pelo usuário
- O FlareSolverr não pode iniciar apenas quando uma obra/capítulo que precisa dele é aberto. Ele deve estar ativo e saudável durante toda a sessão em que o Moku Desktop estiver aberto, para que pesquisa global, consultas de extensões, metadados e abertura de capítulos não dependam de inicialização sob demanda.
- A instância Gerenciada deve iniciar no ciclo de abertura do Moku, continuar ativa mesmo quando nenhuma obra está aberta, recuperar-se de uma saída inesperada e encerrar de forma limpa quando o Moku fechar.
- O modo External continua disponível para quem já mantém outra instância. Nesse modo o Tsunagu usa a URL externa; não assume propriedade nem tenta iniciar/reiniciar o processo de terceiros.

### Implementação no Tsunagu
- Commit `1badcd030ff0ecb3ceb80d0bb9f49d53cf4d8d8b`, branch `work/windows-desktop`.
- `backend/internal/flaresolverr/manager.go`: substituído o start assíncrono pontual por um supervisor único vinculado ao ciclo de vida do Manager. Em Managed, verifica o endpoint local `/health` continuamente (intervalo de 2 segundos), chama `EnsureRunning` quando o processo não está ativo/saudável e reinicia o processo gerenciado se ele terminar inesperadamente.
- Falhas de inicialização/saúde recebem backoff limitado (2–30 segundos), em vez de tentativas apertadas. O supervisor permanece inativo em External/Disabled e retoma quando a configuração volta para Managed.
- A supervisão usa o mesmo bloqueio de ciclo de vida, WaitGroup e contexto de cancelamento do Manager; Shutdown espera o supervisor terminar e impede novos processos após o fechamento.
- `backend/internal/server/server.go`: quando o processo é iniciado pelo Moku Desktop com `MOKU_KEEP_FLARESOLVERR_ACTIVE=1`, uma configuração antiga `disabled` é promovida para `managed` através do Store, persistindo a escolha. Configuração External não é sobrescrita. O padrão do Tsunagu standalone permanece inalterado.
- Criado `backend/internal/flaresolverr/supervisor_test.go`: no Linux com Python 3, inicia um servidor de saúde simulado como processo filho, encerra o primeiro PID e confirma que o supervisor inicia um segundo PID saudável. O teste é ignorado em plataformas que não executam esse fixture.
- Commit `79925b8edec4670e354e1acdd1a3db89ed572042`: a rota `SolveHandler` espera a primeira instalação gerenciada e só encaminha o desafio depois que o processo responde ao `/health`; o cliente `CloudflareInterceptor` aumenta `readTimeout` e `callTimeout` internos para 15 minutos para cobrir o download inicial. Assim, uma consulta global que encontre Cloudflare durante o primeiro download aguarda em vez de receber erro imediato.
- Commit `85c1ec30e6bc1460b48d17683a499044462fcb5d`: corrige o fixture da rota interna para simular corretamente uma chamada loopback.
- Commit `93480af2e013998b388cad23d748950555db2f6e`: `waitManagedReady` passa a observar o processo/health-check, enquanto instalação, criação e reinício continuam sob responsabilidade exclusiva do supervisor; isso evita múltiplas chamadas concorrentes burlarem o backoff. Conflito de processo alheio na porta gerenciada continua sendo reportado para o usuário escolher External.
- Novo teste `TestSolveHandlerWaitsForInitialManagedInstall` simula a chegada do binário após a primeira requisição ser recebida e confirma que a rota espera o serviço saudável e encaminha a resposta sem erro prematuro.
- Commit `8b062805a720c18108551ddc5cce336fca6979aa`: corrige o script shell do fixture para gravar novas linhas reais (em vez de `\\n` literal), permitindo que o teste execute o processo filho Linux.

### Implementação no Moku
- Commit `ac2c88337a8c03ccc9aaa935f0b1127e7b3a8fa4`, branch `work/windows-desktop`.
- `src-tauri/src/backend.rs`: o Tsunagu lançado pelo Moku recebe `MOKU_KEEP_FLARESOLVERR_ACTIVE=1`.
- `ServerSettings.svelte`: o seletor passa a oferecer Managed e External, sem Desativado. Foram removidos os botões e a função de remoção/desativação do solver Gerenciado; os controles de retry/instalação e teste de External permanecem.
- `en.json` e `zh-CN.json`: a descrição do modo Managed informa que o serviço fica ativo e é reiniciado automaticamente enquanto o Moku está aberto.

### CI e estado atual
- Moku Actions #178 / run `50161390631`, no commit `ac2c88337a8c03ccc9aaa935f0b1127e7b3a8fa4`: **success** — checagem Svelte/TypeScript, testes, validação de traduções e build estático.
- Tsunagu Actions #151 / run `50161334757` (PR), no commit `1badcd030ff0ecb3ceb80d0bb9f49d53cf4d8d8b`: **success**. Backend `build / vet / test`, cross-compile (Windows amd64/arm64, macOS amd64/arm64, Linux amd64/arm64) e sandbox Gradle passaram. O log do backend confirma `backend/internal/flaresolverr` com testes executados e resultado `ok`.
- Tsunagu Actions #150 / run `50161323480` (push), mesmo commit: **success** em sandbox Gradle, backend `build / vet / test` e cross-compile. Os dois eventos (push #150 e PR #151) terminaram com sucesso.
- Os workflows intermediários #152–#157 falharam no teste `TestSolveHandlerWaitsForInitialManagedInstall`: o fixture gravava o shell script com `\\n` literal, e o Linux reportou `fork/exec ... no such file or directory`; o log mostra o teste expirando em 8 segundos. A correção está no commit `8b062805a720c18108551ddc5cce336fca6979aa`.
- No head `8b062805a720c18108551ddc5cce336fca6979aa`, Actions #158 / run `50164124820` (push) e #159 / run `50164133877` (PR): **success integral** em `go build ./...`, `go vet ./...`, `go test ./...`, cross-compile Windows/macOS/Linux e sandbox Gradle em ambos. O teste `TestSolveHandlerWaitsForInitialManagedInstall` passou.
- O primeiro uso em uma instalação sem FlareSolverr exige download e extração da release oficial v3.5.2. O Tsunagu mantém a API disponível durante esse download inicial; a disponibilidade saudável só existe após a conclusão da instalação e do health-check. Nos próximos inícios, o binário já instalado é iniciado automaticamente.
- Validação manual no Windows 10/11 continua pendente; não houve teste local de processo, extensões, busca global, abertura de capítulo nem encerramento completo nesta rodada.
- Nenhum instalador foi gerado. Nenhum repositório original, branch main, banco do Suwayomi, backup ou dado da biblioteca foi modificado.

### Próxima tarefa
Executar a sequência de validação Windows descrita em `## 11. Estado atual e próxima tarefa exata`. Após os resultados, atualizar este documento nos dois forks com o estado do CI e da validação manual.

## 52. Pesquisa global e Popular — relevância, idiomas, fontes fixadas e aliases (17/12/2026)

### Objetivo e decisões preservadas
- Melhorar a qualidade e a navegação da busca global sem remover resultados válidos, fundir obras de fontes diferentes nem alterar os identificadores de origem.
- Respeitar a preferência global de idioma no Popular e manter fontes multi-idioma `ALL` elegíveis.
- Colocar fontes fixadas no topo da busca global, preservando a ordem em que o usuário as fixou; depois ordenar pelas prioridades de idioma já configuradas e, por fim, pelo nome da fonte.
- Exibir resultados em faixas horizontais independentes por extensão, com rolagem horizontal própria; não transformar uma fonte com mais capas em dominante da mistura.
- Usar nomes alternativos já armazenados no Tsunagu para melhorar a relevância, mas manter o título principal como sinal mais forte quando a pontuação for equivalente.

### Implementação no Moku
- Commit `819e974cddd46a46fc0bd948010c7db4b756d720`: `filterSourcesByPreferredLanguage` aplica `preferredExtensionLang` ao pool do Popular; mantém fontes `ALL`; quando o idioma preferido não existe entre as fontes instaladas, usa fallback determinístico para o primeiro idioma concreto disponível. `rankSearchResultsByTitle` adiciona relevância por título exato/normalizado, prefixos, frases contidas e fuzzy conservador; a função não elimina resultados. Cobertura adicionada em `searchFilter.test.ts`.
- Commit `5e17426cada8682789adc4b469924e419e815380`: `orderKeywordSources` prioriza `pinnedSourceIds` na ordem do usuário, depois a prioridade de idioma e o nome da fonte. Filtros de participação/idioma continuam sendo aplicados antes da ordenação, portanto uma fonte desativada ou filtrada não reaparece por estar fixada. `KeywordTab.svelte` apresenta cada grupo numa faixa horizontal de cards com rolagem/snap independente. `coverFirst` é aplicado por fonte antes da intercalação do Popular; a lista intercalada não é reordenada globalmente.
- Commit `7c7710c13618272d6df02f0b99aa8e818bc8e653`: a query GraphQL de keyword search no adaptador Moku solicita `names { name origin kind }`; `SearchResult` passa a aceitar `names`; `toBrowseManga` propaga nomes à camada de UI; o ranking considera título principal e nomes alternativos de origem/metadados. O título principal pontua acima de um alias equivalente (por exemplo, título exato = 100; alias exato = 94); um alias exato pode superar um título principal apenas parcial. Correspondências aproximadas têm peso menor. Nenhum resultado é removido ou deduplicado entre extensões.
- O campo `Manga.names` já existia no modelo do Moku; esta etapa passa a preenchê-lo a partir da resposta GraphQL da busca global.

### Implementação no Tsunagu
- O arquivo `backend/internal/api/graph/names.graphqls` já declara `TitleName` e `extend type Media { names: [TitleName!]! }`; o campo já é servido por `backend/internal/api/graph/names.resolvers.go`, `model.TitleName`, o `NamesByMedia` DataLoader e a query SQL `ListTitleNamesByMediaIDs`. Não é necessário alterar o schema nem o código do Tsunagu para expor esse campo.
- A lista reúne nomes de fontes associadas à mesma obra e aliases já armazenados pelos provedores de metadados, carregados em lote. Não inventar aliases para resultados recém-chegados sem associação ou nomes persistidos.
- Moku solicita `names { name origin kind }` somente no keyword `search`; Popular/Latest e demais consultas não recebem esse campo adicional nesta etapa.
- Commit experimental `9acaa470ad3c9702f52ed29e3a299cba9741fd38` repetiu `TitleName` e `Media.names` em `schema.graphqls`, embora já estivessem declarados em `names.graphqls`. Actions #160/#161 falharam com `Cannot redeclare type TitleName`.
- Commit corretivo `873771768598d186f43c8c0154a49af2a20d18ba` restaura `backend/internal/api/graph/schema.graphqls` ao conteúdo anterior, preservando a extensão válida em `names.graphqls`.

### CI e estado atual
- Moku Actions #180 / run `50174543206`, commit `819e974cddd46a46fc0bd948010c7db4b756d720`: **success** em diagnóstico Svelte/TypeScript, verificação de traduções, testes unitários e build estático.
- Moku Actions #181 / run `50174992752`, commit `5e17426cada8682789adc4b469924e419e815380`: **success** nas mesmas quatro etapas.
- Moku Actions #182 / run `50175826540`, commit `7c7710c13618272d6df02f0b99aa8e818bc8e653`: **success** em diagnóstico Svelte/TypeScript, traduções, testes unitários e build estático.
- Tsunagu Actions #160 / run `50175707129` (push) e #161 / run `50175716191` (PR), commit `9acaa470ad3c9702f52ed29e3a299cba9741fd38`: **failure** nos dois por `Cannot redeclare type TitleName` em `schema.graphqls`; sandbox Gradle passou, backend falhou e cross-compile foi skipped. A causa foi a declaração duplicada descrita acima, não o resolver/DataLoader existente.
- Commit corretivo Tsunagu `873771768598d186f43c8c0154a49af2a20d18ba` restaura apenas `backend/internal/api/graph/schema.graphqls`; Actions #162 / run `50176704864` (push) e #163 / run `50176711381` (PR) concluíram com **success**, incluindo backend build/vet/test, cross-compile e sandbox Gradle.
- Nenhum instalador foi gerado. Nenhum repo original, branch `main`, banco Suwayomi, backup ou dado da biblioteca foi modificado. A validação manual no Windows continua pendente.

### Próxima tarefa
A validação de CI após o revert está concluída (#162 push e #163 PR verdes). A próxima etapa é a validação manual descrita na seção 11: aliases fonte/metadados na busca global, prioridade de fonte fixada, idiomas/ALL, faixas horizontais, paginação e preservação de duplicatas entre extensões. Manter FlareSolverr always-on e validar seu ciclo de vida completo, sem tocar na biblioteca original.


## 53. CI corretivo verde e revisão estática da busca global (18/12/2026)

### Verificação do Tsunagu
- Actions #162 / run `50176704864` (push) e #163 / run `50176711381` (pull request) concluíram com **success** no commit corretivo `873771768598d186f43c8c0154a49af2a20d18ba`.
- Os dois workflows validaram backend build, vet, testes, cross-compile e sandbox Gradle. A falha #160/#161 permanece registrada como tentativa intermediária causada pela declaração duplicada de `TitleName`; a correção não alterou o resolver ou o arquivo `names.graphqls`, que já continham a implementação correta.
- O head atual inclui somente commits de documentação depois do commit testado; não houve mudança funcional após os dois CI verdes.

### Revisão estática dos caminhos Moku
- `Search.svelte`: o idioma preferido, o fallback e as fontes `ALL` são aplicados em `popularSources`; as fontes desativadas para Popular são removidas antes de `popularStart`, que reinicia resultados e cursores quando o conjunto muda.
- `KeywordTab.svelte`: fontes desativadas e idiomas selecionados são filtrados antes da ordenação por fontes fixadas, prioridade de idioma e nome. A ordenação não reintroduz fontes filtradas.
- A query keyword em `discovery.ts` solicita `names { name origin kind }`; `toBrowseManga` propaga `names` para a UI; o ranking considera aliases sem substituir a relevância do título principal.
- A paginação mantém resultados separados por extensão e deduplica IDs repetidos apenas dentro da própria fonte. Títulos iguais vindos de extensões diferentes continuam representados separadamente.
- Não foi encontrada regressão evidente nesses trechos na revisão estática. Isso não substitui a validação visual/funcional no Windows nem uma execução local independente dos testes.

### Estado e próxima etapa
- Moku Actions #182 / run `50175826540`: **success** em Svelte/TypeScript, traduções, testes unitários e build estático.
- Tsunagu Actions #162 e #163: **success** conforme acima.
- As duas cópias deste arquivo devem permanecer byte a byte idênticas.
- Próxima etapa: executar no Windows Desktop os testes manuais da seção 11 usando apenas o Moku Test isolado. Não gerar instalador por esta atualização de documentação; não tocar em dados originais do Suwayomi; manter o PR Tsunagu #1 aberto em draft, sem merge.


## 54. Build do instalador Windows de teste — execução #12 (18/12/2026)

### Build disparada
- Commit Moku `8281c10880eb8ba9a791e4d96e57bf220d1b7c89`: `ci(windows): build revision-tagged isolated test installer`.
- O arquivo `.github/workflows/windows-test-build.yml` foi atualizado somente para identificar o artefato com o SHA do commit que está sendo compilado; a mudança também disparou o gatilho automático de build.
- GitHub Actions **Windows Test Installer #12**, run `50218059565`: https://github.com/mYagoSec/Moku/actions/runs/50218059565
- Na última verificação, checkout Moku/Tsunagu, instalação Go/Rust/pnpm/Node, dependências, compilação do backend Tsunagu e download/verificação dos hashes do sandbox Java estavam **success**. A etapa `Build isolated Windows desktop app` ainda estava `in_progress`; upload do artefato ainda não executado. Nenhum instalador está disponível enquanto esse passo não terminar.
- O CI frontend Moku #183 / run `50218059840` foi também iniciado pelo mesmo commit; não é o workflow de instalador e não publica o .exe.

### Isolamento e instruções para o teste manual
- O workflow compila Moku e Tsunagu das branches `work/windows-desktop` dos forks e cria um NSIS Installer chamado Moku Test.
- `src-tauri/tauri.windows.conf.json` muda o Tauri identifier para `io.github.MokuProject.Moku.Test`; `MOKU_TEST_BUILD=1` direciona o banco Tsunagu à pasta de configuração específica do Moku Test, em vez da pasta compartilhada usada pela instalação normal.
- Fechar o Moku normal antes de abrir o Moku Test para evitar conflito entre instâncias/portas locais. Não importar o backup real nem selecionar a pasta de dados original; usar somente a base isolada.
- Quando a execução #12 terminar com sucesso, o download estará na seção **Artifacts** da página acima, com nome `Moku-Test-Windows-x64-<SHA>`. Extrair o ZIP e executar o instalador NSIS de dentro dele. O artefato terá retenção de 14 dias.
- Esta build ainda não está aprovada funcionalmente pelo usuário; o instalador é necessário para iniciar a validação manual de FlareSolverr e busca global.

### Próximo estado
- Confirmar a conclusão da execução #12, verificar o artefato publicado e então registrar o resultado final.
- Nenhum instalador de release foi criado; nenhum código upstream, branch `main` ou dado original do Suwayomi foi modificado.


## 55. Diagnóstico do teste Windows: incompatibilidade sandbox/backend e desempenho (18/12/2026)

### Sintomas relatados pelo usuário
- Depois de reinstalar o Moku Test e importar o backup anterior, a biblioteca demora a abrir e carregar capas; o usuário observou aproximadamente 20% de CPU.
- A biblioteca revelava os cartões progressivamente em lotes de 48 ao rolar, sem uma barra lateral de rolagem explícita.
- A tela de extensões demorava a mostrar as extensões instaladas.
- A busca global mostrava zero fontes e a abertura de qualquer obra falhava com `Could not load series. Internal system error.`; não era possível testar leitura.
- O usuário já havia reinstalado de forma limpa e importado o próprio backup. Não atribuir esses sintomas à necessidade de desinstalar primeiro nem mandar apagar dados/importar novamente.

### Causa de empacotamento confirmada
- O instalador #12 compilava o backend Go do fork, mas baixava `sandbox.jar` da release upstream `moku-project/Tsunagu v0.9.0`.
- O sandbox da release upstream não continha as alterações recentes do fork para registrar e resolver as variantes de fonte por `Source ID`/idioma. O Go backend e o sandbox, portanto, não eram da mesma revisão.
- O problema é uma falha real do workflow de build, não uma ação incorreta do usuário. É uma causa forte para a perda de resolução das fontes importadas e a ausência de capítulos, mas o erro de abertura ainda precisa ser confirmado na retestagem Windows depois da correção.
- A migração `0036_relink_imported_language_sources.sql` possui triggers que relinkam `media_sources` importadas quando as variantes com Source ID são persistidas. Isso torna a descoberta correta de variantes especialmente importante para backups Mihon/Suwayomi.

### Correções no Moku
- Commit `005031e36e2082e0fe0b88eaa6372a80801638e8`: workflow compila `sandbox.jar` diretamente do checkout do fork com Java 21/Gradle; só o runtime Java é baixado da release upstream e tem seu SHA-256 verificado. A biblioteca renderiza todos os itens que já vieram da consulta; prioriza as primeiras 12 capas e deixa as demais com carregamento lazy, evitando um burst de centenas de imagens. Foi adicionada barra de rolagem visível.
- Commit `9fc2503df1d51480be38cd20aebb08b50ab16f4e`: corrigida a chamada Gradle no PowerShell e adicionada validação explícita do exit code.
- Commit `f4685d78588f3205d5c0f6219c609b732c444714`: consulta auxiliar de contagens da biblioteca não bloqueia a exibição das extensões e falhas dessa consulta são tratadas.
- Commit `93f656e20261e8049386f7c1436400cac90b16b5`: workflow fixa o checkout do Tsunagu em `f109c685c1061ca31050ae8b3800f36501ca70b4`, garantindo que backend e sandbox sejam compilados do mesmo SHA.

### Correções no Tsunagu
- Commit `1b8825f0849994b04d4b3faa38568edbe2dcde1a`: descoberta de variantes em uma chamada batch ao sandbox, em vez de uma chamada gRPC por extensão.
- Commit `29a3144875509369a454f9782b07901b9f588657`: descoberta/carga inicial de variantes mantida em cache thread-safe por processo; instalações e atualizações continuam podendo atualizar o catálogo; falha global permite retry.
- Commit `f109c685c1061ca31050ae8b3800f36501ca70b4`: ordenação de imports do teste, revisão exata fixada pelo instalador #15.

### Validação CI e artefatos
- Moku frontend CI #184 (`50268635017`), #185 (`50269281533`), #186 (`50270465038`) e #187 (`50271817072`) concluídos com sucesso.
- Tsunagu CI #165 (`50269580071`) passou no backend e sandbox para a revisão batch anterior. Para a revisão final `f109c685`, os runs #168 (`50271015631`) e #169 (`50271021978`) passaram em `go build`, `go vet`, `go test` e testes Kotlin; cross-compile estava em andamento na última verificação.
- Windows Test Installer #14, run `50269281490`, concluído com sucesso. Artefato `Moku-Test-Windows-x64-9fc2503df1d51480be38cd20aebb08b50ab16f4e`, ID `17214173466`, SHA-256 `bc2c7263cb8a35a42e81a8a043ef57cafcd51c5b37212e1a28b6f1a6b4617d3c`, expira em 01/01/2027. Este artefato já contém o sandbox compatível e as mudanças de biblioteca, mas seu checkout Tsunagu era `1274ba651520a145c7bb98233e45568f7eae822f`; ainda não contém o cache de descoberta por processo.
- Windows Test Installer #15, run `50271816979`, disparado pelo commit `93f656e20261e8049386f7c1436400cac90b16b5` e fixa o Tsunagu exato `f109c685c1061ca31050ae8b3800f36501ca70b4`. Na última verificação, checkout, compilação Go do backend e preparação Java/Gradle estavam concluídos; build do sandbox JAR ainda estava em andamento. Não registrar o #15 como disponível até o upload terminar.

### Reteste manual pendente
- Não foi possível confirmar visualmente no Windows a abertura das obras, o relink dos itens do backup, o número de fontes, o tempo das capas ou o uso de CPU. CI verde não substitui esse teste.
- Quando houver novo teste, instalar o Moku Test atualizado por cima da versão Moku Test existente; não é necessário desinstalar, apagar perfil ou importar o backup outra vez. Preservar os dados normais do Suwayomi e não usar/alterar a instalação normal do Moku.
- Se a ficha de uma obra ainda falhar, coletar as últimas linhas de `%APPDATA%\\io.github.MokuProject.Moku.Test\\Tsunagu\\tsunagu.log` antes de qualquer limpeza de dados.
- Nenhuma release foi publicada, nenhum código upstream ou branch `main` foi alterado e nenhum dado original do Suwayomi foi tocado.

## 56. Reteste limpo reportado pelo usuário — 18/12/2026

O usuário informou que fez uma instalação limpa de teste: desinstalou a versão anterior, apagou os dados do perfil de teste, adicionou novamente o repositório e instalou apenas duas fontes/variantes para isolar o problema: uma `All` e outra `PT-BR` (BTBR). Não importou o backup e não testou uma instalação por cima nessa reprodução. Portanto, os erros abaixo não podem ser atribuídos somente à importação do backup nem à atualização sobre dados antigos.

Problemas reproduzidos pelo usuário:
- Filtros da fonte PT-BR falham com o erro GraphQL: `Fields "state" conflict because they return conflicting types "Int!" and "String!". Use different aliases on the fields to fetch both if this was intentional.`
- Abertura de uma obra mostra `Could not load full details — showing cached data`; a página Series Details não carrega capa/detalhes/capítulos e mostra `Could not load series — Internal system error`.
- A aba Tags, ao tentar um filtro como Comedy, mostra `couldn't load native filters from SQLite source`.
- O usuário não conseguiu confirmar se FlareSolverr está funcionando.
- O seletor de idiomas apresenta idiomas que o usuário não pretende usar. Ele quer uma apresentação simplificada (principalmente All, English e PT-BR), sem impedir que fontes com conteúdo em outros idiomas continuem acessíveis por All.
- A busca global precisa permitir alternar entre mostrar apenas fontes com resultados e mostrar também fontes sem resultados, deixando estas últimas abaixo das que encontraram resultados.
- O usuário também quer uma preferência de idioma configurável por fonte, semelhante ao controle que conhece do Suwayomi.

## 57. Correção Moku — conflito GraphQL dos filtros

Commit `6d3230866630af96e2c7941e9c0e9e2e1b7c62c9` (`fix(filters): alias GraphQL union state fields`) na branch `work/windows-desktop`:
- A consulta de filtros agora usa aliases GraphQL distintos para os campos de estado com tipos incompatíveis: `selectState`, `textState`, `checkboxState` e `triState`.
- A camada de descoberta normaliza esses aliases de volta à propriedade comum `state` esperada pelos controles da interface, incluindo filtros em grupos aninhados.
- Foram adicionados testes para os aliases, normalização dos quatro tipos, dados inválidos e profundidade dos grupos.
- O schema GraphQL do Tsunagu foi mantido intacto: os diferentes tipos de `state` no schema são intencionais; o erro estava na seleção GraphQL do frontend Moku. A mesma consulta alimenta os filtros nativos das fontes e da aba Tags.

Validação: Moku Desktop Validation #189, run `50363143598`, concluído com sucesso em `6d32308`. Passaram os diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build de produção.

## 58. Correções Moku — resolução de obra com biblioteca vazia/estado desconhecido

Foram feitas duas correções pequenas e separadas no caminho de abertura de obras encontradas em fontes:
- Commit `ad6c41c1390b4d5b32f09241304d04aa26139e04` (`fix(series): sync source for empty libraries`): `SeriesDetail` passou a distinguir uma biblioteca vazia já carregada de uma biblioteca ainda em carregamento. Antes, `items.length === 0` deixava a associação indefinida e podia impedir a sincronização explícita da fonte.
- Commit `2b0ab906d137093c1f837cc4ae002cd7abbc0a50` (`fix(series): resolve source when library state is unknown`): `loadSeries` agora solicita a resolução explícita na fonte sempre que a obra não está comprovadamente salva na biblioteca (`inLibrary !== true`). Só pula essa resolução quando a associação à biblioteca é confirmada.

Validações:
- Moku Desktop Validation #190, run `50363595477`, passou integralmente em `ad6c41c`.
- Moku Desktop Validation #191, run `50363940354`, passou integralmente em `2b0ab90`.

Limitação importante: essas correções removem um caminho conhecido que podia deixar a obra apenas com os dados provisórios do resultado de busca. Elas ainda precisam de reteste manual com as fontes All e PT-BR. Não há evidência de execução real no Windows nesta etapa que permita afirmar que todo o erro `Internal system error` foi eliminado. Se continuar, o próximo diagnóstico deve partir do erro GraphQL/servidor real e do log, sem apagar perfil ou banco de dados.

## 59. Busca global — visibilidade e ordenação das fontes

Commits:
- `114895fd065faf96ae2769c1648919b08d3c6f08` (`feat(search): toggle empty source groups`).
- `78bb8f53a876ab662c5b5ed0639925905f719ecd` (`fix(search): correct empty state icon path`).

Comportamento implementado em `KeywordTab.svelte`:
- A busca continua consultando todas as fontes instaladas que estejam habilitadas e dentro dos idiomas selecionados; não foi reduzida para apenas uma fonte.
- Fontes com resultados aparecem primeiro.
- Fontes ainda carregando ou que retornaram erro ficam depois dos resultados.
- Fontes que terminaram sem resultados ficam por último.
- Por padrão, as fontes sem resultados ficam ocultas. O botão `Show all sources` permite exibi-las; o botão alterna para `Only sources with results`.
- Quando o usuário mostra todas as fontes, cada fonte vazia recebe a mensagem de ausência de resultados.
- Foram adicionadas traduções para inglês e chinês e testes unitários para a ordenação estável dos grupos.

Validação final: Moku Desktop Validation #193, run `50364781697`, concluído com sucesso no commit `78bb8f5`. Passaram diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build de produção. O run #192, associado ao commit intermediário `114895f`, foi cancelado quando a correção visual seguinte atualizou a branch; não foi uma falha de teste. O run #193 validou o estado final.

## 60. Estado atual dos dois forks e Actions

Moku:
- Branch de desenvolvimento: `work/windows-desktop`.
- Último commit funcional (código): `5eab2a331d32385bbf5417d3d3f6dbbf1fe3577b`, validado pelo Moku Desktop Validation #208. O HEAD posterior da branch pode incluir commits exclusivamente documentais.
- Último CI de código: #208 / `50371205778`, sucesso (diagnósticos, traduções, testes unitários e build de produção). O run #209 é apenas a validação do commit documental.
- Sem instalador gerado para estas alterações pequenas.
- Alterações desta sessão limitadas aos arquivos do frontend Moku listados acima e aos testes/traduções correspondentes.

Tsunagu:
- Branch de desenvolvimento: `work/windows-desktop`.
- Último commit funcional (código): `ee31876aefe5c8d3c833b31c70ba03585326d823`; commits posteriores nesta sessão atualizaram apenas o PROJECT_CONTEXT.md. Nenhum código do Tsunagu foi alterado: o conflito GraphQL estava na consulta do Moku e as correções de abertura identificadas também estavam no frontend.
- CI: #170 / `50272720835` passou no código `ee31876`; #171 / `50365175573` e #172 / `50366190023` também concluíram com sucesso, incluindo build/vet/test, cross-compile e sandbox Gradle.
- PR #1 continua como draft/validação; não foi mesclado nem alterado nesta sessão.

Os dois arquivos `PROJECT_CONTEXT.md` devem permanecer byte a byte idênticos. Esta atualização está sendo gravada com o mesmo texto nos dois forks.

## 61. Pendências e ordem de trabalho

1. Retestar primeiro os bloqueios com o perfil de teste existente e somente as duas fontes All e PT-BR: abrir a fonte PT-BR e validar seus filtros; abrir Tags e validar filtros nativos; fazer uma busca global e alternar entre mostrar/ocultar fontes vazias; abrir uma obra e confirmar capa, detalhes e capítulos. Não é necessário importar backup para esse primeiro teste.
2. Se a obra continuar falhando, coletar a mensagem completa da resposta GraphQL e as linhas correspondentes de `%APPDATA%\\io.github.MokuProject.Moku.Test\\Tsunagu\\tsunagu.log`. A consulta `mangaInfo/resolveMedia` e a consulta `libraryEntry/media` devem ser diferenciadas no log para identificar se a falha ocorre ao buscar detalhes, sincronizar capítulos ou carregar a ficha armazenada. Não apagar dados para coletar o log.
3. Verificar FlareSolverr de ponta a ponta: estado reportado pelo backend, conexão/health-check, configuração do usuário e uma fonte realmente protegida por Cloudflare. A existência da consulta GraphQL de status, sozinha, não comprova que a resolução está operacional.
4. Preferências globais All/EN/PT-BR, ordem global e exibição independente das variantes foram implementadas no Moku; ver seções 65–68. Falta reteste manual no Windows.
5. Só depois de os fluxos de instalação limpa, filtros e abertura estarem estáveis, retomar os testes de importação/backup e as melhorias de performance de carregamento inicial.

Nenhum repositório original/upstream, branch `main` ou dado original do Suwayomi foi alterado. Nenhuma instalação normal do Suwayomi foi usada como ambiente de teste.
## 62. Isolamento da consulta de detalhes e sincronização de capítulos — 18/12/2026

Commit Moku 9bdd23f39d1677a0d68c564c789121666b591f57 (fix(series): isolate chapter sync from title details), branch work/windows-desktop:
- A consulta libraryEntry/media deixou de solicitar o campo Media.chapters. No Tsunagu, esse resolver pode disparar uma sincronização remota e devolver erro. Como o campo no schema é não-nulo ([Chapter!]!), uma falha nessa resolução podia invalidar a resposta inteira do objeto Media, não apenas a lista de capítulos.
- Foi adicionada ao adaptador Moku a query raiz chapters(mediaId), que lê os capítulos já armazenados sem iniciar outra sincronização.
- O carregamento de capítulos usa a mutation existente syncChapters(mediaId) em uma operação GraphQL separada. Se a sincronização falhar, tenta carregar os capítulos armazenados; a falha continua registrada no estado de capítulos, em vez de derrubar os detalhes da obra.
- Obras locais e títulos cuja extensão foi removida usam diretamente a leitura dos capítulos armazenados.
- LibraryEntry.chapters passou a ser opcional porque a consulta de detalhes não traz mais capítulos. ingestEntry só ingere capítulos quando um chamador realmente os fornece.
- A resolução explícita de detalhes via mangaInfo passou a usar includeChapters: false; o carregamento de capítulos fica isolado no fluxo próprio.

Validação: Moku Desktop Validation #195, run 50365844354, concluído com sucesso em 9bdd23f. Diagnósticos Svelte/TypeScript, checagem de traduções, testes unitários e build de produção passaram.

O Tsunagu não exigiu alteração de código: já fornece a query raiz chapters(mediaId) e a mutation syncChapters(mediaId). A mudança do Moku passou a utilizá-las sem alterar schema, sincronização de banco ou dados originais.

## 63. CI e continuidade após a separação de capítulos

- Moku: o código funcional atual é `5eab2a331d32385bbf5417d3d3f6dbbf1fe3577b`, validado pelo run #208 (`50371205778`) com sucesso.
- Tsunagu: o código funcional permanece em `ee31876aefe5c8d3c833b31c70ba03585326d823`. Os runs #170 (`50272720835`), #171 (`50365175573`) e #172 (`50366190023`) terminaram com sucesso; #171/#172 também concluíram cross-compile e sandbox Gradle tests.
- A última alteração de código foi somente no Moku. O Tsunagu permaneceu sem alterações de código.
- Os dois arquivos PROJECT_CONTEXT.md foram confirmados byte a byte idênticos, com blob SHA `afc0b8b7a00cf60749417531bd00e81749621a95`.

## 64. Próximas verificações prioritárias

1. Testar em Windows com as fontes All e PT-BR: filtros da fonte, aba Tags, abertura da obra, presença de capa/detalhes e lista de capítulos. Confirmar também que uma falha de sincronização de capítulos deixa a ficha visível e apresenta o erro somente na seção de capítulos.
2. Se a ficha ainda falhar, coletar a resposta GraphQL e o trecho de %APPDATA%/io.github.MokuProject.Moku.Test/Tsunagu/tsunagu.log, sem limpar o perfil.
3. Verificar operacionalmente FlareSolverr (conexão, health-check, estado exibido e uma fonte protegida por Cloudflare); a mera existência dos campos/consultas GraphQL não prova que a resolução está funcionando.
4. Preferências globais de idioma (All, EN, PT-BR), ordem global e exibição independente das variantes foram implementadas em Moku; ver seções 65–68. Falta reteste manual no Windows.
5. Só depois de confirmar os fluxos limpos, filtros e leitura, voltar a testes de importação do backup e desempenho.

Nenhum instalador foi gerado. Nenhum repositório original/upstream, branch main ou dado original do Suwayomi foi alterado.
## 65. Clarificação final do seletor global de idiomas — 18/12/2026

O usuário confirmou que a fala anterior reconhecida como “BTBR” era uma transcrição incorreta: o idioma pretendido é PT-BR.

Comportamento desejado:
- Uma configuração global do Moku, semelhante à preferência global de idiomas do Suwayomi, e não um seletor separado para cada busca.
- As únicas opções exibidas e controláveis são All, English (en) e Português (Brasil) (pt-br). Os três vêm ativos por padrão.
- A ordem inicial é PT-BR → English → All; o usuário pode ativar/desativar cada idioma e reordenar as três opções.
- All é uma variante real e independente da mesma fonte. Não é um curinga que substitui EN ou PT-BR nem torna variantes concretas desativadas visíveis. Quando uma extensão oferece XComic All, XComic EN e XComic PT-BR, as três devem aparecer separadamente se estiverem ativadas.
- All representa conteúdo em qualquer idioma, incluindo obras em japonês presentes na variante All. Variantes específicas só aparecem quando o catálogo da extensão realmente as fornece.
- A preferência global deve valer para Popular, busca global por palavra-chave, Tags, navegação direta de fontes e gestão/biblioteca de extensões.

## 66. Implementação das preferências globais no Moku

Commits funcionais na branch work/windows-desktop:
- `614176345db17922a6ce30f3acd5c72476134ffa` — adiciona `enabledExtensionLangs` e `extensionLanguageOrder` ao Settings, normalização/migração e testes da seleção global.
- `48fe5fbefc82a53d6e71fb6cbc21ad6a6e8b0369` — adiciona em General Settings os toggles All/English/PT-BR e controles para mover cada opção para cima/baixo; textos em inglês e chinês.
- `6c49433b2eb1009dc189c30e6acf75c6546aad25` — o pool de fontes da busca é filtrado pelas variantes globalmente ativadas e ordenado pela preferência. Popular e Tags usam o mesmo pool. A busca por palavra-chave inicia com todas as variantes globalmente ativadas selecionadas; suas opções avançadas continuam permitindo uma seleção mais restrita para uma busca individual.
- `65f205f3284da7b937211ffd51886f278b45eae3` — a aba Sources deixa de colapsar variantes pelo nome ou escolher automaticamente uma única língua; cada variante ativa aparece como linha independente com badge de idioma. O seletor local antigo foi removido.
- `8b22cd25bffab555a8c5d93d1aa521830ab4ed74` — o gerenciador de extensões aplica o mesmo filtro/ordem global, preserva variantes distintas na paginação e evita deduplicar somente por packageName.
- `1ee887ececdab8a90aa216b944f4ca1e9008a0d8` — corrige os imports dos novos helpers nos testes e remove estilos obsoletos do antigo seletor de idioma.
- `58be8cae8ed513fcae4710b79766e081e2ca8771` — preserva o comportamento anterior dos pins depois que uma tentativa de tornar a prioridade de idioma superior aos pins quebrou testes existentes. Resultado final: fontes não fixadas seguem a prioridade global; fontes fixadas continuam sendo uma exceção manual e seguem sua ordem de pin.
- `9545a9595d5ad026a7d98663221e09ab709dbc57` — extrai agrupamento de variantes para o módulo puro `extensionGrouping.ts`, permitindo testá-lo sem carregar traduções JSON da interface no executor Node.
- `5eab2a331d32385bbf5417d3d3f6dbbf1fe3577b` — variantes que compartilham o mesmo packageName continuam visíveis no card como idiomas distintos, mas não repetem ações de instalar/remover/atualizar para o mesmo pacote.

Detalhes técnicos:
- `sourceParticipation.ts` exporta `normalizeGlobalSourceLanguageSettings`, `filterSourcesByGlobalLanguages` e `orderSourcesByGlobalLanguage`. O normalizador aceita aliases de idioma, limita as opções controláveis a All/EN/PT-BR e mantém uma ordem completa mesmo quando algum idioma está desativado.
- `preferredExtensionLang` continua sincronizado com o primeiro idioma ativo para compatibilidade com configurações/referências antigas; a nova fonte de verdade são `enabledExtensionLangs` e `extensionLanguageOrder`.
- `Search.svelte` filtra e ordena o pool de variantes antes de encaminhá-lo às abas; mudanças no pool invalidam o cache de fontes/tags e reiniciam a paginação do Popular.
- `KeywordTab.svelte` consulta cada variante ativa separadamente e mantém grupos por source ID. Os botões de prioridade da busca avançada agora atualizam a ordem global de idioma.
- `SourceTab.svelte` mostra cada source ID ativo separadamente e seu badge de idioma. Variantes fixadas continuam obedecendo à ordem manual de pins.
- `Extensions.svelte` mantém o offset de paginação bruto, deduplica por packageName + lang e aplica o conjunto global às extensões instaladas/disponíveis. `extensionGrouping.ts` mantém as variantes do mesmo pacote agrupadas e ordenadas pelo idioma global; `ExtensionCard.svelte` exibe cada idioma sem duplicar ações de pacote.
- A aba Tags recebe `allSources` já filtrado e ordenado. A alteração do conjunto de source IDs invalida o cache usado para os filtros/tags.
- All é filtrado como uma variante exata. Habilitar All não habilita EN/PT-BR; habilitar EN/PT-BR não substitui All.
- O Tsunagu não recebeu alterações de código nesta etapa: o backend já descobre e expõe variantes independentes com IDs específicos por Source ID/idioma. O Moku passou a consumir essas variantes de forma consistente.

## 67. Testes e estado dos GitHub Actions

Moku:
- Moku Desktop Validation #202 (`50369913563`) passou integralmente em `1ee887e`: diagnósticos Svelte/TypeScript, validação de traduções, testes unitários e build de produção.
- Moku Desktop Validation #205 (`50370517731`) passou integralmente em `58be8ca`: mesmos quatro passos, com a ordem manual dos pins preservada.
- Moku Desktop Validation #208 (`50371205778`) passou integralmente em `5eab2a3`: diagnósticos, traduções, testes unitários e build de produção.
- O run #204 (`50370271323`) falhou nos testes porque uma tentativa de tornar a prioridade global superior aos pins quebrou testes legados que protegem a ordenação manual dos pins; a mudança foi revertida em `58be8ca` e #205/#208 passaram.
- O run #206 (`50370772781`) falhou porque o novo teste importava `extensionHelpers.ts`, que carrega traduções JSON e aciona `ERR_IMPORT_ATTRIBUTE_MISSING` no Node 24. O agrupamento foi extraído para `extensionGrouping.ts`, sem dependência da UI, e o teste passou no #208.
- O run #207 (`50371075546`) passou nos diagnósticos, traduções e testes, mas o build foi cancelado quando a alteração de UI disparou #208. O #208 validou a revisão final completa.
- Os runs #198–#201 continham falha intermediária de imports ausentes dos novos helpers nos testes; corrigido em `1ee887` e validado em #202.

Tsunagu:
- Nenhum código do Tsunagu foi alterado para esta funcionalidade. O backend já retorna variantes All/idioma como fontes separadas.
- CI #171 (`50365175573`) e #172 (`50366190023`) concluídos com sucesso: backend build/vet/test, cross-compile e sandbox Gradle tests.
- Último commit funcional do Tsunagu permanece `ee31876aefe5c8d3c833b31c70ba03585326d823`; commits posteriores atualizam apenas o PROJECT_CONTEXT.md.

## 68. Reteste manual e próximas tarefas

1. No perfil de teste do Windows, abrir General Settings e confirmar que All, English e PT-BR começam ativos e que a ordem inicial é PT-BR → EN → All. Desativar/reativar idiomas e reiniciar o Moku para confirmar que preferências e ordem persistem.
2. Com uma extensão que forneça as três variantes (ex.: XComic), confirmar que a busca global mostra três grupos independentes, na ordem global, e que cada variante pode ser aberta/pesquisada diretamente na aba Sources.
3. Confirmar o mesmo conjunto de variantes em Popular, Tags e gestão de extensões. Em particular, verificar que All encontra obras em japonês sem tornar variantes EN/PT-BR desativadas visíveis.
4. Confirmar que o card de extensões mostra os idiomas individuais, mas apenas uma ação de pacote para variantes com o mesmo packageName. Confirmar também que pins preservam a ordenação manual já existente.
5. Retestar os bloqueios anteriores: filtros nativos da fonte PT-BR e da aba Tags, detalhes/capa e sincronização isolada de capítulos. A validação CI não substitui o teste real das extensões no Windows.
6. FlareSolverr continua pendente de verificação operacional: health-check, conexão e uma fonte efetivamente protegida por Cloudflare.
7. Depois desses testes, retomar importação do backup e medição da performance de carregamento inicial.

Nenhum instalador foi gerado. Nenhum repositório upstream/original, branch main ou dado original do Suwayomi foi alterado.

## 69. Diagnóstico consolidado da saúde das extensões — 18/12/2026

### Auditoria do que já existia
- O Moku já classificava erros de fontes em `src/lib/core/sourceErrors.ts`, separando Cloudflare, fonte não encontrada, indisponibilidade, limitação de taxa, falha de rede/timeout, parsing e erro interno.
- `Extensions.svelte` já oferecia uma verificação individual leve por extensão instalada, usando uma página de Latest ou Popular e guardando `checkedAt`, estado, quantidade de resultados e eventual código/mensagem de erro em `Settings.extensionHealth`.
- `ExtensionCard.svelte` já exibia o último estado verificado, e o fluxo de remoção já alertava quando havia obras vinculadas à extensão.
- A lacuna real era não existir uma visão consolidada nem uma verificação manual em lote; era necessário abrir cada extensão para descobrir o estado. Também não havia limpeza dos registros persistidos de extensões posteriormente removidas.
- O Tsunagu já classifica as falhas de execução das fontes no sandbox (`sandbox/src/main/kotlin/tsunagu/grpc/SourceErrors.kt`). Não era necessário criar uma segunda implementação no backend.

### Implementação no Moku
- Commit funcional `ba7f013468bfa211d8b6cf9f72d04852311059f9` — `feat(extensions): add consolidated source health diagnostics`.
- Novo painel `ExtensionHealthPanel.svelte`, acessível pelo botão de saúde na barra da página Extensions.
- Resumo e filtros para todas, respondendo, com problemas, ainda não verificadas e desativadas.
- A lista mostra variante/idioma, package name, versão, estado, último horário de verificação, código de erro e quantidade de obras vinculadas.
- A checagem individual continua disponível para extensões instaladas e habilitadas; extensões desativadas não são consultadas nem apresentadas como falhas recentes.
- Botão para verificar todas as extensões instaladas e habilitadas, com no máximo duas consultas simultâneas. Cada checagem requisita somente uma página de Latest ou Popular.
- A fila mostra progresso e pode ser parada. Parar/fechar o painel impede o despacho de novas consultas, mas permite que as consultas já iniciadas terminem com segurança.
- O estado é persistido nas configurações locais já existentes. Ao recarregar a lista de extensões instaladas, registros inválidos e registros de extensões removidas são descartados; registros de extensões instaladas porém desativadas são preservados.
- Novos helpers puros e testes em `extensionHealth.ts` e `extensionHealth.test.ts`.
- O painel informa explicitamente que uma resposta positiva significa que a fonte respondeu à consulta de teste; não garante que todos os capítulos ou páginas do site estejam acessíveis.
- Nenhum código funcional do Tsunagu foi alterado nesta etapa.

### CI e validação
- Moku Actions #211 / run `50375031335`, commit `ba7f013468bfa211d8b6cf9f72d04852311059f9`: **success**.
- Passaram Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build.
- A validação é automatizada. Ainda não houve instalação/execução visual no Windows; esta funcionalidade entra na próxima rodada consolidada de teste, em vez de pedir ao usuário uma instalação para cada alteração pequena.
- Nenhum instalador foi gerado nesta etapa.
- Tsunagu permanece no head documental `730ad4890fc93acb22cd9158b7dead107ce92637`; CI #174 / `50371752131` terminou com **success** (sandbox e backend). PR #1 continua draft e sem merge.

### Próxima tarefa do roadmap
- Próximo bloco funcional: auditar e corrigir o encaixe da Home em zoom geral acima/abaixo de 100%, preservando exatamente a organização e a posição relativa dos componentes; não fazer redesign nem misturar o zoom geral com o zoom do leitor.
- A validação manual integrada de saúde das fontes, idiomas, pesquisa, filtros, ficha/leitura, FlareSolverr, migração e backup fica reservada para uma build consolidada futura do Moku Test.

Nenhum repositório upstream, branch `main`, dado original do Suwayomi ou instalação normal foi alterado.

## 70. Ajuste responsivo da Home em níveis de zoom — 18/12/2026

### Auditoria e critérios preservados
- A Home não deve ser redesenhada nem reordenada. A composição original continua sendo: HeroStage no topo; ActivityFeed e ActivityHeatmap na coluna esquerda; StatsGrid na coluna direita, com o mesmo divisor e proporção de colunas.
- O HeroStage usava altura fixa de 374 px e capa fixa de 256 × 374 px. A Home mantinha uma rolagem vertical inferior e outra rolagem independente dentro de `.right-col`; o ActivityFeed impunha min-height de 188 px e o painel de atividade 220 px. O heatmap calculava suas células a partir de `clientWidth/clientHeight`, sem usar a geometria visual ampliada.
- O zoom geral é aplicado por `document.documentElement.style.zoom` e também publica `--ui-zoom-factor`. O zoom específico do leitor permanece separado.
- Critério desta etapa: conservar a composição e as proporções; compactar espaçamentos e dimensões estruturais quando o zoom aumenta, mantendo texto/ícones legíveis; evitar scroll aninhado; deixar rolagem somente quando a janela física realmente não comportar todo o conteúdo. Em zoom menor, não compensar para cima.

### Implementação no Moku
- Commit funcional `d46a9e9952a5e4e6cfa4b90dbd48cae17ca1b117` — `fix(home): keep the dashboard fitted across UI zoom levels`.
- `Home.svelte` passa a definir `--home-zoom-compensation` com base no zoom geral. A coluna de estatísticas deixa de manter uma barra de rolagem própria; o contêiner inferior é a única região verticalmente rolável. A ordem dos três blocos e o grid 1.4:1 permanecem.
- `HeroStage.svelte` passa a limitar sua altura ao espaço útil da janela (374 px no tamanho original quando há espaço, com limite responsivo para janelas menores) e compensa essa altura em zoom-in. A capa mantém a proporção original 256:374 e acompanha a altura do Hero. Espaçamentos de detalhes, tags, botões, navegação e lista de capítulos são compactados estruturalmente durante o zoom-in, sem reduzir o texto.
- `ActivityFeed.svelte` compensa min-height, miniaturas e espaçamentos estruturais para que o histórico continue no mesmo painel sem forçar altura excessiva.
- `StatsGrid.svelte` mantém o gráfico donut e cartões na mesma disposição, ajustando suas dimensões estruturais e espaços em zoom-in.
- `ActivityHeatmap.svelte` agora calcula células, gutter, intervalos e padding a partir de `getBoundingClientRect()`, via ResizeObserver, e acompanha mudanças no setting de zoom. Isso evita depender de medidas não escaladas para compor a grade.
- Novo helper puro `src/lib/components/home/homeZoom.ts` normaliza o fator de zoom, calcula a compensação estrutural e calcula o tamanho do heatmap.
- Novo teste `src/lib/components/home/homeZoom.test.ts` cobre valores inválidos/limites, estabilidade física das células/espaçamentos durante zoom-in e ausência de compensação reversa em zoom-out.
- Nenhuma alteração no Tsunagu foi necessária; nenhum ajuste ao zoom do leitor foi feito.

### CI e validação
- Moku Actions #213 / run `50376699351`, no commit `d46a9e9952a5e4e6cfa4b90dbd48cae17ca1b117`: **success**.
- Passaram Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build.
- Moku Actions #211 / run `50375031335`, commit `ba7f013468bfa211d8b6cf9f72d04852311059f9`, também **success** para o painel consolidado de saúde das extensões.
- Tsunagu CI #175 / run `50375317602`: **success**; não houve mudança funcional no backend.
- Essas validações são automatizadas. O encaixe real em Windows continua reservado para a build consolidada de teste. Ainda será necessário observar a Home em 100%, 125%, 150% e 200%, em resolução/tamanho de janela diferentes, verificando Hero, capa, texto longo, lista de capítulos, heatmap, estatísticas e rolagem. Não declarar o comportamento visual totalmente validado antes dessa rodada.
- Nenhum instalador foi gerado nesta etapa.

### Próxima tarefa do roadmap
- Próximo bloco: reforçar persistência e recuperação da migração em lote depois do fechamento completo do aplicativo, preservando escolhas manuais, exclusões e transferência única de bookmarks; auditar retry individual e limites por fonte antes de alterar o volume de consultas.
- A validação integrada das duas melhorias concluídas (painel de saúde e Home/zoom), junto com idiomas, pesquisa, filtros, ficha/leitura, FlareSolverr, migração e backup, fica reservada para uma build consolidada futura do Moku Test.

Nenhum repositório upstream, branch `main`, dado original do Suwayomi ou instalação normal foi alterado.


## 71. Persistência e recuperação segura da migração em lote — 18/12/2026

### Causas encontradas
- O job de migração em lote do Tsunagu era mantido somente na memória do processo. Fechar o Moku ou reiniciar o backend podia deixar o lote sem um estado confiável para continuar.
- A recuperação do Moku precisava conservar exatamente a revisão feita pelo usuário: destinos escolhidos, correspondências manuais, exclusões, obras incluídas, snapshot dos capítulos antigos e progresso da transferência de bookmarks.
- A captura dos capítulos antigos não podia depender de `libraryEntry().chapters`: a ficha foi intencionalmente desacoplada da sincronização de capítulos. Para o snapshot pré-migração, o fluxo agora consulta `chapters(mediaId)` e, se necessário, tenta `syncChapters(mediaId)`. Se há bookmarks e ainda não existe um snapshot confiável, a migração não começa.

### Tsunagu — persistência no SQLite
- Código final na branch `work/windows-desktop`: `f2ebfb652a231c01b7144286dc8ec83b17a7bc09`.
- Migration `0037_bulk_migration_job_persistence.sql` cria o registro singleton `migration_job_state`, armazenando o job serializado, o marcador de interrupção e a data de atualização.
- `migration.go` grava o job antes de iniciar o worker e persiste o estado de cada item ao passar por PENDING, MIGRATING e estado terminal.
- No reinício do processo, um job que estava RUNNING passa a ficar parado. O item que estava MIGRATING volta a PENDING; itens já MIGRATED, FAILED ou SKIPPED não são reabertos.
- A retomada é explícita: o Moku precisa reenviar a lista integral e ordenada de obras, extensões de destino e IDs externos exatamente como revisados. Se a lista ou algum destino mudou, o backend recusa a retomada.
- Ao retomar, somente itens PENDING são enviados novamente. A anexação da fonte foi auditada em `backend/internal/titles/store.go`: `Attach` reutiliza a fonte já existente quando pacote e ID externo correspondem ao mesmo título, portanto repetir um item que caiu depois da anexação não cria uma segunda fonte para o mesmo título.
- Testes de backend cobrem reinício, restauração do item que estava em execução, preservação dos itens concluídos e recusa de destinos diferentes.
- Tsunagu Actions #180 / run `50378426537` e #181 / run `50378429157`: **success**.

### Moku — snapshot local e recuperação pela biblioteca
- O estado local é guardado por `platformService.loadStore/saveStore`, na chave `source-migration`, com versão e URL do servidor. Dados de outro servidor ou snapshots malformados não são restaurados.
- O snapshot preserva o rascunho original da revisão, os destinos exatos, IDs das obras, seleções manuais, exclusões, checkpoints de busca, job ID, IDs já transferidos e os números/IDs dos capítulos antigos necessários ao remapeamento dos bookmarks.
- Antes do envio ao Tsunagu, a gravação do snapshot é aguardada. Assim, se o aplicativo fechar logo após o disparo, a revisão e o mapa de destinos já estão salvos.
- A recuperação confere os dados locais contra o job real do servidor, incluindo os destinos e sua ordem. O lote pode ser reaberto pelo grupo da fonte antiga (para os títulos que ainda estão lá) ou por um grupo de destino (para rever o job e refazer transferências pendentes de bookmarks). A lista original integral permanece como identidade do lote, mesmo que o grupo atual tenha diminuído após migrações parciais.
- Só há um snapshot ativo por servidor. Abrir uma extensão sem relação com o lote não substitui o estado salvo e a nova migração fica bloqueada até que a recuperação existente seja concluída ou resolvida.
- A transferência de bookmarks agora é idempotente: um bookmark que já aponta para um capítulo da nova fonte é reconhecido como transferido numa tentativa posterior. Um bookmark sem correspondência continua preservado no ID/capítulo anterior, em vez de ser apagado.
- O snapshot só é apagado automaticamente quando todos os itens do job foram migrados com sucesso e todos os seus carryovers foram concluídos. Se o job tem falha ou item ignorado, ou ainda existe bookmark não mapeado, o snapshot permanece salvo para não perder o contexto.

### Concorrência das pesquisas de correspondência
- A busca da revisão antes usava até quatro trabalhadores globais, mas podia enviar quatro consultas simultâneas para a mesma extensão.
- Commit Moku `38196c77826ef6c5f37c5e41da650e71b536f1ac` agrupa tarefas por fonte: cada trabalhador processa sequencialmente a fila de uma fonte. Até quatro fontes distintas podem ser consultadas em paralelo, mas a mesma fonte recebe no máximo uma busca de título por vez.
- O limite existente de três páginas por título, a mesclagem de candidatos, as correspondências manuais e as exclusões foram mantidos.
- Teste puro adicionado para garantir que tarefas da mesma fonte ficam na mesma fila e mantêm a ordem.

### CI e validação
- Moku Actions #224 / run `50384509054`, commit `9c91e1014aa081253d61b1213fa266c8feeb1f63`: **success**.
- Moku Actions #225 / run `50385240463`, commit `38196c77826ef6c5f37c5e41da650e71b536f1ac`: **success**.
- Moku Actions #226 / run `50385811448`, commit `07560c3ae774e217fec1504b031f8592c882e267`: **success** (Svelte/TypeScript diagnostics, traduções, unit tests e production frontend build).
- Tsunagu Actions #180 e #181: **success** (backend e testes relacionados).
- A validação automatizada passou. Ainda não foi feito teste visual/manual no Windows nem um teste real de desligar o aplicativo no meio de uma migração no Moku Test isolado. Não declarar a recuperação em runtime confirmada até essa rodada.
- Nenhum instalador foi gerado nesta etapa.

### Limitação identificada e próxima tarefa
- O estado e o snapshot são preservados quando o job termina com itens FAILED/SKIPPED, mas a interface ainda não oferece uma ação explícita de retry individual para esses itens. O retry de carryover pode ser tentado novamente ao reabrir o grupo da fonte de destino, mas a nova tentativa de migração de uma obra falha/ignorada ainda não tem botão próprio.
- Próximo bloco: adicionar retry individual de FAILED/SKIPPED e de carryover parcial, usando um job de uma obra por vez e mantendo a lista original do lote. Não repetir títulos que já foram migrados, não sobrescrever outras revisões e só limpar o snapshot quando todos os itens relevantes estiverem resolvidos.
- A validação integrada de todos os blocos continua reservada para uma build consolidada do Moku Test, sem tocar na biblioteca original do Suwayomi.

Nenhum repositório upstream, branch `main`, dado original do Suwayomi ou instalação normal foi alterado.

## 72. Retry individual de migração e de carryover — 18/12/2026

### Tsunagu — retry seguro no job persistido
- Commit funcional: `0bd6cd093e67603e87b6253235c9023a99f23484` — `feat(migration): retry failed or skipped batch items`.
- A mutation GraphQL existente `startMigration` foi reutilizada; não foi criada uma mutation/schema nova nem foi necessário regenerar o GraphQL.
- `retryableMigrationSelection` só aceita um subconjunto de IDs únicos pertencentes ao último job, cujo estado atual seja `FAILED` ou `SKIPPED`, e cujos `toExtensionId` e `toExternalId` coincidam exatamente com o destino revisado originalmente.
- O backend reabre somente os itens selecionados como `PENDING`, ajusta os contadores `done/failed`, mantém o ID e o total do job e executa somente os índices selecionados. Itens `MIGRATED` e itens terminais não selecionados permanecem intactos.
- O finalizador de `runMigration` agora só converte pendências dentro do subconjunto realmente despachado. Isso evita que uma tentativa individual altere itens irmãos que não fazem parte daquele retry.
- Teste novo `TestMigrationJobRetriesOnlySelectedFailedOrSkippedItems`: tenta novamente um `FAILED` e, em seguida, um `SKIPPED`; verifica que só os IDs selecionados são chamados, que o `newMediaId` do item já migrado é preservado, que o item terminal não selecionado fica intacto e que o mesmo job/total/contadores são mantidos.
- Correção em duas etapas: `082291869f9b1141a0b7cb6448fa8e8980e79b83` remove `Fatal` de dentro da goroutine; `55ec76cb87a164edc7a13345d53d9ed1f9cbbdd2` inicializa a fixture no estado já carregado do teste, garantindo que `startMigration` receba o job terminal que será usado no retry.

### Moku — ações de retry no modal
- Commit funcional: `f70f59432e170d329c128f5d6eac90e255a7fd6a` — `feat(migration): retry failed titles and bookmark carryover`.
- Quando um job termina, cada título `FAILED` ou `SKIPPED` elegível exibe uma ação própria de retry. O cliente envia apenas o item selecionado e a identidade de destino salva na revisão original; o Tsunagu valida novamente o destino.
- Um título `MIGRATED` cujo carryover de preferências/bookmarks ainda não foi confirmado exibe uma ação separada para tentar novamente essa transferência, sem repetir a migração da obra.
- `SourceMigrationCarryoverTracker.retry` permite reabrir uma tentativa incompleta, mas recusa repetir um carryover já concluído. A conclusão continua persistida no snapshot local; falha ou tentativa interrompida não é gravada como concluída.
- A lógica anterior de carryover automático foi consolidada em `runCarryover`, compartilhada entre a primeira tentativa e o retry manual. O botão fica desativado enquanto aquela transferência está em andamento.
- Adicionadas traduções para inglês e chinês simplificado.

### CI, validação e limites
- Moku Actions #228 / run `50394444891`, no commit `f70f594`: **success** — Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build. Moku Actions #229 / run `50394824489`, no commit documental de sincronização: **success**.
- Tsunagu Actions #190 / run `50395337030` (push) e #191 / run `50395345108` (PR), ambos no head `b9d4abd`: **success**, incluindo backend build/vet/test, cross-compile e sandbox Gradle tests. Os runs #188/#189 no commit pai `55ec76c` também terminaram com **success**. Os runs #183–#187 foram tentativas anteriores que falharam durante o desenvolvimento/ajuste do teste; não representam o estado final.
- Nenhuma validação manual no Windows foi feita nesta etapa. O CI não substitui o teste no perfil isolado Moku Test, especialmente de retry real de falha/cancelamento e de bookmarks parcialmente transferidos.
- Nenhum instalador foi gerado. Nenhum dado da biblioteca original do Suwayomi foi lido ou alterado nesta implementação; os testes usam banco temporário.

### Próxima etapa
- Fazer a rodada consolidada de validação manual no Moku Test/Windows para migração em lote: falha de destino, cancelamento individual/global, retry de FAILED/SKIPPED, encerramento/reabertura do aplicativo, preservação da revisão e retry de bookmarks/carryover. Confirmar também que itens já migrados nunca são repetidos e que o snapshot só desaparece quando todos os itens e carryovers relevantes estiverem resolvidos.
- Incluir na mesma rodada integrada os recursos que já estão aguardando validação visual/operacional: variantes de idioma, filtros nativos, pesquisa, painel de saúde das extensões, Home em zoom e FlareSolverr.

Nenhum repositório upstream, branch `main`, PR #1, instalação normal ou dado original do Suwayomi foi alterado.


## 73. Detalhamento dos intervalos de capítulos ausentes — 18/12/2026

### Análise e dados
- Commit funcional Moku: `6f7465da7b89355bbaceaa49b92b2740e7914edb` — `feat(series): show confirmed missing chapter ranges`.
- `chapterGaps.ts` agora retorna `ChapterGapAnalysis`, com o total e as faixas `after`, `before`, `missingCount`, `firstMissing`, `lastMissing`. O total é sempre derivado da soma das faixas; a API antiga `countMissingChapterNumbers()` permanece compatível.
- A análise continua conservadora: exige pelo menos um passo unitário observado para confirmar uma numeração que tenha saltos; deduplica releases de scanlators; ignora capítulos decimais/especiais, valores inválidos e números não positivos. Sequências esparsas sem evidência de numeração unitária ficam como inconclusivas.
- `Chapter.sourceChapterNumber` guarda o número original entregue pela fonte e fica separado de `chapterNumber`, que também pode ser inferido do título. A análise usa somente o número original, evitando produzir lacunas a partir de heurísticas de nome.
- `chapterInventory.ts` agora guarda tanto o total como as faixas e expõe o helper de análise comum. Cartões de busca e migração continuam compartilhando o cache temporário limitado; o detalhe usa a lista de capítulos já sincronizada pelo carregamento normal da obra e o mesmo helper, sem iniciar outra sincronização remota em paralelo.

### Interface
- A página de detalhes mostra o estado de verificação, indisponibilidade ou inconclusividade; quando há resultado confiável, mostra o total e todas as faixas explicadas (por exemplo, `4–33 missing (between 3 and 34)`).
- Na ordenação numérica, o modo lista coloca um marcador na divisória da faixa e o modo grade apresenta um indicador acessível com o intervalo no tooltip. Marcadores só aparecem quando as duas extremidades continuam visíveis; filtros que escondem um dos limites não colocam um divisor enganoso. Ordenações por fonte/data mantêm o resumo, sem inventar posição na lista.

### Testes, CI e validação
- `chapterGaps.test.ts` cobre sequências contínuas, a sequência `1,2,3,7,8` (3 ausentes), a faixa longa `3,34,35,36,37,38` (30 ausentes entre 3 e 34), múltiplas faixas, duplicatas de scanlator, decimais/especiais, sequência inconclusiva, entradas inválidas e posicionamento do marcador ascendente/descendente com limites ocultos por filtros.
- Moku Actions #230 / run `50398962870`, no commit `6f7465d`: **success**. Passaram Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build.
- Tsunagu não recebeu alteração funcional neste bloco. Os checks #190 push e #191 PR continuam **success** no head `b9d4abd`; PR #1 permanece aberto como draft e não deve ser mesclado.
- Ainda falta validação visual/manual no Windows para conferir as divisórias em listas longas, grade, ordenação ascendente/descendente e diferentes filtros. Isso fica junto da rodada integrada no perfil isolado Moku Test; não é necessário instalar uma build para cada pequena alteração.
- Nenhum instalador foi gerado. Nenhum dado da biblioteca original do Suwayomi foi lido ou alterado nesta etapa.

### Próxima tarefa
- O P0 de Quick Add foi implementado no commit `9e80c8c`; detalhes e CI estão na seção 74. Falta reproduzir no Moku Test/Windows o caso da fonte que anteriormente retornou HTTP 404.
- A validação integrada dos blocos pendentes segue consolidada no Moku Test/Windows, sem recorrer à biblioteca original do Suwayomi.

Nenhum repositório upstream, branch `main`, PR #1, instalação normal ou dado original do Suwayomi foi alterado.

## 74. Quick Add com identidade de origem e seleção de pasta — 18/12/2026

### Identidade e gravação
- Commit funcional Moku: `9e80c8ce6c660d53435c9aa590c97b97e5773aca` — `feat(source): add safe quick add folder picker`.
- O contrato GraphQL do Tsunagu devolve resultados de busca como `Media`: `id` é o identificador interno e `externalId` identifica a entrada da extensão. O Quick Add resolve novamente por `extensionId + sourceEntryId` com `mangaInfo(..., false)` imediatamente antes da gravação e valida ID, extensionId e externalId.
- A chave estável da ação/cartão é o par `extensionId + sourceEntryId`, não o ID interno isolado.
- O novo modal lista somente pastas `custom` compatíveis com o tipo de conteúdo, mostra o caminho hierárquico de pastas aninhadas e inclui `Saved / All` como opção explícita.
- Cancelar, fechar e Escape não resolvem/salvam a obra; a resolução só acontece depois da escolha do destino.
- A gravação em pasta usa a mutação única `setInFolder`/ `addEntryToFolder`, que também inclui a obra na biblioteca; `Saved / All` usa `setInLibrary`. O cartão só muda e o toast só aparece depois da confirmação do servidor; em erro, não é marcado como salvo.
- A remoção pelo mesmo botão também re-resolve a identidade antes da mutação.

### Testes, traduções e CI
- Novo `src/lib/components/browse/lib/quickAdd.ts` e `quickAdd.test.ts`: chave de origem estável, identidade exata, rejeição de extensão/obra/ID divergentes, compatibilidade por content type e breadcrumb para pastas aninhadas/ciclos.
- Novas traduções em inglês e chinês simplificado.
- Moku Actions #231 / run `50400785012`, no commit `9e80c8c`: **success** — Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build.
- Tsunagu não recebeu alteração funcional neste bloco; PR #1 continua draft.

### Limites e validação pendente
- O caminho agora protege a gravação por identidade, mas o HTTP 404 histórico não foi reproduzido com a mesma fonte neste ambiente. A validação dessa fonte e do destino escolhido deve ocorrer no perfil isolado Moku Test/Windows.
- Conferir manualmente: salvar numa pasta compatível; salvar em Saved/All; cancelar e confirmar que nada foi adicionado; falha de rede sem badge de salvo; reabrir/remover uma obra já salva.
- Nenhum instalador foi gerado. Nenhum dado da biblioteca original do Suwayomi foi lido ou alterado nesta etapa.

### Próxima tarefa
- O P1 do menu de pastas foi implementado no commit `c05f226`; detalhes, CI e validação manual pendente estão na seção 75.
- A validação visual dos capítulos ausentes, Quick Add e migração permanece consolidada na mesma rodada do Moku Test/Windows.

Nenhum repositório upstream, branch `main`, PR #1, instalação normal ou dado original do Suwayomi foi alterado.


## 75. Menu Add to Folder do MediaPreview em portal — 18/12/2026

### Implementação
- Commit funcional Moku: `c05f2267c69cdf3a0d3472f0404abada360418dc` — `fix(preview): portal folder menu and confirm updates`.
- Reutilizado o helper já existente `src/lib/core/ui/selectPortal.ts`: o menu é movido para `document.body`, usa posição fixa em relação ao botão e acompanha scroll/redimensionamento, incluindo o zoom aplicado pelo app.
- O estilo do menu usa largura responsiva, altura máxima com rolagem interna e z-index `var(--z-popover)`, fora do recorte do modal.
- O clique-fora testa tanto o contêiner original quanto o menu separado no portal; cliques dentro do menu não o fecham. Escape continua fechando o menu.
- Há estado busy por pasta para impedir ações duplicadas. Após inclusão/remoção confirmada, um toast informa título da obra e nome exato da pasta. Criar uma pasta e atribuir a obra também informa o destino.
- Não é feito update otimista especulativo: o membership visual muda após a resposta de sucesso da mutação, e falha não produz um check falso. O state helper agenda o reload normal da biblioteca.
- Novas mensagens em inglês e chinês simplificado.

### CI e validação
- Moku Actions #232 / run `50401417746`, commit `c05f226`: **success** — Svelte/TypeScript diagnostics, interface translation checks, unit tests e production frontend build.
- Validação visual/manual pendente: menu perto da borda inferior/superior; lista longa com scroll; zoom e redimensionamento; clique dentro/fora; Escape; adicionar/remover/criar pasta e verificar toast.
- A validação será feita junto com Quick Add, intervalos de capítulos, migração e outros blocos pendentes no perfil isolado Moku Test/Windows. Nenhum instalador foi gerado e nenhum dado original do Suwayomi foi acessado/alterado nesta implementação.

### Próxima tarefa
- O item 7.2 foi concluído nos commits `f0ac94a` e `09451f2`; ver seção 78.
- Próxima seção do plano: ### 7.3. Metas de desempenho e medição (P1).
- Permanecem pendentes os testes integrados consolidados no Windows: retry de migração/carryover, Quick Add (inclusive fonte antiga do 404), intervalos, menu portado, botão de Diagnósticos e fontes lentas/rápidas.

Nenhum repositório upstream, branch `main`, PR #1, instalação normal ou dado original do Suwayomi foi alterado.


## 76. Acesso explícito ao Library Diagnostics — 18/12/2026

- Commit funcional Moku: `05eb27cd6be347956536e8ff6d6ac107b7de05b7` — `ui(library): make diagnostics entry explicit`.
- A toolbar da Biblioteca mostra ícone + rótulo “Diagnostics” e aria-label localizado; em largura abaixo de 1050 px, volta ao modo compacto apenas com ícone.
- O painel existente permanece read-only. Nenhum conteúdo/algoritmo de diagnóstico foi alterado; nenhuma ação destrutiva foi criada.
- Traduções em inglês e chinês simplificado.
- Moku Actions #233 / run `50401876468`: **success** — Svelte/TypeScript, traduções, testes unitários e build de produção.
- Falta validação visual no Windows em desktop e janela estreita, incluindo confirmar que abrir o painel não altera dados.

## 77. Ficha de obra antes da sincronização de capítulos — 18/12/2026

### Implementação
- Commit funcional Moku: `01011c01f024bb521163a35636a01c6da14b6d96` — `perf(preview): render title before chapter sync`.
- `loadSeriesMetadata(m, force)` foi separado de `loadSeries(m, force)`; ambos compartilham `CACHE_KEYS.MANGA`. O primeiro retorna metadados depois da resolução de fonte sem capítulo e de `libraryEntry`; o segundo preserva o contrato completo e aguarda o store de capítulos.
- `MediaPreview` usa o helper rápido, mostra a ficha e aciona `seriesState.loadChapters` sem await. A lista/contagem de capítulos passa a ser trabalho secundário com indicador próprio.
- A checagem de `openedFor` ocorre antes de iniciar o sync; resultado de metadata obsoleto não altera a ficha nem inicia sincronização. Sync já iniciado não é cancelado porque o store é compartilhado; pode concluir no cache por ID sem bloquear a navegação.
- Leitor e página completa continuam usando `loadSeries()`, mantendo sincronização pronta antes de seguir.
- Moku Actions #234 / run `50402177560`: **success** — Svelte/TypeScript, traduções, testes unitários e build de produção.
- Validação manual pendente com cache frio/quente, fonte rápida/lenta/Cloudflare, fechar/abrir outra obra durante carregamento, conferir metadados antes dos capítulos e garantir que o leitor continua recebendo capítulos.
- Tsunagu não recebeu alteração funcional neste bloco.

### Nota da auditoria de extensões (item 7.2)
- `Extensions.svelte` já inicia `tsunagu.library()` em paralelo com `loadInstalled()`; a lista instalada é liberada quando as extensões terminam e as contagens são atualizadas depois em background. Essa parte não deve ser implementada de novo.
- O cache compartilhado e a atualização imediata do cartão foram concluídos nos commits `f0ac94a` e `09451f2`; ver seção 78. As contagens globais continuam fora do cache.
- Nenhum teste automático de saúde é iniciado ao entrar na tela; verificações seguem acionadas explicitamente.

Nenhum repositório upstream, branch `main`, PR #1, instalador ou dado original do Suwayomi foi alterado nesta etapa.


## 78. Cache compartilhado de extensões instaladas — 18/12/2026

### Implementação
- Commit principal Moku: `f0ac94a878a45092795f3ee1cf230f2b3adb2991` — `perf(extensions): share installed extension catalog cache`.
- Endurecimento Moku: `09451f2` — `fix(extensions): refresh expired catalog after mutation`.
- Busca e Extensões agora chamam o mesmo serviço `loadInstalledExtensions()`, baseado em `tsunagu.installedExtensions()`; a busca não mantém mais uma consulta independente do catálogo e Extensions deixa de paginar por uma consulta diferente.
- O catálogo tem TTL de 30 segundos, cache single-flight, refresh forçado e tratamento de respostas antigas. Se um request em andamento é invalidado por uma mutação/refresh, a resposta velha não substitui o snapshot atual.
- Install/update/uninstall usam a resposta da mutação para atualizar o snapshot por packageName e imediatamente sincronizar `installedExts`/fontes no componente. Quando não há snapshot válido, o cache exige uma leitura completa.
- Instalação por arquivo força leitura canônica pois sua mutação não devolve a ficha completa. Sincronização de repositórios também força refresh para atualizar status/versões.
- Contagens da biblioteca não são cacheadas com o catálogo: `tsunagu.library()` é consultado separadamente após o carregamento do catálogo e atualiza `libCountByPkg` em background, mantendo a lista rápida sem estatísticas vencidas.
- Testes em `installedExtensionsCache.test.ts`: chamadas concorrentes compartilhadas, TTL, force refresh, update/install/uninstall sem mutação do snapshot anterior, resposta de request obsoleto e mutação após expiração.
- Moku Actions #236 / run `50403479348`, no commit `09451f2`: **success** — cache expiration guard + unit tests, Svelte/TypeScript, translation checks and production build.
- Tsunagu não recebeu alteração funcional.

### Validação manual pendente
- Abrir Busca e Extensões em sequência e verificar que a segunda tela reutiliza o catálogo.
- Instalar, atualizar e remover uma extensão; conferir que o cartão/lista muda após confirmação, antes de as contagens globais concluírem.
- Deixar a tela aberta por mais de 30 segundos, depois mutar extensão e confirmar que uma leitura completa é feita quando o snapshot venceu.
- Instalar extensão por arquivo e sincronizar repositórios; conferir status e fontes depois do refresh.
- Erros de rede não devem substituir o catálogo por lista vazia nem marcar operação como sucesso.

### Próxima tarefa
- ### 7.3. Metas de desempenho e medição (P1)
-   
  Medir separadamente: tempo até texto/primeiro resultado, primeira capa, primeira página completa de resultados, detalhes básicos, extensões instaladas, inventário de capítulos e operação de pasta. Registrar número de requisições por tela/obra. Medir cache frio e quente. Testar fonte rápida, lenta e Cloudflare. Não aumentar concorrência externa sem limites, nem substituir espera real por skeleton que desaparece cedo.
  
  **Aceite:** telas interativas antes de operações secundárias; nenhuma fonte lenta congela as outras; abrir de novo reaproveita cache; ações de pasta atualizam visualmente logo após sucesso local/servidor.

Nenhum repositório upstream, branch `main`, PR #1, instalador ou dado original do Suwayomi foi alterado nesta etapa.


## 79. Instrumentação local de desempenho e diagnóstico de fontes lentas — 18/12/2026

### Implementação Moku
- Commits funcionais:
  - `a65d560422f85eb7a23d2535eb94529c72598f61` — primeira versão do coletor, spans e painel de métricas.
  - `8c9b1e17f34d089971691b432ed7c47c00846237` — primeira resposta separada do primeiro resultado não vazio, com duração individual por fonte.
  - `b5512baf1b56424d7fa071be015ce7218bc00e02` — correção do import do helper na mutação de pastas.
- `src/lib/core/performance/performanceMetrics.ts` implementa histórico limitado de spans e agregação GraphQL por nome da operação, quantidade, falhas, latência média e máxima.
- A instrumentação de `src/lib/graphql/client.ts` começa a contar no início da request. O coletor não armazena query, variáveis, URL, resposta, título, ID de obra ou termo de busca.
- Os dados ficam apenas na memória da sessão. Não há telemetria, envio remoto ou persistência. Limpar métricas invalida spans e requests que começaram antes da limpeza.
- Settings > Performance mostra resumo GraphQL, spans recentes, duração, quantidade de requests e status; atualização e limpeza são independentes do cache do aplicativo.
- Etapas medidas incluem ficha de obra, cache frio/quente de metadados, inventário de capítulos, catálogo instalado, contagens de biblioteca, mutações de pasta, Popular, busca Keyword e Source, primeira resposta, primeiro resultado útil, primeira página completa e primeira capa. Keyword/Popular/Source registram também amostras por fonte para localizar extensões lentas.
- A interface explica que medições sobrepostas podem incluir requests de tarefas de fundo concorrentes. A contagem é uma observação da janela, não uma atribuição causal perfeita.

### Testes e CI
- `performanceMetrics.test.ts` cobre nomes de operações GraphQL, agregação de latência/falhas, spans idempotentes, limites de memória, limpeza com requests em andamento e contagem pelo início da request.
- Moku Actions #239 / run `50405445097`, commit `b5512ba`: **success** — diagnóstico Svelte/TypeScript, validação de traduções, testes unitários e build de produção.
- Tentativa #237 falhou por um import ausente em `library.svelte.ts`, corrigido em `b5512ba`; #238 foi cancelado após a atualização do branch. #239 é o resultado final aprovado.
- Tsunagu não recebeu código funcional neste bloco; contexto sincronizado com o Moku.

### Limitações e validação pendente
- Ainda não existem benchmarks de latência medidos em uso real e nem metas numéricas definidas. O coletor fornece a instrumentação para produzir esses dados.
- No perfil Moku Test/Windows, medir cache frio e quente para catálogo de extensões, ficha e capítulos; navegar por Keyword, Popular e Source; conferir primeira resposta/capa/página e comparar fonte rápida, fonte lenta e uma fonte protegida por Cloudflare.
- Conferir Settings > Performance depois de cada fluxo, incluindo a limpeza durante uma operação para garantir que requests antigos não reapareçam.
- Não aumentar concorrência externa com base apenas na presença da instrumentação. Primeiro coletar e comparar os tempos reais.
- Nenhum instalador foi gerado. Nenhum dado original do Suwayomi foi acessado ou alterado nesta implementação.

### Próxima tarefa
- O P1 de credenciais está implementado no Moku e documentado na seção 80; foi necessário manter uma heurística porque o sandbox não fornece flags nativas required/sensitive.
- O próximo P0 a auditar/implementar é a migração individual: ação “Migrar” visível fora do menu Manage e pesquisa global pelo título sem exigir seleção inicial de extensão, preservando Show entry/retorno e revisão manual.
- A validação integrada no Windows permanece consolidada: migração/carryover, Quick Add (incluindo a fonte do antigo 404), capítulos ausentes, menu de pastas, Diagnostics, credenciais, filtro/trilhos de busca e desempenho real.

Nenhum repositório upstream, branch `main`, PR #1, instalação normal ou dado original do Suwayomi foi alterado.


## 80. Indicadores heurísticos de credenciais e máscara de valores sensíveis — 18/12/2026

### Descoberta do contrato do sandbox
- Inspecionados protobuf, Kotlin e GraphQL do Tsunagu: `SourcePreference` só expõe key, title, summary, type, entries, entryValues, currentValue e defaultValue. Não existem flags nativas `required`/`sensitive`.
- Por isso, o Moku não inventa metadados no backend nem afirma que uma autenticação falhou. A análise é heurística pelo texto da preferência e diferencia “obrigatório segundo o texto” de “pode precisar de configuração”.

### Implementação no Moku
- Commits funcionais: `8df80e2e9ada923a75d955d8b04d40d82d9d64e9` (analisador, painel e máscara), `496c1dff3de21b885d2f060197c80f32da30ee0c` (correção de bloco/import), `b4712e2fa29d46e3585dce3aa16adeb2960c211c` (atalho Configure).
- Novo `extensionCredentialHints.ts` normaliza chave, título e resumo, inclusive camelCase e equivalentes em português/inglês; identifica credenciais/segredos, termos explícitos de obrigatoriedade e descrições de opcionalidade.
- Os cartões só recebem selo depois que as preferências da fonte/variante foram abertas e analisadas. Não há varredura automática de todas as fontes ao entrar na página de extensões.
- O selo diferencia indicação explícita de possível configuração e inclui Configure para abrir o painel das fontes do pacote.
- Valores EDIT_TEXT classificados como sensíveis são ocultados na exibição, editor em password, sem eco do valor anterior. Salvar sem digitar não sobrescreve o segredo. Cancelar, Escape, troca de fonte, fechar o painel, salvar e restaurar padrão limpam o campo temporário.
- Testes cobrem password/API key/token/cookie/client secret/senha, camelCase, username como identificador não secreto, linguagem required, campos opcionais, placeholders padrão e resumo da extensão.
- Moku Actions #241 / run `50406890657` e #242 / run `50407166919`: **success** — diagnósticos, traduções, testes unitários e build.

### Limites de segurança e validação pendente
- A máscara é de interface. O GraphQL atual ainda entrega `currentValue` ao cliente Moku para permitir configuração; portanto, um usuário técnico ainda pode inspecionar a resposta em devtools/rede. Não é transporte secreto nem armazenamento protegido. A mudança evita exibir/logar o valor no painel/toasts, mas não substitui um contrato backend de segredos.
- Nenhum selo comprova autenticação; campos opcionais podem ainda ter falsos positivos, razão pela qual os rótulos são probabilísticos.
- Validar no perfil Moku Test/Windows: fontes com senha/token/API key, preferências opcionais, username/e-mail, salvar/substituir/reabrir/resetar e Configure para pacote com variantes.

Nenhum código funcional do Tsunagu foi alterado neste bloco.


## 81. Filtro de fontes sem resultados e trilhos full-width arrastáveis — 18/12/2026

### Filtro “somente fontes com resultados”
- Commit funcional: `f2ba9ef815fadb57f66d8605c4f65a5033a8197e`.
- Ligado: mantém uma fonte enquanto carrega, depois oculta fontes concluídas vazias ou com erro e mantém fontes que trouxeram pelo menos um resultado. Desligado: mostra todas as consultadas.
- A mudança só altera apresentação e não dispara nova consulta; erro/Cloudflare não conta como resultado.

### Trilhos horizontais
- Commit funcional: `f2ba9ef815fadb57f66d8605c4f65a5033a8197e`; acessibilidade/correção final em `bfc9f690c658f360e867949cfb06056d47890b63`.
- Um trilho horizontal independente por fonte, usando largura disponível sem max-width fixo. Trackpad, scrollbar, teclado e arraste do mouse; pointer/scroll isolado por trilho.
- Limiar de movimento evita confundir clique com arraste e suprime abertura acidental do cartão depois de arrastar.
- Cada trilho tem região focável/nomeada por fonte; `aria-pressed` do filtro representa seu estado real.
- `searchRails.ts`/`.test.ts` cobrem visibilidade das fontes, estado de carregamento, limiar de arraste e cálculo de scroll.

### CI e validação
- Moku Actions #243 / run `50407851532` e #244 / run `50408269294`: **success** — Svelte/TypeScript, traduções, testes unitários e build de produção.
- Validação manual pendente no perfil Moku Test/Windows: 1920×1080, 2560×1080 e janela menor; arraste, trackpad, barra, teclado, click pós-arraste, scroll isolado e reach do último cartão na borda direita.

Nenhum código funcional do Tsunagu foi alterado neste bloco.


## 82. Migração individual global, busca Keyword mais imediata e feedback parcial — 18/12/2026

### Migração individual
- Commit Moku `ecb034a2ace9fbd145d2c73e590c0c7d8d25d6c5` — botão **Migrar** fica visível diretamente na ficha de obra, fora de Manage.
- Ao abrir em modo switch sem sessão pendente, `MigrateModal` começa em idioma All e inicia busca pelo título atual em todas as extensões instaladas compatíveis, sem exigir selecionar uma extensão primeiro.
- A sessão anterior continua tendo prioridade. Ao abrir Show entry e voltar, a busca salva não é substituída por uma nova pesquisa global. Seleção manual, review, migração e carryover continuam no fluxo existente.
- A busca paralela continua limitada a quatro workers.
- Moku Actions #245 / run `50409100122`: **success** — Svelte/TypeScript diagnostics, translation checks, unit tests e production build.

### Primeira leva da Keyword e debounce
- Commit Moku `151617e4346a77b85a66169d2aebdad783f32d56`.
- Novo `keywordSearchPolicy.ts`: primeira renderização de cada fonte passa de 6 para 12 cards; expansão incremental também adiciona 12 por vez e respeita o total já carregado.
- Snapshots de sessão antigos que guardaram renderCount=6 sobem para 12 ao restaurar; listas que já estavam expandidas mantêm sua contagem maior.
- Debounce da busca global passa de 2.000 ms para 450 ms. Cada tecla aborta imediatamente a requisição anterior, limpa o timer velho e agenda apenas uma nova busca depois da pausa; a query é conferida novamente antes de disparar.
- Testes em `keywordSearchPolicy.test.ts` cobrem snapshots antigos, expansão incremental e janela de debounce.
- Moku Actions #246 / run `50413971807`: **success** — diagnóstico Svelte/TypeScript, traduções, testes unitários e build de produção.

### Plus/Check e feedback parcial
- Commit Moku `f7fcd2caa97c0de30996cfcbd772fa62533d5c4b`: o botão Add/Remove dos cards Source agora usa ícones Phosphor `Plus` e `Check` com tamanho 14, alinhamento comum e hit-area circular fixa de 27×27 px. A lógica e o estado aria-label não mudaram. Actions #247 / run `50414128233`: **success**.
- Commit Moku `a736453d7d2b4667c6dff47dcb0e9580af348f0d`: `searchRails.ts` resume separadamente fontes carregando, concluídas, vazias, com resultados e com falha. Keyword mostra progresso durante a consulta e informa quando resultados são parciais; se “somente fontes com resultados” estiver ligado, um atalho revela as fontes falhas para inspecionar e tentar novamente.
- Um erro de fonte não é contabilizado como resultado vazio. Fontes com resultados e erro simultâneos continuam classificadas como resultado útil + falha (por exemplo, quando uma página parcial carregou mas a seguinte falhou).
- Testes em `searchRails.test.ts` cobrem carregamento, vazio, erro, sucesso e resultado parcial com falha. Traduções atualizadas em inglês e chinês simplificado.
- Moku Actions #248 / run `50414321212`: **success** — Svelte/TypeScript, tradução, testes e build.

### Estado dos forks e validação
- Código funcional deste bloco está somente no Moku. Tsunagu não recebeu alterações funcionais.
- Moku head neste registro: `a736453d7d2b4667c6dff47dcb0e9580af348f0d`. Tsunagu head: `0d0881d0f0811fa281affb7bf94c61c76d0cd67e`.
- Actions Moku #245–#248: **success**. Actions Tsunagu #188–#191 seguem como última validação funcional documentada: **success**.
- Validação manual pendente no Moku Test/Windows: migração global em obra com muitas fontes, voltar de Show entry e restaurar sessão, seleção manual, carryover; digitação rápida e contínua, respostas obsoletas canceladas, primeira leva de 12, expansão e paginação; filtro de fontes com sucesso/erro/vazio/Cloudflare; mostrar fontes falhas e retry; observar Plus/Check em escala normal/zoom.
- Nenhum instalador foi gerado. Nenhuma instalação normal ou dado original do Suwayomi foi tocado.

### Próxima tarefa
- Continuar a auditoria dos toggles e estados acessíveis: confirmar nome/label, `role="switch"` + `aria-checked`, operação por Space, foco visível e consistência de estados desabilitados. Corrigir apenas lacunas objetivas e cobrir com testes/CI.
- Fazer a validação integrada no Windows dos blocos pendentes: migrar/carryover, Quick Add do antigo HTTP 404, lacunas, pastas, Diagnostics, credenciais, rails, cache/desempenho, ContextMenu e focus trap dos diálogos.
- Preservar a regra de não alterar upstream, `main`, PR #1 draft ou dados da instalação original.

Nenhum código funcional do Tsunagu foi alterado neste bloco.


## 83. Acessibilidade de menus contextuais e contenção de foco em diálogos — 19/12/2026

### ContextMenu compartilhado
- Commit Moku `544b88be37e8db5c0358243f5b857a98a90db528` — corrige a diferença entre o índice destacado e o foco real do navegador. Ao abrir, o primeiro item habilitado recebe foco; setas/Home/End percorrem os itens habilitados e ignoram separadores/desabilitados.
- ArrowRight abre submenu e transfere foco para sua primeira ação; ArrowLeft/Escape retornam ao item pai. Escape fecha o menu principal quando não há submenu aberto. Ao fechar por Escape/ação, o foco retorna ao elemento que abriu o menu; quando o usuário move foco para fora ou clica fora, o menu fecha sem interromper o novo destino.
- Itens usam `role="menuitem"`, pai de submenu anuncia `aria-haspopup`/`aria-expanded`, o submenu recebe rótulo derivado do pai e o foco de teclado tem contorno visível.
- Novo `src/lib/core/ui/menuNavigation.ts` e testes para navegação circular, itens desabilitados/separadores e listas vazias.
- Moku Actions #249 / run `50415084589`: **success** — Svelte/TypeScript diagnostics, translation checks, unit tests e production frontend build.

### Contenção de foco nos diálogos
- Commit Moku `17feda8b5ffe93d1030a352a7c4eb96b5f7b2820` — novo Svelte action `src/lib/core/ui/focusTrap.ts`.
- Aplicado ao diálogo Quick Add em SourceTab e ao painel/modal Configurações da extensão.
- Ao abrir, move foco ao primeiro controle visível habilitado; Tab/Shift+Tab circulam dentro do diálogo; foco programático/tentativa de sair é devolvido ao diálogo; ao desmontar, o foco retorna ao elemento que acionou a abertura quando ele ainda está conectado.
- Quick Add já impede Escape durante a gravação; o focus trap não altera a ação de salvar/cancelar nem as regras de identidade/pasta.
- Novo `focusTrap.test.ts` cobre movimento direto/inverso, wrap nas duas extremidades e diálogo vazio/sem índice atual.
- Moku Actions #250 / run `50415444047`: **success** — Svelte/TypeScript diagnostics, translation checks, unit tests e production frontend build.

### Validação e limites
- Esses checks são de compilação/testes automatizados e não substituem testar o comportamento real de foco no WebView do Windows.
- Validar mouse/teclado: abrir menu contextual, navegar por itens/submenus, Escape passo a passo, Tab saindo do menu, retorno de foco e foco visível; verificar item desabilitado e submenu próximo às bordas da janela.
- Validar Quick Add e Configurações da extensão com Tab/Shift+Tab, foco inicial, tentativas de foco fora, fechar por Escape/Cancelar/backdrop e restauração do acionador. Repetir durante carregamento e com erro.
- A auditoria de código dos toggles e botões de ícone foi concluída no bloco 84: switches com aria-label e aria-checked, nomes derivados dos títulos das preferências; botões icon-only de pastas com nomes acessíveis e sem papel interativo aninhado. Actions #251 **success**.
- Ainda falta validar no WebView do Moku Test/Windows foco, Tab/Shift+Tab, Escape, estados disabled, leitura de nomes/estados e contorno de foco em zoom/janela estreita. Os Actions aprovados não substituem essa validação manual.
- Nenhum código funcional do Tsunagu foi alterado. Nenhum instalador foi gerado e nenhum dado da instalação original do Suwayomi foi tocado.

### Próxima tarefa
- Executar a validação integrada no Moku Test/Windows para migração/carryover, busca/erros parciais, Quick Add, capítulos, pastas, Diagnostics, credenciais, desempenho, ContextMenu, focus trap e toggles; corrigir apenas regressões reproduzíveis.
- Após validar esse marco, retomar itens funcionais do plano que ainda tenham evidência e prioridade concreta.

Nenhum repositório upstream, branch `main`, PR #1 draft, instalação normal ou dado original do Suwayomi foi alterado.


## 84. Nomes acessíveis para toggles e botões de ícone — 19/12/2026

### Implementação Moku
- Commit c049b6a6fec41daf5b5973d913536eb5a912c6f7.
- FoldersSettings agora fornece aria-label explícito para chips de tipo de conteúdo (com tipo e ação), botões ocultar/mostrar abas, botões disabled das pastas internas, renomear/salvar, atualizar, baixar e excluir pasta.
- ExtensionSettingsPanel: switches de preferências de extensão agora têm aria-label com o título da preferência, além de role=switch e aria-checked.
- A linha de identidade da pasta não anuncia mais role=button em volta de outro botão; o nome da pasta continua sendo um botão real, com Enter/Space nativos, evitando controles interativos aninhados.
- A auditoria dos outros switches examinados em General, Appearance, Library, Reader, Player, Automation, Server e Performance encontrou nomes/estados acessíveis já presentes; não foram alterados sem necessidade.

### Testes e CI
- Moku Actions #251 / run 50415907094, commit c049b6a: **success** — Svelte/TypeScript diagnostics, translation checks, unit tests e production frontend build.
- Os blocos de foco relacionados foram aprovados imediatamente antes: #249 / 544b88b (ContextMenu com foco real e navegação de submenu) e #250 / 17feda8 (contenção/restauração de foco em Quick Add e Configurações da extensão).
- Não houve alteração funcional no Tsunagu.

### Validação manual pendente
- No Moku Test/Windows, usar teclado para acionar switches e chips, conferir Space/Enter, foco visível e estado anunciado; checar toggles desabilitados enquanto salvam.
- Com leitor de tela, confirmar nomes de tipo de pasta, ocultar/mostrar, atualizar/download/excluir, salvar e switch de preferência da extensão.
- Repetir em 100%, 125% e 150% e viewport estreito; verificar que a linha de pasta não captura foco como botão duplicado.

### Próxima etapa
- O P2.14 está implementado no código e aprovado no CI. Falta o teste manual integrado no WebView do Windows para confirmar foco/teclado/tecnologias assistivas.
- Depois executar a lista integrada de aceite pendente sem tocar na instalação normal nem nos dados originais do Suwayomi.

Nenhum instalador foi gerado. Nenhum repositório upstream, branch main, PR #1 draft ou dado original do Suwayomi foi alterado.


## 85. Checkpoint de continuidade: branches, Actions e gate de aceite local — 18/12/2026 (America/Sao_Paulo)

### Estado observado dos forks
- Moku `work/windows-desktop`: HEAD no início desta conferência `4ad7636e7f6b0ae53a142e0ec471f7008de97877`. É um commit de documentação `docs: record accessible menus, dialog focus and toggle labels [skip ci]`; último commit funcional: `c049b6a6fec41daf5b5973d913536eb5a912c6f7`.
- Tsunagu `work/windows-desktop`: HEAD no início desta conferência `4130d98ff18d0142d81732444bb83dc34345c9be`. É um commit de documentação `docs: sync accessibility audit and Windows validation status [skip ci]`; último commit funcional verificado: `b9d4abdfca` (retry seguro de itens de lote ignorados/falhos).
- Comparação com `main`: Moku está 325 commits à frente e 0 atrás; Tsunagu está 217 commits à frente e 0 atrás. As branches de trabalho contêm o respectivo `main` como ancestral. Nenhum commit foi enviado a `main`.
- Os dois `PROJECT_CONTEXT.md` foram buscados novamente na branch de trabalho e retornaram o mesmo blob SHA `4cf1857da4825494a1d89686ac06d25f14e94c63`, com 3.183 linhas e conteúdo byte a byte idêntico. Os dois READMEs também foram lidos nesta conferência.
- Os horários dos eventos do GitHub aparecem em UTC; por isso, commits registrados como 19/12/2026 entre 00:00 e 00:15 UTC correspondem à noite de 18/12/2026 em America/Sao_Paulo.

### GitHub Actions verificado
- Moku: runs #245–#251 concluídos com `success`. O último run funcional, #251 / `50415907094`, no commit `c049b6a6`, passou por diagnóstico Svelte/TypeScript, validação de traduções, testes unitários e build de produção do frontend.
- Tsunagu: os últimos runs de código #188–#191 estão documentados como `success`. Conferência detalhada dos runs #190 / `50395337030` (push) e #191 / `50395345108` (pull_request), ambos no commit `b9d4abdfca`: jobs backend `build / vet / test`, `cross-compile` e sandbox `gradle test` concluídos com sucesso.
- Os commits de documentação mais recentes usam `[skip ci]`; não representam uma nova validação do código funcional nem substituem os runs acima.
- Os failures antigos de retry no Tsunagu (#183–#187) foram seguidos pelas correções e pelos runs aprovados #188–#191. Não há falha mais recente que invalide o estado aprovado registrado aqui.

### Pull request e isolamento
- Tsunagu PR #1 — “WIP: Preserve unavailable sources during Mihon backup import” — continua `open`, `draft: true`, base `main`, head `work/windows-desktop`. Não foi mesclado e não deve ser mesclado nesta etapa.
- Moku não tem PR aberto nesta conferência.
- Nenhum repositório upstream foi alterado; nenhum instalador foi gerado; nenhuma instalação normal nem dado original do Suwayomi foi acessado ou modificado.

### Próxima tarefa obrigatória: aceite integrado no Windows
- A próxima etapa continua sendo a validação integrada no perfil isolado Moku Test/Windows antes de abrir outra área funcional. A integração do GitHub confirma compilação e testes automatizados, mas não executa o WebView do usuário, não reproduz extensões reais e não comprova os fluxos de rede/Cloudflare.
- Matriz pendente: migração individual global e retorno de Show entry com sessão preservada; seleção/revisão/carryover e retry; Quick Add incluindo a fonte que anteriormente retornou HTTP 404 e escolha de pasta; lacunas/intervalos de capítulos; menus e mutações de pastas; acesso ao Library Diagnostics; indicadores/edição de credenciais; pesquisa parcial, cancelamento, retry, 12 resultados iniciais, trilhos arrastáveis e layouts 1920×1080, 2560×1080 e janela menor; cache frio/quente, primeira resposta/capa/página e comparação de fontes rápidas, lentas e Cloudflare; ContextMenu, submenus, Escape, focus trap, retorno de foco e toggles por teclado/tecnologias assistivas em 100%, 125% e 150%.
- Incluir nessa mesma validação a matriz de FlareSolverr já documentada no plano complementar: Managed (download inicial, startup posterior, health-check e shutdown sem processos órfãos), External (/health saudável e inválido), Disabled (nenhum processo iniciado), erros de inicialização/porta e uma fonte realmente protegida por Cloudflare. A presença do solver não garante resolver todo CAPTCHA ou proteção de origem.
- A validação exige executar o Moku Test no Windows e observar a instalação isolada real. Ela não foi executada nesta conferência e não deve ser marcada como concluída por causa dos Actions. Reproduzir e corrigir apenas falhas observadas; depois retomar as próximas tarefas funcionais do roadmap.

### Resultado desta conferência
- Nenhum código funcional foi alterado. Foi feita a reconciliação do estado atual com o roteiro, commits, branches, PR e Actions, e este checkpoint foi registrado para impedir que a próxima conversa retome a partir de um SHA ou estado de CI desatualizado.
- Próximo passo de desenvolvimento após o aceite: corrigir somente regressões reproduzíveis encontradas na matriz integrada e, com o marco validado, escolher a próxima tarefa funcional pela prioridade já documentada.


## 86. Corrigir a revisão do Tsunagu usada pelo instalador de teste Windows — 18/12/2026

### Problema encontrado
- A primeira conferência confirmou que o workflow `.github/workflows/windows-test-build.yml` do Moku fixava o checkout do Tsunagu em `f109c685c1061ca31050ae8b3800f36501ca70b4` (`style(extensions): sort test imports`, 18/12/2026 09:56 UTC).
- Esse pin estava 28 commits atrás do HEAD atual do Tsunagu. A comparação identificou alterações funcionais posteriores em `backend/internal/api/graph/migration.go`, `backend/internal/api/graph/migration_test.go` e na migração SQL `0037_bulk_migration_job_persistence.sql`, além de atualizações documentais. Assim, o Moku Test poderia ser empacotado com um backend de migração desatualizado.
- O commit funcional revisado mais recente do Tsunagu é `b9d4abdfcaba197db115bfae653e9c9d2151488d` (`test(migration): cover retrying skipped batch items`). Os commits posteriores no head conferido eram sincronizações de documentação.

### Correção aplicada no Moku
- Atualizado `.github/workflows/windows-test-build.yml` para fixar o Tsunagu em `b9d4abdfcaba197db115bfae653e9c9d2151488d`. O Go backend e o sandbox JAR passam a ser compilados do mesmo snapshot funcional revisto.
- Commit Moku: `3403fc026b69abdf9441b199add6b123b9278a5a` (`ci(windows): build Moku Test with current reviewed Tsunagu`).
- A alteração atingiu o gatilho do workflow `Windows Test Installer` em `work/windows-desktop`. Run #16 / `50417227322` no commit `3403fc026b69abdf9441b199add6b123b9278a5a` terminou com **success** em todas as etapas, incluindo compilação do backend, JAR, runtime verificado, build Tauri e upload. Artefato `Moku-Test-Windows-x64-3403fc026b69abdf9441b199add6b123b9278a5a`, tamanho 126.795.844 bytes, criado em 18/12/2026 21:33 (horário de Brasília) e com expiração em 01/01/2027 21:33 (horário de Brasília). A validação frontend #253 / run `50417227419` foi cancelada; o run posterior #254 / `50417274491` concluiu com success.
- Não foi iniciada manualmente uma build adicional nem alterada a configuração para usar o Tsunagu upstream.
- Revisada também a segregação dos dados: `tauri.windows.conf.json` usa o identificador `io.github.MokuProject.Moku.Test`; o workflow define `MOKU_TEST_BUILD=1`; e `src-tauri/src/backend.rs` escolhe `app.path().app_config_dir()/Tsunagu` nesse modo, em vez da pasta compartilhada `%APPDATA%\\Tsunagu` da instalação normal. O comando `backend_data_dir` expõe o diretório efetivo para conferência. A validação deve começar verificando esse caminho no Moku Test antes de importar ou alterar qualquer biblioteca.

### Próximo passo e validação
- Confirmar a conclusão do Windows Test Installer #16 / run `50417227322`, verificar todos os passos de build/empacotamento e o artefato `Moku-Test-Windows-x64-<sha>` (retenção configurada de 14 dias). Se falhar, inspecionar os logs do job antes de pedir ao usuário para testar. Conferir também o resultado do frontend CI #253 / run `50417227419`.
- Somente com o artefato aprovado, instalar no perfil isolado Moku Test e executar a matriz de validação integrada registrada na seção 85. Não usar a instalação normal e não apontar para a biblioteca original do Suwayomi.
- A matriz manual ainda não foi executada; correção do pin não prova por si só que o instalador ou os fluxos de runtime funcionem.
- Tsunagu recebeu apenas a sincronização deste documento; nenhum código funcional do Tsunagu foi alterado nesta etapa.

Nenhum instalador foi declarado válido nesta etapa; nenhum repositório upstream, branch `main`, PR #1 draft, instalação normal ou dado original do Suwayomi foi alterado.


## 87. Regressões observadas no Moku Test: busca, extensões, detalhes e inventário — 18/12/2026

### Relato do teste integrado
- O usuário testou o instalador Moku Test gerado pelo Windows Test Installer #16. Relatou demora muito elevada ao carregar telas, procurar/adicionar extensões e pesquisar globalmente (uma tentativa levou aproximadamente três minutos, sem resultados aparentes).
- O catálogo de extensões ficou difícil de usar devido à separação de idiomas: ao procurar uma extensão, determinadas variantes não aparecem quando o idioma global configurado é diferente. O usuário não quer precisar trocar a preferência global apenas para descobrir/instalar um pacote.
- A busca global não apresentou resultados durante a observação. A aba Tags também não mostrou resultados em tempo aceitável; não foi possível confirmar se a pesquisa falhou ou apenas ficou aguardando.
- Ao abrir uma obra, ocorreram mensagens equivalentes a “could not load full details / show in cached data”, “could not load series” e “internal system error”. Os cards também exibiram “chapter inventory unavailable / missing chapters could not be checked”.
- Nenhuma obra foi adicionada à biblioteca e nenhum backup foi importado. O usuário decidiu não testar importação enquanto o aplicativo não consegue abrir e ler obras com uma instalação vazia.
- O filtro da aba de fontes agora funcionou. O usuário pediu apenas que o controle seja reposicionado mais acima, próximo aos controles Popular/Recentes.
- Não foram observados ou relatados problemas novos com o funcionamento do filtro de fontes. Não reabrir a correção antiga de FilterNode sem evidência de regressão.
- Nenhuma biblioteca real foi usada nesta validação; nenhum dado original do Suwayomi foi alterado.

### Build testada e CI
- Moku Test #16 / run `50417227322`, commit Moku `3403fc026b69abdf9441b199add6b123b9278a5a`: **success**. Checkout de Moku e Tsunagu, Go build, build do sandbox JAR, download/verificação SHA-256 do runtime, Tauri build Windows x64 e upload do artefato passaram.
- Artefato: `Moku-Test-Windows-x64-3403fc026b69abdf9441b199add6b123b9278a5a`, 126.795.844 bytes; retenção até 02/01/2027 00:33 UTC.
- O backend e o sandbox desse artefato foram compilados do fork Tsunagu no commit funcional revisado `b9d4abdfcaba197db115bfae653e9c9d2151488d`, e não do pin antigo que estava 28 commits atrás.
- Moku Desktop Validation #253 / run `50417227419` foi cancelado; #254 / run `50417274491` (documentação) concluiu com success. O último CI funcional do frontend continua #251 / run `50415907094`, success em Svelte/TypeScript, traduções, testes unitários e build de produção.
- Tsunagu #190 / `50395337030` (push) e #191 / `50395345108` (PR) continuam como os últimos checks funcionais verificados: backend build/vet/test, cross-compile e Gradle sandbox test **success**.
- O CI aprovado não contradiz o relato: os workflows não reproduzem a rede das extensões, os tempos reais de Cloudflare ou o WebView interativo do usuário.

### Causas concretas encontradas na auditoria do código

#### A. Catálogo de extensões indevidamente acoplado ao idioma global — bug confirmado
- Em `src/lib/components/extensions/Extensions.svelte`, a consulta do catálogo recebe o filtro local `langFilter`, mas depois os resultados também são descartados por `filterSourcesByGlobalLanguages(items, enabledSourceLanguages)`.
- A mesma filtragem reaparece em `groupExtensions()` via `src/lib/components/extensions/lib/extensionGrouping.ts` e na lista de fontes instaladas construída para a tela.
- Portanto, uma preferência global que habilite apenas uma variante de idioma pode ocultar outras variantes do catálogo de instalação. Isso explica diretamente por que o usuário precisa alterar o idioma global para encontrar certas extensões.
- Correção prevista: separar catálogo/instalação das preferências usadas pela pesquisa. O catálogo deve apresentar todas as variantes disponíveis por padrão; qualquer filtro de idioma dentro da própria tela deve ser local, explícito e começar em “Todos”. Não alterar a preferência global ao navegar pelo catálogo.
- Nuance importante: a regra anterior do projeto define `All` como uma variante real e independente, não como curinga. `Search.svelte` e `filterSourcesByGlobalLanguages()` também fazem filtragem exata na Busca global. Transformar globalmente All em “todos os idiomas” seria uma mudança de produto diferente e precisa ser decidida separadamente; não deve ser confundida com a correção do catálogo de extensões.

#### B. Keyword dispara consultas para todas as fontes simultaneamente — forte candidato para a lentidão
- `src/lib/components/browse/KeywordTab.svelte` usa `Promise.allSettled(visible.map(...))` para iniciar uma consulta GraphQL para cada fonte visível, sem passar pelo limitador `runConcurrent()`.
- Outras áreas utilizam `runConcurrent()` com `CONCURRENCY = 4`. Essa diferença permite que uma preferência com muitas fontes/variantes lance dezenas de pesquisas simultâneas contra o mesmo Tsunagu/sandbox.
- `Search.svelte` também inicia automaticamente o carregamento do Popular ao entrar na aba Keyword. Essa operação tem seu próprio AbortController e não é cancelada quando o usuário digita uma consulta; assim, Popular pode continuar disputando sandbox, rede e banco enquanto Keyword inicia as próprias consultas.
- Correção prevista: limitar Keyword a concorrência controlada (inicialmente quatro workers, ajustável após medições), abortar/pausar Popular quando houver consulta digitada e ao trocar de aba, adicionar timeout/cancelamento por fonte e manter atualização progressiva assim que cada fonte responder. Uma fonte lenta ou com erro não deve segurar as outras.

#### C. Tags combina pré-carregamento de catálogo e enriquecimento de metadados
- Ao abrir a aba Tags, `Search.svelte` chama `startSourceCacheBuild()`: busca até três páginas de Popular por fonte para preencher o cache e, depois, dispara enriquecimento de gêneros/status em lotes de até 80 obras, com quatro consultas concorrentes.
- Ao aplicar filtros em `TagTab.svelte`, o fluxo ainda consulta filtros de cada fonte, percorre até duas páginas por passagem e pode solicitar detalhes de até 80 candidatos para validar tags/status. A concorrência é limitada a quatro, mas há muitas chamadas secundárias.
- Correção prevista: mostrar a estrutura da aba sem esperar o cache completo; não enriquecer dezenas de obras antes de a primeira pesquisa útil; priorizar resultados de filtro nativo, processar metadados em lotes menores/lazy e exibir progresso/falhas por fonte. Preservar o cache e o comportamento correto do filtro já confirmado pelo usuário.

#### D. Verificação de capítulos é iniciada pelos próprios cards de busca
- `src/lib/components/shared/manga/ChapterCompleteness.svelte` dispara `tsunagu.mangaInfo(..., true)` quando cada card chega a 160 px da viewport.
- Esse caminho chama `ResolveMedia(syncChapters: true)` e solicita uma lista de capítulos remota. `chapterInventory.ts` limita a três inventários em paralelo e mantém cache de sucesso por 15 minutos, mas uma grade de resultados pode formar uma fila de novas consultas de sincronização.
- Isso pode competir com a busca e também explica por que o aviso de inventário aparece quando o endpoint remoto falha. A mensagem “unavailable” significa que a checagem falhou; não significa que a obra tenha zero capítulos nem que não existam lacunas.
- Correção prevista: separar a primeira exibição do resultado da checagem profunda. Priorizar título/capa/abertura da obra; mover a checagem completa para uma fila de baixa prioridade, com limite por tela e cache/deduplicação. Manter contagem/lacunas quando a verificação conseguir concluir, sem inventar zeros e sem bloquear leitura ou busca.

#### E. Falha de detalhe/abertura ainda não tem causa-raiz comprovada
- Preview usa `loadSeriesMetadata()`; a página da obra resolve a identidade da fonte, consulta `libraryEntry` e depois carrega/sincroniza capítulos. Os erros reportados podem ocorrer na resolução remota, na leitura GraphQL do registro, no sandbox, no carregamento da lista de capítulos ou no banco.
- O backend `ResolveMedia` chama `ResolveMediaForSource(..., syncChapters)`; `Search` chama o sandbox e registra os resultados por fonte no banco. Essas chamadas podem devolver erros reais da extensão/sandbox, mas o relato visual “internal system error” não identifica qual delas falhou.
- Não é correto afirmar que uma causa específica já foi descoberta sem o erro GraphQL/log do backend correspondente. Próxima investigação: capturar a operação e mensagem completa no painel Settings > Performance e no diagnóstico/log do backend, correlacionando `preview.metadata`, `series.metadata`, `series.chapters`, `browse.keyword.source:...` e `chapterInventory`. Melhorar a UI para preservar metadados/capítulos já armazenados mesmo quando a atualização remota falhar e mostrar a causa real em vez de uma mensagem genérica.

#### F. Instalação de extensões envolve download e inicialização real do sandbox
- O fluxo de instalação do Moku chama `installExtension`; no Tsunagu isso executa o download/instalação do pacote, garante o sandbox JVM e chama `LoadExtensions` para carregar a extensão, antes de devolver sucesso.
- A demora pode estar no download do repositório, no carregamento JVM ou na descoberta/registro das variantes. O código atual apresenta estado de trabalho, mas não permite separar claramente essas fases para o usuário.
- Além disso, a primeira consulta `installedExtensions` do backend pode carregar em lote os catálogos de variantes de todas as extensões instaladas no sandbox. Isso é outro candidato a atrasar a primeira entrada em Busca/Extensões; precisa ser medido antes de escolher entre descoberta assíncrona, lazy ou cache persistente.
- Correção prevista: instrumentar separadamente download, instalação, sandbox LoadExtensions e refresh do catálogo; exibir progresso/fase e não bloquear telas que não precisam do catálogo completo.

### Ordem proposta de correção
1. Corrigir imediatamente o isolamento dos idiomas do catálogo de extensões, com testes unitários para garantir que PT-BR, EN e All continuem visíveis sem alterar as preferências de busca.
2. Corrigir a concorrência da Keyword e cancelar Popular enquanto uma busca digitada estiver ativa; adicionar timeout por fonte e testar que uma extensão lenta não impede resultados de outras.
3. Rebaixar a checagem de inventário de capítulos na grade de busca para trabalho secundário e limitado, preservando o contador de lacunas quando a consulta concluir.
4. Obter evidência do erro de detalhe/abertura e corrigir o ponto exato; garantir que metadados e capítulos já armazenados possam abrir mesmo quando a sincronização remota falhar.
5. Reduzir o pré-carregamento/enriquecimento da aba Tags e instrumentar a descoberta inicial de variantes, sem remover filtros ou dados úteis.
6. Adicionar fases/progresso da instalação de extensões e medir cada etapa.
7. Reposicionar o controle de filtro da aba Source para perto de Popular/Recentes. É uma melhoria visual de baixo risco, mas deve vir depois de o fluxo de leitura/busca voltar a funcionar.

### Testes que precisam acompanhar as correções
- Catálogo: conta com preferência global somente PT-BR, somente EN, somente All e combinações; todas as variantes continuam encontráveis na tela de instalação; a pesquisa global continua respeitando a configuração que o usuário escolheu.
- Keyword: muitas fontes, mistura de fonte rápida/lenta/Cloudflare, digitação contínua, cancelamento de consulta antiga, primeira resposta útil, falha parcial, timeout e nenhuma concorrência acima do limite definido.
- Chapter inventory: cartões visíveis em grande quantidade, deduplicação, fila cancelável e baixa prioridade; ausência de inventário não pode bloquear abertura da obra nem virar contagem zero.
- Detalhe: abrir uma obra com fonte saudável, fonte lenta e fonte que falha; registrar a mensagem GraphQL real; abrir metadados/capítulos já armazenados quando a origem ficar indisponível.
- Tags: cache frio/quente, progresso durante enriquecimento, filtros nativos e fallback, fontes lentas e falhas; confirmar que o primeiro resultado útil não depende de 80 consultas de detalhe.
- Instalação: separar tempos de download, sandbox load e refresh; verificar que o catálogo atualiza sem recarregar desnecessariamente toda a biblioteca.
- Filtro Source: manter o funcionamento aprovado e conferir apenas o novo posicionamento visual.

### Limite desta investigação
- Código e workflows foram inspecionados, mas não foi possível reproduzir a instalação Windows nem coletar os logs do processo local a partir desta sessão. As causas A e B são confirmadas no código; C/D/F são mecanismos concretos que podem explicar a carga; E permanece sem causa-raiz até observar a mensagem/stack real.
- Nenhum código funcional foi alterado neste registro. Nenhuma obra foi adicionada, nenhum backup foi importado e nenhum dado original do Suwayomi foi lido ou modificado.


## 88. Primeira rodada de correções de regressão: catálogo de idiomas e concorrência da Keyword — 19/12/2026

### Moku — implementação
- `src/lib/components/extensions/lib/extensionGrouping.ts`: removido o filtro por `enabledExtensionLangs`. O agrupamento recebe todas as variantes e usa somente `extensionLanguageOrder` para escolher a variante principal e ordenar as demais.
- `src/lib/components/extensions/Extensions.svelte`: removida a filtragem global da resposta do catálogo e da lista de extensões instaladas apresentada nesta tela. O seletor local continua enviando `langFilter` ao catálogo; a lista de idiomas disponíveis é derivada das variantes encontradas, não das preferências globais. Alterações globais não resetam mais a paginação do catálogo. A ordem global continua sendo aproveitada como prioridade visual, sem controlar visibilidade.
- A semântica de `All` na busca global não foi alterada: continua sendo variante real e independente. O filtro local da tela de instalação não mostra `All` como opção de idioma separado, seguindo a UI anterior; a variante continua presente no catálogo.
- Commits: `c2c5dca6a799926c07f33f8edddbed8363d8cb2f`, `25c0e8d1190a9b28f74090107e8a69773e060a81`, `64cacc1ed6b8104df50d7dfcbb513664ca693400`.
- Testes de agrupamento existentes foram atualizados para a nova regra; novo `extensionGrouping.test.ts` cobre variantes EN/PT-BR/All e separação por tipo de conteúdo. Commits de teste: `2f6e44e05b18897f614e57d05eb870029067758a`, `33d63e56ea5c59d2f588beebe4660187bb7ba201`, correção de ordenação `1424353a99169995fe7701220d379181ddaabb27`.

### Moku — busca Keyword/Popular
- `keywordSearchPolicy.ts`: criado `runKeywordTasks()` com worker pool limitado a quatro tarefas simultâneas, cancelamento cooperativo e constante `KEYWORD_SEARCH_CONCURRENCY`.
- `KeywordTab.svelte`: pesquisa por fonte agora passa pelo worker pool, em vez de iniciar todas as fontes via `Promise.allSettled(visible.map(...))`. A atualização da query na URL é notificada imediatamente ao digitar; a execução da busca continua respeitando o debounce de 450 ms.
- `Search.svelte`: quando há query ativa na aba Keyword, o batch Popular é abortado/resetado. Ao limpar a query, Popular pode iniciar novamente a partir do estado limpo. Isso elimina a disputa concorrente entre Popular e Keyword, evitando reaproveitar cursores de uma batch cancelada.
- Testes em `keywordSearchPolicy.test.ts` cobrem teto de concorrência e não agendamento de tarefas adicionais depois do cancelamento.
- Commits: `938dc174b6864a8d7ef3959e40f31f79709e5939`, `14921a9e447024cb8162049401e33e77ed87d90c`, `4f438a7842902434390f2983df51ba8b5259381c`, `145bd8c704f22204d3330ba75af944fa39c68c4e`.

### CI e validação
- Run #261 / `50434996305` executou diagnósticos e 207/208 testes passaram; um teste falhou porque a expectativa de ordem do catálogo estava invertida. A asserção foi corrigida em `1424353a`.
- Runs #257–#265 foram cancelados por commits mais novos enquanto a fila de CI era atualizada. Último run correspondente ao HEAD validado até aqui: #266 / `50435115816`, commit `1424353a`, ainda **pending/queued** na última consulta; não declarar os testes finais aprovados antes de conferir seu resultado.
- Nenhuma build/instalador Windows foi gerada para essas alterações. Nenhum teste de runtime local foi possível nesta sessão.
- Tsunagu não recebeu alteração funcional nesta rodada; foi atualizado somente o documento compartilhado.

### Próxima sequência obrigatória
1. Confirmar CI #266; corrigir qualquer erro antes de novas mudanças.
2. Revisar o comportamento do cancelamento Popular/Keyword em troca de aba, limpar query, restauração de sessão e digitação rápida.
3. Em etapa separada, tornar o inventário de capítulos um trabalho secundário com fila limitada/cancelável, sem bloquear a busca nem a abertura.
4. Capturar o erro GraphQL/log real de `could not load series` / `internal system error` e corrigir a causa-raiz, preservando leitura de dados já armazenados.
5. Reduzir o pré-carregamento/enriquecimento de Tags e instrumentar o tempo de instalação das extensões.
6. Só gerar um novo instalador Windows quando as correções P0 relevantes estiverem agrupadas; não gerar instalador por cada commit pequeno.

Nenhum dado original do Suwayomi foi alterado; nenhuma obra ou backup foi importado nesta rodada.


## 89. Segunda rodada — fila de inventário de capítulos cancelável e priorizada (19/12/2026)

### Moku — inventário de capítulos
- `chapterInventory.ts`: preservado o teto global de três sincronizações simultâneas. A fila agora distingue tarefas `background` e `interactive`; uma seleção explícita (como a revisão de migração) passa à frente de enriquecimentos de cartões que ainda aguardam execução.
- O carregador aceita `AbortSignal` por consumidor. Se um cartão sai da área de observação e não há outro consumidor interessado, sua tarefa ainda enfileirada é removida e a entrada pendente do cache é liberada. Pedidos duplicados continuam compartilhando a mesma tarefa; se um consumidor cancela, os demais não são afetados.
- `ChapterCompleteness.svelte`: o observador permanece ativo durante a vida do cartão. O enriquecimento começa perto da viewport (margem existente de 160 px), é cancelado se sair dessa região enquanto aguarda, e pode ser retomado ao voltar. Se a chamada já começou, o pedido de rede não é interrompido pelo adaptador atual; o consumidor deixa de aguardar e a resposta concluída ainda pode alimentar o cache.
- Novo `chapterInventory.test.ts`: verifica que o cancelamento do último consumidor retira a tarefa pendente e permite nova tentativa, e que uma tarefa interativa passa à frente de uma tarefa secundária.
- Commits: inventário/prioridade `73a1f43d35c6da041072a107609a9b8b7d2a468c`; cancelamento por viewport `cd1edb0ce4651df49ebe977db833a234c6a73b85`; testes `ed996809a5f8d6614bc99859c830e01d8a764d38`.

### CI e validação
- Run #268 / `50435196412`, commit `5355dbd`: **success**; validou as correções anteriores de catálogo e Keyword/Popular.
- Run #271 / `50435594023`, commit `ed996809`: **success** em diagnóstico Svelte/TypeScript, checagens de idioma, testes unitários e build de produção. Esta execução inclui os três arquivos da segunda rodada.
- O estado anterior de #266/#268 descrito nas seções anteriores foi superado pelos resultados acima. A branch `work/windows-desktop` de Moku está no commit `ed996809a5f8d6614bc99859c830e01d8a764d38`.
- Não foi gerado instalador; não houve teste de runtime Windows nesta sessão.

### Tsunagu e preservação de dados
- Nenhuma alteração funcional no Tsunagu nesta rodada. O documento compartilhado foi sincronizado com o Moku.
- Nenhum dado original do Suwayomi foi lido para migração, sobrescrito ou alterado; nenhum backup foi importado.

### Próximas etapas
1. Investigar a abertura de obras capturando a mensagem GraphQL/erro real. A sincronização remota de capítulos é separada da consulta de metadados e possui fallback para capítulos armazenados; ainda não há evidência suficiente para escolher uma causa-raiz única.
2. Revisar a experiência de abertura para que metadados possam aparecer antes de uma sincronização remota demorada, mantendo a lista de capítulos com estado de carregamento.
3. Reduzir o enriquecimento/pré-carregamento de Tags e medir cada fase da instalação de extensões antes de otimizar.
4. Revisar busca Keyword/Popular em alternância de abas, restauração de sessão e digitação rápida.
5. Gerar um instalador Windows só depois de agrupar as correções prioritárias; não criar instalador por commit pequeno.


## 90. Terceira rodada — abertura antecipada da página de obra (19/12/2026)

### Moku — metadados e capítulos carregados separadamente
- `SeriesDetail.svelte` agora chama `loadSeriesMetadata()` para resolver e renderizar os metadados armazenados da obra sem aguardar a sincronização de capítulos.
- Assim que os metadados chegam, a tela atualiza cabeçalho/estado da obra e inicia `seriesState.loadChapters(id)` em paralelo. A lista de capítulos continua usando o estado `loadingChapters` existente, inclusive o indicador de carregamento quando ainda não há capítulos.
- `loadSeries()` foi preservada para outros fluxos que ainda precisam do contrato antigo (metadados + capítulos antes do retorno). A alteração foi restrita ao fluxo da página SeriesDetail.
- Isso melhora o tempo até a página aparecer, mas não comprova nem corrige a causa-raiz de mensagens GraphQL específicas. O erro real do ambiente do usuário ainda precisa ser capturado. O fluxo de capítulos existente faz fallback para os capítulos armazenados quando a sincronização remota falha.
- Commit: `e2b9f27977d7752ddd1b210bacceb131f291641c`.
- CI Moku #274 / run `50435800740`: **success** em Svelte/TypeScript, checagens de idioma, testes unitários e build de produção.

### Tsunagu, CI e segurança
- Nenhuma alteração funcional no Tsunagu nesta rodada. O documento compartilhado foi sincronizado; o Actions #196 / `50435735480` ainda estava em execução na última consulta.
- Sem instalador e sem teste de runtime no Windows nesta sessão.
- Nenhum dado original do Suwayomi foi alterado; nenhum backup/biblioteca foi importado.

### Próxima etapa
1. Investigar o erro real da abertura com mensagem GraphQL completa e logs do Tsunagu, sem presumir falha da extensão ou do banco.
2. Avaliar o pré-carregamento de gêneros/Tags: identificar se a hidratação global está competindo com navegação e busca, e só então alterar a política com testes.
3. Instrumentar cada fase da instalação de extensões e reduzir o trabalho que roda antes de a interface estar utilizável.
4. Validar alternância Keyword/Popular e restauração de sessão; depois mover filtros para a posição acordada junto de Popular/Recent.


## 91. Quarta rodada — recuperação e contenção de carga da aba Tags (19/12/2026)

### Moku — busca de Tags resiliente
- Novo `filterOptionsCache.ts`: árvores de filtros nativos são compartilhadas entre montagens da aba e chamadas simultâneas, com TTL de 15 minutos e limite de 256 fontes. Falhas não entram no cache; a próxima tentativa volta a consultar a fonte. O cache atualiza sua ordem de uso ao receber/acessar uma entrada para remover primeiro as entradas resolvidas menos usadas.
- `TagTab.svelte`: quando `filterOptions` falha para uma extensão, a fonte não é mais descartada. A busca tenta o endpoint textual da extensão e mantém a validação local de metadados. Falhas do endpoint de busca continuam marcadas como falha real da fonte.
- Novo `concurrentTasks.ts`: worker pool puro, sem dependências de Svelte, com limite de concorrência configurável e padrão compatível de quatro tarefas. `searchFilter.ts` mantém a exportação de compatibilidade.
- `Search.svelte`: montagem especulativa do cache Popular e enriquecimento secundário de gêneros usam duas tarefas concorrentes, preservando quatro para as buscas interativas. O primeiro lote automático de enriquecimento foi reduzido de 80 para 24 obras; o controle existente permite carregar os lotes seguintes manualmente.
- Testes novos cobrem compartilhamento de chamadas simultâneas, cache de resultados bem-sucedidos, nova tentativa após falha e respeito ao limite menor do worker pool.
- Commits relevantes: cache/fallback `4c7475f1fe94e399374b48799436a58eea7df3a7`, `c7b0a5c1243e081c9914fe8c633d9ecc595d4a40`, `ebe086a7b75b621ddcbe1fa5a6bac6f24781fcc3`, `98a128492fbcd75d3946cb9ac91c56e967aa896d`, `be45768a5f3158e029bf8dc8f1f83e40bc43bf04`; contenção de carga e worker pool `f22f29b927d6bc8cb0fe5779cd4178d5780e27e9`, `246fffc57ecfa13c3f385eb0130fc4b115f52fb4`, `380d20453e97ef7fc5716e5121593d3634486d17`, `6b5a4e1fdbac6cb6d7ab604102cb841f9995c499`, `9f4210c476e4f03fd66ea26b1c341c897787ac80`, `3a24715b8aca51f16591a844da5ff6f1e2396ac7`.
- CI: #280 / run `50436189502` success para fallback/cache; #285 / `50436392554` detectou import incorreto do worker no teste; worker foi isolado em módulo puro e #288 / `50436497102` terminou com **success** em Svelte/TypeScript, checagens de idioma, testes unitários e build de produção. A branch Moku ficou em `3a24715b8aca51f16591a844da5ff6f1e2396ac7`.

### Tsunagu, dados e estado do projeto
- Nenhuma alteração funcional no Tsunagu nesta rodada. O backend e o sandbox não precisaram de mudanças para o fallback, que é tratado no cliente Moku.
- O Actions #196 / run `50435735480` já tinha concluído com sucesso `build / vet / test`, `cross-compile` e `gradle test`; na última consulta, apenas ações de limpeza do cache do runner ainda apareciam em andamento.
- Os dois `PROJECT_CONTEXT.md` foram conferidos byte a byte iguais e sincronizados.
- Nenhum instalador foi gerado; não houve teste manual de runtime Windows; nenhum dado original do Suwayomi foi modificado ou importado.

### Próximas etapas
1. Tornar visível na tela da obra o erro real de sincronização de capítulos e oferecer retry claro, sem ocultar capítulos locais em cache.
2. Capturar o erro GraphQL original da abertura e seguir a causa até o resolver/backend, em vez de presumir que seja falha da extensão.
3. Instrumentar a instalação de extensões, distinguindo download, validação, instalação, refresh e leitura da lista.
4. Revisar a posição dos filtros junto dos controles Popular/Recent e validar alternância Keyword/Popular, restauração de sessão e navegação rápida.


## 92. Quinta rodada — erros de sincronização de capítulos visíveis e retry (19/12/2026)

### Moku — estado parcial explícito na página de obra
- `SeriesDetail.svelte` agora observa `seriesState.chapterError(mediaId)` e apresenta a mensagem recebida em um banner de erro acessível junto à lista de capítulos.
- O banner oferece `Retry`, que chama `seriesState.loadChapters(mediaId, true)`. A rotina central continua sendo responsável por buscar metadados, sincronizar capítulos e, se a fonte falhar, carregar os capítulos que já estavam armazenados.
- A lista armazenada não é apagada quando a sincronização remota falha; a interface informa claramente que a lista pode estar desatualizada e permite tentar novamente.
- Removida a chamada duplicada em `refreshChapters()`: anteriormente ela chamava `tsunagu.syncChapters()` diretamente e, em seguida, `loadChapters(force)`, que fazia outra sincronização. Agora existe uma única operação de sync por atualização.
- Commit: `a970f0415a9732c67afc14049d94f57e3a5fbc1d`.
- CI Moku #291 / run `50436790872`: **success** — Svelte/TypeScript, checagens de idioma, testes unitários e build de produção.

### Tsunagu, dados e validação
- Nenhuma alteração funcional no Tsunagu. A alteração é apenas de apresentação/coordenação no Moku e usa o estado de erro já exposto pelo adapter.
- CI Tsunagu #198 / run `50436668404`: sandbox concluiu com sucesso; backend estava em execução na última consulta após setup. A última validação completa de backend/cross-compile/sandbox continua sendo #196, cujas etapas funcionais passaram.
- Nenhum instalador gerado; não houve execução manual da aplicação no Windows. Nenhum dado original do Suwayomi foi alterado; nenhum backup foi importado.

### Limite da correção e próximas etapas
- Isso corrige a falta de visibilidade e de retry para falhas de sincronização de capítulos. Não comprova nem resolve a causa-raiz das mensagens originais de GraphQL/abertura de obra: ainda precisamos de uma captura do erro real no ambiente onde ocorre.
1. Observar a mensagem mostrada após uma falha real e seguir o erro até o resolver/backend com logs concretos.
2. Reorganizar os filtros da busca para ficarem junto dos controles Popular/Recent, preservando a lógica e a acessibilidade.
3. Instrumentar as fases de instalação de extensões e separar tempo de download, validação, escrita e atualização do catálogo.
4. Fazer uma rodada integrada de alternância Keyword/Popular/Tags, navegação rápida, reabertura de obra e repetição de sync; só depois consolidar uma compilação Windows.


## 93. Sexta rodada — filtros da fonte alinhados a Popular/Recent (19/12/2026)

### Moku — reorganização do cabeçalho da aba Fontes
- O botão de filtros nativos saiu da faixa independente abaixo do seletor Popular/Recent e passou para a própria `sourceModeBar`, junto dos botões Popular/Recent e Ocultar salvos.
- Painel de filtros, contagem, estado ativo, indicador de carregamento, erro e Retry preservados; a mudança é apenas de hierarquia visual e posicionamento.
- A barra agora permite quebra de linha para larguras menores; a mensagem de erro possui limite de largura e ellipsis para não empurrar os demais controles.
- Commit: `bd7558c048220bacf295c4bfe15afefbdc81979c`.
- CI Moku #294 / run `50437054558`: **success** — Svelte/TypeScript, checagens de idioma, testes unitários e build de produção.

### Investigação seguinte — instalação de extensões
- Moku já possui amostras de desempenho locais para o catálogo instalado (`extensions.installed_catalog`) e para contagem da biblioteca (`extensions.library_counts`), além da medição por requisição GraphQL.
- O caminho do backend está dividido: `Syncer.InstallExtension` valida o nome, procura o pacote, seleciona URL/formato, baixa e grava o arquivo e registra o caminho no banco. O resolver GraphQL depois garante o sandbox, carrega a extensão, persiste `supportsLatest` e notifica a atualização do catálogo.
- Próximo passo é medir explicitamente cada estágio sem registrar URLs privadas, credenciais ou conteúdo do arquivo. A medição só no cliente cobre a mutação como um todo; a decomposição interna exige instrumentação do backend.

### Tsunagu e segurança
- Nenhuma alteração funcional no Tsunagu nesta rodada.
- O CI Tsunagu #199 / run `50436930265` ainda estava executando backend e sandbox na última consulta; #197 concluiu com sucesso antes da atualização documental.
- Nenhum instalador ou teste manual do Windows; dados originais do Suwayomi intocados; nenhum backup importado.

### Próximas etapas
1. Instrumentar tempo de download, registro do pacote, carregamento no sandbox e atualização do catálogo usando métricas locais seguras.
2. Verificar a captura de erro GraphQL de abertura de obra e seguir a causa real com logs do ambiente.
3. Validar a posição dos filtros em tamanhos de janela diferentes e alternância entre Popular/Recent/Busca; consolidar uma rodada integrada depois.


## 94. Sétima rodada — medição local da instalação e atualização de extensões (19/12/2026)

### Moku — amostras em Configurações → Desempenho
- Adicionado `measureExtensionPhase()` em `Extensions.svelte`, usando o coletor de métricas local existente. A função finaliza a amostra como sucesso/erro e propaga a falha original.
- Instalar, atualizar e desinstalar pelo catálogo agora registram `extensions.<op>.server_mutation`. Instalação externa e instalação de arquivo geram `extensions.install_external.server_mutation` e `extensions.install_file.server_mutation`.
- O refresh posterior é medido separadamente como `extensions.catalog_refresh`. A camada de estado já registra `extensions.installed_catalog`; a carga de contagens da biblioteca registra `extensions.library_counts`. As requisições GraphQL são contadas separadamente por nome de operação, sem reter consultas nem variáveis.
- As amostras são locais, limitadas pelo coletor já existente e visíveis em Configurações → Desempenho. Não enviam telemetria, URLs, nomes de arquivo ou conteúdo de extensões.
- Commit: `fbdcb7cbe53ad4bac7964b2fde0a3ee434d3a150`.
- CI Moku #297 / run `50437428873`: **success** — diagnóstico Svelte/TypeScript, checagens de idioma, testes unitários e build de produção.

### Decomposição de backend ainda pendente
- A mutação GraphQL do servidor ainda representa uma duração total que inclui lookup/download/registro e carregamento no sandbox. A decomposição detalhada deve aparecer no Backend Log local em linhas de duração por fase; ainda não foi implementada nesta rodada.
- CI Tsunagu #200 / run `50437229696` estava com backend `build / vet / test` em execução e sandbox concluído com sucesso na última consulta. Não alterar a branch enquanto essa execução ainda estiver ativa.

### Próxima etapa
1. Acrescentar logs de duração sem URL, caminho, pacote ou outros dados variáveis para lookup do pacote, resolução do artefato, download/cache, gravação no banco, inicialização do sandbox e carregamento da extensão.
2. Depois de validar os logs, usar uma instalação real para identificar qual fase está lenta.
3. Capturar a mensagem GraphQL real da abertura da obra e associá-la à operação/resolver falho.


## 95. Oitava rodada — telemetria local por etapa da instalação de extensões (19/12/2026)

### Tsunagu — duração e resultado por fase
- Commit `673ddadb6e3011d3ed5769b65d207547ff4dcc30` altera quatro arquivos:
  - `backend/internal/sync/sync.go`: para install/update mede espera de lock, lookup no banco, seleção do artefato, download/cache e gravação de estado no banco.
  - `backend/internal/repository/client.go`: `DownloadExtensionFile` emite uma linha local diferenciando `cache_hit`, `downloaded` e `error`, com duração.
  - `backend/internal/api/graph/schema.resolvers.go` + `resolver.go`: mede Ensure do sandbox, load/unload da extensão, persistência de variantes e notificação de atualização do catálogo.
- Formato das linhas: `extension_perf operation=<tipo> stage=<etapa> duration_ms=<ms> status=<resultado>`. Campos variáveis de pacote, nome, URL, caminho, bytes, consulta GraphQL ou credenciais não são incluídos nessas novas linhas.
- O Backend Log do Moku já captura stdout/stderr do backend, então essas linhas ficam disponíveis localmente no painel de log. As medições do cliente Moku permanecem em Configurações → Desempenho: duração da mutação do servidor e refresh do catálogo em separado.
- Nenhuma alteração no schema/API GraphQL, banco, formato do pacote ou regra de instalação; apenas logs de duração/status.

### CI e validação
- Antes da instrumentação, Tsunagu #200 / `50437229696` terminou com **success** nas etapas backend `build / vet / test`, cross-compile e sandbox.
- No commit `673ddad`, run #202 / `50437844753` (push) e #203 / `50437848113` (pull_request) estavam em andamento na última consulta. No #202, `gradle test` do sandbox já passou; backend `build / vet / test` ainda estava em execução e cross-compile pendente. No #203, ambos os jobs estavam em execução. **Não marcar a instrumentação como validada até ambos concluírem.**
- Moku #297 / `50437428873` (instrumentação cliente) e #299 / `50437583252` (contexto) passaram com sucesso.
- Nenhum instalador gerado; nenhum teste manual Windows; nenhum dado original do Suwayomi alterado ou importado.

### Próxima etapa
1. Consultar #202 e #203 do Tsunagu e exigir backend, cross-compile e sandbox em sucesso.
2. Se falhar, corrigir o erro no commit `673ddad` e repetir CI.
3. Depois de passar, usar uma instalação/atualização real e comparar as durações de `package_lookup`, `artifact_select`, `cache_or_download`, `database_mark_*`, `sandbox_ensure`, `sandbox_load` e `catalog_refresh` para identificar o gargalo.
4. Capturar um erro GraphQL real ao abrir uma obra; medir `series.metadata` e `series.chapter_inventory` já existente no painel de Desempenho.


## 96. Nona rodada — diagnóstico GraphQL seguro e resolução de obra mensurada (19/12/2026)

### Moku — falhas identificáveis sem reter mensagens sensíveis
- `performanceMetrics.ts`: novo `graphQLFailureCategory()` reduz erros a categorias conhecidas, por exemplo `SOURCE_UNAVAILABLE`, `Unavailable`, `HTTP_503`, `NETWORK`, `AUTH_REQUIRED`, `ABORTED` ou `REQUEST_ERROR`. Nunca devolve nem armazena a mensagem integral, URL, variáveis ou resposta GraphQL.
- `graphql/client.ts`: cada falha passa a gerar uma amostra local com o formato `graphql.failure.<operação>.<categoria>`, com duração e status. Falhas abortadas ficam como `cancelled`; as demais como `error`.
- A amostra é registrada pelo próprio callback da requisição, que já controla a geração do histórico. Assim, limpar as métricas enquanto uma requisição está ativa não permite que o resultado tardio recrie uma amostra apagada.
- `series.svelte.ts`: `resolveMediaId()` agora gera a medição `series.resolve_media_id`, complementando `series.metadata` e `series.chapter_inventory`. Isso separa a resolução inicial do ID da consulta de metadados e do inventário de capítulos.
- Commits: diagnóstico inicial `f41a1aa5a9e2925868997bcf6fdaf27aee245d09`; correção de geração/limpeza `0b117013bdc1b3792d561d53148346b1fbecdc63`; correção de parâmetro do callback `3e1779bd26582eeda4db4b7b93af7d2e10734f69`.
- CI Moku #303 / run `50439059246`: **success** — Svelte/TypeScript, verificações de tradução, testes unitários e build de produção. #302 detectou o parâmetro ausente no callback; corrigido no commit seguinte e validado em #303.

### Tsunagu — instrumentação backend validada
- Commit `673ddadb6e3011d3ed5769b65d207547ff4dcc30`: logs locais de duração/status por etapa na instalação/atualização, download/cache, banco de dados, sandbox e notificação do catálogo; desinstalação mede unload e remoção no banco.
- CI push #202 / run `50437844753`: **success** em backend, cross-compile e sandbox.
- CI PR #203 / run `50437848113`: backend `build / vet / test`, cross-compile e sandbox `gradle test` concluíram com sucesso; na última consulta o workflow ainda estava finalizando o post-job de cache. Nenhuma falha de etapa funcional.
- Moku #297 / run `50437428873` validou as amostras de duração da mutação e do refresh do catálogo.

### Dados e limitações
- Nenhum instalador criado e nenhum teste manual da aplicação no Windows nesta rodada.
- Nenhum dado original do Suwayomi foi alterado, nenhum backup foi importado e nenhuma alteração foi feita na branch principal ou nos repositórios upstream.
- As medições estão prontas, mas ainda não temos uma execução real do usuário que mostre qual etapa é o gargalo nem a mensagem GraphQL concreta da obra problemática.

### Próxima etapa
1. Abrir uma obra problemática e consultar Configurações → Desempenho: verificar `series.resolve_media_id`, `graphql.failure.*`, `series.metadata` e `series.chapter_inventory`.
2. Consultar Backend Log para linhas `extension_perf` após uma instalação/atualização real e comparar lookup, cache/download, banco e sandbox.
3. Com o código/categoria GraphQL e a etapa lenta identificados, seguir a causa no resolver Tsunagu/adapter, sem adivinhar a extensão ou mexer nos dados originais.
4. Depois, fazer uma rodada integrada de biblioteca, Tags, Keyword/Popular, abertura de obra e instalação; considerar instalador somente após validação manual.


## 97. Décima rodada — telemetria de URL externa e sideload por arquivo (19/12/2026)

### Tsunagu — caminhos de instalação complementares
- Commit `988d5e9d1e359e990d92bade3dc195b8ef66732c` estende a medição do commit `673ddad` aos caminhos que faltavam:
  - URL externa: preparação do arquivo temporário, download externo, inspeção no sandbox, consulta/criação do repositório de sideload e gravação/registro no banco.
  - Arquivo local via endpoint REST `/api/extensions/install-file`: parse multipart, criação do temporário, escrita do arquivo, `sandbox_ensure` e registro de sideload; o serviço também mede inspeção, repositório e banco.
- Formato continua `extension_perf operation=<tipo> stage=<etapa> duration_ms=<ms> status=<resultado>`. Nenhuma nova linha inclui URL, nome de arquivo, caminho, nome do pacote, bytes ou conteúdo.
- Os logs continuam locais no Backend Log do Moku; a chamada total e o refresh do catálogo continuam mensurados em Configurações → Desempenho.
- Nenhuma mudança na validação, formato, instalação, banco ou contrato REST/GraphQL; esta rodada adiciona apenas medição/logs.

### CI e validação
- Push #206 / run `50439390591`: **success** em `build / vet / test`, cross-compile e `gradle test` do sandbox.
- PR #207 / run `50439394887`: **success** nos mesmos três grupos de validação; nenhuma etapa funcional falhou.
- CI de documentação: Moku #305 / run `50439716385` e Tsunagu #208 / run `50439724549`: **success**.
- Portanto, a cobertura de telemetria dos três caminhos está **validada no CI**. Isso confirma compilação e testes automatizados, não o comportamento/performance medidos em uma sessão real do Windows.
- Heads verificados após os commits de documentação: Moku `5574e9d2d4ffb6bb65b2bbdabb46f453480a889f`; Tsunagu `f983b3393adb323b49b4dba22a778f3b2ded6196`. Ambas as branches estão à frente de `main`, sem commits atrás; nenhuma alteração foi feita em `main` ou upstream.
- Nenhum instalador gerado e nenhum teste manual da aplicação no Windows nesta rodada. Nenhum dado original do Suwayomi foi alterado ou importado.

### Próximas etapas
1. Na próxima build integrada de teste, executar instalação pelo catálogo, URL externa e arquivo local; comparar as fases `extension_perf` no Backend Log com `extensions.*.server_mutation` e `extensions.catalog_refresh` em Configurações → Desempenho.
2. Abrir uma obra que apresentou erro e verificar `series.resolve_media_id`, `graphql.failure.*`, `series.metadata` e `series.chapter_inventory`.
3. Corrigir somente a etapa/resolver/adapter apontado pelos dados reais; não inferir a causa a partir de mensagens genéricas.
4. Manter o próximo pacote de teste para uma rodada integrada maior, em vez de gerar instalador para cada ajuste pequeno.


## 98. Décima primeira rodada — biblioteca principal visível antes das consultas auxiliares (19/12/2026)

### Moku — abertura progressiva da biblioteca
- Antes, `loadLibrary()` aguardava `library()`, `orphanedDownloads()` e `folders()` em um único `Promise.all` antes de publicar qualquer item. A lista principal podia ficar parada mesmo depois de a consulta principal terminar, aguardando dados auxiliares.
- Agora, quando a consulta principal de obras conclui, o Moku publica a biblioteca e atualiza membership/folders conhecidos sem esperar os downloads órfãos e a consulta de pastas terminar. As informações auxiliares são aplicadas assim que o conjunto auxiliar termina.
- Chamadores que aguardam `loadLibrary()` continuam recebendo a conclusão do carregamento completo; somente a publicação visual da lista principal acontece mais cedo.
- Preservados: migração de chaves antigas de preferências via `adoptLegacyKeys`, deduplicação dos mesmos objetos para limitar rerenders, downloads órfãos já visíveis durante refresh, associação de pastas e o tratamento de erro/TTL. A falha de pastas agora deixa os itens principais disponíveis e mantém erro explícito para permitir retry na próxima carga.
- Novos spans locais: `library.load`, `library.load.primary` e `library.load.auxiliary`; aparecem em Configurações → Desempenho ao atualizar a lista de medições.
- Helper puro `publishPrimaryBeforeAuxiliary` e testes verificam publicação antecipada, falha da consulta principal e falha auxiliar após a publicação principal.
- Commits: `03a584c157685ccb2ef7560af3ba9413d5c0d64b` (implementação) e `687bec96d3fe74ffc80e1ec5e708220c37b337ca` (preserva explicitamente adoção das chaves antigas).
- CI Moku #309 / run `50447778358`: **success** — diagnósticos Svelte/TypeScript, verificações i18n, testes unitários e build de produção.

### Tsunagu, dados e limites
- Nenhuma alteração no backend Tsunagu nesta rodada; a validação documental do commit `d0c556cdb93645e36a367074d09a444f17cd1bd1`, PR #209 / run `50447231071`, concluiu com sucesso em backend, cross-compile e sandbox.
- A melhoria reduz a espera causada pelas consultas auxiliares, mas não demonstra por si só que o tempo da consulta principal, do servidor ou da renderização foi resolvido. As medições agora distinguem esses estágios na instalação real.
- Nenhum instalador gerado, nenhum teste manual Windows e nenhum dado original do Suwayomi alterado/importado.

### Próximas etapas
1. Na instalação de teste integrada, abrir a biblioteca e consultar Configurações → Desempenho: comparar `library.load.primary`, `library.load.auxiliary` e `library.load`.
2. Se `primary` ainda estiver lento, investigar paginação/consulta `Library` e o tempo do Tsunagu; se `auxiliary` dominar, separar `folders` de `orphanedDownloads`; se os dois forem baixos mas o total alto, medir mapeamento/estado/renderização.
3. Executar os três caminhos reais de instalação de extensão e capturar `extension_perf` no Backend Log.
4. Reproduzir uma obra que falhou e correlacionar `series.resolve_media_id`, `graphql.failure.*`, `series.metadata` e `series.chapter_inventory`.
5. Só então selecionar a próxima correção funcional, com base nas durações e categorias reais; manter a próxima validação em uma rodada integrada, sem gerar instalador para cada ajuste pequeno.


## 99. Décima segunda rodada — medição granular das consultas auxiliares da biblioteca (19/12/2026)

### Moku — separação dos tempos de pastas e downloads órfãos
- A medição anterior `library.load.auxiliary` mostrava a duração conjunta de `orphanedDownloads()` e `folders()`. Isso permitia perceber que a fase auxiliar era lenta, mas não identificar qual das duas consultas contribuía mais.
- Novo helper `measurePerformanceAsync()` em `src/lib/core/performance/performanceMetrics.ts`: mede uma operação assíncrona, registra `success` ou `error`, mantém o valor de retorno e propaga o erro original sem gravar a mensagem/objeto de erro nas métricas.
- `src/lib/state/library.svelte.ts` agora registra duas amostras adicionais: `library.load.orphaned_downloads` e `library.load.folders`. As amostras agrupadoras existentes `library.load`, `library.load.primary` e `library.load.auxiliary` foram preservadas.
- O fluxo funcional, a publicação antecipada da lista principal, o fallback de downloads órfãos e o tratamento de erro das pastas continuam iguais; a mudança é apenas observabilidade local.
- `performanceMetrics.test.ts` ganhou teste cobrindo retorno de sucesso, propagação de erro, status e contagem de requisições para as duas medições.
- Commit Moku: `8835b690618b3ed6c745d4cb2e25a9160dbf92a3`.
- CI Moku #313 / run `50448468663`: **success** em diagnósticos Svelte/TypeScript, verificações i18n, testes unitários, build de produção e limpeza das etapas do runner.

### Tsunagu — estado e validação
- Nenhuma alteração funcional no Tsunagu nesta rodada; o trabalho de medição está todo no frontend Moku e não exige mudança no contrato GraphQL/REST nem no banco.
- PR #211 / run `50448011724`: backend `build / vet / test`, cross-compile e sandbox `gradle test` concluíram com sucesso. Na última consulta, o workflow ainda aparecia `in_progress` enquanto executava o encerramento do runner; não houve falha funcional reportada.
- PR #1 permanece aberto como draft, base `main`, head `work/windows-desktop`; não foi mesclado.

### Limites, segurança e distribuição
- O novo código foi validado pelo CI do Moku, mas ainda não foi executado numa sessão integrada do Windows do usuário. Não declarar o gargalo de biblioteca resolvido sem observar as novas medições.
- Nenhum instalador foi gerado; esta é uma alteração diagnóstica pequena e não requer pacote de teste separado.
- Nenhum dado, backup ou banco original do Suwayomi foi alterado, importado ou sobrescrito. Nenhuma mudança foi feita em `main` ou nos repositórios upstream.
- Os dois arquivos `PROJECT_CONTEXT.md` devem permanecer byte a byte idênticos após esta atualização.

### Próxima etapa — uma única rodada integrada de validação
1. Após a conclusão do CI atual do Tsunagu, executar no Moku Test/Windows uma abertura fria da Biblioteca e consultar Configurações → Desempenho. Comparar `library.load.primary`, `library.load.orphaned_downloads`, `library.load.folders`, `library.load.auxiliary` e `library.load`; isso separa demora de consulta principal, downloads órfãos, pastas e trabalho total.
2. Na mesma sessão, testar instalação pelo catálogo, URL externa e arquivo local; correlacionar as amostras cliente em Configurações → Desempenho com linhas `extension_perf` do Backend Log.
3. Reproduzir uma obra que apresentou erro e observar `series.resolve_media_id`, `graphql.failure.*`, `series.metadata` e `series.chapter_inventory`, sem compartilhar URLs, credenciais ou conteúdo privado.
4. Só escolher a próxima correção funcional depois de comparar esses dados reais; não inferir a causa a partir de uma duração isolada ou de mensagens genéricas. Manter a validação agrupada, sem gerar instalador para cada ajuste pequeno.


## 100. Décima terceira rodada — exportação local e segura do relatório de desempenho (19/12/2026)

### Moku — copiar a sessão completa de medições
- A aba Configurações → Desempenho agora possui a ação **Copy JSON**, que copia o relatório da sessão atual para a área de transferência.
- O relatório contém versão do formato, horário de geração, totais de requisições/falhas, agregados por nome de operação e até 160 amostras recentes. A exportação solicita até 80 operações e 160 amostras, acima dos limites da visualização resumida.
- Novo helper `buildPerformanceMetricsReport()` faz uma projeção explícita por allowlist: operação, contagem, falhas e latências; nome interno da amostra, duração, contagem de requisições, status e timestamp. Não exporta IDs internos, consultas/variáveis GraphQL, URLs, mensagens de exceção, nomes/títulos da biblioteca, conteúdo, credenciais ou configurações.
- A cópia usa a API de clipboard já empregada pelo formulário de Bug Report. A UI exibe estado de sucesso ou indisponibilidade do clipboard; o botão fica desabilitado quando a sessão não contém dados.
- Adicionadas traduções das três mensagens do botão/resultado em `en.json` e `zh-CN.json`.
- Novo teste em `performanceMetrics.test.ts` verifica versão/horário, agregados, lista de campos exportados e ausência de campos internos/payloads.
- Commit Moku: `06c613633d6f6913ae56476ba0a8421198ceaf5a`.
- CI Moku #315 / run `50449641828`: diagnósticos Svelte/TypeScript, verificações i18n e testes unitários passaram; o job foi cancelado durante o build de produção quando a sincronização documental disparou uma execução mais nova. CI #316 / run `50449686752`: **in_progress** na última consulta, ainda na fase de instalação de dependências. Ainda não marcar a exportação como aprovada até uma execução completa terminar com sucesso.

### Tsunagu, integração e segurança
- Nenhuma alteração de código no Tsunagu: a exportação serializa somente métricas que já são coletadas localmente no Moku. Nenhuma mudança de REST/GraphQL, backend, sandbox ou banco.
- Nenhuma medição de uma sessão Windows foi presumida. O relatório facilita compartilhar as amostras depois da execução integrada, mas não substitui a captura do Backend Log para as fases `extension_perf`.
- Nenhum instalador gerado, nenhum teste manual Windows alegado e nenhum dado/back-up/banco original do Suwayomi alterado ou importado. `main` e upstreams permanecem intocados.
- Os dois arquivos `PROJECT_CONTEXT.md` devem permanecer byte a byte idênticos.

### Próxima etapa
1. Confirmar CI Moku #315; se falhar, corrigir antes de prosseguir.
2. No Moku Test/Windows, abrir Biblioteca após inicialização fria, aguardar as chamadas auxiliares e copiar o relatório em Configurações → Desempenho. Comparar `library.load.primary`, `library.load.orphaned_downloads`, `library.load.folders`, `library.load.auxiliary` e `library.load`.
3. Na mesma sessão, testar instalação por catálogo, URL externa e arquivo local; usar o relatório JSON para métricas do cliente e o Backend Log para linhas `extension_perf`.
4. Reproduzir uma obra problemática e observar `series.resolve_media_id`, `graphql.failure.*`, `series.metadata` e `series.chapter_inventory`. Corrigir somente a causa apontada pelos dados reais, sem tocar na biblioteca original do Suwayomi.

## 101. Décima quarta rodada — exportação filtrada das métricas de instalação no Backend Log (19/12/2026)

### Moku — cópia segura dos eventos `extension_perf`
- O painel **Backend Log** recebeu uma segunda ação de cópia, separada de **Copy all**, para exportar somente os eventos de desempenho emitidos pelo Tsunagu.
- Novo helper em `src/lib/core/performance/performanceMetrics.ts`: `isExtensionPerformanceEvent()` identifica linhas válidas e `buildExtensionPerformanceReport()` constrói o JSON sem transportar as linhas originais.
- A extração aceita apenas combinações conhecidas de operação/etapa para `install`, `update`, `uninstall`, `install_external`, `sideload`, `artifact` e `install_file`; os únicos estados aceitos são `success`, `error`, `cache_hit` e `downloaded`. Linhas ou etapas desconhecidas são descartadas.
- O relatório inclui somente `schemaVersion`, origem, horário de geração, quantidade e eventos com `operation`, `stage`, `durationMs` e `status`. O limite é de 500 eventos recentes. Nomes de pacotes/fontes, URLs, caminhos, nomes de arquivos, mensagens, conteúdo e outros campos do log não são copiados.
- O botão fica desabilitado quando o buffer não contém eventos reconhecidos, acompanha a entrada/saída de linhas do buffer e mostra estado de cópia ou erro. **Copy all** continua disponível e sem alteração.
- Traduções adicionadas em `src/lib/i18n/locales/en.json` e `zh-CN.json`.
- Testes novos cobrem reconhecimento de prefixos, allowlist de operação/etapa/status, remoção de campos privados, limite de 500 eventos e ausência de dados.
- Commits Moku: `ffb7d6209ce5d064a070cafb518309318a154574` (implementação) e `87b9a8c8ff8d088806a1091702d97e6bcba6324f` (correção da expressão de parsing).
- CI Moku #318 / run `50450275317` foi cancelado pela correção enviada logo depois. CI #319 / run `50450284965`: **success** em Svelte/TypeScript, i18n, testes unitários, build de produção e encerramento do runner.

### Tsunagu — instrumentação existente, sem mudança de backend
- Nenhuma alteração funcional no Tsunagu nesta rodada. A nova exportação Moku consome exclusivamente as linhas `extension_perf` já implementadas e validadas em rodadas anteriores.
- A allowlist foi conferida contra os pontos reais de emissão em `backend/internal/sync/sync.go`, `backend/internal/repository/client.go`, `backend/internal/api/graph/schema.resolvers.go` e `backend/internal/api/rest/extension_upload.go`; inclui instalação pelo catálogo, atualização, remoção, URL externa, instalação local e sideload.
- CI Tsunagu #214 / run `50449780800`: **success** em backend `build / vet / test`, cross-compile e sandbox `gradle test`. Nenhum código backend foi alterado nesta etapa.

### Estado dos forks, limites e segurança
- Comparação com `main`: Moku **395 commits à frente / 0 atrás**; Tsunagu **240 à frente / 0 atrás**. A branch utilizada continua sendo `work/windows-desktop`; `main` e os repositórios upstream não foram modificados.
- Os dois `PROJECT_CONTEXT.md` foram sincronizados com o mesmo conteúdo.
- Não foi gerado instalador nem alegado teste manual do Moku no Windows. O CI valida código, mas não substitui a sessão integrada do usuário.
- Nenhum dado, backup ou banco original do Suwayomi foi modificado, importado, sobrescrito ou removido.

### Próxima etapa — uma sessão integrada de medição
1. No Moku Test/Windows, abrir a Biblioteca após inicialização fria e usar **Configurações → Desempenho → Copy JSON** para coletar `library.load.primary`, `library.load.orphaned_downloads`, `library.load.folders`, `library.load.auxiliary` e `library.load`.
2. Na mesma sessão, testar instalação pelo catálogo, URL externa e arquivo local; depois abrir **Backend Log → Copy extension timings**. Comparar essas fases do servidor com `extensions.*.server_mutation` e `extensions.catalog_refresh` do relatório do cliente.
3. Reproduzir a obra que apresentou erro e conferir `series.resolve_media_id`, `graphql.failure.*`, `series.metadata` e `series.chapter_inventory`.
4. Compartilhar somente os dois JSONs filtrados. Com esses dados, escolher a correção seguinte baseada na etapa realmente lenta, sem adivinhar e sem compartilhar o log bruto, URLs, credenciais ou dados da biblioteca.

## 102. Décima quinta rodada — atualizar o backend fixado no instalador Windows Test (19/12/2026)

### Moku — pacote de teste passa a incluir a telemetria atual do Tsunagu
- Auditoria do workflow `.github/workflows/windows-test-build.yml` encontrou o pin de Tsunagu ainda em `b9d4abdfcaba197db115bfae653e9c9d2151488d`, revisão anterior à instrumentação adicionada nas rodadas 95 e 97.
- Isso faria o próximo instalador de teste compilar o frontend Moku atualizado junto a um backend/sandbox antigo, sem as fases de telemetria de instalação por catálogo, URL externa e arquivo local necessárias para a rodada de diagnóstico.
- Atualizado o checkout do Tsunagu para `988d5e9d1e359e990d92bade3dc195b8ef66732c`, commit funcional revisado que contém a instrumentação padrão e complementar de instalação, mantendo backend Go e sandbox JAR compilados do mesmo snapshot.
- Não foi alterada a referência do runtime Java verificado nem o modo de isolamento do Moku Test. O workflow continua compilando o backend e o sandbox do fork Tsunagu, validando SHA-256 do runtime e empacotando o identificador isolado `io.github.MokuProject.Moku.Test`.
- Commit Moku: `b04112653be62128b17c85000527786a20966f10` — `ci(windows): bundle extension diagnostics backend`.
- A mudança no próprio workflow disparou automaticamente o Windows Test Installer #17 / run `50450744952`, com checkout do Moku e da revisão Tsunagu `988d5e9` concluídos; a instalação das dependências frontend estava em andamento na última consulta. **O artefato ainda não deve ser considerado produzido ou aprovado enquanto o job não concluir e fizer upload.**
- Moku Desktop Validation #322 / run `50450744930`: **success** em diagnósticos Svelte/TypeScript, traduções, testes unitários, build de produção e encerramento do runner. O último CI funcional aprovado antes desta mudança de workflow é #319 / run `50450284965`, com diagnósticos, traduções, testes unitários e build de produção aprovados.

### Tsunagu e segurança
- Nenhum código backend ou sandbox foi alterado nesta rodada; foi selecionada a revisão existente `988d5e9` após comparar com o antigo pin e conferir que ela contém os pontos de telemetria esperados.
- A branch Tsunagu permanece `work/windows-desktop`; a referência usada no instalador é um SHA revisado, não um checkout flutuante.
- A instalação normal, banco, backups e biblioteca original do Suwayomi não foram usados ou modificados. Nenhum código foi enviado para `main` ou upstream.

### Próxima etapa
1. Acompanhar o Windows Test Installer #17 até concluir compilação Go, sandbox JAR, runtime, Tauri e upload do instalador.
2. Confirmar o CI Moku #322.
3. Se o artefato for publicado, registrar nome/tamanho/expiração e deixar a próxima validação integrada acontecer no perfil Moku Test isolado; não importar backup nem apontar para a biblioteca original.
4. Usar a nova build para coletar os dois relatórios filtrados e a métrica de abertura de obra, então selecionar a correção funcional baseada na evidência.


## 103. Rechecagem da execução Windows Test Installer #17 (19/12/2026)

### Estado confirmado do Windows Test Installer
- Run #17 / `50450744952`, head Moku `b04112653be62128b17c85000527786a20966f10`, branch `work/windows-desktop`.
- O GitHub continua reportando o job `Build isolated Moku Test installer` como `in_progress`. O job começou em `2026-12-19T05:47:38Z`; a etapa **Build isolated Windows desktop app** começou em `2026-12-19T05:51:24Z` e permanece sem `completed_at`.
- Todas as etapas anteriores, incluindo compilação do backend Go, sandbox JAR e verificação SHA-256 do runtime Java, seguem concluídas com sucesso. **Upload installer** continua pendente.
- A API da execução não atualiza `updated_at` desde `2026-12-19T05:47:39Z`, apesar de a etapa Tauri constar como ativa. A consulta de logs não disponibilizou o conteúdo e retornou `BlobNotFound`; a listagem de artefatos segue vazia.
- O workflow declara `timeout-minutes: 60`, mas a API ainda não marcou timeout, falha ou conclusão. Tratar como estado anômalo/sem atualização verificável: não afirmar que compilou, falhou, travou definitivamente ou publicou instalador sem evidência nova.
- Não foi iniciada uma segunda build nem alterado o workflow/código enquanto a execução #17 aparece ativa, para evitar misturar snapshots ou sobrepor execuções.

### CI e branches revalidados
- Moku Desktop Validation #322 / run `50450744930`: **success**, no mesmo head `b04112653be62128b17c85000527786a20966f10`.
- Tsunagu CI #214 / run `50449780800`, #215 / run `50450454762` e #216 / run `50450495622`: **success**.
- Comparação com `main`: Moku **400 à frente / 0 atrás**; Tsunagu **244 à frente / 0 atrás**. Heads antes desta atualização documental: Moku `7e7207de5945606cd65826edaec56996fa74b0ad`; Tsunagu `7f0b487de29b8a734a59f9c75008693c03c48b2a`.
- Os dois `PROJECT_CONTEXT.md` foram novamente verificados byte a byte antes desta atualização e permanecem sincronizados.

### Limites e próxima ação
1. Não disponibilizar nem recomendar o instalador #17 enquanto não houver artefato real associado ao run.
2. Reconsultar a execução e o upload; se continuar sem atualização, será necessário resolver a execução no GitHub Actions antes de iniciar um novo snapshot.
3. Quando houver artefato publicado, conferir nome, tamanho, expiração e SHA do build; a validação de runtime continua pendente no perfil isolado **Moku Test**.
4. Não importar backup, não apontar para a biblioteca original do Suwayomi e não alterar banco/dados da instalação normal. Nenhum código foi enviado para `main` ou upstream.


## 104. Windows Test Installer #17 concluído e artefato verificado (19/12/2026)

### Moku — instalador Windows Test publicado
- Windows Test Installer #17 / run `50450744952` terminou com **success**. O head usado foi o commit funcional `b04112653be62128b17c85000527786a20966f10`, branch `work/windows-desktop`.
- Todas as etapas concluíram: checkout Moku/Tsunagu, dependências, compilação do backend Go, compilação do sandbox JAR do Tsunagu `988d5e9d1e359e990d92bade3dc195b8ef66732c`, download/verificação do runtime Java, build Tauri/Windows x64 e upload.
- Artefato: `Moku-Test-Windows-x64-b04112653be62128b17c85000527786a20966f10`; artifact ID `17294992153`; ZIP com `126800471` bytes; criado em `2026-12-19T05:59:36Z`; expira em `2027-01-02T05:59:32Z`.
- Digest SHA-256 reportado pelo GitHub para o ZIP: `5b65a901d71237f45cfc6828811a28f7e4d2bd111a8b84d10ecfa5c245f5a530`. O ZIP foi baixado e o SHA-256 calculado localmente coincidiu exatamente.
- O ZIP contém somente `Moku Test_0.16.0_x64-setup.exe`, tamanho `127063920` bytes. O executável foi extraído, e a estrutura PE foi verificada (`MZ` e assinatura `PE\0\0`); SHA-256 do EXE extraído: `df1b10e62fdb4057ab28c6c3d9bca690bbd08e724925e223aef8a6def5836858`.
- O log NSIS tem um aviso não fatal: `LangString "choowHowToInstall" is not set in language table of language English`. O bundler concluiu e publicou o setup normalmente. Registrar para avaliação posterior; não bloquear a sessão de teste por esse aviso isolado.
- Build/artefato verificados não equivalem a instalação ou execução manual no Windows do usuário. O próximo teste deve permanecer no perfil isolado **Moku Test**, sem apontar para dados da instalação normal e sem importar backup.
- Link do run e artifact: https://github.com/mYagoSec/Moku/actions/runs/50450744952

### CI, sincronização e segurança
- Moku Desktop Validation #322 / run `50450744930`: **success** no mesmo head do instalador.
- Tsunagu #214 / run `50449780800`, #215 / run `50450454762` e #216 / run `50450495622`: **success**.
- O estado das branches antes desta atualização documental: Moku `cdfbda8657b923c2061391dd9e0aeede6a737fcc` (**401 commits à frente / 0 atrás de main**); Tsunagu `63a922d00d5af9d2176d2facac7750b50de73952` (**245 à frente / 0 atrás**).
- Os dois `PROJECT_CONTEXT.md` foram lidos antes da atualização e confirmados byte a byte idênticos. Esta seção deve ser replicada nos dois forks.
- Nenhuma alteração funcional adicional foi introduzida ao resolver a espera do job. Nenhum código enviado a `main` ou upstream; dados/banco/backups/biblioteca original do Suwayomi permanecem intocados.

### Próxima etapa — validação integrada no Windows
1. Instalar o setup em um perfil separado, confirmar que o identificador e diretório de dados de **Moku Test** estão isolados e não importar backup.
2. Validar primeira abertura da biblioteca após inicialização fria, navegação, abertura de obra, capítulos, Busca Keyword/Popular/Tags e catálogo de extensões.
3. Testar instalação de extensão por catálogo, URL externa e arquivo local; recolher **Configurações → Desempenho → Copy JSON** e **Backend Log → Copy extension timings**.
4. Compartilhar somente os dois relatórios filtrados. Correlacionar `library.load.*`, `series.resolve_media_id`, `graphql.failure.*`, `series.metadata`, `series.chapter_inventory`, `extensions.*` e as fases `extension_perf`; escolher a próxima correção pelo gargalo observado.
5. Não chamar build de teste de validação manual: registrar separadamente o resultado da sessão Windows. Agrupar outras correções antes de uma nova compilação integrada, em vez de gerar instalador para cada pequena alteração.


## 105. Verificação final do isolamento do pacote e preparação da sessão integrada (19/12/2026)

### Isolamento do Moku Test conferido no snapshot empacotado
- Inspecionados os arquivos do mesmo commit usado no artefato `b04112653be62128b17c85000527786a20966f10`.
- `src-tauri/tauri.windows.conf.json` define `productName: "Moku Test"` e identificador próprio `io.github.MokuProject.Moku.Test`; os recursos empacotados apontam para o Tsunagu compilado do fork e para a pasta do sandbox.
- `.github/workflows/windows-test-build.yml` define `MOKU_TEST_BUILD=1` no passo Tauri.
- `src-tauri/src/backend.rs::tsunagu_data_dir()` verifica essa flag e usa `app.path().app_config_dir()`, adicionando `Tsunagu`. O comentário e a lógica explicitam que isso evita a pasta compartilhada `%APPDATA%\\Tsunagu` usada por instalações Moku normais.
- A inspeção confirma separação configurada no código; a validação operacional ainda deve verificar durante a primeira inicialização do instalador, sem importar backup e sem apontar para a base original.

### Estado após publicação
- Arquivo ZIP do artefato baixado, digest GitHub e hash local coincidentes; executável NSIS extraído e assinatura PE validada. A referência completa está na seção 104.
- Aviso NSIS `choowHowToInstall` sem string inglesa permanece anotado como não fatal, sem correção especulativa no template gerado.
- A sessão Windows ainda não aconteceu. Não classificar a build como validação manual nem como confirmação de que os gargalos percebidos foram resolvidos.
- Branches imediatamente antes desta atualização: Moku `08f096b71996dad229e34249c5d12e365bd0ac5f` (402 à frente / 0 atrás); Tsunagu `aef7278e5e149ea4495aec9bb2c7a959495bac30` (246 à frente / 0 atrás).

### Próxima sessão manual — roteiro consolidado
1. Instalar o executável `Moku Test_0.16.0_x64-setup.exe` como aplicativo de teste separado. Não remover o Moku normal; confirmar que o nome/atalho é **Moku Test**.
2. Na primeira abertura, não importar backup. Confirmar que o backend iniciou e que o banco está no diretório de configuração exclusivo do identificador de teste.
3. Validar em uma rodada só: inicialização fria e abertura da Biblioteca; reabrir a obra que falhava; observar metadados, capítulos e Retry; Keyword, Popular e Tags; catálogo de extensões e alternância de variantes EN/PT-BR/All.
4. Instalar uma extensão de teste por catálogo, URL externa e arquivo local (quando houver fonte/arquivo apropriado), sem usar uma extensão necessária à instalação normal como experimento.
5. Coletar `Configurações → Desempenho → Copy JSON` e `Backend Log → Copy extension timings`. Não copiar o log integral nem dados da biblioteca.
6. Registrar o resultado de cada fluxo (sucesso/erro, tempo percebido, etapa exibida e captura do erro não sensível). Correlacionar com `library.load.*`, `series.resolve_media_id`, `graphql.failure.*`, `series.metadata`, `series.chapter_inventory`, `extensions.*` e `extension_perf`.
7. Só depois da evidência selecionar correção funcional e agrupar alterações para a próxima build integrada. Não criar builds para cada ajuste pequeno.

### Proteção de dados
- Não apontar Moku Test à pasta, banco ou backup da instalação original; não importar o backup durante esta bateria.
- Se o app mostrar uma opção/indicação que possa selecionar os dados da instalação normal, interromper antes de confirmar e registrar a tela/mensagem.
- Nada desta verificação modificou os bancos, backups ou arquivos do Suwayomi original; nenhuma alteração em `main` ou upstream.

## 106. Investigação profunda da abertura de obras, identidade de variantes e capas (19/12/2026)

### Comparação com os repositórios oficiais

- Revisados os fluxos oficiais e os forks de Moku/Tsunagu: busca, conversão dos resultados, abertura da prévia, loadSeriesMetadata, loadChapters, ResolveMedia, Media, EnsureChapters, SyncChapters, carregamento de extensões por variante e proxy de capas.
- O schema GraphQL não estava sem os campos Media.sources e Media.names: eles são declarados em sources.graphqls e names.graphqls. Essa hipótese foi descartada após revisar todos os arquivos .graphqls.
- backend/internal/api/rest/covers.go do fork Tsunagu é idêntico ao upstream; o proxy de capas já salva uma cópia local e a serve com cache HTTP de um dia.
- NetworkHelper.kt do sandbox é idêntico ao upstream. O CloudflareInterceptor.kt só diverge no timeout de 15 minutos para a instalação gerenciada do solver e na mensagem de erro; continua fazendo a requisição normal primeiro e só chama FlareSolverr quando reconhece uma resposta de desafio. Portanto, FlareSolverr não é o caminho normal de cada leitura nem explica sozinho uma falha generalizada. Ainda pode afetar uma extensão/endpoint cujo pedido de detalhes ou capítulos seja desafiado.

### Falha estrutural no inventário de capítulos

- O Moku fork separou a abertura progressiva em loadSeriesMetadata e loadChapters; o primeiro carrega detalhes e o segundo solicita syncChapters.
- Ao consultar Media, o resolver Go do Tsunagu também inicia EnsureChapters em segundo plano. Antes desta correção, esse caminho usava o grupo singleflight do carregamento automático, mas a mutação explícita SyncChapters executava a mesma gravação sem entrar nesse grupo.
- Assim, o mesmo título podia iniciar duas chamadas à fonte e duas gravações no SQLite em paralelo. A primeira falha do job de testes foi apenas uma declaração duplicada de método; removida antes da validação atual.
- Correção final no Tsunagu: chapterFetches coalesce a sincronização automática e a explícita por ID de obra. A chamada automática continua independente do ciclo de vida da tela, a chamada explícita aguarda o resultado compartilhado e recebe a falha real da fonte. Obras diferentes continuam podendo sincronizar em paralelo.
- Foram adicionados testes para coalescência da mesma obra, independência entre obras diferentes e propagação do erro de origem.

### Perda do ID da variante ao abrir resultados de busca

- O backend já aceitava IDs compostos como extensionId@sourceId e resolvia a variante instalada correta.
- Entretanto, toSearchResponse reconstruía o ID usando o registro base da extensão para resultados que não eram a fonte ativa. Isso podia apagar a variante selecionada e mandar a abertura para outro idioma/source.
- Correção final: Search, PopularManga e LatestUpdates agora passam o extensionID original até toSearchResponse; os resultados preservam exatamente o ID recebido, inclusive a variante composta. Testes cobrem ID padrão, variante composta e chamada legada por package name.

### Carregamento das capas

- O Thumbnail.svelte oficial usa serverImageUrl() para gerar URL de imagem autenticada, pois img não consegue enviar o cabeçalho HTTP Authorization.
- O fork concatenava baseUrl() manualmente e não aplicava o token à URL da imagem. Isso podia produzir 401 e tentativa de fallback desnecessária; a divergência foi corrigida.
- O fork também não exportava serverImageUrl em serverFetch.ts; a implementação oficial foi portada e o componente passou a utilizá-la.
- O proxy backend já estava igual ao upstream, portanto não foi alterado sem evidência adicional de gargalo.

### Commits e validação no ponto desta atualização

- Tsunagu work/windows-desktop: 4b38a4907a0f15e7301f18a18dd349b326761e9a — coalescência de inventário, preservação do ID original da variante e testes.
- Moku work/windows-desktop: c249553a707e3ca03de8b0b93c3014c6587d4b18 — URL de imagem autenticada e helper oficial.
- Moku Desktop Validation #325: sucesso — Svelte/TypeScript, verificações de tradução, testes unitários e build de produção.
- Tsunagu CI #228: sandbox/Gradle e backend build/vet/test aprovados; cross-compile ainda em execução na captura deste registro. Não declarar o CI inteiro concluído até o job terminar.
- O instalador Windows ainda está pinado no commit antigo 988d5e9d1e359e990d92bade3dc195b8ef66732c; atualizar o pin somente depois do sucesso integral do Tsunagu CI e então gerar a próxima build integrada.

### Limite de validação e próximo passo

- Nenhuma execução manual da nova build foi presumida. CI verde prova compilação/testes, não que a fonte real do usuário forneça detalhes/capítulos.
- Depois do Tsunagu CI completo: atualizar o pin no workflow windows-test-build.yml, gerar um único instalador Moku Test com as duas correções, validar o perfil de dados isolado e fazer teste real de obra, capítulos, leitor, variantes e capas.
- Não importar backup, não selecionar dados originais, não alterar main/upstream e manter os dois PROJECT_CONTEXT.md byte a byte idênticos.

## 107. Validação final de código e status do instalador integrado #18 (19/12/2026)

### CI final concluído
- Tsunagu CI #228, run 50483260847, commit de código 4b38a4907a0f15e7301f18a18dd349b326761e9a: sucesso integral. Backend build/vet/test, sandbox Gradle e cross-compile aprovados.
- Moku Desktop Validation #328, run 50483851851: sucesso integral. Svelte/TypeScript, checagens de tradução, testes unitários e build de produção aprovados.
- A autenticação de capas do Thumbnail está incluída no código e no build validado do Moku.

### Windows Test Installer #18
- Workflow: 50483851829 — https://github.com/mYagoSec/Moku/actions/runs/50483851829
- Commit Moku checkout: b948c977f148bce04a0f2dc08c7d0ddd7d712595.
- Pin Tsunagu: 4b38a4907a0f15e7301f18a18dd349b326761e9a.
- Checkout dos dois forks, Go, Rust, pnpm, Node, dependências frontend, compilação Go do Tsunagu, Java 21, configuração Gradle, JAR do sandbox e download/verificação SHA-256 do runtime: concluídos com sucesso.
- Na última verificação, a etapa Build isolated Windows desktop app ainda estava in_progress e Upload installer pendente; nenhum artefato estava disponível. Não declarar o instalador concluído nem oferecer link até o workflow publicar o ZIP.
- A build mantém o nome Moku Test, identifier io.github.MokuProject.Moku.Test e diretório de dados isolado conforme a configuração. Não usa os dados do Moku normal.

### Próximo passo de validação
- Quando o run #18 terminar, conferir artifact ID, ZIP digest, extrair o NSIS, validar MZ/PE e SHA-256; documentar os valores e compartilhar o instalador verificado.
- Ainda não houve validação manual de leitura com extensões reais. Após instalar Moku Test, sem importar backup e sem escolher o banco original, testar a abertura de uma obra fora da biblioteca, detalhes, inventário, retry, leitor, variantes de idioma e primeira carga de capas.
- Se restar erro, capturar somente o texto de erro da obra e os relatórios filtrados de Settings → Performance → Copy JSON e Backend Log → Copy extension timings. Não compartilhar logs integrais, cookies, URLs privadas ou tokens.


## 108. Instalador #18 publicado e distribuição somente por Setup (19/12/2026)

### Resultado final da compilação
- Windows Test Installer #18: run 50483851829 — https://github.com/mYagoSec/Moku/actions/runs/50483851829
- Resultado: `completed / success`; as 15 etapas principais, incluindo Build isolated Windows desktop app e Upload installer, terminaram com sucesso.
- Commit Moku usado: `b948c977f148bce04a0f2dc08c7d0ddd7d712595`.
- Tsunagu pinado no workflow: `4b38a4907a0f15e7301f18a18dd349b326761e9a`.
- Artefato GitHub: ID `17309180279`, nome `Moku-Test-Windows-x64-b948c977f148bce04a0f2dc08c7d0ddd7d712595`, tamanho `126796571` bytes, expiração `2027-01-02T12:04:58Z`, digest SHA-256 `a4bbfa449be6d9aabf859f86e359cbab9a27ac765e1d2009072fedee206e4313`.
- O contêiner de transferência automático do GitHub é um ZIP, mas seu conteúdo foi conferido: existe exatamente um arquivo, `Moku Test_0.16.0_x64-setup.exe`. Não é um build portátil nem uma opção ZIP do aplicativo.
- Executável extraído: `Moku Test_0.16.0_x64-setup.exe`, 127060020 bytes. Assinaturas estruturais verificadas: MZ (`4D5A`) e PE (`50450000`). SHA-256 do EXE: `54bfe3e1bdb4fcf77b34cf78089f69fd930dd5a5f11d7dd97a800d57c9c241d6`.
- O workflow já publica somente o padrão `src-tauri/target/x86_64-pc-windows-msvc/release/bundle/nsis/*-setup.exe`; não foi criado nem é necessário manter um segundo pacote ZIP.

### Decisão de distribuição (preferência permanente)
- Entregar e manter apenas o instalador Windows normal `.exe` (Setup), como nas builds anteriores.
- Não gastar tempo implementando, compilando, mantendo ou oferecendo uma edição portátil/alternativa ZIP.
- O ZIP automático usado internamente pelo GitHub Actions para armazenar/transportar o artefato não muda essa decisão; a entrega ao usuário é o EXE Setup.

### Isolamento e limites de validação
- Continua sendo a build `Moku Test`, com identificador `io.github.MokuProject.Moku.Test` e diretório de dados separado do Moku normal.
- O build e a estrutura PE foram verificados, mas a aplicação ainda não foi executada manualmente na máquina do usuário. Não afirmar que a abertura real de obras/capítulos, FlareSolverr ou o primeiro carregamento de capas estão validados.
- Próximo teste do usuário: instalar lado a lado com o Moku normal, manter os dados originais intocados, não importar backup e não selecionar perfil/banco antigo; testar uma obra fora da biblioteca, detalhes, inventário e atualização de capítulos, leitor, variantes de idioma e primeira carga de capas.
- Se houver falha, coletar a mensagem da obra e os relatórios filtrados de Settings → Performance → Copy JSON e Backend Log → Copy extension timings; não enviar logs integrais nem tokens/cookies.


## 31. Falha de runtime após Setup #18 e correções adicionais de desempenho (19/12/2026)

### Relato de teste real
- O usuário instalou/testou o Setup #18 e confirmou que os mesmos problemas de abertura de obras continuam: falha ao obter detalhes completos (exibe dados em cache), erro interno ao abrir a série e inventário de capítulos indisponível.
- Também percebeu o carregamento de obras e a instalação/adição de extensões/fontes mais lentos que antes.
- Portanto, as correções da seção 28 não resolveram o defeito principal em runtime. Não declarar a abertura de obras corrigida apenas porque os CIs passaram.

### Regressões adicionais identificadas e corrigidas no código
- Moku: SeriesStore.loadChapters consultava a entrada da biblioteca e forçava a mutação SyncChapters em cada abertura fria de obra com extensão, mesmo quando Tsunagu já tinha capítulos persistidos. A nova implementação lê capítulos locais e progresso em paralelo; só chama sync remoto quando o inventário está vazio na primeira carga, ou quando o usuário executa refresh/retry explicitamente. Atualizações após leitor/download/tracker permanecem locais. Uma lista vazia recente não bloqueia a primeira sincronização.
- Moku commits: e4b3fc034738a25b3cdcb3e05a3e60db8f6ae156 e follow-up 8ed265e2509b46c3e9caedec5679fa74535ad4ff.
- Tsunagu: InstallExtension/UpdateExtension já carregam o JAR no sandbox. A consulta subsequente InstalledExtensions poderia tentar carregar novamente a extensão recém-instalada no mesmo processo porque o ID não era registrado em extensionVariantsAttempted. Agora o resolver marca o ID como carregado após a instalação/atualização bem-sucedida, evitando a segunda carga.
- Importante: NÃO pular o carregamento dos JARs após reiniciar o backend. As variantes persistidas no SQLite não carregam o código da extensão no sandbox runtime; cada novo processo ainda precisa abrir os JARs uma vez.
- Tsunagu commits: 89efcbf2091a3978050eedcccf55aaa6c5c5df12 e follow-up bc0cdbcdac412cb0624f616c10f9e7b59275b7cd.

### Validação automatizada atual
- Moku Desktop Validation run 50488038945, commit final 8ed265e2509b46c3e9caedec5679fa74535ad4ff: sucesso integral; Svelte/TypeScript, traduções, testes unitários e build de produção passaram.
- Tsunagu CI para o commit final bc0cdbcdac412cb0624f616c10f9e7b59275b7cd: runs 50488042898 (push) e 50488048408 (pull_request) ainda estavam executando backend/cross-compile na última captura; não declarar conclusão antes do resultado final.
- Setup #18 continua contendo o código anterior. Não reutilizar esse instalador como se incluísse os novos ajustes.

### Erro principal ainda aberto e instrumentação necessária
- O erro de detalhes pode acontecer antes da sincronização de capítulos, no caminho GraphQL ResolveMedia -> Syncer.ResolveMediaForSource -> sandbox GetDetails. Busca funcionando não prova que GetDetails da mesma extensão/variante esteja funcionando.
- Ainda não há métricas/logs de runtime fornecidos pelo usuário que identifiquem categoria de falha, origem, timeout ou etapa lenta.
- Próxima coleta usando o Moku Test já instalado (#18), sem instalar outro build: Configurações -> Desempenho -> Copy Measurements (após ao menos uma abertura de obra e uma instalação/adição de fonte) e Backend Log -> Copy extension timings. Enviar somente esses relatórios filtrados, não o log integral.
- O relatório de desempenho inclui durações de series.resolve_media_id, series.metadata, series.chapter_inventory, extensões e categorias graphql.failure.*; extension_perf registra etapas da instalação sem URLs/tokens.
- Não gerar Setup #19 até examinar esses dados e agrupar a correção da falha principal com as melhorias de desempenho em uma build integrada.

### Distribuição Windows
- Manter somente o Setup normal .exe. Nenhuma versão portátil deve ser criada ou distribuída; o ZIP do GitHub Actions é apenas invólucro interno do artefato.


## 32. Diagnóstico do measurements.json e otimização da sincronização de repositórios (19/12/2026)

### Coleta recebida e interpretação

O usuário enviou `measurements.json`, gerado em `2026-12-19T12:52:32.999Z`, com 701 requisições e 2 falhas. O Backend Log ainda não foi enviado.

- `SyncRepositories`: uma chamada, 10.221 ms. A implementação anterior de `SyncAllRepositories` buscava e aplicava cada índice remotamente em um loop sequencial.
- `InstalledExtensions`: primeira carga de 6.952 ms; houve depois um `cache_hit` com 0 ms. O tempo da primeira carga precisa ser decomposto com os eventos de extensão do Backend Log antes de alterar a inicialização do sandbox.
- `PopularManga`: média de 1.507 ms, máximo de 2.571 ms. As amostras variam bastante por fonte; `browse.popular.first_page` registrou 2.692 ms e `first_cover` 2.879 ms. Não atribuir toda a latência a uma única extensão sem evidência adicional.
- `Folders`: 317 chamadas, média de 9,1 ms e máximo de 249,6 ms. `DownloaderStatus`: 288 chamadas, média de 8,2 ms. A contagem alta, isoladamente, não comprova gargalo perceptível; não alterar esses polling/consultas sem nova evidência.
- `Media`: duas chamadas, ambas falharam, em 441 e 521 ms, classificadas como `graphql.failure.Media.REQUEST_ERROR`. `ResolveMedia` teve duas chamadas sem falhas, média de 347 ms. As amostras de `series.metadata` e `preview.metadata` também terminaram em erro. O classificador do Moku remove mensagens e respostas do servidor por privacidade; portanto, `REQUEST_ERROR` não identifica a causa. Não atribuir o erro a uma fonte nem alterar o resolver sem o log detalhado.

### Backend Log — localização confirmada

No Moku Desktop Windows, o painel não é uma seção de Configurações: abrir/fechar com `Ctrl + Shift + I`. O painel carrega as últimas linhas já existentes (até 8.000). No cabeçalho, o botão com ícone de prancheta copia os eventos de tempos das extensões (`Copy extension timings`); o botão com ícone de cópia ao lado copia o log completo. Informação fornecida ao usuário para a próxima coleta.

### Implementação realizada no Tsunagu

- Commit funcional: `adb32022b7a3f3c740512f6a92502dd0eaa5891e`.
- Commit de organização de imports: `92c81eb136650c79a523dcbab67914b6aca39fcf` (HEAD atual no momento desta atualização).
- `SyncAllRepositories` agora busca índices de repositórios remotos em paralelo, com limite de quatro workers.
- A aplicação dos índices no SQLite permanece sequencial e na ordem original de `ListRepositories`, preservando a regra de propriedade de extensões repetidas em repositórios espelhados. Repositórios `local:` continuam excluídos da busca remota.
- Erros por repositório continuam sendo registrados e mantêm a entrada original no resultado, sem interromper a sincronização dos demais. O resultado permanece na mesma ordem.
- Nova função `repository.FetchIndexContext` propaga o cancelamento do chamador às requisições HTTP. `FetchIndex` continua disponível e mantém compatibilidade usando `context.Background()`.
- Testes adicionados: `TestSyncAllRepositoriesFetchesIndexesConcurrentlyAndPreservesOrder` (limite de concorrência e ordem) e `TestFetchIndexContextRejectsCanceledContext` (cancelamento).
- A mudança não toca no Moku, não muda esquema/formatos de dados e não altera dados Suwayomi.

### Validação e estado dos repositórios

- Moku: branch `work/windows-desktop`, HEAD `22608fed316ac0e05c88c8f6f66a48a17d8bf80c`; Desktop Validation #335 / run `50488646678` concluído com sucesso. Nenhum arquivo de código do Moku foi alterado nesta etapa.
- Tsunagu: branch `work/windows-desktop`, HEAD `92c81eb136650c79a523dcbab67914b6aca39fcf`. No momento desta atualização, CI #240 (push, run `50490239689`) e #241 (pull request, run `50490243397`) estavam em execução, cada um com jobs `backend` (build/vet/test e cross-compile) e `sandbox` (Gradle test). Os runs #238/#239 correspondem ao commit funcional anterior `adb32022` e também estavam em execução. Não declarar a alteração validada até os runs do HEAD finalizarem.
- Comparação com `main` antes desta atualização documental: Moku 416 commits à frente e 0 atrás; Tsunagu 261 à frente e 0 atrás.
- As duas cópias deste arquivo foram verificadas byte a byte idênticas antes da atualização; esta mesma adição deve ser gravada nas duas.

### Limites e próxima tarefa

1. Confirmar os resultados finais de CI #240/#241 no HEAD `92c81eb`; corrigir qualquer falha antes de declarar a mudança concluída.
2. Não gerar instalador por esta alteração pequena. A próxima validação integrada deve acontecer somente em Moku Test isolado e nunca na biblioteca original do Suwayomi.
3. Quando houver uma nova execução de teste integrado, abrir o Backend Log por `Ctrl + Shift + I` e copiar os tempos das extensões para detalhar a primeira carga de `InstalledExtensions`. Usar também o log completo para investigar as falhas GraphQL de `Media`; o JSON sozinho não fornece o erro original.
4. Depois da confirmação de CI, medir novamente `SyncRepositories` para verificar o efeito real da concorrência limitada. Não prometer redução exata de tempo antes da medição.

Não houve alteração em `main`, nos repositórios originais, nem em dados da biblioteca original do Suwayomi. Nenhum instalador foi gerado.


## 33. Telemetria segura das etapas de sincronização de repositórios (19/12/2026)

### Fechamento da etapa anterior

- A otimização de SyncAllRepositories do Tsunagu, com até quatro buscas concorrentes e aplicação sequencial ao SQLite, passou integralmente:
  - CI #240 / run 50490239689 (push, commit 92c81eb136650c79a523dcbab67914b6aca39fcf): sucesso.
  - CI #241 / run 50490243397 (pull request, mesmo commit): sucesso.
  - CI #242 / run 50490574987 (pull request, commit documental): sucesso.
  - Os runs #238/#239 do commit adb32022b7a3f3c740512f6a92502dd0eaa5891e também terminaram com sucesso.
- Moku Desktop Validation #336 / run 50490565265, commit 7addbebbf7747cfaa2264a62a1a51a45dcb78ba5: sucesso integral.
- A confirmação funcional de redução de tempo ainda depende de uma nova execução no Moku Test; os 10,22 s do JSON recebido são a medição anterior à concorrência limitada. Não afirmar uma redução numérica ainda.

### Tsunagu — telemetria interna do SyncRepositories

- Commit 853b6163fc8fa01cc117eb908bb7f6f1b4bd0cdc: instrumenta a mutação agregada com linhas de log de formato fixo e sem dados de identificação:
  - repository_sync_perf stage=list_repositories
  - repository_sync_perf stage=fetch_indexes
  - repository_sync_perf stage=apply_indexes
  - repository_sync_perf stage=total
- Cada evento registra apenas duration_ms, count, failures, status e concurrency. Não inclui URLs, nomes de repositórios, nomes/pacotes de extensões, caminhos ou conteúdo do índice.
- O teste de concorrência também verifica que, apesar das buscas simultâneas, o pacote repetido continua pertencendo ao primeiro repositório na ordem devolvida pelo banco. Isso protege a regra de propriedade já existente.
- Commit 43811305c7c7bebbad5c1e4ac58f9b0fa852a495: simplifica a contagem de resultados das buscas sem procurar repetidamente o índice dos repositórios.
- A aplicação de índices segue sequencial, na ordem original. O limite de quatro workers, o tratamento de falhas individuais e o cancelamento HTTP permanecem.
- Não houve alteração em schema, backup, dados da biblioteca, nem em arquivos do Moku nesta parte.

### Moku — exportação filtrada da telemetria

- Commit 04ce26f75e1931289b5d20285de3bc6b727f77db: amplia o relatório copiado pelo painel Backend Log para juntar eventos allowlisted de instalação de extensões e de sincronização de repositórios.
- Commit 5a6c014e1f838feceac2aa76eaf8deecff8b66fa: corrige as expressões de parsing dos eventos repository_sync_perf.
- Commit ae876ac514185cc27a275458e62da172fadbd2db: cobre o caso de falha ao listar repositórios quando não há linhas a contar; inclui teste de limites e validação de contadores.
- O botão de exportação foi renomeado na tradução inglesa para Copy performance timings. Ele exporta somente:
  - extensionEntries: operações/etapas de extensão já allowlisted;
  - repositorySyncEntries: operação, estágio, duração, quantidade, falhas, estado e concorrência.
- O JSON não contém linhas de log cruas, URLs, nomes de repositórios, nomes de pacotes, caminhos, mensagens de erro, tokens ou dados da biblioteca. Cada categoria mantém um limite de eventos recentes.
- O contador do botão e a habilitação agora reconhecem ambos os tipos de evento. O botão de copiar log integral continua separado.
- Testes de Moku adicionados para estágios/status permitidos, rejeição de entradas inválidas, descarte de campos extras sensíveis, limites do relatório e erros sem lista de repositórios.

### Estado exato do GitHub Actions no snapshot

- Moku branch work/windows-desktop, HEAD ae876ac514185cc27a275458e62da172fadbd2db. Desktop Validation #339 / run 50493352180 (push, esse HEAD): em execução na última checagem. Os runs #337 e #338, de commits intermediários substituídos rapidamente, foram cancelados; não representam falha do HEAD atual.
- Tsunagu branch work/windows-desktop, HEAD 43811305c7c7bebbad5c1e4ac58f9b0fa852a495.
  - #243 / run 50493089717 (push) e #244 / run 50493093104 (pull request), commit 853b6163: ainda em execução no job backend build/vet/test; os jobs sandbox já haviam passado.
  - #245 / run 50493112537 (push) e #246 / run 50493117001 (pull request), HEAD 43811305: ainda em execução no job backend build/vet/test; os jobs sandbox já haviam passado.
- Comparação recente com main: Moku 420 commits à frente / 0 atrás; Tsunagu 264 à frente / 0 atrás.
- Não declarar a integração nova aprovada até Moku #339 e Tsunagu #245/#246 terminarem com sucesso no HEAD indicado.

### Próxima tarefa exata

1. Conferir o resultado de Moku #339 e Tsunagu #245/#246; corrigir qualquer falha antes de avançar.
2. Não gerar instalador para esta alteração de diagnóstico. Agrupar uma build integrada futura somente depois da confirmação das correções funcionais e da coleta necessária.
3. No próximo teste real de Moku Test, acionar uma sincronização de repositórios e copiar Copy performance timings no Backend Log (Ctrl + Shift + I). O relatório filtrado agora deve conter as quatro fases de repository_sync_perf junto dos tempos de extensões.
4. Comparar fetch_indexes com apply_indexes e total. Confirmar o efeito real da concorrência limitada usando a mesma lista de repositórios e condições comparáveis; não prometer percentual de ganho antes dessa medição.
5. Para investigar os erros GraphQL de Media, manter a coleta de Performance → Copy JSON e capturar a mensagem específica exibida pela obra, sem compartilhar o log integral nem credenciais. O relatório de tempos não substitui a mensagem de erro do backend.

Não houve alteração em main, nos repositórios originais ou na biblioteca original do Suwayomi. Nenhum instalador foi gerado.


## 34. Caminho seguro de falha GraphQL e validação das novas medições (19/12/2026)

### Moku — campo GraphQL que falhou sem mensagem privada

- Commit 1bae24c813d1cf047894e76a64369ace03f84f8d, descendente de ae876ac514185cc27a275458e62da172fadbd2db.
- O classificador GraphQL agora lê, quando disponível, apenas os nomes de campos da propriedade errors[].path.
- Índices numéricos de listas, mensagens, títulos, URLs e outros valores são descartados; somente nomes que correspondam ao formato de identificador GraphQL, limitados a cinco segmentos, podem entrar na categoria.
- Exemplo de resultado: REQUEST_ERROR_PATH_media_sources_chapters. Se não houver path, mantém REQUEST_ERROR; códigos GraphQL/gRPC conhecidos continuam tendo prioridade.
- O evento continua sendo apenas uma amostra local no relatório de métricas; não guarda payload GraphQL nem a mensagem do servidor.
- Testes cobrem caminhos de campo, índices numéricos, segmentos inválidos e ausência de path. O objetivo é ajudar a localizar qual subcampo falhou no próximo teste, sem inferir a causa do erro atual.

### CI — atualização mais recente

- Moku: HEAD de código 1bae24c813d1cf047894e76a64369ace03f84f8d. Workflow #341 / run 50493700769 iniciou e estava em preparação/checkout na última captura. O commit anterior ae876ac514185cc27a275458e62da172fadbd2db passou no #339 / run 50493352180; o commit documental e5a5c704d8645b20ce6f1875ffeae8ce62064863 passou no #340 / run 50493544580.
- Tsunagu: HEAD de código 43811305c7c7bebbad5c1e4ac58f9b0fa852a495. Os runs #243 / 50493089717 e #244 / 50493093104, do commit 853b6163fc8fa01cc117eb908bb7f6f1b4bd0cdc, concluíram com sucesso integral.
- Tsunagu #245 / run 50493112537 (push) e #246 / run 50493117001 (pull request), commit 43811305: build/vet/test e Gradle concluídos com sucesso; cross-compile ainda em execução na última captura.
- Tsunagu #247 / run 50493553298, no HEAD documental a1fcea9046cb27920e2f24f8590fe33938274857: backend build/vet/test e Gradle ainda em execução na última captura.
- Não declarar o Tsunagu #245/#246 integralmente verde enquanto cross-compile estiver em andamento, nem o Moku #341 antes da conclusão.

### Próximo passo

1. Confirmar Moku #341 e Tsunagu #245/#246, além do run #247 que testa o HEAD documental.
2. Quando os workflows concluírem, verificar novamente que os PROJECT_CONTEXT.md continuam byte a byte idênticos e atualizar este registro com os resultados finais.
3. Aguardando nova sessão de teste no Moku Test isolado: usar Copy performance timings para capturar repository_sync_perf e extension_perf; usar Configurações → Desempenho → Copy JSON para os tempos GraphQL e verificar se as falhas Media agora identificam um caminho de campo.
4. Se Media continuar falhando, usar o caminho GraphQL para investigar o resolver correspondente; não alterar o backend por hipótese nem expor mensagens/URLs privadas.
5. Não gerar instalador para as alterações de telemetria. Fazer uma única build integrada somente depois de agrupar uma correção funcional comprovada.

Nenhuma alteração em main/upstream, repositórios originais ou dados do Suwayomi. Nenhum instalador foi gerado.


## 35. Snapshot atualizado dos workflows e do caminho GraphQL seguro (19/12/2026)

### Código Moku

- HEAD de código desta etapa: 1bae24c813d1cf047894e76a64369ace03f84f8d, com extração de nomes de campos GraphQL de errors[].path para categorias REQUEST_ERROR_PATH_..., ignorando índices e mensagens.
- O commit ae876ac514185cc27a275458e62da172fadbd2db passou no Desktop Validation #339 / run 50493352180.
- O commit documental e5a5c704d8645b20ce6f1875ffeae8ce62064863 passou no #340 / run 50493544580.
- O workflow #341 / run 50493700769 foi cancelado porque o commit de documentação posterior substituiu o head e disparou a execução do HEAD novo. Não é uma falha de código.
- O workflow atual #342 / run 50493775063, HEAD documental 112a1b30331bd2f6cf31b738861d34a122ee8e26 (que contém o código 1bae24c), estava em execução na etapa pnpm setup na última checagem. A última execução completa do código 1bae24c ainda não terminou.

### Código Tsunagu

- Commit 853b6163fc8fa01cc117eb908bb7f6f1b4bd0cdc, que adiciona telemetria interna de list/fetch/apply/total, passou integralmente:
  - #243 / run 50493089717 (push): sucesso.
  - #244 / run 50493093104 (pull request): sucesso.
- No commit 43811305c7c7bebbad5c1e4ac58f9b0fa852a495, os workflows #245 / run 50493112537 e #246 / run 50493117001 já concluíram build/vet/test e Gradle; o cross-compile permanecia em execução.
- O HEAD documental atual é 061095f698c9e05e9c12f3d7833d5d0c295d19df. O CI #248 / run 50493785280 estava preparando os jobs backend e sandbox (magic-nix-cache-action) na última checagem.
- O CI anterior #247 / run 50493553298, commit documental a1fcea9046cb27920e2f24f8590fe33938274857, estava com backend build/vet/test em execução e sandbox já concluído com sucesso.

### Continuidade

- Os relatórios filtrados do Backend Log agora incluem repository_sync_perf e extension_perf.
- O Copy JSON de Performance pode agora identificar, quando o servidor fornecer errors[].path, o subcampo GraphQL que falhou, sem transportar a mensagem.
- Próxima tarefa: terminar de verificar os workflows Moku #342 e Tsunagu #245/#246/#247/#248; corrigir somente falhas reproduzíveis; manter os dois PROJECT_CONTEXT.md byte a byte idênticos.
- Depois, aguardar nova execução real de Moku Test para medir SyncRepositories após a concorrência limitada e correlacionar a etapa fetch_indexes com apply_indexes. Não gerar instalador para telemetria isolada.
- Para o erro Media, analisar o caminho GraphQL seguro que aparecer no próximo Copy JSON e então inspecionar o resolver/caminho correspondente. Não alterar o resolver antes de obter esse dado.

Sem alterações em main/upstream, sem mistura de projetos e sem qualquer modificação nos dados originais do Suwayomi. Nenhum instalador foi gerado.


## 36. Resultado da validação Moku e avanço do CI Tsunagu (19/12/2026)

### Moku — instrumentação e caminho GraphQL aprovados

- O workflow #342 / run 50493775063, commit documental 112a1b30331bd2f6cf31b738861d34a122ee8e26 (inclui o código de Moku 1bae24c813d1cf047894e76a64369ace03f84f8d), concluiu com sucesso.
- Etapas concluídas: diagnósticos Svelte/TypeScript, verificações de tradução, testes unitários e build estático de produção.
- O commit ae876ac514185cc27a275458e62da172fadbd2db também passou no #339; o commit de documentação e5a5c704d8645b20ce6f1875ffeae8ce62064863 passou no #340.
- O #341 foi cancelado quando o commit documental seguinte substituiu o head; não representa falha.

### Tsunagu — validação mais recente

- CI #245 / run 50493112537 (push, commit 43811305c7c7bebbad5c1e4ac58f9b0fa852a495): sucesso integral. Backend build/vet/test, cross-compile e sandbox Gradle concluídos.
- CI #246 / run 50493117001 (pull request, mesmo commit): sandbox Gradle e backend build/vet/test concluídos; cross-compile ainda estava em execução na última checagem. Sem falhas registradas.
- CI #243 / run 50493089717 e #244 / run 50493093104, commit 853b6163fc8fa01cc117eb908bb7f6f1b4bd0cdc: sucesso integral em push e pull request.
- CI #247 / run 50493553298, commit documental a1fcea9046cb27920e2f24f8590fe33938274857: sandbox concluído com sucesso; backend build/vet/test ainda em execução.
- CI #248 / run 50493785280, HEAD documental 061095f698c9e05e9c12f3d7833d5d0c295d19df: backend build/vet/test e sandbox Gradle ainda em execução na última checagem.
- A validação funcional da sincronização concorrente está coberta por teste automatizado de limite de quatro workers, ordenação dos resultados e propriedade do pacote espelhado. A redução de tempo real ainda depende de uma nova medição executada no Moku Test.

### Próxima tarefa

1. Confirmar a conclusão do cross-compile do Tsunagu #246 e os jobs do run #248.
2. Se ambos passarem, considerar a telemetria de sincronização e o exportador seguro aprovados pelo CI; não criar instalador por isso.
3. Na próxima execução manual do Moku Test, executar SyncRepositories e copiar Copy performance timings (Ctrl + Shift + I). Correlacionar fetch_indexes, apply_indexes e total com o tempo GraphQL SyncRepositories.
4. Reproduzir a abertura de obra que falha e exportar Configurações → Desempenho → Copy JSON. Conferir se a categoria REQUEST_ERROR_PATH_ identifica o subcampo GraphQL problemático.
5. Somente depois desse dado investigar e corrigir o resolver responsável; não assumir que o erro Media foi resolvido pela instrumentação.

Moku e Tsunagu permanecem exclusivamente em work/windows-desktop. Nenhuma modificação em main/upstream ou em dados originais do Suwayomi. Nenhum instalador gerado.


## 37. Fechamento da validação Moku e do push Tsunagu (19/12/2026)

### Resultados confirmados

- Moku Desktop Validation #343 / run 50493858824, commit 828b1dc4cc905e23d069d8f9989dc7007e060a75: sucesso integral. Este commit documental contém o código validado 1bae24c813d1cf047894e76a64369ace03f84f8d, incluindo exportação de repository_sync_perf e classificação de caminhos GraphQL seguros.
- Tsunagu CI #245 / run 50493112537, push do commit 43811305c7c7bebbad5c1e4ac58f9b0fa852a495: sucesso integral. Build/vet/test, cross-compile e Gradle passaram.
- Tsunagu CI #246 / run 50493117001, pull request do mesmo commit: sandbox Gradle e backend build/vet/test passaram; cross-compile ainda estava em execução na última captura, sem falha registrada.
- Tsunagu #243/#244 para o commit de instrumentação 853b6163 também passaram integralmente.

### Workflows restantes no snapshot

- Moku HEAD documental ed26de99792fa0ac7b5457b682377864d02baf9c; o push #344 / run 50493939792 estava queued na última captura. O código nele é o mesmo já validado em #343.
- Tsunagu HEAD documental e842a8dced6394afb07650de86f2fbd09a5c86f1e; os PR runs #247 / 50493553298, #248 / 50493785280 e #249 / 50493868167 permaneciam em execução nas etapas backend/sandbox na última captura. #246 ainda aguardava cross-compile.
- PROJECT_CONTEXT.md permanece sincronizado byte a byte entre os dois forks.

### Continuidade

- Confirmar o cross-compile do Tsunagu #246; não marcar o PR como verde antes disso.
- Não gerar Setup por esta instrumentação. O objetivo agora é obter uma coleta manual com Copy performance timings e Copy JSON no Moku Test isolado.
- A coleta deve confirmar se a concorrência reduziu o estágio fetch_indexes e se o caminho REQUEST_ERROR_PATH_ revela a falha de campo no Media.
- Depois da evidência, trabalhar na correção funcional específica; agrupar qualquer ajuste em uma única próxima build integrada e manter os dados originais do Suwayomi intocados.

Comparação no momento deste snapshot: Moku 425 commits à frente e 0 atrás de main; Tsunagu 268 à frente e 0 atrás. Nenhuma alteração em main/upstream. Nenhum instalador gerado.

## 38. Revisão final do CI e preparação controlada da próxima build integrada (19/12/2026)

### Estado confirmado dos forks

- Os dois `PROJECT_CONTEXT.md` estavam byte a byte idênticos antes desta atualização: blob `e0849fd53e142b7e7f07f4a6a1accdd1ee9516f4`, 4.112 linhas.
- Moku: código mais recente `1bae24c813d1cf047894e76a64369ace03f84f8d`; HEAD documental `7dcfc879c52145a43416b5362c4d019702fe86e8`.
- Tsunagu: código mais recente `43811305c7c7bebbad5c1e4ac58f9b0fa852a495`; HEAD documental `0679f4efa3e63e2cc1a11110741bea5f0864f7d9`.
- Comparação com `main`: Moku 426 à frente / 0 atrás; Tsunagu 269 à frente / 0 atrás.
- Nenhum commit foi feito em `main`, upstream ou nos repositórios originais.

### CI verificado integralmente

- Moku Desktop Validation #343 / run `50493858824`: sucesso para o código `1bae24c`, incluindo Svelte/TypeScript, i18n, testes e build.
- Moku Desktop Validation #345 / run `50493995704`: sucesso no HEAD documental atual.
- Tsunagu CI #245 / run `50493112537` (push) e #246 / run `50493117001` (PR): sucesso integral, ambos com backend e sandbox/Gradle concluídos.
- Tsunagu CI #251 / run `50494003373`: sucesso no HEAD documental atual, ambos os jobs backend e sandbox concluídos.
- Runs documentais intermediários cancelados foram substituídos pelos runs seguintes; não representam falha de código.

### Atenção à referência usada pela próxima build Windows

- O workflow Moku `.github/workflows/windows-test-build.yml` ainda fixa o checkout do Tsunagu em `4b38a4907a0f15e7301f18a18dd349b326761e9a`, que é o backend usado no Setup #18.
- O código atual do Tsunagu, incluindo sincronização concorrente e telemetria `repository_sync_perf`, está em `43811305c7c7bebbad5c1e4ac58f9b0fa852a495`. Portanto, uma próxima build que não atualize o pin não conterá a telemetria de sincronização recém-validada.
- Não atualizar o workflow nem disparar build nesta etapa: o próprio workflow declara que alterações nele acionam automaticamente o Windows Test Installer. Atualizar o pin para `43811305...` somente na próxima build integrada deliberada, após decidir a correção funcional a agrupar, e então fazer dispatch explícito.
- O Setup #18 instalado permanece anterior aos commits de telemetria Moku `1bae24c` e Tsunagu `853b6163`/`43811305`. Não esperar que ele exporte `repository_sync_perf` ou `REQUEST_ERROR_PATH_*`.

### Evidência de desempenho já coletada e limite atual

- A medição conhecida do teste #18 contém 701 requests e 2 falhas; `SyncRepositories` levou 10.221 ms, mas não havia decomposição interna `fetch_indexes` / `apply_indexes` nesse build.
- As duas falhas de `Media` aparecem como `REQUEST_ERROR` (441 ms e 521 ms); `ResolveMedia` teve duas chamadas sem erro. Também foram observadas falhas em `series.metadata` e `preview.metadata`.
- O JSON não identifica o resolver nem a causa remota dessas falhas. Não alterar resolvers de mídia por hipótese.
- Moku `1bae24c` agora exporta os tempos de sincronização do Backend Log e preserva apenas segmentos seguros de `errors[].path` na categoria GraphQL, quando o servidor os fornece. Tsunagu `43811305` emite durações fixas de `list_repositories`, `fetch_indexes`, `apply_indexes` e `total`; CI passou.
- A documentação detalhada `USER_FEEDBACK_AND_REMEDIATION_PLAN.md` está mais atualizada no fork Moku (até a seção 31) do que a cópia ainda presente no fork Tsunagu (até a seção 14). A diferença foi identificada; o contexto compartilhado continua sendo o registro canônico idêntico. Não sincronizar a cópia automaticamente sem uma decisão de escopo para esse documento específico.

### Próxima execução integrada

1. Quando houver uma correção funcional fundamentada para agrupar, atualizar o pin do workflow Windows para Tsunagu `43811305...` e produzir somente o Setup EXE isolado.
2. No Moku Test, executar `SyncRepositories`, copiar Backend Log → `Copy performance timings` e Configurações → Desempenho → `Copy JSON`.
3. Reproduzir a abertura da obra com falha e comparar `series.resolve_media_id`, `series.metadata`, `series.chapter_inventory`, `graphql.failure.*` e os caminhos GraphQL seguros. Correlacionar `fetch_indexes`, `apply_indexes` e `total` com o tempo externo de `SyncRepositories`.
4. Só então seguir o resolver/campo identificado e fazer a correção específica. Não confundir sucesso do CI com validação funcional no Windows.
5. Preservar o perfil de teste isolado; não importar backup nem selecionar/alterar dados da instalação original do Suwayomi. Distribuição Windows continua somente Setup `.exe`, sem variante portátil.

Nenhum instalador foi gerado nesta etapa. Nenhum dado original do Suwayomi foi acessado ou alterado.

## 39. Telemetria GraphQL resiliente a múltiplos erros e validação (19/12/2026)

### Correção Moku

- Identificado durante auditoria: `safeGraphQLFailurePath` lia somente `errors[0]`. Se o primeiro erro não tivesse `path`, um erro posterior com o caminho do campo era ignorado e o relatório continuava como `REQUEST_ERROR`.
- Corrigido para examinar no máximo os primeiros 10 itens de `errors[]`, selecionar o primeiro caminho que contenha nomes de campos válidos e continuar descartando índices numéricos, strings inválidas, mensagens e demais valores.
- Teste de regressão cobre uma resposta com primeiro erro sem caminho e segundo erro com `["media", "sources", 0, "chapters"]`; a categoria resultante é `REQUEST_ERROR_PATH_media_sources_chapters`.
- Commits Moku:
  - `d89e3c8d3ca9ef37f42ed9feb1d0971c5766e5f9` — ajuste do extrator.
  - `48e1105ebf92249f2b316e6bfc5d38f1c70364cd` — teste de regressão.
- Moku Desktop Validation #348 / run `50496695879`, no commit final `48e1105`: **success** em diagnósticos Svelte/TypeScript, traduções, testes unitários e build de produção.
- Run #347 / `50496692634`, acionado no commit intermediário `d89e3c8`, foi cancelado pela atualização subsequente que incluiu o teste; a validação do HEAD completo passou no #348.

### Estado independente do Tsunagu CI

- No PR CI #252 / run `50496242481`, o sandbox/Gradle concluiu com sucesso e backend `build / vet / test` também passou; o cross-compile estava em andamento na última captura. Não marcar o run como integralmente aprovado antes da conclusão do job.
- Código atual da sincronização continua no commit `43811305c7c7bebbad5c1e4ac58f9b0fa852a495`; os runs de push #245 e PR #246 desse commit já haviam passado integralmente.

### Preparação e limites da próxima build integrada

- O workflow `.github/workflows/windows-test-build.yml` do Moku continua fixando Tsunagu em `4b38a4907a0f15e7301f18a18dd349b326761e9a`, igual ao Setup #18. Isso foi mantido intencionalmente: qualquer alteração nesse próprio workflow dispara uma build Windows automaticamente.
- Na próxima build integrada deliberada, atualizar o pin para `43811305c7c7bebbad5c1e4ac58f9b0fa852a495` para incluir o backend com concorrência limitada e telemetria de sincronização. Não fazer essa troca isoladamente só para diagnóstico.
- Nenhuma alteração em resolver GraphQL/Media foi feita: ainda falta evidência do teste real que identifique o campo e a causa. A telemetria melhorou a capacidade de detectar o caminho, mas não constitui correção do erro Media.
- Nenhum instalador foi gerado. Nenhuma alteração em `main`, upstream, repositório original ou dados do Suwayomi. Distribuição Windows continua somente Setup `.exe`.

## 40. Cancelamento dos downloads de extensões e auditoria dos eventos de desempenho (19/12/2026)

### Correção Tsunagu em validação

- Auditoria confirmou que `repository.DownloadExtensionFile` usava `http.Client.Get` sem o contexto do pedido. Portanto, fechar/cancelar uma ação GraphQL durante o download de APK/JAR não interrompia a requisição; ela podia continuar até concluir ou atingir o timeout do cliente.
- Criada `DownloadExtensionFileContext(ctx, ...)`, com `http.NewRequestWithContext` / `repoClient.Do`, checagens de cancelamento antes do download e antes de finalizar o arquivo, e remoção do arquivo temporário em caso de cancelamento durante a leitura.
- `DownloadExtensionFile` permanece como wrapper compatível baseado em `context.Background()`.
- `InstallExtension` e `UpdateExtension` agora passam o contexto real da operação para o download. O caminho de instalação por URL externa já utiliza `outbound.DownloadFile(ctx, ...)` e não precisou de mudança.
- Testes novos verificam cancelamento antes da requisição e cancelamento enquanto o servidor de teste mantém o download aberto. O teste pré-existente continua verificando a compatibilidade do wrapper antigo e o destino seguro dentro do cache.
- Commit Tsunagu: `0af6788f88f14038bf0e6d2061e3a5adbaa686ad`.
- Essa alteração corrige cancelamento de operações abandonadas; não prova nem promete redução do tempo de um download normal. O gargalo real da instalação ainda deve ser identificado com os tempos de estágio.

### Auditoria cruzada da telemetria

- Conferidos os emissores de eventos no backend Go: `backend/internal/sync/sync.go`, `backend/internal/repository/client.go`, `backend/internal/api/graph/schema.resolvers.go` e `backend/internal/api/rest/extension_upload.go`.
- Os estágios/combinações emitidos para instalação, atualização, desinstalação, URL externa, sideload, arquivo local e cache/artifact correspondem às listas allowlist de `EXTENSION_PERFORMANCE_STAGES` no Moku.
- O botão dedicado do Backend Log usa `buildBackendPerformanceReport(lines)`; o botão de copiar o log integral é separado. O relatório dedicado não exporta linhas brutas nem dados de repositórios, pacotes, URLs ou caminhos.
- Moku #348 / run `50496695879` passou integralmente para o código que trata caminhos GraphQL encontrados em itens posteriores de `errors[]`.
- Moku #349 / run `50496836630` passou integralmente para o HEAD documental que registra essa correção.

### CI Tsunagu — estado no momento deste registro

- Push CI #254 / run `50497140186`, commit `0af6788`: backend build/vet/test e sandbox Gradle ainda em execução na última captura.
- PR CI #255 / run `50497143867`, mesmo commit: backend build/vet/test e sandbox Gradle ainda em execução na última captura.
- PR #252 / run `50496242481`, commit documental anterior, concluiu com sucesso integral.
- Não declarar a correção de cancelamento validada pelo CI até #254 e #255 terminarem com sucesso.

### Estado e continuidade

- `PROJECT_CONTEXT.md` dos dois forks permanece sincronizado byte a byte.
- O pin do workflow Windows do Moku permanece em Tsunagu `4b38a4907a0f15e7301f18a18dd349b326761e9a`; atualizar para `43811305c7c7bebbad5c1e4ac58f9b0fa852a495` somente quando for deliberada a próxima build integrada com correções funcionais agrupadas.
- Não gerar Setup para esta instrumentação nem para a correção isolada de cancelamento. A próxima build integrada deve continuar usando somente Setup EXE.
- A próxima coleta manual no Moku Test #18 ainda pode usar o botão legado `Copy extension timings` para investigar fases de instalação; a instrumentação de sincronização e o caminho GraphQL mais recente não estão incluídos no binário #18.
- Continuar sem modificar `main`, upstreams, repositórios originais ou dados/banco da instalação Suwayomi.

Nenhum instalador gerado nesta etapa.

## 41. Pin definitivo do próximo build após a correção de cancelamento (19/12/2026)

- A recomendação histórica de fixar Tsunagu em `43811305c7c7bebbad5c1e4ac58f9b0fa852a495` incluía a concorrência de repositórios e a telemetria `repository_sync_perf`, mas antecede a correção de cancelamento do download de artefatos.
- O HEAD de código Tsunagu agora é `0af6788f88f14038bf0e6d2061e3a5adbaa686ad`, descendente do commit `43811305`; contém também a correção de cancelamento de downloads e os testes correspondentes.
- Portanto, quando for autorizada/decidida a próxima build integrada, o pin em `.github/workflows/windows-test-build.yml` deverá apontar para `0af6788f88f14038bf0e6d2061e3a5adbaa686ad`, não para `4b38...` do Setup #18 nem para o ancestral `43811305`.
- Não alterar o workflow nem disparar instalador neste momento: a validação CI do commit `0af6788` ainda está em andamento, e a build deve continuar agrupada com a correção funcional apoiada pelas métricas reais.

## 42. Regressão GraphQL de MediaSource, recarga de extensões e telemetria de startup (19/12/2026)

### Evidência recebida do Moku Test #18

- O Backend Log copiado pelo usuário mostrou repetidamente `unknown field "sourceId"` e panic em `executionContext._MediaSource` dentro de `backend/internal/api/graph/generated.go`, durante a serialização da lista `MediaSource`.
- Causa-raiz confirmada no histórico: o commit Tsunagu `b9199ee53c0e9957d0ede42e7dfcedc974d550f5` adicionou `sourceId`, `extensionIconUrl` e `extensionLang` ao schema/modelo, mas não regenerou o serializador GraphQL.
- A saída foi regenerada com a versão de gqlgen fixada pelo próprio backend. O workflow de uso único foi removido pelo próprio commit ao final da execução; não permanece em `.github/workflows`.
- Commit de geração Tsunagu: `b745289a83454f38840d9cf0bd6245370a486173`. O novo `generated.go` contém os três campos e seus serializadores.
- Adicionado teste GraphQL end-to-end em `backend/internal/api/graph/media_source_graphql_test.go`, cobrindo os três campos na resposta real do servidor gqlgen. PR CI #270 / run `50498995436`, commit `9087d4567c9f492592749a3fb26d94a88187e5e0`: backend e sandbox concluídos com sucesso.
- O panic de `MediaSource` não é hipótese e não depende da telemetria: o código gerado anterior estava efetivamente desatualizado. O Setup #18 contém essa saída antiga; somente uma build integrada posterior a incluirá.

### FlareSolverr — contenção de espera, causa de health ainda não comprovada

- O usuário também reportou FlareSolverr gerenciado sem responder ao `/health` dentro do timeout original de 45 segundos, com tentativas e backoff de 2s/4s. A implementação usa o endpoint correto `/health`.
- A revisão da versão oficial FlareSolverr v3.5.2 mostrou que o serviço faz pré-inicialização do Chrome/WebDriver antes de abrir o endpoint HTTP. Isso pode ultrapassar 45 segundos em uma máquina lenta, mas o log disponível não identifica por que o processo específico do usuário não ficou saudável. Não registrar isso como causa-raiz comprovada.
- Tsunagu commits `d2329573c5c918071a7c9bcf14f0c3c4ae797cdf` e `2861380ff1ed38514c59dd988d7b7e2530944de2`: ampliado o prazo do health check/startup gerenciado para 120s; cada requisição que aguarda o serviço tem limite independente de 45s; se uma falha de startup já é conhecida e não há processo/download em andamento, a requisição retorna erro genérico em vez de esperar os ciclos de retry.
- Foram adicionados testes para erro de startup já conhecido e timeout individual. O CI push #262 / run `50498872803` passou em backend e sandbox para a alteração de import; a validação consolidada da branch atual continua sendo #287/#288. Não afirmar que o FlareSolverr já inicia com sucesso no Windows: falta testar a próxima build integrada.

### Recarga duplicada de extensões — causa e correção

- O log mostrou `reloading 3 installed extensions` no início e `reloaded installed extensions in 2m15s` ao fim. Nesse intervalo, uma consulta GraphQL permaneceu aberta por `1m55s`.
- A causa do bloqueio foi confirmada no código: o backend já carregava em lote as extensões instaladas em background no startup, enquanto `InstalledExtensions` chamava `Sc.Ensure` e tentava carregar as mesmas variantes novamente. O mutex mantido durante a chamada gRPC podia prender consultas concorrentes; o sandbox também serializa operações por pacote.
- `SupervisedClient.ReadyClient()` foi adicionado para consultar o cliente do sandbox sem iniciar/esperar o JVM. `InstalledExtensions` agora devolve os dados persistidos sem aguardar o boot; só faz fallback de carregamento quando o sandbox já está pronto.
- O resolver compartilha a reserva dos IDs de extensões carregadas/tentadas. O servidor faz a leitura rápida do snapshot antes de aceitar requisições, reserva os IDs que serão carregados e executa a carga única em background. Se a carga falhar, remove as reservas para permitir retry; quando termina, notifica `ExtensionsChanged()` para atualizar o catálogo. O mutex do resolver não fica retido durante a chamada gRPC.
- Testes adicionados para `ReadyClient` antes/depois do boot e para `InstalledExtensions` não bloquear quando o sandbox externo está indisponível. O segundo teste usa um host externo inalcançável e timeout de 2s; o comportamento anterior aguardaria a conexão, enquanto a nova consulta deve terminar antes de 500ms.
- Teste de encerramento corrigido: `newFakeSupervised` já registra `t.Cleanup(sc.Shutdown)`; remover o `defer sc.Shutdown()` adicional evita duplo fechamento de canal no helper de teste.

### Telemetria da recarga inicial

- Tsunagu registra agora eventos locais `extension_perf operation=startup` para `list_installed`, `sandbox_ensure`, `load_extensions`, `persist_variants` e `total`, cada um com duração e status fixos. Nenhum nome de pacote, caminho, URL ou conteúdo é incluído.
- Moku aceita esses cinco estágios no exportador filtrado `Copy performance timings`; foi adicionado teste que valida a inclusão dos estágios e rejeita estágio não permitido.
- Moku Desktop Validation #353 / run `50499912805`, HEAD de Moku `abd15028102a8d8a73573a6d70e8db33a907da2e`: **success** em diagnósticos Svelte/TypeScript, i18n, testes e build de produção.
- Na próxima build integrada, a captura poderá distinguir quanto tempo é gasto em iniciar o sandbox, executar a carga dos três JARs e persistir variantes, em vez de mostrar apenas os 2m15 totais.

### CI consolidado do HEAD atual do Tsunagu

- HEAD atual: `a8d7406eaa0aa3fe61ca2de2515eb07aa8114f02`.
- Push #287 / run `50500154867`: sandbox/Gradle **success**; backend `build / vet / test` **success**; cross-compile ainda em execução na última captura.
- PR #288 / run `50500162065`: sandbox/Gradle **success**; backend `build / vet / test` **success**; cross-compile ainda em execução na última captura.
- Runs intermediários que falharam foram diagnosticados:
  - #273–#277 incluíram commits parciais da migração do helper de startup; o #277 falhou porque a chamada antiga ainda não passava o snapshot de extensões. A chamada foi corrigida em `6286e8aa5f2b4654041cd3b782938c0191ee9615`.
  - #278, #280 e #283 incluíram o teste que encerrava duas vezes o mesmo `SupervisedClient`; a causa foi corrigida em `11e27c1ae66ac5cf21fd53efd750bab0ae4ef301`.
  - O HEAD #a8 adiciona ainda um cenário mais forte para o teste de catálogo não bloqueante. É #287/#288 que devem determinar a aprovação final da branch.
- Não considerar o Tsunagu integralmente verde até o cross-compile terminar com sucesso nos dois workflows.

### Build integrada e segurança dos dados

- O workflow Windows do Moku ainda fixa o Tsunagu antigo de Setup #18 (`4b38a4907a0f15e7301f18a18dd349b326761e9a`). Não alterar o pin ainda: quando a validação do HEAD atual estiver completa e a próxima build integrada for deliberada, atualizar o pin para o Tsunagu validado mais recente (no momento deste registro, `a8d7406eaa0aa3fe61ca2de2515eb07aa8114f02`).
- Não gerar Setup apenas para esta telemetria. A próxima build deve agrupar a geração GraphQL corrigida, a recarga sem duplicação, o limite FlareSolverr, o cancelamento de downloads e os diagnósticos de startup. Distribuição Windows continua somente Setup `.exe`.
- Comparação com `main` no momento deste registro: Moku 434 à frente / 0 atrás; Tsunagu 293 à frente / 0 atrás.
- `PROJECT_CONTEXT.md` permanece byte a byte idêntico nos dois forks. Nenhum commit em `main`, upstream ou repositórios originais; nenhum dado/banco da instalação original do Suwayomi foi acessado ou alterado.
- Nenhum instalador foi gerado nesta etapa.

## 43. Aprovação integral do HEAD de código e fechamento da rodada (19/12/2026)

### CI final confirmado

- Tsunagu HEAD de código `a8d7406eaa0aa3fe61ca2de2515eb07aa8114f02` passou integralmente:
  - Push CI #287 / run `50500154867`: backend `build / vet / test`, cross-compile e sandbox/Gradle **success**.
  - PR CI #288 / run `50500162065`: backend `build / vet / test`, cross-compile e sandbox/Gradle **success**.
- O HEAD inclui:
  - Regeneração GraphQL de `MediaSource` e teste de serialização dos campos `sourceId`, `extensionIconUrl`, `extensionLang`.
  - Download de artefato de extensão com cancelamento por contexto.
  - Limites para startup/health do FlareSolverr gerenciado e limite de espera por requisição.
  - Catálogo de extensões que não espera o JVM/sandbox e coordenação da carga de startup para não duplicar chamadas.
  - Testes de ReadyClient e de consulta GraphQL sem sandbox disponível.
  - Telemetria local das fases de recarga de extensões.
- O teste reforçado `TestInstalledExtensionsDoesNotWaitForSandboxStartup` usa sandbox externo inalcançável com timeout de 2 segundos e exige resposta em menos de 500ms.
- Moku HEAD de código `abd15028102a8d8a73573a6d70e8db33a907da2e`: Desktop Validation #353 / run `50499912805` passou em Svelte/TypeScript, checagens de tradução, testes unitários e build de produção. Inclui a allowlist e os testes dos novos eventos `extension_perf operation=startup`.

### Atualização documental

- Os dois `PROJECT_CONTEXT.md` foram atualizados com as conclusões desta rodada, usando o mesmo conteúdo completo nos dois forks.
- Os commits documentais que registraram a seção 42 são Moku `3ccd06768c85abf1002ff11445b2611e970743c8` e Tsunagu `0bc55eb65313780bac602e06bd59ab9ab84e5e0e`.
- As validações acionadas por esses commits documentais estavam em execução na última captura: Moku #354 / run `50500708888` (build de produção frontend) e Tsunagu PR #289 / run `50500718194` (backend e sandbox). Esses runs documentais não alteram a aprovação integral dos commits de código #353 e #287/#288.

### Estado das branches e próxima build

- Comparação com `main` após os commits desta rodada: Moku 435 à frente / 0 atrás; Tsunagu 294 à frente / 0 atrás.
- Próximo pin para o workflow Windows, somente na próxima build integrada deliberada: Tsunagu `a8d7406eaa0aa3fe61ca2de2515eb07aa8114f02`.
- O workflow de Windows ainda aponta para o backend antigo do Setup #18. Não alterá-lo antes de agrupar os ajustes e decidir a nova build; uma alteração no workflow dispara automaticamente o instalador.
- A próxima build de teste deve conter a correção do serializador GraphQL, a recarga sem chamada duplicada, a contenção de FlareSolverr, o cancelamento de downloads e os eventos de tempo do startup. Depois será necessário validar em Windows o acesso a detalhes/leitor, a abertura de MediaSource, o aparecimento imediato do catálogo e o tempo real de recarga.
- Os tempos de startup permitirão separar `list_installed`, `sandbox_ensure`, `load_extensions`, `persist_variants` e `total`; o erro de saúde do FlareSolverr continua exigindo confirmação em runtime.
- Nenhum instalador foi gerado. Nenhuma alteração em `main`, upstream ou repositórios originais; nenhum dado/banco do Suwayomi normal foi acessado ou alterado. Distribuição Windows permanece somente Setup `.exe`.

## 44. Estado do Setup integrado Moku Test #19 (19/12/2026)

### Código e documentação

- Moku Desktop Validation #357 / run `50500991018`, commit do pin do workflow `c958f7ca814d18dfa6bd36c61bd0762f51cff38b`: **success**.
- Moku Desktop Validation #354 / run `50500708888`, seção 42: **success**.
- Tsunagu PR CI #289 / run `50500718194` e #290 / run `50500853440`, commits de documentação: **success** em backend e sandbox.
- Tsunagu PR CI #291 / run `50500937167`, seção 43: backend success; sandbox Gradle também concluído com success, com etapa de pós-job/cache em andamento na última captura.
- As execuções #355/#356 do Moku foram canceladas por commits documentais mais novos que substituíram HEAD; #357 é a validação final do código/workflow e passou.

### Windows Test Installer #19

- Run `50500991063`, nome `Moku Test Installer`, commit Moku `c958f7ca814d18dfa6bd36c61bd0762f51cff38b`.
- Checkout de Moku e Tsunagu concluído. O checkout de Tsunagu está fixado explicitamente no código validado `a8d7406eaa0aa3fe61ca2de2515eb07aa8114f02`, não no HEAD documental móvel.
- Passaram: instalação de Go/Rust/pnpm/Node, dependências frontend, compilação do backend Tsunagu, Java 21, setup Gradle, compilação do sandbox JAR e download/verificação SHA-256 do runtime Java.
- O job `Build isolated Windows desktop app` (Tauri/NSIS) permanecia `in_progress` na última captura. `Upload installer` ainda `pending`.
- Ainda não há artefato publicado, nome/tamanho/hash do Setup ou PE para validar. Não compartilhar Setup #18 como se fosse a build nova.
- O workflow continua filtrando exclusivamente `*-setup.exe` e usa retenção de artefato de 14 dias.

### Próxima ação após a retomada

1. Consultar o run `50500991063` e o job `155824078440` até o Tauri/NSIS terminar.
2. Se success, consultar os artefatos do run; confirmar que existe apenas o Setup EXE, obter nome/tamanho/expiração e baixar/verificar hash e assinatura PE se a ferramenta disponibilizar os bytes.
3. Se falhar, ler o log do job depois da conclusão, corrigir a causa e revalidar; não assumir que o Setup foi gerado.
4. Após o Setup #19 ser validado, disponibilizar a build para o teste manual isolado do usuário. Ainda não declarar a correção validada em Windows.
5. O teste deve verificar abertura de obras/detalhes/leitor (incluindo MediaSource), catálogo de extensões enquanto a recarga de startup ocorre, FlareSolverr e Backend Log → `Copy performance timings`. O novo relatório deverá mostrar `startup.list_installed`, `startup.sandbox_ensure`, `startup.load_extensions`, `startup.persist_variants` e `startup.total`.

Nenhum instalador novo foi confirmado como publicado nesta captura. Dados originais do Suwayomi permanecem intocados.

## 45. Moku Test Installer #19 concluído e validação manual pendente (19/12/2026)

### Estado dos forks, commits e CI

- Branches ativas: somente `work/windows-desktop`. Na comparação imediatamente anterior a este registro, Moku estava 439 commits à frente / 0 atrás de `main`; Tsunagu 297 à frente / 0 atrás. Os commits-base de `main` eram Moku `e8b252e0890be2f6391604bee47e069190ad7607` e Tsunagu `0ff8d647c4ff88593045ee0fcbc123be2b468357`.
- Moku: commit de código/workflow integrado `c958f7ca814d18dfa6bd36c61bd0762f51cff38b`; Desktop Validation #357 / run `50500991018`: **success**. O HEAD documental imediatamente anterior, `8ef4816e64ca63a74ed012190230f426eacb76fb`, também passou em Desktop Validation #358 / run `50502101775`: **success**.
- Tsunagu: revisão de código fixada pelo workflow `a8d7406eaa0aa3fe61ca2de2515eb07aa8114f02`; push CI #287 / run `50500154867` e PR CI #288 / run `50500162065`: **success** integral, incluindo backend build/vet/test, cross-compile e sandbox Gradle. O HEAD documental imediatamente anterior `877918ba7fe5f264da713f01300c679bb880ec13` passou no PR CI #292 / run `50502114459`: **success**.
- A cópia integral de `PROJECT_CONTEXT.md` foi conferida antes da atualização e era byte a byte idêntica nos dois forks. Este registro volta a ser aplicado com conteúdo idêntico aos dois arquivos.

### Windows Test Installer #19 — concluído

- Run `50500991063`, job `155824078440`, commit Moku `c958f7ca814d18dfa6bd36c61bd0762f51cff38b`: **success**. Todas as etapas terminaram com sucesso, inclusive checkout dos dois forks, instalação de Go/Rust/pnpm/Node, build do backend Tsunagu, Java 21, compilação do sandbox JAR, validação do runtime Java, build Tauri/NSIS e upload do instalador.
- O workflow compilou o backend e o `sandbox.jar` a partir do fork Tsunagu, ambos no pin `a8d7406eaa0aa3fe61ca2de2515eb07aa8114f02`. Apenas o runtime Java verificado por SHA-256 foi reutilizado da release upstream Tsunagu v0.9.0.
- Build de destino explicitamente configurado para `x86_64-pc-windows-msvc`, com `MOKU_TEST_BUILD=1`, `productName: Moku Test` e identificador isolado `io.github.MokuProject.Moku.Test`. O instalador não substitui a identidade normal do Moku.
- Artifact do Actions: ID `17314863649`, nome `Moku-Test-Windows-x64-c958f7ca814d18dfa6bd36c61bd0762f51cff38b`, 126.819.842 bytes, expiração em `2027-01-02T15:00:51Z`. Digest SHA-256 do ZIP: `4d936d0542430279761ff4633d829316132fd05145b9a6bc262515ac3a6ca843`.
- O ZIP foi baixado e inspecionado: contém exatamente um arquivo, `Moku Test_0.16.0_x64-setup.exe`, 127.083.284 bytes. SHA-256 do EXE: `7bc40c38dda39f8f02c0e3848fd001b212fa5452e1df251fa89f5984897e8d5f`. As assinaturas estruturais MZ/PE estão presentes. O cabeçalho do executável de bootstrap NSIS é PE32/i386; isso, isoladamente, não identifica a arquitetura do aplicativo instalado. A arquitetura alvo x64 é confirmada pela configuração explícita do comando Tauri no workflow. Não foi feita verificação Authenticode.
- Nenhum arquivo portátil foi produzido ou prometido. O ZIP é somente o invólucro automático de transporte do artifact do GitHub Actions; o único conteúdo distribuível é o Setup EXE.

### Próxima tarefa exata — teste funcional isolado no Windows

O CI e a geração do instalador estão aprovados, mas isso ainda não prova o comportamento em execução na máquina Windows do usuário. Antes de iniciar outra tarefa de código ou disparar outro instalador:

1. Executar somente `Moku Test_0.16.0_x64-setup.exe`. Preservar a instalação normal do Moku e não desinstalar/substituir nenhum aplicativo existente. A identidade configurada para este build é `io.github.MokuProject.Moku.Test`.
2. Abrir obras, detalhes e leitor; verificar que `MediaSource` é serializado sem panic/erro GraphQL e que o leitor abre os capítulos.
3. Logo após iniciar, abrir o catálogo de extensões antes de a carga em background do sandbox terminar. Confirmar que a lista aparece sem aguardar a recarga e que a carga de variantes não é disparada em duplicidade.
4. Verificar o FlareSolverr gerenciado: startup/health, uma requisição que dependa dele, recuperação após falha de processo e encerramento limpo ao fechar o Moku.
5. Exportar `Backend Log → Copy performance timings`. Conferir especialmente `startup.list_installed`, `startup.sandbox_ensure`, `startup.load_extensions`, `startup.persist_variants` e `startup.total`. Se Media falhar, copiar também `Settings → Performance → Copy JSON` e o Backend Log, sem compartilhar URLs privadas ou tokens.
6. Não apontar o Moku Test para o banco/diretório da instalação regular do Suwayomi nem importar por cima dos dados originais. Qualquer importação futura deve ser feita apenas dentro do ambiente isolado de teste e depois de uma cópia de segurança independente.

### Limites e decisão de continuidade

- A validação visual/funcional manual ainda está **pendente**; não declarar resolvidos em Windows o acesso a MediaSource, o tempo real de recarga de extensões ou a saúde do FlareSolverr com base apenas no CI.
- Não alterar o workflow nem gerar outro Setup para ajustes pequenos. A próxima build integrada deve ocorrer somente após o teste #19 revelar uma falha concreta ou após agrupar uma etapa funcional aprovada.
- Nenhum dado original do Suwayomi foi acessado, importado, modificado ou sobrescrito nesta etapa. Não houve alteração em `main`, nos repositórios upstream ou nos forks originais.

## 46. Desempenho da pesquisa, carregamento de obras, Cloudflare e pasta favorita (19/12/2026)

### Objetivo e limites desta rodada

O usuário relatou lentidão severa e uso elevado de CPU/RAM durante pesquisa global, pesquisa por extensão, Popular, busca por tags, abertura de obras, carregamento de capítulos e Add to Library. Também relatou erro no filtro “apenas com resultados”, impossibilidade de abrir alguns cards da pesquisa global, fontes atrás de Cloudflare não aparecendo, botões Add to Library/Migrate com tamanhos inconsistentes e desejo de escolher uma pasta favorita para abrir automaticamente a Biblioteca.

A rodada se concentrou em reduzir trabalho concorrente especulativo, publicar resultados progressivamente e corrigir caminhos de dados/cliques comprovadamente inconsistentes. Não houve medição comparativa de CPU/RAM em uma sessão Windows real nesta rodada; portanto, não registrar uma porcentagem de melhora ou afirmar que o desempenho em runtime já foi comprovado. O novo instalador integrado ainda precisa ser criado após agrupar as mudanças e testado pelo usuário. A latência de uma extensão remota ou de um desafio Cloudflare continua dependendo da rede e da própria fonte; “instantâneo” significa mostrar primeiro conteúdo útil sem esperar pela fonte mais lenta, não eliminar o tempo de rede de uma extensão fria.

### Moku — commits e alterações

- `a6adec8641a4946f7593cf5c6c19fe217db523de` — `perf(browse): prioritize first results and defer chapter enrichment`.
  - `shouldShowKeywordSource` agora exclui fontes em loading, sem resultados e com erro quando “apenas com resultados” está ativo; quando o filtro está desligado, erros continuam visíveis para diagnóstico.
  - O debounce da busca por palavra-chave foi reduzido de 450 ms para 220 ms.
  - A prévia de uma obra com fonte válida chama `loadChapters(..., false, "if-empty")`, em vez de ficar limitada à biblioteca local vazia. A sincronização continua separada dos metadados da ficha.
  - O enriquecimento de inventário de capítulos em background fica limitado a uma solicitação simultânea; trabalhos interativos continuam com prioridade sobre a fila especulativa. O overlay de completude nos cards não compete com a primeira fanout de busca.
  - Foi introduzido `loadLibraryFolders()`, com cache/singleflight separado do carregamento completo da biblioteca. O menu Add to Library deixa de chamar `loadLibrary(true)` só para conhecer as pastas.
  - O Popular começa a publicar resultados em grupos de quatro fontes, sem esperar que todas as fontes terminem.
  - Testes para predicado de resultados, debounce e limite de concorrência do inventário.
  - Desktop Validation #360 / run `50512682992`: **success**.

- `efc13f27932e26acfe3f66c4b813186875868cab` — `perf(search): reduce initial rails and stream popular results`.
  - A renderização inicial de cada faixa da busca global foi reduzida de 12 para 6 cards por fonte; a expansão por rolagem continua disponível e snapshots já expandidos são preservados.
  - O Popular publica uma primeira fatia equilibrada de até quatro resultados por fonte assim que os grupos concluem, e depois incorpora as listas completas.
  - Testes de limite e expansão dos cards.
  - Desktop Validation #361 / run `50513009622`: **success**.

- `4be779ead1af44901cf68a44eceda6ee34f868cc` — `fix(search): preserve card clicks in draggable source rails`.
  - O pointer capture do rail horizontal passou a ser feito no card `.srchCard`, em vez do contêiner pai. Isso evita redirecionar o pointerup/click para o rail e bloquear o evento de abertura do card, mantendo o arraste horizontal e a supressão de clique após arrastar.
  - Desktop Validation #362 / run `50513303061`: **success**.

- `fd06d3c6394aa34ff1668cf9fcddc54cee1972cf` — `perf(series): resolve complete detail data in one request`.
  - Foi adicionado `resolveMediaEntry(extensionId, sourceEntryId)`, que pede de uma vez os dados da ficha de detalhe a partir da resolução da origem, com `syncChapters: false`.
  - Para obras ainda não confirmadas na biblioteca, `loadSeriesMetadata` tenta a resolução completa em uma ida GraphQL, evitando a sequência anterior `mangaInfo()` e depois `libraryEntry()`. Se a fonte não resolver ou o servidor antigo não reconhecer os campos opcionais, há fallback para a mídia persistida e para a consulta sem o campo `sources`.
  - Capítulos continuam sendo carregados separadamente, para a página de detalhe não depender da consulta de inventário remoto antes de mostrar metadados.
  - Desktop Validation #363 / run `50513657201`: **success**.

- `2070ff47dbe55b0a809e30ab62dfbfbbd916346e` — `fix(series): align add and migrate actions`.
  - Os botões Add to Library e Migrate agora compartilham proporção flexível, escala tipográfica e espaçamento, eliminando a diferença visual relatada.
  - Desktop Validation #364 / run `50513768046`: **success**.

- `0286dd52b0bd90d77e9c2ccc1a8db044bc59f578` — `perf(tags): pause speculative cache work during active searches`.
  - Foi introduzido `activityGate`, que pausa tarefas secundárias sem cancelar filas ou descartar cache já coletado.
  - A busca por tags sinaliza atividade; coleta de Popular e enriquecimento de gêneros aguardam até a busca terminar e retomam depois. Testes cobrem pausa, retomada e cancelamento.
  - Desktop Validation #365 / run `50514161641`: **success**.

- `67cc5e4b48856962d256b7ffa119c6e8e9da242f` — `feat(library): favorite a folder and open it by default`.
  - A estrela nas Configurações → Pastas permite marcar/desmarcar a pasta favorita, reutilizando `defaultLibraryCategoryId` já existente.
  - Ao entrar na Biblioteca, a pasta favorita é selecionada automaticamente se ainda existir; referências a pastas removidas são descartadas por uma função testada. A seleção padrão já existente no primeiro carregamento também foi mantida.
  - Desktop Validation #366 / run `50514467896`: **success**.

- `3179606330c51712bd283aeac8d2762afa66ddaf` — `perf(search): pause background cache during interactive browsing`.
  - A mesma prioridade de atividade foi estendida à pesquisa global, restauração da pesquisa, paginação, navegação/browse por fonte e carregamento dos filtros de fonte.
  - A primeira tentativa falhou em Desktop Validation #367 / run `50514753598` por ausência da propriedade `onSearchActivity` na interface/desestruturação de `KeywordTab`; nenhum teste ou build foi aprovado por essa execução. O erro foi corrigido no commit seguinte, não ocultado.
- `b146de076f7359023548d9b4a9dc3eb99484601a` — `fix(search): pass activity gate into keyword search`.
  - A propriedade `onSearchActivity` foi declarada e desestruturada em `KeywordTab`.
  - Desktop Validation #368 / run `50514952347`: **success**.

- `ecaddf69a89782c872f2c197486ca79e1218d6fe` — `fix(library): ignore stale folder loads after server reset`.
  - A consulta isolada das pastas recebe uma geração de requisição; se um reset/troca de servidor acontecer antes de a resposta terminar, o resultado antigo não pode reintroduzir as pastas do servidor anterior.
  - Desktop Validation #369 / run `50515320440`: **success**.

### Tsunagu — correção do Cloudflare

- `c33ad310f993ace4736a485aee9cf612c3ac7946` — `fix(cloudflare): preserve POST requests and detect legacy challenges`.
  - O interceptor agora reconhece desafios Cloudflare 403/503 pelo cabeçalho de servidor, mesmo quando `cf-mitigated` ou marcadores antigos no corpo não aparecem.
  - Quando a requisição original é POST, o corpo é transmitido ao FlareSolverr usando o comando `request.post` e o campo `postData`, em vez de ser descartado e substituído por GET.
  - Foram adicionados testes para o desafio sem marcador explícito e transmissão de corpo POST.

- `e8143d9d8a37c5c03720b6a64aa6db3bfd86154f` — `fix(cloudflare): avoid replaying resolved POST requests`.
  - A requisição POST é executada pelo próprio FlareSolverr e sua resposta é devolvida diretamente. O Tsunagu não repete a mesma operação POST ao servidor de origem, evitando duplicar pesquisas/ações.
  - Teste confirma que o servidor de origem recebeu apenas uma execução.

- `01d5069785824b2af896880172a81ac19700c569` — `fix(cloudflare): use request URL in solved POST flow`.
  - Corrige referências remanescentes ao antigo argumento `targetUrl` após a mudança para receber o objeto `Request`, e usa a URL original no resultado/log.
  - Push CI #298 / run `50513718920` e PR CI #299 / run `50513722948`: **success** integral em backend, cross-compile e sandbox/Gradle.
  - As execuções #294–#297 correspondem a commits intermediários incompletos do mesmo trabalho e falharam por erros de compilação já corrigidos no HEAD atual; não são o estado atual da branch.

### Auditoria de arquitetura e comparação com Suwayomi

- A investigação confirmou que o Tsunagu já usa DataLoaders para agrupar consultas de contagem de capítulos, leitura, progresso, pastas, fontes e outros campos. Não classificar o detalhe como N+1 sem evidência.
- O caminho de busca por extensão faz uma chamada paginada ao sandbox por página/fonte e grava os resultados daquela página por meio de `Titles().ForSources` em uma transação; não foi observado um `mangaInfo` sequencial por resultado no caminho comum de busca. O trabalho especulativo do frontend e a quantidade de cards renderizados eram alvos mais diretos nesta rodada.
- A sincronização fria dos capítulos no Tsunagu ainda consulta a extensão, recebe os resumos e executa `CreateChapter` (INSERT/UPSERT) individualmente para cada capítulo dentro de uma transação, depois remove registros obsoletos e marca a sincronização. Esse loop é um candidato de otimização futuro; não foi alterado nesta rodada porque a mudança precisa preservar external ID, scanlator, source order, datas, progresso, downloads, bookmarks e poda segura.
- A changelog oficial do Suwayomi descreve otimizações relevantes a avaliar em etapa própria: SQL/DataLoaders para capítulos, evitar contagens e buscas de primeiro/último quando GraphQL não solicita esses campos, índices adequados e limitar trabalho de atualização/arquivos. A inspiração deve ser aplicada aos esquemas/consultas reais do Tsunagu, não copiada cegamente. Referências consultadas: issue oficial de POST Cloudflare e changelog oficial do Suwayomi.
- A documentação do FlareSolverr confirma que `request.post` recebe `postData` como corpo `application/x-www-form-urlencoded`. A alteração atual cobre esse formato de POST; não presumir suporte automático a todo formato de corpo binário/JSON sem confirmar o contrato do serviço e testar uma fonte concreta.

### Estado dos testes, branches e distribuição

- Moku HEAD de código: `ecaddf69a89782c872f2c197486ca79e1218d6fe`; 451 commits à frente / 0 atrás de `main`, incluindo o commit documental atual. Desktop Validation #369 / run `50515320440`: **success**. Os commits #360–#366 e #368–#369 passaram; #367 falhou por uma tipagem ausente e foi corrigido/testado em #368.
- Tsunagu HEAD de código: `01d5069785824b2af896880172a81ac19700c569`; 302 commits à frente / 0 atrás de `main`, incluindo o commit documental atual. Push #298 e PR #299 passaram integralmente.
- O commit #369 foi a última alteração verificada no Moku. O commit #299 é o último código verificado no Tsunagu.
- Nenhum instalador foi gerado nesta rodada. O Moku Test #19 anterior não inclui as mudanças atuais de pesquisa, detalhes, capítulos, pasta favorita ou Cloudflare POST; não o usar como evidência para validar esta rodada.
- A próxima build integrada deliberada deve atualizar o pin do workflow Windows para o Tsunagu validado `01d5069785824b2af896880172a81ac19700c569`, compilar backend e sandbox do fork correspondente e incluir todas as alterações de frontend acumuladas. Não alterar o workflow nem disparar instalador para pequenas alterações isoladas.
- O teste funcional do novo Setup deve ser feito exclusivamente no ambiente Moku Test isolado: (1) filtro “apenas resultados” com fontes em loading, vazias, válidas e com erro; (2) clicar em resultados da pesquisa global e abrir ficha/leitor; (3) capítulos na prévia e na página completa, primeiro carregamento frio e cache aquecido; (4) pesquisa por tags, pesquisa global, busca por fonte e Popular, verificando publicação progressiva e ausência de trabalho auxiliar competindo; (5) Add to Library e abertura do seletor de pastas; (6) busca numa fonte que use POST e esteja atrás de Cloudflare; (7) pasta favorita ao reentrar na Biblioteca; (8) exportar métricas JSON/Backend Log para comparar tempos reais.
- Para uma medição útil de CPU/RAM, capturar o estado após inicialização estabilizar e durante cada fluxo, separando pesquisa fria de pesquisa com cache aquecido. Não declarar “instantâneo” ou uma redução de consumo sem os relatórios e um teste real de Windows.
- Caso a lista de capítulos ainda demore no cache frio, a próxima investigação deve separar tempo do sandbox/extensão, tempo de gravação SQLite e tempo de leitura GraphQL. Depois disso avaliar batching dos UPSERTs com testes de round-trip e preservação de dados.
- Nenhuma funcionalidade foi removida. As tarefas de cache e enriquecimento continuam existindo, mas agora aguardam quando a busca interativa está ativa. Nenhum dado original do Suwayomi foi importado, acessado, modificado ou sobrescrito. Nenhum commit em `main`, upstream ou repositório original.

### Continuidade

- Antes de iniciar a próxima etapa de backend, usar os tempos reais de Windows para escolher entre otimizar a sincronização fria de capítulos e outras consultas de detalhe.
- Manter Moku e Tsunagu separados, as duas cópias do contexto byte a byte idênticas e todos os commits exclusivamente em `work/windows-desktop`.
- Não gerar instalador até que o lote funcional esteja consolidado; o objetivo é uma única build integrada para o reteste, não uma sequência de instaladores por ajuste pequeno.

## 47. Adoção de padrões de desempenho do Suwayomi — busca, DataLoaders e sincronização de capítulos (19/12/2026)

### Referência de arquitetura

- A revisão do Suwayomi confirmou dois padrões relevantes: (1) o servidor agrupa capítulos e progresso de várias obras por DataLoaders/SQL; (2) a interface de pesquisa apresenta os dados do próprio resultado, sem abrir uma consulta completa de detalhes/inventário para cada card visível.
- O Moku já possui virtualização própria na lista de capítulos, com janela visível e overscan. Não reescrever essa parte apenas para copiar o componente Virtuoso; a oportunidade principal estava no trabalho remoto disparado antes de o usuário abrir a obra.
- O Tsunagu já possuía DataLoaders para \`Media.sources\`, contagem de capítulos e \`Chapter.readingProgress\`. Esta rodada passou a selecionar e aproveitar esses campos no frontend em vez de duplicar consultas por título.

### Moku — estatísticas de capítulos na própria pesquisa

- Commit inicial \`299d5f4dad25048d93107bf61268dcd143af0d68\` — \`perf(search): load chapter counts through batched source stats\`. A primeira validação #372 / run \`50521219974\` falhou por desencontro de Props: KeywordTab já passava \`chapterCount\`, mas o componente ainda não declarava essa propriedade. Não considerar aprovado isoladamente.
- Correção \`36a36cd0eb31f2b3ae0bb7881abe3162544a0757\`: ChapterCompleteness passou a aceitar \`chapterCount\`; Desktop Validation #373 / run \`50521367411\`: **success**.
- O \`SearchResult\` agora pode receber \`sources { extensionId externalId chapterCount chaptersSyncedAt }\` na mesma consulta de Search/Popular/Latest/local search. O resolver \`Media.sources\` usa o DataLoader já existente, agrupando as relações por página de resultados.
- \`toBrowseManga\` só confia no número da mesma origem pesquisada (extensionId + externalId) e somente quando \`chaptersSyncedAt\` está preenchido. Zero sem timestamp continua sendo “inventário não sincronizado”, não uma contagem real.
- Os cards mostram a contagem local imediatamente. O inventário completo e a análise de capítulos faltantes só começam depois de 450 ms de hover deliberado ou foco pelo teclado; passar o mouse rapidamente por uma faixa não dispara requisição. O consumer aborta ao desmontar o card e a fila de inventário mantém prioridade para trabalho interativo.
- Há fallback de GraphQL para servidores Tsunagu antigos que não reconhecem \`Media.sources\`; nesses servidores o frontend conserva o comportamento anterior, sem bloquear a pesquisa.

### Moku — uma ida GraphQL para capítulos e progresso

- Commit \`89b4521d20a001663fbd6447cf9840c2a8f0edc5\` — \`perf(series): load chapter reading progress in one GraphQL request\`. Desktop Validation #374 / run \`50521660620\`: **success**.
- As consultas \`chapters(mediaId)\` e \`syncChapters(mediaId)\` agora também selecionam \`Chapter.readingProgress\`.
- \`Chapter.readingProgress\` usa o DataLoader \`ProgressByChapter\` do Tsunagu. O Moku extrai esses objetos para o formato de progresso já usado pelo leitor; a consulta separada \`readingProgress(mediaId)\` deixa de ser necessária no caminho de abertura da obra.
- O comportamento de leitura inacabada, concluída e posição de página é preservado. Foi adicionado helper puro e testes para ordem, registros nulos, andamento e conclusão.
- A consulta separada de resume point continua existindo porque contém a posição exata da página e o offset de leitura; não foi removida nem aproximada.

### Moku — usar \`chaptersSyncedAt\` como autoridade do cache

- Commit \`8ab04db0bc33ebe95674da4cd562be0fce4ab7a0\` — \`perf(chapters): use source sync metadata to avoid redundant requests\`. Desktop Validation #375 / run \`50522118637\`: **success**.
- A ficha procura o timestamp da fonte ativa pela identidade exata (extensionId + externalId). A fonte ativa é importante porque a lista de capítulos pertence à origem ativa, não necessariamente à fonte pela qual o usuário navegou até a ficha.
- Se o timestamp é conhecido e preenchido, o inventário já foi sincronizado: reutiliza o estado local mesmo se a contagem for zero. Isso evita repetir sync indefinidamente em fontes que legitimamente não têm capítulos.
- Se o timestamp é explicitamente \`null\`, a fonte é conhecida como não sincronizada e o Moku vai direto a \`syncChapters\`, evitando primeiro consultar uma lista local que sabemos que falta. Se o sync falhar, a cópia local ainda é consultada e preservada.
- Se o servidor não fornece \`sources\`/timestamp, o Moku mantém a estratégia compatível antiga baseada na quantidade local; servidores antigos continuam suportados.
- O teste da regra cobre timestamp sincronizado, null explícito, campo ausente, lista não vazia e sync forçado.

### Tsunagu — UPSERT de capítulos em lotes

- Commit \`a1c76a6f5460bef4740971953927964069418a2b\` — \`perf(sync): batch chapter upserts within source transactions\`.
- A sincronização anterior executava um \`CreateChapter\` SQL por capítulo. A nova função \`upsertChapterSummaries\` envia até 80 linhas por statement multi-row (8 parâmetros por capítulo, 640 parâmetros por statement), mantendo todos os lotes dentro da mesma transação.
- O \`ON CONFLICT(source_id, external_id)\` atualiza apenas title, number, uploaded_at, source_order e scanlator, exatamente os campos que o UPSERT antigo atualizava. IDs existentes e \`first_seen_at\` não são substituídos; progresso, bookmarks, downloads, páginas e conteúdo relacionado continuam ligados ao mesmo ID.
- Depois dos lotes, o código lê a fonte uma única vez e reconstrói a lista \`after\` na ordem da resposta remota usando os external IDs. Só essa lista atual é passada para \`pruneStaleChapters\`, para que capítulos antigos ainda presentes no banco não sejam confundidos com resultados novos.
- O teste \`chapter_batch_test.go\` grava 205 capítulos em múltiplos lotes, confirma a contagem final, estabilidade do ID existente, atualização dos metadados, bookmark e progresso de leitura.
- Push CI #302 (run 50522545374) e PR CI #303 (run 50522549943): success completo nos dois workflows, incluindo backend build/vet/test, cross-compile dos seis alvos (Windows/macOS/Linux × amd64/arm64) e sandbox/Gradle. A otimização de UPSERT em lote está aprovada pelo CI.

### Estado atual e próxima etapa

- Moku código HEAD \`8ab04db0bc33ebe95674da4cd562be0fce4ab7a0\`, 456 commits à frente / 0 atrás de \`main\`. Checks #373, #374 e #375: **success**.
- Tsunagu código HEAD a1c76a6f5460bef4740971953927964069418a2b, 304 commits à frente / 0 atrás de main. Checks #302/#303: success completo em backend, vet/test, cross-compile e sandbox.
- Nenhum pin Windows foi alterado e nenhum Setup foi gerado. A próxima build integrada deliberada pode apontar para Tsunagu a1c76a6f5460bef4740971953927964069418a2b, agora validado por #302 e #303, agrupando esta otimização com a rodada Moku.
- A CI mede correção e compilação, não o ganho real de CPU/RAM. A próxima validação manual isolada no Windows deve comparar pesquisa fria/quente, abertura de detalhe, inventário sincronizado e não sincronizado, e sincronização inicial de uma obra com centenas de capítulos. Capturar \`Settings → Performance → Copy JSON\` e Backend Log para separar consulta remota, gravação SQLite e renderização.
- Não remover funcionalidades de tags, cache, busca ou inventário. A análise completa de capítulos faltantes permanece disponível sob interação deliberada; os dados de capítulos e progresso continuam completos.
- Nenhum dado da instalação original do Suwayomi foi acessado, importado, modificado ou sobrescrito. Nenhum commit foi feito em \`main\`, upstream ou repositórios originais. Os dois arquivos de contexto devem continuar byte a byte idênticos.


## 48. Reduzir trabalho automático em background para priorizar responsividade (19/12/2026)

### Auditoria e decisão

- O relato atualizado do usuário reforça a prioridade máxima: baixo consumo e resposta rápida também quando o aplicativo está parado na Biblioteca, sem sacrificar migração, pesquisa, capítulos disponíveis/ausentes ou leitura.
- A Biblioteca Moku já mantém o conjunto completo carregado e virtualiza os cards/linhas montados na tela; capas fora da janela usam carregamento lazy. Não foi identificado um timer de atualização contínua da Biblioteca que explique, por si só, CPU alta em idle.
- Foi confirmado um trabalho automático não essencial no Tsunagu: `config.Defaults()` definia `MetadataBackfill: true`; no startup, `server.go` chamava `metadataMgr.EnrichLibrary(life)`. Esse worker procura metadados/capas e tenta associações externas para obras ainda não vinculadas, além de completar nomes e tags. Ele pode continuar consumindo rede, SQLite e CPU depois que a tela já está utilizável.
- A decisão é desativar esse enriquecimento em novas configurações por padrão. Uma opção explicitamente salva `metadata_backfill = true` continua habilitando o recurso; não sobrescrever configurações explícitas do usuário. A mudança não remove o recurso, não toca em capítulos, fontes, biblioteca importada nem dados do Suwayomi.

### Tsunagu — implementação

- Commit `456c5737722faa649c9c61f74de97dae50da4bcd` — `perf(config): disable automatic metadata backfill by default`: altera somente o default de `MetadataBackfill` para false.
- Commit `df46752ea50173a37ffc3dcc38278814cf5a6856` — `test(config): preserve explicit metadata backfill opt-in`: adiciona teste que verifica default desligado e preservação do opt-in via `metadata_backfill = true` no TOML.
- GitHub Actions do commit `df46752ea50173a37ffc3dcc38278814cf5a6856`: CI push #314 / run `50532856393` foi localizado em estado **queued** na última consulta. Não declarar a mudança aprovada até conferir o resultado terminal e seus jobs.

### Limites da conclusão

- O worker de metadados é um candidato real de trabalho desnecessário no repouso, mas não está demonstrado que seja a única causa do alto uso de CPU/RAM observado pelo usuário. É necessária medição em Windows para separar consumo do WebView, backend Go, JVM/sandbox, extensões e cache/imagens.
- Configurações já gravadas explicitamente com `metadata_backfill = true` continuam ativas por escolha/configuração prévia; o código não altera o arquivo de configuração do usuário. Configurações sem essa chave passam a herdar o novo default desligado.
- Nenhum instalador foi gerado. Nenhuma base ou conteúdo original do Suwayomi foi acessado, modificado, importado ou sobrescrito. Nenhuma alteração em `main`, upstream ou repositórios originais.

### Próxima tarefa

- Conferir o resultado completo do Actions #314 (build/vet/test, cross-compile e sandbox, conforme jobs do workflow). Se passar, seguir com auditoria focada dos trabalhos automáticos restantes durante idle e medir o consumo do Windows com a instalação isolada já existente; não gerar Setup por esta mudança pequena.
- A próxima validação funcional integrada deve conferir a configuração efetiva `metadata_backfill`, além de pesquisa global/por fonte, primeira abertura e reabertura de obra, inventário de capítulos sincronizado/não sincronizado, leitor e migração. O teste de capítulos faltantes deve preservar a distinção entre dados incompletos e zero real.
- Manter o foco em remover trabalho redundante comprovado, não adicionar recursos de diagnóstico ou funcionalidades que o usuário não pediu. As duas cópias deste documento devem permanecer byte a byte idênticas.


## 49. Adição à Biblioteca com pasta obrigatória e revisão de desempenho em idle (19/12/2026)

### Moku — pasta obrigatória implementada

- Commit de código: \`dc22b8c2377108967fcff9f9ce649c69b4ccf948\` — \`fix(library): require a folder when adding a title\`.
- Foi criado \`src/lib/components/shared/manga/LibraryFolderPicker.svelte\`. Os dois pontos de entrada — botão da página de detalhes (\`SeriesDetail.svelte\`) e botão da prévia (\`MediaPreview.svelte\`) — agora abrem o seletor sempre que a obra ainda não está na Biblioteca. Não há mais adição direta sem pasta nesses fluxos.
- Escolher uma pasta existente usa \`setInFolder(mediaId, folderId, true)\`, operação já existente que associa a obra à pasta e a inclui na Biblioteca. Se não houver pasta, a pessoa pode criar uma e a obra é adicionada nela. A criação de pasta e a associação reutilizam as funções existentes do estado da Biblioteca/Tsunagu.
- Remover da Biblioteca mantém o fluxo anterior, incluindo confirmação quando a obra pertence a pastas. O seletor suporta carregamento/erro/repetição, Escape, foco e bloqueio de ações durante a gravação.
- Moku Desktop Validation #384 (run \`50532767201\`), no commit \`dc22b8c\`: **success**. Passaram diagnóstico Svelte/TypeScript, verificação de traduções, testes unitários e build de produção do frontend.
- A validação funcional no Windows ainda é necessária: adicionar pela página de detalhes, adicionar pela prévia, criar a primeira pasta, escolher uma pasta existente e remover da Biblioteca.

### Revisão de desempenho — conclusões verificadas

- A Biblioteca do Moku mantém o conjunto completo de obras e virtualiza os elementos montados no DOM; a lista de capítulos também usa janela virtualizada. Não foi encontrado um limite arbitrário que descarte as obras depois de quatro/cinco resultados. O objetivo de carregamento progressivo não requer truncar a coleção.
- Os caches do leitor e do inventário de capítulos já têm limites/LRU registrados nas seções anteriores. A comparação com o Suwayomi confirma que o Tsunagu já possui índices para ordenação/listagem de capítulos (\`0016\`, \`0017\`, \`0026\`), leitura/conclusão (\`0017\`), capítulos sem número (\`0029\`) e relações de exclusão (\`0031\`). Não foi acrescentado índice redundante sem medição/EXPLAIN.
- Uma fonte importante de consumo em repouso foi removida do caminho normal: Moku passa \`MOKU_AUTO_FLARESOLVERR=1\`; o Tsunagu não inicia/instala o navegador gerenciado no startup. O supervisor só é criado quando uma requisição real encontra um desafio Cloudflare; após a última requisição, o FlareSolverr gerenciado é encerrado depois de dois minutos ocioso. O teste \`TestManagedSupervisorRestartsExitedProcess\` cobre inicialização sob demanda, recuperação de processo e permanência desligado após o timeout. Tsunagu CI #310/#311, nos commits de FlareSolverr anteriores, passou em backend, cross-compile e sandbox.
- O padrão \`MetadataBackfill\` foi alterado para desligado por padrão nos commits Tsunagu \`456c5737722faa649c9c61f74de97dae50da4bcd\` e \`df46752ea50173a37ffc3dcc38278814cf5a6856\`. O teste \`TestMetadataBackfillDefaultsOffAndCanBeEnabled\` verifica o default desligado e preserva \`metadata_backfill = true\` quando explicitamente configurado. Configurações existentes com valor explícito não são reescritas pelo código.
- Nos arquivos auditados, a automação aguarda dois minutos após o startup e depois verifica tarefas a cada dez minutos; a limpeza de cache ocorre a cada minuto, removendo somente entradas expiradas do LRU; tracker e backup usam intervalos em horas. O polling do downloader em idle é de baixa frequência e corresponde ao upstream Moku. Não há evidência de um loop agressivo contínuo na Biblioteca.
- Ainda não existe medição real do consumo de CPU/RAM no Windows nesta etapa. O navegador gerenciado em idle e o backfill automático eram trabalhos evitáveis; a redução efetiva deve ser confirmada no PC, especialmente se a configuração existente mantiver \`metadata_backfill = true\`.

### Próximo alvo de otimização — abertura de obras com tracker

- Foi identificado um caminho que pode fazer trabalho duplicado em obras com AniList/MAL vinculado: \`SeriesDetail.open()\` inicia \`seriesState.loadChapters()\` e, em paralelo, \`pullTracker()\`; o resolver Tsunagu \`PullTracker\` executa \`SyncMediaProgress\` remotamente, e depois a interface força \`seriesState.loadChapters(id, true)\` para refletir o progresso atualizado.
- Isso pode provocar uma segunda consulta GraphQL/leitura do inventário após a primeira carga. Não foi removido: a sincronização remota mantém o progresso de leitura correto. Próxima otimização deve medir a frequência/custo e avaliar atualizar apenas o progresso local a partir do retorno do tracker, sem atrasar a primeira exibição dos capítulos nem perder progresso.
- Continuam prioritários: busca global rápida, contagem de capítulos disponíveis, identificação correta de lacunas (diferenciar zero real de inventário não sincronizado), abertura rápida do detalhe/leitor e migração. A migração ainda precisa de teste funcional completo no Windows.

### Estado dos branches, CI e segurança dos dados

- Moku \`work/windows-desktop\`: código funcional em \`dc22b8c2377108967fcff9f9ce649c69b4ccf948\`; o HEAD consultado antes desta sincronização documental era \`77a27ea2914b17a8aea2f35988f9b827a8698c00\` (docs-only após o commit funcional). Actions #384: **success**.
- Tsunagu \`work/windows-desktop\`: código funcional inclui \`c7d0e8d1cd1cf6817ea8c5f40f326163d9ac022a\` (FlareSolverr sob demanda) e \`df46752ea50173a37ffc3dcc38278814cf5a6856\` (default/teste do backfill). O HEAD consultado antes desta sincronização documental era \`e60d8ab5180d73623561ba4fbe654edda27a0716\` (docs-only após esses commits).
- Na última consulta, os workflows de PR #314 (run \`50532856393\`, head \`df46752\`) e #315 (run \`50532910875\`, head \`e60d8ab\`) estavam **in progress**; os jobs de sandbox já haviam passado, mas ainda faltava conclusão do backend/cross-compile. Não marcar como aprovados até o estado terminal.
- Nenhum instalador foi gerado. Nenhuma base, backup ou arquivo original do Suwayomi foi acessado, importado, modificado ou sobrescrito. Nenhuma alteração foi feita em \`main\`, upstream ou repositórios originais. Este documento deve permanecer byte a byte idêntico nos dois forks.

### Próxima tarefa

- Conferir o resultado terminal dos Actions #314/#315 e atualizar este estado se necessário.
- Fazer a validação manual do seletor obrigatório de pasta e medir CPU/RAM no Windows com Moku parado na Biblioteca, sem downloads e sem abrir leitor. Capturar o JSON de Performance e Backend Log para separar WebView, processo Go, JVM/sandbox, extensões e cache.
- Medir abertura de uma obra com e sem tracker vinculado; confirmar se a segunda carga dos capítulos é necessária e otimizar sem atrasar a primeira lista nem alterar progresso.
- Validar migração, pesquisa global e lacunas de capítulos com inventário sincronizado e não sincronizado. Manter as duas cópias de \`PROJECT_CONTEXT.md\` byte a byte idênticas.


## 50. Reduzir a permanência do sandbox JVM após inatividade (19/12/2026)

### Diagnóstico e alteração

- A auditoria do ciclo de vida confirmou que o sandbox JVM é supervisionado por `SupervisedClient`. Cada `Ensure`/uso atualiza `lastAccess`; trabalhos longos usam `Hold()`, impedindo que o reaper encerre o processo enquanto estão ativos.
- O padrão anterior era `idle_timeout_minutes = 15`. Quando o usuário permanece na Biblioteca sem fazer chamadas que precisem de extensões, a JVM pode continuar residente por esse período, mesmo que a interface não precise dela.
- Tsunagu agora usa **5 minutos** como padrão. A alteração não encerra operações protegidas por `Hold()`; mantém o sandbox aquecido enquanto é realmente utilizado e permite inicialização sob demanda quando necessário depois do período ocioso.
- A cadência do reaper permanece proporcional ao timeout (um quarto do intervalo, com mínimo de cinco segundos). Com o padrão de cinco minutos, a verificação ocorre a cada 75 segundos; portanto o encerramento real pode ocorrer até cerca de 75 segundos depois de completar o prazo de inatividade.

### Tsunagu — commits e testes

- `1970cb2207c4ea997f87ac45d1937cfc0a1918e5` — `perf(sandbox): shorten default idle shutdown window`: `IdleTimeoutMin` passa de 15 para 5.
- `3a0c5cf071e571d6b70218e7b3036b4c71f2a42a` — `docs(config): state default sandbox idle timeout`: a descrição da opção indica o padrão de cinco minutos.
- `68a52db6da8c3fb3e3c6f03466e1ad2ce4a69397` — adiciona `TestSandboxIdleTimeoutDefaultsToFiveMinutesAndPreservesExplicitValue`.
- `baeaca35a32c527d73fad9dba270318c66137a6f` — corrige a string TOML do fixture de teste para usar newline real. O teste verifica que `Defaults().IdleTimeoutMin == 5` e que `idle_timeout_minutes = 15` definido explicitamente no TOML continua sendo 15.
- O carregamento de configuração também respeita valores previamente salvos no banco quando não há override ativo no arquivo; o novo default só é aplicado quando o usuário não escolheu um valor explícito. Nenhuma configuração existente é reescrita para forçar cinco minutos.
- CI push #321 / run `50533621549`, no HEAD `baeaca35a32c527d73fad9dba270318c66137a6f`: backend e sandbox estavam **in progress** na última consulta. Não marcar como aprovado antes do resultado final.

### Limites e comportamento esperado

- Benefício esperado: liberar mais cedo a memória/processo da JVM quando o usuário deixa de usar extensões. Isso não prova uma redução medida de CPU/RAM no Windows; ainda é necessário medir o processo Moku/WebView, backend Go, JVM e extensões numa sessão real.
- Consequência: a primeira operação que precisar de uma extensão depois de cinco minutos sem uso pode pagar novamente o custo de inicialização do sandbox. O leitor e as consultas locais de capítulos continuam funcionando sem uma chamada remota quando o inventário está sincronizado.
- A validação automatizada da mudança precisa confirmar build/testes do backend e sandbox. A validação funcional posterior deve abrir pesquisa/fonte logo após inicialização, deixar a Biblioteca parada por mais de cinco minutos, confirmar que o sandbox encerra sem erro e depois repetir a busca para confirmar o respawn sem perder extensões/configuração.
- Nenhum instalador foi gerado. Nenhum dado original do Suwayomi foi acessado, importado, alterado ou sobrescrito. Nenhuma alteração em `main`, upstream ou repositórios originais.

### Continuidade imediata

- Conferir o resultado terminal do CI #321 e os detalhes de jobs backend/sandbox.
- Manter o backfill de metadados desligado por padrão e o timeout do sandbox em cinco minutos como padrões; valores explicitamente configurados pelo usuário continuam sendo respeitados.
- Próximo alvo de código: medir o caminho de abertura de obras com tracker, pois a sincronização de tracker pode causar uma segunda leitura de capítulos. Não remover a sincronização de progresso; avaliar atualizar o estado local diretamente sem bloquear a primeira publicação dos capítulos.
- Prioridade permanente: performance em repouso, abertura rápida de obras e capítulos, pesquisa fiel ao Suwayomi, contagem/lacunas corretas e migração segura. Medir antes de atribuir ganho numérico.


## 51. Fazer o downloader dormir quando a fila está vazia (19/12/2026)

### Feedback e diagnóstico

- O usuário informou que praticamente não usa downloads e não sabe se pretende usá-los. Portanto, a fila de downloads não deve executar trabalho periódico sem necessidade; manter o recurso disponível, mas evitar consumo recorrente em repouso.
- Antes da alteração, o Tsunagu iniciava dois workers, cada um com `time.NewTicker(30 * time.Second)`. Com a fila vazia, cada worker executava `ClaimNextQueuedDownload` novamente a cada 30 segundos: até quatro consultas SQL vazias por minuto, mesmo sem download ativo.
- Todos os produtores de fila identificados já notificam o gerenciador: a mutação GraphQL de enfileiramento e a de retry chamam `Dm.Wake()`; a automação de download antecipado chama `dm.Wake()` depois de inserir os capítulos. Ao iniciar, o backend executa `RequeueOrphanedDownloads` antes de subir os workers; o primeiro ciclo de cada worker encontra essas tarefas. `Resume()` também chama `Wake()`, e cada tarefa reivindicada acorda o worker irmão.
- Com esses caminhos confirmados, o ticker de 30 segundos não era necessário para o fluxo normal e podia ser removido sem desabilitar downloads.

### Tsunagu — implementação

- Commit `6cbbdf0b300e1ca781f480a445f0200829fe9480` — `perf(download): park idle workers until queue wake`: remove `pollInterval` e o ticker. Depois da checagem inicial, cada worker fica bloqueado aguardando `Wake()` ou encerramento; ao receber sinal, consulta a fila imediatamente. O recurso continua ativo quando solicitado ou quando a automação cria tarefas.
- Commit `92ac1c2a1717d576a3749a43a0bab977861b8103` — `test(download): verify idle workers wait for queue wake`: adiciona `TestIdleWorkersWaitForWake`, com banco SQLite de teste e contador das consultas. O teste valida as verificações iniciais dos dois workers, ausência de novas consultas em repouso e retomada após `Wake()`.
- CI: run #324 (`50534119653`, alteração do worker), #326 (`50534138981`, commit do teste) e #327 (`50534143352`, PR) estavam em execução na última consulta. Não considerar aprovados até conclusão terminal.
- CI anterior da configuração de timeout do sandbox: run #321 (`50533621549`) estava com sandbox **success** e backend em cross-compile; aguardava conclusão do backend. Moku #387 (`50533760578`) concluiu **success**.

### Limites e efeitos esperados

- Resultado confirmado pelo código: deixam de existir consultas periódicas à fila quando ela está vazia. Isso elimina até quatro consultas SQL vazias por minuto no estado ocioso dos dois workers.
- Isso não deve ser descrito como grande redução de CPU/RAM, nem como medição de performance do Windows. É uma remoção pequena, mas contínua, de trabalho desnecessário; a medição real no PC continua pendente.
- O comportamento de enfileirar manualmente, repetir, pausar/retomar, download antecipado, recuperação de tarefas interrompidas e concorrência dos dois workers permanece. Não foi removida a funcionalidade de download.
- Nenhum instalador foi gerado. Nenhum dado da instalação original do Suwayomi foi acessado, importado, modificado ou sobrescrito. Nenhuma alteração em `main`, upstream ou repositórios originais.

### Próxima prioridade

- Conferir os resultados finais dos runs #321, #324, #326 e #327; corrigir qualquer falha antes de considerar a alteração concluída.
- Prosseguir com a investigação da abertura de obras vinculadas a tracker, verificando a possível segunda consulta de capítulos sem atrasar a primeira publicação nem perder sincronização do progresso.
- Manter foco em CPU/RAM baixos em repouso e em consultas locais rápidas. Não investir em novos recursos de download enquanto não houver necessidade; preservar suporte existente sem polling periódico.


## 52. Otimização da abertura com tracker e fila de downloads orientada a eventos (19/12/2026)

### Moku — evitar a segunda leitura de capítulos quando ela não muda a interface

- Commit 42600e7df92d4a4336fb675f6669a0d11ab395a4 — perf(series): skip redundant tracker chapter reloads. A abertura continua iniciando a primeira carga da lista de capítulos e o PullTracker em paralelo. Depois da sincronização, a segunda consulta só é necessária quando existem capítulos numerados ainda não lidos dentro do maior lastChapterRead retornado pelos trackers.
- O helper trackerSyncNeedsChapterRefresh usa sourceChapterNumber > 0 && sourceChapterNumber <= syncedThrough && !read, espelhando o critério SQL do Tsunagu (MarkChaptersReadUpToNumber). Capítulos sem número original ou acima do watermark não provocam recarga.
- Foi adicionada uma salvaguarda de frescor: loadChapters agora retorna true quando realmente atualiza a lista a partir do backend e false em cache hit, falha ou cancelamento. Quando a primeira carga veio só do cache, a confirmação local antiga é mantida; assim não se esconde uma sincronização de capítulos que tenha ocorrido desde o preenchimento do cache.
- Commits de refinamento: 9d8b43c2d6bdf608b2d08a0e08956c2a52a90eaa (distinguir cache de consulta real) e 2428eadc07448c5613eb1f7f687628456cdebdf9 (corrigir tipo Promise<boolean> em pullTracker e manter imports organizados).
- Testes unitários cobrem lista já atualizada, capítulo não lido dentro do watermark, capítulo fora do watermark, capítulo sem número, múltiplos trackers, progresso fracionário e lista inicial vazia.
- Actions: #388 (run 50534151050) passou nos testes do helper; #390 (run 50534402863) falhou no diagnóstico Svelte/TypeScript porque pullTracker ainda declarava Promise<void> após a mudança do retorno. O tipo foi corrigido no commit 2428ead; #391 (run 50534621982, HEAD 2428ead) concluiu success, incluindo diagnóstico Svelte/TypeScript, verificações de tradução, testes unitários e build de produção.
- Esta otimização reduz a consulta extra em aberturas onde a primeira carga acabou de consultar o backend e o progresso já está refletido. Em cache hit, falha ou cancelamento, a consulta de confirmação permanece por segurança. Medição e validação funcional no Windows continuam pendentes.

### Tsunagu — workers de download aguardam notificações em vez de consultar a fila periodicamente

- Commit 6cbbdf0b300e1ca781f480a445f0200829fe9480 — perf(download): park idle workers until queue wake: remove o ticker de 30 segundos. Os dois workers consultam a fila no início, processam tarefas e depois bloqueiam em Wake() ou encerramento quando não há trabalho.
- Commit 92ac1c2a1717d576a3749a43a0bab977861b8103 — test(download): verify idle workers wait for queue wake: adiciona teste com SQLite e contador de consultas, verificando duas checagens iniciais, nenhuma nova consulta sem sinal e retomada após Wake().
- Os caminhos de criação identificados notificam o gerenciador: mutações GraphQL de enfileiramento e retry chamam Dm.Wake(); automação de pré-download chama dm.Wake(); Resume() também acorda os workers; após reivindicar uma tarefa, um worker acorda o irmão. Na inicialização, RequeueOrphanedDownloads recupera tarefas interrompidas antes de subir os workers.
- Resultado de código: em fila vazia, deixam de ocorrer até quatro consultas SQL vazias por minuto (dois workers, cada um consultando a cada 30 s). Isso elimina trabalho recorrente desnecessário, mas não é uma medição de queda significativa de CPU/RAM no Windows.
- Actions #324 (push do worker, 50534119653), #325 (PR do worker, 50534126418), #326 (push do teste, 50534138981), #327 (PR do teste, 50534143352) e #328 (PR da documentação anterior, 50534261442) concluíram success, incluindo backend/cross-compile e sandbox. #329 (PR da sincronização documental anterior, 50534846804) ainda estava in progress na consulta de 19/12/2026; backend e sandbox executavam.
- A configuração de timeout do sandbox também foi validada: default reduzido de 15 para 5 minutos; idle_timeout_minutes explicitamente configurado continua preservado. Runs #321 push (50533621549), #322 PR (50533625868) e #323 PR documental (50533772524) concluíram success. O teste original de valor explícito falhou nos runs #319/#320 por usar a sequência literal de escape em vez de um newline TOML real; o fixture foi corrigido no commit baeaca35a32c527d73fad9dba270318c66137a6f, e os runs #321/#322 passaram.
- MetadataBackfill segue desligado por padrão, com opt-in explícito preservado e teste aprovado nos runs #313/#314.

### Estado atual e próximas tarefas

- Moku work/windows-desktop: HEAD de código 2428eadc07448c5613eb1f7f687628456cdebdf9; HEAD documental anterior a esta revisão 7d815c3953d8556fb4045f55b0be9e39f56b153c. Actions #391 e #392 concluíram success; #393 (push documental, run 50534933434) estava in progress na última consulta, na etapa Production frontend build. Moku #384 (pasta obrigatória) e #385–#389 também passaram. O run #390 é falha histórica corrigida por #391.
- Tsunagu work/windows-desktop: HEAD de código 63fef9a11c08b909ff0effeb7cfadb5463b2e866; HEAD documental anterior a esta revisão 88e217bb4dc2de8e45e703a428641b373878df1f. Actions #321–#328 concluíram success. #329 (PR da documentação, run 50534846804) estava in progress na última consulta.
- As cópias PROJECT_CONTEXT.md devem continuar byte a byte idênticas; esta seção registra as duas alterações e seu estado atual.
- Próximos passos: conferir o resultado terminal de #324–#328; testar no Windows o seletor obrigatório de pasta, migração, busca global, lacunas e abertura de capítulos; medir CPU/RAM com a Biblioteca parada, sem downloads e sem leitor; avaliar o primeiro carregamento após 5 minutos de idle do sandbox; comparar aberturas com e sem tracker para confirmar a redução de consultas.
- A sincronização de tracker não foi removida nem adiada: progresso remoto continua sendo atualizado, e a primeira lista continua sendo solicitada sem aguardar o tracker. O estado de leitura é confirmado quando necessário.
- Nenhum instalador foi gerado. Nenhum dado original do Suwayomi foi acessado, importado, modificado ou sobrescrito. Nenhuma alteração em main, upstream ou repositórios originais.


## 53. Reduzir manutenção ociosa do Moku Sync sem atrasar atualizações remotas (19/12/2026)

### Diagnóstico

- O Moku Sync é iniciado mesmo sem dispositivos pareados. O runner usa dois segundos enquanto há pares conectados, mas redefine o timer para o intervalo `idle` quando `dialPeers()` não encontra pares. Portanto, o ciclo de dois segundos não ficava ativo continuamente no cenário sem pareamento.
- O valor anterior de `idle` era um minuto. A cada ciclo sem pares, `Capture`, `ProjectPending` e `dialPeers` faziam verificações locais no SQLite.
- Mais importante: o mesmo intervalo controlava a tentativa de reparar inventários de fontes sem capítulos. `ResolveMissing` pode resolver até 20 títulos por lote e chamar o sandbox/extensão para buscar detalhes e capítulos. Ele também encontra fontes ativas sem `chapters_synced_at` e sem linhas de capítulo. Esse mecanismo é necessário para recuperar títulos recebidos por sincronização, troca de fonte ou situações em que a extensão ficou indisponível; não deve ser simplesmente removido.

### Tsunagu — implementação

- Commit `fa5be0771c286cef9bbcee514ae9a97c3904102d` — `perf(sync): slow fallback source inventory repair`: separa o intervalo de reparo de inventários do intervalo do runner e passa a usar `missingResolveInterval = 10 * time.Minute`.
- Alterações remotas continuam acionando `remoteChanged`, que provoca reparo imediato. A primeira tentativa também continua ocorrendo no início do runner. Só o fallback periódico, quando não chega dado remoto novo, passa a aguardar dez minutos.
- Commit `11985d6823e7302cc202d4e7b0d320536629c18b` — `test(sync): cover source inventory repair cadence`: cobre a primeira execução, ausência de execução antes do prazo, execução ao completar dez minutos e execução imediata quando chegam alterações remotas.
- Commit `02718f4da204441fe69d9584f7544a295dbc5751` — `perf(sync): slow unpaired idle maintenance cadence`: o servidor passa `5 * time.Minute` como intervalo de repouso quando não há pares, em vez de um minuto. O pareamento e os sinais `Wake()` acordam o runner imediatamente; quando há pares, o ciclo de dois segundos continua inalterado.
- Efeito esperado: sem pares, as verificações locais do runner passam de uma vez por minuto para uma vez a cada cinco minutos; a busca automática de inventários ausentes passa de uma vez por minuto para até uma vez a cada dez minutos, além das execuções imediatas provocadas por alterações remotas.
- Trade-off preservado: se não há nenhum par conectado, alterações locais podem aguardar até cinco minutos para serem capturadas pelo runner; ao iniciar pareamento, `Wake()` executa a captura imediatamente. Com pares presentes, a sincronização continua no ritmo rápido. Inventários ausentes que não foram alterados remotamente podem demorar mais para serem recuperados pelo fallback; abrir uma obra com inventário não sincronizado continua podendo solicitar a sincronização diretamente.
- CI push #336 (run `50535173187`, HEAD `02718f4`) concluiu **success** em backend (`build`, `vet`, testes, compilação cruzada Windows/macOS/Linux × amd64/arm64) e sandbox (`gradle test`). Esse é o push mais recente com o conjunto completo das alterações e valida a implementação.
- Os pushes anteriores #332 (`50535129860`) e #334 (`50535139648`) e o PR #337 (`50535176698`) também concluíram **success** em backend e sandbox. A validação documental #338 (`50535285166`) e os PRs documentais #339 (`50535685940`), #340 (`50535917960`) e #341 (`50536049886`) concluíram **success**; os PRs documentais #342 (`50536358912`), #343 (`50536406873`) e #344 (`50536691084`) ainda estavam em andamento na última consulta. O push de código #336 já passou integralmente, portanto a validação funcional da implementação está verde.

### Estado das validações anteriores

- Tsunagu #321–#328 concluíram success em backend e sandbox; isso inclui a redução do timeout JVM e os workers de downloads orientados a eventos.
- Moku #391 (otimização de abertura com tracker) e #392 (validação documental) concluíram success.
- Moku Sync não foi desligado. A descoberta de dispositivos, as conexões persistentes e a sincronização rápida com pares continuam disponíveis; apenas os trabalhos de manutenção sem pares e o fallback de inventários ausentes foram desacelerados.
- Nenhuma medição real de CPU/RAM no Windows está disponível nesta etapa. A mudança reduz frequência de trabalho recorrente comprovado, mas não demonstra por si só o tamanho da queda de consumo. O teste manual deverá comparar o Moku parado sem pares com o comportamento após parear um segundo dispositivo e abrir uma obra com inventário não sincronizado.
- Nenhum instalador foi gerado. Nenhum dado original do Suwayomi foi acessado, importado, modificado ou sobrescrito. Nenhuma alteração em `main`, upstream ou repositórios originais.

### Próximos passos

- Conferir os resultados finais dos PRs documentais #342–#344; todos os checks de código e backend #332–#337 já passaram.
- Fazer perfil de CPU/RAM no Windows com Biblioteca parada, sem downloads, sem leitor e sem dispositivos Moku Sync pareados; separar processo WebView, backend Go e JVM.
- Validar que um par conectado continua sincronizando em tempo real, que alterações remotas acordam o reparo de títulos ausentes sem aguardar dez minutos e que abrir uma obra com inventário não sincronizado continua exibindo capítulos corretamente.
- Manter a prioridade em performance em repouso e carregamento imediato de obras/capítulos sem sacrificar a integridade da sincronização.


## 54. Evitar polling rápido do downloader quando não há tarefas (19/12/2026)

### Diagnóstico

- O frontend Moku inicia um loop global de estado do downloader. Antes desta alteração, `tickStatus()` tratava `DownloaderStatus.isRunning` como sinônimo de download ativo. No backend, porém, `isRunning` significa apenas que o downloader não está pausado (`!Dm.IsPaused()`); permanece true mesmo com zero tarefas.
- Como o layout usa o retorno de `tickStatus()` para escolher a cadência, uma fila vazia mantinha o polling rápido de **1,5 segundo**, em vez do intervalo de repouso. Além da consulta frequente de status, o frontend também buscava repetidamente a lista completa da fila e, quando configurado, consultava informações de armazenamento.

### Moku — implementação

- Commit `67b89455c3531a68eb41d2ec296d804d31be2c02` — `perf(downloads): distinguish enabled from active work`: cria helpers puros `hasActiveDownloadWork` e `hasPendingDownloadWork`. Um downloader sem tarefas é ocioso; tarefas enfileiradas só contam como atividade rápida quando o worker está habilitado; um download em andamento continua ativo mesmo quando chega um pedido de pausa.
- Commit `db28054d5fad7e9b1ae3de3316aab411c5297d7a` — `perf(downloads): stop fast polling with an empty queue`: `tickStatus` passa a usar atividade real, não apenas `isRunning`, para escolher o intervalo rápido.
- Commit `eed1082327e41d70e22243ab382f8f9093c170ec` — `perf(downloads): avoid full queue fetches while paused`: a lista completa é atualizada ao mudar contagens, ao abrir o painel ou durante atividade; uma fila pausada é carregada quando aparece, mas não fica sendo consultada periodicamente sem mudança.
- Commit `e128dc1c2727e2c5263fe7f6b22f88bde9ba4c88` — `test(downloads): cover idle downloader polling state`: adiciona testes para downloader habilitado com fila vazia, fila pausada, fila em execução e tarefa em andamento durante pedido de pausa.
- Refinamento de compatibilidade: `9b9132b8bc60892804b27f6b8385f743341ff821` acrescenta `hasAutoRetryWork`; `b4eef88ac1201b3352e76e3c0c94afe6da7f3672` mantém falhas carregadas e atualizadas quando a opção Auto Retry foi ativada explicitamente; `e58aba52b698328f3d7d472fdd28ee16f8fe9ad0` testa que o acompanhamento de falhas só fica ativo quando esse opt-in está ligado. A opção continua desligada por padrão.
- Commits `e4d3dacfd1a67c58e775f61b89bae50aeeae337f`, `78e848bf8bed986fe01b7b60a1f3ba8941ec5a80` e `1cde964cd65d6e05195ecfeca6f0095195a5d584`: comparam os quatro campos do status e só reatribuem `downloaderStatusVal` quando algum deles realmente mudou; teste cobre status idêntico, primeiro status nulo e mudança de contagem.
- Commit `a8d6a470d8b0bd592dcf468aabe4c4cd794ca798` — `perf(downloads): slow empty queue status checks`: aumenta `POLL_IDLE_MS` de 10 para **30 segundos**. Com trabalho ativo, o loop continua a cada 1,5 segundo; com a janela oculta, permanece em 30 segundos.
- O comportamento do painel continua responsivo: abrir Downloads força atualização imediata; enfileirar manualmente chama `poll()` após a operação; retomar uma fila altera o status e provoca nova leitura; durante download o loop continua rápido. Tarefas automáticas novas, sem o painel aberto, podem levar até 30 segundos para aparecer na interface, mas são processadas imediatamente pelo backend.
- Efeito esperado: no cenário vazio e visível, as consultas de status passam de cerca de 40/min para **2/min**. A atribuição reativa de status idêntico deixa de acontecer, e a lista completa da fila não é refeita periodicamente em repouso. A redução de 95% refere-se à frequência de consultas de status estimada pelos intervalos do código, não a uma medição de CPU/RAM.
- Moku Desktop Validation #403 (run `50535756041`, HEAD `e58aba5`): **success**; #404 (run `50535906268`): **success**. A validação final #409 (run `50536191451`, HEAD `a8d6a47`): **success** em diagnóstico Svelte/TypeScript, verificações de tradução, testes unitários e build de produção. A validação documental #411 (run `50536398034`, HEAD documental `a5b7df6`) e #412 (run `50536670515`, HEAD documental `c17a8da`): **success**. As execuções #406–#408 foram canceladas pelos pushes subsequentes antes de reunir a alteração completa.

### Estado e validação

- O backend ainda informa se o downloader está habilitado; a alteração não pausa automaticamente os workers nem remove a fila. A interface separa estado habilitado de trabalho efetivo.
- Uma fila já existente e pausada ainda aparece: alterações de contagem acionam a leitura inicial; em seguida, o polling completo só volta quando houver alteração, atividade, Auto Retry explicitamente habilitado com falhas ou o painel for aberto.
- As alterações de backend anteriores continuam complementares: Tsunagu não consulta mais uma fila vazia a cada 30 segundos, e os workers dormem até receber `Wake()`.
- Nenhuma medição real de consumo no Windows está disponível. O resultado confirmado é a redução da frequência de consultas e de atualizações reativas redundantes; o impacto real em CPU/RAM precisa ser medido no PC.
- Nenhum instalador foi gerado. Nenhum dado original do Suwayomi foi acessado, importado, modificado ou sobrescrito. Nenhuma alteração em `main`, upstream ou repositórios originais.

### Próximos passos

- No Windows, comparar Biblioteca parada com Downloads vazio, depois abrir o painel e iniciar/pausar um download de teste; confirmar atualização imediata e ausência de regressões na fila pausada e no Auto Retry opt-in.
- Medir CPU/RAM por processo com a Biblioteca parada, sem leitor e sem downloads; distinguir WebView, backend Go e JVM. Não atribuir uma queda numérica antes dessa medição.

## 55. Auditoria final de renderização e caches da Biblioteca (19/12/2026)

### Revisão de memória, imagens e reuso de objetos — sem alteração funcional

- LibraryGrid.svelte mantém todos os títulos no estado principal (sem um teto de quatro/cinco obras), mas monta no DOM somente a janela visível e o overscan de seis linhas calculado por computeLibraryVirtualWindow. O restante do catálogo não cria cartões/imagens DOM até entrar na janela.
- Os thumbnails usam loading=lazy fora das primeiras capas, de modo que a rolagem progressiva mantém o carregamento das capas sob demanda. O estado completo da Biblioteca permanece em memória intencionalmente para permitir filtros, ordenação e navegação sem paginação artificial.
- Limites de cache verificados: imageCache.ts mantém no máximo 48 blobs de imagem (LRU) e até seis fetches concorrentes; queryCache.ts mantém no máximo 200 entradas e TTL padrão de cinco minutos; coverBust.svelte.ts mantém no máximo 500 tokens de invalidação de capa. Essas estruturas têm limites explícitos.
- A comparação de identidade de itens em library.svelte.ts (JSON.stringify(old) === JSON.stringify(manga)) é igual à versão upstream de moku-project/Moku consultada. Não é uma sobra exclusiva do fork e ajuda a preservar referências de objetos quando os dados não mudaram; não foi removida sem evidência de ganho ou risco de regressão.
- Filtros e ordenação são derivados e não executam em loop contínuo; a janela virtual é atualizada por requestAnimationFrame coalescido e ResizeObserver, sem timer permanente na Biblioteca.
- Conclusão: não foi encontrado preload indiscriminado de todas as capas nem cache visual sem limite. A Biblioteca mantém o catálogo completo em memória, mas limita DOM e imagens ativos; isso preserva a rolagem contínua pedida. Nenhuma alteração de código foi necessária nesta revisão.

### Validação e próximo passo

- Moku #409 (código) e #411/#412 (documentação): success. O HEAD de código continua a8d6a470d8b0bd592dcf468aabe4c4cd794ca798; o HEAD documental imediatamente antes desta seção era c17a8da8667f6c5ec61f01d96e60e4739c3421de.
- Tsunagu #332–#338: success em backend/cross-compile/sandbox; #339–#341 também concluíram success. Os PRs documentais #342–#344 estavam em execução na última consulta.
- A validação estática não mede o consumo real no Windows. Próximo passo operacional: medir CPU/RAM durante 2–3 minutos com Moku aberto na Biblioteca, sem downloads, sem leitor e sem tarefas de atualização; comparar com fila vazia e downloader habilitado, e repetir com o painel Downloads aberto para verificar a cadência rápida intencional.
- Nenhum instalador foi gerado. Nenhum dado original do Suwayomi foi acessado, importado, modificado ou sobrescrito. Nenhuma alteração em main, upstream ou repositórios originais.


## 56. Polling do painel Downloads em repouso e correção da corrida no teste CallGuard (19/12/2026)

### Moku — cadência do painel visível

- A auditoria do fluxo encontrou uma condição remanescente: `drawerOpen` participava do booleano `busy`, embora a visibilidade do painel não signifique que exista trabalho de download. Com Downloads aberto e fila vazia, isso mantinha status, fila completa e consulta de armazenamento na cadência de 1,5 segundo.
- O commit `f91894e2bc3f9a264b48c17386caf3fe0ba53d7a` — `perf(downloads): slow visible idle drawer polling` — separa atividade de download da visibilidade do painel. `tickStatus()` continua atualizando a fila quando o painel está aberto, mas só retorna atividade rápida quando existe download real ou um ciclo de conclusão a terminar.
- A política pura `downloadPollInterval(hidden, active, drawerOpen)` centraliza as cadências: 1,5 s para download ativo; 10 s para o painel aberto sem trabalho; 30 s para repouso com painel fechado e janela oculta. Ao abrir o painel, `pollNow()` ainda executa imediatamente. Enfileiramento e demais ações manuais continuam chamando `poll()` diretamente. Auto Retry e a semântica da fila pausada foram preservados.
- Novo teste unitário cobre as quatro combinações (atividade, painel aberto, repouso e janela oculta). A estimativa de frequência com painel aberto e vazio passa de 40 para 6 consultas de status por minuto (85% menos), calculada pelos intervalos do código; não é uma medição de CPU/RAM.
- Moku Desktop Validation #414 (run `50537171939`, commit `f91894e`): **success**. Passaram diagnóstico Svelte/TypeScript, verificações de tradução, testes unitários e build de produção.

### Tsunagu — tornar determinístico o teste do CallGuard

- O sandbox CI #343 (run `50536406873`) falhou em `CallGuardTest.aClientDeadlineStopsTheHandlerOverRealGrpc()`: 51 testes concluídos, um falhou em `CallGuardTest.kt:139`, na asserção imediata `watchdog.activeCount() == 0`.
- A ordem do teste explica a corrida: `handlerDone` é liberado dentro do `finally` do handler, antes de o `finally` do interceptor executar a remoção de `Active` do Watchdog. O teste podia observar esse pequeno intervalo, sem indicar falha no cancelamento do handler.
- O commit `15aba1eb4f4433de6b5c4b9955ce32e776bf84a4` — `test(sandbox): wait for call guard cleanup` — espera até cinco segundos, em intervalos curtos, pela limpeza do Watchdog antes da asserção final. Não muda o comportamento de produção do backend.
- As novas execuções #346 (push, run `50537277595`) e #347 (PR #1, run `50537284583`) estavam **queued** no momento deste registro. A correção só será considerada validada quando backend, compilação cruzada e Gradle/sandbox terminarem com sucesso.

### Estado, segurança e próxima tarefa

- As duas cópias deste `PROJECT_CONTEXT.md` são atualizadas com o mesmo conteúdo e devem permanecer byte a byte idênticas. README dos dois projetos foi lido, sem necessidade de alteração.
- Moku #414 está verde; Tsunagu PR #1 permanece draft e sem merge. Nenhuma branch `main` foi usada como destino de escrita.
- Ainda falta validar no Windows: medir CPU/RAM por processo com Biblioteca aberta e inativa, comparar Downloads fechado versus aberto e fila vazia, confirmar a transição ativo/pausado e o Auto Retry opt-in. Também é necessário confirmar o resultado das novas execuções Tsunagu #346/#347.
- Nenhum instalador foi gerado. Nenhum teste manual Windows foi presumido. Nenhum banco, backup ou dado original do Suwayomi foi acessado, importado, modificado ou sobrescrito.


## 57. Throttle da medição de espaço livre e fechamento da corrida do CallGuard (19/12/2026)

### Moku — reduzir consultas de capacidade do disco

- A auditoria de `DownloadStore.poll()` mostrou que cada atualização completa da fila também chamava `tsunagu.storageInfo()`. Quando Downloads estava aberto durante uma transferência, a atualização visual rápida podia repetir a consulta de capacidade a cada 1,5 segundo, embora o espaço livre não precisasse ser consultado na mesma frequência do progresso.
- Commit `dbd1c15768bbcd6460d1fc986b6e78d4dcebdfc2` iniciou o throttle de `storageInfo()` para **uma vez por caminho a cada 10 segundos**, com refresh imediato quando `serverDownloadsPath` muda. Também adiciona `shouldRefreshStorageInfo()` e testes para primeiro caminho, prazo antes/depois do intervalo, caminho alterado e caminho vazio.
- A execução #416 (run `50537900076`) encontrou um erro de integração: o helper novo não estava importado em `downloads.svelte.ts`. Os diagnósticos pararam ali; traduções, unit tests e build foram pulados. Correção commit `8c4ddc01d0dc90bb2593fe835d5182b969770254` — `fix(downloads): import and recalculate storage polling` — importa o helper e recalcula `storageWarning` com a estimativa da fila atual quando reutiliza `freeBytes` em cache.
- A validade da leitura é protegida por `storageInfoGeneration`: mudar o caminho, remover o caminho ou trocar de servidor invalida respostas assíncronas antigas. Trocar de servidor também limpa `freeBytes`, `storageWarning` e o timestamp/caminho em cache; um caminho não configurado limpa o estado de aviso.
- Moku Desktop Validation #417 (run `50537993380`, commit `8c4ddc0`): **success** em diagnósticos Svelte/TypeScript, verificações de tradução, testes unitários e build de produção.
- Efeito esperado no cenário de Downloads aberto durante uma transferência: a frequência máxima dessa consulta específica passa de aproximadamente 40/min (1,5 s) para 6/min (10 s), redução estimada de 85% com base nos intervalos do código. O polling da fila/progresso permanece inalterado; não é uma medição de CPU/RAM.
- O fluxo de downloads, pausa, retry, Auto Retry, armazenamento dos capítulos e conteúdo do Suwayomi não foi alterado. Nenhum instalador foi gerado.

### Tsunagu — validar a limpeza do CallGuard após cancelamento

- O teste `CallGuardTest.aClientDeadlineStopsTheHandlerOverRealGrpc()` havia liberado `handlerDone` dentro do `finally` do handler e logo em seguida conferido `watchdog.activeCount()`, antes de o interceptor terminar o próprio `finally`. Isso criava uma corrida de teste, não uma falha confirmada do cancelamento em produção.
- Commit `15aba1eb4f4433de6b5c4b9955ce32e776bf84a4` — `test(sandbox): wait for call guard cleanup` — aguarda até cinco segundos pela remoção do registro ativo antes da asserção.
- Tsunagu push CI #346 (run `50537277595`) e PR CI #347 (run `50537284583`): ambos **success** em backend `build / vet / test`, cross-compile e sandbox `gradle test`. A falha #343 é encerrada como a versão anterior do teste não determinística; a correção passou em ambos os caminhos.
- PR documental #348 (run `50537372647`): **success**. PR #1 segue aberto, draft, base `main`; não mesclar.

### Estado e próxima tarefa

- As cópias de `PROJECT_CONTEXT.md` são atualizadas com o mesmo conteúdo e devem continuar byte a byte idênticas. Os READMEs dos dois projetos foram conferidos novamente; não houve alteração necessária.
- Moku código #417 e Tsunagu código #346/#347 estão verdes. Branches de desenvolvimento seguem `work/windows-desktop`; nenhum commit foi direcionado a `main` ou aos upstreams.
- A medição real no Windows ainda é necessária: comparar Biblioteca parada com Downloads fechado/aberto, confirmar a atualização de espaço livre e o aviso após enfileirar/remover tarefas, trocar o caminho e reconectar outro servidor; depois verificar download ativo, pausa e Auto Retry. Separar processos WebView, backend Go e JVM, sem atribuir ganhos de CPU/RAM antes da medição.
- Nenhum instalador foi gerado. Nenhuma medição ou execução manual no Windows foi presumida. Nenhum banco, backup ou dado original do Suwayomi foi acessado, importado, modificado ou sobrescrito.


## 58. Fechamento dos workflows e revisão adicional dos timers (19/12/2026)

### CI e estado atual

- Moku Desktop Validation #418 (run `50538189475`, commit documental `f6ac2358ff17373fbc3b8aef6e3bbe0928b5b28b`): **success**. Diagnósticos Svelte/TypeScript, verificações de tradução, testes unitários e build de produção concluíram sem falhas.
- Tsunagu PR CI #349 (run `50538210545`, commit documental `55f6867047e4926faf552377271e8d4270f3182e`): **success**. Backend `build / vet / test`, cross-compile, sandbox `gradle test` e todas as etapas de encerramento/cleanup concluíram com sucesso.
- Os workflows de código já registrados na seção 57 permanecem verdes: Moku #417 e Tsunagu #346/#347. O único teste antigo não verde citado no histórico foi corrigido e não representa o estado atual.
- Branches continuam em `work/windows-desktop`, sem commits em `main` ou nos upstreams. A comparação mais recente antes deste checkpoint documental indicava Moku **499 ahead / 0 behind** e Tsunagu **338 ahead / 0 behind** em relação a `main`.
- Tsunagu PR #1 continua aberto, draft, base `main`, e **não deve ser mesclado**. O PR permanece como trilha de validação/revisão, não como autorização de merge.

### Auditoria estática de execução ociosa

- Moku: o loop de status global usa um único `setTimeout` recursivo. A política é 1,5 s durante trabalho real de download, 10 s com a gaveta aberta e sem trabalho, e 30 s em repouso/oculto. A mudança de visibilidade e a abertura da gaveta podem antecipar a próxima consulta; não foi encontrado um segundo loop concorrente.
- Moku: o Auto Retry só inicia quando a preferência opt-in está ligada, usa espera de 20 s e limpa o timer ao ser desligado. O estado da fila não é varrido em loop rápido quando o recurso está desativado.
- Moku: as consultas de status da atualização automática ao abrir o app só ocorrem enquanto a atualização está rodando (cadência de 3 s); a atualização manual da Biblioteca consulta a cada 1,5 s somente enquanto o servidor informa que ainda está trabalhando. Não há consulta recorrente desse tipo no estado ocioso.
- Moku: `loadLibrary()` mantém TTL de 20 s e compartilha chamadas comuns em andamento; os carregamentos forçados usam sequência para impedir que resultados antigos sobrescrevam um carregamento mais novo. A Biblioteca mantém janela virtualizada no grid/lista, portanto a quantidade de cards montados é limitada à janela visível.
- Tsunagu: os workers de download continuam orientados a eventos por `wakeCh`; quando a fila fica vazia, os workers dormem em vez de consultar o banco em um timer. O teste `TestIdleWorkersWaitForWake` já cobre esse comportamento. A automação agendada inicia após um atraso de 2 min e usa tick de 10 min; as tarefas de manutenção de cache existentes mantêm limites/TTL registrados anteriormente.
- Resultado da auditoria: não surgiu outro timer ocioso claramente excessivo que justifique alteração segura sem dados de uso. Nenhuma otimização adicional de comportamento foi feita nesta etapa.

### Próxima validação necessária

- Continua pendente a medição local no Windows: CPU/RAM por processo (WebView, backend Go e JVM), Biblioteca aberta e inativa, Downloads fechado/aberto com fila vazia, transição ativo/pausado, atualização de espaço livre/aviso e Auto Retry opt-in.
- A inspeção estática e os workflows Linux/Nix não substituem essa medição no PC real. Não registrar ganhos de CPU/RAM antes de medir.
- Nenhum instalador foi gerado. Nenhum banco, backup ou dado original do Suwayomi foi acessado, importado, modificado ou sobrescrito.


## 59. Cadência ociosa do runner Moku Sync no backend (19/12/2026)

- A continuação da auditoria em `backend/internal/server/server.go` e `backend/internal/mokusync/runner.go` confirmou a configuração de `syncEngine.Run(syncCtx, nil, 2*time.Second, 5*time.Minute)`.
- Quando **não há dispositivos pareados**, o runner ajusta seu ticker para **5 minutos**. Cada passagem verifica mudanças locais pendentes por meio de um `SELECT EXISTS(SELECT 1 FROM sync_dirty)`, aplica operações pendentes e consulta a lista de peers; o código é intencionalmente uma varredura ociosa de baixa frequência.
- Quando existem dispositivos pareados, a cadência base volta a 2 segundos e as conexões de observação mantêm trocas abertas; o runner também pode ser acordado imediatamente por `Wake()` quando o app retorna ao primeiro plano ou há uma alteração relevante.
- A recuperação de inventários de fontes ausentes tem fallback de 10 minutos, mas alterações remotas podem acioná-la imediatamente. A compactação de tombstones também é limitada a uma execução a cada 10 minutos.
- Esta revisão é estática: não houve medição de CPU/IO no Windows nem mudança no código do sync. Não reduzir a cadência sem validar latência de sincronização e os testes de mesh/convergência.


## 60. Cache de StorageInfo: refresh único e invalidação após movimentação (19/12/2026)

### Tsunagu — correção funcional
- Commit `20ee5b822756a6d6e17a1dedc50271e228ac6c7b` (`fix(storage): serialize cache refresh and invalidate after moves`) altera apenas `backend/internal/api/graph/storage.go`, `backend/internal/api/graph/relocate.go` e adiciona `backend/internal/api/graph/storage_test.go`.
- A geração de `StorageInfo` agora acontece sob o mutex do cache. Consultas simultâneas que chegam após a expiração aguardam a primeira geração e reutilizam o mesmo snapshot em vez de iniciar caminhadas duplicadas nas categorias do disco.
- A invalidação também usa o mesmo mutex; portanto, uma leitura que já está calculando não pode terminar depois e sobrescrever uma invalidação concluída.
- O cache é invalidado ao terminar a operação de movimentação de downloads, inclusive no caminho de erro, para que o próximo pedido recalcule os caminhos/tamanhos após o commit da movimentação.
- Foram adicionados três testes: coalescência de 24 consultas concorrentes em um único refresh; invalidação aguardando um refresh em andamento e evitando reutilização do snapshot antigo; erros de leitura não são armazenados como cache.
- A expiração normal continua em 20 segundos; não foram alteradas regras de downloads, fila, aviso de espaço, formato de armazenamento ou política de movimentação.

### CI por SHA
- Moku head `07ae613748fe86c99bd13b846b9d19c61ae504ef`: workflow #420 **success** (diagnósticos Svelte/TypeScript, traduções, testes unitários e build de produção).
- Tsunagu checkpoint 58 `8ffe85c5b01f06572f7183449e9bb68bf8b3081c`: PR workflow #350 **success**, incluindo backend build/vet/test, cross-compile e Gradle/sandbox.
- A correção funcional `20ee5b8...` disparou push #352 e PR #353. Ambos estavam **in progress/queued** na hora deste registro; a nova alteração ainda exige CI verde no próprio SHA.
- Tsunagu PR #1 permanece aberto, draft, base `main`, sem merge. Não mesclar.

### Validação restante
- O CI de Linux/Nix não substitui execução Windows. Continua pendente medir CPU/RAM de WebView, backend e JVM em repouso/atividade e testar no app real a alteração do caminho, limpeza de categoria e o aviso de espaço.
- Nenhum instalador foi gerado; nenhum banco, backup ou dado original do Suwayomi foi acessado ou modificado.


## 61. Intervalo do cliente de StorageInfo alinhado ao cache do servidor (19/12/2026)

### Moku
- Commit `deb4a3b643ea6f4ccec35f38ef8f8e3aee56bf38` (`perf(storage): align capacity polling with server cache`) eleva `STORAGE_INFO_REFRESH_MS` de 10 s para 20 s, o mesmo TTL de `storageInfoCacheTTL` no backend Tsunagu.
- A mudança evita a chamada GraphQL intermediária que antes costumava receber o mesmo snapshot em cache do servidor. Com a gaveta de downloads aberta, a cadência da consulta de capacidade cai de até 6/min para até 3/min, conforme os intervalos configurados; esta é uma redução teórica de chamadas, não uma medição de CPU/RAM.
- Mudanças de caminho continuam provocando refresh imediato. O aviso de espaço continua sendo recalculado em cada atualização da fila usando `freeBytes` em cache, então não precisa refazer a consulta ao disco para refletir uma mudança na estimativa da fila.
- O teste de política de refresh foi atualizado para validar o limite de 20 s e a troca imediata de caminho.

### CI por SHA
- Moku checkpoint 60 `b94927174dc1916397d4f911f38110a686623172`: workflow #421 **success**. A alteração funcional do checkpoint 61 `deb4a3b...` disparou workflow #422, ainda **queued/in progress** no início deste registro.
- Tsunagu correção funcional `20ee5b822756a6d6e17a1dedc50271e228ac6c7b`: push #352 e PR #353 continuam **in progress**; o backend build/vet/test e Gradle começaram e ainda não tinham resultados finais na última consulta.
- Tsunagu workflow #354 está validando o head documental `872b5f9e62f07d0c5d20be0d1112fdb182e14390`; também estava **in progress**. Nenhum desses novos runs tinha falha reportada na última consulta.
- A alteração funcional do Tsunagu permanece restrita ao cache de `StorageInfo`; o intervalo de cache continua 20 s. Não foram alteradas as cadências de downloads, sync ou sandbox JVM.

### Validação restante
- Os testes de CI precisam concluir nos SHA funcionais acima. Depois, ainda é necessária validação no Windows real, incluindo downloads com fila ociosa/ativa, mudança de caminho, limpeza de categoria e aviso de espaço.
- Não foram gerados instaladores. Nenhum upstream, banco, backup ou dado original do Suwayomi foi modificado.


## 62. Guarda de downloads atualiza a capacidade do caminho ativo antes de enfileirar (19/12/2026)

### Moku — correção funcional final desta rodada
- Commits na branch `work/windows-desktop`:
  - `deb4a3b643ea6f4ccec35f38ef8f8e3aee56bf38`: alinha a consulta de capacidade do cliente em 20 s com o TTL de 20 s do backend.
  - `e394df5feca822882166bdbf4210f6e5c5f23fd1`: faz a guarda de armazenamento atualizar a capacidade antes de autorizar um novo lote e aguardar uma consulta que já esteja em andamento.
  - `72aab6469818b1d755aff0ac86ee1eaab0ee85de`: reavalia o caminho ativo após aguardar uma consulta; se o servidor/caminho mudou, repete a leitura para o destino novo.
  - `17e9d50fa652681121109a440f7468943dfca5a5`: reavalia também o caminho após a confirmação do usuário; uma confirmação apresentada para um volume antigo não autoriza silenciosamente a fila no volume novo.
- A coordenação usa uma única promessa de consulta por vez para o caminho atual. O polling normal continua a cada 20 s quando a gaveta está aberta/ociosa e a estimativa do aviso continua sendo recalculada a cada atualização da fila.
- A mudança não cria timer novo nem aumenta polling em repouso. O objetivo é corrigir o uso de capacidade antiga ao trocar a pasta de downloads com a gaveta fechada.

### CI e estado por SHA
- Moku #423 no head anterior `99a494f730ade15a41c9879a810787404d732973`: **success**.
- Moku #426 no head funcional atual `17e9d50fa652681121109a440f7468943dfca5a5`: **success**, incluindo Svelte/TypeScript, traduções, testes unitários e build de produção.
- Tsunagu commit funcional `20ee5b822756a6d6e17a1dedc50271e228ac6c7b`: push #352 e PR #353 **success**. Ambos passaram backend `build / vet / test`, cross-compile, sandbox `gradle test` e cleanup.
- Tsunagu PR #354, no checkpoint documental anterior `872b5f9e62f07d0c5d20be0d1112fdb182e14390`: backend e cross-compile passaram; Gradle também passou e o job sandbox ainda estava fechando as etapas finais de cleanup no último status.
- Tsunagu PR #355, no head documental corrente `79eec5e627467f780bfd6540d284e704dd99fcb2`: backend `build / vet / test` e Gradle passaram; cross-compile ainda estava em execução na última consulta. A correção de código já havia sido validada integralmente em #352/#353.
- Tsunagu PR #1 continua aberto, draft, base `main`, **não mesclar**.

### Validação restante
- O código de proteção contra capacidade desatualizada passou pelo CI do Moku; é necessário validar no app Windows a troca de diretório, abrir/fechar Downloads, iniciar lotes e confirmar comportamento do aviso com diferentes volumes.
- Continua pendente medir CPU/RAM por processo (WebView, backend Go e JVM) em repouso e atividade; não declarar ganhos medidos antes da captura no Windows.
- Nenhum instalador foi gerado. Nenhum upstream ou dado original, banco, backup ou cache Suwayomi foi modificado.


## 63. Limitação restante: volume reportado para a guarda de downloads (19/12/2026)

- A inspeção de `backend/internal/api/graph/storage.go` confirmou que `StorageInfo.freeBytes` e `totalBytes` são calculados com `diskStats(r.MediaDir)`.
- A categoria `downloads`, por outro lado, mede `r.Dm.DownloadsDir()`; o backend também permite configurar `downloads_dir`/realocar Downloads para outro caminho. Se essa pasta estiver em **outro volume**, o `freeBytes` atual não representa a capacidade livre daquele volume.
- Portanto, os checkpoints 60–62 corrigem consultas redundantes, coalescem leituras concorrentes, invalidam o cache após relocação e evitam usar um snapshot antigo antes de enfileirar. **Eles ainda não resolvem a diferença entre o volume de `MediaDir` e o volume de Downloads quando forem distintos.** A guarda pode continuar usando o espaço livre do volume de `MediaDir` nesse cenário.
- Próxima correção de API recomendada: adicionar um campo explícito `downloadsFreeBytes` (medido por `diskStats(r.Dm.DownloadsDir())`) em `StorageInfo`, gerar novamente os modelos/servidor GraphQL e atualizar a query/tipos do Moku; usar esse campo apenas para `DownloadStore`/aviso de fila e manter `freeBytes` para o resumo geral de `MediaDir`. Incluir testes para paths diferentes e invalidação depois de relocate.
- Não foi feita alteração de schema nem em arquivos gerados nesta etapa: a mudança atravessa gqlgen, modelo Go, servidor GraphQL, tipo/query TypeScript e testes; não deve ser feita por edição manual parcial. O código atual continua coberto pelos checks verdes citados na seção 62.


## 64. Correção da capacidade livre no volume de Downloads (19/12/2026)

- A limitação do checkpoint 63 foi corrigida no código. O Tsunagu agora expõe `StorageInfo.downloadsFreeBytes`, calculado com `diskStats(r.Dm.DownloadsDir())`; `freeBytes` e `totalBytes` continuam descrevendo o volume de `MediaDir`, preservando o significado do resumo geral de armazenamento.
- O helper testável `storageDiskStats` consulta os dois caminhos quando são diferentes e reutiliza a leitura quando os caminhos são iguais. Os testes cobrem volumes distintos, paths iguais e falha ao consultar o volume de Downloads.
- O schema e os modelos Go foram regenerados pelo **gqlgen v0.17.95 oficial**, dentro do ambiente Nix do próprio projeto. Workflow gerador #1 (`50543234448`) terminou com sucesso: geração, build/vet/test do backend e cross-compile para Windows, macOS e Linux (amd64/arm64). O commit gerado é `4310282aee3689810bbc1d276486f35e396c657b`.
- O commit funcional final do Tsunagu é `329b47daf8ad7c2050b9afd3cf1b42b14d1190cf`: liga `storageDiskStats` ao `StorageInfo` e remove o workflow temporário de geração. O CI push #361 (`50543950409`) e o CI da PR #362 (`50543955176`) estavam em execução no momento deste checkpoint; Gradle já passou nos dois, backend ainda pendente.
- O Moku usa agora `downloadsFreeBytes` no aviso e na guarda da fila. Quando não há caminho explícito salvo, a guarda ainda consulta a pasta padrão do backend, em vez de ignorar a capacidade. A consulta é atualizada ao trocar o caminho e mantém a proteção contra respostas antigas.
- Compatibilidade: em servidores Tsunagu antigos que não conhecem o novo campo, o adaptador do Moku repete a consulta sem ele. Só reaproveita `freeBytes` quando os caminhos reportados para Downloads e Media são iguais; se não for possível confirmar a capacidade correta, a fila falha de forma conservadora e não enfileira.
- O head funcional atual do Moku é `6cca5fd6429a23b082b3ab19927f0ba5fb39183e`; CI #431 (`50543549821`) passou em diagnósticos Svelte/TypeScript, traduções, testes unitários e build estático. Os dois commits intermediários #429/#430 falharam por quebras de linha literais introduzidas durante a edição; a declaração foi corrigida no head atual e o CI completo passou.
- A PR #1 do Tsunagu permanece **aberta, draft, com base em `main` e não deve ser mesclada**. O head da PR acompanha o commit funcional atual.
- Nenhum upstream foi alterado, nenhum banco/backup real do usuário foi aberto ou modificado e nenhum instalador foi criado. Os testes no Windows real e as medições reais de CPU/RAM ainda dependem da máquina do usuário depois da conclusão da validação automatizada.


## Atualização após o checkpoint 64 — diretórios de Downloads ainda inexistentes (19/12/2026)

- A revisão seguinte identificou um caso de configuração válido: `downloads_dir` pode apontar para um diretório que ainda não foi criado, por exemplo antes do primeiro download. `diskStats` falhava ao receber diretamente esse caminho, o que impedia a consulta completa de `StorageInfo`.
- O Tsunagu agora resolve o diretório existente mais próximo acima do caminho configurado e consulta a capacidade desse diretório ancestral. Isso não cria pastas como efeito colateral; a consulta considera o volume no qual o novo diretório será criado.
- Caminhos que apontam para um arquivo regular ou para um link simbólico quebrado são rejeitados, em vez de informar a capacidade de um caminho que não pode ser validado.
- Testes adicionais cobrem diretório de Downloads aninhado ainda inexistente, arquivo no lugar de diretório e symlink quebrado. O teste de symlink pula apenas quando o runner não permite criá-los.
- No Moku, o aviso quando a capacidade não pode ser verificada foi localizado nas duas línguas suportadas (inglês e chinês). CI #433 (`50546388293`) passou em diagnósticos Svelte/TypeScript, traduções, testes unitários e build estático.
- O head funcional atual do Tsunagu é `c81a7ff33978f5cd4e411b987af1dfed696bde8f`. A PR CI #365 (`50546248472`) completou **success**, incluindo backend build/vet/test, cross-compile para seis combinações de SO/arquitetura e Gradle. O push CI #364 (`50546242318`), no mesmo SHA, já passou backend build/vet/test e Gradle; o cross-compile ainda estava terminando no último registro.
- A PR #1 continua aberta, draft, com base em `main`, e **não deve ser mesclada**. Nenhum upstream, banco de dados real, backup ou cache Suwayomi foi alterado.
- Continuam pendentes apenas validações que exigem o Windows do usuário: testar troca/realocação de diretório, iniciar lotes nos dois cenários de volume, confirmar avisos com pouco espaço e medir CPU/RAM por processo. Não declarar essas medições como concluídas sem capturá-las na máquina real.

## 65. Revisão da capacidade do volume de Downloads e estado confirmado dos projetos (19/12/2026)

### Auditoria técnica desta continuação

- Foram relidos os dois `README.md` e os dois `PROJECT_CONTEXT.md` na branch `work/windows-desktop`. Os contextos estavam byte a byte idênticos antes desta atualização; esta seção é aplicada com o mesmo texto nos dois forks.
- Tsunagu: revisão estática de `backend/internal/api/graph/storage.go`, `storage_test.go`, `storage_windows.go`, `storage_unix.go`, `download/manager.go` e `download/relocate.go`. A capacidade geral continua associada a `MediaDir`; `downloadsFreeBytes` é calculado para `Dm.DownloadsDir()`. Quando o diretório ainda não existe, `existingDirectoryAncestor` sobe até o diretório ancestral existente mais próximo, sem criar pastas; arquivo regular e symlink quebrado são rejeitados. No Windows, a função de disco usa `GetDiskFreeSpaceEx`.
- Os testes atuais cobrem volumes distintos, caminhos iguais, diretório de Downloads aninhado ainda inexistente, erro de leitura do volume, arquivo no lugar de diretório e symlink quebrado. Não foi encontrada outra mudança funcional segura que justificasse ampliar o escopo sem a validação em runtime.
- Moku: revisão estática de `src/lib/state/downloads.svelte.ts` e `src/lib/server-adapters/tsunagu/storage.ts`. A guarda usa `downloadsFreeBytes`, sincroniza uma leitura em andamento e invalida respostas de caminho/servidor obsoletas. Para Tsunagu antigo, o adaptador só reutiliza `freeBytes` quando os caminhos de Downloads e Media são equivalentes; quando não consegue comprovar o volume, retorna capacidade desconhecida e a fila não é autorizada silenciosamente.
- Esta revisão foi de código e não substitui execução no Windows. Nenhuma medição local de CPU/RAM, troca de caminho, movimentação ou enfileiramento foi declarada como realizada.

### Heads, comparação e GitHub Actions

- Moku `work/windows-desktop`: HEAD documental `766c1883774c5c55be4ccc468ebbb5ab664b707d`; HEAD funcional imediatamente anterior `8523dee61a798ddfa67335762b39ad2df7948a1c). Comparação com `main`: **515 commits à frente / 0 atrás**; base/merge-base `e8b252e0890be2f6391604bee47e069190ad7607`.
- Moku Desktop Validation #433 (run `50546388293`, SHA funcional `8523dee...`): **success**. Moku Desktop Validation #434 (run `50547078651`, HEAD documental `766c188...`): **success**, incluindo diagnósticos Svelte/TypeScript, verificações de tradução, testes unitários e build de produção.
- Tsunagu `work/windows-desktop`: HEAD documental `8bd92c35aab195a788e8de663ac7d730d1893e6a`; HEAD funcional validado `c81a7ff33978f5cd4e411b987af1dfed696bde8f`. Comparação com `main`: **351 commits à frente / 0 atrás**; base/merge-base `0ff8d647c4ff88593045ee0fcbc123be2b468357`.
- Tsunagu CI push #364 (run `50546242318`) e PR #365 (run `50546248472`), no SHA funcional `c81a7ff...`: **success**. Backend `build / vet / test`, cross-compile e sandbox `gradle test` passaram.
- Tsunagu PR CI #366 (run `50547088197`), no HEAD documental `8bd92c3...`: **in progress** na última consulta. `build / vet / test` do backend e `gradle test` do sandbox passaram; o passo `cross-compile` ainda estava em execução. Não registrar o workflow como concluído até a confirmação final.
- Tsunagu PR #1 permanece **aberta, draft, base `main`**. Não mesclar. Nenhum commit desta etapa foi direcionado a `main` ou aos upstreams.
- Os dois `PROJECT_CONTEXT.md` continuam com conteúdo idêntico após a atualização. Os READMEs foram consultados e não exigiram alterações.

### Próxima tarefa e limites

- A próxima validação pendente continua sendo no Windows real: testar o caminho padrão e um caminho explícito, trocar/realocar Downloads, validar cenário em que Downloads e Media estão em volumes distintos, iniciar/repetir lotes, confirmar o aviso de pouco espaço e verificar que uma capacidade desconhecida bloqueia a fila até ser possível confirmar o volume.
- Medir separadamente CPU/RAM do WebView, backend Go e JVM em repouso e durante atividade. Não inferir ganhos de CPU/RAM a partir de intervalos teóricos ou do CI.
- Primeiro confirmar o encerramento do Tsunagu PR CI #366. Depois, executar a matriz manual no app já disponível, sem gerar um instalador apenas para mudanças pequenas. Não sobrescrever, importar ou modificar dados originais do Suwayomi.
- Nesta continuação não houve alteração funcional nem geração de instalador; foi feita auditoria do código, conferência do estado dos workflows e atualização documental sincronizada.

## 66. Testes isolados da compatibilidade de capacidade com Tsunagu antigo (19/12/2026)

### Moku — extração da regra para testes e cobertura multiplataforma

- A regra de fallback usada quando o servidor Tsunagu não reconhece `StorageInfo.downloadsFreeBytes` foi extraída de `storage.ts` para `src/lib/server-adapters/tsunagu/storageCompatibility.ts`, sem mudar a política de segurança da fila.
- `legacyDownloadsFreeBytes` só reutiliza `freeBytes` do servidor antigo se a categoria `downloads` e `mediaDir` apontarem para o mesmo caminho normalizado. Se um dos caminhos estiver ausente, ou Downloads tiver um caminho distinto, o resultado continua desconhecido (`null`); a guarda existente impede enfileirar com capacidade não confirmada.
- `sameStoragePath` foi tornada testável e passou a reconhecer caminhos UNC com barras normais (`//server/share`) como caminhos Windows. Caminhos Windows são comparados sem distinção de maiúsculas/minúsculas; caminhos POSIX continuam sensíveis a maiúsculas. A remoção de barras finais foi escrita sem regex ambígua, mantendo as raízes válidas.
- Novo arquivo `storageCompatibility.test.ts` cobre sete cenários: normalização de drive Windows, UNC, sensibilidade de caminhos POSIX, caminhos ausentes/em branco, fallback permitido quando os caminhos coincidem, bloqueio conservador para Downloads separado e capacidade desconhecida quando falta qualquer caminho.
- Commits Moku desta etapa:
  - `85f3122e1a66f2352c71f3be532e9c949fb600c1`: extração inicial do helper.
  - `38c1a4242f1da9ab11d922408694ce14c1cce350`: normalização segura de separadores finais.
  - `9e8a3b1b7bb4a7b30f261546a6f79399ca5262a5`: testes de compatibilidade Windows/UNC/POSIX e fallback.
  - `dfaf293d975963ca2ee25dd02da5e2abfdc58925`: integração do helper no adaptador de StorageInfo.
- Moku Desktop Validation #439 (run `50548501518`, SHA `dfaf293d975963ca2ee25dd02da5e2abfdc58925`): **success**. Passaram diagnósticos Svelte/TypeScript, verificações de tradução, testes unitários (incluindo os sete novos cenários) e build de produção. As execuções #436–#438 foram canceladas pela concorrência entre os commits intermediários; a execução final #439 no head funcional completo passou.

### Estado dos dois projetos e CI confirmado

- Moku `work/windows-desktop`: HEAD funcional `dfaf293d975963ca2ee25dd02da5e2abfdc58925`; comparação com `main`: **520 commits à frente / 0 atrás**; base `e8b252e0890be2f6391604bee47e069190ad7607`.
- Tsunagu `work/windows-desktop`: HEAD documental/PR `a7c88efb2b4e7ff6b2f13f35966fff0d6953c62e`; HEAD funcional permanece `c81a7ff33978f5cd4e411b987af1dfed696bde8f`; comparação com `main`: **352 commits à frente / 0 atrás**; base `0ff8d647c4ff88593045ee0fcbc123be2b468357`.
- Tsunagu PR CI #366 (run `50547088197`) e #367 (run `50547704871`): **success**. Ambos passaram backend `build / vet / test`, cross-compile e sandbox `gradle test`; #367 validou o HEAD documental `a7c88ef...`.
- Tsunagu PR #1 continua aberta, draft e com base `main`. Não mesclar. Nenhum repositório upstream ou branch `main` foi alterado.
- As duas cópias deste `PROJECT_CONTEXT.md` recebem este checkpoint com conteúdo byte a byte idêntico. O README de cada repositório foi relido; não houve mudança necessária.

### Próxima tarefa e validação ainda necessária

- Continuam pendentes os testes de runtime no Windows real para mudança/realocação de Downloads, volumes distintos, bloqueio e aviso de pouco espaço, além da medição de CPU/RAM separada entre WebView, backend Go e JVM. A suíte automatizada e o cross-compile não substituem essa validação.
- No Moku Test instalado, a próxima coleta antes de qualquer novo Setup continua sendo `Settings → Performance → Copy Measurements` depois de reproduzir abertura de obra e instalação/adição de extensão, junto com `Backend Log → Copy extension timings`. O plano `USER_FEEDBACK_AND_REMEDIATION_PLAN.md` continua proibindo gerar outro Setup antes desse diagnóstico, e não há necessidade de criar instalador para esta melhoria de cobertura.
- Nenhum instalador foi gerado. Nenhum banco, backup, biblioteca, capítulo, arquivo de mídia ou dado original do Suwayomi foi lido, importado, modificado ou sobrescrito nesta etapa.

## 67. Raiz de unidade Windows e ancestral Downloads sob symlink válido (19/12/2026)

### Moku — correção da normalização de caminhos Windows

- A revisão da nova função `sameStoragePath` encontrou uma distinção importante que não estava coberta: remover barras finais de `C:/` transformava a raiz do volume em `C:`, que no Windows é um caminho relativo à unidade, não a raiz.
- O normalizador agora preserva a barra da raiz de uma unidade Windows e continua removendo barras finais em diretórios comuns/UNC. O comportamento fica explícito no teste: `C:\\` equivale a `c:/`, mas não a `c:`.
- O teste de regressão foi adicionado em `src/lib/server-adapters/tsunagu/storageCompatibility.test.ts`; não há mudança no contrato GraphQL nem na regra conservadora de fallback.
- Commits Moku:
  - `f3cd98eadd018cff7754a38fbb45c0d1d8a63a8e`: preserva raiz da unidade durante normalização.
  - `f827e126a1cdbffc08920822042ee6e24664c2aa`: adiciona teste para raiz Windows versus caminho relativo.
- Moku Desktop Validation #442 (run `50548922930`, SHA `f827e126a1cdbffc08920822042ee6e24664c2aa`): **success**. Diagnósticos Svelte/TypeScript, tradução, testes unitários e build de produção passaram. O log confirma execução bem-sucedida do novo teste de raiz Windows e dos outros sete testes de compatibilidade do armazenamento.

### Tsunagu — pasta ausente abaixo de symlink válido

- Novo teste `TestExistingDirectoryAncestorUsesExistingSymlinkParent` em `backend/internal/api/graph/storage_test.go` cobre um `downloads_dir` ainda não criado abaixo de um symlink válido que aponta para diretório existente.
- O teste confirma que `existingDirectoryAncestor` seleciona o symlink-pai existente e que `diskStatsForDirectory` mede usando esse caminho, permitindo que as chamadas reais de estatística do sistema operacional sigam o link até o volume de destino. A criação do symlink é pulada somente quando o runner não oferece essa capacidade.
- A implementação de produção não foi alterada; a rejeição de symlink quebrado continua coberta pelo teste já existente.
- Commit Tsunagu: `21b2374155002a9353bf1cdbf970a1b3f175fff2` (`test(storage): cover missing downloads path beneath directory symlink`). A alteração contém somente o arquivo de teste.
- Tsunagu push CI #369 (run `50548979437`) e PR CI #370 (run `50548982797`), no SHA `21b2374...`: **in progress** na última consulta. Backend `build / vet / test` e sandbox `gradle test` estavam em execução; cross-compile ainda não havia começado. Não marcar como aprovado até conclusão dos dois workflows.

### Estado e próxima tarefa

- Moku `work/windows-desktop`: HEAD funcional `f827e126a1cdbffc08920822042ee6e24664c2aa`; comparação com `main`: **523 commits à frente / 0 atrás**; base `e8b252e0890be2f6391604bee47e069190ad7607`.
- Tsunagu `work/windows-desktop`: HEAD de teste `21b2374155002a9353bf1cdbf970a1b3f175fff2`; comparação com `main`: **354 commits à frente / 0 atrás**; base `0ff8d647c4ff88593045ee0fcbc123be2b468357`.
- Tsunagu PR #1 segue aberta, draft, base `main`, sem merge. Nenhum upstream ou branch `main` foi alterado.
- As duas cópias deste `PROJECT_CONTEXT.md` recebem esta seção com o mesmo conteúdo. Os dois READMEs foram relidos nesta continuação e não exigiram alterações.
- Ainda dependem de Windows real os testes de troca/realocação de Downloads, volumes separados, avisos de capacidade e medições CPU/RAM por processo. No Moku Test, não gerar Setup #19 antes de obter `Settings → Performance → Copy Measurements` e `Backend Log → Copy extension timings`, conforme o plano de remediação.
- Nenhum instalador foi gerado. Nenhum banco, backup, capítulo, mídia ou dado original do Suwayomi foi acessado ou modificado.

## 68. Fechamento dos testes de armazenamento e revisão do diagnóstico de abertura (19/12/2026)

### GitHub Actions — confirmação final
- Moku Desktop Validation #443 (run `50549144029`, commit documental `e6df7e518d0c5dd66ae5902698c8872d1f0f3e57`): **success**. O job de frontend concluiu Svelte/TypeScript, checagens de tradução, testes unitários e build de produção.
- Tsunagu CI push #369 (run `50548979437`) e PR #370 (run `50548982797`), no commit de teste `21b2374155002a9353bf1cdbf970a1b3f175fff2`: ambos **success**. Backend `build / vet / test`, cross-compile e sandbox `gradle test` passaram.
- Tsunagu PR CI #371 (run `50549154958`), no head documental `ce1deb84650dc4acc4a56727111c9198b5543a55`: **success** nos jobs backend/cross-compile e sandbox/Gradle.
- Assim, o teste de ancestral Downloads sob symlink válido está aprovado tanto no push quanto na PR; a atualização documental sincronizada também foi validada pela PR.
- Heads documentais atuais: Moku `e6df7e518d0c5dd66ae5902698c8872d1f0f3e57`; Tsunagu `ce1deb84650dc4acc4a56727111c9198b5543a55`. Heads funcionais correspondentes: Moku `f827e126a1cdbffc08920822042ee6e24664c2aa`; Tsunagu `21b2374155002a9353bf1cdbf970a1b3f175fff2`.
- Comparação com `main`: Moku **524 commits à frente / 0 atrás**, base `e8b252e0890be2f6391604bee47e069190ad7607`; Tsunagu **355 à frente / 0 atrás**, base `0ff8d647c4ff88593045ee0fcbc123be2b468357`.
- Tsunagu PR #1 continua aberta, draft, base `main`, head `work/windows-desktop`, sem merge. **Não mesclar.** Nenhum commit foi direcionado a `main` ou aos upstreams.

### Revisão estática adicional
- Foram relidos os dois `README.md` e os dois `PROJECT_CONTEXT.md`; antes deste registro, os contextos estavam byte a byte idênticos. Esta seção é acrescentada com conteúdo idêntico nos dois forks.
- Revisados novamente o helper e os testes de compatibilidade do Moku, o caminho `existingDirectoryAncestor` e os testes de capacidade do Tsunagu, além da instrumentação GraphQL/abertura de obra no Moku.
- Não foi encontrada outra correção de produção segura que possa ser justificada apenas por leitura estática. O teste novo do symlink não exigiu alterar a implementação de produção.
- No Moku, `series.metadata` mede a resolução/carregamento dos detalhes; `series.chapter_inventory` mede a leitura do inventário local e eventual sincronização; `graphql.failure.*` registra categorias sanitizadas. `series.resolve_media_id` aplica-se ao caminho de chaves legadas no formato `extension:sourceId`, portanto não precisa aparecer em toda abertura de obra.
- Limite do Moku Test #18: esse binário antecede a instrumentação mais nova de `repository_sync_perf` e a inclusão do caminho GraphQL `REQUEST_ERROR_PATH_*`. Não esperar esses campos nos relatórios da instalação #18; o erro GraphQL que ela exporta pode permanecer como categoria genérica.
- Não alterar resolvers nem o fluxo de carregamento por hipótese. O diagnóstico obrigatório continua sendo coletar no Moku Test #18 `Settings → Performance → Copy Measurements` após reproduzir a abertura problemática e uma instalação/adição de extensão/fonte, junto com `Backend Log → Copy extension timings`. Enviar somente os relatórios filtrados, não o log integral.

### Próxima etapa e limites
- Analisar os relatórios reais antes de escolher a correção da falha de detalhes e da lentidão de abertura/instalação; correlacionar operações GraphQL e amostras de cliente com as fases `extension_perf` do backend.
- Não gerar Setup #19 antes dessa análise; quando a build integrada for deliberada, agrupar a correção comprovada com as melhorias de desempenho e atualizar o pin do Tsunagu conforme os checkpoints anteriores. Distribuição Windows permanece somente Setup `.exe`.
- Nenhum instalador foi gerado nesta etapa. Nenhum banco, backup, biblioteca, capítulo, mídia ou dado original do Suwayomi foi lido, importado, modificado ou sobrescrito.

## 69. Allowlist dos caminhos GraphQL nos diagnósticos e CI atualizado (19/12/2026)

### Moku — endurecimento da sanitização de erros GraphQL
- A revisão de privacidade encontrou uma lacuna em `safeGraphQLFailurePath`: validar apenas o formato de identificador GraphQL não é suficiente, porque aliases também podem ser identificadores válidos e podem carregar texto arbitrário.
- A extração agora aceita apenas nomes presentes em uma allowlist fixa de campos do schema Tsunagu. Índices numéricos são ignorados; o primeiro segmento não reconhecido encerra o caminho. Assim, um alias desconhecido nunca é concatenado ao rótulo exportado, nem segmentos conhecidos que venham depois dele.
- Os caminhos fixos úteis continuam preservados, incluindo `media_sources_chapters` e os campos usados na resolução de detalhes/fontes. Se o caminho começar por um alias desconhecido, a categoria volta a `REQUEST_ERROR`, sem texto livre.
- Foram adicionados testes para alias GraphQL sintaticamente válido com texto personalizado depois de `media.sources` e para alias personalizado na raiz. Os testes existentes continuam cobrindo caminhos conhecidos, índices, caminho inválido, ausência de path e múltiplos erros.
- Commits Moku:
  - `8601e91a10fcb035aac3a89bb9555d270b7b037f`: allowlist explícita de campos no classificador.
  - `51043e5c1130fc0e4014d80d81cae32c90c24d16`: testes de regressão para aliases arbitrários.
- Moku Desktop Validation #446 (run `50551187496`, SHA `51043e5c1130fc0e4014d80d81cae32c90c24d16`): **success**. Svelte/TypeScript, verificações de tradução, testes unitários e build de produção passaram. A execução intermediária #445 foi cancelada quando o commit de testes substituiu o head; #446 é a validação completa final.

### Estado de CI e branches
- Moku `work/windows-desktop`: HEAD funcional/documental antes deste checkpoint `51043e5c1130fc0e4014d80d81cae32c90c24d16`; comparação com `main`: **527 commits à frente / 0 atrás**, base `e8b252e0890be2f6391604bee47e069190ad7607`.
- Tsunagu `work/windows-desktop`: HEAD documental `4d322186acc34a7b39ea6e887f0ed498d0e7355e); HEAD funcional de armazenamento `21b2374155002a9353bf1cdbf970a1b3f175fff2`; comparação com `main`: **356 commits à frente / 0 atrás**, base `0ff8d647c4ff88593045ee0fcbc123be2b468357`.
- Tsunagu PR CI #372 (run `50550852195`, head documental `4d322186acc34a7b39ea6e887f0ed498d0e7355e`): sandbox/Gradle **success**; backend build/vet/test **success**; cross-compile ainda **in progress** na última consulta. Não marcar #372 como concluído até o workflow terminal.
- Tsunagu PR #1 permanece **aberta, draft, base `main`**, sem merge. Não mesclar.

### Diagnóstico de runtime já existente e coleta que falta
- O relatório `measurements.json` de `2026-12-19T12:52:32.999Z` já foi recebido e analisado no checkpoint 32; continha 701 requisições e duas falhas. O diagnóstico identificou `SyncRepositories` em 10.221 ms, `InstalledExtensions` em 6.952 ms na primeira carga e duas falhas GraphQL de `Media` ainda classificadas genericamente como `REQUEST_ERROR`. **Não pedir ao usuário que reenvie esse JSON antigo.**
- O relatório anterior não traz a decomposição do servidor. Continua faltando `Backend Log → Copy extension timings` da execução que reproduziu instalação/adição de extensão ou fonte; esse relatório filtrado permite comparar lookup, cache/download, banco e sandbox sem copiar o log integral.
- A instalação Moku Test #18 não contém os ajustes mais novos de telemetria GraphQL `REQUEST_ERROR_PATH_*` nem a instrumentação `repository_sync_perf`; não esperar esses campos dela. O patch de allowlist também só estará disponível numa build frontend posterior.
- Não alterar resolvers por hipótese nem gerar outro Setup antes de examinar o material que falta e agrupar a correção funcional com melhorias necessárias. A distribuição Windows continua limitada ao Setup `.exe`.

### Segurança e continuidade
- Os dois `PROJECT_CONTEXT.md` foram lidos e estavam byte a byte idênticos antes desta atualização; esta seção é aplicada com o mesmo texto nos dois forks.
- README dos dois projetos conferidos novamente nesta continuação; não exigiram mudanças.
- Nenhum instalador foi gerado. Nenhum banco, backup, capítulo, mídia ou dado original do Suwayomi foi lido, importado, modificado ou sobrescrito. Nenhum commit foi direcionado a `main` ou upstream.

## 70. Comparação real de artefatos de extensão, descarte de plugins e diagnóstico GraphQL mais informativo (20/12/2026)

### Tsunagu — atualização e descarte corretos de extensões
- A revisão do ciclo de instalação encontrou que install(sourceFile, ...) e installFromUrl(...) tratavam um artefato como atualizado só porque o tamanho coincidia. APK/JAR/JS diferentes com exatamente o mesmo comprimento podiam preservar a extensão anterior em disco e em memória.
- O Tsunagu agora compara os bytes do arquivo existente com o arquivo de origem (ou com os bytes baixados) antes de pular a cópia e manter a instância carregada. A comparação local usa Files.mismatch após validar arquivo e tamanho; a comparação com os bytes baixados lê em blocos e confere o conteúdo integral.
- A revisão do descarte encontrou também que ExtensionRegistry.evict fechava apenas o classloader. Plugins de novel JavaScript implementam AutoCloseable e mantêm um contexto GraalVM e executor próprios; as fontes descartáveis de variantes de idioma também precisam ser liberadas.
- O helper de descarte agora fecha cada instância em LoadedExtension.sources que implemente AutoCloseable e depois fecha o classloader quando ele é Closeable. As falhas de fechamento continuam isoladas via runCatching, para não interromper a substituição/desinstalação.
- Commits Tsunagu:
  - 3fba8eafd3cc5b5bc0d9da413ee1dcf21291f30b: compara conteúdo de artefatos ao decidir se instalação pode ser ignorada.
  - 959d21518c8b990ffb12525184e6b4146fb93cd3: testa arquivos distintos com mesmo tamanho e comparação de bytes baixados.
  - ca0e1640b9ce47128ae7d63f7eac434c7f30b8f9: fecha instâncias AutoCloseable das fontes ao fazer eviction.
  - fca42866597a0a9b38aac000bd3dda87fa97e04a: adiciona teste para descarte das variantes e classloader.
  - f6d509d72c02a40d0069939815a8b0f9965861a9: ajuste inicial da fixture de classloader no teste.
  - 7d994875abf985f90ce1e0e46523a1291b705ecf: fixture implementa explicitamente java.io.Closeable, corrigindo o erro Kotlin "close overrides nothing".
- O primeiro head após os testes de lifecycle (f6d509d...) teve uma falha legítima de compilação em compileTestKotlin: a fixture derivava de ClassLoader, mas não implementava Closeable ao sobrescrever close(). O backend passou; a falha era apenas de compilação de teste. A interface foi adicionada explicitamente no commit seguinte; não mascarar nem omitir essa tentativa falha no histórico.
- Tsunagu CI push #384 (run 50564140766) e PR #385 (run 50564144425), ambos no head final 7d994875...: success. Nos dois workflows passaram gradle test, backend build / vet / test e cross-compile, incluindo encerramento dos jobs. O Gradle compilou e executou ExtensionRegistryContentTest e ExtensionRegistryLifecycleTest.
- Os workflows intermediários #382/#383 no SHA f6d509d... falharam somente pelo erro de fixture acima. Os workflows #378–#381 em commits intermediários anteriores foram aprovados; a confirmação de head é #384/#385.
- PR Tsunagu #1 segue aberta, draft, base main, head 7d994875..., sem merge. Não mesclar.

### Moku — caminho GraphQL diagnóstico mais informativo sem vazar aliases
- A sanitização GraphQL introduzida no checkpoint 69 já aceitava apenas campos fixos do schema; nesta continuação, foi aprimorada para examinar vários GraphQL errors e escolher o caminho sanitizado com maior profundidade, em vez de retornar o primeiro caminho superficial.
- O limite permanece em dez erros, cinco campos permitidos por caminho e allowlist fixa. Índices numéricos são ignorados; aliases/campos desconhecidos interrompem a extração, então texto arbitrário continua fora dos diagnósticos.
- O teste novo apresenta caminhos media, media.sources[0].chapters e um caminho mais longo com alias privado; o diagnóstico escolhido é REQUEST_ERROR_PATH_media_sources_chapters, sem incluir o alias.
- Commits Moku:
  - 0cd31c990fd21662b757a479516777bab5fa57f8: prefere o caminho GraphQL seguro mais informativo entre múltiplos erros.
  - e8ae5ab8604827b450d096ddbc32007f62e4966e: teste para escolher caminho sanitizado mais profundo.
- Moku Desktop Validation #449 (run 50564266715, head e8ae5ab...): success. Diagnósticos Svelte/TypeScript, traduções, testes unitários e build estático/de produção passaram. O log confirma execução do novo teste "prefers the most informative sanitized path across GraphQL errors".

### Heads, branches, PR e documentação
- Moku work/windows-desktop: HEAD funcional validado antes da sincronização documental, e8ae5ab8604827b450d096ddbc32007f62e4966e; nesse ponto, comparação com main: 530 commits à frente / 0 atrás, merge-base e8b252e0890be2f6391604bee47e069190ad7607.
- Tsunagu work/windows-desktop: HEAD funcional validado antes da sincronização documental, 7d994875abf985f90ce1e0e46523a1291b705ecf; nesse ponto, comparação com main: 363 commits à frente / 0 atrás, merge-base 0ff8d647c4ff88593045ee0fcbc123be2b468357.
- Os commits de documentação deste checkpoint avançam cada branch sem alterar os heads funcionais. Tsunagu PR #1 permanece aberta/draft, com a documentação sincronizada no head, e não foi mesclada. Nenhum commit foi enviado a main ou aos repositórios upstream.
- Os dois README.md e os dois PROJECT_CONTEXT.md foram relidos nesta continuação. Antes do checkpoint 70, as cópias de PROJECT_CONTEXT.md tinham blob SHA 71386200ff56bc1c23c54cb022f58314390e3a82, 5103 linhas e conteúdo byte a byte idêntico. Esta seção deve ser aplicada com texto idêntico nos dois forks.
- Nenhum instalador foi gerado. Nenhum banco, backup, biblioteca, capítulo, arquivo de mídia ou dado original do Suwayomi foi lido, importado, modificado ou sobrescrito.

### Diagnóstico do Moku Test e próximos limites
- O measurements.json baseline já recebido em 19/12/2026 e analisado no checkpoint 32 não deve ser solicitado novamente.
- A coleta ainda pendente é Backend Log → Copy extension timings durante reprodução de instalação/adição de extensão ou fonte. Para validar a instrumentação atual, também é útil um novo Settings → Performance → Copy Measurements depois de reproduzir a abertura problemática e a instalação. Enviar apenas os relatórios filtrados, não o log integral.
- O Moku Test #18 antecede a instrumentação de repository_sync_perf e REQUEST_ERROR_PATH_*; não esperar esses campos no binário #18.
- Não alterar resolvers, carregamento de obras ou fluxo de instalação por hipótese. Setup #19 continua bloqueado até análise dos relatórios reais e agrupamento das correções comprovadas. Quando houver build integrada, distribuir somente o Setup .exe; não gerar portátil ZIP.
- Ainda dependem de runtime no Windows real: validar atualização de extensão com artefato diferente e mesmo tamanho, remoção/substituição de plugin JavaScript sem resíduos de thread/contexto, teste de armazenamento em volumes distintos e medições CPU/RAM separadas de WebView/backend/JVM. CI e testes de unidade não substituem essas medições.


## 71. Leases para o ciclo de vida completo das extensões e cleanup de carregamento (20/12/2026)

### Tsunagu — evitar fechamento de extensão durante RPCs
- Foi identificada uma condição de corrida: métodos gRPC obtinham uma referência por registry.get() e continuavam usando fontes enquanto install/uninstall podia executar eviction e fechar a fonte ou o classloader.
- Adicionado ExtensionAccessGate com ReentrantReadWriteLock justo e ExtensionLease idempotente:
  - Chamadas RPC mantêm lease de leitura até terminar a operação.
  - install, installFromUrl, uninstall e invalidações de extensões carregadas usam acesso exclusivo; eviction só fecha recursos depois que as chamadas ativas liberam seus leases.
  - acquire reconhece packageName@sourceId, reutiliza gates existentes durante atualização/remoção e não cria entradas permanentes para IDs desconhecidos.
  - acquireAll percorre extensões carregadas em ordem determinística e libera aquisições parciais se alguma falhar.
- ExtensionServiceImpl passou a proteger os 12 callsites anteriormente baseados em registry.get(): dez métodos RPC de acesso à extensão e os helpers handle/handleAnime. A enumeração listLoadedExtensions agora mantém leases enquanto constrói a resposta.
- loadExtensions e peekExtension agora usam installAndUse: a serialização dos metadados/protobuf é executada dentro do lock exclusivo da instalação, sem devolver fontes para uso posterior à liberação do lock.
- A revisão final confirmou que ExtensionServiceImpl não tem mais acessos diretos a registry.get(), registry.list() ou registry.install(); os caminhos usados são acquire/withExtension, acquireAll, installAndUse e uninstall.
- ExtensionAccessGateTest verifica que o writer aguarda uma chamada de leitura ativa e que novas leituras aguardam o término da operação exclusiva.

### Tsunagu — limpeza em falhas de carregamento e handles APK
- ExtensionLoader agora fecha o URLClassLoader se o carregamento de APK/JAR falhar depois de sua criação, preservando a exceção original. Em caso de sucesso, mantém o classloader aberto para a extensão instalada.
- ExtensionLoaderLifecycleTest cobre fechamento em falha, ausência de fechamento em sucesso e preservação da falha original mesmo quando close() também lança exceção.
- Os dois callsites que criam ApkFile para ler metadados/manifests agora usam use, fechando o parser antes de continuar.
- Commits funcionais desta continuação:
  - 93f00d93b2637e03e18659e42076ecb9a051e5df — serializa atualização/remoção com chamadas ativas.
  - b33ce620015eb90c545d27c55d9417a409449b89 — leases ao longo das operações gRPC.
  - 51ed0a36bb2d54df7946847b7453e67de07c6a05 — read/write gate e lease.
  - fcc44279dd60d20aae6c61bc7c2bd81b4f2893a5 — teste de concorrência.
  - 41d3eaf267c08d7f31703733388e47534ad33928 e 46841cf85f33af6d197a00ab34eb5e834937cd16 — visibilidade interna e formatação dos leases.
  - 17100bea3757fa21d1c96f9086ef8e7a1cb6b98b e ae594172d4702af760b99ad053755940d7e32a91 — cleanup do classloader e teste.
  - a2b61369277ad844ff4c034704d876883e369a1b — fechamento de ApkFile.
  - 1d86ec9acc8efa79c3429fc0d52965a23e34d6ab — não reter gates para IDs desconhecidos.
  - 132b55266e94c3680f2574e4ae308b1fe10a3701 — remove aviso de nulabilidade do teste.
  - 0d831132cf9991bcaf6d6783a35cdb6377ef935a e 41c81ba920682db502cfafac68f7f8c003b35b9c — lease para a enumeração de extensões carregadas.
  - cbf584582c6b20f960deb1b8732168c78251fbe8 e e0e4592e93d4cf2573c9dbd024aade35edbaa229 — mantêm conversão de resposta de load/peek dentro da seção exclusiva.
  - 1a2d7e2bd263025a294005a82867fa8e2e3d6bed — remove variável obsoleta em peekExtension.
- Validação no head funcional 1a2d7e2bd263025a294005a82867fa8e2e3d6bed:
  - Tsunagu push #411 (run 50586827548) e PR #412 (run 50586832922): jobs sandbox/gradle test e backend build / vet / test concluíram com sucesso nos dois workflows.
  - O passo cross-compile do backend ainda estava em execução na última verificação; não registrar o workflow completo como sucesso até seu encerramento.
  - O log do Gradle não mostrou mais o aviso de safe-call desnecessário em ExtensionAccessGateTest. Permanecem avisos preexistentes em outros arquivos.
- PR Tsunagu #1 permanece aberta, draft, base main, sem merge; não mesclar.

### Branches, segurança e próximos limites
- Antes do commit documental deste checkpoint, Moku work/windows-desktop estava 532 commits à frente de main e 0 atrás; merge-base e8b252e0890be2f6391604bee47e069190ad7607. Seu HEAD continua e1bce1b178da8d42c6a21f583bf2fed1c9485a79.
- Antes do commit documental deste checkpoint, Tsunagu work/windows-desktop estava 381 commits à frente de main e 0 atrás; merge-base 0ff8d647c4ff88593045ee0fcbc123be2b468357. Seu HEAD funcional era 1a2d7e2bd263025a294005a82867fa8e2e3d6bed.
- Os dois PROJECT_CONTEXT.md devem continuar byte a byte idênticos; esta seção foi aplicada com texto idêntico nos dois forks.
- Nenhum commit foi enviado a main ou aos repositórios upstream. A PR #1 não foi mesclada.
- Nenhum Setup/instalador foi gerado. Nenhum banco, backup, biblioteca, capítulo, arquivo de mídia ou dado real do Suwayomi foi lido, importado, modificado ou sobrescrito.
- Setup #19 do Moku continua bloqueado até analisar os relatórios atuais: Backend Log → Copy extension timings durante reprodução da instalação/adição de extensão ou fonte; também é útil um novo Settings → Performance → Copy Measurements. Não solicitar novamente o measurements.json baseline já recebido.
- A validação de runtime no Windows continua pendente: atualização de artefato com mesmo tamanho e bytes diferentes, remoção/substituição de plugin JS, volumes de armazenamento distintos e medições CPU/RAM separadas de WebView/backend/JVM. CI não substitui teste manual real no Windows.


## 72. Fechamento de caches transitórios e referências de classloader (20/12/2026)

### Tsunagu — ciclo de vida dos gates e APIs de extensão
- Head funcional atual: `eb50275f62069539ee6b627cd7f7e76545e2d734`.
- O conjunto iniciado no checkpoint 71 foi aprofundado até o head atual:
  - `ExtensionAccessGate` agora conta referências retidas por leitores, escritores e waiters; `ExtensionRegistry` cria/reutiliza/remove o gate atomicamente via operações `ConcurrentHashMap.compute`.
  - Gates ociosos são removidos apenas depois que o último holder/waiter libera sua referência, evitando vazamento permanente por ID e evitando que uma chamada nova use um segundo lock enquanto uma atualização aguarda no primeiro.
  - Liberação combinada de gate/lease é idempotente.
  - `loadLocks` são removidos ao fazer eviction; loaders e acessores que devolviam `LoadedExtension` sem lease foram tornados privados/internos ou removidos. Os caminhos usados pelo serviço ficam em `acquire`, `acquireAll`, `installAndUse` e `uninstall`.
  - `ExtensionLoader.load` e `NovelPluginLoader.load` são internos; `LoadedExtension` é interno. `ExtensionRegistry.get/load/list` não são APIs públicas.
  - Os métodos `install` e `installFromUrl` que devolviam objetos após liberar o lock foram removidos; o caminho de download HTTP obsoleto foi retirado do registro.
- `GetSource.unregisterAllSources()` usa a mesma limpeza por extensão do unload/replace, executada sob o gate exclusivo.

### Tsunagu — limpeza de objetos e locks transitórios
- Durante replace, unload e invalidação legada, sob o gate exclusivo, são removidos:
  - Objetos transitórios de manga, anime, capítulo e episódio em `EntryModelCache`, incluindo variantes `packageName@sourceId`.
  - Requisições HTTP guardadas por `PageRequests`, inclusive variantes.
  - Mapas de memos em memória de `MemoStore`; os arquivos JSONL em disco permanecem intactos e são relidos sob demanda.
  - Locks em memória de `PluginStorage`; os arquivos JSON persistentes dos plugins permanecem intactos.
  - Mutexes por entrada em `EntryOperationLocks`, compartilhados entre instâncias de `ExtensionServiceImpl` e removidos por extensão/variante.
- A rotina é chamada em `loadExtensions`, `peekExtension`, `unloadExtension` e `GetSource.unregisterAllSources`, antes de descartar o objeto antigo e ainda dentro da seção exclusiva.
- Foram adicionados testes para limpeza de modelos, requisições, memos, locks do armazenamento de plugins e serialização de operações por entrada entre instâncias de serviço.

### Tsunagu — evitar referências fortes a classloaders e completar cleanup
- `AnimeVideoLoader` usa chaves fracas por classe e valores booleanos, evitando que o cache de detecção de hosters prenda classes de extensões.
- `NovelSources` usa chaves fracas e referências fracas aos métodos refletidos (com sentinel negativo estável), evitando que o cache de detecção de fontes novel mantenha classloaders vivos.
- `NovelPluginLoader.buildPlugin` fecha o contexto GraalVM se qualquer etapa da inicialização falhar; o caminho de sucesso mantém o contexto vivo para o plugin.
- O cleanup de JAR/APK, `URLClassLoader`, `ApkFile` e leases do checkpoint 71 continua aplicado.
- A revisão dos principais caches/reflection helpers não encontrou outro mapa estático que retenha diretamente classes/métodos de extensões.

### Teste Go de AttachSandbox
- O teste `TestStartDeferredThenAttach` não libera mais uma porta efêmera antes de testar um host inválido. Mantém um listener no endereço reservado e fecha conexões sem oferecer o serviço gRPC.
- Isso elimina a janela em que outro pacote de `go test ./...` poderia reutilizar a porta e fazer o teste passar incorretamente.
- Falha intermediária observada em PR #427: `TestStartDeferredThenAttach` reportou `AttachSandbox succeeded with no host listening` devido à reutilização possível da porta liberada. A alteração está em `6d84cfda840c8dd3ffc0327127dc26b7c31c0012` e o head atual passou.
- Também houve uma falha intermediária de compilação sandbox em uma execução de commit parcial (referência `clearExtension` ainda não presente naquele commit da sequência de alterações); ela foi corrigida antes do head atual e não permanece no código.

### Validação atual e limites
- Tsunagu push #487 (run `50601257275`) e PR #488 (run `50601261665`), no mesmo head `eb50275f62069539ee6b627cd7f7e76545e2d734`: **success** em todos os jobs:
  - `sandbox / gradle test`.
  - `backend / build / vet / test`.
  - `backend / cross-compile`.
- Histórico funcional relevante após o checkpoint 71 inclui:
  - `6d84cfda840c8dd3ffc0327127dc26b7c31c0012` — teste de attach sem corrida de porta.
  - `88792ccfdd8b05bdcb29102bad2bb2e16ebc6a71` — restringe mutações do registro ao módulo.
  - `2f27b7e144dc69048a4a59d93077c810fe5d1f7e`, `ee091831cb9c58ca460d8a6dfbf376900df9905d`, `ae72c1928e5931dee4e2abcb8036fbea5dc70b39` e `eb50275f62069539ee6b627cd7f7e76545e2d734` — referência/remoção segura de gates e teste de retenção/idempotência.
  - `6171ba614fdb86fe99ca7c58406f12bd47034f9b`, `f8c5e81b073c3603bc7e2fceb85c2c83347324aa`, `9b3aaf894217841ad59c812b67e2829f936cd57b`, `12d39df211cfd8fe57061f3cafcfd3d8df912730` — limpeza do cache em memória de memos, preservando JSONL e testes.
  - `7a5b682c8c98fd0fef24a88d0a4ef03062199860`, `2c0c98582edaf670d7a26a60456dd6dd5ce2405e`, `5baae13b6a9973487281c605a4c8b01c1742700e` — caches de reflexão associados ao ciclo de vida das classes.
  - `dbf6af0636db4bde685c7729955e6a3fb9063f32`, `c9cc4113c8c250df5919e56af2d400a7c551d19f`, `b4c71b022f1542812f3c577f9d430583c5f5257a`, `35673c15b303270f415864420f4fe063df708a43`, `0d424fb0f957c26fe1472ee15a2e09c454887cf9` — locks compartilhados por entrada e testes.
  - `7b439d5fba520c268bdf9f9d5607e5325eabeb53`, `475872a6895a47ae64b43cb4746fb2f20e28e9cc`, `0ad9dc8599ddf876aaca2f9c5e7723ae34b057c3`, `b346bcce89e9d13b7b05dfc8ed29da586f658510` — descarte de locks transitórios do armazenamento novel, preservando arquivos.
- Branches antes do commit documental deste checkpoint:
  - Moku `work/windows-desktop`: 533 commits à frente de `main`, 0 atrás; merge-base `e8b252e0890be2f6391604bee47e069190ad7607`; HEAD `e69e2d7caee5df18dc9f0edbffb0939545a3cad2`.
  - Tsunagu `work/windows-desktop`: 427 commits à frente de `main`, 0 atrás; merge-base `0ff8d647c4ff88593045ee0fcbc123be2b468357`; HEAD funcional `eb50275f62069539ee6b627cd7f7e76545e2d734`.
- PR Tsunagu #1 permanece aberta, draft, base `main`, sem merge. Nenhuma alteração foi enviada a `main` ou aos repositórios upstream.
- Os `PROJECT_CONTEXT.md` de Moku e Tsunagu permanecem obrigatoriamente byte a byte idênticos.
- Nenhum Setup/instalador foi gerado. Nenhum banco, backup, biblioteca, capítulo, arquivo de mídia ou dado real do Suwayomi foi modificado.
- Setup #19 do Moku permanece bloqueado até analisar os relatórios reais atuais: Backend Log → Copy extension timings durante reprodução da instalação/adição de extensão ou fonte; também é útil novo Settings → Performance → Copy Measurements. Não solicitar novamente o baseline `measurements.json` já recebido.
- A validação de runtime no Windows continua pendente; CI e testes Linux não substituem teste manual no Windows nem comprovam melhoria de CPU/RAM.


## 73. Eviction do mutex de lazy-load após falha de extensão (20/12/2026)

### Tsunagu — fechar o último caso de retenção por ID
- Head funcional atual: `31c592b154e9795ec66484390652b7ea85f73632`.
- `ExtensionRegistry.get()` já removia `pendingFiles[packageName]` quando um carregamento preguiçoso falhava, mas mantinha o objeto de sincronização em `loadLocks`.
- Agora o caminho de falha também executa `loadLocks.remove(packageName, lock)` enquanto ainda está dentro do bloco sincronizado. Waiters que já capturaram o lock antigo terminam nele; futuras chamadas não retêm o objeto depois que não existe mais arquivo pendente.
- Novo teste `ExtensionRegistryLifecycleTest.failedLazyLoadReleasesItsLoadLockAndAccessGate` injeta um artefato ausente em `pendingFiles`, aciona `acquire()` e confirma que o arquivo pendente, o mutex por ID e o gate de acesso são removidos após a falha.
- Commits:
  - `8b19e6ab518e6788b6bc9ed4482e3a8f73611095` — libera o lock lazy após falha de carregamento.
  - `31c592b154e9795ec66484390652b7ea85f73632` — teste de regressão para lock e gate.

### Validação do head 31c592b
- Tsunagu push #491 (run `50662965844`) e PR #492 (run `50662970177`) estão no head `31c592b154e9795ec66484390652b7ea85f73632`.
- Nos dois workflows, o job sandbox / `gradle test` concluiu com sucesso.
- Nos dois workflows, backend / `build / vet / test` concluiu com sucesso.
- Backend / `cross-compile` ainda estava em execução na última consulta; não marcar os workflows como totalmente aprovados até o encerramento.
- O PR #492 passou pela compilação e testes sandbox com o teste de regressão novo incluído; os logs do Gradle confirmam `BUILD SUCCESSFUL`.

### Branches e segurança neste checkpoint
- Antes do commit documental deste checkpoint:
  - Moku `work/windows-desktop`: 534 commits à frente de `main`, 0 atrás; merge-base `e8b252e0890be2f6391604bee47e069190ad7607`; HEAD `5f4b25c762a748eec26f4fcc9c361e4602e289e4`.
  - Tsunagu `work/windows-desktop`: 430 commits à frente de `main`, 0 atrás; merge-base `0ff8d647c4ff88593045ee0fcbc123be2b468357`; HEAD funcional `31c592b154e9795ec66484390652b7ea85f73632`.
- PR Tsunagu #1 continua aberta, draft, base `main`, sem merge. Nenhuma alteração foi enviada a `main` ou aos repositórios upstream.
- Os `PROJECT_CONTEXT.md` continuam obrigatoriamente byte a byte idênticos.
- Nenhum Setup/instalador foi gerado. Nenhum banco, backup, biblioteca, capítulo, mídia ou dado real do Suwayomi foi modificado.
- Setup #19 do Moku permanece bloqueado até analisar os relatórios reais atuais: Backend Log → Copy extension timings durante reprodução da instalação/adição de extensão ou fonte; também é útil novo Settings → Performance → Copy Measurements. Não solicitar novamente o baseline `measurements.json` já recebido.
- A validação manual de runtime no Windows continua pendente; CI e testes Linux não substituem execução real no Windows nem comprovam melhoria de CPU/RAM.

## 74. Cobertura concorrente das chamadas enfileiradas após falha de lazy-load (20/12/2026)

### Tsunagu — teste de regressão concorrente
- Commit: `5d4cb3190a83572ddff8d744f9a473784c93ded9` — `test(sandbox): cover queued callers after failed lazy load`.
- O teste `ExtensionRegistryLifecycleTest.failedLazyLoadReleasesItsLockForAlreadyQueuedCallers` substitui a verificação de uma única chamada por um cenário concorrente:
  - Oito threads de worker enviam dezesseis tentativas de aquisição para o mesmo ID.
  - O teste segura o monitor por ID até que todos os workers estejam enfileirados no mesmo lock de lazy-load.
  - A primeira tentativa falha porque o JAR de fixture não existe; as chamadas que já aguardavam devem terminar sem carregar uma extensão inexistente.
  - Ao final, `pendingFiles`, `loadLocks` e `accessGates` precisam estar sem entrada para esse ID.
- A alteração é somente de teste. O código de produção do registry, a lógica de instalação/remoção e os arquivos persistentes de PluginStorage não foram modificados nesta etapa. O teste usa diretório temporário e o remove ao terminar.
- Validação no mesmo commit:
  - Tsunagu push #494 (run `50675663864`): **success**.
  - Tsunagu PR #495 (run `50675669686`): **success**.
  - Nos dois workflows passaram `sandbox / gradle test`, `backend / build / vet / test` e `backend / cross-compile`.
  - O log do job sandbox no push encerrou com `BUILD SUCCESSFUL`.
- PR Tsunagu #1 segue aberta como draft, base `main`, head `5d4cb3190a83572ddff8d744f9a473784c93ded9`, sem merge.

### Estado de Moku nesta etapa
- HEAD da branch: `f20996211952560ec4d1be857c249eb377a3a767` (checkpoint documental 73); nenhum arquivo funcional do Moku foi alterado nesta etapa.
- Moku Desktop Validation #454 (run `50663772950`): **success** em Svelte/TypeScript, validação de traduções, testes unitários e build de produção.
- A tarefa de diagnóstico do Moku Test continua bloqueada até receber/analisar os relatórios filtrados: `Settings → Performance → Copy Measurements` após reproduzir abertura/instalação e `Backend Log → Copy extension timings`. O baseline `measurements.json` já recebido anteriormente não deve ser solicitado novamente. Não gerar Setup #19 antes desse diagnóstico.

### Branches, documentação e limites
- Heads após a implementação de teste e antes deste commit documental:
  - Moku `work/windows-desktop`: `f209962119525560ec4d1be857c249eb377a3a767`, 535 commits à frente / 0 atrás de `main`; merge-base `e8b252e0890be2f6391604bee47e069190ad7607`.
  - Tsunagu `work/windows-desktop`: `5d4cb3190a83572ddff8d744f9a473784c93ded9`, 432 commits à frente / 0 atrás de `main`; merge-base `0ff8d647c4ff88593045ee0fcbc123be2b468357`.
- Antes da atualização, os dois `PROJECT_CONTEXT.md` tinham o mesmo blob SHA `7cab3670e8ae278c6e479cfe8b7cbe3ea6492f51` e conteúdo byte a byte idêntico. Esta seção e o cabeçalho atualizado são aplicados com o mesmo conteúdo nos dois forks.
- Nenhum instalador foi gerado. Nenhum banco, backup, biblioteca, capítulo, arquivo de mídia ou dado original do Suwayomi foi lido ou modificado nesta etapa.
- Nenhum commit foi enviado a `main` ou aos repositórios upstream. Não mesclar a PR #1 do Tsunagu.
- Próxima tarefa: continuar a auditoria delimitada do ciclo de vida de extensões no Tsunagu, uma hipótese/teste por vez. No Moku, preservar o bloqueio de novas alterações de abertura/instalação/performance até analisar os relatórios do Moku Test.

## 75. Cobertura integrada de leases, remoção e instalação idempotente de extensões (20/12/2026)

### Tsunagu — integração entre registry e ciclo de vida
- Foram adicionados dois testes em `sandbox/src/test/kotlin/tsunagu/registry/ExtensionRegistryLifecycleTest.kt`:
  - Commit `7829c6402df06422e9a86099d0eff6e9667a5766` — `uninstallWaitsForActiveLeaseBeforeClosingExtensionResources`: cria uma extensão carregada com fonte/classloader rastreáveis, adquire um lease, inicia `uninstall()` em outra thread e comprova que o writer fica bloqueado; callback, fechamento dos recursos e exclusão do artefato só ocorrem depois que o lease é liberado. Também verifica a remoção do gate ocioso.
  - Commit `1b398ac627a57114201f46d50cb98e86acab408e` — `identicalArtifactKeepsLoadedExtensionWithoutEviction`: comprova que `installAndUse()` com bytes idênticos preserva a mesma instância carregada, não executa `beforeReplace`, não fecha fonte/classloader e remove o gate exclusivo temporário.
- A alteração é exclusivamente de testes. Nenhum código de produção do registry/loader foi alterado nesta etapa; os fixtures usam diretórios temporários e são removidos.
- Validação no head final `1b398ac627a57114201f46d50cb98e86acab408e`:
  - Push #50691520457 e PR #50691524693 estão em execução.
  - Push #50691520457 e PR #50691524693 concluíram com **success** no head `1b398ac627a57114201f46d50cb98e86acab408e`, incluindo `sandbox / gradle test`, `backend / build / vet / test` e `backend / cross-compile`.
  - O workflow documental anterior Tsunagu PR #496 (run `50690732698`) concluiu com **success** após Gradle, build/vet/test e cross-compile.
- PR Tsunagu #1 continua aberta como draft, base `main`, head `1b398ac627a57114201f46d50cb98e86acab408e`, sem merge.

### Estado de Moku
- Nenhum arquivo funcional do Moku foi alterado.
- Desktop Validation #455 (run `50690723380`) concluiu com **success** em diagnósticos Svelte/TypeScript, validação de traduções, testes unitários e build de produção.
- Setup #19 continua bloqueado até análise dos relatórios filtrados do Moku Test: `Settings → Performance → Copy Measurements` após reproduzir abertura/instalação e `Backend Log → Copy extension timings`. O baseline `measurements.json` anterior não deve ser solicitado novamente.

### Branches, documentação e limites
- Heads antes dos commits documentais deste checkpoint:
  - Moku `work/windows-desktop`: `241cd98c96739d00ef4392b713a0e312477241a7`, 536 commits à frente / 0 atrás de `main`; merge-base `e8b252e0890be2f6391604bee47e069190ad7607`.
  - Tsunagu `work/windows-desktop`: `1b398ac627a57114201f46d50cb98e86acab408e`, 435 à frente / 0 atrás de `main`; merge-base `0ff8d647c4ff88593045ee0fcbc123be2b468357`.
- Antes desta atualização, ambos os `PROJECT_CONTEXT.md` tinham o mesmo blob SHA `bc641034b3b0e83be1b15ddd8b23e9283c22bf17` e conteúdo byte a byte idêntico. Esta seção e o cabeçalho são aplicados com texto idêntico nos dois forks.
- Nenhum instalador/Setup foi gerado. Nenhum banco, backup, biblioteca, capítulo, arquivo de mídia ou dado original do Suwayomi foi lido ou modificado.
- Nenhum commit foi enviado a `main` ou aos repositórios upstream. Não mesclar a PR #1 do Tsunagu.
- Próxima continuidade: aguardar o resultado integral dos workflows do head `1b398ac` e prosseguir a auditoria de ciclo de vida do Tsunagu com base em lacunas concretas. No Moku, não fazer correções de abertura/instalação/performance sem os relatórios do Moku Test.

## 76. Auditoria de prontidão para a próxima build integrada Moku Test (20/12/2026)

### Validação automatizada concluída
- Moku Desktop Validation #456 (run `50691687230`), no commit documental `16918b334de99f78c1d0e254e0c5b895e3b0e84e`: **success** em Svelte/TypeScript, traduções, testes unitários e build de produção.
- Tsunagu head funcional `1b398ac627a57114201f46d50cb98e86acab408e`:
  - Push #50691520457: **success** em `sandbox / gradle test`, `backend / build / vet / test` e `backend / cross-compile`.
  - PR #50691524693: **success** nos mesmos três jobs.
- Tsunagu head documental da PR #1 `79b3e373074bcd67514a060b43f621bfd9886a1f`: PR CI #50691696722 **success** em Gradle, backend build/vet/test e cross-compile.
- Os dois testes novos permanecem somente em `ExtensionRegistryLifecycleTest.kt`: espera do uninstall por lease ativo e preservação da extensão quando o artefato recebido tem bytes idênticos. Nenhum código de produção foi alterado nesta etapa.
- PR Tsunagu #1 segue aberta como draft, base `main`, sem merge.

### Estado funcional: o que já está implementado
- As frentes principais do Moku registradas no plano estão implementadas e aprovadas por CI: busca global por fonte, filtros nativos/Tags, separação Popular vs. pesquisa global, variantes de idioma, histórico recente por extensão, contagens/análise conservadora de capítulos, abertura progressiva de detalhes, Quick Add com escolha de pasta, migração individual e migração em lote multi-fonte com seleção manual, persistência, retomada e retry.
- Também estão no código: diagnósticos de biblioteca/duplicatas/fontes, heurísticas para configurações de credenciais, Home responsiva ao zoom, instrumentação local de desempenho e gestão Managed/External do FlareSolverr.
- Isso significa que não há uma grande reescrita de produto pendente antes da próxima build. A principal diferença entre “implementado no código” e “pronto para uso” agora é a validação integrada real no Windows. A matriz manual continua necessária para filtros, idiomas, navegação/scroll, migração e bookmarks, pastas, Home/zoom, credenciais e FlareSolverr.
- Limites deliberados que não devem ser tratados como defeitos sem evidência: a busca de correspondências em lote percorre até três páginas por fonte e retém um conjunto limitado de candidatos; o detector de lacunas ignora decimais/especiais e só afirma intervalos quando a numeração oferece evidência confiável; os diagnósticos de capas identificam referências ausentes, não fazem uma verificação de rede de cada imagem.

### Bloqueio real da próxima instalação
- O usuário testou o Setup #18 e confirmou que continuam: falha ao abrir detalhes completos/obra (incluindo erro interno e conteúdo parcialmente vindo do cache), inventário de capítulos indisponível e lentidão maior no carregamento de obras e na instalação/adição de extensões.
- Não corrigir por hipótese e não gerar outra instalação antes de analisar os relatórios filtrados do Moku Test:
  1. `Settings → Performance → Copy Measurements`, depois de reproduzir a abertura da obra problemática e uma instalação/adição de extensão ou fonte.
  2. `Backend Log → Copy extension timings`, depois de reproduzir a instalação/adição.
- Não solicitar novamente o `measurements.json` baseline já recebido. Não pedir o log integral. A build #18 antecede parte da instrumentação nova; campos ausentes dessa versão não devem ser interpretados como medições zeradas nem como prova de que uma etapa não ocorreu.
- A análise deve separar falha de resolução/GraphQL/detalhes de lentidão de extensão e de trabalho secundário; somente depois aplicar correção ligada à evidência.

### Preparação da próxima build e testes restantes
- O workflow `.github/workflows/windows-test-build.yml` está funcional, mas atualmente fixa Tsunagu em `a8d7406eaa0aa3fe61ca2de2515eb07aa8114f02`, anterior ao ciclo de vida/limpeza e testes recentes. Quando o diagnóstico liberar a build integrada, atualizar o pin para a revisão Tsunagu revisada e validada — no estado deste checkpoint, `1b398ac627a57114201f46d50cb98e86acab408e` — e compilar backend e sandbox do mesmo SHA.
- A build de validação deve continuar sendo **Moku Test**, Windows x64, com identificador/diretório próprios e distribuição somente por Setup `.exe`. Não gerar portátil ZIP, não instalar sobre o Moku normal e não importar/apontar para a biblioteca original do Suwayomi.
- Após o novo Setup, executar uma única bateria integrada: abrir obra/detalhes/leitor e inventário; busca Keyword/Popular/Tag/Source com filtros/idiomas e retorno preservando estado; instalação por catálogo/URL/arquivo; migração em lote com vários destinos, escolha manual, cancelamento, retry e fechar/reabrir; Quick Add/pastas; FlareSolverr Managed/External/shutdown; Home em 100/125/150/200% e 1920×1080/2560×1080; atualização de extensão com mesmo tamanho e bytes diferentes; substituição de plugin JS; troca de caminho/volume de Downloads.
- Medir CPU/RAM separadamente para WebView, backend e JVM, em repouso e durante ações, além de comparar cache frio/quente. Nenhuma alegação de melhora numérica deve ser feita sem as medições Windows reais.
- Heads antes deste checkpoint documental: Moku `16918b334de99f78c1d0e254e0c5b895e3b0e84e`, 537 commits à frente / 0 atrás de `main`; Tsunagu `79b3e373074bcd67514a060b43f621bfd9886a1f`, 436 à frente / 0 atrás. Merge-bases permanecem Moku `e8b252e0890be2f6391604bee47e069190ad7607` e Tsunagu `0ff8d647c4ff88593045ee0fcbc123be2b468357`.
- As duas cópias do `PROJECT_CONTEXT.md` devem permanecer byte a byte idênticas. Nenhum Setup foi gerado; nenhum dado original do Suwayomi foi lido ou modificado; `main` e upstreams continuam intocados.

### Próxima tarefa
- Aguardar/analisar os dois relatórios filtrados do Moku Test para fechar o único bloqueio de diagnóstico que impede a próxima build integrada. Em paralelo, manter a auditoria do Tsunagu baseada em falhas/lacunas reproduzíveis, sem acrescentar testes redundantes por volume.
