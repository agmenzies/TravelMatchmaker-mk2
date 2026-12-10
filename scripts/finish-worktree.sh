#!/usr/bin/env bash
# Run from the primary checkout after the owning job has released its worktree.
set -euo pipefail
target=$(cd "${1:?provide the completed worktree path}" && pwd -P)
primary=$(git rev-parse --show-toplevel)
retain() {
  echo "Retained $(du -sh "$target") ($1)" >&2
  exit 1
}
[[ "$primary" != "$target" && "$(git -C "$target" rev-parse --show-toplevel)" == "$target" ]] || retain 'expected a separate worktree root'
# Verify registration before inspecting or changing the target.
git worktree list --porcelain | grep -Fx "worktree $target" >/dev/null || retain 'not registered here'
base=${2:-main}
git check-ref-format "refs/heads/$base" || retain 'invalid merge branch'
remote=$(git ls-remote --exit-code --refs origin "refs/heads/$base") || retain 'could not verify remote merge branch'
tip=${remote%%[[:space:]]*}
git cat-file -e "$tip^{commit}" 2>/dev/null || retain 'fetch the merge branch and retry'
git merge-base --is-ancestor "$(git -C "$target" rev-parse HEAD)" "$tip" || retain 'HEAD not confirmed merged into the remote target'
status=$(git -C "$target" status --porcelain --untracked-files=normal --ignored=matching --ignore-submodules=none)
[[ -z "$status" ]] || retain 'contains changes, untracked files or ignored files'
git worktree remove "$target" || retain 'Git declined removal'
