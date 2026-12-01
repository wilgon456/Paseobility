# macOS browser startup under Codex Seatbelt

A browser started by a restricted macOS worker can fail during
LaunchServices registration. Ego Lite commands can also fail to connect to
the browser's bootstrap service while an existing browser process remains
healthy. A registration failure alone leaves the cause open. Check the
execution context or an explicit permission denial before diagnosing a
sandbox issue.

Codex sets `CODEX_SANDBOX=seatbelt` for commands running within its macOS
sandbox. With that marker, `design-check` reports
`BROWSER_SANDBOX_RESTRICTED` before browser discovery or profile creation.
The CLI exits with status 2 and reports that layout verification is incomplete.

The runtime tests cover the guard before discovery, the macOS-only marker
check, and entry through a symlinked skill directory. The browser-backed
selftest covers normal rendering, including the panel spacing rules.

See [the Ego Lite troubleshooting guide](../skills/ps-browser/references/ego.md#macos-execution-boundary-and-startup-crashes)
for interactive CLI startup failures and the host's command-specific
permission flow.
