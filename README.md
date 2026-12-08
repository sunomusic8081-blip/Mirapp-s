# Mirapp's — primeira versão funcional

Plataforma independente da comunidade Miraculous para descobrir miniempresas, sites, aplicativos, jogos e projetos publicados por fãs.

## O que já está implementado

- Vitrine pública: visitantes podem pesquisar e visualizar empresas e projetos sem criar conta.
- Cadastro com nome de usuário, apelido e senha. Não pede Gmail nem conta Google.
- Login por cookie de sessão `HttpOnly`.
- Criação gratuita de miniempresas, perfil público e equipe.
- Convites para participar de equipes, com aceite ou recusa.
- Publicação de sites, aplicativos ou ambos por links externos.
- Categorias, versão, classificação etária, resumo, descrição e ícone externo.
- Aviso de saída do Mirapp's com exibição do domínio antes de abrir um link externo.
- Favoritos, avaliação editável de 1 a 5 estrelas e comentários.
- COLLABs com convite a usuários ou outras empresas. Aceitar convite não transfere a propriedade do projeto.
- Denúncias registradas no banco para futura moderação.
- Interface responsiva e manifest para instalação como PWA.

## Estrutura

```text
mirapps/
  client/       Aplicação React + TypeScript + Vite
  server/       API Node.js + Express
  package.json  Workspaces e comandos do projeto
  render.yaml   Modelo de configuração do Render
  .env.example  Exemplo das variáveis locais
```

## 1. Criar o banco no Neon

1. Crie um projeto PostgreSQL no Neon.
2. Abra **Connect** no painel do Neon.
3. Selecione branch, database e role.
4. Copie a connection string (a opção pooled é adequada para esta aplicação).
5. Mantenha os parâmetros SSL que o Neon fornecer, como `sslmode=require`.

Não publique essa URL em mensagens, prints públicos ou no GitHub. Ela é uma credencial privada.

O banco cria as tabelas automaticamente quando o servidor inicia pela primeira vez. Não é preciso colar SQL manualmente.

## 2. Configuração local

Requisitos: Node.js 22.12 ou superior e npm.

1. Faça uma cópia de `.env.example` com o nome `.env` na raiz do projeto.
2. Coloque a connection string do Neon em `DATABASE_URL`.
3. Troque `JWT_SECRET` por uma chave aleatória longa (mínimo de 32 caracteres em produção).
4. Instale as dependências:

```bash
npm install
```

5. Inicie o desenvolvimento:

```bash
npm run dev
```

O site abre em `http://localhost:5173` e a API em `http://localhost:3000`.

## 3. Publicar tudo no Render usando um único serviço

Envie o projeto inteiro para um único repositório GitHub. No Render:

1. Escolha **New → Web Service** e conecte o repositório.
2. Deixe **Root Directory** vazio (raiz do repositório).
3. Build Command: `npm install && npm run build`
4. Start Command: `npm start`
5. Configure as variáveis de ambiente:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = connection string copiada do Neon
   - `JWT_SECRET` = uma chave aleatória longa e privada (32 caracteres ou mais)

O `render.yaml` também registra essa configuração-base. O Render serve o site compilado e a API Express pelo mesmo domínio.

## Segurança e limites desta primeira versão

- Nunca coloque `DATABASE_URL` ou `JWT_SECRET` em arquivos do frontend, nem em variáveis `VITE_*`.
- O formulário de publicação aceita apenas URLs HTTP/HTTPS; ícones e imagens precisam de HTTPS.
- O aviso de link externo mostra o domínio de destino, mas não é uma análise antimalware. O Mirapp's não pode garantir que um site ou APK externo seja seguro.
- O app ou site publicado continua hospedado pelo criador em outro serviço. Esta versão não recebe nem armazena APKs/arquivos.
- Não existe recuperação automática de senha nesta versão porque o cadastro não exige e-mail. Guarde a senha em local seguro; o fluxo de recuperação deverá ser adicionado antes de uma abertura pública ampla.
- A denúncia é armazenada, mas o painel de moderação/admin ainda precisa ser construído.
- Os números exibidos são registros internos de empresas/projetos; não representam instalações reais ou usuários externos.
- A plataforma é independente e não é afiliada oficialmente à franquia Miraculous. Quem publica deve ter direito de compartilhar os links e imagens usados.

## Rotas principais da API

- `GET /api/health` — verifica API e conexão com o Neon.
- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`.
- `GET /api/products`, `GET /api/products/:id`, `POST /api/products`.
- `GET /api/companies`, `GET /api/companies/:slug`, `POST /api/companies`.
- `POST /api/companies/:id/invitations`, `GET /api/invitations/mine`, `POST /api/invitations/:id/respond`.
- `GET /api/collabs`, `POST /api/collabs`, `GET /api/collabs/mine`, `POST /api/collabs/invitations/:id/respond`.

## Próxima etapa recomendada

Antes de divulgar publicamente, completar o painel de administração/moderação, recuperação de conta sem e-mail (por códigos de recuperação), controles de propriedade e auditoria, revisão de links denunciados, testes de concorrência e uma política de privacidade/termos. A primeira entrega é a base funcional para conectar ao Neon, não uma plataforma já auditada para grande escala.
