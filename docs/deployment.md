# Production deployment

## GitHub Actions configuration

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
PR or have nothing to release skip the deployment job. Set the application's
Auto deploy mode to **Manual deployments only** so Coolify also skips ordinary
pushes.

Set the application's source branch to `main` and its source commit to
`HEAD`. Each deploy by application UUID builds the current tip of `main`,
which can advance between the release and the deployment or its retry.

The job waits up to 15 minutes after Coolify accepts the request and reports
the deployment's result in GitHub Actions. If the job fails, inspect the
deployment logs in Coolify and correct the cause. In the original GitHub
Actions run, open the **Deploy to Coolify** job and select **Re-run job**.
GitHub uses the successful Release Please job's saved output so the retry can
deploy without publishing another release. [GitHub guide to re-running jobs](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/re-run-workflows-and-jobs#re-running-a-specific-job)
