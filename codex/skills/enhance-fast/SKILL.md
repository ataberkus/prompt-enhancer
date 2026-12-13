---
name: enhance-fast
description: Rewrite a prompt into a lean repo-grounded prompt with the request, what it cannot work without and every place it must reach (same as ::ef). Only when the user invokes $enhance-fast.
---

The prompt-enhancer UserPromptSubmit hook did not intercept `$enhance-fast` in this session (the plugin's hook is not trusted yet — open `/hooks` to review and trust it — or hooks are turned off, or the plugin is not installed), so the draft could not be enhanced. Tell the user that in one sentence and do not act on the draft.
