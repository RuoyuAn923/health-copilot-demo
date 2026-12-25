import type { RfiReportSection, TripReportData } from '../engine/tripReportBuilder';

/**
 * 健康报告导出：长图 PNG（Canvas 重绘，单文件离线可用）+ 独立 HTML（可离线打开、可打印成 PDF）。
 * 移植自上一版 demo 的「导出长图」，并适配当前报告数据模型。
 *
 * 生成报告的结构（用户口径）：最开头放总览趋势图（各指标趋势）→ RFI 11 大健康模块分节。
 * 行程报告页自有的 01–05 模块明细不进生成报告，只保留「本次行程数据质量」一行附录。
 */

const IMG_FONT = '"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif';

/** 离屏渲染好的趋势图（PNG data URL），由 reportCharts.ts 产出 */
export interface ReportChartImages {
  /** 本次行程多通道趋势：心率 / PRV / 呼吸 */
  tripOverview?: string;
  /** 近 7 日心率与 PRV 趋势（个人纵向） */
  multiPeriod?: string;
}

export function rfiStatusLabel(status: RfiReportSection['status']): string {
  return status === 'covered' ? '已覆盖' : status === 'locked' ? '未激活' : '无法判定';
}

/** 每个 RFI 模块除结论行之外的说明行：已覆盖给车端能力，未激活给解锁路径，一律给边界 */
export function rfiExtraRows(s: RfiReportSection): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  if (s.status === 'covered') {
    rows.push({ label: '车端能力', value: s.carCapability });
  } else {
    rows.push({ label: '融合穿戴可解锁', value: s.watchCapability });
    rows.push({ label: '解锁所需数据源', value: s.requiredSources.join('、') });
  }
  rows.push({ label: '边界', value: s.boundary });
  return rows;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: string,
  maxW: number,
): string[] {
  ctx.font = font;
  const lines: string[] = [];
  let cur = '';
  for (const ch of String(text ?? '')) {
    if (ch === '\n') {
      lines.push(cur);
      cur = '';
      continue;
    }
    const t = cur + ch;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = ch;
    } else {
      cur = t;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('趋势图加载失败'));
    img.src = src;
  });
}

