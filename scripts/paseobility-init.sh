#!/usr/bin/env bash
set -euo pipefail

ROOT=""
INSTALL_CLAUDE=0
CLAUDE_MODE=none
SKIP_CONTEXT=0
FORCE_CONTEXT=0
BACKUP_EXISTING=1
MIGRATE_SKILLS=0
TARGET_HOME="$HOME"
CHECK_PASEO=1
SKIP_CUA_DRIVER=0
ALLOW_HOST_RUNTIME=0
SKILLS=()

usage() {
  cat <<'EOF'
Usage:
  paseobility-init.sh [--root PATH] [--with-claude] [--no-context] [--force-context]
  paseobility-init.sh --skill <name> [--skill <name>] [--no-context]
  paseobility-init.sh --migrate-skills [--with-claude] --no-context

Options:
  --with-claude       Link Claude skills to the canonical copies under .agents
  --claude-copy       Install independent Claude copies instead
  --migrate-skills    Move retired skill directories to backup after installing replacements
  --target-home PATH Install skills under this home (custom target; host runtime skipped by default)
  --no-paseo-check   Skip live Paseo CLI/daemon checks
  --skip-cua-driver     Do not install the Cua Driver runtime (docs-only/offline)
  --allow-host-runtime  Allow real host runtime installation even when the
                        skills --target-home is custom

Install Paseobility skills and generate project context.

Runtime:
  Selecting ps-cua or installing the full package also ensures the trycua
  Cua Driver exists (reused if present; never auto-upgraded). An ordinary
  --skill <other> install does not. A custom --target-home skips the real host
  runtime by default and logs why; --allow-host-runtime instead installs the
  driver on the real host at its normal host binary location.

Defaults:
  - installs skills to ~/.agents/skills
  - does not install to ~/.claude/skills unless --with-claude is passed
  - backs up existing same-name skill directories before replacement
  - generates .paseobility context files without overwriting existing files
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --root)
      [ "$#" -ge 2 ] && [ -n "$2" ] && [[ "$2" != --* ]] ||
        { echo "--root requires a path" >&2; exit 2; }
      ROOT="$2"
      shift 2
      ;;
    --with-claude)
      INSTALL_CLAUDE=1
      [ "$CLAUDE_MODE" = copy ] || CLAUDE_MODE=link
      shift
      ;;
    --claude-copy)
      INSTALL_CLAUDE=1
      CLAUDE_MODE=copy
      shift
      ;;
    --no-context)
      SKIP_CONTEXT=1
      shift
      ;;
    --force-context)
      FORCE_CONTEXT=1
      shift
      ;;
    --skill)
      [ "$#" -ge 2 ] && [ -n "$2" ] && [[ "$2" != --* ]] ||
        { echo "--skill requires a skill name" >&2; exit 2; }
      SKILLS+=("$2")
      shift 2
      ;;
    --no-backup)
      BACKUP_EXISTING=0
      shift
      ;;
    --migrate-skills)
      MIGRATE_SKILLS=1
      shift
      ;;
    --target-home)
      [ "$#" -ge 2 ] && [ -n "$2" ] && [[ "$2" != --* ]] ||
        { echo "--target-home requires a path" >&2; exit 2; }
      TARGET_HOME="$2"
      shift 2
      ;;
    --no-paseo-check)
      CHECK_PASEO=0
      shift
      ;;
    --skip-cua-driver)
      SKIP_CUA_DRIVER=1
      shift
      ;;
    --allow-host-runtime)
      ALLOW_HOST_RUNTIME=1
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

[ -n "$TARGET_HOME" ] || { echo "--target-home must not be empty" >&2; exit 2; }

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd -P)"
VERSION="$(sed -n '1p' "$REPO_ROOT/VERSION" 2>/dev/null || printf 'dev')"

if [ -z "$ROOT" ]; then
  if git rev-parse --show-toplevel >/dev/null 2>&1; then
    ROOT="$(git rev-parse --show-toplevel)"
  else
    ROOT="$(pwd -P)"
  fi
fi
ROOT="$(cd "$ROOT" && pwd -P)"

selected_skill() {
  local requested="$1" candidate
  [ "${#SKILLS[@]}" -eq 0 ] && return 0
  for candidate in "${SKILLS[@]}"; do
    [ "$candidate" = "$requested" ] && return 0
  done
  return 1
}

