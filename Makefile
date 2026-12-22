# Developer shortcuts. package.json scripts stay the source of truth for single
# commands; this file wraps them and adds multi-step workflows.
# Run `make` or `make help` to list targets. Works with GNU make and the BSD/macOS
# make 3.81 shipped with Xcode (no GNU-only syntax). Needs a POSIX shell.

SHELL := /bin/bash
.DEFAULT_GOAL := help

PNPM    ?= pnpm
COMPOSE ?= docker compose

IMAGE         ?= nextjs-boilerplate
MIGRATE_IMAGE ?= $(IMAGE)-migrate

# Baked into the client bundle at image build time (see docs/operations/docker.md).
NEXT_PUBLIC_APP_URL  ?= http://localhost:3000
NEXT_PUBLIC_APP_NAME ?= Acme

# Set CONFIRM=1 to skip the prompt on destructive targets.
CONFIRM ?=

.PHONY: help
help: ## Show this help
	@awk 'BEGIN {FS = ":.*## "} /^[a-zA-Z0-9_-]+:.*## / {printf "  \033[36m%-22s\033[0m %s\n", $$1, $$2} /^##@/ {printf "\n\033[1m%s\033[0m\n", substr($$0, 5)}' $(MAKEFILE_LIST)

##@ Setup

.PHONY: setup
setup: env docker-up install db-migrate ## First-time setup: .env, services, deps, migrations
	@echo ""
	@echo "Ready. Run 'make db-seed' to create an admin, then start the app with 'make dev'."

.PHONY: env
env: ## Create .env from .env.example and generate BETTER_AUTH_SECRET (never overwrites)
	@if [ -f .env ]; then \
	echo ".env already exists, leaving it untouched."; \
	else \
	cp .env.example .env; \
	secret=$$(openssl rand -base64 32); \
	sed -i.bak "s|^BETTER_AUTH_SECRET=.*|BETTER_AUTH_SECRET=\"$$secret\"|" .env && rm -f .env.bak; \
	echo "Created .env with a fresh BETTER_AUTH_SECRET."; \
	fi

.PHONY: install
install: ## Install dependencies (frozen lockfile, also installs Husky hooks)
	$(PNPM) install --frozen-lockfile

##@ Develop

.PHONY: dev
dev: ## Start the dev server on http://localhost:3000
	$(PNPM) dev

.PHONY: build
build: ## Production build (standalone output)
	$(PNPM) build

.PHONY: start
start: ## Serve the production build (run 'make build' first)
	$(PNPM) start

.PHONY: ui-add
ui-add: ## Add a shadcn/ui component: make ui-add c=dialog
	@test -n "$(c)" || { echo "Usage: make ui-add c=<component>"; exit 1; }
	$(PNPM) ui:add $(c)

##@ Quality

.PHONY: lint
lint: ## Lint and format check (Biome via Ultracite)
	$(PNPM) lint

.PHONY: format
format: ## Apply lint and format fixes
	$(PNPM) lint:fix

.PHONY: typecheck
typecheck: ## TypeScript check
	$(PNPM) typecheck

.PHONY: test
test: ## Unit tests (Vitest)
	$(PNPM) test

.PHONY: test-watch
test-watch: ## Unit tests in watch mode
	$(PNPM) test:watch

.PHONY: coverage
coverage: ## Unit tests with coverage
	$(PNPM) test:coverage

.PHONY: e2e
e2e: build ## End-to-end tests (builds first; needs 'make docker-up' and 'make db-migrate')
	$(PNPM) test:e2e

.PHONY: deps-check
deps-check: ## Architecture and unused-code rules (rev-dep)
	$(PNPM) deps:check

.PHONY: check
check: typecheck lint deps-check test ## Typecheck, lint, dependency rules and unit tests (run before a PR)

.PHONY: ci
ci: check ## Everything CI runs without Docker: check, build without env validation, audit
	SKIP_ENV_VALIDATION=1 $(PNPM) build
	$(PNPM) audit --prod --audit-level high

##@ Database

.PHONY: db-migrate
db-migrate: ## Apply migrations
	$(PNPM) db:migrate

.PHONY: db-generate
db-generate: ## Generate a migration from schema changes
	$(PNPM) db:generate

.PHONY: db-push
db-push: ## Push schema without a migration (throwaway dev databases only)
	$(PNPM) db:push

.PHONY: db-studio
db-studio: ## Open Drizzle Studio
	$(PNPM) db:studio

.PHONY: db-seed
db-seed: ## Seed admin@example.com with a random printed password
	$(PNPM) db:seed

.PHONY: db-reset
db-reset: ## DESTRUCTIVE: wipe local Docker data volumes, restart services, re-migrate
	@if [ "$(CONFIRM)" != "1" ]; then \
	read -r -p "This deletes ALL local compose data (database included). Continue? [y/N] " ans; \
	case "$$ans" in y|Y|yes|YES) ;; *) echo "Aborted."; exit 1;; esac; \
	fi
	$(COMPOSE) down -v
	$(COMPOSE) up -d --wait
	$(PNPM) db:migrate
	@echo "Database reset. Run 'make db-seed' to recreate the admin."

##@ Docker: local services

.PHONY: docker-up
docker-up: ## Start Postgres, Valkey, Redis REST shim, Mailpit and S3 storage
	$(COMPOSE) up -d --wait

.PHONY: docker-down
docker-down: ## Stop the local services (data volume is kept)
	$(COMPOSE) down

.PHONY: docker-ps
docker-ps: ## Show service status
	$(COMPOSE) --profile app ps

.PHONY: docker-logs
docker-logs: ## Follow service logs; limit with s=<service>, e.g. make docker-logs s=postgres
	$(COMPOSE) --profile app logs -f $(s)

##@ Docker: full stack and images

.PHONY: docker-app
docker-app: ## Run everything in Docker: services + migrate + app on :3000
	$(COMPOSE) --profile app up -d --build

.PHONY: docker-app-down
docker-app-down: ## Stop the full stack including the app container
	$(COMPOSE) --profile app down

.PHONY: docker-build
docker-build: ## Build the app image (NEXT_PUBLIC_APP_URL / NEXT_PUBLIC_APP_NAME are baked in)
	docker build \
	--build-arg NEXT_PUBLIC_APP_URL="$(NEXT_PUBLIC_APP_URL)" \
	--build-arg NEXT_PUBLIC_APP_NAME="$(NEXT_PUBLIC_APP_NAME)" \
	-t $(IMAGE) .

.PHONY: docker-run
docker-run: ## Run the app image with --env-file .env on :3000 (see docs/operations/docker.md)
	docker run --rm -p 3000:3000 --env-file .env $(IMAGE)

.PHONY: docker-migrate-image
docker-migrate-image: ## Build the migrator image
	docker build --target migrator -t $(MIGRATE_IMAGE) .

.PHONY: docker-migrate
docker-migrate: ## Run migrations from the image: make docker-migrate DB_URL=postgresql://...
	@test -n "$(DB_URL)" || { echo "Usage: make docker-migrate DB_URL=postgresql://user:pass@host:5432/db"; exit 1; }
	@$(MAKE) --no-print-directory docker-migrate-image
	docker run --rm -e DB_URL="$(DB_URL)" $(MIGRATE_IMAGE)

##@ Cleanup

.PHONY: clean
clean: ## Remove build output and test artifacts (.next, coverage, reports)
	rm -rf .next coverage playwright-report test-results blob-report tsconfig.tsbuildinfo

.PHONY: clean-all
clean-all: clean ## clean + remove node_modules
	rm -rf node_modules
