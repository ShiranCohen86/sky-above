---
description: בדיקה מלאה - כל הסוכנים הקוראים במקביל וסיכום אחד
---
Run these read-only subagents in parallel (never fixer/designer here — they write code): code-reviewer (on the current branch vs main; if there is no diff, on the last 5 commits on main), company-audit in improvements mode, company-audit in features mode, ui-ux-reviewer (including accessibility/i18n), security-auditor, reliability-ops (including performance), qa-tester, alert-data-specialist.
Then give me one combined summary in Hebrew: must-fix items first (code review, security, false/missed alerts), then the top 5 improvements across all the other agents, then the top 3 new ideas, each in one line with its id, and say which one you would do first.

Every agent follows `.claude/QUALITY.md`. The summary must separate facts from guesses, include the honest Flightradar24 gap list from ui-ux-reviewer, and end with what was not checked.
