# GitHub issue tracker

Track issues and specs in GitHub Issues. Use `gh` from this checkout.
Before creating an issue, verify the target with `gh repo view --json nameWithOwner`.
The expected repo is `ChristopheCVB/bumper-bastion`.

## Issue operations

- Publish a ticket or spec with `gh issue create --title "..." --body-file <file>`.
- Fetch a ticket with `gh issue view <number> --json number,title,body,labels,comments`.
- List tickets with `gh issue list --state open --json number,title,body,labels,comments`.
  Use `--label` to filter and adjust `--state` as needed.
- Comment with `gh issue comment <number> --body "..."`.
- Change labels with `gh issue edit <number> --add-label "..."` or `--remove-label "..."`.
- To close a ticket, post the explanation as a comment, then run `gh issue close <number>`.

## Sub-issues and dependencies

- Create a child with `gh issue create --parent <parent> ...`, or link an existing
  child with `gh issue edit <parent> --add-sub-issue <child>`.
- Add a blocker with `gh issue create --blocked-by <number> ...` or
  `gh issue edit <child> --add-blocked-by <blocker>`.
- Count open blockers with
  `gh api 'repos/{owner}/{repo}/issues/<number>' --jq .issue_dependencies_summary.blocked_by`.
  A ticket is unblocked when the count is zero.
- If native relationships are unavailable, record `Part of #<parent>` or
  `Blocked by: #<blocker>` near the top of the child issue.

## Pull requests as a triage surface

**PRs as a request surface: no.**

## Wayfinding operations

- Create the map as a GitHub issue with the `wayfinder:map` label. Its body
  holds Notes, Decisions-so-far, and Fog.
- Link tickets as sub-issues and apply their `wayfinder:<type>` label. The
  types are `research`, `prototype`, `grilling`, and `task`.
- For the frontier, list children with
  `gh api --paginate 'repos/{owner}/{repo}/issues/<map>/sub_issues'`.
  In map order, pick the first open child with no assignee and zero open blockers.
  If sub-issues are unavailable, use the map's task list and each child's blocker line.
- Claim the ticket with `gh issue edit <number> --add-assignee @me` as the first write.
- Resolve the ticket by commenting with the answer, closing it, then adding a
  short summary and issue link to Decisions-so-far on the map.

### Archive research before closing its ticket

1. Push an `archive/research/<name>` tag at the final commit of the temporary
   `research/<name>` branch. Verify the remote tag points to that full commit SHA.
2. Link the findings in the resolution comment using the full commit SHA.
   Update existing issue and comment links that point to the branch.
3. Check that the branch still points to the archived commit and has no open
   pull request or active worktree. Delete the temporary branch locally and
   remotely.
4. Verify the branch is gone in both places and the SHA links still resolve,
   then close the ticket.
