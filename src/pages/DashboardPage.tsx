import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, DatabaseZap, Radio, RefreshCw } from 'lucide-react';
import { DashboardCharts } from '@/components/dashboard/DashboardCharts';
import { KpiSummaryCards } from '@/components/dashboard/KpiSummaryCards';
import { PeriodFilterBar } from '@/components/dashboard/PeriodFilterBar';
import { ProductStatsSection } from '@/components/dashboard/ProductStatsSection';
import { TestRecordsTable } from '@/components/dashboard/TestRecordsTable';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCompany } from '@/contexts/CompanyContext';
import { getFirebaseErrorMessage } from '@/lib/authErrors';
import { exportTestRecordsToCsv } from '@/lib/csvExport';
import { formatDateKey, getPeriodRange } from '@/lib/dateUtils';
import { computeKpiSummary } from '@/lib/statsTransform';
import { subscribeStatsRange, subscribeTestsRange } from '@/services/dashboardService';
import type { BoardTestRecord, DailyStat, PeriodPreset } from '@/types/domain';

function getDefaultCustomStart(): string {
  const d = new Date();
  d.setDate(d.getDate() - 6);
  return formatDateKey(d);
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { activeCompanyId, activeCompanyName, setLiveConnected } = useCompany();

  const [preset, setPreset] = useState<PeriodPreset>('week');
  const [customStart, setCustomStart] = useState<string>(getDefaultCustomStart);
  const [customEnd, setCustomEnd] = useState<string>(() => formatDateKey(new Date()));

  const [stats, setStats] = useState<DailyStat[]>([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [records, setRecords] = useState<BoardTestRecord[]>([]);
  const [recordsTruncated, setRecordsTruncated] = useState(false);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [recordsError, setRecordsError] = useState<string | null>(null);

  const [retryNonce, setRetryNonce] = useState(0);

  const range = useMemo(
    () => getPeriodRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  useEffect(() => {
    setStatsLoading(true);
    setRecordsLoading(true);
    setStatsError(null);
    setRecordsError(null);

    let statsReady = false;
    let testsReady = false;

    const updateLiveState = () => {
      if (statsReady && testsReady) {
        setLiveConnected(true);
      }
    };

    const unsubStats = subscribeStatsRange(
      activeCompanyId,
      range.startKey,
      range.endKey,
      (nextStats) => {
        setStats(nextStats);
        setStatsLoading(false);
        statsReady = true;
        updateLiveState();
      },
      (err) => {
        setStatsError(getFirebaseErrorMessage(err, 'Unable to stream daily stats.'));
        setStatsLoading(false);
        setLiveConnected(false);
      }
    );

    const unsubTests = subscribeTestsRange(
      activeCompanyId,
      range.start,
      range.end,
      (nextRecords, truncated) => {
        setRecords(nextRecords);
        setRecordsTruncated(truncated);
        setRecordsLoading(false);
        testsReady = true;
        updateLiveState();
      },
      (err) => {
        setRecordsError(getFirebaseErrorMessage(err, 'Unable to stream test records.'));
        setRecordsLoading(false);
        setLiveConnected(false);
      }
    );

    return () => {
      unsubStats();
      unsubTests();
      setLiveConnected(false);
    };
  }, [activeCompanyId, range.end, range.endKey, range.start, range.startKey, retryNonce, setLiveConnected]);

  const kpiSummary = useMemo(() => computeKpiSummary(stats), [stats]);
  const combinedError = statsError || recordsError;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
              {activeCompanyName} — Verification Dashboard
            </h2>
            <Badge variant="pass" className="sm:hidden">
              <Radio className="h-3 w-3 animate-pulse" />
              Live
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            Real-time end-of-line controller board test verification and daily yield metrics.
          </p>
        </div>

        <Button asChild variant="outline" size="sm" className="self-start sm:self-auto">
          <Link to="/admin/demo">
            <DatabaseZap className="h-4 w-4" />
            Demo Tools
          </Link>
        </Button>
      </div>

      <PeriodFilterBar
        preset={preset}
        onPresetChange={setPreset}
        customStart={customStart}
        customEnd={customEnd}
        onCustomStartChange={setCustomStart}
        onCustomEndChange={setCustomEnd}
        startKey={range.startKey}
        endKey={range.endKey}
      />

      {combinedError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Real-time listener error</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{combinedError}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRetryNonce((n) => n + 1)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}

      <KpiSummaryCards summary={kpiSummary} loading={statsLoading} />

      <DashboardCharts
        stats={stats}
        startKey={range.startKey}
        endKey={range.endKey}
        loading={statsLoading}
      />

      <ProductStatsSection
        stats={stats}
        records={records}
        loading={statsLoading || recordsLoading}
      />

      <TestRecordsTable
        records={records}
        loading={recordsLoading}
        truncated={recordsTruncated}
        onSelectRecord={(record) =>
          navigate(
            `/admin/boards/${encodeURIComponent(record.serialNumber)}?testId=${encodeURIComponent(record.id)}`
          )
        }
        onExportCsv={(filteredRows) =>
          exportTestRecordsToCsv(
            filteredRows,
            `radinno-labs-tests-${range.startKey}-to-${range.endKey}`
          )
        }
      />
    </div>
  );
}
