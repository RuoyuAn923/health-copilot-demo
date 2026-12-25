import sys, glob, os, statistics
from pypdf import PdfReader

def analyze(path):
    r = PdfReader(path)
    out = []
    for p in r.pages:
        parts = []
        def visitor(text, cm, tm, font_dict, font_size):
            t = text.strip()
            if t:
                parts.append(t)
        p.extract_text(visitor_text=visitor)
        out.append(parts)
    return out

def report(label, path, quiet=False):
    pages = analyze(path)
    counts = [len(p) for p in pages]
    chars = [sum(len(x) for x in p) for p in pages]
    med = statistics.median(chars) if chars else 0
    blank = []
    for i, p in enumerate(pages):
        if chars[i] < max(60, med * 0.12):
            blank.append(i + 1)
    head = "".join(pages[0])[:30] if pages else ""
    print(f"[{label}] {os.path.basename(path)} 页数={len(pages)} 每页字数={chars}")
    if blank:
        print(f"    >> 疑似空白/近空白页：{blank}")
    else:
        print(f"    >> 无空白页（每页字数均 ≥ 基准的 12%）")
    return pages, blank

if __name__ == "__main__":
    label = sys.argv[1]
    files = sorted(glob.glob(sys.argv[2]))
    allblank = []
    for f in files:
        pages, blank = report(label, f)
        allblank += [(os.path.basename(f), b) for b in blank]
    print()
    print(f"### {label} 汇总：疑似空白页 {len(allblank)} 处")
    for name, b in allblank:
        print(f"    {name}: {b}")
