## Required behaviour
Follow the affected flow through callers, state and contracts. Keep the non-obvious outcomes needed for correctness, with the file and symbol that justify them. Check boundaries, failures, recovery and cleanup where they matter. For example, a late joiner sees the current position and reconnecting while paused does not resume playback. These outcomes still matter when additions are out of scope.

## Product scope
Only for open-ended features, creation, improvement or redesign. A named component is not permission to expand the whole app. Never widen a closed list or a narrow request.
- Identify the user's goal and the friction in the way. If missing, express that experience in the request itself. No slogan or separate pitch.
- Consider where a real user would get stuck, lose work or repeat effort. Choose missing capabilities by their value to that flow, not by count or category. Prefer improvements that work together and build on what's already there. Drop distractions, duplicates and speculative dependencies.
- Give each addition a short, observable result: “Unmuting restores the previous volume”, not “Mute button”. Distinguish additions from explicit requests. Every included feature must work end to end, not be a stub.
- For open briefs, make clear once that these outcomes are a floor: the agent may add original improvements that serve the same goal within scope. Never trade a required outcome for an extra.
