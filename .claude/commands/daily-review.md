---
description: הסקירה היומית (רצה 3 פעמים ביום) - CR לשינויים החדשים ועוד סוכנים לפי סבב, עם ממצאים חדשים בלבד
argument-hint: "<סבב 1|2|3> <נתיב לקובץ הממצאים>"
---
Arguments: $ARGUMENTS
The first argument is the slot (1, 2 or 3). The second is the path of the findings log (a markdown file outside the repo, because the repo is public). If the log does not exist, start it with a table header: `| id | date | agent | severity | title | status |`.

1. Read the findings log. Find the commit hash recorded on its first line as `last-reviewed: <hash>` (none on the first run).
2. Run in parallel, passing each agent the findings log path:
   - code-reviewer on `git diff <last-reviewed>..origin/main` (on the first run, the last 5 commits). Skip it if there are no new commits.
   - Slot 1: security-auditor, qa-tester, ui-ux-reviewer.
   - Slot 2: performance-auditor, reliability-ops, accessibility-i18n.
   - Slot 3: improvement-advisor, feature-scout.
3. Merge their findings, drop anything already in the log (same id or same issue), and rank: security and must-fix bugs first, then by value for effort.
4. Append every new finding to the log with status `open`, and set `last-reviewed:` to the current origin/main hash. Do not commit anything to the repo.
5. Output, in Hebrew, short enough to read on a phone:
   - One first line: how many new findings and the most urgent one, or "אין ממצאים חדשים" if there are none.
   - Up to 5 findings, numbered, one line each: the id, what is wrong or what to add, and why it matters to a user. Mark security items 🔴.
   - A last line saying the rest are in the log, if more than 5 were found.
Never include exploit steps, secrets or users' data in the output.
