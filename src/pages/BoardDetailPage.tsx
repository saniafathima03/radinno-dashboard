import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  BatteryCharging,
  CheckCircle2,
  CircuitBoard,
  Clock,
  Cpu,
  Download,
  Gauge,
  History,
  MonitorCheck,
  OctagonAlert,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useCompany } from '@/contexts/CompanyContext';
import { getFirebaseErrorMessage } from '@/lib/authErrors';
import { exportTestRecordsToCsv } from '@/lib/csvExport';
import { formatTimestamp } from '@/lib/dateUtils';
import { cn } from '@/lib/utils';
import { getStationsForCompany } from '@/services/companyService';
import { subscribeBoardHistory } from '@/services/dashboardService';
import type { BoardTestRecord, Station } from '@/types/domain';

export default function BoardDetailPage() {
  const { serialNumber: rawSerial } = useParams<{ serialNumber: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const serialNumber = (() => {
    if (!rawSerial) return '';
    try {
      return decodeURIComponent(rawSerial);
    } catch {
      return rawSerial;
    }
  })();
  const selectedTestId = searchParams.get('testId') ?? '';

  const { activeCompanyId, activeCompanyName, setLiveConnected } = useCompany();

  const [history, setHistory] = useState<BoardTestRecord[]>([]);
  const [stationsById, setStationsById] = useState<Record<string, Station>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (!activeCompanyId) {
      setStationsById({});
      return;
    }

    let cancelled = false;
    getStationsForCompany(activeCompanyId)
      .then((list) => {
        if (cancelled) return;
        const map: Record<string, Station> = {};
        for (const s of list) {
          map[s.id] = s;
        }
        setStationsById(map);
      })
      .catch(() => {
        if (!cancelled) setStationsById({});
      });

    return () => {
      cancelled = true;
    };
  }, [activeCompanyId]);

  useEffect(() => {
    if (!activeCompanyId || !serialNumber) {
      setHistory([]);
      setLoading(false);
      setLiveConnected(false);
      return;
    }

    setLoading(true);
    setError(null);

    const unsub = subscribeBoardHistory(
      activeCompanyId,
      serialNumber,
      (records) => {
        setHistory(records);
        setLoading(false);
        setLiveConnected(true);
      },
      (err) => {
        setError(getFirebaseErrorMessage(err, 'Unable to load board test history.'));
        setLoading(false);
        setLiveConnected(false);
      }
    );

    return () => {
      unsub();
      setLiveConnected(false);
    };
  }, [activeCompanyId, serialNumber, retryNonce, setLiveConnected]);

  const activeRecord = useMemo(() => {
    if (history.length === 0) return null;
    if (selectedTestId) {
      const matched = history.find((item) => item.id === selectedTestId);
      if (matched) return matched;
    }
    return history[0];
  }, [history, selectedTestId]);

  const handleSelectHistoryItem = (record: BoardTestRecord) => {
    setSearchParams({ testId: record.id }, { replace: true });
  };

  const stationLabel = (stationId: string) => {
    const station = stationsById[stationId];
    return station ? `${station.name} (${stationId})` : stationId || '—';
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link to="/admin/dashboard">
              <ArrowLeft className="h-4 w-4" />
              Back to Dashboard
            </Link>
          </Button>
          <div className="min-w-0">
            <h2 className="truncate font-mono text-lg font-semibold sm:text-2xl">
              {serialNumber || 'Unknown Board'}
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              {activeCompanyName || activeCompanyId} • End-of-line board telemetry &amp; history
            </p>
          </div>
        </div>

        {history.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start sm:self-auto"
            onClick={() => exportTestRecordsToCsv(history, `board-${serialNumber}-history`)}
          >
            <Download className="h-4 w-4" />
            Export History CSV
          </Button>
        )}
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error loading board details</AlertTitle>
          <AlertDescription className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span>{error}</span>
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

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton key={idx} className="h-24 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : !activeRecord ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <CircuitBoard className="h-10 w-10 text-muted-foreground/60" />
            <h3 className="mt-3 text-base font-semibold">Board record not found</h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              No end-of-line test results matched serial number{' '}
              <span className="font-mono">{serialNumber}</span> under this company.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link to="/admin/dashboard">Return to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Selected Test Overview Banner */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="font-mono text-lg">{activeRecord.serialNumber}</CardTitle>
                  <Badge variant={activeRecord.result === 'PASS' ? 'pass' : 'fail'}>
                    {activeRecord.result === 'PASS' ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5" />
                    )}
                    {activeRecord.result}
                  </Badge>
                  <Badge variant="outline">{activeRecord.boardStatus}</Badge>
                </div>
                <CardDescription>
                  QR: <span className="font-mono">{activeRecord.qrCode}</span> • Tested{' '}
                  {formatTimestamp(activeRecord.testedAt)}
                </CardDescription>
              </div>
              <div className="text-xs text-muted-foreground">
                Test Run ID: <span className="font-mono">{activeRecord.id}</span>
              </div>
            </CardHeader>
          </Card>

          {/* Telemetry Measurement Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription>Battery Voltage</CardDescription>
                <BatteryCharging className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-bold tabular-nums">
                  {activeRecord.batteryVoltage_V.toFixed(2)} V
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription>Motor Speed</CardDescription>
                <Gauge className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-bold tabular-nums">
                  {activeRecord.motorSpeed_rpm.toLocaleString()} RPM
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription>Throttle Speed</CardDescription>
                <Gauge className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-bold tabular-nums">
                  {activeRecord.throttleSpeed_rpm.toLocaleString()} RPM
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription>Brake Sensor</CardDescription>
                <OctagonAlert className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <p className="font-mono text-xl font-bold tabular-nums">
                  {activeRecord.brake.toFixed(1)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription>Display Check</CardDescription>
                <MonitorCheck className="h-4 w-4 text-primary" />
              </CardHeader>
              <CardContent>
                <p className="text-sm font-semibold leading-snug">
                  {activeRecord.displayCheck || '—'}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            {/* Full Metadata Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Cpu className="h-4 w-4 text-primary" />
                  Board &amp; Station Metadata
                </CardTitle>
                <CardDescription>Complete attributes recorded for this test run</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-3 border-b border-border pb-2">
                  <span className="text-muted-foreground">Serial Number</span>
                  <span className="font-mono font-medium text-right">{activeRecord.serialNumber}</span>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2">
                  <span className="text-muted-foreground">QR Code</span>
                  <span className="font-mono font-medium text-right">{activeRecord.qrCode}</span>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2">
                  <span className="text-muted-foreground">Hardware Version</span>
                  <span className="font-mono font-medium text-right">{activeRecord.hwVersion}</span>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2">
                  <span className="text-muted-foreground">Firmware Version</span>
                  <span className="font-mono font-medium text-right">{activeRecord.fwVersion}</span>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2">
                  <span className="text-muted-foreground">Board Status</span>
                  <span className="font-medium text-right">{activeRecord.boardStatus}</span>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2">
                  <span className="text-muted-foreground">Test Station</span>
                  <span className="font-mono text-right">{stationLabel(activeRecord.stationId)}</span>
                </div>
                <div className="flex justify-between gap-3 border-b border-border pb-2">
                  <span className="text-muted-foreground">Company</span>
                  <span className="font-medium text-right">{activeCompanyName}</span>
                </div>
                {activeRecord.enteredByName && (
                  <div className="flex justify-between gap-3 border-b border-border pb-2">
                    <span className="text-muted-foreground">Entered By</span>
                    <span className="font-medium text-right">{activeRecord.enteredByName}</span>
                  </div>
                )}
                {activeRecord.comment && (
                  <div className="space-y-1 border-b border-border pb-2">
                    <span className="text-muted-foreground">Review Comment</span>
                    <p className="rounded-md bg-secondary/40 p-2 text-foreground whitespace-pre-wrap">
                      {activeRecord.comment}
                    </p>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Tested At</span>
                  <span className="text-right">{formatTimestamp(activeRecord.testedAt)}</span>
                </div>
              </CardContent>
            </Card>

            {/* Board Test History */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <History className="h-4 w-4 text-primary" />
                  Board Test History ({history.length})
                </CardTitle>
                <CardDescription>
                  Click any historical run to inspect its full telemetry values
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {history.map((item) => {
                  const isSelected = item.id === activeRecord.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectHistoryItem(item)}
                      className={cn(
                        'w-full rounded-lg border p-3 text-left transition-colors',
                        isSelected
                          ? 'border-primary bg-accent/60'
                          : 'border-border bg-card hover:bg-secondary/50'
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-xs font-medium">
                            {formatTimestamp(item.testedAt)}
                          </span>
                          <Badge variant="outline" className="text-[10px]">
                            {item.boardStatus}
                          </Badge>
                        </div>
                        <Badge variant={item.result === 'PASS' ? 'pass' : 'fail'}>
                          {item.result === 'PASS' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {item.result}
                        </Badge>
                      </div>

                      <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted-foreground sm:grid-cols-4">
                        <div>
                          HW/FW:{' '}
                          <span className="font-mono text-foreground">
                            {item.hwVersion} / {item.fwVersion}
                          </span>
                        </div>
                        <div>
                          Volt:{' '}
                          <span className="font-mono text-foreground">
                            {item.batteryVoltage_V.toFixed(2)} V
                          </span>
                        </div>
                        <div>
                          Motor:{' '}
                          <span className="font-mono text-foreground">
                            {item.motorSpeed_rpm} RPM
                          </span>
                        </div>
                        <div>
                          Brake:{' '}
                          <span className="font-mono text-foreground">{item.brake.toFixed(1)}</span>
                        </div>
                      </div>
                      {item.comment && (
                        <p className="mt-2 rounded-md bg-secondary/40 px-2.5 py-1.5 text-xs text-foreground whitespace-pre-wrap">
                          <span className="font-medium text-muted-foreground">Comment: </span>
                          {item.comment}
                        </p>
                      )}
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
