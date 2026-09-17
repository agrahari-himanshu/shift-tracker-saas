# Minimal-cost AWS infrastructure

CloudFormation templates for a **near-zero-cost, pre-launch** tier: one EC2 instance running
Postgres + Redis + the api container, S3 static hosting for the three frontends, and SES send
permissions. See `docs/INFRASTRUCTURE_FDD.md`'s revision note for why this deliberately skips
the documented Fargate/ALB/RDS/ElastiCache/multi-environment design until there's real traffic.

Region used below: `us-east-1`.

## Estimated monthly cost

- EC2 `t3.micro` + 20GB gp3 EBS: free-tier-eligible for 12 months on a new AWS account,
  otherwise roughly $8–10/mo.
- S3 static website hosting for 3 low-traffic SPAs: well under $1/mo.
- SES: no fixed cost; free tier covers low send volume, sandbox mode has no cost at all.
- Data transfer: negligible at pre-launch traffic levels.

## Deploy order

Run these in order; each later stack imports outputs from the network stack by name.

### 1. Network

```bash
aws cloudformation deploy \
  --template-file infra/cloudformation/01-network.yaml \
  --stack-name shift-tracker-network \
  --parameter-overrides SshAllowedCidr=<your-ip>/32 \
  --region us-east-1
```

### 2. Compute (EC2 host)

```bash
aws cloudformation deploy \
  --template-file infra/cloudformation/02-compute.yaml \
  --stack-name shift-tracker-compute \
  --parameter-overrides NetworkStackName=shift-tracker-network \
  --capabilities CAPABILITY_NAMED_IAM \
  --region us-east-1
```

Retrieve the generated SSH private key (created by `AWS::EC2::KeyPair`, stored in SSM):

```bash
KEY_ID=$(aws cloudformation describe-stacks --stack-name shift-tracker-compute \
  --query "Stacks[0].Outputs[?OutputKey=='KeyPairId'].OutputValue" --output text --region us-east-1)

aws ssm get-parameter --name "/ec2/keypair/${KEY_ID}" --with-decryption \
  --query Parameter.Value --output text --region us-east-1 > shift-tracker-minimal-key.pem
chmod 400 shift-tracker-minimal-key.pem
```

Get the instance's public IP:

```bash
aws cloudformation describe-stacks --stack-name shift-tracker-compute \
  --query "Stacks[0].Outputs[?OutputKey=='InstancePublicIp'].OutputValue" \
  --output text --region us-east-1
```

SSH in with `ssh -i shift-tracker-minimal-key.pem ec2-user@<InstancePublicIp>`, or use SSM
Session Manager instead (no open port needed): `aws ssm start-session --target <InstanceId>`.

### 3. Static sites (S3)

Bucket names must be globally unique — change the defaults in the template if they're taken.

```bash
aws cloudformation deploy \
  --template-file infra/cloudformation/03-static-sites.yaml \
  --stack-name shift-tracker-static-sites \
  --region us-east-1
```

### 4. SES (deferred — run once a sending domain is chosen)

```bash
aws cloudformation deploy \
  --template-file infra/cloudformation/04-ses.yaml \
  --stack-name shift-tracker-ses \
  --parameter-overrides DomainName=mail.example.com HostedZoneId=<optional-zone-id> \
  --region us-east-1
```

If `HostedZoneId` is omitted, add the 3 DKIM CNAME records manually at your DNS host using the
stack's `DkimToken*` outputs. SES starts in **sandbox mode** — it can only send to verified
addresses until you request production access.

## First-time database setup (fresh instance only)

After the first `scripts/deploy-api.sh` run against a brand-new (empty) Postgres volume,
migrations must be applied once — `docker-compose.prod.yml` starts the `api` container but does
not run `prisma migrate deploy` itself:

```bash
docker exec shift-tracker-api sh -c \
  'DATABASE_URL="$PRISMA_DIRECT_URL" npx prisma migrate deploy --schema=prisma/schema.prisma'
```

(`prisma/migrations/20260908190000_add_timelog_open_shift_unique_index` used to fail here with
`relation "uniq_one_open_timelog_per_staff" already exists` on a true replay from empty — its
effect was already baked into the `0_init` baseline migration. Fixed 2026-09-17 by making that
migration's `CREATE UNIQUE INDEX` idempotent, so a fresh deploy just applies cleanly now.)

## Manual `.env` files on the instance

Secrets are plain `.env` files on the box, not Secrets Manager, per the minimal-cost decision.
After SSH/SSM access to the instance, create two files under the repo root
(`REMOTE_DIR` from `scripts/deploy-api.sh`), both `chmod 600`, neither committed:

- **`.env`** (repo root) — used by `docker-compose.prod.yml` for its own `${...}` variable
  substitution, not passed into any container. Needs:
  ```
  POSTGRES_APP_PASSWORD=<a strong password, matches docker/init-app-role.sh's app role>
  POSTGRES_SUPERUSER_PASSWORD=<a strong password>
  ```
- **`apps/api/.env`** — the application's own runtime secrets, injected into the `api`
  container via `env_file`. Populate from `apps/api/.env.example` (`JWT_SECRET`,
  `JWT_REFRESH_SECRET`, `DEVICE_JWT_SECRET`, `GEMINI_API_KEY`, `STRIPE_SECRET_KEY`,
  `RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET`, etc.). `DATABASE_URL`, `PRISMA_DIRECT_URL`,
  `REDIS_URL`, `NODE_ENV`, `PORT`, and `LOG_LEVEL` are already set directly in
  `docker-compose.prod.yml` and don't need to be in this file.

## Deploying application code

See `scripts/deploy-api.sh` (rsyncs the repo + rebuilds the `api` container) and
`scripts/deploy-frontends.sh` (builds each Vite app and syncs `dist/` to its S3 bucket).
