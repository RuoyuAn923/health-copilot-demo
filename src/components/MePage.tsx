import { useMemo } from 'react';
import {
  ChevronRight,
  Database,
  Download,
  FileHeart,
  Printer,
  ShieldCheck,
  Users,
  Bell,
} from 'lucide-react';
import { CoverageBar, DemoOnly, InfoTip } from '../design';
import {
  HcBodyPortrait,
  computeRegions,
} from '../design/components/HcBodyPortrait';
import type { ThemeMode, ViewportMode } from '../types/health';
import type { WatchDimStatus, WatchPersonReport } from '../types/watchReport';
import { buildPersonScore } from '../engine/watchScore';

interface MePageProps {
  person: WatchPersonReport;
  theme: ThemeMode;
  viewport: ViewportMode;
  /** 最近一次数据同步时间（下拉刷新后更新）。 */
  lastSyncAt?: Date | null;
  /** 打开健康报告；带锚点时直接落到对应内容（如 sec-insight / sec-sources）。 */
  onOpenReport: (anchor?: string) => void;
  /** 打开「家庭成员」档案（受试者版：当前无数据 → 空状态页）。 */
  onOpenMembers?: () => void;
  /** 「我的关注」条数：受试者视角下用健康分析里被判为需要留意的维度数。 */
  focusCount?: number;
  /**
   * 健康形象用的维度状态。
   *
   * 不传就用本页 person 的规则评分状态；传了就用这份状态 ——
   * 受试者视角下报告页采用的是**模型分析**给出的维度状态，
   * 两处必须同一份，否则同一个维度会在「我」页和报告里显示两种说法。
   */
  portraitDims?: Array<{ key: string; title: string; status: WatchDimStatus }>;
  /** 受试者视角的入口文案（默认是 demo 原来的「家庭成员 2 人」）。 */
  membersLabel?: string;
  membersValue?: string;
  onOpenExport: () => void;
  onOpenPrint: () => void;
}

/**
 * 「我」页。
 *
 * 手机底部 tab 之一 —— 数据完整度、家庭成员、我的关注、数据来源与授权、
 * 导出/打印都该有个归宿，不能塞在别处。
 */
