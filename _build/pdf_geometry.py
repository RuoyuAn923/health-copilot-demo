"""按页面几何坐标检测「整页留白」：把文字位置换算到 PDF 用户坐标，量出内容上下方各留了多少空白。"""
import sys, glob, os
from pypdf import PdfReader

MARGIN = 34.0  # 12mm ≈ 34pt


def page_text_y(p):
    ys = []

    def visitor(text, cm, tm, font_dict, font_size):
        t = text.strip()
        if not t:
            return
        x = tm[4] * cm[0] + tm[5] * cm[2] + cm[4]
        y = tm[4] * cm[1] + tm[5] * cm[3] + cm[5]
        ys.append(y)

    p.extract_text(visitor_text=visitor)
    return ys


def report(label, pattern):
    files = sorted(glob.glob(pattern))
    total = 0
    for f in files:
        r = PdfReader(f)
        rows = []
        for i, p in enumerate(r.pages):
            h = float(p.mediabox.height)
            ys = page_text_y(p)
            if not ys:
                rows.append((i + 1, None, None, h))
                continue
            rows.append((i + 1, min(ys), max(ys), h))
        flagged = []
        for (pg, y_low, y_high, h) in rows:
            if y_low is None:
                flagged.append((pg, '完全空白页（无任何文字）'))
                continue
            bottom_blank = y_low - MARGIN      # 内容下方留白
            top_blank = (h - MARGIN) - y_high  # 内容上方留白
            if bottom_blank > 200:
                flagged.append((pg, f'内容下方整片留白 {bottom_blank:.0f}pt（{bottom_blank/72*25.4:.0f}mm）'))
            elif top_blank > 200:
                flagged.append((pg, f'内容上方整片留白 {top_blank:.0f}pt'))
        if flagged:
            total += len(flagged)
            print(f"[{label}] {os.path.basename(f)} 页数={len(rows)}")
            for pg, why in flagged:
                print(f"     p{pg}: {why}")
    print(f"### {label}：{len(files)} 份 PDF，留白异常 {total} 处")
    return total


if __name__ == "__main__":
    report(sys.argv[1], sys.argv[2])
