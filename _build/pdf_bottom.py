"""打印每页文字的上下边界（PDF 用户坐标），看每页下方还剩多少空间。"""
import sys
from pypdf import PdfReader

path = sys.argv[1]
r = PdfReader(path)
for i, p in enumerate(r.pages):
    h = float(p.mediabox.height)
    ys = []

    def visitor(text, cm, tm, font_dict, font_size):
        t = text.strip()
        if not t:
            return
        x = tm[4] * cm[0] + tm[5] * cm[2] + cm[4]
        y = tm[4] * cm[1] + tm[5] * cm[3] + cm[5]
        ys.append(y)

    p.extract_text(visitor_text=visitor)
    if not ys:
        print(f"p{i+1}: 无文字")
        continue
    print(f"p{i+1}: 页高={h:.0f} 最低文字y={min(ys):7.1f}  下方留白={min(ys)-34:7.1f}pt")
