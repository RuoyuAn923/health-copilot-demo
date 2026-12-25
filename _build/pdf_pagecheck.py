"""检查指定页是否含图片/矢量图形（判断是图表页还是真空白页）。"""
import sys
from pypdf import PdfReader

path = sys.argv[1]
pages = [int(x) for x in sys.argv[2:]]
r = PdfReader(path)
for pg in pages:
    p = r.pages[pg - 1]
    res = p.get("/Resources", {})
    xobj = res.get("/XObject", None)
    names = []
    if xobj:
        try:
            names = list(xobj.keys())
        except Exception:
            names = []
    try:
        content = p.get_contents()
        data = content.get_data() if content else b""
    except Exception:
        data = b""
    # 统计内容流里的路径绘制指令（re / l / c / f 等）
    ops = sum(data.count(op) for op in (b" re\n", b" l\n", b" c\n", b" f\n", b"S\n", b" Do\n"))
    print(f"p{pg}: XObject={len(names)} 内容流字节={len(data)} 绘图指令≈{ops} mediabox={p.mediabox}")
    if names:
        for n in names[:6]:
            try:
                obj = xobj[n].get_object()
                print(f"     {n}: subtype={obj.get('/Subtype')} w={obj.get('/Width')} h={obj.get('/Height')}")
            except Exception as e:
                print(f"     {n}: <读取失败 {e}>")
