import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Package,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/contexts/AuthContext';
import { getFirebaseErrorMessage } from '@/lib/authErrors';
import { COMPANY_NAME } from '@/lib/companyConfig';
import { formatDateTime } from '@/lib/dateUtils';
import { subscribeUserSubmittedTests } from '@/services/entryService';
import { subscribeProducts } from '@/services/productService';
import type { BoardTestRecord, Product } from '@/types/domain';

export default function UserDashboardPage() {
  const { firebaseUser, profile } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [myTests, setMyTests] = useState<BoardTestRecord[]>([]);
  const [testsLoading, setTestsLoading] = useState(true);
  const [testsError, setTestsError] = useState<string | null>(null);

  useEffect(() => {
    setProductsLoading(true);
    setProductsError(null);
    const unsub = subscribeProducts(
      (list) => {
        setProducts(list);
        setProductsLoading(false);
      },
      (err) => {
        setProductsError(getFirebaseErrorMessage(err, 'Unable to load listed products.'));
        setProductsLoading(false);
      }
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!firebaseUser) {
      setMyTests([]);
      setTestsLoading(false);
      return;
    }

    setTestsLoading(true);
    setTestsError(null);
    const unsub = subscribeUserSubmittedTests(
      firebaseUser.uid,
      (records) => {
        setMyTests(records);
        setTestsLoading(false);
      },
      (err) => {
        setTestsError(getFirebaseErrorMessage(err, 'Unable to load your review history.'));
        setTestsLoading(false);
      }
    );
    return unsub;
  }, [firebaseUser]);

  const stats = useMemo(() => {
    let passed = 0;
    let failed = 0;
    const reviewedProductIds = new Set<string>();
    for (const t of myTests) {
      if (t.result === 'PASS') passed += 1;
      else failed += 1;
      if (t.productId) reviewedProductIds.add(t.productId);
    }
    const uid = firebaseUser?.uid ?? '';
    const notReviewedByMe = products.filter(
      (p) => !reviewedProductIds.has(p.id) && !(uid && p.reviewedByUids.includes(uid))
    );
    return {
      totalListed: products.length,
      pendingCount: notReviewedByMe.length,
      reviewedByYou: myTests.length,
      passed,
      failed,
      pendingPreview: notReviewedByMe.slice(0, 6),
    };
  }, [firebaseUser?.uid, myTests, products]);

  const loading = productsLoading || testsLoading;
  const combinedError = productsError || testsError;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            Welcome, {profile?.name || profile?.username || 'Operator'}
          </h1>
          <p className="text-sm text-muted-foreground">
            {COMPANY_NAME} product review summary and test progress.
          </p>
        </div>

        <Button asChild size="sm">
          <Link to="/review">
            <ClipboardList className="h-4 w-4" />
            Review Products ({stats.pendingCount} pending)
          </Link>
        </Button>
      </div>

      {combinedError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Unable to load operator summary</AlertTitle>
          <AlertDescription>{combinedError}</AlertDescription>
        </Alert>
      )}

      {/* KPI Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription>Products Listed</CardDescription>
              <Package className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <CardTitle className="text-2xl font-bold tabular-nums">
                {stats.totalListed}
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                {stats.pendingCount} awaiting review
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription>Reviewed by You</CardDescription>
              <ClipboardCheck className="h-4 w-4 text-primary" />
            </CardHeader>
            <CardContent>
              <CardTitle className="text-2xl font-bold tabular-nums">
                {stats.reviewedByYou}
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                Total board inspections submitted
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription>Tests Passed</CardDescription>
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            </CardHeader>
            <CardContent>
              <CardTitle className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                {stats.passed}
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Marked PASS by you</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardDescription>Tests Failed</CardDescription>
              <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
            </CardHeader>
            <CardContent>
              <CardTitle className="text-2xl font-bold tabular-nums text-red-600 dark:text-red-400">
                {stats.failed}
              </CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">Marked FAIL by you</p>
            </CardContent>
          </Card>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pending Products Queue */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                Products Ready for Review
              </CardTitle>
              <CardDescription>
                Click any product to open its page and mark PASS or FAIL
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/review">
                View All
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>

          <CardContent className="space-y-2.5">
            {productsLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-14 w-full rounded-lg" />
              ))
            ) : stats.pendingPreview.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                {stats.totalListed === 0
                  ? 'No products have been added by an administrator yet.'
                  : 'All listed products have been reviewed! Open Review Products to inspect or re-test any item.'}
              </div>
            ) : (
              stats.pendingPreview.map((product) => (
                <Link
                  key={product.id}
                  to={`/review/${encodeURIComponent(product.id)}`}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-3 transition-colors hover:bg-secondary/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{product.productName}</p>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                      {product.serialNumber}
                      {product.batchNumber ? ` • ${product.batchNumber}` : ''}
                    </p>
                  </div>
                  <Badge variant="warning" className="shrink-0">
                    Review
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>

        {/* Your Recent Submitted Reviews */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="h-4 w-4 text-primary" />
              Your Recent Submissions
            </CardTitle>
            <CardDescription>
              Latest PASS / FAIL reviews submitted from your account
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-2.5">
            {testsLoading ? (
              Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-14 w-full rounded-lg" />
              ))
            ) : myTests.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                You haven&apos;t submitted any product reviews yet. Visit{' '}
                <Link to="/review" className="font-medium text-primary hover:underline">
                  Review Products
                </Link>{' '}
                to get started.
              </div>
            ) : (
              myTests.slice(0, 6).map((t) => (
                <div
                  key={t.id}
                  className="rounded-lg border border-border bg-secondary/30 p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {t.productName || t.serialNumber}
                      </p>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {t.serialNumber} • {formatDateTime(t.testedAt.toDate())}
                      </p>
                    </div>
                    <Badge variant={t.result === 'PASS' ? 'pass' : 'fail'} className="shrink-0">
                      {t.result === 'PASS' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      {t.result}
                    </Badge>
                  </div>
                  {t.comment && (
                    <p className="line-clamp-2 text-xs text-muted-foreground">
                      &ldquo;{t.comment}&rdquo;
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
