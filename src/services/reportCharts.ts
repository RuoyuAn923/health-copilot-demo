import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import type { DemoScenario, SignalPoint } from '../types/health';

/**
 * 生成报告用的总览趋势图：离屏渲染 ECharts → PNG data URL，
 * 供长图 Canvas 绘制与单文件 HTML 内嵌（离线可用，不依赖外部资源）。
 */

function renderToDataUrl(option: EChartsOption, width: number, height: number): string {
  const el = document.createElement('div');
  el.style.position = 'fixed';
  el.style.left = '-10000px';
  el.style.top = '0';
  el.style.width = `${width}px`;
  el.style.height = `${height}px`;
  document.body.appendChild(el);
  try {
    const chart = echarts.init(el, undefined, { renderer: 'canvas', width, height });
    chart.setOption({ ...option, animation: false });
    const url = chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#FFFFFF' });
    chart.dispose();
    return url;
  } finally {
    el.remove();
  }
}

/** 行程内多通道趋势：心率（左轴）+ PRV / 呼吸（右轴），含个人基线带与冷启动区 */
export function buildTripOverviewChart(scenario: DemoScenario, points: SignalPoint[]): string {
  const timestamps = points.map((p) => p.timestamp);
  const hr = points.map((p) => p.hr);
  const rmssd = points.map((p) => p.rmssd);
  const rr = points.map((p) => p.rr);
  const hasRr = rr.some((v) => v != null);
  const hasBaseline = scenario.user.baselineDays >= 7;
  const baseLow = Math.round(scenario.user.baselineHR * 0.9 * 10) / 10;
  const baseHigh = Math.round(scenario.user.baselineHR * 1.1 * 10) / 10;

  let coldEnd = timestamps[0];
  for (const p of points) {
    if (p.sec <= 30) coldEnd = p.timestamp;
  }

  const markAreaData: unknown[] = [];
  if (timestamps.length > 1) {
    markAreaData.push([
      {
        name: '冷启动过滤区',
        xAxis: timestamps[0],
        itemStyle: { color: 'rgba(148,163,184,0.18)' },
        label: { color: '#667085', fontSize: 11, position: 'insideTop' },
      },
      { xAxis: coldEnd },
    ]);
  }
  if (hasBaseline) {
    markAreaData.push([
      {
        name: `个人基线 ±10% (${baseLow}–${baseHigh})`,
        yAxis: baseLow,
        itemStyle: { color: 'rgba(13,148,136,0.12)' },
        label: { color: '#208EB6', fontSize: 11, position: 'insideTopRight' },
      },
      { yAxis: baseHigh },
    ]);
  }

  const series: EChartsOption['series'] = [
    {
      name: '心率 (bpm)',
      type: 'line',
      yAxisIndex: 0,
      data: hr,
      smooth: 0.25,
      showSymbol: false,
      lineStyle: { color: '#1D6EA5', width: 2.4 },
      itemStyle: { color: '#1D6EA5' },
      markArea: { silent: true, data: markAreaData as never },
    },
    {
      name: 'PRV (RMSSD · ms)',
      type: 'line',
      yAxisIndex: 1,
      data: rmssd,
      smooth: 0.3,
      showSymbol: false,
      lineStyle: { color: '#208EB6', width: 1.8 },
      itemStyle: { color: '#208EB6' },
    },
  ];

  if (hasRr) {
    series.push({
      name: '呼吸频率 (次/分)',
      type: 'line',
      yAxisIndex: 1,
      data: rr,
      smooth: 0.3,
      showSymbol: false,
      lineStyle: { color: '#B54708', width: 1.6, type: 'dotted' },
      itemStyle: { color: '#B54708' },
    });
  }

  const option: EChartsOption = {
    backgroundColor: '#FFFFFF',
    title: {
      text: '本次行程多通道趋势',
      left: 0,
      top: 0,
      textStyle: { fontSize: 15, color: '#1D6EA5', fontWeight: 600 },
    },
    legend: {
      top: 2,
      right: 0,
      textStyle: { color: '#667085', fontSize: 11 },
      itemWidth: 14,
      itemHeight: 8,
    },
    grid: { left: 46, right: 48, top: 44, bottom: 28 },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: timestamps,
      boundaryGap: false,
      axisLine: { lineStyle: { color: '#EAF2F8' } },
      axisLabel: { color: '#667085', fontSize: 10, hideOverlap: true },
    },
    yAxis: [
      {
        type: 'value',
        name: 'bpm',
        nameLocation: 'middle',
        nameRotate: 90,
        nameGap: 40,
        nameTextStyle: { color: '#667085', fontSize: 10 },
        splitLine: { lineStyle: { color: '#EAF2F8', type: 'dashed' } },
        axisLabel: { color: '#667085', fontSize: 10 },
      },
      {
        type: 'value',
        name: 'ms / 次分',
        nameLocation: 'middle',
        nameRotate: 90,
        nameGap: 40,
        nameTextStyle: { color: '#667085', fontSize: 10 },
        splitLine: { show: false },
        axisLabel: { color: '#667085', fontSize: 10 },
      },
    ],
    series,
  };

  return renderToDataUrl(option, 980, 340);
}

