---
description: בדיקה מלאה - CR, הצעות לשיפור ורעיונות חדשים בבת אחת
---
Run these three subagents in parallel: code-reviewer (on the current branch vs main; if there is no diff, on the last 5 commits on main), improvement-advisor, and feature-scout.
Then give me one combined summary in Hebrew: first the must-fix findings from the code review, then the top 3 improvements, then the top 3 new ideas, each in one line, and say which one you would do first.
