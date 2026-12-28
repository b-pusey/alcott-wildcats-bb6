#!/usr/bin/env python3
"""
Zero-dependency Youth Privacy & No-PII Codebase Scanner.
Checks tracked files (or staged files with --staged) for:
  1. Minors' full last names in data/roster.json or player JSON schemas
  2. Email addresses (excluding GitHub bot noreply)
  3. Phone numbers
  4. API keys, OAuth tokens, GitHub PATs, and private keys
  5. Hardcoded local machine user paths (/Users/<name>, /home/<name>)

Exit code 0 = clean, 1 = PII / secret violations found.
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SKIP_DIRS = {".git", "node_modules"}
SKIP_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".ico", ".pdf", ".gdoc", ".woff", ".woff2"}
SKIP_FILES = {"three.module.min.js"}

PATTERNS = {
    "email": re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    "phone": re.compile(r"(?<!\d)(?:\+?1[-.\s]?)?\(?\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}(?!\d)"),
    "secret_token": re.compile(
        r"(?:ghp_[A-Za-z0-9]{20,}|gho_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|"
        r"AIza[0-9A-Za-z_-]{35}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|"
        r"Bearer\s+[A-Za-z0-9._-]{24,}|"
        r"[\"']access_token[\"']\s*:\s*[\"'][A-Za-z0-9._-]{16,}[\"'])"
    ),
    "local_user_path": re.compile(r"(?:/Users/|/home/|C:\\\\Users\\\\)[A-Za-z0-9._-]+"),
}

ALLOWED_EMAIL_DOMAINS = {"users.noreply.github.com"}


def list_files(staged_only: bool) -> list:
    if staged_only:
        out = subprocess.check_output(
            ["git", "diff", "--cached", "--name-only", "--diff-filter=ACM"],
            cwd=ROOT,
            text=True,
        )
        return [ROOT / line.strip() for line in out.splitlines() if line.strip()]

    files = []
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in SKIP_DIRS]
        for fn in filenames:
            p = Path(dirpath) / fn
            files.append(p)
    return files


def check_roster_schema(path: Path, findings: list) -> None:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return
    for idx, p in enumerate(data.get("players", []), 1):
        if "last" in p and len(str(p["last"]).strip()) > 1:
            findings.append((path, idx, "roster_full_last_name", "Player has full 'last' field; use 1-letter 'lastInitial' only"))
        li = str(p.get("lastInitial", "")).strip()
        if len(li) > 1:
            findings.append((path, idx, "roster_last_initial_too_long", f"lastInitial '{li}' must be 1 character"))
        pid = str(p.get("id", ""))
        if not re.fullmatch(r"p\d{2,3}", pid):
            findings.append((path, idx, "roster_non_opaque_id", f"Player id '{pid}' must be opaque (e.g. p01..p11), not a name slug"))
        for forbidden in ("email", "phone", "address", "dob", "birthdate", "parent", "guardian"):
            if forbidden in p:
                findings.append((path, idx, "roster_forbidden_field", f"Forbidden PII field '{forbidden}'"))


def scan_file(path: Path, findings: list) -> None:
    if not path.is_file():
        return
    if path.name in SKIP_FILES or path.suffix.lower() in SKIP_EXTS:
        return
    rel = path.relative_to(ROOT)

    # Skip self-regex definitions inside check_pii.py
    if str(rel) == "tools/check_pii.py":
        return

    if str(rel) == "data/roster.json":
        check_roster_schema(path, findings)

    try:
        text = path.read_text(encoding="utf-8", errors="ignore")
    except Exception:
        return

    for lineno, line in enumerate(text.splitlines(), 1):
        for kind, rx in PATTERNS.items():
            for m in rx.finditer(line):
                val = m.group(0)
                if kind == "email" and any(val.endswith("@" + d) or ("@" in val and val.split("@")[1] in ALLOWED_EMAIL_DOMAINS) for d in ALLOWED_EMAIL_DOMAINS):
                    continue
                # Allow documentation examples inside .agents/
                if str(rel).startswith(".agents/") and kind == "local_user_path" and "<username>" in line:
                    continue
                # Allow public Firebase Web Client config identifier (security enforced by firestore.rules)
                if str(rel) == "js/firebase-live.js" and kind == "secret_token" and val.startswith("AIza"):
                    continue
                findings.append((rel, lineno, kind, val[:42]))


def main() -> int:
    ap = argparse.ArgumentParser(description="Scan repository for youth PII and secrets.")
    ap.add_argument("--staged", action="store_true", help="Scan only git-staged files (for pre-commit hook)")
    args = ap.parse_args()

    findings = []
    for f in list_files(args.staged):
        scan_file(f, findings)

    if findings:
        print(f"PII AUDIT FAILED — {len(findings)} violation(s) found:")
        for rel, line, kind, detail in findings:
            print(f"  {rel}:{line} [{kind}] {detail}")
        return 1

    scope = "staged files" if args.staged else "entire repository"
    print(f"PII AUDIT PASSED — 0 violations in {scope}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
