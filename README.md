# Lavanderia Solidária — Frontend

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![React Router](https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![Axios](https://img.shields.io/badge/Axios-5A2D81?style=for-the-badge&logo=axios&logoColor=white)
![Bootstrap](https://img.shields.io/badge/Bootstrap-795BFF?style=for-the-badge&logo=bootstrap&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![ESLint](https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-009639?style=for-the-badge&logo=nginx&logoColor=white)

Interface web da **Lavanderia Solidária**: página pública, cadastro de beneficiários, agendamento de horários, painel da equipe (esteira de lavagem) e consulta de atendimentos — integrada à API Spring Boot do backend.

## Tecnologias utilizadas

| Tecnologia | Versão | Uso |
|---|---|---|
| ![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black) | 19.x | Interface (SPA) |
| ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white) | 8.x | Dev server e build |
| JavaScript (ES Modules) | — | Código da aplicação |
| ![React Router](https://img.shields.io/badge/React_Router-CA4245?style=flat-square&logo=reactrouter&logoColor=white) | 7.x | Rotas (`/`, `/login`, `/cadastro`, `/agendar`, `/equipe`) |
| ![Axios](https://img.shields.io/badge/Axios-5A2D81?style=flat-square&logo=axios&logoColor=white) | 1.x | Cliente HTTP (`src/services/api.js`, interceptors de token/erro) |
| ![Bootstrap](https://img.shields.io/badge/Bootstrap-795BFF?style=flat-square&logo=bootstrap&logoColor=white) | 5.x | Layout responsivo + React Bootstrap |
| Lucide React | 1.x | Ícones da interface |
| date-fns | 4.x | Formatação de datas (locale pt-BR) |
| React Hot Toast | 2.x | Avisos/toasts de sucesso e erro |
| ![ESLint](https://img.shields.io/badge/ESLint-4B32C3?style=flat-square&logo=eslint&logoColor=white) | 10.x | Lint |
| ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white) 22 | LTS | Runtime de build/dev e API mock legada |
| ![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white) + ![Nginx](https://img.shields.io/badge/Nginx-009639?style=flat-square&logo=nginx&logoColor=white) | — | Imagem de produção (build estático servido por nginx) |

## Pré-requisitos

- Node.js 22+ e npm
- (Opcional) Docker, para rodar via container

## Como executar

### Desenvolvimento (local, consome o backend Spring)

```bash
# 1) Suba o PostgreSQL separado e o backend (ver README do backend)
docker start postgres20262        # ou o seu Postgres na porta configurada
cd ../lavanderia-solidaria-backend && ./mvnw spring-boot:run   # API em :8080

# 2) Frontend
cd ../lavanderia-solidaria-frontend
cp .env.example .env              # VITE_API_URL=http://localhost:8080
npm install
npm run start:frontend            # http://localhost:3000
```

### Com Docker (front + back juntos; Postgres iniciado separado)

```bash
docker start postgres20262        # banco usado pelo backend
cd ..                             # raiz do monorepo (docker-compose.yml)
docker compose up -d --build      # frontend :3000 + backend :8080
```

### Scripts disponíveis

| Comando | Descrição |
|---|---|
| `npm run start:frontend` | Vite em `http://localhost:3000` |
| `npm run build` | Build de produção em `dist/` |
| `npm run preview` | Preview do build local |
| `npm run lint` | ESLint em todo o projeto |
| `npm run start` | Modo legado: front + API mock Node (`server/`, porta 5000) |
| `npm run json-server` | Apenas a API mock Node |
| `npm run test:auth` | Testes da API mock (`server/authApi.test.js`) |

## Variáveis de ambiente

| Variável | Descrição | Padrão |
|---|---|---|
| `VITE_API_URL` | URL base da API consumida pelo front (obrigatória) | `http://localhost:8080` |
| `URL` | Fallback aceito pelo `api.js` | — |

## Estrutura do projeto

```
lavanderia-solidaria-frontend/
├── public/                 # favicon e assets estáticos
├── server/                 # API mock legada em Node (authApi.js)
├── src/
│   ├── components/         # layout, auth e UI (auth, common, layout, ui)
│   ├── contexts/           # AuthProvider/useAuth (JWT + perfil)
│   ├── routes/             # rotas e rotas protegidas por perfil
│   ├── services/           # api.js (axios) + services por domínio
│   ├── styles/             # tema global (tokens CSS)
│   ├── utils/              # máscaras/validações (CPF, telefone, e-mail)
│   └── views/              # Home, Login, Cadastro, Agendamento, Equipe, ConsultaAtendimentos
├── Dockerfile              # build Node -> nginx
├── nginx.conf              # SPA fallback + cache de estáticos
├── vite.config.js
└── package.json
```

## Componentes de interface

Os componentes reutilizáveis ficam em `src/components/ui` (ex.: `Button`, `Alert`, `ConfirmModal`, modais de agendamento/inscrição), com foco visível, área mínima de toque de 44px e tipografia base de 16px (`src/styles/theme.css`). O layout é responsivo (desktop, tablet e smartphone), incluindo a esteira com rolagem horizontal interna no celular e tabelas com `table-responsive`.

## Integração com o backend

- Contrato JSON em `snake_case` (`id_beneficiario`, `nome_beneficiario`, `data_hora_inicio`...), gerado pelo Spring.
- Login (`POST /auth/login`) responde `{ token, tipo, expires_in, user }`; apenas `RESPONSAVEL`/`VOLUNTARIO` acessam `/equipe`.
- Agendamento público (`/agendar`) coleta nome/telefone/CPF sem exigir login; horário lotado gera fila de espera (`FILA_DE_ESPERA`) com aviso legível.
- Erros da API são exibidos com a mensagem retornada pelo backend (ex.: limite de peso, documento duplicado), com fallback por status HTTP.
