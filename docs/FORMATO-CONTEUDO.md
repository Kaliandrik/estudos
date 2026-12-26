# Formato dos arquivos de conteúdo

Um arquivo por data em `conteudo/dias/AAAA-MM-DD.txt`. Depois de editar: `npm run build` e `npm run auditoria`.

```
== BLOCO disc | Título            disc: esp, port, mat, dir, info (deve existir no cronograma da data) ou misto (domingos)
fonte: chave-ou-url | descrição   chaves em conteudo/fontes.json
pontos: a; b; c                   aparecem nas revisões
youtube: busca 1; busca 2         termos de pesquisa, nunca links de vídeo
---
## Título   ### Subtítulo   - lista   1. lista   | tabela |   **negrito**   *itálico*   ^{expoente}
> [pegadinha] texto               caixas: pegadinha importante exemplo lei caso compare atualizacao passo texto
? pergunta de recuperação
! resposta
## Resumo                         obrigatório no fim de cada bloco
== QUESTOES                       20 por dia
Q disc | assunto | M ou A | referência
enunciado (uma ou mais linhas)
+ correta :: justificativa        1 correta e 3 incorretas; o compilador distribui A-D por igual
- incorreta :: justificativa
= explicação
== CARDS
disc | pergunta => resposta
```

Atenção: o progresso é ligado à **posição** da questão no arquivo (`data-q01`...). Corrija textos à vontade, mas não mude a ordem das questões e dos cartões de dias já em uso.
