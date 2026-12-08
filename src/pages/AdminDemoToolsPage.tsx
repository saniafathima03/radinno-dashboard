import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Building2,
  CheckCircle2,
  Cpu,
  DatabaseZap,
  Loader2,
  Play,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { getFirebaseErrorMessage } from '@/lib/authErrors';
import { COMPANY_ID, COMPANY_NAME } from '@/lib/companyConfig';
import { formatDateTime } from '@/lib/dateUtils';
import {
  generateDemoData,
  simulateLiveTest,
  type DemoGenerationProgress,
  type DemoGenerationSummary,
} from '@/services/demoDataService';
import type { BoardTestRecord } from '@/types/domain';

export default function AdminDemoToolsPage() {
  const [outcomeMode, setOutcomeMode] = useState<'auto' | 'PASS' | 'FAIL'>('auto');

  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState<DemoGenerationProgress | null>(null);
  const [summary, setSummary] = useState<DemoGenerationSummary | null>(null);
  const [genError, setGenError] = useState<string | null>(null);

  const [simulating, setSimulating] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [lastSimulatedTest, setLastSimulatedTest] = useState<BoardTestRecord | null>(null);

  const handleGenerateDemoData = async () => {
    setGenerating(true);
    setGenError(null);
    setSummary(null);
    setProgress({ stage: 'Starting demo data generation...', completed: 0, total: 500 });
    try {
      const result = await generateDemoData((p) => setProgress(p));
      setSummary(result);
    } catch (err) {
      setGenError(getFirebaseErrorMessage(err, 'Failed to generate demo data.'));
    } finally {
      setGenerating(false);
    }
  };

  const handleSimulateLiveTest = async () => {
    setSimulating(true);
    setSimError(null);
    try {
      const created = await simulateLiveTest(outcomeMode);
      setLastSimulatedTest(created);
    } catch (err) {
      setSimError(getFirebaseErrorMessage(err, 'Failed to simulate live test.'));
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Demo Data Tools</h2>
        <p className="text-sm text-muted-foreground">
          Seed realistic 12-month manufacturing telemetry or stream single live end-of-line test events for {COMPANY_NAME}.
        </p>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-primary" />
            Target Organization
          </CardTitle>
          <CardDescription>All telemetry and test stations belong exclusively to {COMPANY_NAME}.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-secondary/40 px-3.5 py-2.5">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{COMPANY_NAME}</p>
              <p className="truncate font-mono text-xs text-muted-foreground">ID: {COMPANY_ID}</p>
            </div>
            <Badge variant="pass">Active Company</Badge>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Generate Demo Data Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DatabaseZap className="h-5 w-5 text-primary" />
              Bulk Dataset Seeder
            </CardTitle>
            <CardDescription>
              Generates 500 end-of-line tests over the last 12 months for {COMPANY_NAME} (~6% FAIL), 3 stations, 50 random products, multiple HW/FW versions, and matching daily stats documents.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {genError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{genError}</AlertDescription>
              </Alert>
            )}

            {generating && progress && (
              <div className="space-y-2 rounded-lg border border-border bg-secondary/40 p-3">
                <div className="flex items-center justify-between gap-2 text-xs font-medium">
                  <span className="truncate">{progress.stage}</span>
                  <span className="shrink-0 font-mono">
                    {Math.round((progress.completed / Math.max(1, progress.total)) * 100)}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-primary transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((progress.completed / Math.max(1, progress.total)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {summary && (
              <Alert variant="success">
                <CheckCircle2 className="h-4 w-4" />
                <AlertTitle>Demo dataset generated</AlertTitle>
                <AlertDescription className="mt-1 space-y-1">
                  <p>
                    Created <strong>{summary.testsCount}</strong> test records for{' '}
                    <strong>{summary.companyName}</strong> across{' '}
                    <strong>{summary.stationsCount}</strong> stations,{' '}
                    <strong>50</strong> random products, and{' '}
                    <strong>{summary.statsDocsCount}</strong> daily stats documents.
                  </p>
                  <p>
                    Pass/Fail split: <strong>{summary.passedCount} PASS</strong> /{' '}
                    <strong>{summary.failedCount} FAIL</strong> (
                    {((summary.failedCount / summary.testsCount) * 100).toFixed(1)}% fail rate).
                  </p>
                </AlertDescription>
              </Alert>
            )}

            <Button
              type="button"
              onClick={() => void handleGenerateDemoData()}
              disabled={generating || simulating}
              className="w-full sm:w-auto"
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating 500 tests...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate demo data
                </>
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Simulate Live Test Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              Live Test Simulator
            </CardTitle>
            <CardDescription>
              Appends one {COMPANY_NAME} test record with the current timestamp and atomically updates today&apos;s daily stats document via a Firestore transaction.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {simError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{simError}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5 max-w-xs">
              <Label htmlFor="sim-outcome">Outcome Mode</Label>
              <Select
                value={outcomeMode}
                onValueChange={(value) => setOutcomeMode(value as 'auto' | 'PASS' | 'FAIL')}
                disabled={simulating || generating}
              >
                <SelectTrigger id="sim-outcome">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">Realistic (~6% FAIL)</SelectItem>
                  <SelectItem value="PASS">Force PASS</SelectItem>
                  <SelectItem value="FAIL">Force FAIL</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Button
              type="button"
              onClick={() => void handleSimulateLiveTest()}
              disabled={simulating || generating}
              className="w-full sm:w-auto"
            >
              {simulating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Simulating test...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Simulate a live test
                </>
              )}
            </Button>

            {lastSimulatedTest && (
              <div className="rounded-lg border border-border bg-secondary/40 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Cpu className="h-4 w-4 text-muted-foreground" />
                    <span className="font-mono text-sm font-semibold">
                      {lastSimulatedTest.serialNumber}
                    </span>
                  </div>
                  <Badge variant={lastSimulatedTest.result === 'PASS' ? 'pass' : 'fail'}>
                    {lastSimulatedTest.result === 'PASS' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <XCircle className="h-3 w-3" />
                    )}
                    {lastSimulatedTest.result}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                  <div>
                    <span className="text-muted-foreground">Station:</span>{' '}
                    <span className="font-mono">{lastSimulatedTest.stationId}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Battery:</span>{' '}
                    <span className="font-medium">{lastSimulatedTest.batteryVoltage_V} V</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Motor:</span>{' '}
                    <span className="font-medium">{lastSimulatedTest.motorSpeed_rpm} RPM</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Throttle:</span>{' '}
                    <span className="font-medium">{lastSimulatedTest.throttleSpeed_rpm} RPM</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Brake:</span>{' '}
                    <span className="font-medium">{lastSimulatedTest.brake}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-muted-foreground">Display:</span>{' '}
                    <span>{lastSimulatedTest.displayCheck}</span>
                  </div>
                  <div className="col-span-2 text-muted-foreground">
                    Tested at {formatDateTime(lastSimulatedTest.testedAt.toDate())}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
