resource "aws_security_group" "bastion" {
  name_prefix = "${var.project}-bastion-"
  vpc_id      = aws_vpc.main.id

  # TODO: set var.admin_ip to your actual public IP — run: curl ifconfig.me
  ingress {
    from_port        = 22
    to_port          = 22
    protocol         = "tcp"
    cidr_blocks      = length(regexall(":", var.admin_ip)) == 0 ? [var.admin_ip] : []
    ipv6_cidr_blocks = length(regexall(":", var.admin_ip)) > 0 ? [var.admin_ip] : []
    description      = "SSH from admin IP only"
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = { Name = "${var.project}-bastion-sg" }
}

# TODO: replace var.bastion_ami with actual AMI ID for ap-southeast-1
# Run: aws ec2 describe-images --owners amazon --filters 'Name=name,Values=al2023-ami-*-x86_64' 'Name=state,Values=available' --query 'sort_by(Images, &CreationDate)[-1].ImageId' --output text --region ap-southeast-1
resource "aws_instance" "bastion" {
  ami                    = var.bastion_ami
  instance_type          = "t3.micro"
  subnet_id              = aws_subnet.public[0].id
  vpc_security_group_ids = [aws_security_group.bastion.id]
  key_name               = var.bastion_key_name

  tags = { Name = "${var.project}-bastion" }
}

# Allow bastion to reach RDS on port 5432
resource "aws_security_group_rule" "rds_from_bastion" {
  type                     = "ingress"
  from_port                = 5432
  to_port                  = 5432
  protocol                 = "tcp"
  source_security_group_id = aws_security_group.bastion.id
  security_group_id        = aws_security_group.rds.id
  description              = "PostgreSQL from bastion for admin access"
}