# Validate the entire selection before replacing any installed skill. Names
# are directory identifiers, not paths relative to either source or target.
if [ "${#SKILLS[@]}" -gt 0 ]; then
  for skill in "${SKILLS[@]}"; do
    if ! [[ "$skill" =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]] || [ "${#skill}" -gt 64 ]; then
      printf '[error] invalid skill name: %s\n' "$skill" >&2
      exit 2
    fi
    if [ ! -f "$REPO_ROOT/skills/$skill/SKILL.md" ]; then
      printf '[error] skill not found or missing SKILL.md: %s\n' "$skill" >&2
      exit 2
    fi
  done
fi

# Preflight every retired entry before copying anything. Moving a directory
# preserves local edits; symlink roots and unknown ownership fail closed.
retired_entries() {
  printf '%s\n' 'paseo-agent-tournament:ps-orchestration' \
    'paseo-session-brief:ps-project' 'paseo-project-bootstrap:ps-project' \
    'paseo-computer-use:ps-browser' 'paseo-skill-save:'
  # v3.0.0 renamed every skill from paseo-<name> to ps-<name>.
  local renamed
  for renamed in agent-cleanup browser cua design god multi \
    orchestration project research share spyware-check toss; do
    printf 'paseo-%s:ps-%s\n' "$renamed" "$renamed"
  done
}

check_retired() {
  local target="$1" old replacement dest
  [ "$MIGRATE_SKILLS" -eq 1 ] || return 0
  [ ! -L "$target" ] || { echo "Refusing symlink skill root: $target" >&2; return 1; }
  while IFS=: read -r old replacement; do
    selected_skill "$replacement" || continue
    if [ -n "$replacement" ] && [ ! -f "$REPO_ROOT/skills/$replacement/SKILL.md" ]; then
      echo "Replacement source missing: $replacement" >&2
      return 1
    fi
    dest="$target/$old"
    [ -e "$dest" ] || [ -L "$dest" ] || continue
    if [ -L "$dest" ] || [ ! -d "$dest" ] || [ -L "$dest/SKILL.md" ] ||
       [ "$(head -n 1 "$dest/SKILL.md")" != '---' ] ||
       ! sed -n '2,/^---$/p' "$dest/SKILL.md" | grep -Eq "^name: ['\"]?$old['\"]?[[:space:]]*$"; then
      echo "Refusing unrecognized retired skill: $dest" >&2
      return 1
    fi
  done < <(retired_entries)
}

check_retired "$TARGET_HOME/.agents/skills"
if [ "$INSTALL_CLAUDE" -eq 1 ]; then check_retired "$TARGET_HOME/.claude/skills"; fi

# Keep the original selection for migration/runtime semantics (empty means all).
install_names=()
for source in "$REPO_ROOT"/skills/*; do
  [ -f "$source/SKILL.md" ] || continue
  name=${source##*/}
  if selected_skill "$name"; then install_names+=("$name"); fi
done
mkdir -p "$TARGET_HOME"
TARGET_HOME="$(cd "$TARGET_HOME" && pwd -P)"
canonical_root="$TARGET_HOME/.agents/skills"
claude_root="$TARGET_HOME/.claude/skills"

correct_link() {
  [ -L "$1" ] && { [ "$(readlink "$1")" = "../../.agents/skills/$2" ] ||
    { [ -d "$canonical_root/$2" ] && [ "$1" -ef "$canonical_root/$2" ]; }; }
}

known_skill_link() {
  local dest="$1" name="$2" blob
  [ -f "$dest/SKILL.md" ] && [ ! -L "$dest/SKILL.md" ] || return 1
  cmp -s "$dest/SKILL.md" "$REPO_ROOT/skills/$name/SKILL.md" && return 0
  # A matching name alone cannot identify an unrelated user's skill. Require
  # the linked manifest to be one shipped for this skill in the checkout history.
  blob="$(git -C "$REPO_ROOT" hash-object --no-filters "$dest/SKILL.md")" || return 1
  git -C "$REPO_ROOT" rev-list --objects HEAD -- "skills/$name/SKILL.md" |
    grep -Fx "$blob skills/$name/SKILL.md" >/dev/null
}

state_dir="$TARGET_HOME/.paseobility/updates"
mkdir -p "$state_dir"
lock="$state_dir/update.lock"
if ! (set -C; : > "$lock") 2>/dev/null; then
  echo "Another install or update owns $lock; verify its status before retrying." >&2
  exit 1
