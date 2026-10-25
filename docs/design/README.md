# Bancada de Precisão — referência para revisão

Atualização de 24/10/2026: a evolução de motion **Encaixe de precisão** está implementada. Consulte [MOTION.md](MOTION.md) para contratos visuais, testes atuais, storyboard e vídeo. A referência HTML abaixo é histórica e não reproduz o motivo persistente novo.

Etapa 1 do plano aprovado. Abra `bancada-de-precisao.html` no navegador para conferir Importação, Configuração, Resultado e Storyboard nos temas claro e escuro. Os dados são de exemplo; esta referência não processa arquivos, não gera SQL e não substitui a aplicação Angular.

## Decisões representadas

- Porcelana, grafite e cobre; azul reservado aos relacionamentos.
- Superfícies planas, régua, divisórias e folha de configuração, sem cards aninhados.
- Emblema com os mesmos paths do aplicativo e favicon original referenciado diretamente.
- IBM Plex Sans 400/600 e IBM Plex Mono 400 em WOFF2 local, com fallback e `font-display: swap`.
- Resultado antes dos controles e métricas na ordem do documento e no celular.
- Métricas qualificadas por configuração atual, script exibido e última tentativa medida.
- Apresentação alternativa para o SQL válido anterior após uma tentativa sem resultado novo.

## Storyboard

| Momento | Poses | Duração de referência |
| --- | --- | --- |
| Entrada | Marcas se aproximam, alinham e acomodam | 480–600 ms |
| Importação | Leitura pendente, conclusão real e estrutura disponível | 320–480 ms após leitura |
| Geração | Atividade indeterminada, resposta com sucesso e encaixe | 400–480 ms após resposta |

As poses são estáticas nesta etapa. Na implementação, somente CSS realizará o movimento; nenhuma operação aguardará animações e `prefers-reduced-motion` usará estados finais sem deslocamento ou loops. Falhas não acionarão o gesto de sucesso. O indicador de atividade existirá apenas enquanto a operação estiver pendente.

## Fontes

Fonte oficial: https://github.com/IBM/plex. Arquivos Latin1 de `packages/plex-sans/fonts/split/woff2` e `packages/plex-mono/fonts/split/woff2`, renomeados localmente para os nomes de família/peso. Licença OFL incluída em `fonts/LICENSE.txt`. Nenhuma dependência npm adicionada. Os arquivos de referência ficam fora do bundle Angular.

## Estado da implementação

Referência visual e copy técnico aprovados pelo usuário. A direção foi aplicada à aplicação Angular, com fundação gráfica, interação/acessibilidade e motion CSS. O protótipo permanece como referência estática; o resultado implementado está nas capturas `screenshots/app-*.png`. Evidências e comandos em [VALIDACAO.md](VALIDACAO.md). Alterações locais, sem commit ou publicação.

## Verificação desta referência

- Três composições em dois temas, storyboard e captura do resultado no celular em `screenshots/`.
- Importação, configuração, resultado e storyboard verificados em 320, 390, 768 e 1440 px, sem overflow horizontal da página.
- Sem erros de console nem requisições externas; os três arquivos WOFF2 foram carregados pelo navegador.
- Fontes: 60.788 bytes no total, abaixo do teto de 160 kB.
- Contraste dos pares principais: texto 13,93:1/13,67:1; texto secundário 5,62:1/7,42:1; ação principal 6,12:1/8,57:1; limite dos campos 3,49:1/4,23:1, respectivamente nos temas claro/escuro. Essa verificação de tokens não substitui a auditoria da aplicação implementada.
- A apresentação de erro oculta a confirmação de sucesso e identifica o script anterior antes do painel SQL.
- Componentes Angular, manifesto, favicon e alterações locais preexistentes preservados. O refactor em produção ainda não foi aplicado.
