"""把静态报告 HTML 剥成纯文本行，便于整体审阅文案。"""
import sys
import glob
import os
import re
import html

out_path = sys.argv[2]
chunks = []
for f in sorted(glob.glob(sys.argv[1])):
    s = open(f, encoding='utf-8').read()
    s = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', s, flags=re.S)
    s = re.sub(r'<[^>]+>', '\n', s)
    s = html.unescape(s)
    lines = [l.strip() for l in s.split('\n')]
    lines = [l for l in lines if l]
    chunks.append('===== ' + os.path.basename(f) + ' =====')
    chunks.extend(lines)

with open(out_path, 'w', encoding='utf-8') as fh:
    fh.write('\n'.join(chunks))
print('wrote', out_path, len(chunks), 'lines')
