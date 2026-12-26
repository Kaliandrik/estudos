# GCM Mucambo 2027: plataforma de estudos

Site de uso individual para o concurso da Guarda Municipal de Mucambo-CE (Edital 002/2026, prova em **21/02/2027**). Tem 62 dias de estudo (21/12/2026 a 20/02/2027), 116 leituras, 1.240 questões autorais e 1.023 cartões de memória. Funciona no seu computador, sem conta e sem mensalidade.

## Usar todos os dias
1. Dê **dois cliques** em `INICIAR-SITE.bat`.
2. O navegador abre em `http://localhost:4127/`. Deixe a janela preta **aberta** enquanto estuda.
3. Para encerrar, feche a janela preta. O progresso já estará salvo.

Use sempre o **mesmo navegador**, pois é nele que o progresso fica guardado.

**Roteiro sugerido:** leitura e perguntas, 20 questões, cartões, revisões vencidas e caderno de erros. Nenhuma data é bloqueada. Dias passados continuam pendentes até você concluí-los.

## Instalação
O único requisito é o **Node.js**, que já está neste computador. Em outro PC, instale a versão LTS de <https://nodejs.org> e copie a pasta inteira. Não há mais nada para instalar.

## Usar na internet, com o mesmo progresso no celular e no PC
O site pode ser hospedado na **Vercel**, com o progresso guardado no banco **Neon**. O passo a passo está em [docs/HOSPEDAGEM.md](docs/HOSPEDAGEM.md). Depois de publicar, use o **endereço da internet em todos os aparelhos**.

O site do `INICIAR-SITE.bat` continua funcionando, mas guarda um progresso separado, só neste PC.

## Backup e recuperação
- **Automático:** o site grava cópias em `backups/progresso`, mantendo as dos 20 dias de uso mais recentes de cada aparelho.
- **Manual:** no menu **Backup**, exporte um arquivo e guarde-o em outro lugar. Faça isso uma vez por semana.
- **Recuperar:** no menu **Backup**, use a importação e escolha o arquivo exportado ou um `auto_AAAA-MM-DD_....json` de `backups/progresso`.
- **Trocou de navegador ou limpou os dados?** Importe a cópia mais recente.

## Atualizar o conteúdo
1. Edite o dia em `conteudo/dias/AAAA-MM-DD.txt`. O formato está em `docs/FORMATO-CONTEUDO.md`.
2. Na pasta do projeto, rode `npm run auditoria` e corrija o que ela apontar.
3. Recarregue o site.

Não mude a **ordem** das questões nem dos cartões de um dia já estudado: o histórico depende dela.

| Comando | O que faz |
|---|---|
| `npm start` | Abre o servidor sem abrir o navegador |
| `npm run build` | Recompila o conteúdo |
| `npm run auditoria` | Compila e confere todos os dias |
| `npm test` | Roda todos os testes (em um PC novo, rode `npm install` antes) |

## Problemas comuns
| Sinal | Solução |
|---|---|
| “Node.js não encontrado” | Instale a versão LTS e tente de novo |
| “Porta 4127 ocupada” | Feche o outro programa que usa a porta ou reinicie o PC |
| A página não carrega | Confira se a janela preta está aberta |
| O progresso sumiu | Volte ao navegador de costume ou importe a última cópia |

## Pastas
`app` (site), `api` e `nuvem` (sincronização), `conteudo` (textos e questões), `fontes` (edital e leis), `docs` (auditoria e formato), `testes`, `scripts` e `backups`.

## Limites
- As questões são **autorais**, no estilo da banca. Não são questões oficiais da Consulpam. Os simulados sorteiam desse mesmo banco.
- O conteúdo foi feito e conferido por IA, com apoio nos textos do Planalto, sem revisão de um professor. Em caso de dúvida, prevalecem a lei, o tribunal e o edital.
- O site **não** se atualiza com novas leis, retificações ou avisos. Consulte o portal da Consulpam toda semana.
- As decisões de conteúdo e as divergências do edital estão em `docs/AUDITORIA-CONTEUDO.md`.
