"""Regenerate the pinned Vietnamese administrative-area baseline from official Công báo PDFs."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import re
import unicodedata

from pypdf import PdfReader


def lines(paths):
    for path in paths:
        for page in PdfReader(path).pages:
            for line in page.extract_text().splitlines():
                yield unicodedata.normalize("NFC", " ".join(line.split()))


def parse(paths):
    provinces, wards, totals = {}, {}, {}
    current = None
    for line in lines(paths):
        if match := re.fullmatch(r"\d{1,2} (\d{2}) ((?:Tỉnh|Thành phố) .+)", line):
            code, name = match.groups()
            if code in provinces:
                raise ValueError(f"Duplicate province: {code}")
            provinces[code] = name
        elif match := re.fullmatch(r"(\d{2})\.\s*(?:TỈNH|THÀNH PHỐ)\s+.+", line):
            current = match[1]
        elif match := re.match(r"\(Tổng số đơn vị hành chính cấp xã:\s*(\d+)", line):
            if current is None or current in totals:
                raise ValueError(f"Unexpected total: {line}")
            totals[current] = int(match[1])
        elif match := re.fullmatch(r"(\d{5}) (.+)", line):
            code, name = match.groups()
            if current is None or code in wards or not re.match(r"(?:Xã|Phường|Đặc khu) ", name):
                raise ValueError(f"Invalid ward for {current}: {line}")
            wards[code] = (current, name)
    actual = Counter(parent for parent, _ in wards.values())
    if len(provinces) != 34 or len(wards) != 3321 or set(provinces) != set(totals) or actual != totals:
        raise ValueError(f"Catalog counts: {len(provinces)} / {len(wards)}; expected by province {totals}, actual {dict(actual)}")
    return provinces, wards


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("parts", type=Path, nargs=2, help="Công báo 919+920 and 921+922, in order")
    cli.add_argument("output", type=Path)
    opts = cli.parse_args()
    provinces, wards = parse(opts.parts)
    headers = [
        "// Generated from official Công báo attachments for Quyết định 19/2025/QĐ-TTg (effective 2025-07-01).",
        "// Source: https://congbao.chinhphu.vn/van-ban/quyet-dinh-so-19-2025-qd-ttg-45430/57438.htm",
        *[f"// Source SHA-256 part {i + 1}: {sha256(part.read_bytes()).hexdigest()}" for i, part in enumerate(opts.parts)],
        "export const provinces: ReadonlyArray<readonly [code: string, name: string]> = [",
        *["  " + json.dumps([code, name], ensure_ascii=False) + "," for code, name in provinces.items()],
        "];",
        "",
        "export const wards: ReadonlyArray<readonly [code: string, provinceCode: string, name: string]> = [",
        *["  " + json.dumps([code, parent, name], ensure_ascii=False) + "," for code, (parent, name) in wards.items()],
        "];",
        "",
    ]
    opts.output.write_text("\n".join(headers), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
