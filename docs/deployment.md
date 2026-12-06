# Production deployment

## Coolify application

Create a Git-backed application for `ChristopheCVB/bumper-bastion` and save
the following settings before the first release. [Coolify Railpack guide](https://coolify.io/docs/applications/builds/railpack)

| Setting | Value |
| --- | --- |
| Git source branch and commit | `main` and `HEAD` |
| Base directory | `/` |
| Build strategy | **Railpack** |
| Site type | **Static** |
| Publish directory | `/.output/public` |
| Internal port | `80` |
| Domains | The production HTTPS URL |
| Install, build, and start command overrides | Leave blank |
| Custom Nginx configuration | Keep the default |
| Advanced → Deployment → Auto deploy | **Manual deployments only** |

[`railpack.json`](../railpack.json) runs `pnpm install --frozen-lockfile` and
`pnpm build`, the same commands as CI. Railpack reads the exact versions from
`engines.node` and `packageManager` in [`package.json`](../package.json). The
build context excludes the local `mise.toml` template, which remains
available for local development and CI. Coolify copies `.output/public` from
the Railpack build into its Nginx image.

## GitHub Actions configuration

Use the Coolify team that owns the application to create an API token in
**Keys & Tokens → API Tokens**. For a self-hosted instance, enable API access
under **Settings → Advanced** and ensure GitHub-hosted runners can reach it.
[Coolify API token guide](https://coolify.io/docs/core/security/credentials/api-tokens)

In the repository's **Settings → Secrets and variables → Actions**, add the
following repository variables and secret.

| Name | Type | Value |
| --- | --- | --- |
| `COOLIFY_DOMAIN` | Variable | Coolify API hostname without `https://`, for example `coolify.example.com`. |
| `COOLIFY_APP_UUID` | Variable | UUID of the production Bumper Bastion application in Coolify. |
| `COOLIFY_API_TOKEN` | Secret | Coolify API token for the application's team with `deploy` and `read` permissions to trigger the rollout and poll its status. |

## Releases and retries

On a push to `main`, the Release Please workflow starts **Deploy to Coolify**
only after Release Please creates a release. Pushes that update the release
PR or have nothing to release skip the deployment job. Coolify's **Manual
deployments only** setting also prevents automatic deploys from Git events.

Each deploy by application UUID builds the current tip of `main`, which can
advance between the release and the deployment or its retry.

The job waits up to 15 minutes after Coolify accepts the request and reports
the deployment's result in GitHub Actions. If the job fails, inspect the
application's **Deployments** log and correct the cause. After a wait timeout,
check whether the Coolify deployment is still running or has since succeeded
before retrying. To retry from GitHub Actions, open **Deploy to Coolify** in
the original run and select **Re-run job**. GitHub uses the successful Release
Please job's saved output, so the retry deploys without publishing another
release. You can also deploy manually in Coolify. Use **Deploy (without
cache)** or **Redeploy (without cache)** if recovery requires a fresh image
build. [GitHub guide to re-running jobs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs#re-running-a-specific-job) · [Coolify deployment controls](https://coolify.io/docs/applications/deployments/overview)

## First release verification

1. Leave the new application undeployed until the Release Please release so
   the release job performs its first build. After an ordinary push to
   `main` that creates no release, confirm GitHub Actions skips **Deploy to
   Coolify** and the application's **Deployments** history has no new entry.
2. When Release Please creates the release, confirm **Deploy to Coolify**
   runs and waits for a successful Coolify result. In Coolify, verify the
   source revision came from `main` and the deployment built a fresh image.
   Check the Railpack log for the Node and pnpm versions pinned in
   `package.json`, the frozen install, successful font downloads, and Nuxt
   prerendering. Confirm Coolify packages the publish directory into its
   Nginx image.
3. Check the production URL over HTTPS. The homepage should return HTTP 200
   with the Bumper Bastion title and the initial Bastion Gate HP HUD. Verify
   the JS and CSS referenced by the page, the GLB model
   `/models/table/portcullis.glb`, and the texture
   `/models/cannon/tower/Textures/colormap.png` all load. A missing model URL
   should return HTTP 404.
4. Open the production URL in a browser and start a run. Verify that the
   playfield renders, Bastion Gate HP is visible, and both flippers move
   when you press **A** and **D** or use their on-screen controls. Check the
   browser network panel for failed game model or texture requests.
