## Development

Use Conventional Commits for every commit message. Write the subject as
`<type>(<optional scope>): <description>`, for example `docs(agents): configure engineering skills`.
Omit the parentheses when there is no scope.

### Server handlers

Default-export `defineHandler(...)` from API and route handlers. Import
`defineHandler` and request helpers explicitly from `nuxt/server` so they share
Nuxt's portable `RequestEvent`. [Nuxt server imports](https://nuxt.com/docs/4.x/guide/going-further/server-imports)

## Agent skills

### Issue tracker

Track issues and specs in GitHub Issues. For ticket operations, read `docs/agents/issue-tracker.md`.

### Triage labels

For triage and status changes, use the label mapping in `docs/agents/triage-labels.md`.

### Domain docs

This repo uses a single bounded context. Before exploring the codebase, read `docs/agents/domain.md`.
