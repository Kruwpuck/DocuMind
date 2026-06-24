#!/usr/bin/env bash
set -euo pipefail

REGION="${AWS_REGION:-ap-southeast-1}"
PROJECT="${PROJECT:-documind}"

ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REPO="${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com/${PROJECT}-backend"

echo "Logging in to ECR..."
aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "${ACCOUNT}.dkr.ecr.${REGION}.amazonaws.com"

echo "Building image..."
docker build -t "${PROJECT}-backend" ./backend

echo "Tagging and pushing..."
docker tag "${PROJECT}-backend:latest" "${REPO}:latest"
docker push "${REPO}:latest"

echo "Pushed ${REPO}:latest"
