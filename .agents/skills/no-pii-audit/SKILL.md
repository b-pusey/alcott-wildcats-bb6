---
name: no-pii-audit
description: Inspect the codebase for youth PII (minors' full last names, emails, phone numbers, home addresses, birthdates) and leaked credentials/tokens or local user paths. Use before shipping changes or whenever the user asks for a privacy/PII code inspection.
---

# No-PII & Youth Privacy Code Inspection

This repository is a **public** youth basketball website hosted on GitHub Pages. No Personally Identifiable Information (PII) for minors or parents, and no credentials or secrets, may ever be committed.

## What Is Prohibited
1. **Minors' full last names** — Never store a child's full last name in any JSON, HTML, JS, Python, or Markdown file (including player IDs/slugs). Use opaque IDs (`p01`–`p11`) + `first` + 1-letter `lastInitial` only.
2. **Contact & personal info** — Zero emails, phone numbers, home addresses, birthdates, or parent/guardian names. (Public school/park game venues are allowed.)
3. **Credentials & tokens** — Zero TeamSnap OAuth tokens, GitHub PATs, API keys, or `.env` secrets. Sync scripts must read tokens from environment variables or `~/.config/teamsnap/` outside the repo.
4. **Local machine paths** — No hardcoded `/Users/<username>` or `/home/<username>` paths; use `Path.home()` or environment variables.

## Audit Procedure
1. Run the automated scanner across the entire repository:
   ```bash
   python3 tools/check_pii.py
   ```
2. Verify `data/roster.json`, `data/rsvp.json`, `data/rsvp-sample.json`, and `data/sample-stats.json` use only opaque IDs (`p01`–`p11`) and 1-letter `lastInitial`.
3. Verify `.git/hooks/pre-commit` is installed and executable so future commits automatically run `python3 tools/check_pii.py --staged`.
4. Report exact pass/fail status and any file:line findings clearly to the user.
