import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FilterX,
  MessageSquare,
  Search,
  XCircle,
} from 'lucide-react';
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
import { formatDateTime } from '@/lib/dateUtils';
import type { BoardTestRecord } from '@/types/domain';

type SortField =
  | 'testedAt'
  | 'serialNumber'
  | 'hwVersion'
  | 'fwVersion'
  | 'boardStatus'
  | 'batteryVoltage_V'
  | 'motorSpeed_rpm'
  | 'throttleSpeed_rpm'
  | 'brake'
  | 'result';

type SortDirection = 'asc' | 'desc';

interface TestRecordsTableProps {
  records: BoardTestRecord[];
  loading: boolean;
  truncated?: boolean;
  onSelectRecord?: (record: BoardTestRecord) => void;
  onExportCsv?: (filteredRecords: BoardTestRecord[]) => void;
}

const PAGE_SIZE = 25;

export function TestRecordsTable({
  records,
  loading,
  truncated = false,
  onSelectRecord,
  onExportCsv,
}: TestRecordsTableProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [productFilter, setProductFilter] = useState('all');
  const [hwFilter, setHwFilter] = useState('all');
  const [fwFilter, setFwFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [resultFilter, setResultFilter] = useState('all');
  const [sortField, setSortField] = useState<SortField>('testedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);

  const productOptions = useMemo(
    () => Array.from(new Set(records.map((r) => r.productName).filter((v): v is string => Boolean(v)))).sort(),
    [records]
  );

  const hwOptions = useMemo(
    () => Array.from(new Set(records.map((r) => r.hwVersion).filter(Boolean))).sort(),
    [records]
  );

  const fwOptions = useMemo(
    () => Array.from(new Set(records.map((r) => r.fwVersion).filter(Boolean))).sort(),
    [records]
  );

  const filteredAndSorted = useMemo(() => {
    const queryLower = searchTerm.trim().toLowerCase();

    const filtered = records.filter((record) => {
      if (productFilter !== 'all' && record.productName !== productFilter) return false;
      if (hwFilter !== 'all' && record.hwVersion !== hwFilter) return false;
      if (fwFilter !== 'all' && record.fwVersion !== fwFilter) return false;
      if (statusFilter !== 'all' && record.boardStatus !== statusFilter) return false;
      if (resultFilter !== 'all' && record.result !== resultFilter) return false;
      if (queryLower) {
        const snMatch = record.serialNumber.toLowerCase().includes(queryLower);
        const qrMatch = record.qrCode.toLowerCase().includes(queryLower);
        const prodMatch = (record.productName ?? '').toLowerCase().includes(queryLower);
        const userMatch = (record.enteredByName ?? '').toLowerCase().includes(queryLower);
        if (!snMatch && !qrMatch && !prodMatch && !userMatch) return false;
      }
      return true;
    });

    const sorted = [...filtered].sort((a, b) => {
      let cmp = 0;
      switch (sortField) {
        case 'testedAt':
          cmp = (a.testedAt?.toMillis?.() ?? 0) - (b.testedAt?.toMillis?.() ?? 0);
          break;
        case 'batteryVoltage_V':
        case 'motorSpeed_rpm':
        case 'throttleSpeed_rpm':
        case 'brake':
          cmp = a[sortField] - b[sortField];
          break;
        default:
          cmp = String(a[sortField]).localeCompare(String(b[sortField]));
      }
      return sortDirection === 'asc' ? cmp : -cmp;
    });

    return sorted;
  }, [
    records,
    searchTerm,
    productFilter,
    hwFilter,
    fwFilter,
    statusFilter,
    resultFilter,
    sortField,
    sortDirection,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [searchTerm, productFilter, hwFilter, fwFilter, statusFilter, resultFilter, records]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const paginatedRecords = useMemo(() => {
    const startIdx = (page - 1) * PAGE_SIZE;
    return filteredAndSorted.slice(startIdx, startIdx + PAGE_SIZE);
  }, [filteredAndSorted, page]);

  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    productFilter !== 'all' ||
    hwFilter !== 'all' ||
    fwFilter !== 'all' ||
    statusFilter !== 'all' ||
    resultFilter !== 'all';

  const clearFilters = () => {
    setSearchTerm('');
    setProductFilter('all');
    setHwFilter('all');
    setFwFilter('all');
    setStatusFilter('all');
    setResultFilter('all');
    setPage(1);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'testedAt' ? 'desc' : 'asc');
    }
    setPage(1);
  };

  const renderSortIcon = (field: SortField): ReactNode => {
    if (sortField !== field) {
      return <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/60" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="h-3.5 w-3.5 text-primary" />
    ) : (
      <ArrowDown className="h-3.5 w-3.5 text-primary" />
    );
  };

  const startRow = filteredAndSorted.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const endRow = Math.min(page * PAGE_SIZE, filteredAndSorted.length);

  return (
    <Card>
      <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Test Records</CardTitle>
          <CardDescription>
            End-of-line board inspections in the selected period
            {truncated ? ' (showing latest 1,000 records in range)' : ''}.
          </CardDescription>
        </div>

        {onExportCsv && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading || filteredAndSorted.length === 0}
            onClick={() => onExportCsv(filteredAndSorted)}
          >
            <Download className="h-4 w-4" />
            Export to CSV
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Search & Filters */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-7">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search serial, QR, product, or operator..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-8"
              aria-label="Search by serial number, QR code, product, or operator"
            />
          </div>

          <Select value={productFilter} onValueChange={setProductFilter}>
            <SelectTrigger aria-label="Filter by product">
              <SelectValue placeholder="Product" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Products</SelectItem>
              {productOptions.map((prod) => (
                <SelectItem key={prod} value={prod}>
                  {prod}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={hwFilter} onValueChange={setHwFilter}>
            <SelectTrigger aria-label="Filter by hardware version">
              <SelectValue placeholder="HW Version" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All HW Versions</SelectItem>
              {hwOptions.map((hw) => (
                <SelectItem key={hw} value={hw}>
                  {hw}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={fwFilter} onValueChange={setFwFilter}>
            <SelectTrigger aria-label="Filter by firmware version">
              <SelectValue placeholder="FW Version" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All FW Versions</SelectItem>
              {fwOptions.map((fw) => (
                <SelectItem key={fw} value={fw}>
                  {fw}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger aria-label="Filter by board status">
              <SelectValue placeholder="Board Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Production">Production</SelectItem>
              <SelectItem value="Prototype">Prototype</SelectItem>
              <SelectItem value="Rework">Rework</SelectItem>
            </SelectContent>
          </Select>

          <Select value={resultFilter} onValueChange={setResultFilter}>
            <SelectTrigger aria-label="Filter by test result">
              <SelectValue placeholder="Result" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Results</SelectItem>
              <SelectItem value="PASS">PASS</SelectItem>
              <SelectItem value="FAIL">FAIL</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Showing <strong>{filteredAndSorted.length}</strong> matching record(s)
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              <FilterX className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          </div>
        )}

        {loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        ) : paginatedRecords.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <p className="text-sm font-medium">No test records found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {records.length === 0
                ? 'No boards were tested during the selected date range.'
                : 'No records match your current search or filter criteria.'}
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={clearFilters}
              >
                Reset Filters
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-secondary/60 text-muted-foreground">
                  <tr>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('testedAt')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Tested At {renderSortIcon('testedAt')}
                      </button>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('serialNumber')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Serial / QR {renderSortIcon('serialNumber')}
                      </button>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('hwVersion')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        HW {renderSortIcon('hwVersion')}
                      </button>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('fwVersion')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        FW {renderSortIcon('fwVersion')}
                      </button>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('boardStatus')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Status {renderSortIcon('boardStatus')}
                      </button>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('batteryVoltage_V')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Battery (V) {renderSortIcon('batteryVoltage_V')}
                      </button>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('motorSpeed_rpm')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Motor (RPM) {renderSortIcon('motorSpeed_rpm')}
                      </button>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('throttleSpeed_rpm')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Throttle {renderSortIcon('throttleSpeed_rpm')}
                      </button>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium text-right">
                      <button
                        type="button"
                        onClick={() => handleSort('brake')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Brake {renderSortIcon('brake')}
                      </button>
                    </th>
                    <th className="whitespace-nowrap px-3 py-2.5 font-medium">
                      <button
                        type="button"
                        onClick={() => handleSort('result')}
                        className="inline-flex items-center gap-1 hover:text-foreground"
                      >
                        Result {renderSortIcon('result')}
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {paginatedRecords.map((record) => (
                    <tr
                      key={record.id}
                      onClick={() => onSelectRecord?.(record)}
                      className={
                        onSelectRecord
                          ? 'cursor-pointer transition-colors hover:bg-secondary/50'
                          : 'transition-colors hover:bg-secondary/30'
                      }
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">
                        {formatDateTime(record.testedAt.toDate())}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5 font-mono font-medium text-foreground">
                          <span>{record.serialNumber}</span>
                          {record.comment && (
                            <span title={record.comment} aria-label="Has review comment">
                              <MessageSquare className="h-3.5 w-3.5 text-primary" />
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {record.qrCode}
                        </div>
                        {record.productName && (
                          <div className="text-[11px] text-muted-foreground truncate max-w-[180px]">
                            {record.productName}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono">
                        {record.hwVersion}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 font-mono">
                        {record.fwVersion}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <Badge variant="outline">{record.boardStatus}</Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                        {record.batteryVoltage_V.toFixed(2)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                        {record.motorSpeed_rpm.toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                        {record.throttleSpeed_rpm.toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono tabular-nums">
                        {record.brake.toFixed(1)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5">
                        <Badge variant={record.result === 'PASS' ? 'pass' : 'fail'}>
                          {record.result === 'PASS' ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            <XCircle className="h-3 w-3" />
                          )}
                          {record.result}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (< 768px) */}
            <div className="space-y-3 md:hidden">
              {paginatedRecords.map((record) => (
                <button
                  key={record.id}
                  type="button"
                  onClick={() => onSelectRecord?.(record)}
                  className="w-full rounded-lg border border-border bg-card p-3.5 text-left transition-colors hover:bg-secondary/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-mono text-sm font-semibold">
                          {record.serialNumber}
                        </p>
                        {record.comment && (
                          <MessageSquare className="h-3.5 w-3.5 shrink-0 text-primary" />
                        )}
                      </div>
                      {record.productName && (
                        <p className="truncate text-xs font-medium text-foreground/80">
                          {record.productName}
                        </p>
                      )}
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {record.qrCode}
                      </p>
                    </div>
                    <Badge variant={record.result === 'PASS' ? 'pass' : 'fail'}>
                      {record.result === 'PASS' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <XCircle className="h-3 w-3" />
                      )}
                      {record.result}
                    </Badge>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-muted-foreground">HW / FW: </span>
                      <span className="font-mono">
                        {record.hwVersion} / {record.fwVersion}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Status: </span>
                      <span>{record.boardStatus}</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Battery: </span>
                      <span className="font-mono">{record.batteryVoltage_V.toFixed(2)} V</span>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Motor: </span>
                      <span className="font-mono">{record.motorSpeed_rpm} RPM</span>
                    </div>
                  </div>

                  <p className="mt-2 text-[11px] text-muted-foreground">
                    {formatDateTime(record.testedAt.toDate())}
                  </p>
                </button>
              ))}
            </div>

            {/* Pagination Footer */}
            <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Showing <strong>{startRow}</strong>–<strong>{endRow}</strong> of{' '}
                <strong>{filteredAndSorted.length}</strong> record(s)
              </p>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </Button>
                <span className="text-xs font-medium tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
