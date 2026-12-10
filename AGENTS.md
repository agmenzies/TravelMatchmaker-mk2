
## Finishing temporary worktrees

After a task merges and all sessions using its temporary worktree have exited,
the owning job or merge coordinator runs this from the primary checkout:

```sh
bash scripts/finish-worktree.sh /absolute/path/to/worktree main
```

Pass the actual merge target as the second argument. If the helper retains the
worktree, include its path, size and reason in the handoff. Squash merges may
require manual review because Git cannot prove commit ancestry.
