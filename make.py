#!/usr/bin/env -S uv run --script
"""Task runner for davisgroup.uk.

Usage:
    make.py [task]

Run with no arguments to see available tasks.
"""

from __future__ import annotations

import csv
import datetime
import json
import os
import pathlib
import re
import subprocess
import sys
from pathlib import Path, PurePath

import pygit2
import structlog

log = structlog.get_logger()


ROOT = pathlib.Path(__file__).resolve().parent


def sh(*args, env=None, check=True):
    command = [str(arg) for arg in args]
    log.info("  sh: " + " ".join(command))
    env_vars = os.environ.copy()
    if env:
        env_vars.update(env)
    subprocess.run(command, cwd=ROOT, env=env_vars, check=check)


def hydrate_secrets() -> None:
    """copy secrets from a local repo into this repo"""
    log.info("task: hydrate_secrets")
    secret_files_path = ROOT / "secret-files.json"
    secret_files_source_path = ROOT / "secret-files-source.json"

    if (not secret_files_path.exists()) or (not secret_files_source_path.exists()):
        log.error("Secret hydration files do not exist...")
        raise SystemExit(1)

    with open(secret_files_path, encoding="utf-8") as f:
        secret_files = json.load(f)
    with open(secret_files_source_path, encoding="utf-8") as f:
        secret_files_source = json.load(f)

    source_dir = pathlib.Path(secret_files_source["source"])
    for secret in secret_files.get("secrets", []):
        source_path = source_dir / secret
        dest_path = ROOT / secret
        if not source_path.exists():
            log.warning(f"Secret file {source_path} does not exist; cannot hydrate this file.")
            continue
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        sh("cp", "-v", str(source_path), str(dest_path))


def deploy_test() -> None:
    """run ansible playbook in check mode to test deployment"""
    log.info("task: deploy_test")
    env = {"ANSIBLE_CONFIG": str(ROOT / "ansible" / "ansible.cfg")}
    hydrate_secrets()
    sh(
        "ansible-playbook",
        "--ask-vault-pass",
        "--diff",
        "--check",
        "-vv",
        str(ROOT / "ansible" / "playbooks" / "deploy.json"),
        env=env,
    )


def deploy() -> None:
    """run ansible playbook to deploy to Production"""
    log.info("task: deploy")
    env = {"ANSIBLE_CONFIG": str(ROOT / "ansible" / "ansible.cfg")}
    hydrate_secrets()
    sh(
        "ansible-playbook",
        "--ask-vault-pass",
        str(ROOT / "ansible" / "playbooks" / "deploy.json"),
        env=env,
    )


def iter_ansible_copy_tasks(node, location="root"):
    if isinstance(node, list):
        for index, item in enumerate(node):
            yield from iter_ansible_copy_tasks(item, f"{location}[{index}]")
    elif isinstance(node, dict):
        if "ansible.builtin.copy" in node:
            yield location, node
        for key, value in node.items():
            yield from iter_ansible_copy_tasks(value, f"{location}.{key}")


def lint_ansible_role_dirs() -> None:
    """lint that ansible/roles dirs match roles in deploy.json."""
    log.info("task: lint_ansible_role_dirs")
    deploy_path = ROOT / "ansible" / "playbooks" / "deploy.json"
    data = json.loads(deploy_path.read_text(encoding="utf-8"))
    expected_roles = set()
    for play in data:
        if isinstance(play, dict):
            for role in play.get("roles", []):
                if isinstance(role, dict) and "name" in role:
                    expected_roles.add(role["name"])
                elif isinstance(role, str):
                    expected_roles.add(role)

    actual_roles = {entry.name for entry in (ROOT / "ansible" / "roles").iterdir() if entry.is_dir()}

    missing = expected_roles - actual_roles
    extra = actual_roles - expected_roles
    if missing or extra:
        if missing:
            log.error("ERROR: missing ansible role dirs for deploy.json roles:")
            for role in sorted(missing):
                log.error(f"  - {role}")
        if extra:
            log.error("ERROR: some ansible role dirs not listed in deploy.json:")
            for role in sorted(extra):
                log.error(f"  - {role}")
        raise SystemExit(1)


def lint_ansible() -> None:
    """lint Ansible JSON tasks for required ansible.builtin.copy options."""
    log.info("task: lint_ansible")
    missing = []
    for path in sorted(ROOT.glob("ansible/roles/**/tasks/*.json")):
        data = json.loads(path.read_text(encoding="utf-8"))
        for location, task in iter_ansible_copy_tasks(data):
            copy_args = task.get("ansible.builtin.copy")
            if isinstance(copy_args, dict) and copy_args.get("backup") is not True:
                missing.append((path, location, copy_args.get("backup")))

    if missing:
        for path, location, backup_value in missing:
            log.error(f"{path}:{location}: ansible.builtin.copy must set backup: true (found {backup_value!r})")
        raise SystemExit(1)

    lint_ansible_role_dirs()


