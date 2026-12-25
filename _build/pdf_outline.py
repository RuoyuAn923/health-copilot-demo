"""逐页打印首页文字与页尾文字，用于定位空白页在章节结构中的位置。"""
import sys
from pypdf import PdfReader

path = sys.argv[1]
r = PdfReader(path)
for i, p in enumerate(r.pages):
    parts = []

    def visitor(text, cm, tm, font_dict, font_size):
        t = text.strip()
        if t:
            parts.append((tm[5], t))

    p.extract_text(visitor_text=visitor)
    if not parts:
        print(f"p{i+1}: <无文字>")
        continue
    parts.sort(key=lambda x: -x[0])
    head = " ".join(t for _, t in parts[:6])
    tail = " ".join(t for _, t in parts[-4:])
    print(f"p{i+1}: 首:{head[:90]}")
    print(f"      尾:{tail[:90]}")
