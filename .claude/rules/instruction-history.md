# Instruction history — toon format

`instruction-history.toon` is the single canonical session log. Append only; never delete or rewrite
an entry.

## Append at the end of every session

```yaml
  -
    id: <next sequential integer from the last entry>
    dateTime: "<ISO 8601 UTC timestamp>"
    date: <YYYY-MM-DD>
    type: <user_instruction|change|agent_task|interrupted>
    instruction: "<plain-English summary of what was asked>"
    category: <Feature addition|Bug fix|Enhancement|Update|Refactoring|Removal|Configuration|Change|Implementation>
    actionsTaken[N]: <action 1>,<action 2>,...
    evidence: "<what you actually ran, and against which tier>"
    gate: "rung <N> — <mechanism, or the written reason for stopping at 6/7>"
    verificationRef: [VC-XXXX]         # omit if exempt — see verification-logging.md
```

Update the header count `instructions[N]:` to match the new total.
If interrupted mid-session, write a partial entry with `type: interrupted`.
QA Reviewer blocks closure if the entry is missing.

## The fields that earn their keep

`evidence` and `gate` are not ceremony. Automated coverage here reaches one module, so for everything
else the log is the only place that records *how* something was known to work and *what stops it
breaking again*.

Beyond the required fields, add any of these when they apply — they are the parts that cannot be
re-derived from the diff:

- `FALSE START, REVERTED: <hypothesis> — <why it was wrong> — <commit>`
- `VALIDATION MISS: <what the check failed to catch> — <what it does now>`
- `TRAP RECORDED: <command or step that looks right and is not>`

## Record the residual when a proposed fix is declined

If a fix, gate or wiring change is proposed and **not** taken — declined, deferred, or descoped — add
one line naming what stays open and what it costs if it recurs:

```yaml
residual: "enhanced-routes.ts has no requireAuth on 9 routes — replacing the token generator
           secures new tokens only; anyone holding or guessing a token still gets full read and
           write access to that itinerary"
```

**Why:** in the project this practice comes from, a wiring edit was declined during a defect fix.
That was a reasonable call at the time. The consequence — the same false defect propagating a fifth
time — was not visible when the call was made. A one-line residual makes the next recurrence
predictable instead of surprising, and gives `gate-engineer` a queue item.

`report-intake` step 2 greps these, so a recurrence that was predicted when a fix was declined is
recognised as such rather than triaged as new.

**This is not a record of who was right. It is a record of what remains true.**

## Who writes it

The **orchestrator**, not `product-owner`. The value is the root-cause narrative and the false
starts; a summariser flattens exactly the part worth keeping.
