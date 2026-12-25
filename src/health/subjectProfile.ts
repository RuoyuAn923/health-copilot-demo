/**
 * 受试者年龄档案（人工登记，非模型推算）。
 *
 * ⚠️ 为什么单独放一个文件：
 *   「相比同龄人」要有意义，必须知道受试者的年龄；年龄只能来自本人登记的出生日期，
 *   任何从睡眠/心率反推年龄的做法都是循环论证（用结果去定解释结果的尺度）。
 *   所以这里只登记**原始导出里真实存在**的出生日期，没登记就是 null，不猜。
 *
 * ══ 数据现状（2026-12 核对原始导出）══
 *   · D（zlc）：会员档案里有出生日期 1999-07-16 → 唯一可做「按年龄段」对照的一位。
 *   · 其余 6 位：原始导出里只有逐条记录，没有出生日期字段（会员档案为空、
 *     睡眠/心率/活动表里也没有年龄列），因此只能用**成人总体常模**对照。
 *
 * ══ 想让对照更准，只需要改这个文件 ══
 *   在下面补上 birthDate（和可选的 sex），报告里的参考区间会自动切到该年龄段，
 *   其他代码不用动。
 */

export type Sex = 'male' | 'female' | 'unknown';

export interface SubjectProfile {
  /** 受试者代码（A–G） */
  code: string;
  /** 出生日期 YYYY-MM-DD；原始导出没登记就留 null */
  birthDate: string | null;
  sex: Sex;
  /** 出生日期/性别是从哪儿来的；null 表示原始导出没有 */
  source: string | null;
}

/** 年龄段（10 岁一档），与公开常模的年龄分层对齐 */
export type AgeBandKey = 'a20' | 'a30' | 'a40' | 'a50' | 'a60';

export const AGE_BANDS: { key: AgeBandKey; label: string; min: number; max: number }[] = [
  { key: 'a20', label: '20–29 岁', min: 20, max: 29 },
  { key: 'a30', label: '30–39 岁', min: 30, max: 39 },
  { key: 'a40', label: '40–49 岁', min: 40, max: 49 },
  { key: 'a50', label: '50–59 岁', min: 50, max: 59 },
  { key: 'a60', label: '60 岁以上', min: 60, max: 120 },
];

export const SUBJECT_PROFILES: Record<string, SubjectProfile> = {
  A: { code: 'A', birthDate: null, sex: 'unknown', source: null },
  B: { code: 'B', birthDate: null, sex: 'unknown', source: null },
  C: { code: 'C', birthDate: null, sex: 'unknown', source: null },
  D: { code: 'D', birthDate: '1999-07-16', sex: 'male', source: '设备侧会员档案（原始导出 member_profile）' },
  E: { code: 'E', birthDate: null, sex: 'unknown', source: null },
  F: { code: 'F', birthDate: null, sex: 'unknown', source: null },
  G: { code: 'G', birthDate: null, sex: 'unknown', source: null },
};

/** 某位受试者的档案（没登记就是空档案，不猜年龄）。 */
export function profileOf(code: string): SubjectProfile {
  return SUBJECT_PROFILES[code] ?? { code, birthDate: null, sex: 'unknown', source: null };
}

/**
 * 统计期末（或指定日期）时的年龄。
 * 只用登记过的出生日期算；没有就返回 null。
 */
export function ageAt(code: string, date: string): number | null {
  const p = profileOf(code);
  if (!p.birthDate) return null;
  const b = new Date(p.birthDate);
  const d = new Date(date);
  if (Number.isNaN(b.getTime()) || Number.isNaN(d.getTime())) return null;
  let age = d.getFullYear() - b.getFullYear();
  const beforeBirthday =
    d.getMonth() < b.getMonth() || (d.getMonth() === b.getMonth() && d.getDate() < b.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : null;
}

/** 年龄 → 年龄档；年龄未知返回 null（此时用成人总体常模）。 */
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
