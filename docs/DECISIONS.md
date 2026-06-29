# Architecture Decision Records (ADR)

## ADR-001: ECS Fargate vs EC2

**Keputusan:** Gunakan ECS Fargate untuk menjalankan container backend NestJS.

**Konteks:** Backend harus berjalan sebagai container Docker di private subnet AWS, tanpa perlu expose IP publik. Tim berukuran kecil (startup), tidak ada dedicated sysadmin.

**Alasan dipilih:**
- Tidak perlu patch/kelola OS server — AWS mengelola underlying host.
- Bayar hanya saat task berjalan (0.25 vCPU / 0.5 GB = ~$10–15/bulan).
- Scale horizontal cukup tambah `desired_count` atau aktifkan Auto Scaling.
- Integrates langsung dengan ALB target group dan CloudWatch Logs.

**Alternatif yang ditolak:**
- **EC2**: Lebih murah di skala besar, tapi harus kelola patching OS, AMI update, dan instance lifecycle.
- **AWS Lambda (backend penuh)**: Cold start tinggi untuk API REST dengan koneksi DB persisten (TypeORM connection pool).
- **App Runner**: Lebih simpel dari ECS tapi kontrol SG/VPC lebih terbatas.

**Konsekuensi:**
- Cold start saat task restart (~5–10 detik) — acceptable untuk MVP.
- Kontrol level-OS terbatas; tidak bisa install custom kernel module.

---

## ADR-002: RDS PostgreSQL vs DynamoDB untuk tiap data

**Keputusan:** Data users dan documents metadata → RDS PostgreSQL. Data qa_history (riwayat Q&A) → DynamoDB.

**Konteks:** Aplikasi punya dua jenis data: (1) data pengguna dan dokumen yang bersifat relasional dengan kebutuhan integritas referensial, (2) log percakapan Q&A yang bersifat append-only dan diakses by key.

**Alasan dipilih:**

*PostgreSQL untuk users + documents:*
- Email harus UNIQUE — mudah diimplementasikan dengan SQL constraint.
- `documents.user_id` adalah FK ke `users.id` — integritas referensial otomatis.
- Query umum: "semua dokumen user X, urut by created_at" — sangat efisien dengan index.
- Transaksi ACID diperlukan saat register (insert user + validasi uniqueness).

*DynamoDB untuk qa_history:*
- Pola akses sederhana: tulis satu record per Q&A, baca semua record satu user urut waktu.
- `pk = USER#<userId>` + `sk = QA#<timestamp>` → 1 query untuk fetch semua history.
- Volume bisa sangat besar (tiap user bisa punya ratusan Q&A) — DynamoDB scale horizontal otomatis.
- Schema-flexible: mudah tambah field `summary`, `rating`, dsb. tanpa migration.
- PAY_PER_REQUEST billing → hampir $0 saat volume rendah.

**Alternatif yang ditolak:**
- **DynamoDB untuk semua data**: Tidak ada JOIN native, constraint unik email sulit, query kompleks memerlukan scan mahal.
- **PostgreSQL untuk semua data**: Bisa dipakai, tapi tabel qa_history akan sangat besar dan butuh partitioning manual untuk scale.

**Konsekuensi:**
- Dua SDK berbeda (TypeORM untuk SQL, DynamoDB DocumentClient untuk NoSQL).
- Schema DDL harus dikelola via migration di production (TypeORM `synchronize: false`).

---

## ADR-003: Panggil Bedrock via Lambda vs Langsung dari Backend

**Keputusan:** Default menggunakan pemanggilan Bedrock **langsung dari backend** NestJS, dengan Lambda tersedia sebagai alternatif (kode di `ai-lambda/`).

**Konteks:** Backend NestJS perlu memanggil Amazon Bedrock untuk menghasilkan jawaban AI. Ada dua opsi: panggil dari dalam backend service, atau delegasikan ke AWS Lambda.

**Alasan dipilih (langsung dari backend):**
- Lebih sederhana: satu service, satu codebase, satu IAM role.
- Latensi lebih rendah (tidak ada hop tambahan backend → Lambda → Bedrock).
- ECS task sudah punya IAM role dengan `bedrock:InvokeModel` — tidak perlu infra tambahan.
- Untuk MVP dengan traffic rendah, Lambda overhead tidak worth it.

**Alternatif yang ditolak (Lambda):**
- (+) Skala AI request independen dari backend.
- (+) Bisa throttle/retry AI request secara terpisah.
- (-) Komponen infra tambahan (Lambda function, IAM role terpisah, invocation overhead).
- (-) Cold start Lambda (~1 detik) menambah latensi per request.

**Konsekuensi:**
- Request AI yang panjang (>30 detik) akan menahan satu worker backend. Mitigasi: loading state di frontend, ALB idle timeout dikonfigurasi ≥60 detik.
- Jika volume AI request tinggi, bisa pindah ke Lambda dengan mengaktifkan `ai-lambda/index.mjs`.
