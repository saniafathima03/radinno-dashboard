import { CheckCircle2, CircuitBoard, Percent, XCircle } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import type { KpiSummary } from '@/lib/statsTransform';

interface KpiSummaryCardsProps {
  summary: KpiSummary;
  loading: boolean;
}

export function KpiSummaryCards({ summary, loading }: KpiSummaryCardsProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <Skeleton key={idx} className="h-28 rounded-xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardDescription>Boards Tested</CardDescription>
          <CircuitBoard className="h-4 w-4 text-primary" />
        </CardHeader>
        <CardContent>
          <CardTitle className="text-2xl font-bold tabular-nums">
            {summary.total.toLocaleString()}
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">Aggregated from daily stats</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardDescription>Passed</CardDescription>
          <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
        </CardHeader>
        <CardContent>
          <CardTitle className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {summary.passed.toLocaleString()}
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">Met all EOL test thresholds</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardDescription>Failed</CardDescription>
          <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
        </CardHeader>
        <CardContent>
          <CardTitle className="text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
            {summary.failed.toLocaleString()}
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">Flagged for inspection / rework</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardDescription>Pass Rate</CardDescription>
          <Percent className="h-4 w-4 text-primary" />
        </CardHeader>
        <CardContent>
          <CardTitle className="text-2xl font-bold tabular-nums">
            {summary.passRate === null ? '—' : `${summary.passRate.toFixed(1)}%`}
          </CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">
            {summary.total > 0
              ? `${summary.passed.toLocaleString()} of ${summary.total.toLocaleString()} boards`
              : 'No tests in selected period'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
