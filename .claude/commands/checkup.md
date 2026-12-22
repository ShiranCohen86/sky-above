---
description: בדיקה מלאה - כל הסוכנים הקוראים במקביל וסיכום אחד
---
Run these read-only subagents in parallel (never fixer here — it writes code; designer runs in review-only mode, no edits): code-reviewer (on the current branch vs main; if there is no diff, on the last 5 commits on main), company-audit in improvements mode, company-audit in features mode, ui-ux-reviewer (including accessibility/i18n and Arabic voice), designer in review-only mode (390px Hebrew+English screenshots, no-warehouse), security-auditor, reliability-ops (including performance, CI and scale), qa-tester (including tests/coverage), alert-data-specialist (sole owner of the live source check; others consume its result).
Then give me one combined summary in Hebrew: must-fix items first (code review, security, false/missed alerts), then the top 5 improvements across all the other agents, then the top 3 new ideas, each in one line with its id, and say which one you would do first.

Every agent follows `.claude/QUALITY.md`. The summary must separate facts from guesses, include the honest Flightradar24 gap list from ui-ux-reviewer, and end with what was not checked.
