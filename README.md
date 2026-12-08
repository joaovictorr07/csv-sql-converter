# CSV SQL Converter

[![Live Demo](https://img.shields.io/badge/Demo%20ao%20vivo-csv--sql--converter.vercel.app-4f46e5?logo=vercel&logoColor=white)](https://csv-sql-converter.vercel.app/)
[![CI](https://github.com/joaovictorr07/csv-sql-converter/actions/workflows/ci.yml/badge.svg)](https://github.com/joaovictorr07/csv-sql-converter/actions/workflows/ci.yml)
![Angular 21 Zoneless](https://img.shields.io/badge/Angular-21%20Zoneless-dd0031?logo=angular&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6?logo=typescript&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

**Acesse a aplicação no ar:** [csv-sql-converter.vercel.app](https://csv-sql-converter.vercel.app/)

Aplicação web em Angular 21 (zoneless) para transformar arquivos CSV em scripts SQL relacionais. O projeto roda **100% no navegador**, não possui backend e não envia os CSVs para servidores externos.

O objetivo é oferecer um fluxo configurável em 3 etapas (**Importação → Configuração → Resultado SQL**) para gerar scripts `CREATE TABLE`, `INSERT`, `UPDATE` e `DELETE` com tipagem, relacionamentos pai/filho, FKs entre arquivos e validações bloqueantes contra scripts inconsistentes.

## Destaques

- **Processamento 100% client-side**: privacidade total sem backend ou envio de dados para terceiros.
- **Fluxo guiado em 3 etapas**: Importação, Configuração e Resultado SQL com navegação por teclado e foco gerenciado.
- **Upload de múltiplos CSVs**: arraste e solte ou selecione vários arquivos com detecção automática e configuração de delimitador por arquivo.
- **Mapeamento e tipagem de colunas**: renomeação/normalização de identificadores SQL, seleção de colunas e tipagem (`texto`, `inteiro`, `decimal` e `booleano`) com tratamento configurável de booleanos.
- **Geração de DDL e DML**: suporte a `CREATE TABLE IF NOT EXISTS` (isolado ou combinado antes do `INSERT`, ordenando pais antes de filhos), `INSERT`, `UPDATE` e `DELETE`.
- **Chaves e relacionamentos**: PK simples ou composta, ID incremental automático, tabela pai/filha a partir do mesmo CSV e FK entre arquivos CSV diferentes.
- **Validações em duas camadas**: preflight antes da geração e validação linha a linha com bloqueio de inconsistências preservando o último SQL válido.
- **Web Worker dedicado**: geração SQL executada em segundo plano sem travar a thread principal, com métricas de linhas, tamanho do script e tempo de execução.
- **Exportação e UX**: cópia para a área de transferência, download direto de arquivo `.sql`, suporte a idiomas (**PT-BR / EN**), **tema claro/escuro** e respeito a `prefers-reduced-motion`.

## Privacidade E Execução Local

Os arquivos CSV são lidos pelo navegador e processados no client-side. Não há API, backend, banco remoto ou upload para terceiros no fluxo de conversão.

Essa decisão simplifica o deploy e preserva a privacidade dos dados usados na demonstração. O projeto gera scripts SQL, mas não executa comandos em banco de dados.

## Demonstração Rápida

![Demonstração do fluxo relacional de pedidos e itens](docs/assets/demo-pedidos.gif)

Arquivos prontos para teste em `examples/`:

- [`produtos.csv`](examples/produtos.csv): fluxo simples completo com delimitador `;`, decimais, inteiros, booleanos e chave primária.
- [`departamentos.csv`](examples/departamentos.csv): geração SQL simples mínima.
- [`pedidos.csv`](examples/pedidos.csv): tabela pai (`pedidos`) e filha (`itens_pedido`) a partir do mesmo CSV com deduplicação lógica, ID incremental e tipagem completa.
- [`pagamentos.csv`](examples/pagamentos.csv): tabela filha externa relacionada a `pedidos.csv` via `codigo_pedido` (FK entre arquivos diferentes).
- [`assinaturas.csv`](examples/assinaturas.csv): tabela pai e filha a partir do mesmo CSV com PK composta.
- [`descontos-assinatura.csv`](examples/descontos-assinatura.csv): FK entre arquivos com PK composta (`assinaturas.csv`).
- [`descontos-assinatura-invalido.csv`](examples/descontos-assinatura-invalido.csv): validação bloqueante de relacionamento.

![Tela inicial com processamento local](docs/assets/01-upload.png)

Roteiro sugerido:

1. Acesse [csv-sql-converter.vercel.app](https://csv-sql-converter.vercel.app/) (ou rode localmente em `http://localhost:3000`).
2. Importe `examples/departamentos.csv`.
3. Gere SQL com a configuração padrão para demonstrar o fluxo simples.
4. Importe `examples/assinaturas.csv`.
5. Confirme a tabela principal como `assinaturas`.
6. Selecione a PK composta com `competencia`, `conta_codigo` e `plano_codigo`.
7. Habilite o ID automático com coluna `id`.
8. Ative "Gerar tabela filha a partir deste mesmo CSV".
9. Configure a tabela filha como `assinatura_cobrancas` e a FK como `assinatura_id`.
10. Inclua na filha as colunas `item_codigo`, `valor_cobranca` e `recorrente`.
11. Gere SQL para demonstrar filhos referenciando o pai pelo ID incremental.
12. Importe `examples/descontos-assinatura.csv`.
13. Configure a tabela como filha externa de `assinaturas.csv`.
14. Mapeie `competencia`, `conta_codigo` e `plano_codigo` para a chave lógica do pai.
15. Gere SQL para demonstrar FK entre arquivos.
16. Repita com `examples/descontos-assinatura-invalido.csv` para mostrar a validação bloqueando uma chave sem registro pai correspondente.

![SQL simples gerado](docs/assets/02-simple-sql.png)

![Configuração pai e filha](docs/assets/03-parent-child-config.png)

## Casos De Uso Documentados

### CSV Completo de Produtos (Delimitador ;, Múltiplos Tipos e UPDATE)

Use `produtos.csv` para demonstrar todas as funcionalidades do fluxo simples:

- Delimitador `;` com detecção automática.
- Tabela SQL renomeada para `tb_produtos`.
- Tipagem completa: `preco_unitario` (decimal), `estoque_qtd` (inteiro), `em_promocao` (booleano formatado como `TRUE/FALSE`).
- Renomeação de coluna (`em_promocao` -> `promocao_ativa`).
- Exclusão de coluna (`notas_auditoria` desmarcada para não constar no SQL).
- Habilitação de ID automático iniciando em `1001`.
- Seleção de PK (`codigo_sku`) e alternância imediata entre `INSERT` e `UPDATE` (com geração da cláusula `WHERE` correspondente).

### CSV Simples Para INSERT

Use `departamentos.csv` para mostrar o caminho mais curto: importar, revisar nomes/tipos e gerar `INSERT`.

Configuração recomendada:

- Tabela SQL: `departamentos`.
- PK: `codigo`.
- Tipo de `codigo`: inteiro.
- Tipo de `ativo`: booleano.
- Tratamento booleano: `TRUE/FALSE` ou numérico, conforme o SQL desejado.

### Pedidos e Itens de Pedido (Pai/Filha no mesmo CSV + FK externa)

Use `pedidos.csv` (e opcionalmente `pagamentos.csv`) para demonstrar o fluxo relacional completo com um domínio de e-commerce simples de acompanhar:

1. **Pai/filha no mesmo CSV (`pedidos.csv`)**:
   - Tabela principal: `pedidos` (mantenha `codigo_pedido`, `cliente_email`, `data_pedido`, `status` e desmarque as colunas de item).
   - PK de agrupamento: `codigo_pedido`.
   - ID automático: habilitado, coluna `id`, início em `1`.
   - Tratamento booleano: `TRUE/FALSE`.
   - Tabela filha: `itens_pedido`, FK `pedido_id` apontando para o ID automático do pai.
   - Colunas da filha: `sku`, `produto`, `quantidade` (inteiro), `valor_unitario` (decimal) e `em_promocao` (booleano).
   - Opcional: marque **Incluir CREATE TABLE antes do INSERT** para emitir o DDL (`PRIMARY KEY` e `FOREIGN KEY`) seguido dos `INSERT` deduplicados.
2. **FK entre arquivos diferentes (`pagamentos.csv` → `pedidos.csv`)**:
   - Importe `pagamentos.csv` junto com `pedidos.csv`.
   - Em `pagamentos`, configure **Relacionar com tabela pai de outro CSV** selecionando `pedidos` e mapeando `codigo_pedido` -> `codigo_pedido`.
   - Defina a FK como `pedido_id` e configure os tipos: `parcelas` (inteiro), `valor_pago` (decimal) e `aprovado` (booleano).

### Tabela Pai E Filha No Mesmo CSV (PK Composta)

Use `assinaturas.csv` quando uma linha do CSV contém dados de duas entidades: a entidade principal da assinatura por competência/conta/plano e a entidade filha de cobranças vinculadas.

Configuração recomendada:

- Tabela principal: `assinaturas`.
- PK composta: `competencia`, `conta_codigo`, `plano_codigo`.
- ID automático: habilitado, coluna `id`, início em `1`.
- Tabela filha: `assinatura_cobrancas`.
- FK da filha: `assinatura_id`.
- Colunas da filha: `item_codigo`, `valor_cobranca`, `recorrente`.
- Tipos: `valor_cobranca` como decimal e `recorrente` como booleano.

Esse fluxo demonstra deduplicação lógica do pai e geração de registros filhos apontando para o pai gerado.

### FK Entre Arquivos Diferentes

Use `descontos-assinatura.csv` como tabela filha externa de `assinaturas.csv`.

Configuração recomendada:

- Tabela filha: `descontos_assinatura`.
- Tabela pai: `assinaturas.csv`.
- Mapeamento da chave lógica:
  - `competencia` -> `competencia`
  - `conta_codigo` -> `conta_codigo`
  - `plano_codigo` -> `plano_codigo`
- Destino da referência: ID automático do pai ou PK selecionada do pai, conforme a demo.

Esse fluxo demonstra que a geração pode resolver relacionamentos entre arquivos diferentes antes de montar os `INSERT`.

### Validação Bloqueante

Use `descontos-assinatura-invalido.csv` para demonstrar erro de relacionamento. O arquivo contém uma chave que não existe no pai, então a geração deve ser bloqueada e o painel de erros deve indicar que não foi possível encontrar o registro pai.

## Angular Zoneless

O projeto usa Angular 21, standalone components, Signals e detecção de mudanças sem Zone.js. Embora o modo zoneless já seja o padrão para novas aplicações no Angular 21, o bootstrap mantém `provideZonelessChangeDetection()` explícito para deixar a decisão arquitetural visível no código.

O `zone.js` não faz parte das dependências, dos polyfills ou dos testes. Todos os componentes usam `ChangeDetectionStrategy.OnPush` e notificam mudanças por mecanismos reconhecidos pelo Angular:

- Signals lidos nos templates são atualizados com `set()` ou `update()`.
- `computed()` representa estado derivado sem copiar valores entre Signals.
- Eventos de template notificam o Angular automaticamente.
- Promises, timers e mensagens do Web Worker atualizam Signals; é a escrita no Signal, não a API assíncrona, que agenda a renderização.
- O teste `src/zoneless-integration.spec.ts` comprova que um componente `OnPush` é atualizado depois de um timer sem `Zone.js` e sem chamar `detectChanges()` manualmente.

Um padrão incompatível seria alterar uma propriedade comum dentro de `setTimeout`, `Promise` ou callback externo e esperar que a tela fosse atualizada automaticamente. Nesse caso, o estado deve ser exposto como Signal ou a view deve ser notificada com `ChangeDetectorRef.markForCheck()`.

Referências oficiais:

- [Angular sem ZoneJS](https://angular.dev/guide/zoneless)
- [API `provideZonelessChangeDetection`](https://angular.dev/api/core/provideZonelessChangeDetection)

## Arquitetura

Camadas principais:

- `AppComponent`: shell da aplicação, coordenação de etapas e gerenciamento de foco acessível.
- `PipelineHeaderComponent`: barra de progresso das 3 etapas e indicador visual do estado da transformação.
- `UploadComponent`: entrada de arquivos CSV via drag-and-drop ou seletor local.
- `TableConfigComponent`: configuração por arquivo (nome SQL, delimitador, colunas, tipos, PKs, ID automático e relacionamentos).
- `SqlOutputComponent`: visualização do script gerado, alternância de operação (`INSERT`, `UPDATE`, `DELETE`, `CREATE TABLE`), cópia, exportação `.sql` e métricas.
- `GenerationIssuesComponent` e `AppLoadingOverlayComponent`: painel de erros/alertas de validação e overlay acessível para gerações mais longas.
- `StoreService`, `PipelineStepService`, `I18nService`, `ThemeService` e `LoadingService`: estado reativo baseado em Angular Signals.
- `SqlGenerationService`: ponte entre a UI e o Web Worker.
- `sql-generation.worker.ts`: execução da geração SQL em background.
- `sql-generation.ts` e `sql-validation.ts`: funções puras de preflight, montagem de DDL/DML e validação linha a linha.

Fluxo resumido:

1. A UI envia arquivos para o `StoreService`.
2. O store faz o parsing do CSV e monta a configuração inicial.
3. O usuário ajusta nomes, tipos, PKs e relacionamentos.
4. O store valida a configuração antes da geração.
5. O `SqlGenerationService` envia um payload serializável ao Web Worker.
6. O worker gera o SQL ou retorna erros/warnings.
7. A UI mostra o SQL gerado ou as validações bloqueantes.

## Decisões Técnicas

- Angular Signals centralizam o estado reativo sem depender de bibliotecas externas de store.
- O modo zoneless evita o patch global de APIs assíncronas feito pelo Zone.js e torna explícitas as notificações que atualizam a interface.
- A geração SQL fica em Web Worker para preservar a responsividade da UI em conversões maiores.
- A lógica principal fica em funções puras para facilitar testes unitários.
- O último SQL válido é preservado quando uma nova geração falha.
- As validações são separadas em preflight e geração para cobrir tanto configuração inválida quanto inconsistências linha a linha.
- O projeto é client-side por privacidade, simplicidade de deploy e facilidade de demonstração.

## Limitações Conhecidas

- O projeto gera scripts SQL, mas não executa SQL.
- Não há backend, banco de dados ou persistência remota.
- Upload e parsing inicial do CSV ainda rodam no fluxo principal; o Web Worker cobre a geração SQL.
- Arquivos muito grandes dependem da memória disponível no navegador.
- O SQL gerado é genérico e pode exigir pequenos ajustes para dialetos específicos.
- A configuração é manual por sessão; ainda não há salvamento de presets.
- A validação evita inconsistências comuns, mas não substitui validação final contra o schema real do banco.

## Como Rodar

Pré-requisitos:

- Node.js `^20.19.0`, `^22.13.0` ou `>=24.0.0`.
- npm 8 ou mais recente.

Com NVM, use a versão registrada no projeto:

```bash
nvm use
```

Instale as dependências:

```bash
npm install
```

Rode em desenvolvimento:

```bash
npm run dev
```

Abra:

```text
http://localhost:3000
```

Build de produção:

```bash
npm run build
```

Testes:

```bash
npm test
```

Validação completa, incluindo lint, testes e build:

```bash
npm run check
```

No Windows PowerShell, caso `npm.ps1` esteja bloqueado pela política de execução, use:

```bash
npm.cmd test
npm.cmd run build
```

## Validação Do Projeto

Antes de publicar ou gravar uma demo, rode:

```bash
npm.cmd test
npm.cmd run build
```

O GitHub Actions executa instalação reproduzível com `npm ci`, auditoria das dependências de runtime, lint, testes e build em pushes e pull requests.

Validação manual recomendada:

- Abrir `http://localhost:3000`.
- Reproduzir o roteiro com os CSVs de `examples/`.
- Confirmar geração SQL simples.
- Confirmar geração pai/filha no mesmo CSV com PK composta e ID incremental.
- Confirmar FK entre arquivos.
- Confirmar que o CSV inválido bloqueia a geração e preserva o último SQL válido.

## Capturas e Gravações Para Portfólio

Os materiais em `docs/assets/` foram gerados a partir do app:

- `demo-pedidos.gif`: demonstração animada completa com `pedidos.csv` (pai/filha, `CREATE TABLE` + `INSERT`, tema escuro e i18n).
- `01-upload.png`: tela inicial com mensagem de processamento local.
- `02-simple-sql.png`: SQL simples gerado a partir de `departamentos.csv`.
- `03-parent-child-config.png`: configuração pai/filha de `assinaturas.csv`.

Para gerar uma demonstração automatizada:

```bash
npm run record:demo
```

## Licença

Distribuído sob a licença MIT. Consulte [`LICENSE`](LICENSE).