/** 近 7 日心率与 PRV 趋势（个人纵向） */
export function buildMultiPeriodChart(scenario: DemoScenario): string {
  const dataset = scenario.trends.daily;
  const option: EChartsOption = {
    backgroundColor: '#FFFFFF',
    title: {
      text: '近 7 日心率与 PRV 趋势（个人纵向）',
      left: 0,
      top: 0,
      textStyle: { fontSize: 15, color: '#1D6EA5', fontWeight: 600 },
    },
    legend: {
      top: 2,
      right: 0,
      textStyle: { color: '#667085', fontSize: 11 },
      itemWidth: 14,
      itemHeight: 8,
    },
    grid: { left: 46, right: 48, top: 44, bottom: 28 },
    tooltip: { trigger: 'axis' },
    xAxis: {
      type: 'category',
      data: dataset.map((d) => d.label),
      axisLine: { lineStyle: { color: '#EAF2F8' } },
      axisLabel: { color: '#667085', fontSize: 10, hideOverlap: true },
    },
    yAxis: [
      {
        type: 'value',
        name: 'bpm',
        nameLocation: 'middle',
        nameRotate: 90,
        nameGap: 40,
        nameTextStyle: { color: '#667085', fontSize: 10 },
        splitLine: { lineStyle: { color: '#EAF2F8', type: 'dashed' } },
        axisLabel: { color: '#667085', fontSize: 10 },
        scale: true,
      },
      {
        type: 'value',
        name: 'ms',
        nameLocation: 'middle',
        nameRotate: 90,
        nameGap: 40,
        nameTextStyle: { color: '#667085', fontSize: 10 },
        splitLine: { show: false },
        axisLabel: { color: '#667085', fontSize: 10 },
      },
    ],
    series: [
      {
        name: '静息心率均值',
        type: 'line',
        yAxisIndex: 0,
        data: dataset.map((d) => d.hr),
        smooth: 0.3,
        symbolSize: 6,
        lineStyle: { color: '#1D6EA5', width: 2.4 },
        itemStyle: { color: '#1D6EA5' },
      },
      {
        name: '个人心率基线',
        type: 'line',
        yAxisIndex: 0,
        data: dataset.map((d) => d.baselineHr),
        showSymbol: false,
        lineStyle: { color: '#667085', width: 1.5, type: 'dashed' },
        itemStyle: { color: '#667085' },
      },
      {
        name: 'PRV (RMSSD)',
        type: 'bar',
        yAxisIndex: 1,
        barMaxWidth: 22,
        data: dataset.map((d) => d.rmssd),
        itemStyle: {
          color: 'rgba(13,148,136,0.28)',
          borderColor: '#208EB6',
          borderWidth: 1,
          borderRadius: [6, 6, 0, 0],
        },
      },
    ],
  };

  return renderToDataUrl(option, 980, 300);
}