def lint_secrets(already_hydrated=False) -> None:
    """lint that secrets are not checked into the repo"""
    log.info("task: lint_secrets")
    secret_files_path = ROOT / "secret-files.json"
    if not secret_files_path.exists():
        log.error("Secret files list does not exist; cannot lint secrets.")
        raise SystemExit(1)

    with open(secret_files_path, encoding="utf-8") as f:
        secret_files = json.load(f)

    repo = pygit2.Repository(ROOT)
    for secret_path in secret_files.get("secrets", []):
        # normalize to same format Git should use - no leading ./
        secret_file = PurePath(secret_path)
        # skip this check if running in GitHub Actions, since secret files will not exist there (hopefully)
        if os.environ.get("GITHUB_ACTIONS") == "true":
            log.info("Running in GitHub Actions; skipping secret file existence check.")
        elif not Path(secret_file).exists():
            if not already_hydrated:
                log.warning(f"Secret file {secret_file} does not exist; running hydrate_secrets then rerunning lint_secrets.")
                hydrate_secrets()
                lint_secrets(already_hydrated=True)
            else:
                log.error(f"Secret file {secret_file} does not exist in this repo.")
                raise SystemExit(1)
        secret_path = str(secret_file)
        try:
            repo.index[secret_path]
            log.error(f"Secret file {secret_path} exists in the repo!!! It should not be checked in to Git. If this was pushed to GitHub, rotate this secret immediately!!!")
            raise SystemExit(1)
        except KeyError:
            pass
    log.info("✓ No secret files are checked into the repo.")


tasks = {}


def build_npm() -> None:
    """build node web project maintained in this repo into dist/"""
    log.info("task: build_npm")
    web_dir = ROOT / "davisgroup.uk"
    dist_dir = web_dir / "dist"
    dist_dir.mkdir(parents=True, exist_ok=True)
    sh("bun", "i", "--cwd", str(web_dir))
    sh("bun", "run", "--cwd", str(web_dir), "build")

    # Mirror dist/index.html to subproject routes for static file servers
    index_html = dist_dir / "index.html"
    for project in ["share-location", "chikorita", "freebee", "liturgical_calendar"]:
        destination = dist_dir / project
        destination.mkdir(parents=True, exist_ok=True)
        sh("cp", "-f", str(index_html), str(destination / "index.html"))


def compress() -> None:
    """creates .gz and .zst sidecar files for content in dist/, but only if the compressed file is smaller than the original"""
    log.info("task: compress")
    dist_root = ROOT / "davisgroup.uk" / "dist"
    if not dist_root.exists():
        log.error("No dist directory found; nothing to compress.")
        return

    for path in dist_root.rglob("*"):
        if path.is_dir():
            continue
        if path.suffix in {".gz", ".zst"}:
            continue

        sh("gzip", "-fk", str(path))
        sh("zstd", "-fk", str(path))

        for suffix in [".gz", ".zst"]:
            compressed = pathlib.Path(str(path) + suffix)
            if compressed.exists() and path.stat().st_size <= compressed.stat().st_size:
                compressed.unlink()


def build_static() -> None:
    """compile static projects to dist/"""
    log.info("task: build_static")
    sh("bash", str(ROOT / "davisgroup.uk" / "writeups" / "compile"))
    sh("rsync", "-rv", str(ROOT / "davisgroup.uk" / "static") + "/", str(ROOT / "davisgroup.uk" / "dist") + "/")


def build_liturgical() -> None:
    """builds the liturgical calendar maintained in liturgical_calendar"""
    log.info("task: build_liturgical")
    sh("uv", "run", "davisgroup.uk/liturgical_calendar/generate_ical.py")


def _first_sunday_of_advent(year: int) -> datetime.date:
    christmas = datetime.date(year, 12, 25)
    days_back = ((christmas.weekday() + 1) % 7) or 7
    return christmas - datetime.timedelta(days=days_back + 21)


