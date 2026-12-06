# Bumper Bastion

Install [mise](https://mise.jdx.dev/getting-started.html), then run these commands from the repository root.

```sh
mise trust
mise install
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to see the Bumper Bastion starter page.

```sh
mise exec -- pnpm lint
mise exec -- pnpm typecheck
mise exec -- pnpm test
mise exec -- pnpm build
```

## Environment

Copy `.env.example` to `.env` for local configuration. When using server sessions
or derived secrets, set `NUXT_APP_SECRET` to a value generated with
`openssl rand -base64 32`.

For production, provide `NUXT_APP_SECRET` as a runtime environment variable. Use
a separate value per environment and keep it stable across deployments and
instances. [Nuxt application secret](https://nuxt.com/docs/4.x/guide/going-further/runtime-config#application-secret)

## Production image

Build and run the same image used by CI.

```sh
docker build --tag bumper-bastion .
docker run --rm --publish 127.0.0.1:3000:3000 bumper-bastion
```

Open [http://localhost:3000](http://localhost:3000) to see the Bumper Bastion starter page.

## Dependency updates

Dependabot checks npm dependencies, Docker base images, and GitHub Actions weekly and groups minor and patch updates by ecosystem.

When a Dependabot PR changes the Node.js version in `Dockerfile`, including a patch update, update `engines.node` in `package.json` in the same PR. The Docker build in CI checks that the image's Node.js version matches the manifest pin. Run `docker build --tag bumper-bastion .` to check the update locally.

## Model credits

The [fortress model credits](public/models/CREDITS.md) list each reviewed file, creator source, adaptation, and CC0 notice.
