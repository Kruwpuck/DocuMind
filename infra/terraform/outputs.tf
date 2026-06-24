output "alb_url" {
  value       = "http://${aws_lb.alb.dns_name}"
  description = "Public URL of the Application Load Balancer"
}

output "ecr_repo_url" {
  value       = aws_ecr_repository.backend.repository_url
  description = "ECR repository URL — use this as container_image variable after pushing"
}

output "rds_endpoint" {
  value       = aws_db_instance.pg.address
  description = "RDS PostgreSQL endpoint (private — access via bastion tunnel)"
  sensitive   = true
}

output "bastion_public_ip" {
  value       = aws_instance.bastion.public_ip
  description = "Bastion host public IP for SSH tunnel"
}
