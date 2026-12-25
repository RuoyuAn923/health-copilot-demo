"""打印指定页所有文字的 y 坐标与内容，用于定位页面内的留白位置。"""
import sys
from pypdf import PdfReader

path = sys.argv[1]
pages = [int(x) for x in sys.argv[2:]]
r = PdfReader(path)
for pg in pages:
    p = r.pages[pg - 1]
    h = float(p.mediabox.height)
    print(f"--- p{pg}  页高={h:.0f}pt ---")
    rows = []

    def visitor(text, cm, tm, font_dict, font_size):
        t = text.strip()
        if not t:
            return
        x = tm[4] * cm[0] + tm[5] * cm[2] + cm[4]
        y = tm[4] * cm[1] + tm[5] * cm[3] + cm[5]
        rows.append((y, x, t))

    p.extract_text(visitor_text=visitor)
    for y, x, t in sorted(rows, key=lambda r: -r[0]):
        print(f"  y={y:7.1f} x={x:6.1f}  {t[:80]}")
