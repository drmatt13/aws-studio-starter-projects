# syntax=docker/dockerfile:1-labs@sha256:63e440b412b6acba117974e793b7e7f702e58ee65e044bdff1b8d388ee0d853b
# The Dockerfile syntax frontend is pinned by digest; update it deliberately.
# Keep both Node stages on the same reviewed multi-platform digest.
#
# Applies the committed migrations to the deployment's database. The database
# sits in the network's isolated subnets and nothing outside the VPC reaches it,
# so this task is how a release migrates it: npm run db:migrate:cloud. Locally,
# Compose verifies storage; database writes are separately reviewed.
#
# The build context is the repository root, so npm workspaces resolve @repo/*.
# Normalize the install inputs for both the platform workspace and a vendored app.
# Only this stage sees the source bind. The install layer is keyed by its outputs.
FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54 AS release-inputs
WORKDIR /install
RUN --mount=type=bind,source=.,target=/app \
    if [ -f /app/packages/aws-studio/package.json ]; then \
      mkdir -p /install/packages/aws-studio && cd /app/packages/aws-studio \
      && cp -R package.json src scripts cli cdk database local dev /install/packages/aws-studio/; \
    else \
      mkdir -p vendor && node -e 'const fs = require("node:fs"); const pin = require("/app/package.json").dependencies?.["aws-studio"]; if (!/^file:vendor\/aws-studio-[A-Za-z0-9.-]+\.tgz$/.test(pin)) throw Error("Expected a vendored aws-studio archive."); const file = pin.slice(5); fs.copyFileSync("/app/" + file, file);'; \
    fi

FROM node:24-bookworm-slim@sha256:dc26ae92c9fb15cf6b1d63e20f0944b2efe0f115b20e00be48fb23fceb061c54
WORKDIR /workspace
ENV FRAMEWORK_REPOSITORY_ROOT=/workspace

# OpenSSL remains part of the image's existing system toolset; the application
# database runtime is Rust-free. ca-certificates: TLS to the database is verified
# against the RDS bundle the framework writes, and to everything else against
# the system store.
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Manifests before sources, following Dockerfile.dev: editing a migration must
# not reinstall the workspace.
COPY --from=release-inputs /install/ ./
COPY --parents .nvmrc package.json package-lock.json ./**/package.json ./
RUN --mount=type=cache,target=/root/.npm \
    cp package.json /tmp/workspace-package.json \
    && npm pkg delete scripts.postinstall \
    && npm ci --prefer-offline --no-audit --no-fund \
    && mv /tmp/workspace-package.json package.json

# The contract and the migration packages it applies, then the framework's
# database helper and this task's entry point.
# The framework CLI loads the app-owned framework projections when generating Prisma.
COPY packages/framework-generated/src ./packages/framework-generated/src
COPY packages/database ./packages/database
RUN --mount=type=bind,source=.,target=/source \
    node node_modules/aws-studio/cli/aws-studio.cjs db:copy-configuration-inputs /source /workspace
RUN npm --workspace @repo/database run generate
COPY compute/tasks/db-migrate ./compute/tasks/db-migrate

ENV NODE_ENV=production
CMD ["node", "--import", "tsx", "compute/tasks/db-migrate/migrate.ts"]
