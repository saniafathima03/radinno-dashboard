import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Loader2,
  MessageSquare,
  Package,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { getFirebaseErrorMessage } from '@/lib/authErrors';
import { COMPANY_ID, COMPANY_NAME } from '@/lib/companyConfig';
import { formatTimestamp } from '@/lib/dateUtils';
import { cn } from '@/lib/utils';
import { getStationsForCompany } from '@/services/companyService';
import { subscribeUserSubmittedTests } from '@/services/entryService';
import { submitProductReview, subscribeProductById } from '@/services/productService';
import type { BoardStatus, BoardTestRecord, Product, Station, TestResult } from '@/types/domain';

const DISPLAY_OPTIONS = [
  'OK - OLED & LEDs',
  'OK - All Segments Verified',
  'OK - Backlight & Contrast Pass',
  'FAIL - Display I2C Timeout',
  'FAIL - Dead Pixel Row',
  'FAIL - Dim Backlight Rail',
] as const;

export default function UserProductReviewPage() {
  const { productId: rawId } = useParams<{ productId: string }>();
  const productId = (() => {
    if (!rawId) return '';
    try {
      return decodeURIComponent(rawId);
    } catch {
      return rawId;
    }
  })();
  const { firebaseUser, profile } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [stations, setStations] = useState<Station[]>([]);
  const [stationId, setStationId] = useState('radinno-station-1');

  // Inspection fields (pre-populated from product or sensible defaults so operators can just pick PASS/FAIL & Submit)
  const [hwVersion, setHwVersion] = useState('HW-v3.0');
  const [fwVersion, setFwVersion] = useState('FW-1.6.1');
  const [boardStatus, setBoardStatus] = useState<BoardStatus>('Production');
  const [batteryVoltage, setBatteryVoltage] = useState('48.5');
  const [motorSpeed, setMotorSpeed] = useState('3120');
  const [throttleSpeed, setThrottleSpeed] = useState('2950');
  const [brake, setBrake] = useState('98.0');
  const [displayCheck, setDisplayCheck] = useState<string>('OK - OLED & LEDs');
  const [comment, setComment] = useState('');
  const [result, setResult] = useState<TestResult>('PASS');
  const [showMeasurements, setShowMeasurements] = useState(false);
  const [myProductReviews, setMyProductReviews] = useState<BoardTestRecord[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedResult, setSubmittedResult] = useState<TestResult | null>(null);

  useEffect(() => {
    setSubmittedResult(null);
    setSubmitError(null);
    setComment('');

    if (!productId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    const unsub = subscribeProductById(
      productId,
      (docData) => {
        setProduct(docData);
        if (docData) {
          if (docData.hwVersion) setHwVersion(docData.hwVersion);
          if (docData.fwVersion) setFwVersion(docData.fwVersion);
          if (docData.boardStatus) setBoardStatus(docData.boardStatus);
        }
        setLoading(false);
      },
      (err) => {
        setError(getFirebaseErrorMessage(err, 'Unable to load product details.'));
        setLoading(false);
      }
    );
    return unsub;
  }, [productId]);

  useEffect(() => {
    let cancelled = false;
    getStationsForCompany(COMPANY_ID)
      .then((list) => {
        if (cancelled) return;
        const active = list.filter((s) => s.status === 'active');
        setStations(active);
        if (active.length > 0) {
          setStationId((prev) => (active.some((s) => s.id === prev) ? prev : active[0].id));
        }
      })
      .catch(() => {
        // Fallback to default station ID
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!firebaseUser || !productId) {
      setMyProductReviews([]);
      return;
    }

    const unsub = subscribeUserSubmittedTests(
      firebaseUser.uid,
      (records) => {
        setMyProductReviews(
          records.filter((r) => r.productId === productId || r.serialNumber === product?.serialNumber)
        );
      },
      () => {
        // Ignore non-blocking history error
      }
    );
    return unsub;
  }, [firebaseUser, product?.serialNumber, productId]);

  const handleSelectResult = (next: TestResult) => {
    setResult(next);
    if (next === 'FAIL' && displayCheck.startsWith('OK')) {
      setDisplayCheck('FAIL - Display I2C Timeout');
    } else if (next === 'PASS' && displayCheck.startsWith('FAIL')) {
      setDisplayCheck('OK - OLED & LEDs');
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);

    if (!product || !firebaseUser || !profile) {
      setSubmitError('Product or operator session is not ready.');
      return;
    }

    const parsedBattery = Number(batteryVoltage);
    const parsedMotor = Number(motorSpeed);
    const parsedThrottle = Number(throttleSpeed);
    const parsedBrake = Number(brake);

    if (
      !Number.isFinite(parsedBattery) ||
      !Number.isFinite(parsedMotor) ||
      !Number.isFinite(parsedThrottle) ||
      !Number.isFinite(parsedBrake)
    ) {
      setSubmitError('Telemetry measurements must be valid numbers.');
      return;
    }

    setSubmitting(true);
    try {
      await submitProductReview({
        product,
        result,
        stationId,
        hwVersion,
        fwVersion,
        boardStatus,
        batteryVoltage_V: parsedBattery,
        motorSpeed_rpm: Math.round(parsedMotor),
        throttleSpeed_rpm: Math.round(parsedThrottle),
        brake: parsedBrake,
        displayCheck,
        comment,
        enteredByUid: firebaseUser.uid,
        enteredByName: profile.name || profile.username || 'Operator',
      });
      setSubmittedResult(result);
      setComment('');
    } catch (err) {
      setSubmitError(getFirebaseErrorMessage(err, 'Failed to submit product review.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button asChild variant="outline" size="sm">
          <Link to="/review">
            <ArrowLeft className="h-4 w-4" />
            Back to Review List
          </Link>
        </Button>
        <Button asChild variant="ghost" size="sm">
          <Link to="/">Operator Dashboard</Link>
        </Button>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error loading product</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      ) : !product ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Package className="h-10 w-10 text-muted-foreground/60" />
            <h2 className="mt-3 text-base font-semibold">Product not found</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              This product may have been removed by an administrator.
            </p>
            <Button asChild variant="outline" size="sm" className="mt-4">
              <Link to="/review">Return to Review Products</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Product Metadata Card */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <CardTitle className="text-lg">{product.productName}</CardTitle>
                  <CardDescription className="font-mono">{product.serialNumber}</CardDescription>
                </div>
                {product.reviewStatus === 'PASS' ? (
                  <Badge variant="pass">
                    <CheckCircle2 className="h-3 w-3" />
                    PASS
                  </Badge>
                ) : product.reviewStatus === 'FAIL' ? (
                  <Badge variant="fail">
                    <XCircle className="h-3 w-3" />
                    FAIL
                  </Badge>
                ) : (
                  <Badge variant="secondary">Not Reviewed</Badge>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <span className="text-muted-foreground">Company</span>
                <span className="font-medium">{COMPANY_NAME}</span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <span className="text-muted-foreground">Serial Number</span>
                <span className="font-mono font-medium">{product.serialNumber}</span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <span className="text-muted-foreground">QR / Barcode</span>
                <span className="font-mono">{product.qrCode || '—'}</span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <span className="text-muted-foreground">Batch Number</span>
                <span className="font-mono">{product.batchNumber || '—'}</span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <span className="text-muted-foreground">HW / FW</span>
                <span className="font-mono">
                  {product.hwVersion || '—'} / {product.fwVersion || '—'}
                </span>
              </div>
              <div className="flex justify-between gap-2 border-b border-border pb-2">
                <span className="text-muted-foreground">Notes</span>
                <span className="text-right">{product.notes || '—'}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted-foreground">Users Reviewed</span>
                <span className="font-medium text-right">
                  {product.reviewedUserCount} {product.reviewedUserCount === 1 ? 'user' : 'users'}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Review Decision & Telemetry Form */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-primary" />
                Submit Review &amp; Test Result
              </CardTitle>
              <CardDescription>
                Choose <strong>PASS</strong> or <strong>FAIL</strong> (and optionally adjust measurements), then click <strong>Submit Review</strong>. The Admin Dashboard and Products panel update live.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {submitError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertDescription>{submitError}</AlertDescription>
                  </Alert>
                )}

                {submittedResult && (
                  <Alert variant="success">
                    <CheckCircle2 className="h-4 w-4" />
                    <AlertTitle>Review submitted ({submittedResult})</AlertTitle>
                    <AlertDescription className="flex flex-wrap items-center gap-3 pt-1">
                      <span>
                        {product.productName} ({product.serialNumber}) has been marked{' '}
                        <strong>{submittedResult}</strong> and synced to the Admin Dashboard.
                      </span>
                      <Button asChild size="sm" variant="outline">
                        <Link to="/review">Review Next Product</Link>
                      </Button>
                    </AlertDescription>
                  </Alert>
                )}

                {/* Prominent PASS / FAIL Decision */}
                <div className="space-y-1.5">
                  <Label>Review Decision</Label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSelectResult('PASS')}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-lg border p-3.5 text-sm font-semibold transition-colors',
                        result === 'PASS'
                          ? 'border-emerald-600 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                          : 'border-border bg-card text-muted-foreground hover:bg-secondary'
                      )}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      PASS
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSelectResult('FAIL')}
                      className={cn(
                        'flex items-center justify-center gap-2 rounded-lg border p-3.5 text-sm font-semibold transition-colors',
                        result === 'FAIL'
                          ? 'border-red-600 bg-red-500/15 text-red-700 dark:text-red-400'
                          : 'border-border bg-card text-muted-foreground hover:bg-secondary'
                      )}
                    >
                      <XCircle className="h-4 w-4" />
                      FAIL
                    </button>
                  </div>
                </div>

                {/* Review Feedback / Comments */}
                <div className="space-y-1.5">
                  <Label htmlFor="rev-comment" className="flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5 text-muted-foreground" />
                    Review Feedback / Comments (optional)
                  </Label>
                  <textarea
                    id="rev-comment"
                    rows={3}
                    placeholder="Describe what happened during inspection, any observations, issues noticed, or notes about this product..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    disabled={submitting}
                    className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                  />
                </div>

                {/* Collapsible Station & Telemetry Measurements */}
                <div className="rounded-lg border border-border bg-secondary/30 p-3">
                  <button
                    type="button"
                    onClick={() => setShowMeasurements((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2 text-left text-xs font-medium"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <span className="truncate">
                        Station &amp; Telemetry Measurements (Optional) — {hwVersion} / {fwVersion} • {batteryVoltage}V • {motorSpeed} RPM
                      </span>
                    </span>
                    {showMeasurements ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                  </button>

                  {showMeasurements && (
                    <div className="mt-4 space-y-4 border-t border-border pt-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="rev-station">Test Station</Label>
                          {stations.length > 0 ? (
                            <Select value={stationId} onValueChange={setStationId} disabled={submitting}>
                              <SelectTrigger id="rev-station">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {stations.map((s) => (
                                  <SelectItem key={s.id} value={s.id}>
                                    {s.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          ) : (
                            <Input
                              id="rev-station"
                              value={stationId}
                              onChange={(e) => setStationId(e.target.value)}
                              disabled={submitting}
                            />
                          )}
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="rev-status">Board Status</Label>
                          <Select
                            value={boardStatus}
                            onValueChange={(v) => setBoardStatus(v as BoardStatus)}
                            disabled={submitting}
                          >
                            <SelectTrigger id="rev-status">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="Production">Production</SelectItem>
                              <SelectItem value="Prototype">Prototype</SelectItem>
                              <SelectItem value="Rework">Rework</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="rev-hw">HW Version</Label>
                          <Input
                            id="rev-hw"
                            value={hwVersion}
                            onChange={(e) => setHwVersion(e.target.value)}
                            disabled={submitting}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="rev-fw">FW Version</Label>
                          <Input
                            id="rev-fw"
                            value={fwVersion}
                            onChange={(e) => setFwVersion(e.target.value)}
                            disabled={submitting}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div className="space-y-1.5">
                          <Label htmlFor="rev-battery">Battery (V)</Label>
                          <Input
                            id="rev-battery"
                            type="number"
                            step="0.01"
                            value={batteryVoltage}
                            onChange={(e) => setBatteryVoltage(e.target.value)}
                            disabled={submitting}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="rev-motor">Motor (RPM)</Label>
                          <Input
                            id="rev-motor"
                            type="number"
                            step="1"
                            value={motorSpeed}
                            onChange={(e) => setMotorSpeed(e.target.value)}
                            disabled={submitting}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="rev-throttle">Throttle (RPM)</Label>
                          <Input
                            id="rev-throttle"
                            type="number"
                            step="1"
                            value={throttleSpeed}
                            onChange={(e) => setThrottleSpeed(e.target.value)}
                            disabled={submitting}
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="rev-brake">Brake</Label>
                          <Input
                            id="rev-brake"
                            type="number"
                            step="0.1"
                            value={brake}
                            onChange={(e) => setBrake(e.target.value)}
                            disabled={submitting}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="rev-display">Display Check</Label>
                        <Select value={displayCheck} onValueChange={setDisplayCheck} disabled={submitting}>
                          <SelectTrigger id="rev-display">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {DISPLAY_OPTIONS.map((opt) => (
                              <SelectItem key={opt} value={opt}>
                                {opt}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  )}
                </div>

                <Button type="submit" className="w-full sm:w-auto" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Submitting review...
                    </>
                  ) : (
                    <>
                      <ClipboardCheck className="h-4 w-4" />
                      Submit Review ({result})
                    </>
                  )}
                </Button>
              </form>

              {myProductReviews.length > 0 && (
                <div className="mt-6 space-y-2.5 border-t border-border pt-4">
                  <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                    <MessageSquare className="h-4 w-4 text-primary" />
                    Your Previous Reviews &amp; Comments ({myProductReviews.length})
                  </h3>
                  <div className="space-y-2">
                    {myProductReviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-lg border border-border bg-secondary/30 p-3 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            {formatTimestamp(rev.testedAt)}
                          </span>
                          <Badge variant={rev.result === 'PASS' ? 'pass' : 'fail'}>
                            {rev.result}
                          </Badge>
                        </div>
                        {rev.comment ? (
                          <p className="text-foreground whitespace-pre-wrap">{rev.comment}</p>
                        ) : (
                          <p className="italic text-muted-foreground">No comment entered.</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
