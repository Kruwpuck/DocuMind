resource "aws_lb" "alb" {
  name               = "${var.project}-alb"
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb.id]
  subnets            = aws_subnet.public[*].id
  tags               = { Name = "${var.project}-alb" }
}

resource "aws_lb_target_group" "be" {
  name        = "${var.project}-be"
  port        = 3000
  protocol    = "HTTP"
  vpc_id      = aws_vpc.main.id
  target_type = "ip"

  health_check {
    path                = "/health"
    matcher             = "200"
    interval            = 30
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }

  tags = { Name = "${var.project}-be-tg" }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.alb.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    # Redirect to HTTPS when cert provided; forward directly for HTTP-only demo
    type = var.acm_cert_arn != "" ? "redirect" : "forward"

    dynamic "redirect" {
      for_each = var.acm_cert_arn != "" ? [1] : []
      content {
        port        = "443"
        protocol    = "HTTPS"
        status_code = "HTTP_301"
      }
    }

    dynamic "forward" {
      for_each = var.acm_cert_arn == "" ? [1] : []
      content {
        target_group {
          arn = aws_lb_target_group.be.arn
        }
      }
    }
  }
}

resource "aws_lb_listener" "https" {
  count             = var.acm_cert_arn != "" ? 1 : 0
  load_balancer_arn = aws_lb.alb.arn
  port              = 443
  protocol          = "HTTPS"
  ssl_policy        = "ELBSecurityPolicy-TLS13-1-2-2021-06"
  certificate_arn   = var.acm_cert_arn

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.be.arn
  }
}

resource "aws_ecs_cluster" "main" {
  name = "${var.project}-cluster"
  tags = { Name = "${var.project}-cluster" }
}

resource "aws_cloudwatch_log_group" "be" {
  name              = "/ecs/${var.project}-backend"
  retention_in_days = 7
  tags              = { Name = "${var.project}-backend-logs" }
}

resource "aws_ecs_task_definition" "be" {
  family                   = "${var.project}-backend"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = aws_iam_role.exec.arn
  task_role_arn            = aws_iam_role.task.arn

  container_definitions = jsonencode([{
    name  = "backend"
    image = var.container_image

    portMappings = [{
      containerPort = 3000
      protocol      = "tcp"
    }]

    environment = [
      { name = "NODE_ENV",         value = "production" },
      { name = "PORT",             value = "3000" },
      { name = "DB_HOST",          value = aws_db_instance.pg.address },
      { name = "DB_PORT",          value = "5432" },
      { name = "DB_NAME",          value = "documind" },
      { name = "DB_USER",          value = var.db_username },
      { name = "AWS_REGION",       value = var.region },
      { name = "BEDROCK_REGION",   value = "us-east-1" },
      { name = "BEDROCK_MODEL_ID", value = "anthropic.claude-3-haiku-20240307-v1:0" },
      { name = "S3_BUCKET",        value = aws_s3_bucket.docs.bucket },
      { name = "DDB_TABLE",        value = aws_dynamodb_table.qa.name },
      { name = "DB_SSL",           value = "true" }
    ]

    secrets = [
      {
        name      = "DB_PASS"
        valueFrom = aws_secretsmanager_secret.db_password.arn
      },
      {
        name      = "JWT_SECRET"
        valueFrom = aws_secretsmanager_secret.jwt_secret.arn
      }
    ]

    logConfiguration = {
      logDriver = "awslogs"
      options = {
        "awslogs-group"         = aws_cloudwatch_log_group.be.name
        "awslogs-region"        = var.region
        "awslogs-stream-prefix" = "be"
      }
    }
  }])
}

resource "aws_ecs_service" "be" {
  name            = "${var.project}-backend"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.be.arn
  desired_count   = 1
  launch_type     = "FARGATE"

  network_configuration {
    subnets         = aws_subnet.private[*].id
    security_groups = [aws_security_group.backend.id]
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.be.arn
    container_name   = "backend"
    container_port   = 3000
  }

  depends_on = [aws_lb_listener.http, aws_lb_listener.https]
  tags       = { Name = "${var.project}-backend-svc" }
}
