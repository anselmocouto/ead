# Commit!

Um anime para aprender os conteúdos do curso de ADS. A navegação tem cara de IDE; as cenas acontecem em páginas de mangá.

## Rodando

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # valida todo o conteúdo
npm run build      # check + tipos + build de produção
npm run demo       # http://localhost:5174, sem banco: JSON do repositório e dados no navegador
```

Por padrão o conteúdo vem dos arquivos JSON em `src/content`. Para ler do banco (Neon), copie `.env.example` para `.env` e defina `VITE_CONTENT_SOURCE=neon`.

## Estrutura

```
src/
  content/
    cursos.json                    cursos: nome, instituição e quem assina o certificado
    personagens.json               personagens globais
    disciplinas/<slug>/
      disciplina.json              curso, nome, cor, apresentador, caso
      episodios/ep01.json …        um arquivo por episódio
  domain/schema.ts                 esquema Zod de todo o conteúdo (fonte da verdade)
  scenes/                          um componente por tipo de cena
  player/                          player, página de mangá e balões
  shell/                           moldura de IDE
  data/                            fonte local (JSON) ou banco (Neon)
db/migrations/                     esquema do banco, com RLS
scripts/check.ts                   validador de conteúdo
scripts/seed.ts                    importa src/content para o banco
```

## Adicionando uma disciplina

1. Crie `src/content/disciplinas/<slug>/disciplina.json`, com o campo `curso` apontando para um curso de `cursos.json`.
2. Adicione os episódios em `src/content/disciplinas/<slug>/episodios/`.
3. Rode `npm run check`. A disciplina aparece sozinha na tela inicial.

Um curso novo é uma entrada em `src/content/cursos.json` (ou Editor › Cursos). Cada disciplina pertence a um curso; com mais de um, a tela inicial, o progresso e o mapa agrupam por curso, e cada curso tem o seu `main` no mapa.

Personagens novos vão em `src/content/personagens.json`. A aparência é paramétrica: `cabelo` (`longo`, `curto`, `espetado`, `cacheado`, `chanel`, `rabo`, `coque`, `careca`), cores (cabelo, olhos, roupa, `corPele`), `oculos`, `barba`, `acessorio` (`bone`, `fone`, `laco`) e a cor de `fundo` do avatar. O criador de personagens do editor traz modelos prontos (`src/characters/modelos.ts`).

## Tipos de cena

`title`, `cards`, `versus`, `seq`, `rows`, `bars`, `case`, `tri`, `tree`, `gantt`, `calc`, `matrix`, `canvas`, `board`, `mvp`, `curve`, `term`, `split`, `codecards`, `arrays` e as revisões `mcq`, `sort` e `check`. Os campos de cada um estão em `src/domain/schema.ts`.

Em cada cena, uma fala com `passo: n` revela os elementos com `s` (ou `at`) até `n`. Um tipo de cena novo é um componente em `src/scenes` mais uma entrada no esquema e no registro `src/scenes/index.tsx`.

## Editor

O editor fica em `#/editor` (ícone de lápis na barra lateral). Tem login, painel de disciplinas, editor de episódios com prévia, criador de personagens e o fluxo de revisão: enviar para revisão, comentários, publicação e histórico de versões.

- **Sem banco (padrão)**: funciona em modo local, com dois usuários de demonstração (administrador e professor). O que for alterado fica salvo só no navegador, por cima dos JSON de `src/content`; “Baixar JSON” em cada episódio leva a alteração para o repositório.
- **Com o banco** (`VITE_CONTENT_SOURCE=neon`): o mesmo editor usa login por e-mail e senha e salva no banco. As permissões são as do banco.

O código está em `src/editor`: `repo.ts` define o contrato de armazenamento, com as implementações `repoLocal.ts` e `repoNeon.ts`. No editor de episódio, título, elenco, cenas e falas são formulários. O visual da cena também tem formulário nos tipos mais usados (`src/editor/VisualForm.tsx`: abertura, cartões, código com cartões, quiz, sequência, comparação, linhas, barras, checklist e classificação), que cobrem cerca de 80% das cenas atuais; os demais tipos são editados em JSON, a partir de um modelo (`modelos.json`). Para dar formulário a mais um tipo, acrescente o caso em `VisualForm` e o tipo em `COM_FORMULARIO`.

