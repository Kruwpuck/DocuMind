# Runbook — DocuMind Operations

## Cek Health

```bash
# Via script (lokal atau dari bastion):
./scripts/healthcheck.sh http://<alb-url>/health

# Manual:
curl http://<alb-url>/health
# Expected: {"status":"ok","ts":"2026-..."}
```

ALB URL didapat dari:
```bash
cd infra/terraform && terraform output alb_url
```

---

## Lihat Log

### CloudWatch (production)
1. AWS Console → CloudWatch → Log groups → `/ecs/documind-backend`
2. Atau via CLI:
```bash
aws logs tail /ecs/documind-backend --follow --region ap-southeast-1
```

### Docker Compose (lokal)
```bash
docker compose logs -f backend
docker compose logs -f frontend
```

---

## Akses DB (Private — via Bastion Tunnel)

RDS tidak punya IP publik. Akses lewat SSH tunnel ke bastion:

```bash
# 1. Buka tunnel di background
ssh -i ~/.ssh/documind-bastion-key.pem \
  -L 5432:<rds-endpoint>:5432 \
  ec2-user@<bastion-public-ip> \
  -N &

# 2. Konek ke DB via tunnel
psql -h localhost -p 5432 -U documind -d documind

# 3. Setelah selesai, tutup tunnel
kill %1
```

Nilai `rds-endpoint` dan `bastion-public-ip`:
```bash
cd infra/terraform
terraform output rds_endpoint
terraform output bastion_public_ip
```

---

## Jika API Down

**1. Cek jumlah task ECS:**
```bash
aws ecs describe-services \
  --cluster documind-cluster \
  --services documind-backend \
  --query 'services[0].{running:runningCount,desired:desiredCount,status:status}' \
  --region ap-southeast-1
```

**2. Cek events ECS service:**
AWS Console → ECS → Clusters → `documind-cluster` → Services → `documind-backend` → Events tab

**3. Cek log error:**
```bash
aws logs tail /ecs/documind-backend --since 10m --region ap-southeast-1
```

**4. Force redeploy:**
```bash
aws ecs update-service \
  --cluster documind-cluster \
  --service documind-backend \
  --force-new-deployment \
  --region ap-southeast-1
```

**5. Jika image bermasalah — rollback ke SHA sebelumnya:**
```bash
# Lihat task definitions:
aws ecs list-task-definitions --family-prefix documind-backend --region ap-southeast-1

# Update service ke task def sebelumnya:
aws ecs update-service \
  --cluster documind-cluster \
  --service documind-backend \
  --task-definition documind-backend:<revision-sebelumnya> \
  --region ap-southeast-1
```

---

## Cleanup (Destroy Semua Resource)

```bash
cd infra/terraform

# Kosongkan S3 bucket dulu (wajib sebelum destroy):
BUCKET=$(terraform output -raw alb_url | sed 's|http://||' || true)
# atau ambil nama bucket dari console / state:
aws s3 rm s3://documind-docs-<account-id> --recursive

# Destroy semua:
terraform destroy \
  -var="container_image=PLACEHOLDER" \
  -var="db_password=PLACEHOLDER"
```

Screenshot output `Destroy complete!` → lampirkan sebagai bukti cleanup.
