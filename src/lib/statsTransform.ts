import { formatDateKey, parseDateInput } from '@/lib/dateUtils';
import type { BoardTestRecord, DailyStat } from '@/types/domain';

export type ChartGranularity = 'day' | 'week' | 'month';

export interface KpiSummary {
  total: number;
  passed: number;
  failed: number;
  passRate: number | null;
}

export interface TimeSeriesPoint {
  bucketKey: string;
  label: string;
  total: number;
  passed: number;
  failed: number;
  batteryAvg: number | null;
  batteryMin: number | null;
  batteryMax: number | null;
  motorAvg: number | null;
  motorMin: number | null;
  motorMax: number | null;
  throttleAvg: number | null;
  throttleMin: number | null;
  throttleMax: number | null;
}

export interface VersionCount {
  version: string;
  count: number;
}

export interface ProductStatRow {
  productName: string;
  total: number;
  passed: number;
  failed: number;
  passRate: number;
}

function round(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function computeKpiSummary(stats: DailyStat[]): KpiSummary {
  let total = 0;
  let passed = 0;
  let failed = 0;

  for (const stat of stats) {
    total += stat.total;
    passed += stat.passed;
    failed += stat.failed;
  }

  return {
    total,
    passed,
    failed,
    passRate: total > 0 ? round((passed / total) * 100, 1) : null,
  };
}

export function chooseBucketGranularity(startKey: string, endKey: string): ChartGranularity {
  const start = parseDateInput(startKey);
  const end = parseDateInput(endKey);
  const diffDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1);

  if (diffDays <= 45) return 'day';
  if (diffDays <= 180) return 'week';
  return 'month';
}

function getWeekStartKey(dateKey: string): string {
  const date = parseDateInput(dateKey);
  const day = date.getDay();
  const diffToMonday = day === 0 ? 6 : day - 1;
  date.setDate(date.getDate() - diffToMonday);
  return formatDateKey(date);
}

function formatBucketLabel(bucketKey: string, granularity: ChartGranularity): string {
  if (granularity === 'month') {
    const [year, month] = bucketKey.split('-').map(Number);
    const d = new Date(year, (month || 1) - 1, 1);
    return new Intl.DateTimeFormat(undefined, { month: 'short', year: '2-digit' }).format(d);
  }
  const d = parseDateInput(bucketKey);
  if (granularity === 'week') {
    return `Wk ${new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(d)}`;
  }
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(d);
}

interface BucketAccumulator {
  bucketKey: string;
  total: number;
  passed: number;
  failed: number;
  batterySum: number;
  batteryMin: number;
  batteryMax: number;
  motorSum: number;
  motorMin: number;
  motorMax: number;
  throttleSum: number;
  throttleMin: number;
  throttleMax: number;
}

function addStatToBucket(acc: BucketAccumulator, stat: DailyStat) {
  if (stat.total <= 0) return;
  const prevTotal = acc.total;
  acc.total += stat.total;
  acc.passed += stat.passed;
  acc.failed += stat.failed;

  const bSum =
    stat.batteryVoltage_V.sum > 0
      ? stat.batteryVoltage_V.sum
      : stat.batteryVoltage_V.avg * stat.total;
  const mSum =
    stat.motorSpeed_rpm.sum > 0 ? stat.motorSpeed_rpm.sum : stat.motorSpeed_rpm.avg * stat.total;
  const tSum =
    stat.throttleSpeed_rpm.sum > 0
      ? stat.throttleSpeed_rpm.sum
      : stat.throttleSpeed_rpm.avg * stat.total;

  acc.batterySum += bSum;
  acc.motorSum += mSum;
  acc.throttleSum += tSum;

  if (prevTotal === 0) {
    acc.batteryMin = stat.batteryVoltage_V.min;
    acc.batteryMax = stat.batteryVoltage_V.max;
    acc.motorMin = stat.motorSpeed_rpm.min;
    acc.motorMax = stat.motorSpeed_rpm.max;
    acc.throttleMin = stat.throttleSpeed_rpm.min;
    acc.throttleMax = stat.throttleSpeed_rpm.max;
  } else {
    acc.batteryMin = Math.min(acc.batteryMin, stat.batteryVoltage_V.min);
    acc.batteryMax = Math.max(acc.batteryMax, stat.batteryVoltage_V.max);
    acc.motorMin = Math.min(acc.motorMin, stat.motorSpeed_rpm.min);
    acc.motorMax = Math.max(acc.motorMax, stat.motorSpeed_rpm.max);
    acc.throttleMin = Math.min(acc.throttleMin, stat.throttleSpeed_rpm.min);
    acc.throttleMax = Math.max(acc.throttleMax, stat.throttleSpeed_rpm.max);
  }
}

