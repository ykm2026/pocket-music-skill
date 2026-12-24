#!/usr/bin/env python3
"""Initialize a clean, personalized pocket-music site from the bundled template."""
import argparse
import re
import shutil
import sys
from pathlib import Path

SKILL_ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = SKILL_ROOT / "assets" / "site-template"


def slugify(name: str) -> str:
    s = re.sub(r"[^a-zA-Z0-9]+", "-", name.strip().lower()).strip("-")
    return s or "pocket-music"


def main() -> int:
    ap = argparse.ArgumentParser(description="Initialize a pocket-music site")
    ap.add_argument("target", help="Target directory to create")
    ap.add_argument("--domain", default="https://YOUR_DOMAIN.example",
                    help="Site base URL without trailing slash, e.g. https://my-music.edgeone.cool")
    ap.add_argument("--project-name", default="my-pocket-music", help="Project label")
    ap.add_argument("--force", action="store_true", help="Overwrite existing files")
    args = ap.parse_args()

    target = Path(args.target).resolve()
    if not TEMPLATE.is_dir():
        print("ERROR: template missing:", TEMPLATE)
        return 1
    if target.exists() and any(target.iterdir()) and not args.force:
        print("ERROR: target is not empty (use --force to overwrite):", target)
        return 1
    target.mkdir(parents=True, exist_ok=True)

    for src in TEMPLATE.rglob("*"):
        if src.is_dir() or src.name == ".env":
            continue
        dst = target / src.relative_to(TEMPLATE)
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)

    domain = args.domain.rstrip("/")
    slug = slugify(args.project_name)

    for rel in ("index.html", "guide.html", "app.js"):
        p = target / rel
        s = p.read_text(encoding="utf-8")
        s = s.replace("https://YOUR_DOMAIN.example", domain)
        p.write_text(s, encoding="utf-8")

    sw = target / "sw.js"
    sw.write_text(
        sw.read_text(encoding="utf-8").replace("mp-template-v1", f"mp-{slug}-v1"),
        encoding="utf-8",
    )

    pkg = target / "package.json"
    pkg.write_text(
        pkg.read_text(encoding="utf-8").replace('"name": "pocket-music-site"', f'"name": "{slug}"'),
        encoding="utf-8",
    )

    (target / ".env.example").write_text(
        "# EdgeOne Pages cloud function environment variables\n"
        "# Set INIT_PASS in EdgeOne console: Project -> Settings -> Environment variables\n"
        "INIT_PASS=CHANGE_ME_AT_LEAST_6_CHARS\n",
        encoding="utf-8",
    )

    print("INIT OK:", target)
    print("DOMAIN:", domain)
    print("SW CACHE: mp-%s-v1" % slug)
    print("NEXT: python scripts/check.py", target)
    print("NEXT: read references/deploy-edgeone.md and deploy to EdgeOne Pages")
    return 0


if __name__ == "__main__":
    sys.exit(main())
