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

IMAGE_TAG="${IMAGE_TAG:-$(git rev-parse --short HEAD)}"

echo "Tagging and pushing as :${IMAGE_TAG}..."
docker tag "${PROJECT}-backend:latest" "${REPO}:${IMAGE_TAG}"
docker push "${REPO}:${IMAGE_TAG}"

echo ""
echo "Pushed: ${REPO}:${IMAGE_TAG}"
echo ""
echo "Use this for terraform apply:"
echo "  -var=\"container_image=${REPO}:${IMAGE_TAG}\""
