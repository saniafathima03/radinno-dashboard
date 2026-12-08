import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { getFirebaseErrorMessage } from '@/lib/authErrors';
import { COMPANY_NAME } from '@/lib/companyConfig';
import {
  downloadProductCsvTemplate,
  parseProductsCsv,
  type ParsedProductRow,
} from '@/lib/productCsv';
import {
  bulkCreateProducts,
  createProduct,
  deleteProduct,
  deleteProductsBatch,
  seedRandomDemoProducts,
  subscribeProducts,
} from '@/services/productService';
import type { BoardStatus, Product } from '@/types/domain';

export default function AdminProductsPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  // Add Product Form (only productName and serialNumber required)
  const [productName, setProductName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [hwVersion, setHwVersion] = useState('');
  const [fwVersion, setFwVersion] = useState('');
  const [boardStatus, setBoardStatus] = useState<BoardStatus>('Production');
  const [notes, setNotes] = useState('');
  const [adding, setAdding] = useState(false);

  // Bulk Upload state
  const [parsedPreview, setParsedPreview] = useState<ParsedProductRow[] | null>(null);
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [csvFileName, setCsvFileName] = useState<string>('');
  const [uploadingBulk, setUploadingBulk] = useState(false);

  // Seed & row delete state
  const [seeding, setSeeding] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [pendingDelete, setPendingDelete] = useState<
    | { mode: 'single'; product: Product }
    | { mode: 'selected'; ids: string[] }
    | { mode: 'all'; count: number }
    | null
  >(null);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [autoSeedChecked, setAutoSeedChecked] = useState(false);

  // Action feedback
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState('');
  const [reviewFilter, setReviewFilter] = useState<'all' | 'reviewed' | 'unreviewed'>('all');

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeProducts(
      (list) => {
        setProducts(list);
        setSelectedIds((prev) => {
          if (prev.size === 0) return prev;
          const validIds = new Set(list.map((p) => p.id));
          const next = new Set([...prev].filter((id) => validIds.has(id)));
          return next.size === prev.size ? prev : next;
        });
        setLoading(false);
      },
      (err) => {
        setError(getFirebaseErrorMessage(err, 'Unable to load products.'));
        setLoading(false);
      }
    );
    return unsub;
  }, [retryNonce]);

  // Auto-populate 35 random demo products on first admin visit when no products exist yet
  useEffect(() => {
    if (loading || error || autoSeedChecked) return;
    setAutoSeedChecked(true);
    if (products.length > 0) return;

    const alreadySeeded =
      typeof window !== 'undefined' &&
      window.localStorage.getItem('radinno-products-auto-seeded') === 'true';
    if (alreadySeeded) return;

    if (typeof window !== 'undefined') {
      window.localStorage.setItem('radinno-products-auto-seeded', 'true');
    }
    setSeeding(true);
    seedRandomDemoProducts(35)
      .then((added) => {
        setActionFeedback(`Automatically added ${added} random products for ${COMPANY_NAME}.`);
      })
      .catch((err) => {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem('radinno-products-auto-seeded');
        }
        setActionError(getFirebaseErrorMessage(err, 'Failed to auto-load demo products.'));
      })
      .finally(() => {
        setSeeding(false);
      });
  }, [autoSeedChecked, error, loading, products.length]);

  const counts = useMemo(() => {
    let reviewed = 0;
    let totalPasses = 0;
    let totalFails = 0;
    for (const p of products) {
      if (p.reviewedUserCount > 0) reviewed += 1;
      totalPasses += p.passCount;
      totalFails += p.failCount;
    }
    return { total: products.length, reviewed, totalPasses, totalFails };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (reviewFilter === 'reviewed' && p.reviewedUserCount === 0) return false;
      if (reviewFilter === 'unreviewed' && p.reviewedUserCount > 0) return false;
      if (!q) return true;
      return (
        p.productName.toLowerCase().includes(q) ||
        p.serialNumber.toLowerCase().includes(q) ||
        (p.qrCode ?? '').toLowerCase().includes(q) ||
        (p.batchNumber ?? '').toLowerCase().includes(q)
      );
    });
  }, [products, search, reviewFilter]);

  const allFilteredSelected =
    filteredProducts.length > 0 && filteredProducts.every((p) => selectedIds.has(p.id));
  const selectedCount = selectedIds.size;

  const handleAddProduct = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError(null);
    setActionFeedback(null);

    if (!productName.trim() || !serialNumber.trim()) {
      setActionError('Product Name and Serial Number are required.');
      return;
    }

    const normalizedSerial = serialNumber.trim().toLowerCase();
    if (products.some((p) => p.serialNumber.trim().toLowerCase() === normalizedSerial)) {
      setActionError(`A product with serial number "${serialNumber.trim()}" already exists.`);
      return;
    }

    setAdding(true);
    try {
      await createProduct({
        productName,
        serialNumber,
        qrCode,
        batchNumber,
        hwVersion,
        fwVersion,
        boardStatus,
        notes,
      });
      setActionFeedback(`Added product "${productName.trim()}" (${serialNumber.trim()}).`);
      setProductName('');
      setSerialNumber('');
      setQrCode('');
      setBatchNumber('');
      setHwVersion('');
      setFwVersion('');
      setBoardStatus('Production');
      setNotes('');
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err, 'Failed to add product.'));
    } finally {
      setAdding(false);
    }
  };

  const handleCsvFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setActionError(null);
    setActionFeedback(null);

    try {
      const text = await file.text();
      const parsed = parseProductsCsv(text);
      setCsvFileName(file.name);
      setParsedPreview(parsed.validRows);
      setCsvErrors(parsed.errors);
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err, 'Could not read the selected CSV file.'));
    } finally {
      event.target.value = '';
    }
  };

  const handleConfirmBulkUpload = async () => {
    if (!parsedPreview || parsedPreview.length === 0) return;
    setUploadingBulk(true);
    setActionError(null);
    setActionFeedback(null);
    try {
      const count = await bulkCreateProducts(parsedPreview);
      setActionFeedback(`Bulk uploaded ${count} product(s) from ${csvFileName}.`);
      setParsedPreview(null);
      setCsvErrors([]);
      setCsvFileName('');
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err, 'Bulk product upload failed.'));
    } finally {
      setUploadingBulk(false);
    }
  };

  const handleSeedDemoProducts = async (count = 50) => {
    setSeeding(true);
    setActionError(null);
    setActionFeedback(null);
    try {
      const added = await seedRandomDemoProducts(count);
      setActionFeedback(`Added ${added} random demo products for ${COMPANY_NAME}.`);
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err, 'Failed to load demo products.'));
    } finally {
      setSeeding(false);
    }
  };

  const toggleSelectProduct = (productId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(productId)) {
        next.delete(productId);
      } else {
        next.add(productId);
      }
      return next;
    });
  };

  const toggleSelectAllFiltered = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allFilteredSelected) {
        for (const p of filteredProducts) {
          next.delete(p.id);
        }
      } else {
        for (const p of filteredProducts) {
          next.add(p.id);
        }
      }
      return next;
    });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setActionError(null);
    setActionFeedback(null);

    if (pendingDelete.mode === 'single') {
      const target = pendingDelete.product;
      setDeletingId(target.id);
      setBulkDeleting(true);
      try {
        if (products.length <= 1 && typeof window !== 'undefined') {
          window.localStorage.setItem('radinno-products-auto-seeded', 'true');
        }
        await deleteProduct(target.id);
        setSelectedIds((prev) => {
          if (!prev.has(target.id)) return prev;
          const next = new Set(prev);
          next.delete(target.id);
          return next;
        });
        setActionFeedback(`Removed product ${target.productName} (${target.serialNumber}).`);
        setPendingDelete(null);
      } catch (err) {
        setActionError(getFirebaseErrorMessage(err, 'Failed to delete product.'));
      } finally {
        setDeletingId(null);
        setBulkDeleting(false);
      }
      return;
    }

    const idsToDelete =
      pendingDelete.mode === 'all' ? products.map((p) => p.id) : pendingDelete.ids;
    if (idsToDelete.length === 0) {
      setPendingDelete(null);
      return;
    }

    setBulkDeleting(true);
    try {
      if (
        (pendingDelete.mode === 'all' || idsToDelete.length >= products.length) &&
        typeof window !== 'undefined'
      ) {
        window.localStorage.setItem('radinno-products-auto-seeded', 'true');
      }
      const deletedCount = await deleteProductsBatch(idsToDelete);
      setSelectedIds((prev) => {
        const deletedSet = new Set(idsToDelete);
        const next = new Set([...prev].filter((id) => !deletedSet.has(id)));
        return next;
      });
      setActionFeedback(
        pendingDelete.mode === 'all'
          ? `Deleted all ${deletedCount} listed products.`
          : `Deleted ${deletedCount} selected product${deletedCount === 1 ? '' : 's'}.`
      );
      setPendingDelete(null);
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err, 'Failed to delete products.'));
    } finally {
      setBulkDeleting(false);
    }
  };

  const renderUsersReviewedBadge = (count: number) => (
    <Badge variant={count > 0 ? 'pass' : 'secondary'}>
      <Users className="h-3 w-3" />
      {count} {count === 1 ? 'user' : 'users'}
    </Badge>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {COMPANY_NAME} — Products
          </h2>
          <p className="text-sm text-muted-foreground">
            Add individual products or bulk upload via CSV so operators can review and mark PASS/FAIL.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={seeding || bulkDeleting || uploadingBulk}
            onClick={() => void handleSeedDemoProducts(20)}
          >
            <Sparkles className="h-4 w-4" />
            Add 20 Random Products
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={seeding || bulkDeleting || uploadingBulk}
            onClick={() => void handleSeedDemoProducts(50)}
          >
            {seeding ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Adding random products...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Add 50 Random Products
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription>Total Listed</CardDescription>
            <CardTitle className="text-xl tabular-nums">{counts.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription>Reviewed Products</CardDescription>
            <CardTitle className="text-xl tabular-nums text-primary">
              {counts.reviewed}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription>Total Pass Count</CardDescription>
            <CardTitle className="text-xl tabular-nums text-emerald-600 dark:text-emerald-400">
              {counts.totalPasses}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription>Total Fail Count</CardDescription>
            <CardTitle className="text-xl tabular-nums text-red-600 dark:text-red-400">
              {counts.totalFails}
            </CardTitle>
          </CardHeader>
        </Card>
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

      {actionError && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>{actionError}</AlertDescription>
        </Alert>
      )}

      {actionFeedback && (
        <Alert variant="success">
          <CheckCircle2 className="h-4 w-4" />
          <AlertDescription>{actionFeedback}</AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Add Single Product */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-primary" />
              Add New Product
            </CardTitle>
            <CardDescription>
              Only <strong>Product Name</strong> and <strong>Serial Number</strong> are required. All other details are optional.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleAddProduct} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="prod-name">
                    Product Name <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="prod-name"
                    type="text"
                    placeholder="e.g. Radinno Ctrl-48V Pro"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    disabled={adding}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-serial">
                    Serial Number <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="prod-serial"
                    type="text"
                    placeholder="e.g. RL-PRD-2026-021"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    disabled={adding}
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-qr">QR / Barcode (optional)</Label>
                  <Input
                    id="prod-qr"
                    type="text"
                    placeholder="e.g. QR-RL-2026-021"
                    value={qrCode}
                    onChange={(e) => setQrCode(e.target.value)}
                    disabled={adding}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-batch">Batch Number (optional)</Label>
                  <Input
                    id="prod-batch"
                    type="text"
                    placeholder="e.g. BATCH-26H"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    disabled={adding}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-hw">HW Version (optional)</Label>
                  <Input
                    id="prod-hw"
                    type="text"
                    placeholder="e.g. HW-v3.0"
                    value={hwVersion}
                    onChange={(e) => setHwVersion(e.target.value)}
                    disabled={adding}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-fw">FW Version (optional)</Label>
                  <Input
                    id="prod-fw"
                    type="text"
                    placeholder="e.g. FW-1.6.1"
                    value={fwVersion}
                    onChange={(e) => setFwVersion(e.target.value)}
                    disabled={adding}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="prod-status">Board Status (optional)</Label>
                  <Select
                    value={boardStatus}
                    onValueChange={(v) => setBoardStatus(v as BoardStatus)}
                    disabled={adding}
                  >
                    <SelectTrigger id="prod-status">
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
                  <Label htmlFor="prod-notes">Notes (optional)</Label>
                  <Input
                    id="prod-notes"
                    type="text"
                    placeholder="Optional inspection note"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={adding}
                  />
                </div>
              </div>

              <Button type="submit" disabled={adding}>
                {adding ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Adding product...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Add Product
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Bulk Upload Products */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileSpreadsheet className="h-4 w-4 text-primary" />
              Bulk Upload Products
            </CardTitle>
            <CardDescription>
              Download the sample CSV template (opens in Excel or Google Sheets), paste your product rows, and upload.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={downloadProductCsvTemplate}
            >
              <Download className="h-4 w-4" />
              Download Sample CSV
            </Button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleCsvFileChange(e)}
              className="hidden"
            />

            <Button
              type="button"
              className="w-full"
              disabled={uploadingBulk}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              Select CSV File to Upload
            </Button>

            {csvErrors.length > 0 && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>CSV validation notes</AlertTitle>
                <AlertDescription className="space-y-1 max-h-28 overflow-y-auto">
                  {csvErrors.map((errMsg, idx) => (
                    <p key={idx}>{errMsg}</p>
                  ))}
                </AlertDescription>
              </Alert>
            )}

            {parsedPreview && parsedPreview.length > 0 && (
              <div className="space-y-2.5 rounded-lg border border-border bg-secondary/40 p-3">
                <p className="text-xs font-medium">
                  Ready to import <strong>{parsedPreview.length}</strong> product(s) from{' '}
                  <span className="font-mono">{csvFileName}</span>
                </p>
                <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-muted-foreground">
                  {parsedPreview.slice(0, 5).map((r, idx) => (
                    <div key={idx} className="truncate font-mono">
                      {r.productName} • {r.serialNumber}
                    </div>
                  ))}
                  {parsedPreview.length > 5 && (
                    <div>...and {parsedPreview.length - 5} more</div>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    className="flex-1"
                    disabled={uploadingBulk}
                    onClick={() => void handleConfirmBulkUpload()}
                  >
                    {uploadingBulk ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      `Upload ${parsedPreview.length} Products`
                    )}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={uploadingBulk}
                    onClick={() => {
                      setParsedPreview(null);
                      setCsvErrors([]);
                      setCsvFileName('');
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Product List */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Package className="h-4 w-4 text-primary" />
              All Listed Products ({filteredProducts.length})
            </CardTitle>
            <CardDescription>
              Tracks how many operators have reviewed each product in real time.
            </CardDescription>
          </div>
          {products.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {selectedCount > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={bulkDeleting || seeding || uploadingBulk}
                  onClick={() =>
                    setPendingDelete({
                      mode: 'selected',
                      ids: Array.from(selectedIds),
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Selected ({selectedCount})
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground"
                disabled={bulkDeleting || seeding || uploadingBulk}
                onClick={() =>
                  setPendingDelete({
                    mode: 'all',
                    count: products.length,
                  })
                }
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete All
              </Button>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search by product name, serial, QR/barcode, or batch..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
                aria-label="Search products"
              />
            </div>

            <Select
              value={reviewFilter}
              onValueChange={(v) => setReviewFilter(v as 'all' | 'reviewed' | 'unreviewed')}
            >
              <SelectTrigger aria-label="Filter products by user reviews">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Products</SelectItem>
                <SelectItem value="reviewed">Reviewed (≥ 1 user)</SelectItem>
                <SelectItem value="unreviewed">Not Reviewed (0 users)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <p className="text-sm font-medium">
                {products.length === 0 ? 'No products listed yet' : 'No matching products'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {products.length === 0 ? (
                  <>
                    Add a product above, bulk upload a CSV, or click{' '}
                    <strong>Add 50 Random Products</strong> to populate sample boards.
                  </>
                ) : (
                  'No products match your current search or filter criteria.'
                )}
              </p>
              {(search.trim().length > 0 || reviewFilter !== 'all') && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    setSearch('');
                    setReviewFilter('all');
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
                      <th className="w-10 px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={allFilteredSelected}
                          onChange={toggleSelectAllFiltered}
                          aria-label="Select all visible products"
                          className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
                        />
                      </th>
                      <th className="px-3 py-2.5 font-medium">Product Name</th>
                      <th className="px-3 py-2.5 font-medium">Serial / QR</th>
                      <th className="px-3 py-2.5 font-medium">Batch</th>
                      <th className="px-3 py-2.5 font-medium">HW / FW</th>
                      <th className="px-3 py-2.5 font-medium">Users Reviewed</th>
                      <th className="px-3 py-2.5 font-medium">Pass</th>
                      <th className="px-3 py-2.5 font-medium">Fail</th>
                      <th className="px-3 py-2.5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredProducts.map((product) => (
                      <tr
                        key={product.id}
                        className={
                          selectedIds.has(product.id)
                            ? 'bg-primary/5 hover:bg-primary/10'
                            : 'hover:bg-secondary/30'
                        }
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={selectedIds.has(product.id)}
                            onChange={() => toggleSelectProduct(product.id)}
                            aria-label={`Select ${product.serialNumber}`}
                            className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium text-foreground">{product.productName}</div>
                          {product.notes && (
                            <div className="max-w-xs truncate text-[11px] text-muted-foreground">
                              {product.notes}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-mono font-medium">{product.serialNumber}</div>
                          {product.qrCode && (
                            <div className="font-mono text-[11px] text-muted-foreground">
                              {product.qrCode}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-muted-foreground">
                          {product.batchNumber || '—'}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-muted-foreground">
                          {product.hwVersion || product.fwVersion
                            ? `${product.hwVersion || '—'} / ${product.fwVersion || '—'}`
                            : '—'}
                        </td>
                        <td className="px-3 py-2.5">
                          {renderUsersReviewedBadge(product.reviewedUserCount)}
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant="pass" className="tabular-nums">
                            <CheckCircle2 className="h-3 w-3" />
                            {product.passCount}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge variant={product.failCount > 0 ? 'fail' : 'secondary'} className="tabular-nums">
                            <XCircle className="h-3 w-3" />
                            {product.failCount}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {product.lastTestId && (
                              <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs">
                                <Link
                                  to={`/admin/boards/${encodeURIComponent(product.serialNumber)}?testId=${encodeURIComponent(product.lastTestId)}`}
                                >
                                  Inspect
                                </Link>
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 border-destructive/30 px-2 text-xs text-destructive hover:bg-destructive hover:text-destructive-foreground"
                              disabled={deletingId === product.id || bulkDeleting || seeding || uploadingBulk}
                              aria-label={`Delete ${product.serialNumber}`}
                              onClick={() => setPendingDelete({ mode: 'single', product })}
                            >
                              {deletingId === product.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" />
                              )}
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 md:hidden">
                <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs">
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
                    <input
                      type="checkbox"
                      checked={allFilteredSelected}
                      onChange={toggleSelectAllFiltered}
                      className="h-4 w-4 cursor-pointer rounded border-border accent-primary"
                    />
                    Select all shown ({filteredProducts.length})
                  </label>
                  {selectedCount > 0 && (
                    <span className="text-muted-foreground">{selectedCount} selected</span>
                  )}
                </div>

                {filteredProducts.map((product) => (
                  <div
                    key={product.id}
                    className={`space-y-2 rounded-lg border p-3.5 ${
                      selectedIds.has(product.id)
                        ? 'border-primary/40 bg-primary/5'
                        : 'border-border bg-card'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(product.id)}
                          onChange={() => toggleSelectProduct(product.id)}
                          aria-label={`Select ${product.serialNumber}`}
                          className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-primary"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{product.productName}</p>
                          <p className="truncate font-mono text-xs text-muted-foreground">
                            {product.serialNumber}
                          </p>
                        </div>
                      </div>
                      {renderUsersReviewedBadge(product.reviewedUserCount)}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 text-xs text-muted-foreground">
                      <div>QR: {product.qrCode || '—'}</div>
                      <div>Batch: {product.batchNumber || '—'}</div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        <Badge variant="pass" className="tabular-nums">
                          <CheckCircle2 className="h-3 w-3" />
                          Pass: {product.passCount}
                        </Badge>
                        <Badge variant={product.failCount > 0 ? 'fail' : 'secondary'} className="tabular-nums">
                          <XCircle className="h-3 w-3" />
                          Fail: {product.failCount}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {product.lastTestId && (
                          <Button asChild size="sm" variant="outline" className="h-7 px-2 text-xs">
                            <Link
                              to={`/admin/boards/${encodeURIComponent(product.serialNumber)}?testId=${encodeURIComponent(product.lastTestId)}`}
                            >
                              Inspect
                            </Link>
                          </Button>
                        )}
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-7 border-destructive/30 px-2 text-xs text-destructive hover:bg-destructive hover:text-destructive-foreground"
                          disabled={deletingId === product.id || bulkDeleting || seeding || uploadingBulk}
                          onClick={() => setPendingDelete({ mode: 'single', product })}
                        >
                          {deletingId === product.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          Delete
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open && !bulkDeleting) {
            setPendingDelete(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pendingDelete?.mode === 'all'
                ? 'Delete All Listed Products?'
                : pendingDelete?.mode === 'selected'
                  ? `Delete ${pendingDelete.ids.length} Selected Product${pendingDelete.ids.length === 1 ? '' : 's'}?`
                  : 'Delete Product?'}
            </DialogTitle>
            <DialogDescription>
              {pendingDelete?.mode === 'all'
                ? `This permanently removes all ${pendingDelete.count} products from the catalog. Operators will no longer see them for review.`
                : pendingDelete?.mode === 'selected'
                  ? `This permanently removes ${pendingDelete.ids.length} selected product${pendingDelete.ids.length === 1 ? '' : 's'} from the catalog.`
                  : 'This permanently removes the selected product from the catalog. Operators will no longer see it for review.'}
            </DialogDescription>
          </DialogHeader>

          {pendingDelete?.mode === 'single' && (
            <div className="space-y-1 rounded-lg border border-border bg-secondary/40 p-3 text-xs">
              <div className="text-sm font-semibold text-foreground">
                {pendingDelete.product.productName}
              </div>
              <div className="font-mono text-muted-foreground">
                Serial: {pendingDelete.product.serialNumber}
              </div>
              {pendingDelete.product.qrCode && (
                <div className="font-mono text-muted-foreground">
                  QR: {pendingDelete.product.qrCode}
                </div>
              )}
              {pendingDelete.product.batchNumber && (
                <div className="font-mono text-muted-foreground">
                  Batch: {pendingDelete.product.batchNumber}
                </div>
              )}
            </div>
          )}

          <p className="text-xs text-muted-foreground">
            Existing board inspection records already logged in history remain intact.
          </p>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={bulkDeleting}
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={bulkDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              {bulkDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  {pendingDelete?.mode === 'all'
                    ? 'Delete All'
                    : pendingDelete?.mode === 'selected'
                      ? `Delete (${pendingDelete.ids.length})`
                      : 'Delete Product'}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
