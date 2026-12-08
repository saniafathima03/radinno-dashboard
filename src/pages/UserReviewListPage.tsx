import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  Clock,
  RefreshCw,
  Search,
  Users,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
import { COMPANY_NAME } from '@/lib/companyConfig';
import { subscribeUserSubmittedTests } from '@/services/entryService';
import { subscribeProducts } from '@/services/productService';
import type { BoardTestRecord, Product, TestResult } from '@/types/domain';

type OperatorFilter = 'all' | 'unreviewed_by_me' | 'reviewed_by_me';

export default function UserReviewListPage() {
  const navigate = useNavigate();
  const { firebaseUser } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [myTests, setMyTests] = useState<BoardTestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const [search, setSearch] = useState('');
  const [operatorFilter, setOperatorFilter] = useState<OperatorFilter>('all');

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeProducts(
      (list) => {
        setProducts(list);
        setLoading(false);
      },
      (err) => {
        setError(getFirebaseErrorMessage(err, 'Unable to load products.'));
        setLoading(false);
      }
    );
    return unsub;
  }, [retryNonce]);

  useEffect(() => {
    if (!firebaseUser) {
      setMyTests([]);
      return;
    }
    const unsub = subscribeUserSubmittedTests(
      firebaseUser.uid,
      (records) => setMyTests(records),
      () => {
        // Non-blocking fallback to product.reviewedByUids
      }
    );
    return unsub;
  }, [firebaseUser]);

  const myLatestResultByProductId = useMemo(() => {
    const map = new Map<string, TestResult>();
    for (const t of myTests) {
      if (t.productId && !map.has(t.productId)) {
        map.set(t.productId, t.result);
      }
    }
    return map;
  }, [myTests]);

  const hasReviewedByMe = (product: Product) => {
    if (myLatestResultByProductId.has(product.id)) return true;
    return Boolean(firebaseUser?.uid && product.reviewedByUids.includes(firebaseUser.uid));
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const reviewed = hasReviewedByMe(p);
      if (operatorFilter === 'unreviewed_by_me' && reviewed) return false;
      if (operatorFilter === 'reviewed_by_me' && !reviewed) return false;
      if (!q) return true;
      return (
        p.productName.toLowerCase().includes(q) ||
        p.serialNumber.toLowerCase().includes(q) ||
        (p.qrCode ?? '').toLowerCase().includes(q) ||
        (p.batchNumber ?? '').toLowerCase().includes(q)
      );
    });
  }, [products, search, operatorFilter, firebaseUser?.uid, myLatestResultByProductId]);

  const renderMyStatusBadge = (product: Product) => {
    const myResult = myLatestResultByProductId.get(product.id);
    if (myResult === 'PASS') {
      return (
        <Badge variant="pass">
          <CheckCircle2 className="h-3 w-3" />
          You marked PASS
        </Badge>
      );
    }
    if (myResult === 'FAIL') {
      return (
        <Badge variant="fail">
          <XCircle className="h-3 w-3" />
          You marked FAIL
        </Badge>
      );
    }
    if (firebaseUser?.uid && product.reviewedByUids.includes(firebaseUser.uid)) {
      return (
        <Badge variant="pass">
          <CheckCircle2 className="h-3 w-3" />
          Reviewed by you
        </Badge>
      );
    }
    return (
      <Badge variant="warning">
        <Clock className="h-3 w-3" />
        Not reviewed by you
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {COMPANY_NAME} — Review Products
        </h1>
        <p className="text-sm text-muted-foreground">
          Select any listed product below to open its inspection page, mark PASS or FAIL, and leave review comments.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Unable to load products</AlertTitle>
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ClipboardList className="h-4 w-4 text-primary" />
            Listed Products ({filteredProducts.length})
          </CardTitle>
          <CardDescription>Click any product to inspect and submit your PASS/FAIL review</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search by product name, serial number, QR, or batch..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
                aria-label="Search review products"
              />
            </div>

            <Select
              value={operatorFilter}
              onValueChange={(v) => setOperatorFilter(v as OperatorFilter)}
            >
              <SelectTrigger aria-label="Filter by your review status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Products</SelectItem>
                <SelectItem value="unreviewed_by_me">Not Reviewed by You</SelectItem>
                <SelectItem value="reviewed_by_me">Reviewed by You</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Skeleton key={idx} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <p className="text-sm font-medium">
                {products.length === 0 ? 'No products found' : 'No matching products'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {products.length === 0
                  ? 'No products have been added in the Admin Products panel yet.'
                  : 'Try adjusting your search or filter.'}
              </p>
              {(search.trim().length > 0 || operatorFilter !== 'all') && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    setSearch('');
                    setOperatorFilter('all');
                  }}
                >
                  Reset Filters
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-secondary/60 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Product Name</th>
                      <th className="px-3 py-2.5 font-medium">Serial Number</th>
                      <th className="px-3 py-2.5 font-medium">QR / Barcode</th>
                      <th className="px-3 py-2.5 font-medium">Batch</th>
                      <th className="px-3 py-2.5 font-medium">Users Reviewed</th>
                      <th className="px-3 py-2.5 font-medium">Your Status</th>
                      <th className="px-3 py-2.5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredProducts.map((product) => {
                      const reviewed = hasReviewedByMe(product);
                      return (
                        <tr
                          key={product.id}
                          onClick={() => navigate(`/review/${encodeURIComponent(product.id)}`)}
                          className="cursor-pointer transition-colors hover:bg-secondary/50"
                        >
                          <td className="px-3 py-2.5 font-medium text-foreground">
                            {product.productName}
                          </td>
                          <td className="px-3 py-2.5 font-mono">{product.serialNumber}</td>
                          <td className="px-3 py-2.5 font-mono text-muted-foreground">
                            {product.qrCode || '—'}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-muted-foreground">
                            {product.batchNumber || '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant="secondary" className="tabular-nums">
                              <Users className="h-3 w-3" />
                              {product.reviewedUserCount}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5">{renderMyStatusBadge(product)}</td>
                          <td className="px-3 py-2.5 text-right">
                            <Button
                              asChild
                              size="sm"
                              variant="outline"
                              className="h-7 px-2.5 text-xs"
                            >
                              <Link
                                to={`/review/${encodeURIComponent(product.id)}`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                {reviewed ? 'Review Again' : 'Review'}
                              </Link>
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 md:hidden">
                {filteredProducts.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    onClick={() => navigate(`/review/${encodeURIComponent(product.id)}`)}
                    className="w-full rounded-lg border border-border bg-card p-3.5 text-left transition-colors hover:bg-secondary/40 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{product.productName}</p>
                        <p className="truncate font-mono text-xs text-muted-foreground">
                          {product.serialNumber}
                        </p>
                      </div>
                      {renderMyStatusBadge(product)}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      {product.qrCode && <span>QR: {product.qrCode}</span>}
                      {product.batchNumber && <span>Batch: {product.batchNumber}</span>}
                      <span>
                        {product.reviewedUserCount}{' '}
                        {product.reviewedUserCount === 1 ? 'user' : 'users'} reviewed
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
