.PHONY: help setup build up down restart logs migrate makemigrations seed test shell openapi clean

COMPOSE = docker compose
BACKEND_EXEC = $(COMPOSE) exec backend

help: ## Muestra la lista de comandos disponibles del monorepo
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

setup: ## Despliegue completo en un comando: copia .env, construye imágenes, migra BD y carga datos demo
	@test -f .env || cp .env.example .env
	$(COMPOSE) up -d --build
	$(BACKEND_EXEC) python manage.py makemigrations --noinput
	$(BACKEND_EXEC) python manage.py migrate --noinput
	$(BACKEND_EXEC) python manage.py runscript seed_demo_data
	@echo "============================================================"
	@echo " Tactical ERP Core listo:"
	@echo "  - Frontend React UI: http://localhost:5173"
	@echo "  - Swagger / OpenAPI: http://localhost:8000/api/docs/"
	@echo "  - Django Admin:      http://localhost:8000/admin/"
	@echo "============================================================"

build: ## Construye o reconstruye las imágenes Docker de backend y frontend
	@test -f .env || cp .env.example .env
	$(COMPOSE) build

up: ## Levanta toda la infraestructura (PostgreSQL 16, Redis 7, Django 5, React Vite)
	@test -f .env || cp .env.example .env
	$(COMPOSE) up -d --build

down: ## Detiene y elimina los contenedores activos preservando volúmenes
	$(COMPOSE) down

restart: ## Reinicia todos los contenedores del stack
	$(COMPOSE) restart

logs: ## Muestra logs en tiempo real de todos los servicios
	$(COMPOSE) logs -f --tail=100

makemigrations: ## Genera archivos de migración de Django
	$(BACKEND_EXEC) python manage.py makemigrations

migrate: ## Aplica las migraciones en PostgreSQL 16
	$(BACKEND_EXEC) python manage.py migrate

seed: ## Pobla la base de datos con el script idempotente de datos demo
	$(BACKEND_EXEC) python manage.py runscript seed_demo_data

test: ## Ejecuta la suite automatizada de pruebas unitarias e integración (pytest)
	$(BACKEND_EXEC) pytest -v --tb=short

shell: ## Inicia shell_plus interactivo (django-extensions)
	$(BACKEND_EXEC) python manage.py shell_plus

openapi: ## Exporta y valida el esquema OpenAPI 3.0
	$(BACKEND_EXEC) python manage.py spectacular --color --file schema.yml --validate

clean: ## Detiene contenedores y elimina volúmenes locales (DESTRUCTIVO)
	$(COMPOSE) down -v --remove-orphans
