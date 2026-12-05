# Carpark

Install [mise](https://mise.jdx.dev/getting-started.html), then run these commands from the repository root.

```sh
mise trust
mise install
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to see the Carpark starter page.

```sh
mise exec -- pnpm lint
mise exec -- pnpm typecheck
mise exec -- pnpm test
mise exec -- pnpm build
```

## Production image

Build and run the same image used by CI.

```sh
docker build --tag carpark .
docker run --rm --publish 127.0.0.1:3000:3000 carpark
```

Open [http://localhost:3000](http://localhost:3000) to see the Carpark starter page.

## Dependency updates

Dependabot checks npm dependencies, Docker base images, and GitHub Actions weekly and groups minor and patch updates by ecosystem.

When a Dependabot PR changes the Node.js version in `Dockerfile`, including a patch update, update `engines.node` in `package.json` in the same PR. The Docker build in CI checks that the image's Node.js version matches the manifest pin. Run `docker build --tag carpark .` to check the update locally.