fi
stage=""
cleanup_install() {
  [ -z "$stage" ] || rm -rf "$stage"
  rm -f "$lock"
}
trap cleanup_install EXIT
stage="$(mktemp -d "$state_dir/.install-XXXXXX")"
if [ "$INSTALL_CLAUDE" -eq 1 ]; then
  mkdir -p "$canonical_root" "$claude_root"
  if [ "$(cd "$canonical_root" && pwd -P)" != "$canonical_root" ] ||
     [ "$(cd "$claude_root" && pwd -P)" != "$claude_root" ]; then
    echo "Refusing linked skill roots; use the home containing the real skills directories." >&2
    exit 1
  fi
fi
for skill in "${install_names[@]}"; do
  if [ -L "$canonical_root/$skill" ]; then
    echo "Refusing linked canonical skill: $canonical_root/$skill" >&2
    exit 1
  fi
  dest="$claude_root/$skill"
  if [ "$INSTALL_CLAUDE" -eq 1 ] && [ -L "$dest" ] &&
      ! correct_link "$dest" "$skill" && ! known_skill_link "$dest" "$skill"; then
    echo "Refusing unrecognized Claude skill link: $dest" >&2
    exit 1
  fi
done
commit=""
if [ "$(git -C "$REPO_ROOT" rev-parse --show-toplevel 2>/dev/null || true)" = "$REPO_ROOT" ]; then
  commit="$(git -C "$REPO_ROOT" rev-parse HEAD)"
fi
if [ "$MIGRATE_SKILLS" -eq 1 ]; then
  while IFS=: read -r old replacement; do
    selected_skill "$replacement" || continue
    printf '%s\n' "$old" >> "$stage/retired"
  done < <(retired_entries)
fi
if perl -MJSON::PP -MDigest::SHA -MEncode -e 1 >/dev/null 2>&1; then
  perl "$SCRIPT_DIR/install-receipt.pl" "$REPO_ROOT" "$TARGET_HOME" "$stage" \
    "$VERSION" "$commit" "$CLAUDE_MODE" "${install_names[@]}"
else
  BACKUP_EXISTING=1
  printf '%s\n' \
    '[warn] Perl with JSON::PP, Digest::SHA and Encode is unavailable. Skipping the receipt and drift check.' \
    '[warn] All replaced skills will be backed up even with --no-backup. Running doctor requires Python 3.' >&2
fi

copy_skills() {
  local target="$1" backup_parent="$2" owner="$3"
  local backup_root backup_count=0 skill source dest
  mkdir -p "$target"
  backup_root="$backup_parent/Paseobility-${VERSION}-$(date -u +"%Y%m%dT%H%M%SZ")-$$"
  for skill in "${install_names[@]}"; do
    source="$REPO_ROOT/skills/$skill"
    dest="$target/$skill"
    if [ "$owner" = claude ] && [ "$CLAUDE_MODE" = link ] && correct_link "$dest" "$skill"; then
      continue
    fi
    if [ -e "$dest" ] || [ -L "$dest" ]; then
      if [ "$BACKUP_EXISTING" -eq 1 ] || [ -e "$stage/$owner-$skill" ]; then
        mkdir -p "$backup_root"
        if [ -L "$dest" ] && [ -d "$dest" ]; then
          # A relative link would point somewhere else inside skills-backups.
          cp -RH "$dest" "$backup_root/$skill"
          rm "$dest"
        else
          mv "$dest" "$backup_root/$skill"
        fi
        backup_count=$((backup_count + 1))
      else
        rm -rf "$dest"
      fi
    fi
    if [ "$owner" = claude ] && [ "$CLAUDE_MODE" = link ]; then
      ln -s "../../.agents/skills/$skill" "$dest"
      printf '[install] linked %s to %s\n' "$dest" "$canonical_root/$skill"
    else
      cp -R "$source" "$dest"
      printf '[install] copied %s to %s\n' "$skill" "$target"
    fi
  done

  if [ "$MIGRATE_SKILLS" -eq 1 ]; then
    local old replacement retired
    while IFS=: read -r old replacement; do
      selected_skill "$replacement" || continue
      retired="$target/$old"
      [ -d "$retired" ] || continue
      if [ -n "$replacement" ] && [ ! -f "$target/$replacement/SKILL.md" ]; then
        echo "Replacement missing; preserving $retired" >&2
        return 1
      fi
      mkdir -p "$backup_root"
      [ ! -e "$backup_root/$old" ] || { echo "Backup collision: $old" >&2; return 1; }
      mv "$retired" "$backup_root/$old"
      backup_count=$((backup_count + 1))
      printf '[migrate] moved %s to %s\n' "$retired" "$backup_root/$old"
    done < <(retired_entries)
  else
    # An old copy beside its replacement loads both descriptions and both sets
    # of instructions. Removal stays opt-in, so say how to finish the rename.
    local old replacement
    while IFS=: read -r old replacement; do
      [ -n "$replacement" ] && selected_skill "$replacement" || continue
      [ -d "$target/$old" ] && [ -f "$target/$replacement/SKILL.md" ] || continue
      printf '[warn] %s still sits beside %s in %s; rerun with --migrate-skills to move it to backup\n' \
        "$old" "$replacement" "$target" >&2
    done < <(retired_entries)
  fi

  if [ "$backup_count" -gt 0 ]; then
    printf '[backup] saved %s existing skill(s) to %s\n' "$backup_count" "$backup_root"
  fi
}

