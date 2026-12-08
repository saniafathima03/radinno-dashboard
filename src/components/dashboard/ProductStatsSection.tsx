import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Package } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { buildProductBreakdown } from '@/lib/statsTransform';
import type { BoardTestRecord, DailyStat } from '@/types/domain';

interface ProductStatsSectionProps {
  stats: DailyStat[];
  records: BoardTestRecord[];
  loading: boolean;
}

const PASS_COLOR = '#16a34a';
const FAIL_COLOR = '#dc2626';

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--card)',
  borderColor: 'var(--border)',
  borderRadius: '0.5rem',
  color: 'var(--card-foreground)',
  fontSize: '12px',
};

export function ProductStatsSection({ stats, records, loading }: ProductStatsSectionProps) {
  const productRows = useMemo(
    () => buildProductBreakdown(stats, records),
    [stats, records]
  );

  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    );
  }

  if (productRows.length === 0) {
    return null;
  }

  const chartHeight = Math.max(240, Math.min(440, productRows.length * 42 + 40));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Product Pass Graph (Maximum Passed Product on Top) */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <Award className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            Product-Wise Pass Ranking
          </CardTitle>
          <CardDescription>
            Sorted by total passed tests — highest passed product at the top
          </CardDescription>
        </CardHeader>
        <CardContent className="min-w-0">
          <div className="w-full min-w-0" style={{ height: chartHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={productRows}
                layout="vertical"
                margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="productName"
                  width={136}
                  tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(value: string) =>
                    value.length > 20 ? `${value.slice(0, 19)}…` : value
                  }
                />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="passed" name="Passed" stackId="prod" fill={PASS_COLOR} radius={[0, 0, 0, 0]} />
                <Bar dataKey="failed" name="Failed" stackId="prod" fill={FAIL_COLOR} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Product-Wise Statistical Breakdown */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2">
            <Package className="h-4 w-4 text-primary" />
            Product-Wise Statistics ({productRows.length})
          </CardTitle>
          <CardDescription>
            Tested, passed, failed, and pass rate per product in selected period
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
            {productRows.map((row, index) => (
              <div
                key={row.productName}
                className="rounded-lg border border-border bg-secondary/30 p-3 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">
                      {index + 1}
                    </span>
                    <span className="truncate text-sm font-semibold">{row.productName}</span>
                    {index === 0 && row.passed > 0 && (
                      <Badge variant="pass" className="text-[10px] px-1.5 py-0">
                        Top Passed
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {row.passRate.toFixed(1)}% pass rate
                  </span>
                </div>

                {/* Visual pass/fail ratio bar */}
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
                  {row.passed > 0 && (
                    <div
                      className="h-full bg-emerald-600 dark:bg-emerald-500"
                      style={{ width: `${(row.passed / Math.max(1, row.total)) * 100}%` }}
                    />
                  )}
                  {row.failed > 0 && (
                    <div
                      className="h-full bg-red-600 dark:bg-red-500"
                      style={{ width: `${(row.failed / Math.max(1, row.total)) * 100}%` }}
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    Total: <strong className="text-foreground tabular-nums">{row.total}</strong>
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-700 dark:text-emerald-400">
                      Passed: <strong className="tabular-nums">{row.passed}</strong>
                    </span>
                    <span className="text-red-700 dark:text-red-400">
                      Failed: <strong className="tabular-nums">{row.failed}</strong>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
