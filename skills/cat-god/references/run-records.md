# Run records

Read this only when another session or agent will continue the work, or when
you are resuming one.

Keep one `RUN.md` per task under `.paseobility/god/runs/<name>/` in the project
root, out of commits, with no secrets or raw transcripts. One agent writes each
record; a second agent starts its own.

```markdown
# <goal>

- Status: active | blocked | awaiting-input | complete | cancelled

## Scope
<in and out of scope; literal names, paths and formats>

## Criteria
- [ ] <criterion> — `<command>` → <expected> (last result and when)

## Decisions and changed paths

## Next step
```

To resume, list `.paseobility/god/runs/`, read the record whose goal matches
and run its criteria checks again before relying on an old result; files may
have changed since it was written.
