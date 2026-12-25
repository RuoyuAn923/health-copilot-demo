import sys
from pypdf import PdfReader

def pages_text(path):
    r = PdfReader(path)
    out = []
    for p in r.pages:
        parts = []
        def visitor(text, cm, tm, font_dict, font_size):
            t = text.strip()
            if t:
                parts.append((tm[5], t))
        p.extract_text(visitor_text=visitor)
        out.append(parts)
    return out

def dump(path, label, want):
    print(f"===== {label}  {path} =====")
    for i, parts in enumerate(pages_text(path)):
        if want and (i + 1) not in want:
            continue
        ys = [p[0] for p in parts]
        txt = " | ".join(p[1] for p in parts)
        print(f"  p{i+1}: 文字 {sum(len(p[1]) for p in parts):5d} 字 · {txt[:150]}")
    print()

if __name__ == "__main__":
    path = sys.argv[1]
    label = sys.argv[2]
    want = None
    if len(sys.argv) > 3 and sys.argv[3] != '-':
        want = set(int(x) for x in sys.argv[3].split(','))
    dump(path, label, want)