### Importar slides

Em cada disciplina, o botão **Importar slides** (`#/editor/d/<slug>/importar`) transforma uma aula em um episódio novo, sempre como rascunho. O arquivo é lido no navegador: `.pptx` (`src/editor/pptx.ts`: texto dos slides, tabelas e anotações do apresentador) ou PDF com texto selecionável (`src/editor/pdf.ts`: uma página é um slide, e o título é a linha de letra maior). Quem tem slides em imagem pode colar o texto. O professor confere o que foi lido, desmarca o que não deve virar cena e escolhe:

- **Sem IA**: cada slide vira uma cena de cartões e as anotações viram a fala. É um esqueleto para não partir do zero.
- **Com IA**: a função `api/importar.ts` (Vercel) envia os slides à API da Anthropic e devolve o episódio completo (cenas, falas, visuais, quiz e diff do conhecimento). O editor valida a resposta contra o esquema antes de salvar; um visual fora do formato é trocado por um cartão simples e o professor é avisado.

A geração com IA só liga quando existe a variável `ANTHROPIC_API_KEY` na Vercel (veja Deploy). Só professores e administradores usam, com limite de 5 gerações por pessoa por dia: a regra fica no banco (`registrar_importacao`, migração 0005) e a função a consulta com o token de quem pediu. O prompt está em `SISTEMA`, dentro de `api/importar.ts`.

## O Git como metáfora

O que torna o app único é levar a sério a ideia de que estudar é versionar o que você sabe.

- **Mapa de progresso** (`#/mapa`): o curso como um `git log --graph`. `main` é o curso, cada disciplina é um ramo, cada episódio é um commit e concluir a disciplina é o merge de volta. Linhas tracejadas ligam episódios de disciplinas diferentes; elas vêm do campo `conexoes` do episódio (`{ disciplina, episodio, motivo }`). As conexões são cadastradas à mão no editor do episódio; o botão “Sugerir conexões” propõe candidatas comparando tópicos e títulos com os episódios publicados das outras disciplinas do curso (`src/editor/sugestoes.ts`), e o professor aceita ou dispensa.
- **Diff do conhecimento**: ao terminar um episódio o aluno "faz o commit" e vê o que mudou no que sabe. As linhas vêm de `aprendizados` (`+` passa a saber, `-` deixa de confundir); sem elas, entram os tópicos do episódio.
- **Revisão como pull request** (no editor): enviar para revisão abre um PR `rascunho/epNN → main`, com checks automáticos (`src/editor/checks.ts`), a conversa e os arquivos alterados (diff cena a cena contra a versão no ar, `src/editor/diffEp.ts`). O merge, feito pelo administrador, publica. Check obrigatório reprovado bloqueia abrir o PR e fazer o merge.

## Acompanhamento do aluno e certificado

- **Meu progresso** (`#/progresso`): para cada trilha, o que o aluno concluiu e quando, a melhor nota em cada revisão e a carga horária concluída. Sem login, tudo fica no navegador do aluno (`src/lib/progress.ts`).
- **Conta do aluno** (`#/conta`): assistir não exige conta, mas **só vale para o certificado o episódio concluído com a conta aberta**. O que foi assistido antes do cadastro fica só no navegador, não vai para o banco e precisa ser assistido de novo para contar. Com a conta, o progresso vai para o banco e volta em outro aparelho. O código está em `src/lib/conta.ts`; o aviso da regra aparece no pé da lista de trilhas.
- **Certificado** (`#/certificado/<slug>`): liberado ao concluir todos os episódios da trilha. Com o banco, o aluno entra na conta e emite: o banco confere a conclusão, guarda uma cópia dos dados e gera um código de verificação. Sem banco (`npm run demo`), sai um comprovante sem código. O PDF sai pela impressão do navegador (“Salvar como PDF”, A4 paisagem).
- **Conferência** (`#/verificar/<código>`): página pública que mostra o certificado a partir do código, sem login.
- **Dados do certificado**: instituição, nome do curso, cidade e segunda assinatura são do curso da disciplina (`src/content/cursos.json`, ou Editor › Cursos); `cargaHoraria` e `professor` ficam em cada `disciplina.json` (ou nos dados da disciplina, no editor).
- **Acompanhamento dos alunos** (no editor, dentro de cada disciplina): tabela de alunos por episódio. Sem banco mostra só o aluno do próprio navegador; com o banco, lê `progresso_episodios` pela função `acompanhamento_disciplina`.

