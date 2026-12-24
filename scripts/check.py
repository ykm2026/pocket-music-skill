#!/usr/bin/env python3
"""Validate a pocket-music site for leaked secrets, required files, and JS syntax."""
import re
import shutil
import subprocess
import sys
from pathlib import Path

RED_FLAGS = [
    (r"sk-[A-Za-z0-9]{20,}", "possible API secret"),
    (r"2VTZWH4Y75M8", "hardcoded initial admin password"),
    (r"ykm2026", "personal admin code"),
    (r"yangkemin\.cn", "personal domain"),
    (r"makers-ppui3fhw1xoi", "personal EdgeOne project id"),
    (r"checkin/go26", "personal checkin entry"),
    (r"setCheckin", "removed checkin tab"),
]
FORBIDDEN_FILES = [".env", ".edgeone/project.json"]
REQUIRED_FILES = [
    "index.html", "app.js", "styles.css", "sw.js", "manifest.json",
    "guide.html", "hls.min.js", "edgeone.json", "package.json",
    "cloud-functions/api/[[default]].js",
]
JS_FILES = ["app.js", "cloud-functions/api/[[default]].js"]


def main() -> int:
    if len(sys.argv) != 2:
        print("Usage: python check.py <site-dir>")
        return 2
    root = Path(sys.argv[1]).resolve()
    if not root.is_dir():
        print("FAIL: directory not found:", root)
        return 1
    errors = []

    for rel in REQUIRED_FILES:
        if not (root / rel).is_file():
            errors.append("missing required file: " + rel)
    for rel in FORBIDDEN_FILES:
        if (root / rel).exists():
            errors.append("forbidden file present: " + rel)

    for p in root.rglob("*"):
        if not p.is_file() or p.suffix.lower() not in {".js", ".html", ".css", ".json", ".md", ".example"}:
            continue
        if ".edgeone" in p.parts or "node_modules" in p.parts:
            continue
        try:
            s = p.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        for pat, label in RED_FLAGS:
            if re.search(pat, s):
                errors.append(f"secret/personalization leak in {p.relative_to(root)}: {label}")

    node = shutil.which("node")
    if not node:
        local = root.parent.parent / "node.exe"
        if local.is_file():
            node = str(local)
    if node:
        for rel in JS_FILES:
            p = root / rel
            if not p.is_file():
                continue
            r = subprocess.run([node, "--check", str(p)], capture_output=True, text=True)
            if r.returncode != 0:
                errors.append(f"JS syntax error in {rel}: {r.stderr.strip()[:300]}")
    else:
        print("WARN: node not found, skipped JS syntax check")

    if errors:
        print("FAIL (%d issues):" % len(errors))
        for e in errors:
            print(" -", e)
        return 1
    print("PASS: no secrets leaked, required files present, JS syntax OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