copy_skills "$TARGET_HOME/.agents/skills" "$TARGET_HOME/.agents/skills-backups" agents

if [ "$INSTALL_CLAUDE" -eq 1 ]; then
  copy_skills "$TARGET_HOME/.claude/skills" "$TARGET_HOME/.claude/skills-backups" claude
else
  printf '[skip] ~/.claude/skills not touched. Pass --with-claude to install there.\n'
fi

# Ensure the Cua Driver runtime when the ps-cua skill (or the full package)
# is selected. Idempotent: an existing driver is reused, never auto-upgraded.
RUNTIME_STATUS="not-requested"
wants_runtime=0
if [ "${#SKILLS[@]}" -eq 0 ] || selected_skill ps-cua; then
  wants_runtime=1
fi

printf '\n'
if [ "$wants_runtime" -eq 0 ]; then
  printf '[skip] Cua Driver runtime not requested for this skill selection.\n'
elif [ "$SKIP_CUA_DRIVER" -eq 1 ]; then
  printf '[skip] Cua Driver runtime install skipped (--skip-cua-driver).\n'
  RUNTIME_STATUS="skipped"
elif [ "$TARGET_HOME" != "$HOME" ] && [ "$ALLOW_HOST_RUNTIME" -eq 0 ]; then
  printf '[skip] Cua Driver runtime install skipped for custom --target-home (%s); pass --allow-host-runtime to install on the real host.\n' "$TARGET_HOME"
  RUNTIME_STATUS="skipped-custom-target"
else
  # Host runtime: use the driver's normal host binary location (or the
  # PASEOBILITY_CUA_BIN_DIR test hook). The custom --target-home only redirects
  # the skill copy, so it must not redirect the driver.
  if "$SCRIPT_DIR/paseobility-cua-driver.sh"; then
    RUNTIME_STATUS="installed"
  else
    RUNTIME_STATUS="failed"
  fi
fi

if [ "$SKIP_CONTEXT" -eq 0 ]; then
  printf '\n'
  if [ "$FORCE_CONTEXT" -eq 1 ]; then
    "$SCRIPT_DIR/paseobility-context.sh" --root "$ROOT" --force
  else
    "$SCRIPT_DIR/paseobility-context.sh" --root "$ROOT"
  fi
else
  printf '[skip] context generation skipped.\n'
fi

if [ "$RUNTIME_STATUS" = "failed" ]; then
  cat <<'EOF'

Skills were copied, but the Cua Driver runtime setup failed.
Installation may be incomplete (partial files possible). Resolve the error above and
re-run, or pass --skip-cua-driver to install skills only.
EOF
  exit 1
fi

if [ -f "$stage/installed.json" ]; then
  mv "$stage/installed.json" "$state_dir/installed.json"
  printf '[receipt] %s\n' "$state_dir/installed.json"
fi

printf '\n'
if [ "$CHECK_PASEO" -eq 1 ]; then
  # Diagnostics are optional and must never fail an otherwise successful skill
  # install (for example on a host without Python 3).
  if ! "$SCRIPT_DIR/paseobility-doctor.sh" --root "$ROOT" --target-home "$TARGET_HOME"; then
    printf '[warn] diagnostics unavailable (paseobility-doctor.sh exited non-zero); skills were still copied.\n' >&2
  fi
else
  printf '[skip] live Paseo checks skipped.\n'
fi

cat <<'EOF'

Done.
Restart the agent session or reload integrations if newly installed skills do not appear immediately.
EOF
