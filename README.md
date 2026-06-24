# DocuMind

Aplikasi web tanya-jawab dokumen bertenaga LLM (Generative AI), di-deploy di AWS.  
UKM bisa upload PDF/teks, lalu bertanya dalam bahasa natural tentang isinya.

---

## Arsitektur

```
                         Internet
                             │
                       [ Route 53 ]
                             │
                      [ CloudFront ]  (opsional — frontend statis)
                             │
                       [ ALB ] — public subnet — port 80/443
                             │
           ┌─────────────────┴──────────────────┐
           │            VPC (2 AZ)              │
           │                                    │
           │  PUBLIC SUBNET    PRIVATE SUBNET   │
           │  - ALB            - ECS Fargate    │
           │  - NAT GW           (NestJS :3000) │
           │  - Bastion        - RDS PostgreSQL  │
           │                     (port 5432)    │
           └────────────────────────────────────┘
                             │
   S3 (dokumen) · DynamoDB (riwayat Q&A) · Bedrock (LLM Claude)
   ECR (images) · CloudWatch (logs) · IAM Roles · Secrets Manager
```

**Alur request:**
1. User buka domain → Route 53 → ALB (public subnet)
2. ALB → ECS Fargate task NestJS (private subnet, port 3000)
3. Backend ← → RDS PostgreSQL (user & dokumen metadata)
4. Upload file → S3 (private bucket)
5. Q&A → Bedrock Claude → jawaban → DynamoDB (riwayat tersimpan)

---

## Tech Stack

| Layer | Pilihan | Alasan |
|-------|---------|--------|
| Frontend | React + Vite | SPA ringan, build statis |
| Backend | NestJS + TypeScript | Modular, TypeScript, DI pattern |
| SQL DB | RDS PostgreSQL | Data relasional user & dokumen, butuh FK + unique constraint |
| NoSQL DB | DynamoDB | Riwayat Q&A — append-only, volume tinggi, akses by userId cepat |
| File Storage | S3 (private) | Object storage murah, tahan lama, akses via IAM role |
| AI | AWS Bedrock (Claude) | LLM terkelola, tanpa kelola GPU, region AWS |
| Compute | ECS Fargate | Container tanpa kelola OS/server |
| IaC | Terraform | Reproducible, version-controlled, mudah destroy |
| CI/CD | GitHub Actions + OIDC | Tanpa long-lived AWS key di repo |

---

## Cara Menjalankan Lokal

**Prasyarat:** Docker + Docker Compose, Node.js ≥ 20

```bash
# 1. Clone repo
git clone <repo-url>
cd DocuMind

# 2. Isi environment variables backend
cp backend/.env.example backend/.env
# Edit backend/.env — minimal isi: JWT_SECRET, dan AWS credentials jika mau test Bedrock/S3

# 3. Jalankan semua service
docker compose up --build

# 4. Buat tabel DynamoDB lokal (wajib untuk fitur Q&A)
aws dynamodb create-table \
  --table-name documind-qa-history \
  --attribute-definitions AttributeName=pk,AttributeType=S AttributeName=sk,AttributeType=S \
  --key-schema AttributeName=pk,KeyType=HASH AttributeName=sk,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST \
  --endpoint-url http://localhost:8000 \
  --region ap-southeast-1
```

| URL | Keterangan |
|-----|-----------|
| http://localhost:8080 | Frontend React |
| http://localhost:3000 | Backend API |
| http://localhost:3000/health | Health check |

---

## Cara Deploy ke AWS

**Prasyarat:** AWS CLI v2, Terraform ≥ 1.6, Docker

```bash
# 1. Aktifkan Bedrock model access
# AWS Console → Amazon Bedrock → Model access → Request access → Anthropic Claude

# 2. Init dan apply Terraform (ECR dulu)
cd infra/terraform
terraform init
export TF_VAR_db_password='PasswordKuatMin8!'

terraform apply -target=aws_ecr_repository.backend \
  -var="container_image=PLACEHOLDER"

# 3. Build dan push image ke ECR
cd ../..
./scripts/deploy.sh
# Output: pushed <ECR_URI>:latest

# 4. Apply Terraform penuh dengan image asli
cd infra/terraform
ECR_URL=$(terraform output -raw ecr_repo_url)
terraform apply \
  -var="container_image=${ECR_URL}:latest"

# 5. Ambil URL aplikasi
terraform output alb_url
# → http://documind-alb-XXXXX.ap-southeast-1.elb.amazonaws.com

# 6. Cek health
./scripts/healthcheck.sh $(terraform output -raw alb_url)/health
```

**Bastion host** (akses DB private — setelah isi `var.admin_ip` dan `var.bastion_ami`):
```bash
# Cari AMI Amazon Linux 2023:
aws ec2 describe-images --owners amazon \
  --filters 'Name=name,Values=al2023-ami-*-x86_64' 'Name=state,Values=available' \
  --query 'sort_by(Images, &CreationDate)[-1].ImageId' --output text --region ap-southeast-1

# SSH tunnel ke RDS:
ssh -i ~/.ssh/documind-bastion-key.pem \
  -L 5432:$(cd infra/terraform && terraform output -raw rds_endpoint):5432 \
  ec2-user@$(cd infra/terraform && terraform output -raw bastion_public_ip) -N
```

---

## Environment Variables

Lihat `backend/.env.example` — tidak ada nilai rahasia di repo.

| Variable | Keterangan |
|----------|-----------|
| `PORT` | Port backend (default: 3000) |
| `JWT_SECRET` | Secret untuk sign JWT token |
| `DB_HOST` | PostgreSQL host |
| `DB_PORT` | PostgreSQL port (default: 5432) |
| `DB_USER` | PostgreSQL username |
| `DB_PASS` | PostgreSQL password |
| `DB_NAME` | Database name |
| `AWS_REGION` | Region utama (default: ap-southeast-1) |
| `BEDROCK_REGION` | Region Bedrock — bisa berbeda jika model belum tersedia di region utama |
| `BEDROCK_MODEL_ID` | Model ID Bedrock (contoh: `anthropic.claude-3-haiku-20240307-v1:0`) |
| `S3_BUCKET` | Nama S3 bucket untuk dokumen |
| `DDB_TABLE` | Nama tabel DynamoDB untuk riwayat Q&A |

---

## Dokumentasi

| File | Isi |
|------|-----|
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Diagram VPC, alur request, SQL vs NoSQL rationale |
| [`docs/DECISIONS.md`](docs/DECISIONS.md) | 3 Architecture Decision Records (ADR) |
| [`docs/COST.md`](docs/COST.md) | Estimasi biaya bulanan per layanan |
| [`docs/RUNBOOK.md`](docs/RUNBOOK.md) | Health check, log, akses DB, recovery |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Secret management, IAM, network security |

---

## Cleanup (Wajib Setelah Dinilai)

```bash
# Kosongkan S3 bucket:
aws s3 rm s3://documind-docs-<account-id> --recursive

# Destroy semua resource:
cd infra/terraform
terraform destroy -var="container_image=PLACEHOLDER"

# Screenshot output "Destroy complete!" sebagai bukti cleanup
```
