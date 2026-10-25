# Encaixe de precisão — implementação e evidências

Evolução da Bancada de Precisão em 24/10/2026. Identidade, monograma, fontes locais, paleta e comportamento SQL preservados. Sem biblioteca de animação, commit ou publicação.

## Implementação

- Um único `DataTransformComponent` permanece montado junto ao pipeline. Seis fragmentos e uma guia expressam origem dispersa, estrutura regular e resultado assentado.
- `pose` representa a etapa; `cue` identifica uma conclusão real com revisão monotônica. Somente os adornos internos são remontados na confirmação. Revisitas, tema e idioma não geram uma nova revisão.
- Angular `animate.enter` gerencia a vida das classes CSS. A animação neutra de 480 ms no contêiner mantém as classes durante a sequência dos filhos; não movimenta texto. Não há timers de coreografia, leitura de geometria ou signals por frame.
- O shell cancela o gesto ao iniciar outra tentativa ou sair da etapa correspondente. A navegação e o conteúdo nunca aguardam o término visual.
- Importação parcial exibe o erro na configuração, recebe foco e não confirma sucesso integral. A quantidade solicitada é capturada antes do `await`, pois o `FileList` nativo é esvaziado pelo reset do input.
- Falhas de regeneração na etapa 3 preservam o SQL anterior e focam seu resumo. Avisos não bloqueantes coexistem com a confirmação de geração válida.
- A antiga entrada deslizante das seções e o movimento do monograma foram removidos. O marcador do pipeline acompanha a etapa em 260 ms.
- Guias azuis locais entram nos relacionamentos do mesmo arquivo e entre arquivos. O conteúdo interativo permanece disponível imediatamente.
- Movimento reduzido elimina animações e transições; a atividade pendente usa marcas estáticas, sem aparência de porcentagem. A troca de preferência não repete a confirmação já encerrada.

## Tokens e storyboard

| Uso | Duração | Curva |
| --- | ---: | --- |
| Feedback | 120 ms | cubic-bezier(.4,0,.2,1) |
| Recepção e seleção | 160 ms | cubic-bezier(.4,0,.2,1) |
| Guia e acordeão | 260 ms | cubic-bezier(.22,1,.36,1) |
| Alinhamento dos fragmentos | 320 ms | cubic-bezier(.22,1,.36,1) |
| Assinatura completa | 480 ms | cubic-bezier(.22,1,.36,1) |
| Defasagem do segundo grupo | 40 ms | incluída nos 480 ms |
| Atividade indeterminada | 1.100 ms | linear |

O token de saída de 100 ms fica reservado a adornos futuros. Nesta entrega não há saída retardada: formulários e overlay são removidos imediatamente pelo estado Angular.

1. Entrada: a guia se estabelece e os fragmentos acomodam-se na pose de origem.
2. Importação concluída: fragmentos dispersos alinham-se em matriz; a guia assenta depois deles.
3. Geração concluída: a matriz compacta-se na direção da guia; o SQL já está disponível.
4. Navegação: a referência permanece e assume a pose da etapa; não repete confirmação.
5. Falha: interrompe a assinatura e mostra o resumo com foco, sem recuo ou tremor.

As poses capturadas em `motion/after/import-{0,160,480}ms.png` e `generation-{0,160,480}ms.png` usam pausa controlada **somente no runner de testes**. O aplicativo não usa WAAPI. O vídeo [motion-flow.webm](motion/after/motion-flow.webm) registra o fluxo em velocidade normal.

## Validação

- `npm.cmd run check`: lint, 28 testes em 8 arquivos e build de produção aprovados.
- `npm.cmd run check:ui`: 12 cenários e 48 combinações de layout aprovados; inclui INSERT/UPDATE/DELETE, relações, exportação, leitura lenta, falhas, overlay, teclado, zoom e 100 mil linhas.
- `npm.cmd run check:motion`: 9 cenários aprovados, com evidências temporais, capturas, vídeo e cinco medições antes/depois; resultados completos em [motion/after/report.json](motion/after/report.json).
- Capturas finais de configuração desktop, resultado mobile/escuro e poses intermediárias inspecionadas visualmente. A avaliação estética pelo usuário permanece distinta dos testes técnicos.
- Monograma estático, títulos sem transform e zero animações retidas após 20 ciclos de navegação. O teste isolado de regeneração mede estabilidade do título e tarefas longas por 650 ms com resposta controlada; não é uma auditoria de todo o processamento de CSV.

### Tamanho

| JS/CSS inicial, sem compressão | Bytes |
| --- | ---: |
| Working tree antes desta implementação | 282.940 |
| Após implementação | 286.556 |
| Diferença | +3.616 |
| Limite aprovado | +10.000 |

O worker continua com o mesmo hash de build (`worker-MM4TXJIR.js`). Nenhuma alteração nesta rodada em StoreService, parsing, modelos ou protocolo do worker.

### Desempenho

O runner utiliza cinco páginas novas no mesmo Chrome e o mesmo CSV sintético de 100 mil linhas, verificando as 100 mil instruções. A referência foi obtida antes da implementação e está preservada em [motion/before/report.json](motion/before/report.json). O relatório final calcula razões entre medianas e sinaliza regressão acima de 10% para investigação.

| Mediana de cinco execuções | Antes | Depois |
| --- | ---: | ---: |
| Importação e configuração disponível | 722 ms | 538 ms |
| Geração e resultado disponível | 1.887 ms | 1.194 ms |

Sem regressão acima do limite nesta execução. No teste isolado de motion, 40 amostras conservaram a mesma posição do título e nenhuma tarefa longa foi observada.

Esses resultados são observacionais: cache, carga do sistema e inicialização do navegador variam. Não atribuir reduções de tempo ao motion. Parsing na thread principal e renderização integral do SQL continuam limitações existentes.

## Reprodução

```powershell
npm.cmd run check
npm.cmd run check:ui
npm.cmd run check:motion
```

Requer Chrome instalado. Os runners iniciam e encerram seu próprio servidor local e navegador. `check:ui` atualiza as capturas tradicionais e `validation.json`; `check:motion` atualiza somente `motion/after`. `node scripts/check-motion.mjs --baseline` é uma operação explícita de captura de nova referência e não deve ser usado para comparar esta entrega com ela mesma.

As evidências de `VALIDACAO.md` descrevem a rodada anterior; os arquivos de captura tradicionais foram atualizados nesta rodada. Este documento e o diretório `motion` identificam a implementação atual.
