import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  buildTimeSeriesFromStats,
  buildVersionMix,
  computeKpiSummary,
  type ChartGranularity,
} from '@/lib/statsTransform';
import type { DailyStat } from '@/types/domain';

interface DashboardChartsProps {
  stats: DailyStat[];
  startKey: string;
  endKey: string;
  loading: boolean;
}

const PASS_COLOR = '#16a34a';
const FAIL_COLOR = '#dc2626';
const PRIMARY_COLOR = '#2563eb';
const SECONDARY_LINE_COLOR = '#0ea5e9';
const MIN_LINE_COLOR = '#94a3b8';

const GRANULARITY_LABEL: Record<ChartGranularity, string> = {
  day: 'Day',
  week: 'Week',
  month: 'Month',
};

const TOOLTIP_STYLE = {
  backgroundColor: 'var(--card)',
  borderColor: 'var(--border)',
  borderRadius: '0.5rem',
  color: 'var(--card-foreground)',
  fontSize: '12px',
};

export function DashboardCharts({ stats, startKey, endKey, loading }: DashboardChartsProps) {
  const kpi = useMemo(() => computeKpiSummary(stats), [stats]);
  const { granularity, points } = useMemo(
    () => buildTimeSeriesFromStats(stats, startKey, endKey),
    [stats, startKey, endKey]
  );
  const hwMix = useMemo(() => buildVersionMix(stats, 'hwVersions'), [stats]);
  const fwMix = useMemo(() => buildVersionMix(stats, 'fwVersions'), [stats]);

  const splitData = useMemo(
    () =>
      [
        { name: 'PASS', value: kpi.passed, color: PASS_COLOR },
        { name: 'FAIL', value: kpi.failed, color: FAIL_COLOR },
      ].filter((d) => d.value > 0),
    [kpi.failed, kpi.passed]
  );

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Skeleton className="h-72 rounded-xl lg:col-span-2" />
          <Skeleton className="h-72 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (kpi.total === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <p className="text-sm font-medium">No chart telemetry for this date range</p>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            Adjust the period filter above (for example, switch to Month or Year) or simulate a live test from Admin Demo Tools.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Row 1: Throughput Bar + Pass/Fail Donut */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle>Boards Tested per {GRANULARITY_LABEL[granularity]}</CardTitle>
            <CardDescription>Passed vs. failed volume across the selected period</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={points} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="passed" name="Passed" stackId="tests" fill={PASS_COLOR} radius={[0, 0, 0, 0]} />
                  <Bar dataKey="failed" name="Failed" stackId="tests" fill={FAIL_COLOR} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Pass / Fail Split</CardTitle>
            <CardDescription>Overall yield ratio for selected period</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="h-64 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={splitData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="48%"
                    innerRadius={55}
                    outerRadius={82}
                    paddingAngle={splitData.length > 1 ? 3 : 0}
                  >
                    {splitData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: HW & FW Version Mix */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Hardware Version Mix</CardTitle>
            <CardDescription>Distribution across HW revisions</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hwMix} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="version"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="count" name="Boards" fill={PRIMARY_COLOR} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Firmware Version Mix</CardTitle>
            <CardDescription>Distribution across FW releases</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fwMix} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="version"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="count" name="Boards" fill={SECONDARY_LINE_COLOR} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 3: Telemetry Line Charts (Battery Voltage, Motor Speed, Throttle Speed) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Battery Voltage (V)</CardTitle>
            <CardDescription>Min / Avg / Max bus voltage</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line
                    type="monotone"
                    dataKey="batteryMax"
                    name="Max (V)"
                    stroke={SECONDARY_LINE_COLOR}
                    strokeWidth={1.5}
                    dot={false}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="batteryAvg"
                    name="Avg (V)"
                    stroke={PRIMARY_COLOR}
                    strokeWidth={2.5}
                    dot={{ r: 2.5 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="batteryMin"
                    name="Min (V)"
                    stroke={MIN_LINE_COLOR}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Motor Speed (RPM)</CardTitle>
            <CardDescription>Min / Avg / Max unloaded RPM</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line
                    type="monotone"
                    dataKey="motorMax"
                    name="Max (RPM)"
                    stroke={SECONDARY_LINE_COLOR}
                    strokeWidth={1.5}
                    dot={false}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="motorAvg"
                    name="Avg (RPM)"
                    stroke={PASS_COLOR}
                    strokeWidth={2.5}
                    dot={{ r: 2.5 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="motorMin"
                    name="Min (RPM)"
                    stroke={MIN_LINE_COLOR}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle>Throttle Speed (RPM)</CardTitle>
            <CardDescription>Min / Avg / Max throttle response</CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <div className="h-56 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={points} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Line
                    type="monotone"
                    dataKey="throttleMax"
                    name="Max (RPM)"
                    stroke={SECONDARY_LINE_COLOR}
                    strokeWidth={1.5}
                    dot={false}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="throttleAvg"
                    name="Avg (RPM)"
                    stroke="#8b5cf6"
                    strokeWidth={2.5}
                    dot={{ r: 2.5 }}
                    connectNulls
                  />
                  <Line
                    type="monotone"
                    dataKey="throttleMin"
                    name="Min (RPM)"
                    stroke={MIN_LINE_COLOR}
                    strokeWidth={1.5}
                    strokeDasharray="4 4"
                    dot={false}
                    connectNulls
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
