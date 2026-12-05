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