O progresso que vai para o banco é o que o navegador do aluno informa: o código de verificação atesta que o certificado foi emitido pela plataforma para aquela conta, não que cada episódio foi de fato assistido.

## Banco de dados (Neon)

O banco é Postgres no [Neon](https://neon.com), com o login (Managed Better Auth) e a Data API do próprio Neon. O navegador fala com a Data API pelo pacote `@neondatabase/neon-js`; quem decide o que cada um pode ler e gravar é o banco, por RLS.

1. Crie o projeto no Neon e ative **Auth** e **Data API** no console.
2. No `.env`, defina `DATABASE_URL` (a connection string direta do Neon, sem pooling) e aplique o esquema: `npm run migrar`.
3. Importe o conteúdo atual: `npm run seed`. Rodar de novo é seguro: cursos que já existem, carga horária e professor responsável não são tocados, e episódios alterados pelo editor só são trocados com `npm run seed -- --forcar`.
4. No `.env`, defina `VITE_CONTENT_SOURCE=neon` e `VITE_NEON_URL` (endereço do projeto mostrado na página da Data API).
5. Crie sua conta em `#/editor` › “Criar conta” e torne-se administrador no SQL Editor: `update perfis set papel = 'admin' where id = '<seu-user-id>';` (só a primeira conta precisa disso).
6. As demais contas entram como aluno, com o cadastro pendente. Em Editor › Usuários o administrador aprova os alunos (o que libera o certificado deles), promove a professor quem vai escrever (isso já aprova a conta) e escolhe o responsável de cada disciplina nos dados da disciplina.
7. Login: os formulários têm o botão de mostrar a senha e “Esqueci a senha”, que envia um código por e-mail (Neon Auth) para definir a senha nova.

Mudanças de esquema entram como arquivos novos em `db/migrations`; `npm run migrar` aplica só os que faltam.

Permissões (RLS): qualquer pessoa lê o que está publicado; professores editam só as disciplinas em que são responsáveis ou editores; apenas o administrador publica. Toda alteração de episódio gera uma versão em `episodio_versoes`.

- **Professor responsável**: `disciplinas.responsavel_id` aponta para o perfil do professor. A visão `professores` expõe só o nome de quem responde por uma disciplina publicada.
- **Rascunho e versão no ar**: `episodios.conteudo` é a versão de trabalho; `conteudo_publicado` é o que o aluno vê, lido pela visão `episodios_publicados`. Quando um professor edita um episódio publicado, a edição vai para `revisao` e a versão no ar continua até o administrador publicar. `arquivado` tira o episódio do ar.
- **Materiais**: a tabela `materiais` guarda vídeos e links de uma disciplina, opcionalmente ligados a um episódio. São sempre endereços externos (YouTube, Vimeo, Drive): o banco não guarda arquivos.

## Deploy na Vercel

Framework preset **Vite**. Build command `npm run build`, output `dist`. Se usar o banco, defina `VITE_CONTENT_SOURCE=neon` e `VITE_NEON_URL` nas variáveis de ambiente do projeto.

Para a importação de slides com IA, crie uma chave em [platform.claude.com](https://platform.claude.com), defina um limite de gasto mensal na conta e cadastre a chave na Vercel como `ANTHROPIC_API_KEY` (Settings › Environment Variables), seguida de um novo deploy. A chave nunca vai para o código nem para o `.env` do front: variáveis sem o prefixo `VITE_` ficam só no servidor. A pasta `api/` é publicada pela Vercel como função; `vercel.json` dá a ela até 5 minutos por chamada.
