---
name: enhance-full
description: Rewrite a prompt into a complete repo-grounded spec (Surfaces, inferred requirements, added features), no new tests or smoke runs unless the settings or draft ask (same as ::e). Only when the user invokes $enhance-full.
---

The prompt-enhancer UserPromptSubmit hook did not intercept `$enhance-full` in this session (the plugin's hook is not trusted yet — open `/hooks` to review and trust it — or hooks are turned off, or the plugin is not installed), so the draft could not be enhanced. Tell the user that in one sentence and do not act on the draft.
