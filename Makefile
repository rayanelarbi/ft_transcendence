.DEFAULT_GOAL := help

COMPOSE := docker compose

.PHONY: help install dev build up down logs clean check backend-check frontend-check

help:
	@printf "Available targets:\n"
	@printf "  install          Install frontend and backend dependencies\n"
	@printf "  dev              Start the full Docker development stack\n"
	@printf "  build            Build all Docker images\n"
	@printf "  up               Start the stack in the background\n"
	@printf "  down             Stop and remove containers\n"
	@printf "  logs             Follow container logs\n"
	@printf "  check            Run backend and frontend checks\n"
	@printf "  clean            Stop the stack and remove its volumes\n"

install:
	cd backend && npm ci
	cd frontend && npm ci

dev: up

build:
	$(COMPOSE) build

up:
	$(COMPOSE) up --build -d

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f

clean:
	$(COMPOSE) down --volumes --remove-orphans

check: backend-check frontend-check

backend-check:
	cd backend && npm run typecheck

frontend-check:
	cd frontend && npm run lint && npm run build