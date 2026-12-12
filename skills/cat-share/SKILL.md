---
name: cat-share
description: >-
  Deliver files in the current conversation, share or fetch cross-device files
  (up to 50 MiB each) through a private paseo_share Git repository, or publish
  HTML or Markdown through Orca when explicitly asked for an Orca public link.
  Triggers include "share this file", "show the file from my other computer",
  "latest shared artifact", "공유해줘", "올려줘", "다른 컴퓨터 파일", and
  "공유한 파일 가져와".
---

# cat-share

| Request | Delivery |
| --- | --- |
| “Send me the report” or “share this file” | Attach it to the current conversation or item when supported. Otherwise give its local path. |
| “Let me download this on my phone” or “fetch it on my other computer” | Use the private Git workflow below. The links require repository access. |
| “Create an Orca public link for this report” | Only on explicit request, use `orca artifacts share <file>` for the requested HTML or Markdown in the signed-in Orca runtime. Anyone with the link can open it without signing in. |

If Orca publishing is unavailable, report the blocker and keep the file local.
[Orca artifact documentation](https://orca.dev/docs/cli/reference#artifacts).

## Private Git commands

Run `node <skill-dir>/scripts/paseo-share.js <command> [arguments]`.
The CLI uses Node and Git with no daemon, GitHub Actions or MCP. Local state
and checkout live under `~/.paseo/share/` (`PASEO_SHARE_HOME` for tests).

```text
onboard [--machine <name>] [--branch <name>]
setup <repo-url> [--machine <name>] [--branch <name>]
publish <file...> [--note <text>]
list [--limit <number>]
latest
fetch <artifact-id|latest> [--output <path>] [--force]
status
```

All commands accept `--json`.

## First cross-device request

Installation is side-effect free. A private cross-device request authorizes
onboarding. Run `status` to read local configuration, then `onboard` if
unconfigured. Automatic setup requires an authenticated GitHub CLI. If needed,
ask for `gh` installation or `gh auth login --hostname github.com`. A GitHub
connector alone does not establish local Git push access.

`onboard` creates a private `<login>/paseo_share` or reuses the private repo
only if empty or recognized as a Paseo Share tree. It refuses public,
unrelated or incompletely inspected repositories and leaves them intact.
Report any refusal. For an alternative private remote (such as Forgejo),
verify privacy with the provider before `setup <repo-url>`. Use SSH or the OS
credential manager and keep credentials out of URLs and replies.

Use one repo per person or trusted device group, with write access for
trusted collaborators only. Each device onboards to the same repo.
Report repository, machine name, branch and checkout path. The CLI infers
the machine name unless the user supplies one (`--machine macbook`).

## Publish privately

Publish only to the configured private repository.

- Pass the intended files together to `publish` for one commit with an ID per
  file. When names are ambiguous, use the one indicated by context and name it.
  Return artifact IDs and the CLI's `[미리보기](...)` and `[다운로드](...)` links.
  Mobile recipients sign in to GitHub or Forgejo with repository access.
- Zip folders. Files can be up to 50 MiB. The reserved name `artifact.json`
  is rejected case-insensitively.
- The CLI refuses secret-looking names (`.env`, `*.pem`, `*.key`, SSH keys,
  `credentials`, `secrets`) and text with private-key or access-token signatures.
  Keep refused files out of the repository and replies. Git history retains
  published content, and the scanner covers text only.

## Find and fetch

Use `latest` for the last file and `list` for broader requests. Show the ID,
machine, time and name when several files fit equally. A preview suffices for
viewing. To use a local copy, fetch it and use the returned path.

For `fetch <id> --output <path>`, an existing directory keeps the original
filename. Otherwise the path names the destination file. Create the
directory first when needed. An identical existing file is reused, and a
different one is kept while the new file is written as `name (2).ext`.
Use `--force` only for an explicitly requested replacement.

`publish`, `list`, `latest` and `fetch` sync before acting. Artifacts under
`artifacts/<machine>/<year>/<month>/<id>/` are immutable. Fetch checks
`artifact.json`, path, size and SHA-256 and skips malformed entries.
Let the CLI manage the checkout.

## Push failures

The CLI rebases and retries concurrent pushes. A commit left in the managed
checkout after a failed push is retried on the next `list`, `latest`, `fetch`
or `publish`. Once the cause is fixed, use `list` to retry the existing
commit and keep its artifact IDs.
