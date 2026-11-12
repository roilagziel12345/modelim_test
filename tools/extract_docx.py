"""Extract plain text from the exam/solution .docx files (no third-party deps).

Usage:  python tools/extract_docx.py
Output: tools/raw/<examId>-<exam|sol>.txt  (UTF-8), one file per docx.

Reads normal text runs (w:t) and Office-math runs (m:t), keeps paragraph and
table-row breaks. Embedded images are reported but not extracted.
Formatting that carries meaning is kept as markup:
  ⟦text⟧  highlighted text (the solutions highlight the correct answer)
  ^{x}    superscript run,   _{x}  subscript run
"""
import os
import re
import sys
import zipfile
import xml.etree.ElementTree as ET

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "מודליםמבחנים")
OUT = os.path.join(ROOT, "tools", "raw")

W = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
M = "{http://schemas.openxmlformats.org/officeDocument/2006/math}"

# file-name pattern -> exam id (order matters: first match wins)
EXAM_IDS = [
    (r"מטלת אמצע.*2017", "17m"),
    (r"2017", "17s"),
    (r"2018 ב מועד א", "18a"),
    (r"2018 ב מועד ב", "18b"),
    (r"2020 א מועד א", "20a"),
    (r"2020 א מועד ב", "20b"),
    (r"2022 קיץ\s+מועד א", "22a"),
    (r"2022 קיץ\s+מועד ב", "22b"),
    (r"2023 א\s+מועד א", "23a"),
    (r"2023 א\s+מועד ב", "23b"),
    (r"2024 א\s+מועד א", "24a"),
    (r"2024 קיץ\s+מועד א", "24s"),
    (r"2025 א\s+מועד א", "25a"),
    (r"2025 ב\s+מועד א", "25b"),
    (r"2026 א מועד ב", "26b"),
]


def exam_id(name):
    for pat, eid in EXAM_IDS:
        if re.search(pat, name):
            return eid
    return None


def run_text(r):
    parts = []
    for el in r.iter():
        if el.tag in (W + "t", M + "t") and el.text:
            parts.append(el.text)
        elif el.tag == W + "tab":
            parts.append("\t")
        elif el.tag == W + "br":
            parts.append("\n")
    return "".join(parts)


def run_style(r):
    rpr = r.find(W + "rPr")
    if rpr is None:
        return False, ""
    hl = rpr.find(W + "highlight") is not None
    va = rpr.find(W + "vertAlign")
    v = va.get(W + "val") if va is not None else ""
    return hl, {"superscript": "^", "subscript": "_"}.get(v, "")


def para_text(p):
    out, hl_open = [], False
    for r in p.iter():
        if r.tag not in (W + "r", M + "r"):
            continue
        t = run_text(r)
        if not t:
            continue
        hl, script = run_style(r) if r.tag == W + "r" else (False, "")
        if hl and not hl_open:
            out.append("⟦")
        elif not hl and hl_open and t.strip():
            out.append("⟧")
        if hl or t.strip():
            hl_open = hl
        out.append(f"{script}{{{t}}}" if script and t.strip() else t)
    if hl_open:
        out.append("⟧")
    return "".join(out)


def docx_text(path):
    with zipfile.ZipFile(path) as z:
        root = ET.fromstring(z.read("word/document.xml"))
        images = [n for n in z.namelist() if n.startswith("word/media/")]
    body = root.find(W + "body")
    lines = []
    for block in body:
        if block.tag == W + "p":
            lines.append(para_text(block))
        elif block.tag == W + "tbl":
            for tr in block.iter(W + "tr"):
                cells = [" ".join(para_text(p) for p in tc.iter(W + "p")).strip() for tc in tr.iter(W + "tc")]
                lines.append(" | ".join(cells))
    text = "\n".join(lines)
    text = re.sub(r"\n{3,}", "\n\n", text).strip() + "\n"
    return text, images


def main():
    os.makedirs(OUT, exist_ok=True)
    count = 0
    for name in sorted(os.listdir(SRC)):
        if not name.lower().endswith(".docx"):
            continue
        eid = exam_id(name)
        if not eid:
            print("SKIP (unknown exam):", name, file=sys.stderr)
            continue
        kind = "sol" if "פתרון" in name else "exam"
        text, images = docx_text(os.path.join(SRC, name))
        out = os.path.join(OUT, f"{eid}-{kind}.txt")
        with open(out, "w", encoding="utf-8") as f:
            f.write(f"# source: {name}\n")
            if images:
                f.write(f"# note: {len(images)} embedded image(s) not extracted\n")
            f.write(text)
        count += 1
        print(f"{eid}-{kind}: {len(text):6d} chars, {len(images)} image(s)  <- {name}")
    print(f"done: {count} files -> {OUT}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    main()
