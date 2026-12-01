---
description: The writer sends back their own edit of a draft; learn from what they changed.
---

1. Call `record_edit` with your draft as `before` and their version as `after`.
2. Tell them in one or two lines what you noticed (for example, that they cut the opening summary).
3. If `candidates` is not empty, offer the top one as a rule and call `add_rule` if they say yes.
