import sys, glob, os
from pypdf import PdfReader

def page_info(p):
    frags = []
    def visitor(text, cm, tm, font_dict, font_size):
        t = text.strip()
        if t:
            frags.append((round(tm[5], 1), round(tm[4], 1), t))
    try:
        p.extract_text(visitor_text=visitor)
    except Exception as e:
        return None, str(e)
    return frags, None

def box(p):
    try:
        return float(p.mediabox.height), float(p.mediabox.width)
    except Exception:
        return 0.0, 0.0

paths = sorted(glob.glob(sys.argv[1]))
for path in paths:
    name = os.path.basename(path)
    try:
        r = PdfReader(path)
    except Exception as e:
        print(f"{name}: 读取失败 {e}")
        continue
    print(f"=== {name}  页数={len(r.pages)} ===")
    for i, p in enumerate(r.pages):
        h, w = box(p)
        frags, err = page_info(p)
        if err:
            print(f"  p{i+1}: 解析失败 {err}")
            continue
        if not frags:
            print(f"  p{i+1}: 【完全空白】无任何文字 (页面 {w:.0f}x{h:.0f})")
            continue
        ys = [f[0] for f in frags]
        ymin, ymax = min(ys), max(ys)
        tail = "".join(f[2] for f in frags)[:36].replace("\n", " ")
        flag = ""
        if h > 0 and ymax < h * 0.55:
            flag = "  << 下半页大面积留白"
        print(f"  p{i+1}: 文字块 {len(frags):4d} · y {ymin:7.1f}~{ymax:7.1f} (页高 {h:.0f}){flag} · {tail}")
    print()
