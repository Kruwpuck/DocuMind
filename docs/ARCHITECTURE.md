# DocuMind — Architecture

## Diagram

```
                            Internet
                               │
                         ┌─────▼──────┐
                         │  Route 53  │  DNS A/Alias record → ALB
                         └─────┬──────┘
                               │
                    ┌──────────▼──────────┐
                    │   CloudFront (CDN)   │  static frontend (optional)
                    └──────────┬──────────┘
                               │
          ┌────────────────────▼────────────────────┐
          │            VPC  10.0.0.0/16             │
          │                                          │
          │  ┌─── PUBLIC SUBNETS (10.0.0-1.0/24) ──┐│
          │  │  ALB (port 80/443)                   ││
          │  │  NAT Gateway (EIP)                   ││
          │  │  Bastion Host (port 22 / admin IP)   ││
          │  └──────────────┬───────────────────────┘│
          │                 │ port 3000               │
          │  ┌─── PRIVATE SUBNETS (10.0.10-11.0/24)─┐│
          │  │  ECS Fargate — NestJS backend         ││
          │  │  RDS PostgreSQL  (port 5432)           ││
          │  └───────────────────────────────────────┘│
          └──────────────────────────────────────────┘
                               │
       ┌───────────────────────┼───────────────────────┐
       │                       │                       │
  ┌────▼─────┐          ┌──────▼──────┐        ┌──────▼──────┐
  │ Amazon S3│          │  DynamoDB   │        │   Bedrock   │
  │(documents│          │(qa_history) │        │  (Claude /  │
  │ private) │          │             │        │   Titan)    │
  └──────────┘          └─────────────┘        └──────▼──────┘
                                                       │
                                               ┌───────▼───────┐
                                               │ Lambda (opt.) │
                                               │ AI invocation │
                                               └───────────────┘

Supporting services:
  ECR — Docker image registry
  Secrets Manager — DB password, JWT secret
  CloudWatch — ECS logs (/ecs/documind-backend), metrics
  IAM Roles — task role (least privilege), exec role
```

## Request Flow

1. **User opens browser** → DNS query hits Route 53 → resolves to ALB DNS name (A/Alias record).
2. **ALB** (public subnet, port 80/443) receives HTTP request, health-checks backend (`GET /health → 200`), forwards to ECS task on port 3000.
3. **ECS Fargate task** (private subnet, no public IP) handles the request:
   - Auth: reads/writes `users` table in **RDS PostgreSQL** (port 5432, private).
   - Upload: stores file in **S3** (private bucket, IAM role — server-side upload).
   - Q&A: fetches document text from S3 → calls **Bedrock** (via NAT GW or optionally Lambda) → saves Q&A pair to **DynamoDB**.
   - History: queries **DynamoDB** by `pk = USER#<id>`.
4. **Response** travels back ALB → user.
5. **Admin access** to private resources (RDS, ECS) goes through **Bastion host** (SSH tunnel, port 22 restricted to admin IP).

## Port Map

| Connection | Port | Protocol | Source → Destination |
|---|---|---|---|
| User → ALB | 80 / 443 | TCP/HTTPS | Internet → SG-ALB |
| ALB → Backend | 3000 | TCP/HTTP | SG-ALB → SG-backend |
| Backend → RDS | 5432 | TCP | SG-backend → SG-RDS |
| Admin → Bastion | 22 | TCP/SSH | Admin-IP/32 → SG-bastion |
| Bastion → RDS | 5432 | TCP | SG-bastion → SG-RDS |
| Backend → Internet | 443 | TCP | via NAT Gateway (Bedrock, S3) |

TCP/IP underpins every row: IP address identifies the endpoint, port identifies the service, TCP provides ordered reliable delivery.

## Security Group Chain

```
SG-ALB      ← ingress 80/443 from 0.0.0.0/0
SG-backend  ← ingress 3000 from SG-ALB only
SG-RDS      ← ingress 5432 from SG-backend + SG-bastion only
SG-bastion  ← ingress 22 from <admin-IP>/32 only
```

**SG vs NACL:**
- Security Group = stateful (return traffic auto-allowed), attached per resource (ENI).
- NACL = stateless (must explicitly allow inbound AND outbound), attached per subnet.

## SQL vs NoSQL Data Placement

| Data | Storage | Reason |
|---|---|---|
| `users` | RDS PostgreSQL | Relational, needs UNIQUE constraint on email, password integrity |
| `documents` (metadata) | RDS PostgreSQL | FK to users, structured queries (filter by userId, sort by date) |
| `qa_history` (Q&A pairs) | DynamoDB | Append-only log, high volume potential, accessed by userId key, flexible schema |

Rule of thumb: **relational integrity + structured queries → SQL; append-only logs + key-based access → NoSQL**.

## Networking Fundamentals

- **VPC**: isolated virtual network, CIDR `10.0.0.0/16`.
- **Public subnet**: has route `0.0.0.0/0 → Internet Gateway` — resources can receive inbound internet traffic.
- **Private subnet**: has route `0.0.0.0/0 → NAT Gateway` — resources initiate outbound only (Bedrock API calls, updates).
- **Internet Gateway**: enables two-way internet for public subnets.
- **NAT Gateway**: enables outbound-only internet for private subnets (deployed in public subnet with EIP).
- **Route 53**: authoritative DNS. A/Alias record maps domain → ALB DNS name.
- **ALB**: Application Load Balancer. Layer-7 (HTTP-aware). Chosen over NLB because: host/path-based routing, HTTP health checks (`/health`), SSL termination — all L7 features.
