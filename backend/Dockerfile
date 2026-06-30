# ---- build stage ----
FROM node:20-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- runtime stage ----
FROM node:20-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
# Download AWS RDS CA bundle for SSL verification
RUN apt-get update -qq && apt-get install -y --no-install-recommends curl ca-certificates \
  && curl -sS https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem \
       -o /app/rds-ca-bundle.pem \
  && apt-get purge -y curl && rm -rf /var/lib/apt/lists/*
# Run as non-root for reduced attack surface
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
