## Reach: every place it belongs
For a new feature or a change that might affect several places, identify the in-scope **Surfaces**. Name each affected client or entry point and the file that wires it. A named symptom is not a scope limit; “only here” is.
- **Sibling inventory**: when adding a peer or fixing a gap in one place, search the closest sibling's identifier across the repository, including native clients. Check matching menus, routes, registries, string keys, translations and config. Include actual wiring points, not incidental mentions or unrelated siblings.
- **No escape hatches**: keep all required surfaces. Report any native client written but not compiled here. Name a real external blocker instead of asking for a stub.
- **Capacity**: if adding an entry could crowd a list, grid or toolbar, count existing entries and give the constraint.
- **Layout facts**: when fit matters, give the actual container and known dimensions. For phone UI, keep actions and state usable without overflow at about 360 px wide and 600 px high, with touch targets of at least 44 px. Leave the arrangement open.
