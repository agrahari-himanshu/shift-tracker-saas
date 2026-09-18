# Grafana observability stack

Config for the self-hosted Grafana + Loki + Tempo + Promtail stack decided in
`docs/INFRASTRUCTURE_FDD.md` §8, superseding the earlier CloudWatch-for-logs decision now that
the actual deployed target is the single EC2 host, not ECS Fargate. The containers themselves are
defined in `docker-compose.yml` (local dev) and `docker-compose.prod.yml` (the live EC2 host) —
this directory holds only their config files, mounted read-only into each container.

- `loki-config.yaml` — single-binary Loki, filesystem storage, 7-day retention.
- `tempo.yaml` — OTLP receiver (grpc `4317` / http `4318`), local storage, 72h trace retention.
- `promtail-config.yaml` — ships containerized services' Docker logs, plus local dev's
  bare-process logs (`.logs/*.log`, written by `scripts/start-all.sh`), to Loki.
- `grafana/provisioning/datasources/datasources.yaml` — auto-provisions the Loki and Tempo
  datasources on container start, with a Loki→Tempo derived field so a log's `traceId` is a
  clickable link into its trace.

## Local dev

Started automatically by `pnpm run start-all` (part of the plain `docker-compose up -d` call —
no separate command). Grafana: http://localhost:3010 (`admin` / `$GRAFANA_ADMIN_PASSWORD`,
defaults to `admin` locally per `.env.example`).

## Production (EC2, `docker-compose.prod.yml`)

Picked up automatically by the existing `docker compose -f docker-compose.prod.yml up -d --build`
deploy command. Requires `GRAFANA_ADMIN_PASSWORD` to be set to a strong, non-default value in the
host's environment — `docs/INFRASTRUCTURE_FDD.md` §12's minimum bar for this round. Full
VPN/SSH-tunnel-only network lockdown for Grafana's port `3010` is a follow-up open item, not
resolved yet.
