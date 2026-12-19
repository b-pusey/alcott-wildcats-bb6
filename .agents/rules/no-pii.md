---
trigger: always_on
---

# Youth Privacy & Zero-PII Policy

This is a **public** youth sports repository. Always enforce these rules before writing or committing any file:

- **No minors' full last names anywhere in the repo** — In `data/roster.json`, `data/rsvp.json`, `data/sample-stats.json`, and all scripts, represent players ONLY with opaque IDs (`p01`–`p11`), `first`, and a 1-letter `lastInitial`. Never store full last names or full-name slugs.
- **No contact PII** — Never write emails, phone numbers, home addresses, birthdates, or parent names into tracked files.
- **No secrets or local user paths** — Never commit TeamSnap tokens, API keys, or hardcoded `/Users/<username>` paths (use `Path.home()` or env vars).
- **Verify before committing** — Run `python3 tools/check_pii.py` whenever modifying data files or sync scripts.
