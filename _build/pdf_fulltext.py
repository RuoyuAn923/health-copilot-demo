"""完整提取 PDF 每页文字（含 Form XObject 内部），用于判断某页是否真的近空白。"""
import sys
from pypdf import PdfReader
from pypdf.generic import StreamObject


def walk(page, reader, seen=None, depth=0):
    """递归页面内容流与 Form XObject，收集 (y, text)。"""
    if seen is None:
        seen = set()
    out = []
    if depth > 6:
        return out

    def handle_stream(stream):
        if stream is None:
            return
        try:
            data = stream.get_data()
        except Exception:
            return
        try:
            from pypdf.generic import ContentStream

            cs = ContentStream(stream, reader)
            _ = cs  # 保持解析
        except Exception:
            return
        parts = []
        try:
            for operands, operator in cs.operations:
                if operator == b"Tj" and operands:
                    parts.append(str(operands[0]))
                elif operator == b"TJ" and operands:
                    arr = operands[0]
                    if isinstance(arr, list):
                        parts.append("".join(str(x) for x in arr if isinstance(x, str)))
        except Exception:
            return
        if parts:
            out.append((" ".join(parts), depth))

    try:
        contents = page.get_contents()
    except Exception:
        contents = None
    if contents is not None:
        streams = contents if isinstance(contents, list) else [contents]
        for s in streams:
            try:
                st = s.get_object()
            except Exception:
                continue
            if isinstance(st, StreamObject):
                handle_stream(st)

    try:
        res = page.get("/Resources")
        xo = res.get("/XObject")
    except Exception:
        return out
    if not xo:
        return out
    try:
        xo = xo.get_object()
    except Exception:
        return out
    for name in list(xo.keys()):
        try:
            obj = xo[name].get_object()
        except Exception:
            continue
        if not isinstance(obj, StreamObject):
            continue
        if obj.get("/Subtype") != "/Form":
            continue
        key = id(obj)
        if key in seen:
            continue
        seen.add(key)
        handle_stream(obj)
        # Form 里可能还套 Form
        try:
            sub = obj.get("/Resources", {}).get("/XObject")
            if sub:
                sub = sub.get_object()
                for n2 in list(sub.keys()):
                    o2 = sub[n2].get_object()
                    if isinstance(o2, StreamObject) and o2.get("/Subtype") == "/Form":
                        handle_stream(o2)
        except Exception:
            pass
    return out


path = sys.argv[1]
reader = PdfReader(path)
for i, page in enumerate(reader.pages):
    chunks = walk(page, reader)
    text = " ".join(c[0] for c in chunks).strip()
    text = " ".join(text.split())
    print(f"p{i+1}: 字数={len(text)}")
    if text:
        print(f"     {text[:220]}")
