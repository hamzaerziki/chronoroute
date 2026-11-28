FROM node:20-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM rust:1 AS backend
WORKDIR /app/backend
COPY backend/Cargo.toml backend/Cargo.lock ./
COPY backend/src ./src
RUN cargo build --release

FROM debian:bookworm-slim AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 appuser \
    && mkdir -p /app /data \
    && chown -R appuser:appuser /app /data
COPY --from=backend /app/backend/target/release/hours-trucker-api /app/hours-trucker-api
COPY --from=frontend /app/frontend/dist /app/frontend/dist
USER appuser
WORKDIR /app
EXPOSE 8080
ENV DATABASE_URL=sqlite:///data/hours_trucker.db \
    STATIC_DIR=/app/frontend/dist \
    PORT=8080 \
    RUST_LOG=info
VOLUME ["/data"]
CMD ["/app/hours-trucker-api"]
