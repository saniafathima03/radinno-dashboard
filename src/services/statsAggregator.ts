import type { DailyStat, MetricAggregate, ProductStatBreakdown, TestResult } from '@/types/domain';

export interface StatUpdateInput {
  date: string;
  result: TestResult;
  batteryVoltage_V: number;
  motorSpeed_rpm: number;
  throttleSpeed_rpm: number;
  hwVersion: string;
  fwVersion: string;
  productName?: string;
}

function roundMetric(value: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function createEmptyMetric(): MetricAggregate {
  return { min: 0, max: 0, avg: 0, sum: 0 };
}

function updateMetricAggregate(
  current: MetricAggregate | undefined,
  nextValue: number,
  prevTotal: number,
  nextTotal: number
): MetricAggregate {
  if (prevTotal === 0 || !current) {
    return {
      min: roundMetric(nextValue),
      max: roundMetric(nextValue),
      avg: roundMetric(nextValue),
      sum: roundMetric(nextValue, 4),
    };
  }

  const existingSum =
    typeof current.sum === 'number' && Number.isFinite(current.sum)
      ? current.sum
      : current.avg * prevTotal;
  const nextSum = existingSum + nextValue;

  return {
    min: roundMetric(Math.min(current.min, nextValue)),
    max: roundMetric(Math.max(current.max, nextValue)),
    avg: roundMetric(nextSum / nextTotal),
    sum: roundMetric(nextSum, 4),
  };
}

export function createEmptyDailyStat(date: string): DailyStat {
  return {
    date,
    total: 0,
    passed: 0,
    failed: 0,
    batteryVoltage_V: createEmptyMetric(),
    motorSpeed_rpm: createEmptyMetric(),
    throttleSpeed_rpm: createEmptyMetric(),
    hwVersions: {},
    fwVersions: {},
    products: {},
  };
}

export function applyTestToDailyStat(
  existing: DailyStat | undefined,
  input: StatUpdateInput
): DailyStat {
  const base = existing ?? createEmptyDailyStat(input.date);
  const prevTotal = base.total;
  const nextTotal = prevTotal + 1;

  const nextProducts: Record<string, ProductStatBreakdown> = { ...(base.products ?? {}) };
  if (input.productName && input.productName.trim()) {
    const key = input.productName.trim();
    const prevProd = nextProducts[key] ?? { total: 0, passed: 0, failed: 0 };
    nextProducts[key] = {
      total: prevProd.total + 1,
      passed: prevProd.passed + (input.result === 'PASS' ? 1 : 0),
      failed: prevProd.failed + (input.result === 'FAIL' ? 1 : 0),
    };
  }

  return {
    date: input.date,
    total: nextTotal,
    passed: base.passed + (input.result === 'PASS' ? 1 : 0),
    failed: base.failed + (input.result === 'FAIL' ? 1 : 0),
    batteryVoltage_V: updateMetricAggregate(
      base.batteryVoltage_V,
      input.batteryVoltage_V,
      prevTotal,
      nextTotal
    ),
    motorSpeed_rpm: updateMetricAggregate(
      base.motorSpeed_rpm,
      input.motorSpeed_rpm,
      prevTotal,
      nextTotal
    ),
    throttleSpeed_rpm: updateMetricAggregate(
      base.throttleSpeed_rpm,
      input.throttleSpeed_rpm,
      prevTotal,
      nextTotal
    ),
    hwVersions: {
      ...base.hwVersions,
      [input.hwVersion]: (base.hwVersions?.[input.hwVersion] ?? 0) + 1,
    },
    fwVersions: {
      ...base.fwVersions,
      [input.fwVersion]: (base.fwVersions?.[input.fwVersion] ?? 0) + 1,
    },
    products: nextProducts,
  };
}
