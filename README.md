# ft_transcendence

Final project of the 42 curriculum.

## Quick start

Requirements:

- Docker Engine and Docker Compose
- GNU Make (or run the commands from the Makefile manually)

Dependencies back: 
- "@fastify/autoload": "^6.5.1",
- "@fastify/cookie": "^11.1.3",
- "@fastify/env": "^7.0.1",
- "@fastify/jwt": "^10.2.4",
- "@prisma/orm-postgres": "^8.0.0-rc.19",
- "dotenv": "^18.0.8",
- "fastify": "^5.12.7",
- "typebox": "^1.3.37"
- CORS

Prisma versions needed:
`npm ls prisma @prisma/orm-postgres @prisma/orm-sqlite @prisma/orm-cli-engine`
backend@ /Applications/Documents/42/42session/transcendence_git/backend
├── @prisma/orm-postgres@8.0.0-rc.19
└─┬ prisma@8.0.0-rc.25
  └─┬ @prisma/composer-cli@0.33.0
    └─┬ alchemy@2.0.0-beta.83
      ├── @prisma/orm-postgres@8.0.0-rc.19 deduped
      └── prisma@8.0.0-rc.25 deduped


npm install @fastify/cors
npm install -D typescript tsx @types/node @types/bcrypt
npm install @fastify/jwt
npm install jspdf jspdf-autotable
npm install -D @types/node

Start the complete development stack:

```sh
make up
```

check conteneur are running with : make ps

if everything is up, go to backend to generate database:  
- npm run contract:emit   ////Mandatory
- npx prisma migration plan --name create-user-table ////Mandatory
- npx prisma migration list
- npx prisma db migrate --show
- npx prisma db migrate     ////Mandatory

for automatisme makefile in db: 
> 'npx prisma migration plan --from @empty --name initial' must be run at least once at the begining
> make migration_db

The frontend is available at <http://localhost:8080>, the backend health
endpoint at <http://localhost:3000/health>, and PostgreSQL is exposed on port
5432 for local tooling. Stop the stack with:

```sh
make down
```

Useful commands:

| Command | Purpose |
| --- | --- |
| `make check` | Run backend type checking, frontend linting, and frontend build |
| `make build` | Build the Docker images without starting them |
| `make config` | Validate the Docker Compose configuration |
| `make logs` | Follow all service logs |
| `make ps` | Show the status of all services |
| `make restart` | Restart running services |
| `make clean` | Stop the stack and remove its database volume |
| `make doctor` | Check that Docker Compose and npm are available |

Pass `SERVICE=backend` to `make logs` to follow one service only. Set
`NO_COLOR=1` when output is consumed by a log processor or CI script.
`make clean` asks for confirmation before deleting the database volume. For a
deliberate non-interactive cleanup, use `make clean CONFIRM=1`.

Compose uses development-safe defaults for PostgreSQL and application secrets.
For OAuth or deployment, create a root `.env` file and override values such as
`CLIENT_ID`, `CLIENT_SECRET`, `CALLBACK_URL`, `COOKIE_SECRET`, `JWT_SECRET`,
`FRONTEND_URL`, and `VITE_BACKEND_URL`. Never commit that file or real secrets.

The services communicate on the Compose network using service names: the
backend reaches PostgreSQL at `db:5432`, while the browser reaches the backend
through the host URL configured by `VITE_BACKEND_URL`.

## Continuous integration

Every push and pull request runs `.github/workflows/ci.yml`. It installs the
locked backend and frontend dependencies, runs backend TypeScript checking,
frontend ESLint and build validation, and verifies the Compose configuration.


## Test for route: 

For getting a cookie and veryfing integrity of token: 
```
curl -i http://localhost:3000/me \                                                         
  -H "Authorization: token_value"
```

## Emails

- `make up-dev` starts Mailpit (development only), which catches every email the
  backend sends (account confirmation, password reset). Read them at
  <http://localhost:8025>.
- For real emails with `make up`, fill `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`,
  `SMTP_PASS` and `MAIL_FROM` in `.env`: see [docs/email.md](docs/email.md) for Gmail
  or Brevo.
