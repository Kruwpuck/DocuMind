# Security — DocuMind

## Secret Management

### Database Password
- **Di Terraform**: variabel `db_password` bertipe `sensitive = true` — tidak tampil di output `terraform plan/apply`
- **Di ECS task**: dipass sebagai `environment` variable (untuk demo). Production: pindah ke `secrets` yang baca dari **AWS Secrets Manager**
- **Di kode**: tidak ada hardcoded credential — backend baca dari `process.env.DB_PASS`

### JWT Secret
- Disimpan di `backend/.env` (tidak di-commit — ada di `.gitignore`)
- Production: simpan di **AWS Secrets Manager** atau **SSM Parameter Store**, inject ke ECS task via `secrets` block

### AWS Credentials di Kode
- Backend (ECS): **tidak ada access key** di kode. AWS SDK otomatis pakai **IAM Task Role** yang di-attach ke ECS task
- CI/CD: **tidak ada access key** di GitHub Secrets. Pakai **OIDC** — GitHub Actions dapat token sementara dari AWS STS

---

## IAM Least Privilege

### ECS Task Role (`documind-task-role`)
Hanya boleh aksi spesifik pada resource spesifik:

| Service | Action | Resource |
|---------|--------|----------|
| S3 | `GetObject`, `PutObject` | `documind-docs-<account>/*` saja |
| DynamoDB | `PutItem`, `Query` | `documind-qa-history` saja |
| Bedrock | `InvokeModel` | `*` (tidak ada cara scope per model di IAM) |

### ECS Execution Role (`documind-exec-role`)
AWS managed policy `AmazonECSTaskExecutionRolePolicy` — hanya untuk:
- Pull image dari ECR
- Tulis log ke CloudWatch

### Catatan Production
Untuk production, IAM user untuk develop harus diganti dari `AdministratorAccess` ke custom policy yang hanya boleh manage resource DocuMind.

---

## Network Security

### Backend & Database Tidak Punya IP Publik
- RDS: `publicly_accessible = false` — tidak bisa diakses dari luar VPC
- ECS tasks: di private subnet, tidak ada public IP
- Satu-satunya entry point eksternal: **ALB** di public subnet, port 80/443

### Security Group Chain (Firewall Stateful)
```
Internet
  ↓ TCP 80
[ALB SG]  ← ingress 0.0.0.0/0:80
  ↓ TCP 3000
[Backend SG]  ← ingress HANYA dari ALB SG
  ↓ TCP 5432
[RDS SG]  ← ingress HANYA dari Backend SG
```
Implikasi: database tidak bisa diakses langsung dari internet, hanya dari backend yang sudah divalidasi ALB.

### Bastion Host
- SSH port 22 dibuka **hanya ke IP admin spesifik** (`var.admin_ip`)
- Tidak ada password SSH — hanya SSH key pair
- Kenapa lebih aman dari membuka port 5432 ke publik: bastion adalah titik akses tunggal yang bisa di-audit, bisa dimatikan, dan tidak mengekspos database langsung

### NACL vs Security Group
- **Security Group** (dipakai): stateful — response traffic otomatis diizinkan; berlaku per resource
- **NACL**: stateless — harus atur ingress + egress terpisah; berlaku per subnet. Tidak dipakai eksplisit di konfigurasi ini (default NACL allow all)

---

## CI/CD Security

### OIDC (OpenID Connect) — Tidak ada Long-Lived Key
GitHub Actions dapat **token sementara** (berlaku ~1 jam) dari AWS STS via OIDC. Tidak ada `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` di GitHub Secrets.

Trust policy role `github-actions-deploy` dikonfigurasi agar hanya repo dan branch spesifik yang bisa assume role:
```json
{
  "Condition": {
    "StringEquals": {
      "token.actions.githubusercontent.com:sub": "repo:<username>/DocuMind:ref:refs/heads/main"
    }
  }
}
```

### Workflow Security
- Tidak ada user input (`github.event.*`) diinterpolasi langsung di `run:` commands — semua via `env:` block
- Image di-tag dengan `github.sha` (commit hash) — tidak ada `latest` ambiguitas di production deploy

---

## Risiko & Mitigasi

| Risiko | Mitigasi |
|--------|---------|
| Data user dikirim ke Bedrock | Bedrock di AWS region — data tidak keluar cloud. Tambahkan data masking untuk PII jika perlu |
| LLM halusinasi | Prompt eksplisit "jawab HANYA dari dokumen"; user harus validasi jawaban |
| File upload berbahaya | Backend validasi tipe MIME; S3 bucket private — file tidak bisa diakses publik langsung |
| JWT secret lemah | Minimal 32 karakter random; rotasi berkala |
