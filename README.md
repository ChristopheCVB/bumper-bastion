# Bumper Bastion

Install [mise](https://mise.jdx.dev/getting-started.html), then run these commands from the repository root.

```sh
mise trust
mise install
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to play Bumper Bastion.

```sh
mise exec -- pnpm lint
mise exec -- pnpm typecheck
mise exec -- pnpm test
```

## Environment

Copy `.env.example` to `.env` for local configuration. When using server sessions
or derived secrets, set `NUXT_APP_SECRET` to a value generated with
`openssl rand -base64 32`.

## Production build

Generate the static site and serve it locally over HTTP.

```sh
mise exec -- pnpm build
python3 -m http.server 4173 --bind 127.0.0.1 --directory .output/public
```

Open [http://localhost:4173](http://localhost:4173) to play the generated site. See [production deployment](docs/deployment.md) for the Coolify and GitHub Actions settings.

## Dependency updates

Dependabot checks npm dependencies and GitHub Actions weekly and groups minor and patch updates by ecosystem.

## Model credits

The [fortress model credits](public/models/CREDITS.md) list each reviewed file, creator source, adaptation, and CC0 notice.
