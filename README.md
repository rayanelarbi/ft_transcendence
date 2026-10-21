# ft_transcendence

Final project of the 42 curriculum.

## Quick start

Requirements:

- Docker Engine and Docker Compose
- GNU Make (or run the commands from the Makefile manually)

Start the complete development stack:

```sh
make up
```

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
