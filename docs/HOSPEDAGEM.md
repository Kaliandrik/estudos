# Publicar na Vercel com banco Neon

Resultado: um endereço na internet, protegido por senha, com o mesmo progresso no celular e no PC. Um uso individual costuma caber nos planos gratuitos dos dois serviços. Confira os limites atuais ao criar as contas.

## 1. Publicar o site
Você precisa de uma conta em <https://vercel.com>. Abra o PowerShell **na pasta do projeto** e rode:

```
npx vercel login
npx vercel
```

Aceite as respostas sugeridas. O primeiro comando abre o navegador para você entrar na conta. O segundo cria o projeto. Ainda não haverá sincronização.

## 2. Criar o banco
1. Em vercel.com, abra o projeto e entre em **Storage**.
2. Escolha **Neon**, clique em **Install** e crie um banco (**Create New Neon Account**, se você ainda não tiver conta). Prefira a região **São Paulo**, a mesma configurada para o site.
3. Conecte o banco ao projeto, marcando o ambiente **Production**.

A Vercel cria sozinha a variável `DATABASE_URL`. As tabelas são criadas no primeiro acesso.

## 3. Definir a sua senha
Em **Settings > Environment Variables**, crie:

| Nome | Valor | Ambiente |
|---|---|---|
| `SENHA_ACESSO` | Uma senha longa, que você não use em outro lugar (mínimo de 10 caracteres) | Production |

Não escreva essa senha em nenhum arquivo do projeto.

## 4. Publicar a versão final
```
npx vercel --prod
```

Abra o endereço de produção mostrado e entre com a senha. O topo da página deve mostrar **Sincronizado**.

## 5. Levar o progresso que já está neste PC
1. Abra o `INICIAR-SITE.bat`, vá em **Backup** e clique em **Baixar backup**.
2. Abra o endereço da internet, entre e vá em **Backup**.
3. Escolha o arquivo em **Importar**. Ele **substitui** o progresso de todos os aparelhos, então faça isso **uma vez só**, antes de começar a usar.

## 6. Celular
Abra o mesmo endereço e entre com a senha. No menu do navegador, use **Adicionar à tela inicial** para abrir como um aplicativo. O acesso dura 180 dias.

## Como funciona
- Cada resposta é salva **primeiro no aparelho** e enviada em seguida. Ao abrir ou voltar ao site, ele busca o que foi feito no outro.
- Se a internet cair com o site aberto, as respostas ficam guardadas e seguem quando ela voltar. Para **abrir** o site ou um dia novo, é preciso internet.
- Se o mesmo item mudar nos dois aparelhos, vale a mudança **mais recente**. Respostas de questões nunca se sobrescrevem: todas são somadas.
- O **progresso** exige senha. As leituras e questões podem ser vistas por quem souber o endereço, embora o site peça aos buscadores que não o listem.
- Continue exportando um backup de vez em quando.

## Problemas comuns
| Mensagem | O que fazer |
|---|---|
| Defina SENHA_ACESSO | Faça o passo 3 e publique de novo |
| O banco Neon ainda não está conectado | Faça o passo 2 e publique de novo |
| Muitas tentativas | Espere 15 minutos |
| Esqueci a senha | Troque o valor de `SENHA_ACESSO` e publique de novo. Os aparelhos precisarão entrar outra vez, e o progresso continua |

Para atualizar o site depois de mudar o conteúdo, rode `npx vercel --prod` de novo.
