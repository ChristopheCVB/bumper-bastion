# Nuxt static generation with Railpack on Coolify

[Issue #73](https://github.com/ChristopheCVB/bumper-bastion/issues/73) · Tested against Bumper Bastion `f6a8c1a`, Railpack 0.43.0 and 0.45.0, and the Coolify v4.7.10 deployment source. The upstream Coolify helper revision inspected bundles Railpack 0.43.0. Check the target instance's helper version when running staging. [Coolify helper pin](https://github.com/coollabsio/coolify-helper/blob/9da621743344432c163d0b16cfaf2853c6b86a1f/src/Dockerfile#L16-L19)

## Build configuration

Add `/mise.toml` to the repository's `.dockerignore`. Railpack respects it when scanning version files and sending the build context to BuildKit. In both tested plans, Node resolves from `engines.node` (26.14.0) and pnpm from `packageManager` (12.26.0). Both pins stay in `package.json`, with the existing Mise template available for local development and CI. The current Dockerfile takes its runtime from the Node base image and its pnpm version from the manifest, so excluding the Mise file also works for the Docker build context. [Railpack file exclusions](https://railpack.com/config/excluding-files/) · [Railpack Node version detection](https://railpack.com/languages/node/#versions) · [Current Dockerfile](../../Dockerfile)

With the current `mise.toml` visible, 0.43.0's Mise reports an unknown `read_json` function, and 0.45.0's Mise rejects it in safe mode. Both plans still select pnpm as the package manager but fall back to pnpm 9.15.9 from the ambiguous v9 lockfile format. A successful `railpack prepare` by itself therefore does not verify the pin. [Mise safe mode](https://github.com/railwayapp/railpack/blob/v0.45.0/core/mise/mise.go#L187-L207) · [pnpm lockfile fallback](https://github.com/railwayapp/railpack/blob/v0.45.0/core/providers/node/package_manager.go#L381-L413)

Use a repository-root `railpack.json` with these commands:

```json
{
  "$schema": "https://schema.railpack.com",
  "steps": {
    "install": {
      "commands": ["pnpm install --frozen-lockfile"]
    },
    "build": {
      "commands": ["pnpm exec nuxt generate"]
    }
  }
}
```

The install override keeps the frozen dependency graph and removes Railpack's default unpinned global `pnpm add -g node-gyp`. Local installation completed using the custom command, including the repository's `nuxt prepare` lifecycle script. Nuxt generation writes the prerendered site to `.output/public`. Both plans retained the build step's working directory in the intermediate image, including `/app/.output/public`. The current `.dockerignore` filter for `**/.output` excludes prior local output from the input context. [Railpack install defaults](https://github.com/railwayapp/railpack/blob/v0.45.0/core/providers/node/package_manager.go#L158-L208) · [Railpack file exclusions](https://railpack.com/config/excluding-files/) · [Nuxt prerendering](https://nuxt.com/docs/4.x/getting-started/prerendering)

| Coolify setting | Value |
| --- | --- |
| Source and base directory | Git repository, `/` |
| Build strategy | Railpack |
| Site type | Static |
| Publish directory | `/.output/public` |
| Install, build, and start command overrides | Leave blank |
| Custom Nginx configuration | Use the default |

Coolify passes the repository's config to Railpack and maps dashboard command overrides into the plan. For Static, it builds the intermediate image with Buildx and copies `/app/.output/public` into `/usr/share/nginx/html` in a second image. The detected Nuxt server start command appears in the intermediate plan. Coolify uses the intermediate image as a copy source and runs the Nginx image. Default Static routing serves the generated files and responds with 404 for missing assets. [Coolify Railpack settings](https://coolify.io/docs/applications/builds/railpack) · [Coolify prepare command](https://github.com/coollabsio/coolify/blob/v4.7.10/app/Jobs/ApplicationDeploymentJob.php#L4778-L4839) · [Image build and copy](https://github.com/coollabsio/coolify/blob/v4.7.10/app/Jobs/ApplicationDeploymentJob.php#L4901-L4954) · [Static Nginx configuration](https://github.com/coollabsio/coolify/blob/v4.7.10/bootstrap/helpers/shared.php#L4995-L5009)

## Local verification

- Ran `railpack prepare --env CI=true --plan-out /path/to/plan.json --info-out /path/to/info.json .` on both Railpack versions. The info JSON resolved the manifest versions. The plan installed the exact versions via generated Mise configuration, used the two specified commands, and retained the build output in its deploy inputs.
- Installed from the frozen lockfile without an existing `node_modules`, using Node 26.14.0 and pnpm 12.26.0 with a warm pnpm store. `pnpm exec nuxt generate` prerendered `/`, `/200.html`, `/404.html` and `/_payload.json`. Nuxt downloaded and bundled Barlow and Barlow Condensed fonts during generation. Build egress for font downloads is another input to check on a cold build.
- Served only `.output/public` over local HTTP. The root responded with Bumper Bastion HTML. Both HTML-linked JS and CSS files, the three additional prerender artifacts, a sample WOFF2, all 13 game GLBs, and the cannon PNG texture returned successfully. The GLB and PNG responses matched their source files byte for byte. A missing model returned 404. [Game model list](../../app/fortress/models.ts)
- The workstation's Docker daemon was unavailable. The Buildx image build, Coolify image copy, and browser behavior on the target instance still require staging verification.

## Checks before retiring the Docker build

1. Deploy a known revision to a separate Coolify app using the settings above. Verify the app selects the intended commit and the installed Railpack helper resolves the manifest versions. Run a cold build and confirm frozen installation, font fetching, prerendering, and the second image's copy of `/app/.output/public` all succeed.
2. Check the deployed root, JS and CSS bundles, and a real GLB such as `/models/table/portcullis.glb` over HTTPS. Confirm the GLB response contains model bytes and a missing asset returns 404. Open the game in a WebGPU-capable browser, start a run, and verify the fortress, flippers, and enemies render without failed model or texture requests.
3. Exercise the release-triggered deployment against staging and confirm it deploys the intended release revision. Preserve a working Docker deployment through staging and verify the cutover recovery path before removing it.
