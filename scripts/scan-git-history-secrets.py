#!/usr/bin/env python3
"""Offline, redacted credential-pattern scan across all locally reachable Git blobs.
No secret values are printed. Findings are candidates; this is not proof of absence.
Run git fetch --all --tags first to include available remote refs; not run automatically.
"""
import argparse
import collections
import json
import re
import subprocess
import sys

# Deliberately match provider signatures without retaining their content in output.
SIGNATURES = {
    "private-key": rb"-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----",
    "github-token": rb"\b(?:gh[pousr]_[a-zA-Z0-9]{30,255}|github_pat_[a-zA-Z0-9_]{70,255})\b",
    "gitlab-token": rb"\bglpat-[A-Za-z0-9_-]{20,}\b",
    "aws-access-key": rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "google-api-key": rb"\bAIza[A-Za-z0-9_-]{35}\b",
    "openai-api-key": rb"\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{32,}\b",
    "stripe-live-key": rb"\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b",
    "slack-token": rb"\bxox[baprs]-[0-9A-Za-z-]{16,}\b",
    "slack-webhook": rb"https://hooks\.slack\.com/services/[A-Z0-9]+/[A-Z0-9]+/[A-Za-z0-9]+",
    "jwt": rb"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{12,}\b",
    "credential-url": rb"\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|amqps?|https?)://[^\s/:@'\x22]+:[^\s/@'\x22]+@",
}
ASSIGNMENT = re.compile(
    rb"(?im)\b[A-Za-z0-9_]*(?:PASSWORD|PASSWD|SECRET(?:_KEY)?|TOKEN|API_KEY|ACCESS_KEY)\b[\x22']?\s*[:=]\s*(?:[\x22']([^\x22'\r\n]{8,200})[\x22']|([^\s#;,\x22'\r\n]{8,200})\s*$)"
)
# Only obvious replacement placeholders are excluded; fixed fixture passwords stay visible as candidates.
PLACEHOLDER = re.compile(rb"(?i)^(?:\$|<|\{|process\.|env\.|undefined|null|change[_-]?me|your[_-]|replace[_-]|x{8,}|\*{8,})")

def run_scan(repo, details):
    # Every unique blob across refs (commits, tags, remote refs). The path is only
    # representative: a single blob may appear under multiple historical paths.
    listed = subprocess.run(["git", "-C", repo, "rev-list", "--objects", "--all"],
                            check=True, stdout=subprocess.PIPE).stdout.splitlines()
    counts = collections.Counter()
    found_blobs = set()
    oversized = 0
    blobs = 0
    binary = 0
    seen = set()
    reader = subprocess.Popen(["git", "-C", repo, "cat-file", "--batch"],
                              stdin=subprocess.PIPE, stdout=subprocess.PIPE)
    try:
        assert reader.stdin and reader.stdout
        for row in listed:
            oid, _, path = row.partition(b" ")
            if oid in seen:
                continue
            seen.add(oid)
            reader.stdin.write(oid + b"\n")
            reader.stdin.flush()
            header = reader.stdout.readline().strip().split()
            if len(header) != 3:
                raise RuntimeError("Git object unreadable")
            size = int(header[2])
            if header[1] != b"blob" or size > 32 * 1024 * 1024:
                if header[1] == b"blob":
                    oversized += 1
                remaining = size + 1
                while remaining:
                    chunk = reader.stdout.read(min(remaining, 64 * 1024))
                    if not chunk:
                        raise RuntimeError("Unexpected end of Git object")
                    remaining -= len(chunk)
                continue
            data = reader.stdout.read(size)
            if len(data) != size or reader.stdout.read(1) != b"\n":
                raise RuntimeError("Unexpected end of Git blob")
            blobs += 1
            is_binary = b"\x00" in data[:8192]
            binary += is_binary
            matches = [(label, match.start()) for label, pattern in SIGNATURES.items()
                       for match in re.finditer(pattern, data)]
            if not is_binary:
                for match in ASSIGNMENT.finditer(data):
                    value = (match.group(1) or match.group(2)).strip()
                    if PLACEHOLDER.match(value):
                        continue
                    matches.append(("credential-assignment", match.start()))
            if matches:
                found_blobs.add(oid)
            for label, offset in matches:
                counts[label] += 1
                if details:
                    # Do not print path text; even a historical filename might have a secret.
                    print(json.dumps({"type": label, "blob": oid.decode("ascii"),
                                      "line": data.count(b"\n", 0, offset) + 1,
                                      "path_class": ("fixture/config" if re.search(rb"(?:^|/)(?:tests|infra|fixtures)(?:/|$)|\.env\.example$", path) else "other")}))
    finally:
        if reader.stdin:
            reader.stdin.close()
        reader.wait()
    if reader.returncode:
        raise RuntimeError("Git cat-file failed")
    print(json.dumps({"blobs_scanned": blobs, "binary_blobs_signature_only": binary,
                      "oversized_blobs_skipped": oversized, "candidate_blobs": len(found_blobs),
                      "candidate_counts": dict(sorted(counts.items()))}, sort_keys=True))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--repo", default=".")
    parser.add_argument("--details", action="store_true", help="Only type, blob hash, line and path class")
    try:
        args = parser.parse_args()
        run_scan(args.repo, args.details)
    except (OSError, subprocess.SubprocessError, RuntimeError):
        print("History scan failed; no secret values emitted.", file=sys.stderr)
        sys.exit(1)