export function MePage({
  person,
  theme,
  viewport,
  lastSyncAt,
  onOpenReport,
  onOpenMembers,
  focusCount,
  membersLabel,
  membersValue,
  portraitDims,
  onOpenExport,
  onOpenPrint,
}: MePageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const score = useMemo(() => buildPersonScore(person), [person]);
  // 健康形象：按身体分区显示各系统状态（颜色之外另有文字说明，见报告页图例）
  const regions = useMemo(
    () => computeRegions(portraitDims ?? score.dims),
    [portraitDims, score.dims],
  );

  const card = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  const rows: {
    key: string;
    icon: typeof Database;
    label: string;
    value?: string;
    onClick?: () => void;
    tip?: string;
  }[] = [
    {
      key: 'family',
      icon: Users,
      label: membersLabel ?? '家庭成员',
      value: membersValue ?? '2 人',
      // 受试者视角：进入「家庭成员」档案页（当前无数据 → 空状态）
      onClick: onOpenMembers ?? onOpenReport,
      tip: onOpenMembers
        ? '家庭成员档案需要家庭成员本人 FACE ID 绑定与单独授权后才会出现在这里；当前尚未接入。顶栏「数据源」里的 7 位是各自独立的受试者，不是这一位的家人。'
        : undefined,
    },
    {
      key: 'focus',
      icon: Bell,
      label: '我的关注',
      value:
        focusCount !== undefined
          ? focusCount > 0
            ? `${focusCount} 项`
            : '暂无'
          : score.factors.length > 0
            ? `${score.factors.length} 项`
            : '暂无',
      // 落到报告的「洞察与建议」：需要留意的地方 + 对应建议
      onClick: () => onOpenReport('sec-insight'),
      tip: '这次数据里需要留意的维度，以及对应的健康洞察与建议。',
    },
    {
      key: 'source',
      icon: Database,
      label: '数据来源与授权',
      value: lastSyncAt
        ? `${person.formatLabel} · ${lastSyncAt.toLocaleTimeString('zh-CN', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          })} 同步`
        : person.formatLabel,
      // 落到报告的「数据源」层：数据源覆盖矩阵、未采用的导出文件、同一维度的双口径对照
      onClick: () => onOpenReport('sec-sources'),
      tip: '可穿戴设备的导出数据。断开授权后不再接收新记录，已有数据仍保留在端侧。手机端下拉可重新读取本地数据源。',
    },
    {
      key: 'export',
      icon: Download,
      label: '导出健康报告',
      onClick: onOpenExport,
    },
    {
      key: 'print',
      icon: Printer,
      label: '打印 / 存为 PDF',
      onClick: onOpenPrint,
    },
  ];

  return (
    <div className={`space-y-3.5 ${isMobile ? 'pb-2' : ''}`}>
      {/* 档案卡 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <div className="flex items-center gap-3">
          {/* 健康形象：数据驱动的身体分区画像（不是照片，导出数据里也没有头像） */}
          <HcBodyPortrait regions={regions} isDark={isDark} size={52} />
          <div className="min-w-0">
            <div className="text-title font-bold">{person.label}</div>
            <div className="mt-0.5 truncate text-note text-ink-muted">
              {person.period.start} ~ {person.period.end}
            </div>
          </div>
        </div>

        <div className="mt-4">
          <CoverageBar
            pct={score.coveragePct}
            covered={person.period.validDays}
            total={person.period.days}
            note={score.totalReason}
          />
        </div>
      </section>

      {/* 入口列表 */}
      <section className={`rounded-card border p-2 ${card}`}>
        {rows.map((r, i) => {
          const Icon = r.icon;
          return (
            <button
              key={r.key}
              type="button"
              onClick={r.onClick}
              className={`hc-focus flex w-full items-start gap-3 rounded-[10px] px-3 py-3 text-left transition hover:bg-hc-sunken ${
                i > 0 ? 'border-t border-hc-line' : ''
              }`}
            >
              <Icon className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" aria-hidden="true" />
              {/* 第五阶段：原来 label 和 value 在同一行挤 —— 手机框里
                 「数据来源与授权」被压到 56px 宽（需 136px），竖排 6 行。
                 现在窄屏时 value 换到第二行，label 给足宽度。 */}
              <span className="min-w-0 flex-1">
                <span className="block text-body font-medium text-ink">{r.label}</span>
                {r.value && (
                  <span className="mt-0.5 block text-note text-ink-muted">{r.value}</span>
                )}
              </span>
              {r.tip && <InfoTip text={r.tip} align="right" />}
              <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            </button>
          );
        })}
      </section>

      {/* 口径与版本 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-hc-brand" aria-hidden="true" />
          {/* ⚠️ 第六阶段：标题 text-body（20px）与下面的说明 text-note（22px）
              几乎同档 —— 说明文字反而比标题大。
              改：标题 text-verdict（30px），说明 20px，版本号 20px 灰。 */}
          <span className="text-verdict font-semibold">关于与口径版本</span>
        </div>
        <p className="mt-2 text-body leading-[1.7] text-ink-soft">
          本结果仅作健康趋势参考，不构成临床诊断。分数是个人纵向相对分，不是健康评级；
          缺测不按零计入，未参与计算的维度显示「不判定」。
        </p>
        <div className="mt-2 flex items-center gap-2 text-meta text-ink-muted">
          <FileHeart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>HC-W3.0 · D · {person.period.end}</span>
          <DemoOnly>
            <span className="ml-auto">演示环境</span>
          </DemoOnly>
        </div>
      </section>
    </div>
  );
}