def lint_liturgical() -> None:
    """makes sure the liturgical_calendar/liturgy.csv file is valid CSV"""
    log.info("task: lint_csv")
    csv_file = ROOT / "davisgroup.uk" / "liturgical_calendar" / "liturgy.csv"
    required_patterns = (
        ("First Sunday of Advent", re.compile(r"^First Sunday of Advent\b")),
        ("Third Sunday of Advent", re.compile(r"^Third Sunday of Advent\b")),
        ("The Nativity of the Lord", re.compile(r"^The Nativity of the Lord\b")),
    )
    events_by_year: dict[int, list[str]] = {}
    min_date: datetime.date | None = None
    max_date: datetime.date | None = None

    try:
        with open(csv_file, newline="", encoding="utf-8") as f:
            reader = csv.reader(f, strict=True)
            expected_cols = None
            prev_date = ""
            for row_num, row in enumerate(reader, 1):
                # check all rows have the same number of columns
                if expected_cols is None:
                    expected_cols = len(row)
                elif len(row) != expected_cols:
                    log.error(f"✗ {csv_file} is invalid: row {row_num} has {len(row)} columns, expected {expected_cols}")
                    sys.exit(1)
                # check dates are in increasing order
                if row[0] != "Date":
                    date_str = row[0].strip()
                    try:
                        event_date = datetime.date.fromisoformat(date_str)
                    except ValueError as e:
                        log.error(f"✗ {csv_file} invalid date on row {row_num}: {row[0]!r} ({e})")
                        sys.exit(1)
                    if prev_date > date_str:
                        log.error(f"these dates are out of order: {prev_date}, {date_str}")
                        sys.exit(1)
                    prev_date = date_str
                    if min_date is None or event_date < min_date:
                        min_date = event_date
                    if max_date is None or event_date > max_date:
                        max_date = event_date
                    events_by_year.setdefault(event_date.year, []).append(row[1].strip())
    except csv.Error as e:
        log.error(f"✗ {csv_file} CSV error: {e}", file=sys.stderr)
        sys.exit(1)

    if min_date is None or max_date is None:
        log.error(f"✗ {csv_file} has no event rows")
        sys.exit(1)

    for year in range(min_date.year, max_date.year + 1):
        first_advent = _first_sunday_of_advent(year)
        christmas = datetime.date(year, 12, 25)
        if not (min_date <= first_advent and christmas <= max_date):
            continue
        descriptions = events_by_year.get(year, [])
        for label, pattern in required_patterns:
            matches = sum(1 for desc in descriptions if pattern.search(desc))
            if matches != 1:
                log.error(f"✗ {csv_file} expected 1 '{label}' event in {year}, found {matches}")
                sys.exit(1)

    log.info(f"✓ {csv_file} is valid")


def commit_hash() -> None:
    """copies current commit hashinto dist/"""
    log.info("task: commit_hash")
    # write output of `git rev-parse HEAD` to dist/commit
    commit_file = ROOT / "davisgroup.uk" / "dist" / "commit"
    with open(commit_file, "w", encoding="utf-8") as f:
        subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, stdout=f, check=True)


def build() -> None:
    """run all build tasks"""
    build_npm()
    build_static()
    build_liturgical()
    commit_hash()
    compress()


def dev() -> None:
    """build, then run a local web server to serve the dist/ directory for development"""
    log.info("task: dev")
    build()
    sh("uv", "run", "python3", "-m", "http.server", "-d", str(ROOT / "davisgroup.uk" / "dist"), "50000")


def test() -> None:
    """run unit tests"""
    log.info("task: test")
    sh("bun", "run", "--cwd", str(ROOT / "davisgroup.uk"), "test")
    sh(
        "uv",
        "run",
        "python3",
        "-m",
        "unittest",
        "discover",
        "-s",
        str(ROOT / "davisgroup.uk" / "liturgical_calendar"),
        "-t",
        str(ROOT / "davisgroup.uk" / "liturgical_calendar"),
        "-p",
        "test_*.py",
    )


def fmt() -> None:
    """format and lint this repo"""
    log.info("task: fmt")
    sh("uv", "run", "ruff", "format")
    sh("uv", "run", "ruff", "check", "--fix", "--unsafe-fixes")
    sh("bun", "i")
    sh("bun", "run", "oxlint", "--fix", "--fix-dangerously")
    sh("bun", "run", "oxfmt")


def lint() -> None:
    """lint this repo, including checking formatting"""
    log.info("task: lint")
    sh("uv", "run", "ruff", "format", "--check")
    sh("uv", "run", "ruff", "check")
    sh("bun", "i")
    sh("bun", "run", "oxlint")
    sh("bun", "run", "oxfmt", "--check")
    lint_ansible()
    lint_liturgical()
    lint_secrets()


tasks = {
    "build_liturgical": build_liturgical,
    "build_npm": build_npm,
    "build_static": build_static,
    "build": build,
    "compress": compress,
    "deploy_test": deploy_test,
    "deploy": deploy,
    "dev": dev,
    "fmt": fmt,
    "hydrate_secrets": hydrate_secrets,
    "lint_ansible": lint_ansible,
    "lint_liturgical": lint_liturgical,
    "lint_secrets": lint_secrets,
    "lint": lint,
    "test": test,
}


def print_help() -> None:
    print("Usage: uv run make.py [task]\n")
    print("Available tasks:")
    for name in sorted(tasks):
        print(f"  {name}")


def main() -> int:
    if len(sys.argv) <= 1:
        print_help()
        return 0

    task_name = sys.argv[1].lower()

    task = tasks.get(task_name)
    if task is None:
        log.error(f"Unknown task: {task_name}\n")
        print_help()
        return 1

    task()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
