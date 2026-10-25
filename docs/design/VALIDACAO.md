# Bancada de Precisão — validação da implementação

Verificação local em 13/10/2026. Referência e copy técnico aprovados antes da aplicação aos componentes. Alterações preexistentes preservadas; sem commit ou publicação.

## Resultado

- `npm.cmd run check`: lint, 28 testes em 8 arquivos e build de produção aprovados.
- `npm.cmd run check:ui`: 12 cenários aprovados em Chrome, usando servidor temporário do build de produção. O script encerra seu servidor e navegador ao finalizar.
- 48 combinações de layout: 320/390/768/1440 px, claro/escuro, português/inglês e três etapas. Sem overflow horizontal. Verificação adicional de zoom de 200%.
- Sem exceções de página, erros inesperados de console ou requisições externas. Os registros de erro de console correspondem exclusivamente às falhas de leitura e execução deliberadamente simuladas.
- Fonte local: 60.788 bytes no total; licença OFL incluída. Favicon idêntico ao HEAD e ao asset publicado no build.
- JS/CSS inicial: 282,85 kB contra 277,57 kB da referência (aproximadamente +1,9%). Fontes contabilizadas separadamente. Nenhuma dependência de runtime adicionada.

## Cenários no navegador

1. Importação via teclado, foco na nova etapa e acordeões recolhidos inertes, com altura zero.
2. INSERT/UPDATE/DELETE, erro de preflight permanecendo na etapa 2, foco no resumo de erros e acesso manual ao SQL anterior preservado.
3. Delimitador `;`, tipos decimal/inteiro/booleano, renomeação de tabela/coluna e exclusão de coluna.
4. PK composta, ID automático, pai/filha no mesmo CSV, FK entre arquivos e falha por chave sem pai correspondente.
5. Clipboard com sucesso e rejeição acessível; download verificado com conteúdo integral igual ao SQL exibido.
6. Leitura lenta sem avanço antecipado e falha de leitura permanecendo na importação.
7. Geração demorada com um indicador indeterminado, foco no overlay, conteúdo coberto inerte e movimento reduzido. Revisitar resultado não repete a confirmação.
8. Temas, idiomas, responsividade, zoom e capturas da aplicação.
9. Drag/drop, remoção de arquivo e geração rápida controlada sem flash de overlay.
10. Erros de preflight, worker e execução sem SQL anterior permanecem na etapa 2; corrigir a PK permite avançar apenas após geração bem-sucedida.
11. Alinhamento dos campos e cabeçalhos/linhas do mapeamento com diferença inferior a 1 px; espaçamento de 32 px entre arquivos.
12. CSV de 100 mil linhas, com conferência das 100 mil instruções geradas.

## Arquivo maior

Mesmo CSV sintético de 1.677.787 bytes e Chrome na mesma máquina:

| Medida | Referência anterior | Implementação |
| --- | ---: | ---: |
| Importação e configuração disponível | 1.216 ms | 495 ms |
| Geração e apresentação disponível | 1.263 ms | 1015 ms |
| Caracteres SQL | 6.477.889 | 6.477.889 |

Comparação observacional entre a execução de referência e a execução final, sem inferência estatística. A retirada do timer de avanço altera a primeira medida. Parsing na thread principal e renderização integral do SQL continuam sendo limitações existentes; nenhuma migração ou virtualização foi introduzida.

## Motion e interfaces

- Somente keyframes e transições CSS; sem WAAPI, biblioteca de animação ou atualizações de signals por frame.
- Motivo com seis fragmentos e uma guia; resposta visual a importação/geração real, sem porcentagem simulada.
- `prefers-reduced-motion` desativa animações, deslocamentos e loops; o indicador pendente torna-se estático.
- `StoreService.addFiles` retorna `Promise<number>` após todas as leituras, preservando parsing e configuração inicial.
- Pedidos de geração centralizados no shell; falhas iniciadas na etapa 2 não navegam para a etapa 3. Avisos não bloqueantes mantêm o comportamento existente. O resumo recebe foco após uma falha, e os formulários permanecem montados.
- Mensagens de geração compartilhadas entre configuração e resultado; feedback de exportação informa a solicitação, sem afirmar conclusão pelo navegador.
- Modelos, worker, utilitários de parsing/validação/geração e bootstrap zoneless sem alterações.

## Reproduzir

```powershell
npm.cmd run check
npm.cmd run check:ui
```

O segundo comando requer o build produzido pelo primeiro e Chrome instalado. Ele atualiza [validation.json](validation.json) e as capturas `screenshots/app-*.png`. A comparação com a referência anterior e a análise do bundle acima foram registradas nesta rodada, separadamente dos cenários repetíveis.
