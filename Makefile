DC := $(shell docker compose version >/dev/null 2>&1 && echo "docker compose" || echo docker-compose)

.PHONY: up down smoke
up:
	$(DC) -f deploy/docker-compose.yml up -d --wait
down:
	$(DC) -f deploy/docker-compose.yml down
smoke:
	bash deploy/smoke.sh
