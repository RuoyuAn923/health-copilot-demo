import sys
from pypdf import PdfReader

def dump(path, pages_want):
    r = PdfReader(path)
    for i, p in enumerate(r.pages):
        if pages_want and (i + 1) not in pages_want:
            continue
        h = float(p.mediabox.height)
        ys = []
        def visitor(text, cm, tm, font_dict, font_size):
            t = text.strip()
            if not t:
                return
            x = tm[4] * cm[0] + tm[5] * cm[2] + cm[4]
            y = tm[4] * cm[1] + tm[5] * cm[3] + cm[5]
            ys.append((round(y, 1), round(x, 1), t))
        p.extract_text(visitor_text=visitor)
        print(f"--- p{i+1} (页高 {h:.0f}) ---")
        if not ys:
            print("    （无文字）")
        for y, x, t in sorted(ys, reverse=True):
            print(f"    y={y:7.1f} x={x:6.1f}  {t[:70]}")

if __name__ == "__main__":
    pages = None
    if len(sys.argv) > 2 and sys.argv[2] != '-':
        pages = set(int(v) for v in sys.argv[2].split(','))
    dump(sys.argv[1], pages)
