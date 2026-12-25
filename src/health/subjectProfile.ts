/**
 * 受试者年龄档案（人工登记，非模型推算）。
 *
 * ⚠️ 为什么单独放一个文件：
 *   「相比同龄人」要有意义，必须知道受试者的年龄段；年龄只能来自本人登记的出生日期，
 *   任何从睡眠/心率反推年龄的做法都是循环论证（用结果去定解释结果的尺度）。
 *   所以这里只登记**原始导出里真实存在**、且**脱敏后**的年龄段，没登记就是 null，不猜。
 *
 * ══ 数据口径（2026-12 核对原始导出）══
 *   · 出生日期属**原始档案字段**（与账号 ID、性别、身高体重同属直接标识），
 *     按数据口径**不进版本库**；这里只保留从它派生出的**年龄段**（10 岁一档）。
 *     常模对照真正需要的也是年龄段，不是精确到天的生日。
 *   · D（zlc）：设备侧会员档案登记了出生日期 → 唯一可做「按年龄段」对照的一位。
 *   · 其余 6 位：原始导出里只有逐条记录，没有出生日期字段（会员档案为空、
 *     睡眠/心率/活动表里也没有年龄列），因此只能用**成人总体常模**对照。
 *
 * ══ 想让对照更准，只需要改这个文件 ══
 *   在下面补上 ageBand（和可选的 sex），报告里的参考区间会自动切到该年龄段，
 *   其他代码不用动。
 */

/** 年龄段（10 岁一档），与公开常模的年龄分层对齐 */
export type AgeBandKey = 'a20' | 'a30' | 'a40' | 'a50' | 'a60';

export const AGE_BANDS: { key: AgeBandKey; label: string; min: number; max: number }[] = [
  { key: 'a20', label: '20–29 岁', min: 20, max: 29 },
  { key: 'a30', label: '30–39 岁', min: 30, max: 39 },
  { key: 'a40', label: '40–49 岁', min: 40, max: 49 },
  { key: 'a50', label: '50–59 岁', min: 50, max: 59 },
  { key: 'a60', label: '60 岁以上', min: 60, max: 120 },
];

export type Sex = 'male' | 'female' | 'unknown';

export interface SubjectProfile {
  /** 受试者代码（A–G） */
  code: string;
  /** 年龄段（10 岁一档）；未登记留 null → 用成人总体常模 */
  ageBand: AgeBandKey | null;
  sex: Sex;
  /** 档案信息来源；null 表示原始导出没有登记 */
  source: string | null;
}

export const SUBJECT_PROFILES: Record<string, SubjectProfile> = {
  A: { code: 'A', ageBand: null, sex: 'unknown', source: null },
  B: { code: 'B', ageBand: null, sex: 'unknown', source: null },
  C: { code: 'C', ageBand: null, sex: 'unknown', source: null },
  D: { code: 'D', ageBand: 'a20', sex: 'male', source: '受试者档案登记（设备侧会员档案）' },
  E: { code: 'E', ageBand: null, sex: 'unknown', source: null },
  F: { code: 'F', ageBand: null, sex: 'unknown', source: null },
  G: { code: 'G', ageBand: null, sex: 'unknown', source: null },
};

/** 某位受试者的档案（没登记就是空档案，不猜年龄）。 */
export function profileOf(code: string): SubjectProfile {
  return SUBJECT_PROFILES[code] ?? { code, ageBand: null, sex: 'unknown', source: null };
}

/** 某位受试者的年龄段；未登记返回 null（此时用成人总体常模）。 */
export function bandOf(code: string): AgeBandKey | null {
  return profileOf(code).ageBand;
}

/** 年龄 → 年龄档；年龄未知返回 null。 */
export function ageBandOf(age: number | null): AgeBandKey | null {
  if (age == null) return null;
  for (const b of AGE_BANDS) {
    if (age >= b.min && age <= b.max) return b.key;
  }
  return age >= 60 ? 'a60' : null;
}

/** 年龄档的展示名。 */
export function ageBandLabel(band: AgeBandKey | null): string {
  if (!band) return '成人总体';
  return AGE_BANDS.find((b) => b.key === band)?.label ?? '成人总体';
}
