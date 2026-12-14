SHELL := /bin/sh

.DEFAULT_GOAL := help

RESET := \033[0m
BOLD := \033[1m
DIM := \033[2m
BLUE := \033[34m
CYAN := \033[36m
GREEN := \033[32m
MAGENTA := \033[35m
RED := \033[31m
YELLOW := \033[1;33m
JADE := \033[38;5;35m

CHECK := $(GREEN)✓$(RESET)
ARROW := $(DIM)➜$(RESET)
WARN := $(YELLOW)!$(RESET)

COMPOSE ?= docker compose
COMPOSE_FILE ?= docker-compose.yml
NPM ?= npm
SERVICE ?=
CONFIRM ?= 0

COMPOSE_CMD := $(COMPOSE) -f $(COMPOSE_FILE)

MAKEFLAGS += --no-print-directory


DEV_COMPOSE_FILE ?= docker-compose.dev.yml
DEV_COMPOSE_CMD := $(COMPOSE) -f $(COMPOSE_FILE) -f $(DEV_COMPOSE_FILE)

.PHONY: help install build config up up-dev watch-dev down down-dev restart seed logs ps back front clean \
	check test backend-test frontend-test backend-check frontend-check format format-check doctor

help:
	@printf "\n$(BOLD)$(JADE)ft_transcendence$(RESET) $(DIM)development commands$(RESET)\n\n"
	@printf "$(BOLD)Docker workflow$(RESET)\n"
	@printf "  $(CYAN)make up$(RESET)                       Build and start the full stack\n"
	@printf "  $(CYAN)make up-dev$(RESET)                   Start stack in hot-reload dev mode (seeds test users)\n"
	@printf "  $(CYAN)make watch-dev$(RESET)                Start Docker Compose watch/sync loop\n"
	@printf "  $(CYAN)make down-dev$(RESET)                 Stop hot-reload dev stack\n"
	@printf "  $(CYAN)make build$(RESET)                    Build Docker images without starting them\n"
	@printf "  $(CYAN)make down$(RESET)                     Stop and remove containers\n"
	@printf "  $(CYAN)make restart$(RESET)                  Restart running services\n"
	@printf "  $(CYAN)make seed$(RESET)                     Seed test users (stack must be running, dev or prod)\n"
	@printf "  $(CYAN)make logs$(RESET)                     Follow logs for all services\n"
	@printf "  $(CYAN)make logs SERVICE=backend$(RESET)     Follow one service's logs\n"
	@printf "  $(CYAN)make ps$(RESET)                       Show service status\n"
	@printf "  $(CYAN)make back$(RESET)                     Rebuild and restart the backend only\n"
	@printf "  $(CYAN)make front$(RESET)                    Rebuild and restart the frontend only\n"
	@printf "  $(CYAN)make config$(RESET)                   Validate the Compose configuration\n"
	@printf "  $(CYAN)make clean$(RESET)                    Stop services and remove volumes\n\n"
	@printf "$(BOLD)Local development$(RESET)\n"
	@printf "  $(CYAN)make install$(RESET)                  Install locked frontend/backend dependencies\n"
	@printf "  $(CYAN)make check$(RESET)                    Run all local checks\n"
	@printf "  $(CYAN)make test$(RESET)                     Run backend and frontend unit tests\n"
	@printf "  $(CYAN)make backend-check$(RESET)            Type-check and lint the backend\n"
	@printf "  $(CYAN)make frontend-check$(RESET)           Lint and build the frontend\n"
	@printf "  $(CYAN)make format$(RESET)                   Format backend and frontend code with Prettier\n"
	@printf "  $(CYAN)make format-check$(RESET)             Check that the code is formatted\n"
	@printf "  $(CYAN)make doctor$(RESET)                   Check required local tools\n\n"
	@printf "$(DIM)Options: COMPOSE=..., COMPOSE_FILE=..., NPM=..., SERVICE=..., CONFIRM=1$(RESET)\n\n"

install:
	@printf "$(ARROW) Installing backend dependencies...\n"
	@$(NPM) --prefix backend ci
	@printf "$(ARROW) Installing frontend dependencies...\n"
	@$(NPM) --prefix frontend ci
	@printf "$(CHECK) Dependencies installed.\n"

build:
	@printf "$(ARROW) Building Docker images...\n"
	@$(COMPOSE_CMD) build
	@printf "$(CHECK) Docker images built.\n"

config:
	@printf "$(ARROW) Validating Compose configuration...\n"
	@$(COMPOSE_CMD) config --quiet
	@printf "$(CHECK) Compose configuration is valid.\n"

up:
	@printf "$(ARROW) Starting the stack...\n"
	@$(COMPOSE_CMD) up --build -d
	@printf "$(CHECK) Stack started. Frontend: $(BOLD)https://localhost:8443$(RESET)\n"

up-dev:
	@printf "$(ARROW) Starting the stack in hot-reload mode...\n"
	@$(DEV_COMPOSE_CMD) up --build -d
	@# The backend is healthy (migrated) here: frontend-dev waits for it. Seeding is idempotent,
	@# so the test users always exist, even after the database volume was deleted.
	@$(MAKE) seed
	@printf "$(CHECK) Dev stack started. Frontend: $(BOLD)https://localhost:8443$(RESET)\n"

watch-dev:
	@printf "$(ARROW) Starting Docker Compose watch/sync loop...\n"
	@$(DEV_COMPOSE_CMD) watch

down:
	@printf "$(ARROW) Stopping the stack...\n"
	@$(COMPOSE_CMD) down
	@printf "$(CHECK) Stack stopped.\n"

down-dev:
	@printf "$(ARROW) Stopping the hot-reload dev stack...\n"
	@$(DEV_COMPOSE_CMD) down
	@printf "$(CHECK) Dev stack stopped.\n"

restart:
	@printf "$(ARROW) Restarting services...\n"
	@$(COMPOSE_CMD) restart
	@printf "$(CHECK) Services restarted.\n"

# Works with both stacks (make up / make up-dev): they share the same project and services.
seed:
	@if ! $(COMPOSE_CMD) ps --status running --services 2>/dev/null | grep -qx backend; then \
		printf "$(WARN) The backend is not running. Start the stack first: $(BOLD)make up$(RESET) or $(BOLD)make up-dev$(RESET)\n"; \
		exit 1; \
	fi
	@printf "$(ARROW) Seeding the database...\n"
	@$(COMPOSE_CMD) exec backend npm run --silent seed
	@printf "$(CHECK) Database seeded. Test users: alice, bob, cedric, admin (@peerly.local / 12345678)\n"

logs:
	@$(COMPOSE_CMD) logs -f $(SERVICE)

ps:
	@$(COMPOSE_CMD) ps

back:
	@$(COMPOSE_CMD) up --build -d backend

front:
	@$(COMPOSE_CMD) up --build -d frontend

clean: config
	@printf "$(WARN) This removes containers and the PostgreSQL volume.\n"
	@if [ "$(CONFIRM)" != "1" ]; then \
		printf "$(YELLOW)Continue? $(RESET)$(DIM)[y/N]$(RESET) "; \
		read -r answer; \
		case "$$answer" in \
			y|Y|yes|YES) ;; \
			*) printf "$(WARN) Cleanup cancelled.\n"; exit 1 ;; \
		esac; \
	fi
	@$(COMPOSE_CMD) down --volumes --remove-orphans
	@printf "$(CHECK) Docker resources cleaned.\n"

check: format-check backend-check frontend-check test
	@printf "\n$(CHECK) $(BOLD)All checks passed.$(RESET)\n"

backend-check:
	@printf "$(ARROW) Checking backend types...\n"
	@$(NPM) --prefix backend run typecheck
	@printf "$(ARROW) Linting backend...\n"
	@$(NPM) --prefix backend run lint
	@printf "$(CHECK) Backend check passed.\n"

test: backend-test frontend-test

backend-test:
	@printf "$(ARROW) Running backend unit tests...\n"
	@$(NPM) --prefix backend test
	@printf "$(CHECK) Backend tests passed.\n"

frontend-test:
	@printf "$(ARROW) Running frontend unit tests...\n"
	@$(NPM) --prefix frontend test
	@printf "$(CHECK) Frontend tests passed.\n"

frontend-check:
	@printf "$(ARROW) Linting frontend...\n"
	@$(NPM) --prefix frontend run lint
	@printf "$(ARROW) Building frontend...\n"
	@$(NPM) --prefix frontend run build
	@printf "$(CHECK) Frontend checks passed.\n"

format:
	@printf "$(ARROW) Formatting backend and frontend...\n"
	@$(NPM) --prefix backend run --silent format
	@$(NPM) --prefix frontend run --silent format
	@printf "$(CHECK) Code formatted.\n"

format-check:
	@printf "$(ARROW) Checking formatting...\n"
	@$(NPM) --prefix backend run --silent format:check
	@$(NPM) --prefix frontend run --silent format:check
	@printf "$(CHECK) Code is formatted.\n"

doctor:
	@printf "$(ARROW) Checking required tools...\n"
	@command -v $(NPM) >/dev/null 2>&1 || { printf "$(RED)Missing npm$(RESET)\n"; exit 1; }
	@command -v docker >/dev/null 2>&1 || { printf "$(RED)Missing docker$(RESET)\n"; exit 1; }
	@$(COMPOSE_CMD) version >/dev/null 2>&1 || { printf "$(RED)Docker Compose is unavailable$(RESET)\n"; exit 1; }
	@printf "$(CHECK) Docker Compose and npm are available.\n"
