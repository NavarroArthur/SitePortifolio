# 🖥️ Portfolio Dev — Self-Hosted

Stack completo para hospedar no **Coolify** com autenticação via MongoDB.

## Estrutura

```
portfolio/
├── docker-compose.yml       # Orquestração dos serviços
├── .env.example             # Variáveis de ambiente (copie para .env)
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   └── server.js            # API Express + Mongoose + JWT
├── frontend/
│   ├── index.html           # Portfólio público com modal de login
│   └── admin.html           # Painel admin (restrito)
└── nginx/
    ├── Dockerfile
    └── nginx.conf           # Reverse proxy + serve estático
```

## Serviços

| Serviço   | Porta  | Descrição                         |
|-----------|--------|-----------------------------------|
| nginx     | 80     | Frontend + proxy reverso para API |
| backend   | 3001   | API REST (Express + JWT)          |
| mongodb   | 27017  | Banco de dados (interno)          |

## Deploy no Coolify

1. **Suba o repositório** para GitHub/GitLab.
2. No Coolify, crie um novo serviço → **Docker Compose**.
3. Aponte para seu repositório e selecione o `docker-compose.yml`.
4. Em **Environment Variables**, configure:
   ```
   JWT_SECRET=<string aleatória longa>
   ADMIN_PASSWORD=<sua senha segura>
   ADMIN_EMAIL=<seu email>
   ```
5. Clique em **Deploy**. O Coolify vai buildar e subir os 3 containers.
6. Configure seu domínio nas configurações de rede do Coolify.

## Deploy local (desenvolvimento)

```bash
# 1. Copiar variáveis de ambiente
cp .env.example .env

# 2. Editar .env com seus valores
nano .env

# 3. Subir tudo
docker compose up --build

# Acesse: http://localhost
```

## Rotas da API

| Método | Rota                    | Auth    | Descrição                  |
|--------|-------------------------|---------|----------------------------|
| POST   | /api/auth/register      | —       | Criar conta de usuário     |
| POST   | /api/auth/login         | —       | Login, retorna JWT         |
| GET    | /api/auth/me            | user    | Dados do usuário logado    |
| GET    | /api/admin/users        | admin   | Listar todos os usuários   |
| PATCH  | /api/admin/users/:id    | admin   | Editar role/status         |
| DELETE | /api/admin/users/:id    | admin   | Deletar usuário            |
| GET    | /api/admin/stats        | admin   | Estatísticas gerais        |
| GET    | /api/health             | —       | Health check               |

## Primeiro acesso

No **primeiro boot**, o sistema cria automaticamente um admin:
- **Email:** admin@portfolio.dev  _(ou o que você definiu em ADMIN_EMAIL)_
- **Senha:** Admin@1234           _(ou o que você definiu em ADMIN_PASSWORD)_

> ⚠️ Troque a senha imediatamente em produção!

## Painel Admin

Acesse `/admin` após fazer login com uma conta administradora.

Funcionalidades:
- Dashboard com estatísticas de usuários
- Listagem de todos os usuários
- Promover/rebaixar usuário ↔ admin
- Ativar/desativar contas
- Deletar usuários
