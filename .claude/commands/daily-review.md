---
description: הסקירה היומית (רצה 3 פעמים ביום) - CR לשינויים החדשים ועוד סוכנים לפי סבב, עם ממצאים חדשים בלבד
argument-hint: "<סבב 1|2|3> <נתיב לקובץ הממצאים>"
---
Arguments: $ARGUMENTS
The first argument is the slot (1, 2 or 3). The second is the path of the findings log (a markdown file outside the repo, because the repo is public).

Findings log format, exactly:
- Line 1: `last-reviewed: <full commit hash>` (or `last-reviewed: none` before the first run).
- Line 2: `| id | date | agent | severity | title | status |`
- Line 3: `|---|---|---|---|---|---|`
- Then one row per finding.
If the log does not exist, create it in this format. If it exists but line 1 is not a `last-reviewed:` line (older logs started with the table), prepend `last-reviewed: none` as the new line 1 and keep the rest unchanged.

1. Run `git fetch origin main` first, so `origin/main` is current. Read the findings log and take the hash from line 1.
2. Run in parallel, passing each agent the findings log path:
   - code-reviewer on `git diff <last-reviewed>..origin/main` (on the first run, the last 5 commits). Skip it if there are no new commits.
   - Slot 1: security-auditor, qa-tester, ui-ux-reviewer (including accessibility/i18n).
   - Slot 2: reliability-ops (including performance), alert-data-specialist.
   - Slot 3: company-audit in improvements mode and company-audit in features mode (focused modes only, not the expensive full audit).
3. Merge their findings, drop anything already in the log (same id or same issue), and rank: security and must-fix bugs first, then by value for effort.
4. Append every new finding as a table row with status `open`, and replace line 1 with `last-reviewed: <current origin/main hash>` — replace that line only, never rewrite the table. Do not commit anything to the repo.
5. Output, in Hebrew, short enough to read on a phone:
   - One first line: how many new findings and the most urgent one, or "אין ממצאים חדשים" if there are none.
   - Up to 5 findings, numbered, one line each: the id, what is wrong or what to add, and why it matters to a user. Mark security items 🔴.
   - A last line saying the rest are in the log, if more than 5 were found.
Never include exploit steps, secrets or users' data in the output.

Every agent follows `.claude/QUALITY.md`: evidence before claims, severity ranked, fact separated from guess, limitations stated. A visual finding without a screenshot is marked as a guess.
