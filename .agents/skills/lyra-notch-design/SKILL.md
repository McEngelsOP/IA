---
name: lyra-notch-design
description: Design and refine the Lyra Notch v8 interface, its animated mascot, notes, and adaptive toolbar.
---

# Lyra Notch design

The v8 preview is a compact utility for studying. Preserve its dark, low-contrast surfaces and light Cat_v2 silhouette from the supplied design. Keep controls familiar and neutral so the cat can carry the personality.

- Quick notes are plain text. An empty title produces a note without a heading. Use a single gray underline on note fields and no surrounding border. Across the notch, indicate keyboard focus with a neutral fill or an underline on the label, and use no colored borders or focus rings. Keep text wrapping and the user's draft while editing.
- Keep the toolbar on one row. Tools appear immediately after their button, even after reordering. Settings, pinning, and power stay reachable. Use DOM order for keyboard navigation, and give every order control a touch and keyboard path.
- Change the mascot's face in response to the task the student is already doing. Use its existing pose engine, bounded render work, and reduced motion behavior. Expressions should never interrupt the student, trigger a new product action, or infer the student's emotions from the contents of a note.
- Check the rendered panels at desktop and narrow widths. In particular, check focus, blank titles, long notes, scroll and order restoration.

Use [Impeccable](../impeccable/SKILL.md) for the operate, animate, and delight guidance. Consult Emil Kowalski's [animate](../animate/SKILL.md), [choreograph](../choreograph/SKILL.md), and [animation performance](../animation-performance/SKILL.md) skills for timing, interruption, and rendering.

## Sources

- [Impeccable](https://github.com/pbakaus/impeccable/tree/288a2a3c2ab79e7bef3d3216d374d34171e566ae)
- [Emil Kowalski's skills](https://github.com/emilkowalski/skills/tree/fba220cc17cf5699e925e6b7eac006c36eed0d00)
