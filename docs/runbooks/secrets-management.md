# Production Secrets Management

Production never stores a `.env` file on disk. Instead, sensitive runtime
secrets (`DB_PASSWORD`, `JWT_SECRET`, `PAYER_EMAIL_KEY`, `METRICS_TOKEN`, and any third-party
provider keys) live in a cloud secret manager and are injected in memory into
container environments at startup by [`ops/deploy/fetch-secrets.sh`](../../ops/deploy/fetch-secrets.sh).

## Secret Payload Structure

Create a JSON secret (default ID: `paynext/production/app`, configurable via the
`SECRET_ID` GitHub Environment variable):

```json
{
  "DB_PASSWORD": "<32+ byte random password>",
  "PAYER_EMAIL_KEY": "<64 random hexadecimal characters>",
  "JWT_SECRET": "<48+ byte random secret>",
  "METRICS_TOKEN": "<optional bearer token for /metrics>"
}
```

Generate `PAYER_EMAIL_KEY` once per environment with `openssl rand -hex 32`.
Use a separate value from the JWT secret. Retain the key for all database
restores, in the secret manager with restricted recovery access. Replacing
the key alone makes stored requests unreadable. Any rotation needs a tested
re-encryption and lookup-token migration.

For production log and trace delivery, include `LOKI_URL`,
`OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` (API HTTP endpoint ending in
`/v1/traces`) and `OTEL_EXPORTER_OTLP_ENDPOINT` (Caddy OTLP collector)
in the payload. Verify both slots can reach the collectors.

## Supported Secret Managers

Set `SECRET_MANAGER_PROVIDER` in the `production` GitHub Environment variables:

### 1. AWS Secrets Manager (`aws`, default)

1. Store the JSON secret at `paynext/production/app` in AWS Secrets Manager.
2. Attach an IAM Instance Profile to the production host with least-privilege
   read access to that secret (and `kms:Decrypt` if encrypted with a customer-managed KMS key):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ReadPaynextProdSecrets",
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue",
        "secretsmanager:DescribeSecret"
      ],
      "Resource": "arn:aws:secretsmanager:<region>:<account-id>:secret:paynext/production/app-*"
    },
    {
      "Sid": "DecryptSecretKMS",
      "Effect": "Allow",
      "Action": "kms:Decrypt",
      "Resource": "arn:aws:kms:<region>:<account-id>:key/<kms-key-id>",
      "Condition": {
        "StringEquals": {
          "kms:ViaService": "secretsmanager.<region>.amazonaws.com"
        }
      }
    }
  ]
}
```

3. Ensure `aws` CLI v2 and `python3` are installed on the production host.

### 2. GCP Secret Manager (`gcp`)

1. Create the secret `paynext-production-app` and set `SECRET_ID=paynext-production-app`.
2. Grant the host's service account `roles/secretmanager.secretAccessor` on that secret only:

```bash
gcloud secrets add-iam-policy-binding paynext-production-app \
  --member="serviceAccount:paynext-prod-vm@<project-id>.iam.gserviceaccount.com" \
  --role="roles/secretmanager.secretAccessor"
```

### 3. HashiCorp Vault (`vault`)

1. Write the secret to KV v2 (e.g. `secret/paynext/production/app`).
2. Configure a Vault policy granting `read` on `secret/data/paynext/production/app`:

```hcl
path "secret/data/paynext/production/app" {
  capabilities = ["read"]
}
```

3. Authenticate the host using AppRole or cloud IAM auth and set `VAULT_ADDR` /
   `SECRET_ID=secret/paynext/production/app`.

## Verification

On the production host, confirm no `.env` file exists on disk:

```bash
test ! -f /opt/paynext/.env && echo "OK: no .env on disk"
```
