# Estimasi Biaya Bulanan

**Region:** ap-southeast-1 (Singapore)
**Skenario:** Development / MVP kecil, 1 ECS task, traffic rendah.

> Angka di bawah adalah **estimasi kasar**. Verifikasi selalu di [AWS Pricing Calculator](https://calculator.aws/pricing/2/home) sebelum presentasi — harga berubah sewaktu-waktu.

## Tabel Biaya Per Layanan

| Layanan | Konfigurasi | Est. Biaya/Bulan | Catatan |
|---|---|---|---|
| **RDS PostgreSQL** | db.t3.micro, 20 GB gp2, Single-AZ | ~$15–20 | Free Tier: 750 jam db.t3.micro + 20 GB selama 12 bulan pertama → **$0** |
| **ECS Fargate** | 0.25 vCPU / 0.5 GB, 1 task, 24/7 | ~$8–12 | Tidak ada Free Tier. Matikan saat tidak dipakai dengan `desired_count=0`. |
| **ALB** | 1 unit, traffic rendah | ~$16–18 | Biaya per jam ($0.008/jam) + LCU. Free Tier tidak mencakup ALB. |
| **NAT Gateway** | 1 unit | ~$32–35 | **Biaya terbesar!** $0.045/jam + $0.045/GB data. Matikan saat tidak dipakai. |
| **DynamoDB** | PAY_PER_REQUEST, < 1 juta req/bulan | ~$0 | Free Tier: 25 WCU + 25 RCU selamanya → volume dev hampir $0. |
| **S3** | < 1 GB storage, < 1000 req/bulan | ~$0 | Free Tier: 5 GB storage + 20.000 GET + 2.000 PUT per bulan. |
| **Amazon Bedrock** | Claude 3 Haiku, ~1000 req/bulan | ~$1–5 | Bayar per token. Haiku sangat murah (~$0.25/juta input token). |
| **ECR** | 1 repo, image < 500 MB | ~$0 | Free Tier: 500 MB/bulan storage. |
| **CloudWatch Logs** | Log group `/ecs/documind-backend` | ~$0–1 | Free Tier: 5 GB ingestion + 5 GB storage/bulan. |
| **EC2 Bastion** | t3.micro | ~$8 | Free Tier: 750 jam t3.micro selama 12 bulan → **$0**. |
| **Secrets Manager** | 2 secret (DB password, JWT) | ~$0.80 | $0.40/secret/bulan. |
| **Route 53** | 1 hosted zone + A record | ~$0.50 | $0.50/hosted zone/bulan. |

## Total Estimasi

| Skenario | Biaya/Bulan |
|---|---|
| Tahun pertama (Free Tier aktif) | ~$20–30/bulan (dominasi NAT GW + ALB) |
| Setelah Free Tier habis | ~$80–100/bulan |
| Saat tidak dipakai (destroy semua) | $0 |

## Tips Hemat Biaya

1. **NAT Gateway = biaya terbesar** → `terraform destroy` setelah sesi, `terraform apply` kembali saat lanjut.
2. **ALB** jalan terus → pertimbangkan destroy saat tidak dinilai.
3. **Bedrock** bayar per token → batasi ukuran konteks dokumen (dilakukan: `slice(0, 12000)` di `getText()`).
4. **RDS** → gunakan Free Tier db.t3.micro; set `skip_final_snapshot = true` untuk destroy bersih.
5. **ECS task** → set `desired_count = 0` saat tidak dipakai (biaya $0 untuk Fargate).

## Free Tier vs Berbayar

| Free Tier | Berbayar (tidak ada Free Tier) |
|---|---|
| RDS db.t3.micro (12 bulan) | ALB |
| EC2 t3.micro bastion (12 bulan) | NAT Gateway |
| DynamoDB (selamanya) | ECS Fargate |
| S3 5 GB (selamanya) | Bedrock (per token) |
| CloudWatch Logs 5 GB | Secrets Manager |
| ECR 500 MB | Route 53 hosted zone |
