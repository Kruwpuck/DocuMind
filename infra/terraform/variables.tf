variable "region" {
  default = "ap-southeast-1"
}

variable "project" {
  default = "documind"
}

variable "db_username" {
  default = "documind"
}

variable "db_password" {
  sensitive = true
}

variable "container_image" {
  description = "Full URI of the backend Docker image in ECR"
}

variable "bastion_key_name" {
  description = "Name of the EC2 Key Pair for bastion host SSH access"
  default     = "documind-bastion-key"
}

variable "bastion_ami" {
  description = "AMI ID for Amazon Linux 2023 in ap-southeast-1 — run: aws ec2 describe-images --owners amazon --filters 'Name=name,Values=al2023-ami-*-x86_64' 'Name=state,Values=available' --query 'sort_by(Images, &CreationDate)[-1].ImageId' --output text --region ap-southeast-1"
  default     = "ami-REPLACE_ME"
}

variable "admin_ip" {
  description = "Your public IP CIDR for bastion SSH access (e.g. 1.2.3.4/32) — run: curl ifconfig.me"
  default     = "0.0.0.0/32"
}

variable "jwt_secret" {
  description = "JWT signing secret — minimum 32 random chars"
  sensitive   = true
}

variable "acm_cert_arn" {
  description = "ACM certificate ARN for HTTPS listener — leave empty for HTTP-only demo"
  default     = ""
}
