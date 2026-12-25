import { useEffect, useState } from 'react';
import {
  ActionBar,
  AlertCard,
  CoverageBar,
  DimBar,
  DriverCard,
  EvidencePanel,
  FactorRow,
  Headline,
  ModuleGrid,
  ScoreRing,
  StatTable,
  TrendChart,
} from '../design';
import type { HcStatus } from '../design/types';
import '../design/states.css';

/**
 * 设计系统状态预览页。
 *
 * 用途：每个组件的 7 个状态逐一预览 —— 这是「无数据是常态」的直接验证手段。
 * 访问方式：/?design=1
 *
 * 这不是业务页面，是设计验收工具。
 */

const STATUSES: HcStatus[] = [
  'normal',
  'partial',
  'empty',
  'not-judged',
  'missing',
  'loading',
  'error',
];

const STATUS_LABEL: Record<HcStatus, string> = {
  normal: 'normal 有数据',
  partial: 'partial 部分数据',
  empty: 'empty 无数据',
  'not-judged': 'not-judged 不判定',
  missing: 'missing 缺测',
  loading: 'loading 读取中',
  error: 'error 读取失败',
};

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-12">
      <h2 className="border-b border-hc-line pb-2 text-base font-semibold text-ink">{title}</h2>
      {note && <p className="mt-2 text-xs leading-[1.6] text-ink-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function DesignSystemPreview({ theme }: { theme: 'light' | 'dark' }) {
  const [tone, setTone] = useState<'light' | 'dark'>('light');

  // 与 App 真实机制一致：.dark 加在 documentElement 上。
  // 加在内层 div 上会让 html 的背景色仍是浅色值 —— 预览就失真了。
  useEffect(() => {
    const root = document.documentElement;
    if (tone === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    return () => root.classList.remove('dark');
  }, [tone]);

  return (
    <div className="min-h-screen bg-hc-canvas px-8 py-10 text-ink">
      <div className="mx-auto max-w-[1180px]">
        <header className="mb-10 flex flex-wrap items-center gap-4">
          <div>
            <h1 className="text-xl font-semibold tracking-[0.01em]">健康管家 · 设计系统状态预览</h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              每个组件的 7 个状态逐一验证。当前应用主题：{theme}
            </p>
          </div>
          <div className="ml-auto flex gap-2">
            {(['light', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={tone === t}
                onClick={() => setTone(t)}
                className={`hc-focus rounded-full px-3.5 py-1.5 text-xs font-medium ${
                  tone === t
                    ? 'bg-hc-brand text-white'
                    : 'border border-hc-line bg-hc-card text-ink-soft'
                }`}
              >
                {t === 'light' ? '浅色' : '深色'}
              </button>
            ))}
          </div>
        </header>

        <Section
          title="一、ScoreRing 总分环"
          note="value 为 null 时不画环，改画「不给总分」说明 —— 数据不足就不给分，不给低分误导。caption 是口径声明，不允许省略。"
        >
          <div className="grid grid-cols-4 gap-4">
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <ScoreRing value={74} ci={[67, 83]} caption="个人纵向相对分 · 非健康评级" />
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <ScoreRing
                value={58}
                ci={[52, 66]}
                level="notice"
                caption="个人纵向相对分 · 非健康评级"
              />
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <ScoreRing
                value={41}
                ci={[36, 48]}
                level="risk"
                caption="个人纵向相对分 · 非健康评级"
              />
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <ScoreRing
                value={null}
                reason="可判定维度权重仅 17%，不足 50%"
                caption="个人纵向相对分 · 非健康评级"
              />
            </div>
          </div>
        </Section>

        <Section
          title="二、CoverageBar 覆盖率"
          note="先说「你的数据够不够」，比先给一个误导性的低分更有用。分项各自独立状态；空项用斜纹 + 文字，不用灰。"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <CoverageBar
                pct={57}
                covered={17}
                total={30}
                items={[
                  { label: '心血管', covered: 30, total: 30, status: 'normal' },
                  { label: '睡眠', covered: 3, total: 30, status: 'partial' },
                  { label: '呼吸', covered: 0, total: 30, status: 'empty' },
                ]}
                note="睡眠仅 3 晚有分期，本期不给睡眠维度分。"
                actions={[
                  { label: '看看缺哪些天', onClick: () => undefined },
                  { label: '怎样补数据', onClick: () => undefined },
                ]}
              />
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <CoverageBar
                pct={100}
                covered={30}
                total={30}
                items={[
                  { label: '心血管', covered: 30, total: 30, status: 'normal' },
                  { label: '睡眠', covered: 30, total: 30, status: 'normal' },
                  { label: '运动', covered: 26, total: 30, status: 'partial' },
                ]}
                note="本期每天均有记录。"
              />
            </div>
          </div>
        </Section>

        <Section
          title="三、Headline 一句话总评"
          note="emphasis 里的片段高亮成品牌色。文案约束在调用方：≤40 字、必须含具体数值或明确说「暂不判断」。"
        >
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <Headline
                text="本周整体平稳，静息心率较上周下降 11 次/分；睡眠记录仅 3 晚，暂不判断。"
                emphasis={['静息心率较上周下降 11 次/分', '睡眠记录仅 3 晚']}
              />
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <Headline
                level="notice"
                text="本周需关注：睡眠时长较基线减少 1.2 小时，步数下降 18%。"
                emphasis={['睡眠时长较基线减少 1.2 小时']}
              />
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <Headline
                level="risk"
                text="静息心率连续两周高于个人基线区间上界，建议复测并咨询医师。"
                emphasis={['连续两周高于个人基线区间上界']}
              />
            </div>
          </div>
        </Section>

        <Section
          title="四、AlertCard 异常摘要"
          note="limit（不能归因什么）在类型层面必填 —— 每条异常都要说清边界，否则用户会把相关性读成因果。not-judged 用斜纹 + 中性色，不用琥珀。"
        >
          <div className="grid grid-cols-3 gap-4">
            <AlertCard
              name="静息心率"
              value="59 次/分"
              delta="较基线 −11"
              status="notice"
              why="低于个人基线区间（P25–P75: 62–67 次/分）。"
              limit="下降可能来自体能改善，也可能来自其他原因。单凭这一项无法判断。"
              action={{ label: '看趋势', onClick: () => undefined }}
            />
            <AlertCard
              name="睡眠时长"
              value="405 分钟"
              delta="较基线 −38"
              status="risk"
              why="低于常见建议区间（420–540 分钟）。"
              limit="仅 3 晚有分期，不能据此判断整月睡眠规律。"
              action={{ label: '看趋势', onClick: () => undefined }}
            />
            <AlertCard
              name="睡眠记录"
              value="3 晚 / 30 天"
              status="not-judged"
              why="分期数据不足，本期不参与结论。"
              limit="在床时间不等于睡眠时长。29 个片段中 20 个只有卧床记录。"
              action={{ label: '看缺测', onClick: () => undefined }}
            />
          </div>
        </Section>

        <Section
          title="五、EvidencePanel 证据面板（常驻）"
          note="任何数字旁边都能看到它从哪来、怎么算的，不用点开抽屉。这是「确定性内核 + 可解释」在界面上的落点。"
        >
          <div className="grid grid-cols-3 gap-4">
            <EvidencePanel
              source="可穿戴设备健康"
              method="resting_heart_rate.csv · 同日多条取中位数 · 沿用设备静息字段"
              coverage={{ covered: 30, total: 30 }}
              refs={[
                {
                  title: 'AASM/SRS 联合共识 · Watson 等，Sleep，2015，38(6)，843–844',
                  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/',
                },
                {
                  title: '可穿戴设备的局限 · Khosla 等，J Clin Sleep Med，2018，14(5)，877–880',
                  url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5940440/',
                },
              ]}
              revision="HC-W3.0 · D-2026-09"
            />
            <EvidencePanel
              source="健康 App"
              method="daily_report · avg_rhr · 取日汇总静息字段"
              coverage={{ covered: 22, total: 30 }}
            />
            <EvidencePanel status="empty" emptyText="当前数据不支持，无法说明口径。" />
          </div>
        </Section>

        <Section
          title="六、DriverCard 行车态"
          note="卡片放右上角周边视野。复杂路况静默记录；信号丢失明说「暂无有效读数」；有乘客时默认收起。"
        >
          <div className="grid grid-cols-4 gap-4">
            {(['recording', 'silent', 'lost', 'stopped'] as const).map((s) => (
              <div key={s} className="rounded-[16px] border border-hc-line bg-hc-card p-4">
                <div className="mb-3 font-mono text-meta text-ink-muted">{s}</div>
                <DriverCard
                  state={s}
                  metrics={[
                    { label: '脉率', value: 76, unit: '次/分' },
                    { label: '呼吸频率', value: 15, unit: '次/分' },
                  ]}
                  onStop={() => undefined}
                  onResume={() => undefined}
                />
              </div>
            ))}
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-4">
              <div className="mb-3 font-mono text-meta text-ink-muted">passengerPresent</div>
              <DriverCard state="recording" passengerPresent />
            </div>
          </div>
        </Section>

        <Section
          title="七、状态语义对照"
          note="同一张卡片的 7 个状态。灰色会被误读成「零」或「差」，所以 empty / not-judged 用斜纹 + 文字。"
        >
          <div className="grid grid-cols-7 gap-3">
            {STATUSES.map((s) => (
              <div
                key={s}
                className={`rounded-[12px] border border-hc-line bg-hc-card p-4 ${
                  s === 'empty' || s === 'not-judged' ? 'hc-stripe' : ''
                }`}
              >
                <div className="font-mono text-meta text-ink-muted">{STATUS_LABEL[s]}</div>
                <div className="mt-3 flex flex-col gap-1.5">
                  {s === 'loading' ? (
                    <>
                      <div className="hc-skeleton h-3 w-1/2" />
                      <div className="hc-skeleton h-6 w-3/4" />
                      <div className="hc-skeleton h-2.5 w-full" />
                    </>
                  ) : s === 'error' ? (
                    <>
                      <div className="text-sm font-semibold text-hc-risk">读取失败</div>
                      <div className="text-xs text-ink-muted">数据文件未能读取。</div>
                      <div className="text-xs font-medium text-hc-brand">重试 →</div>
                    </>
                  ) : s === 'empty' ? (
                    <>
                      <div className="text-xs text-ink-muted">当前数据不支持</div>
                      <div className="text-xs text-ink-muted">需要：舌象 / 问诊记录</div>
                      <div className="text-xs font-medium text-hc-brand">导入体检报告 →</div>
                    </>
                  ) : s === 'not-judged' ? (
                    <>
                      <div className="text-sm font-semibold text-ink-muted">不判定</div>
                      <div className="text-xs text-ink-muted">仅 3 晚有分期，本期不参与结论</div>
                    </>
                  ) : s === 'missing' ? (
                    <>
                      <div className="text-sm font-semibold text-ink-muted">缺测</div>
                      <div className="text-xs text-ink-muted">未按零计入</div>
                    </>
                  ) : (
                    <>
                      <div className="text-lg font-semibold text-ink">64</div>
                      <div className="text-xs text-ink-muted">
                        {s === 'partial' ? '22/30 天有记录，缺 8 天' : '30 天有记录'}
                      </div>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section
          title="九、TrendChart 趋势图"
          note="null = 缺测，断线并画斜纹柱，不连成 0。本周实线、上周虚线、基线带填充 —— 灰度相邻差不足时靠线型区分。"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <TrendChart
                unit="次/分"
                labels={['09/01', '09/03', '09/05', '09/07', '09/09', '09/11', '09/13', '09/15']}
                series={[
                  { label: '本周', style: 'solid', points: [70, 68, null, null, 65, 63, 61, 59] },
                  { label: '上周', style: 'dashed', points: [72, 71, 70, 70, 69, 68, 68, 67] },
                ]}
                band={{
                  label: '个人基线带 P25–P75',
                  low: [62, 62, 62, 62, 62, 62, 62, 62],
                  high: [67, 67, 67, 67, 67, 67, 67, 67],
                }}
                selectedIndex={7}
              />
              <p className="mt-3 text-xs leading-[1.6] text-ink-muted">
                09/05 与 09/07 缺测 —— 断线 + 斜纹柱，不补 0。
              </p>
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <TrendChart unit="次/分" labels={[]} series={[]} emptyText="本期没有可绘制的记录" />
              <p className="mt-3 text-xs leading-[1.6] text-ink-muted">
                全空时用斜纹底 + 说明，不画空坐标系。
              </p>
            </div>
          </div>
        </Section>

        <Section
          title="十、DimBar / FactorRow / ModuleGrid / StatTable / ActionBar"
          note="分维得分条不判定时用斜纹 + 文字；扣分因子三段式（扣多少 / 为什么 / 怎么算的）。"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <h3 className="mb-2 text-sm font-semibold text-ink">分维得分</h3>
              <DimBar label="心血管" score={90} />
              <DimBar label="睡眠" score={71} />
              <DimBar label="运动" score={65} />
              <DimBar label="呼吸" score={null} reason="无独立呼吸通道" />
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <h3 className="mb-1 text-sm font-semibold text-ink">扣分因子</h3>
              <FactorRow
                penalty={22}
                title="睡眠时长 405 分钟"
                basis="低于常见建议区间（420–540 分钟）"
                method="sleep.csv · 合并核心/深睡/REM，排除清醒与卧床"
              />
              <FactorRow
                penalty={8}
                title="睡眠记录仅 3 晚"
                basis="有效天数不足，不计入总分"
                method="仅 09/05、09/13、09/20 有睡眠分期"
              />
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <h3 className="mb-2 text-sm font-semibold text-ink">健康模块</h3>
              <ModuleGrid
                modules={[
                  {
                    key: 'cv',
                    title: '心血管',
                    status: 'normal',
                    summary: '心率 / HRV / 静息心率',
                  },
                  {
                    key: 'resp',
                    title: '呼吸系统',
                    status: 'partial',
                    summary: '呼吸频率 · 仅部分日期有采样',
                  },
                  {
                    key: 'tcm',
                    title: '中医辨证',
                    status: 'empty',
                    needs: ['舌象', '问诊记录'],
                    action: { label: '导入体检报告', onClick: () => undefined },
                  },
                ]}
              />
            </div>
            <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
              <h3 className="mb-2 text-sm font-semibold text-ink">统计表</h3>
              <StatTable
                columns={[
                  { key: 'metric', label: '指标' },
                  { key: 'n', label: '记录数', align: 'right' },
                  { key: 'mid', label: '中位数', align: 'right', format: 'number' },
                  { key: 'iqr', label: '中间 50%', align: 'right' },
                  { key: 'unit', label: '单位' },
                ]}
                rows={[
                  { metric: '锻炼时间', n: 30, mid: 26.5, iqr: '13.3 – 39.8', unit: '分钟' },
                  { metric: '静息心率', n: 30, mid: 64, iqr: '61.3 – 66.8', unit: '次/分' },
                  { metric: '夜间睡眠', n: 3, mid: null, iqr: null, unit: '时:分' },
                ]}
                footnote="本月有效日等权统计。中间 50% 为第 25 至第 75 百分位，少于 4 条不展示这个区间。缺测不计为零。"
              />
              <h3 className="mb-2 mt-5 text-sm font-semibold text-ink">建议与行动</h3>
              <ActionBar
                text="回看这两周，选一个容易坚持的运动时段，下周再看完成天数。"
                actions={[
                  { key: 'retest', label: '复测', onClick: () => undefined },
                  { key: 'tip', label: '贴士', onClick: () => undefined },
                ]}
                secondary={[
                  { key: 'focus', label: '关注这项', onClick: () => undefined },
                  { key: 'ask', label: '问小P', onClick: () => undefined },
                ]}
              />
            </div>
          </div>
        </Section>

        <Section title="八、对比度实测" note="以下为 WCAG 实测值。设计 token 全部达标。">
          <div className="rounded-[16px] border border-hc-line bg-hc-card p-6">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-hc-line text-left text-ink-muted">
                  <th className="py-2 font-medium">组合</th>
                  <th className="py-2 font-medium">对比度</th>
                  <th className="py-2 font-medium">要求</th>
                  <th className="py-2 font-medium">结果</th>
                </tr>
              </thead>
              <tbody className="font-mono">
                {[
                  ['ink on canvas', '16.51:1', '4.5'],
                  ['ink-soft on canvas', '7.01:1', '4.5'],
                  ['ink-mute on canvas', '5.02:1', '4.5'],
                  ['brand on canvas', '5.06:1', '4.5'],
                  ['notice on canvas', '4.64:1', '4.5'],
                  ['risk on canvas', '5.98:1', '4.5'],
                  ['dark ink on canvas', '16.63:1', '4.5'],
                  ['dark brand on canvas', '9.79:1', '4.5'],
                  ['dark notice on canvas', '10.91:1', '4.5'],
                  ['dark risk on canvas', '6.59:1', '4.5'],
                ].map(([name, r, need]) => (
                  <tr key={name} className="border-b border-hc-line">
                    <td className="py-2">{name}</td>
                    <td className="py-2">{r}</td>
                    <td className="py-2 text-ink-muted">≥ {need}</td>
                    <td className="py-2 text-hc-brand">✓ 达标</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      </div>
    </div>
  );
}
