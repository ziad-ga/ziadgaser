# syntax=docker/dockerfile:1
#
# Mirrors nourgaser2.0's shape (Bun builder -> nginx runner) so both sites
# deploy the same way onto the same host. Two stages rather than three: that
# project has a LaTeX stage to compile a résumé PDF, which this one has no
# equivalent of.
#
# The output is a plain static bundle, so nothing from the builder ships —
# the runtime image is nginx plus ~850KB of files.
#
# That property is also what makes cross-building to arm64 cheap: see the
# `--platform=$BUILDPLATFORM` note on the builder stage below.

###############################
# Stage 1: Build (Bun + Astro)
###############################
# `--platform=$BUILDPLATFORM` pins this stage to the machine doing the
# building (an amd64 CI runner) rather than the target architecture. The
# server is arm64, and without this the whole Bun install and Astro build
# would run under QEMU emulation — minutes instead of seconds.
#
# It is only safe because this stage emits nothing architecture-specific:
# the output is HTML, CSS, JS and fonts. Native binaries used during the
# build (sharp, esbuild) stay behind in this stage and never ship.
#
# Debian-based (not -alpine) on purpose: Astro's image pipeline pulls in
# sharp, which resolves prebuilt glibc binaries here. musl would force a
# source build.
FROM --platform=$BUILDPLATFORM oven/bun:1 AS builder
WORKDIR /app

# Dependencies first, so a source-only change reuses this layer.
COPY package.json bun.lock* ./
RUN if [ -f bun.lock ]; then bun install --frozen-lockfile; else bun install; fi

COPY . .

# Typecheck before building, so a type error fails the deploy instead of
# producing an image. Drop this line if you'd rather deploys never block on it.
RUN bunx astro check

RUN bunx astro build

###############################
# Stage 2: Runtime (nginx)
###############################
# No `--platform` here on purpose: this stage takes the TARGET platform, so
# `--platform linux/arm64` produces an arm64 nginx. It only ever COPYs — it
# never RUNs anything — so assembling it needs no emulation either.
FROM nginx:1.27-alpine AS runner

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/ || exit 1
