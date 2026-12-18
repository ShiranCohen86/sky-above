---
description: בדיקה מלאה - כל הסוכנים במקביל וסיכום אחד
---
Run these read-only subagents in parallel (never fixer/designer here — they write code): code-reviewer (on the current branch vs main; if there is no diff, on the last 5 commits on main), improvement-advisor, feature-scout, ui-ux-reviewer, security-auditor, performance-auditor, reliability-ops, accessibility-i18n, qa-tester.
Then give me one combined summary in Hebrew: must-fix items first (code review and security), then the top 5 improvements across all the other agents, then the top 3 new ideas, each in one line with its id, and say which one you would do first.

Every agent follows `.claude/QUALITY.md`. The summary must separate facts from guesses, include the honest Flightradar24 gap list from ui-ux-reviewer, and end with what was not checked.