export function buildTimeSeriesFromStats(
  stats: DailyStat[],
  startKey: string,
  endKey: string
): { granularity: ChartGranularity; points: TimeSeriesPoint[] } {
  const granularity = chooseBucketGranularity(startKey, endKey);
  const buckets = new Map<string, BucketAccumulator>();

  const createEmptyBucket = (bucketKey: string): BucketAccumulator => ({
    bucketKey,
    total: 0,
    passed: 0,
    failed: 0,
    batterySum: 0,
    batteryMin: 0,
    batteryMax: 0,
    motorSum: 0,
    motorMin: 0,
    motorMax: 0,
    throttleSum: 0,
    throttleMin: 0,
    throttleMax: 0,
  });

  // Pre-seed calendar buckets for day granularity so empty days still show on bar chart
  if (granularity === 'day') {
    const cursor = parseDateInput(startKey);
    const end = parseDateInput(endKey);
    let safety = 0;
    while (cursor <= end && safety < 60) {
      const key = formatDateKey(cursor);
      buckets.set(key, createEmptyBucket(key));
      cursor.setDate(cursor.getDate() + 1);
      safety += 1;
    }
  }

  for (const stat of stats) {
    let bucketKey = stat.date;
    if (granularity === 'week') {
      bucketKey = getWeekStartKey(stat.date);
    } else if (granularity === 'month') {
      bucketKey = stat.date.slice(0, 7);
    }

    const existing = buckets.get(bucketKey) ?? createEmptyBucket(bucketKey);
    addStatToBucket(existing, stat);
    buckets.set(bucketKey, existing);
  }

  const points: TimeSeriesPoint[] = Array.from(buckets.values())
    .sort((a, b) => a.bucketKey.localeCompare(b.bucketKey))
    .map((acc) => ({
      bucketKey: acc.bucketKey,
      label: formatBucketLabel(acc.bucketKey, granularity),
      total: acc.total,
      passed: acc.passed,
      failed: acc.failed,
      batteryAvg: acc.total > 0 ? round(acc.batterySum / acc.total, 2) : null,
      batteryMin: acc.total > 0 ? round(acc.batteryMin, 2) : null,
      batteryMax: acc.total > 0 ? round(acc.batteryMax, 2) : null,
      motorAvg: acc.total > 0 ? Math.round(acc.motorSum / acc.total) : null,
      motorMin: acc.total > 0 ? Math.round(acc.motorMin) : null,
      motorMax: acc.total > 0 ? Math.round(acc.motorMax) : null,
      throttleAvg: acc.total > 0 ? Math.round(acc.throttleSum / acc.total) : null,
      throttleMin: acc.total > 0 ? Math.round(acc.throttleMin) : null,
      throttleMax: acc.total > 0 ? Math.round(acc.throttleMax) : null,
    }));

  return { granularity, points };
}

export function buildVersionMix(
  stats: DailyStat[],
  field: 'hwVersions' | 'fwVersions'
): VersionCount[] {
  const counts = new Map<string, number>();

  for (const stat of stats) {
    const map = stat[field] ?? {};
    for (const [version, count] of Object.entries(map)) {
      counts.set(version, (counts.get(version) ?? 0) + count);
    }
  }

  return Array.from(counts.entries())
    .map(([version, count]) => ({ version, count }))
    .sort((a, b) => b.count - a.count);
}

export function buildProductBreakdown(
  stats: DailyStat[],
  records: BoardTestRecord[]
): ProductStatRow[] {
  const map = new Map<string, { total: number; passed: number; failed: number }>();

  let hasStatsProducts = false;
  for (const stat of stats) {
    if (!stat.products) continue;
    for (const [productName, counts] of Object.entries(stat.products)) {
      if (!productName || counts.total <= 0) continue;
      hasStatsProducts = true;
      const prev = map.get(productName) ?? { total: 0, passed: 0, failed: 0 };
      map.set(productName, {
        total: prev.total + counts.total,
        passed: prev.passed + counts.passed,
        failed: prev.failed + counts.failed,
      });
    }
  }

  // Fallback to active-period test records when older daily stats lack the products map
  if (!hasStatsProducts) {
    for (const record of records) {
      const name = record.productName?.trim() || 'Standard Controller Board';
      const prev = map.get(name) ?? { total: 0, passed: 0, failed: 0 };
      map.set(name, {
        total: prev.total + 1,
        passed: prev.passed + (record.result === 'PASS' ? 1 : 0),
        failed: prev.failed + (record.result === 'FAIL' ? 1 : 0),
      });
    }
  }

  return Array.from(map.entries())
    .map(([productName, counts]) => ({
      productName,
      total: counts.total,
      passed: counts.passed,
      failed: counts.failed,
      passRate: counts.total > 0 ? round((counts.passed / counts.total) * 100, 1) : 0,
    }))
    // Maximum passed product on top!
    .sort((a, b) => {
      if (b.passed !== a.passed) return b.passed - a.passed;
      if (b.total !== a.total) return b.total - a.total;
      return a.productName.localeCompare(b.productName);
    });
}
