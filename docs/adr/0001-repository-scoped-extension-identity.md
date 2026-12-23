# ADR-0001 — Identidade de extensões isolada por repositório

**Status:** direção arquitetural aprovada para implementação; nenhuma migration ou mudança funcional iniciada neste ADR.  
**Data:** 22/12/2026  
**Escopo:** Tsunagu (SQLite, API, sync e sandbox) + Moku Desktop (catálogo e uso das extensões).  
**Branches:** somente \`work/windows-desktop\` nos forks \`mYagoSec/Tsunagu\` e \`mYagoSec/Moku\`.

## 1. Contexto confirmado no código

A implementação atual trata \`packageName\` como identidade global em várias camadas:

- \`extensions.package_name\` tem UNIQUE global, embora a tabela já possua \`repository_id\`.
- \`extension_source_variants\` usa a chave primária \`(package_name, source_id)\`.
- A identidade de \`media_sources\` não inclui a origem do repositório; \`GetMediaSourceByIdentity\`, relink e variantes procuram por package/source sem escopo de repositório.
- \`UpsertExtension\` impede outro repositório de assumir um packageName já existente; \`applyRepoIndex\` trata \`sql.ErrNoRows\` como pacote pertencente a outro repositório e o ignora.
- Install, update e uninstall recebem packageName. Os locks, os caminhos de cache e os arquivos de artefato também são nomeados por packageName.
- O registry JVM indexa arquivos pendentes e extensões carregadas por packageName; o ID de variante atual é \`packageName@sourceId\`.
- O catálogo Moku deduplica por packageName+idioma, agrupa nomes sem repositoryId e mantém vários mapas/ações por packageName.
- As chaves atuais do Moku Sync identificam fontes e capítulos por packageName/externalId, sem repositório.

Logo, um filtro na interface ou uma nova coluna isolada não resolve. Dois APKs que declaram o mesmo packageName podem sobrescrever/ocultar o registro ou ser confundidos no runtime, cache, preferências e sync.

## 2. Objetivos e invariantes

1. Duas entradas de mesmo packageName em repositórios diferentes são extensões distintas e selecionáveis.
2. Instalar, atualizar, desinstalar, carregar, descarregar, procurar, navegar e guardar preferências sempre apontam para a entrada escolhida.
3. Duas extensões com o mesmo packageName podem executar no mesmo processo JVM, cada uma com seu classloader, sem compartilhar estado por engano.
4. A origem de cada fonte de uma obra permanece identificável mesmo depois de a extensão ser desinstalada ou o repositório ser arquivado.
5. Repositórios podem ter IDs numéricos locais diferentes entre dispositivos; Moku Sync precisa de uma identidade estável e reproduzível.
6. A identidade antiga de títulos, progresso, capítulos, bookmarks, sessões e aliases já sincronizados não pode ser reescrita em massa.
7. Bancos existentes devem migrar sem perder obras, capítulos, downloads, progresso, pastas, histórico, trackers, preferências ou referências.
8. Colisões e ambiguidades devem gerar erro explícito, nunca seleção automática de um proprietário.
9. A mesma extensão publicada em dois repositórios continua sendo duas entradas independentes, mesmo se os APKs tiverem bytes idênticos. Compartilhamento físico de bytes é uma otimização futura, não parte da primeira implementação.

## 3. Modelo de identidade decidido

### 3.1 Repositório: chave estável entre dispositivos

Adicionar uma chave estável, versionada, calculada a partir da URL do índice que o usuário adicionou:

\`repository_key = "repo:v1:" + hex(SHA-256(canonical_index_url))\`

A canonicalização será deliberadamente conservadora:

- aparar espaços externos;
- normalizar scheme e hostname para minúsculas;
- remover a porta padrão de HTTP/HTTPS;
- remover fragmento e userinfo (credenciais em username/password);
- preservar path e query exatamente, sem reescrever rotas ou parâmetros que possam ter significado para o servidor.

O hash evita colocar URL ou credenciais em chaves de sync/log. A chave não depende do ID SQLite local nem do nome editável do repositório. Repositórios diferentes ou URLs-espelho diferentes permanecem separados, mesmo que publiquem o mesmo conteúdo.

Trade-off explícito: URLs com query tokens diferentes (ou aliases/path diferentes) terão chaves diferentes. A primeira versão exige a mesma URL lógica nos dispositivos pareados; um ID estável fornecido pelo próprio repositório ou uma associação manual pode ser considerado depois. Não inferir que dois índices são iguais pelo nome, host ou packageName.

A instalação local de APK continuará usando uma namespace reservada, por exemplo \`local:sideload:v1\`, separada de qualquer repositório remoto.

### 3.2 Extensão: identidade composta no catálogo e identidade local no runtime

- No banco, a regra passa a ser UNIQUE em \`(repository_id, package_name)\`, nunca em packageName isolado.
- O ID GraphQL/SQLite da linha Extension continua sendo um ID local opaco. Ele será usado para endereçar as operações do cliente, não como identidade compartilhada por Moku Sync.
- Cada registro recebe também um \`runtime_id\` aleatório, persistente e local (UUID). Ele identifica os arquivos e a instância carregada no sandbox. Não é derivado do packageName e não é compartilhado entre dispositivos.
- O packageName declarado dentro do APK/JAR permanece intacto como metadado de compatibilidade da extensão. Ele deixa de ser a chave primária do registry.
- Configuração e preferências que hoje dependem de packageName devem ser auditadas e migradas para a identidade composta estável (repository_key + packageName), ou para o ID local quando forem estritamente de runtime.

O ID numérico local e o runtime_id não substituem a identidade estável de repositório usada em fontes/sync.

### 3.3 Variantes de idioma/source

A identidade de uma variante passa a ser:

\`(repository_key, package_name, source_id)\`

Isso preserva variantes com Source IDs iguais em APKs de repositórios diferentes. O vínculo com a Extension local pode continuar por FK local, mas a chave de proveniência sobrevive quando essa FK fica NULL.

### 3.4 Fonte de uma obra

Adicionar a cada \`media_sources\`:

- \`repository_key\` (nullable para origem histórica desconhecida);
- \`repository_name\` snapshot para exibição após arquivamento/remoção;
- manter packageName, externalId e legacy_source_id/sourceId já existentes.

A identidade nova de fonte é:

\`(repository_key, package_name, legacy_source_id, external_id)\`

A restrição/índice único deve incluir essa tupla quando repository_key for conhecido. Registros antigos sem origem recuperável permanecem com repository_key NULL e não podem ser associados automaticamente por packageName.

A consulta da fonte retorna o nome atual do repositório quando a linha ainda existe e, como fallback, o nome snapshot. No Moku, a fonte mostrará extensão + repositório; quando a origem não existir nos dados antigos, exibirá “origem não registrada”. O nome da extensão continuará aparecendo mesmo se não instalada.

## 4. Ciclo de vida do repositório: arquivar em vez de apagar

A exclusão atual move extensões instaladas para Sideloaded e remove outras por cascade. Isso destrói a proveniência que precisamos preservar e mistura origens diferentes.

A operação de remover um repositório deve passar a arquivá-lo:

- marcar \`archived_at\` (ou estado equivalente);
- ocultá-lo da lista normal de repositórios e parar sincronização/descoberta do índice;
- manter a linha do repositório, suas extensões instaladas e a chave original;
- manter as fontes e variantes vinculadas àquele repository_key;
- extensões já instaladas continuam funcionando; não são movidas para Sideloaded;
- adicionar novamente a mesma URL/key reativa o registro arquivado, atualiza os metadados do índice e reconecta somente as fontes da mesma identidade;
- uma remoção física/purga de metadados, caso venha a existir, será uma ação separada e explícita.

A namespace Sideloaded continua exclusiva para APK/JAR instalado manualmente. Essa mudança impede que dois repositórios com o mesmo packageName sejam colapsados quando um deles for arquivado.

## 5. Backend, GraphQL e sandbox

### API

- Manter \`Extension.id\` como identificador local opaco e expor \`repositoryId\`/metadados do repositório.
- Adicionar mutações endereçadas por Extension ID para instalar, atualizar e desinstalar.
- Atualizar o Moku para usar essas mutações e IDs, nunca packageName sozinho.
- Manter temporariamente os wrappers antigos por packageName para compatibilidade: só podem executar quando houver exatamente uma correspondência; se houver duas ou mais, devem retornar erro explícito de ambiguidade.
- Consultas de catálogo, disponibilidade, atualização e preferências devem ser filtradas/endereçadas pela identidade composta. Não usar packageName para escolher a extensão silenciosamente.

### Cache e arquivos

- Cache de APK/JAR, nome de arquivo no diretório do sandbox, locks, fila de instalação e estado de update devem ser namespaced por runtime_id.
- Na primeira migração, mapear os artefatos legados \`packageName-version.ext\` para a linha única que existia no schema antigo. Renomear de forma atômica; se a correspondência ou destino não for inequívoco, preservar o arquivo antigo e reportar diagnóstico, sem sobrescrever outro artefato.
- Artefatos novos de duas extensões com packageName igual nunca compartilham caminho mutável.

### Sandbox JVM

- O ExtensionRegistry deve indexar pendingFiles, extensões carregadas, locks e gates por runtime_id.
- O RPC continua aceitando um ID interno, mas passa a enviar runtime_id; a variante pode continuar sendo endereçada como runtime_id + sourceId.
- LoadedExtension mantém separadamente runtime_id e packageName declarado no APK.
- O caminho do arquivo usa runtime_id. O loader deve validar que o packageName declarado coincide com os metadados esperados da linha do banco.
- Testar classloaders independentes com dois APKs que declaram o mesmo packageName, inclusive quando contêm versões diferentes das mesmas classes.

## 6. Moku Sync: codec v2 e negociação obrigatória

IDs SQLite e runtime_id são locais e nunca devem entrar no CRDT.

Para identidades novas, introduzir um codec de chave v2 versionado e não ambíguo (tuplas serializadas canonicamente, com encoding seguro, não concatenação simples de campos livres):

- source key: repository_key + packageName + sourceId + externalId;
- chapter key: source key + chapter externalId;
- títulos novos usam uma sync_key derivada da primeira fonte v2;
- títulos existentes conservam exatamente sua sync_key v1, seus aliases e registros CRDT atuais. Não reescrever chaves antigas durante a migration;
- ao mudar a fonte ativa, a sync_key congelada do título continua estável, como no contrato atual.

**Bloqueio de compatibilidade:** peers antigos interpretam chaves por packageName e podem descartar uma chave v2 que não entendam. Antes de transmitir operações v2, o protocolo Moku Sync precisa anunciar/negociar capacidade de source identity v2. Se o outro dispositivo não suportar, não enviar operações v2 nem fingir sucesso; retornar estado/erro explícito pedindo atualização do peer. O sync legado continua operando enquanto não houver dados que exijam a capacidade nova.

A implementação dessa negociação depende de uma auditoria específica do handshake/versão do serviço de sync antes de alterar o formato das operações. Essa prova técnica é obrigatória; não implementar v2 apenas mudando os delimitadores das chaves.

## 7. Backup e dados antigos

- Backup SQLite completo preserva repository_key, runtime_id, fontes e snapshots.
- Mihon/Tachiyomi \`.tachibk\` não contém identidade de repositório. Ao importar, preencher a origem apenas quando houver uma correspondência única e verificável; se dois repositórios puderem corresponder, manter origem desconhecida e permitir associação explícita depois.
- Backfill da migration só pode usar relações ainda verificáveis: Extension atual → Repository atual → repository_key. Para registros cujo extension_id já foi perdido ou movido para Sideloaded antes do snapshot, repository_key permanece NULL/unknown.
- Nunca inferir origem por nome de extensão, packageName, idioma, URL externa ou repositório que por acaso estiver instalado.
- Reinstalação/relink só pode reanexar fontes por repository_key + packageName + sourceId; não pelo packageName isolado.

## 8. Migração SQLite e compatibilidade

A migration precisa ser planejada como reconstrução controlada, não como uma sequência de ALTERs improvisados:

1. Preflight: contar linhas, verificar referências, detectar colisões em variantes/fontes e guardar diagnóstico sem alterar dados.
2. Rebuild de \`extensions\` para remover UNIQUE(package_name) e criar UNIQUE(repository_id, package_name), preservando IDs e todas as colunas/índices/triggers.
3. Rebuild/índices de \`extension_source_variants\` para incluir repository_key na chave primária e preservar variantes sem FK.
4. Adicionar repository_key/repository_name em media_sources; backfill pelo join ainda confiável; criar índice de identidade por repositório/package/source/externalId.
5. Adicionar runtime_id único às extensões existentes; gerar valores distintos e persistentes.
6. Adicionar archived_at/estado do repositório e ajustar exclusão, listagem, reativação e FK semantics para não mover instalações/remover proveniência.
7. Atualizar triggers, queries sqlc, resolvers, importadores e relink para usar as novas chaves.
8. Executar foreign_key_check, comparar row counts e validar integridade de capítulos, downloads, progresso, pastas, history, trackers e sync.

O migrador atual já tem mecanismo especial para rebuild com foreign keys desativadas e validação posterior. A nova migration precisa entrar explicitamente nesse fluxo. Não alterar bancos reais manualmente nem usar a base do usuário como laboratório.

Linhas históricas sem repository_key não devem receber uma chave inventada. Um registro desconhecido é um estado válido, não um erro a ser “corrigido” por heurística.

## 9. Matriz obrigatória de aceitação

1. Dois índices diferentes publicam o mesmo packageName, sourceId e externalId; ambos aparecem e permanecem selecionáveis.
2. Instalar ambos, com APKs idênticos e depois com APKs diferentes; ambos carregam, pesquisam, abrem detalhes/capítulos e são atualizados/desinstalados sem afetar o outro.
3. Classloaders, arquivos, cache, preferências e locks permanecem isolados.
4. Duas variantes de idioma no mesmo APK continuam funcionando; sourceIds iguais em repositórios diferentes não colidem.
5. Arquivar um repositório não desativa as extensões instaladas nem muda sua origem; re-adicionar a mesma URL reativa o registro correto.
6. Fontes antigas com origem verificável recebem repository_key; fontes sem evidência continuam “origem não registrada”.
7. A janela de fontes e a biblioteca mostram extensão/repositório, inclusive para extensões removidas.
8. Moku Sync entre duas instalações com IDs locais diferentes resolve a mesma repository_key; source order, add/remove, split/merge, progresso, bookmarks e capítulos permanecem consistentes.
9. Um peer sem suporte v2 recebe bloqueio explícito quando a sessão precisaria transmitir essas chaves; nenhuma operação é descartada silenciosamente.
10. SQLite snapshot e \`.tachibk\` são testados; a importação ambígua nunca escolhe um repositório por conta própria.
11. Migrations partem de cópias de bancos anteriores, são idempotentes no startup e passam foreign_key_check com row counts preservados.

## 10. Ordem de implementação

1. Criar helpers puros de canonicalização/repository_key e codec source/chapter v2, com testes, sem tocar no banco.
2. Provar handshake/capabilities do Moku Sync e o isolamento real de dois classloaders com packageName igual. Se qualquer prova falhar, ajustar o desenho antes da migration.
3. Implementar migrations e queries do banco, preservando os IDs locais e adicionando chaves de repositório/runtime.
4. Atualizar serviços Tsunagu, cache, operações GraphQL e registry JVM.
5. Atualizar Moku: catálogo, grouping/dedupe, ações por Extension ID, filtros, preferências e exibição da proveniência.
6. Implementar negociação Sync v2 e compatibilidade v1 sem reescrever títulos já sincronizados.
7. Fechar backup/importação, cenários archive/re-add e a matriz integral de regressão.
8. Só considerar concluído após CI completo e testes integrados com dois repositórios reais de teste.

## 11. Não objetivos desta primeira entrega

- Deduplicação física de APKs idênticos.
- Trocar packageName dentro dos APKs ou modificar extensões de terceiros.
- Inferir que dois repositórios são mirrors pelo nome/host/conteúdo.
- Recuperar origem de registros históricos que já perderam a relação com o repositório.
- Suportar múltiplos APKs sideloaded com o mesmo packageName dentro da namespace local:sideload; isso é separado do requisito de repositórios remotos.

## 12. Critério de segurança do projeto

Nenhuma migration de produção começa antes de os helpers de identidade, o handshake de sync e a prova de classloader terem testes próprios. Nenhum dado do usuário é usado para validar a migration. Nenhum Setup é produzido por protótipo parcial. A implementação segue em blocos completos e só avança quando a etapa anterior prova que não quebra identidade, dados ou leitura.


## 13. Resultado da primeira auditoria de viabilidade (22/12/2026)

- O endpoint de peer `/api/sync/v1/peer/hello` já existe, mas responde apenas o node ID. O pairRequest/pairResponse e ExchangeRequest/ExchangeResponse atuais não carregam versão nem capabilities.
- Direção escolhida para negociação: o hello passa a anunciar capacidades públicas do protocolo; o cliente novo faz preflight antes de qualquer Exchange que possa enviar source keys v2. O ExchangeRequest também carrega as capacidades do chamador, para que o servidor novo possa recusar o envio de v2 a clientes antigos que iniciem a conexão. A recusa precisa ser explícita (idealmente HTTP 409) e sem aplicar/emitir operações v2. Se nenhum dado v2 existir, o sync v1 continua permitido sem exigir novo pareamento.
- O runner atual usa HTTPPeer diretamente em watchers e push; a implementação deve acrescentar uma verificação de capabilities antes do primeiro Exchange da sessão. O servidor também precisa validar as capabilities recebidas antes de incluir operações v2 na resposta; a proteção é bidirecional.
- O sandbox já cria um ChildFirstURLClassLoader novo por chamada de ExtensionLoader.load, com o JAR/APK como URL própria. A classe de uma extensão não presente no classpath do sistema pode ser definida independentemente por cada loader. A limitação confirmada é o ExtensionRegistry: maps pendingFiles/extensions/loadLocks/accessGates usam packageName; loadAll faz peekPackageName e sobrescreve a entrada; load() também registra por packageName. O trabalho principal será mudar a identidade no registry e nos nomes de arquivo/RPC, não substituir o mecanismo base de classloader.
- Foram adicionados três arquivos no Tsunagu, sem migration e sem alteração de runtime: `backend/internal/repository/identity.go` e `identity_test.go` implementam/testam a chave hash canônica; `sandbox/src/test/kotlin/tsunagu/loader/ChildFirstURLClassLoaderTest.kt` compila duas classes de mesmo FQCN em diretórios diferentes e verifica que os dois classloaders mantêm definições e valores separados.
- Commits da prova: helper `518a51ee`, teste Go `8ba9f241`, teste JVM `abe12eb9`. Actions push `51213081647` e PR `51213086101` estavam em andamento na última consulta (backend e sandbox); não declarar o teste aprovado até ambos terminarem.
- Nenhuma migration, mudança GraphQL, modificação de ExtensionRegistry ou operação de usuário foi executada neste bloco. O teste JVM prova isolamento de classloaders, não ainda coexistência ponta a ponta no registry; esse segundo teste depende da implementação de runtime_id.