function downloadBlob(blob: Blob, filename: string): void {
  const a = document.createElement('a');
  const url = URL.createObjectURL(blob);
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function escapeHtml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface DrawOp {
  k:
    | 'title'
    | 'sub'
    | 'grade'
    | 'big'
    | 'head'
    | 'stat'
    | 'dir'
    | 'cond'
    | 'adv'
    | 'para'
    | 'small'
    | 'rfi'
    | 'img'
    | 'foot';
  y: number;
  v?: string;
  st?: string;
  stText?: string;
  items?: { label: string; value: string }[];
  lines?: string[];
  lh?: number;
  img?: HTMLImageElement;
  ih?: number;
}

export async function exportReportLongImage(
  data: TripReportData,
  charts?: ReportChartImages,
): Promise<{ width: number; height: number; filename: string }> {
  const W = 1080;
  const PAD = 46;
  const CW = W - PAD * 2;
  const meas = document.createElement('canvas').getContext('2d');
  if (!meas) throw new Error('当前环境不支持 Canvas 导出');

  const F = {
    title: `600 34px ${IMG_FONT}`,
    sub: `400 20px ${IMG_FONT}`,
    grade: `600 26px ${IMG_FONT}`,
    big: `500 27px ${IMG_FONT}`,
    head: `600 24px ${IMG_FONT}`,
    statV: `600 28px ${IMG_FONT}`,
    statL: `400 17px ${IMG_FONT}`,
    dir: `600 21px ${IMG_FONT}`,
    para: `400 20px ${IMG_FONT}`,
    small: `400 17px ${IMG_FONT}`,
    foot: `400 18px ${IMG_FONT}`,
  };

  // 先把趋势图解码成位图，拿到真实宽高比再排版
  const figures: { img: HTMLImageElement; h: number; caption: string }[] = [];
  const chartPairs: [string | undefined, string][] = [
    [charts?.tripOverview, '图 1　本次行程多通道趋势（心率 / PRV / 呼吸）'],
    [charts?.multiPeriod, '图 2　近 7 日心率与 PRV 趋势（个人纵向）'],
  ];
  for (const [src, caption] of chartPairs) {
    if (!src) continue;
    try {
      const img = await loadImage(src);
      const h = Math.round((CW * img.naturalHeight) / Math.max(1, img.naturalWidth));
      figures.push({ img, h, caption });
    } catch {
      // 趋势图解码失败时跳过该图，不影响其余内容导出
    }
  }

  const ops: DrawOp[] = [];
  let H = PAD;
  const push = (op: DrawOp, h: number) => {
    op.y = H;
    H += h;
    ops.push(op);
  };
  const pushLines = (op: DrawOp, lines: string[], lh: number, gap = 0) => {
    op.lines = lines;
    op.lh = lh;
    push(op, lines.length * lh + gap);
  };

  push({ k: 'title', y: 0, v: '车载健康管家 · 行程健康报告' }, 58);
  push(
    {
      k: 'sub',
      y: 0,
      v: `${data.user.name}　${data.trip.date} ${data.trip.timeRange}　${data.trip.durationMin} 分钟　${data.reportNo}`,
    },
    36,
  );
  push({ k: 'grade', y: 0, v: data.undecidable ? '无法判定' : data.grade }, 66);
  pushLines({ k: 'big', y: 0 }, wrapText(meas, data.headline, F.big, CW), 40, 6);

  // —— 总览趋势图（最开头）——
  if (figures.length) {
    push({ k: 'head', y: 0, v: '总览趋势' }, 50);
    figures.forEach((f) => {
      push({ k: 'img', y: 0, v: f.caption, img: f.img, ih: f.h }, f.h + 46);
    });
  }

  push(
    { k: 'stat', y: 0, items: data.keyStats },
    Math.ceil(data.keyStats.length / 3) * (96 + 14) + 8,
  );

  if (data.directions.length) {
    push({ k: 'head', y: 0, v: '命中方向' }, 50);
    data.directions.forEach((d) => push({ k: 'dir', y: 0, v: d }, 36));
  }

  // —— RFI 11 大健康模块分节 ——
  push({ k: 'head', y: 0, v: 'RFI 11 大健康模块分节' }, 50);
  data.rfiSections.forEach((s) => {
    push(
      {
        k: 'rfi',
        y: 0,
        v: `${String(s.index).padStart(2, '0')}　${s.name}`,
        st: s.status,
        stText: s.statusText,
      },
      52,
    );
    s.findings.forEach((f) =>
      pushLines(
        { k: 'para', y: 0 },
        wrapText(meas, `${f.label}：${f.value}`, F.para, CW - 24),
        30,
        2,
      ),
    );
    rfiExtraRows(s).forEach((f) =>
      pushLines(
        { k: 'small', y: 0 },
        wrapText(meas, `${f.label}：${f.value}`, F.small, CW - 24),
        26,
        2,
      ),
    );
    H += 12;
  });

  push({ k: 'head', y: 0, v: '需就医三条条件' }, 50);
  data.conditions.forEach((c) =>
    push(
      {
        k: 'cond',
        y: 0,
        v: c.name,
        st: c.state === 'hit' ? '命中' : c.state === 'na' ? '无法判定' : '未命中',
      },
      40,
    ),
  );

  push({ k: 'head', y: 0, v: '三层建议' }, 50);
  data.advice.forEach((a) => {
    push({ k: 'adv', y: 0, v: a.level, st: a.level }, 34);
    pushLines({ k: 'para', y: 0 }, wrapText(meas, a.text, F.para, CW - 30), 30, 8);
  });

  push({ k: 'head', y: 0, v: '数据与边界' }, 50);
  data.dataBoundary.forEach((r) => {
    pushLines({ k: 'para', y: 0 }, wrapText(meas, `${r.label}：${r.value}`, F.para, CW), 30, 6);
  });

  const quality = data.modules[0];
  if (quality) {
    push({ k: 'head', y: 0, v: '附录 · 本次行程数据质量' }, 50);
    quality.rows.forEach((r) =>
      pushLines({ k: 'small', y: 0 }, wrapText(meas, `${r.label}：${r.value}`, F.small, CW), 26, 2),
    );
  }

  H += 36;
  pushLines({ k: 'foot', y: 0 }, wrapText(meas, data.disclaimer, F.foot, CW), 28, 0);
  H += PAD;

  const scale = 2;
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * scale);
  cv.height = Math.ceil(H * scale);
  const c = cv.getContext('2d');
  if (!c) throw new Error('当前环境不支持 Canvas 导出');
  c.scale(scale, scale);
  c.fillStyle = '#FFFFFF';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#1D6EA5';
  c.fillRect(0, 0, W, 8);

  ops.forEach((op) => {
    c.textAlign = 'left';
    c.textBaseline = 'top';
    if (op.k === 'title') {
      c.fillStyle = '#101828';
      c.font = F.title;
      c.fillText(op.v ?? '', PAD, op.y);
    } else if (op.k === 'sub') {
      c.fillStyle = '#667085';
      c.font = F.sub;
      c.fillText(op.v ?? '', PAD, op.y + 6);
    } else if (op.k === 'grade') {
      c.font = F.grade;
      const text = op.v ?? '';
      const w = c.measureText(text).width + 36;
      const bg =
        text === '需就医'
          ? '#FEE2E2'
          : text === '关注'
            ? '#FEF3C7'
            : text === '无法判定'
              ? 'var(--hc-sunken)'
              : '#DCFCE7';
      const fg =
        text === '需就医'
          ? 'var(--hc-risk)'
          : text === '关注'
            ? 'var(--hc-notice)'
            : text === '无法判定'
              ? 'var(--hc-ink-soft)'
              : '#15803D';
      c.fillStyle = bg;
      c.fillRect(PAD, op.y, w, 46);
      c.fillStyle = fg;
      c.textBaseline = 'middle';
      c.fillText(text, PAD + 18, op.y + 24);
      c.textBaseline = 'top';
    } else if (op.k === 'big') {
      c.fillStyle = '#101828';
      c.font = F.big;
      (op.lines ?? []).forEach((ln, i) => c.fillText(ln, PAD, op.y + i * (op.lh ?? 40)));
    } else if (op.k === 'head') {
      c.fillStyle = '#101828';
      c.font = F.head;
      c.fillText(op.v ?? '', PAD, op.y + 8);
      c.fillStyle = '#EAF2F8';
      c.fillRect(PAD, op.y + 42, CW, 1);
    } else if (op.k === 'img') {
      c.fillStyle = '#667085';
      c.font = F.foot;
      c.fillText(op.v ?? '', PAD, op.y);
      if (op.img) {
        c.strokeStyle = '#EAF2F8';
        c.strokeRect(PAD, op.y + 28, CW, op.ih ?? 0);
        c.drawImage(op.img, PAD, op.y + 28, CW, op.ih ?? 0);
      }
    } else if (op.k === 'stat') {
      const cols = 3;
      const tw = (CW - 16 * 2) / 3;
      const th = 96;
      (op.items ?? []).forEach((it, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const x = PAD + col * (tw + 16);
        const y = op.y + row * (th + 14);
        c.fillStyle = '#EAF2F8';
        c.fillRect(x, y, tw, th);
        c.strokeStyle = '#EAF2F8';
        c.strokeRect(x, y, tw, th);
        c.fillStyle = '#101828';
        c.font = F.statV;
        c.fillText(it.value, x + 16, y + 20);
        c.fillStyle = '#667085';
        c.font = F.statL;
        c.fillText(it.label, x + 16, y + 62);
      });
    } else if (op.k === 'dir') {
      c.fillStyle = '#F59E0B';
      c.beginPath();
      c.arc(PAD + 10, op.y + 16, 5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#B54708';
      c.font = F.dir;
      c.fillText(op.v ?? '', PAD + 26, op.y + 4);
    } else if (op.k === 'rfi') {
      c.fillStyle = '#EAF2F8';
      c.fillRect(PAD, op.y, CW, 40);
      c.fillStyle = '#1D6EA5';
      c.font = F.dir;
      c.fillText(op.v ?? '', PAD + 12, op.y + 9);
      c.font = F.small;
      c.textAlign = 'right';
      c.fillStyle =
        op.st === 'covered'
          ? 'var(--hc-data-1)'
          : op.st === 'na'
            ? 'var(--hc-notice)'
            : 'var(--hc-ink-mute)';
      c.fillText(op.stText ?? '', W - PAD - 12, op.y + 12);
      c.textAlign = 'left';
    } else if (op.k === 'cond') {
      c.fillStyle = '#334155';
      c.font = F.para;
      c.fillText(op.v ?? '', PAD, op.y + 8);
      c.fillStyle =
        op.st === '命中'
          ? 'var(--hc-risk)'
          : op.st === '无法判定'
            ? 'var(--hc-notice)'
            : 'var(--hc-ink-mute)';
      c.font = F.foot;
      c.textAlign = 'right';
      c.fillText(op.st ?? '', W - PAD, op.y + 10);
      c.textAlign = 'left';
    } else if (op.k === 'adv') {
      c.fillStyle =
        op.st === '就医级'
          ? 'var(--hc-risk)'
          : op.st === '自测级'
            ? 'var(--hc-data-1)'
            : 'var(--hc-brand)';
      c.font = F.dir;
      c.fillText(op.v ?? '', PAD, op.y + 4);
    } else if (op.k === 'para') {
      c.fillStyle = '#334155';
      c.font = F.para;
      (op.lines ?? []).forEach((ln, i) => c.fillText(ln, PAD + 20, op.y + i * (op.lh ?? 30)));
    } else if (op.k === 'small') {
      c.fillStyle = '#667085';
      c.font = F.small;
      (op.lines ?? []).forEach((ln, i) => c.fillText(ln, PAD + 20, op.y + i * (op.lh ?? 26)));
    } else if (op.k === 'foot') {
      c.fillStyle = '#EAF2F8';
      c.fillRect(PAD, op.y - 20, CW, 1);
      c.fillStyle = '#667085';
      c.font = F.foot;
      (op.lines ?? []).forEach((ln, i) => c.fillText(ln, PAD, op.y + i * (op.lh ?? 28)));
    }
  });

  const blob = await new Promise<Blob>((resolve, reject) => {
    cv.toBlob((b) => (b ? resolve(b) : reject(new Error('长图生成失败'))), 'image/png');
  });
  const filename = `健康报告-${data.user.name}-${data.trip.date}.png`;
  downloadBlob(blob, filename);
  return { width: cv.width, height: cv.height, filename };
}

/** 导出单文件 HTML：离线可打开，浏览器「打印 → 另存为 PDF」即可得到 PDF */
export function exportReportHtml(data: TripReportData, charts?: ReportChartImages): string {
  const gradeColor =
    data.grade === '需就医'
      ? 'var(--hc-risk)'
      : data.grade === '关注'
        ? 'var(--hc-notice)'
        : '#15803D';
  const gradeBg =
    data.grade === '需就医' ? '#FEE2E2' : data.grade === '关注' ? '#FEF3C7' : '#DCFCE7';

  const rows = (items: { label: string; value: string }[]) =>
    items
      .map((r) => `<tr><th>${escapeHtml(r.label)}</th><td>${escapeHtml(r.value)}</td></tr>`)
      .join('');

  const figureHtml = (src: string | undefined, caption: string) =>
    src
      ? `<figure><img src="${src}" alt="${escapeHtml(caption)}" /><figcaption>${escapeHtml(caption)}</figcaption></figure>`
      : '';

  const chartsHtml =
    charts?.tripOverview || charts?.multiPeriod
      ? `<section class="sec">
    <h2><span class="num">总览</span>各指标趋势总览</h2>
    ${figureHtml(charts.tripOverview, '图 1　本次行程多通道趋势（心率 / PRV / 呼吸）')}
    ${figureHtml(charts.multiPeriod, '图 2　近 7 日心率与 PRV 趋势（个人纵向）')}
    <p class="note">左轴为心率（bpm），右轴为 PRV（ms）与呼吸频率（次/分）；个人基线建档满 7 天时绘制绿色 ±10% 安全带，灰色区为前 30 秒冷启动过滤区。未接入独立呼吸通道时不绘制呼吸曲线，不由 PRV 反推。</p>
  </section>`
      : '';

  const rfiHtml = data.rfiSections
    .map(
      (s) => `
      <section class="sec rfi ${s.status}">
        <h2><span class="num">${String(s.index).padStart(2, '0')}</span>${escapeHtml(s.name)}
          <span class="tag">${escapeHtml(s.tierLabel)}</span>
          <span class="st ${s.status}">${rfiStatusLabel(s.status)}</span>
        </h2>
        <p class="sttext">${escapeHtml(s.statusText)}</p>
        ${s.findings.length ? `<table>${rows(s.findings)}</table>` : ''}
        <table class="extra">${rows(rfiExtraRows(s))}</table>
      </section>`,
    )
    .join('');

  const conditionsHtml = data.conditions
    .map(
      (c) => `<tr>
        <td>${escapeHtml(c.name)}</td>
        <td class="${c.state === 'hit' ? 'hit' : c.state === 'na' ? 'na' : ''}">${
          c.state === 'hit' ? '命中' : c.state === 'na' ? '无法判定' : '未命中'
        }</td>
        <td class="mut">${escapeHtml(c.why)}</td>
      </tr>`,
    )
    .join('');

  const adviceHtml = data.advice
    .map(
      (a) => `<div class="adv">
        <span class="lv ${a.level === '就医级' ? 'care' : a.level === '自测级' ? 'self' : 'act'}">${escapeHtml(a.level)}</span>
        <div>${escapeHtml(a.text)}${a.source ? `<em>${escapeHtml(a.source)}</em>` : ''}</div>
      </div>`,
    )
    .join('');

  const rulesHtml = data.rules
    .map(
      (r) => `<tr>
        <td>${escapeHtml(r.rule)}</td>
        <td class="${r.result === '命中' ? 'hit' : r.result === '无法判定' ? 'na' : ''}">${escapeHtml(r.result)}</td>
        <td class="mut">${escapeHtml(r.detail)}</td>
      </tr>`,
    )
    .join('');

  const quality = data.modules[0];

  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>车载健康管家 · 行程健康报告 ${escapeHtml(data.reportNo)}</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; padding: 24px; background: var(--hc-canvas); color: var(--hc-ink);
    font-family: "PingFang SC","Microsoft YaHei","Noto Sans SC",system-ui,sans-serif; line-height: 1.6; }
  .wrap { max-width: 760px; margin: 0 auto; background: #fff; border: 1px solid var(--hc-line); border-radius: 16px; padding: 28px; }
  h1 { font-size: 22px; margin: 0 0 4px; color: var(--hc-brand); }
  .meta { font-size: 13px; color: var(--hc-ink-mute); margin-bottom: 12px; }
  .pill { display: inline-block; padding: 2px 12px; border-radius: 999px; font-size: 13px; font-weight: 600;
    background: ${gradeBg}; color: ${gradeColor}; margin-left: 8px; }
  .headline { font-size: 17px; font-weight: 600; margin: 12px 0 16px; }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 8px; }
  .stat { border: 1px solid var(--hc-sunken); border-radius: 12px; padding: 10px 12px; background: var(--hc-sunken); }
  .stat b { display: block; font-size: 18px; }
  .stat span { font-size: 12px; color: var(--hc-ink-mute); }
  .sec { margin-top: 22px; }
  .sec h2 { font-size: 16px; margin: 0 0 8px; display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
  .num { background: var(--hc-brand); color: #fff; border-radius: 6px; padding: 1px 7px; font-size: 12px; }
  .tag { font-size: 12px; font-weight: 500; color: var(--hc-ink-mute); border: 1px solid var(--hc-sunken); border-radius: 999px; padding: 0 8px; }
  .st { font-size: 12px; font-weight: 600; border-radius: 999px; padding: 1px 10px; }
  .st.covered { background: #CCFBF1; color: var(--hc-vital); }
  .st.locked { background: var(--hc-sunken); color: var(--hc-ink-mute); }
  .st.na { background: #FEF3C7; color: var(--hc-notice); }
  .sttext { font-size: 12px; color: var(--hc-ink-soft); margin: 0 0 8px; }
  .rfi.locked, .rfi.na { opacity: 0.92; }
  .rfi.locked h2 { color: var(--hc-ink-soft); }
  figure { margin: 10px 0 14px; border: 1px solid var(--hc-sunken); border-radius: 12px; padding: 10px; background: #fff; }
  figure img { display: block; width: 100%; height: auto; }
  figcaption { font-size: 12px; color: var(--hc-ink-mute); margin-top: 6px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid var(--hc-sunken); vertical-align: top; }
  th { width: 34%; color: var(--hc-ink-soft); font-weight: 600; }
  table.extra { font-size: 12px; color: var(--hc-ink-mute); }
  table.extra th { font-weight: 500; color: var(--hc-ink-mute); }
  .mut { color: var(--hc-ink-mute); }
  .hit { color: var(--hc-risk); font-weight: 600; }
  .na { color: var(--hc-notice); font-weight: 600; }
  .note { font-size: 12px; color: var(--hc-ink-soft); background: var(--hc-sunken); border-left: 3px solid var(--hc-data-1); padding: 6px 10px; margin: 8px 0 0; }
  .adv { display: flex; gap: 10px; align-items: flex-start; margin: 8px 0; font-size: 13px; }
  .lv { flex: none; border-radius: 6px; padding: 1px 8px; font-size: 12px; font-weight: 600; color: #fff; }
  .lv.act { background: var(--hc-brand); } .lv.self { background: var(--hc-data-1); } .lv.care { background: var(--hc-risk); }
  .adv em { display: block; font-style: normal; font-size: 12px; color: var(--hc-ink-mute); }
  .dirs li { margin: 2px 0; }
  footer { margin-top: 24px; border-top: 1px solid var(--hc-sunken); padding-top: 12px; font-size: 12px; color: var(--hc-ink-mute); }
  @media print {
    body { background: #fff; padding: 0; }
    .wrap { border: none; }
    .sec { break-inside: avoid; }
  }
</style>
</head>
<body>
<div class="wrap">
  <h1>车载健康管家 · 行程健康报告</h1>
  <div class="meta">${escapeHtml(data.user.name)}（${escapeHtml(data.user.faceId)}）　${escapeHtml(data.trip.date)} ${escapeHtml(data.trip.timeRange)}　${data.trip.durationMin} 分钟　报告编号 ${escapeHtml(data.reportNo)}</div>
  <div><span class="pill">${data.undecidable ? '无法判定' : escapeHtml(data.grade)}</span></div>
  <div class="headline">${escapeHtml(data.headline)}</div>
  ${chartsHtml}
  <div class="stats">
    ${data.keyStats.map((s) => `<div class="stat"><b>${escapeHtml(s.value)}</b><span>${escapeHtml(s.label)}</span></div>`).join('')}
  </div>
  ${
    data.directions.length
      ? `<section class="sec"><h2><span class="num">方向</span>命中方向</h2><ul class="dirs">${data.directions
          .map((d) => `<li>${escapeHtml(d)}</li>`)
          .join('')}</ul></section>`
      : ''
  }
  <section class="sec">
    <h2><span class="num">RFI</span>11 大健康模块分节</h2>
    <p class="note">按方案 RFI 的 11 大健康模块逐节给出：本次车端能覆盖的给结论，需外部数据源才能解锁的写清解锁条件与边界，不硬编、无依据不出现。</p>
  </section>
  ${rfiHtml}
  <section class="sec">
    <h2><span class="num">条件</span>需就医三条条件逐条状态</h2>
    <table><thead><tr><th>条件</th><th>状态</th><th>依据</th></tr></thead><tbody>${conditionsHtml}</tbody></table>
  </section>
  <section class="sec">
    <h2><span class="num">建议</span>原因与三层建议</h2>
    ${adviceHtml}
  </section>
  <section class="sec">
    <h2><span class="num">边界</span>数据与边界声明</h2>
    <table>${rows(data.dataBoundary)}</table>
  </section>
  <section class="sec">
    <h2><span class="num">规则</span>生成链路与规则命中明细</h2>
    <table><thead><tr><th>规则</th><th>结果</th><th>说明</th></tr></thead><tbody>${rulesHtml}</tbody></table>
    <p class="note">大模型的位置：只负责把既定结论转成可读文案与非病理诱因表述，不参与数值计算与方向判定，不得新增、修改、删除任何方向。</p>
  </section>
  <section class="sec">
    <h2><span class="num">底线</span>三条底线</h2>
    ${data.bottomLines.map((b) => `<p class="note"><b>${escapeHtml(b.title)}</b>　${escapeHtml(b.text)}</p>`).join('')}
  </section>
  ${
    quality
      ? `<section class="sec">
    <h2><span class="num">附录</span>本次行程数据质量</h2>
    <table>${rows(quality.rows)}</table>
    ${(quality.notes ?? []).map((n) => `<p class="note">${escapeHtml(n)}</p>`).join('')}
  </section>`
      : ''
  }
  <footer>
    ${escapeHtml(data.disclaimer)}<br />
    生成时间：${escapeHtml(data.generatedAt)}　解读模型：${escapeHtml(data.modelLabel)}
  </footer>
</div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const filename = `健康报告-${data.user.name}-${data.trip.date}.html`;
  downloadBlob(blob, filename);
  return filename;
}
