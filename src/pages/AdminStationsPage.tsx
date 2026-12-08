import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Cpu,
  Loader2,
  Plus,
  RefreshCw,
  Search,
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
import { getFirebaseErrorMessage } from '@/lib/authErrors';
import { COMPANY_NAME } from '@/lib/companyConfig';
import {
  createStation,
  subscribeStations,
  updateStationStatus,
} from '@/services/adminService';
import type { Station, StationStatus } from '@/types/domain';

export default function AdminStationsPage() {
  const [stations, setStations] = useState<Station[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StationStatus>('all');
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeStations(
      (list) => {
        setStations(list);
        setLoading(false);
      },
      (err) => {
        setError(getFirebaseErrorMessage(err, 'Unable to load test stations.'));
        setLoading(false);
      }
    );
    return unsub;
  }, [retryNonce]);

  const filteredStations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stations.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q);
    });
  }, [stations, statusFilter, search]);

  const handleCreateStation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError(null);
    setActionFeedback(null);

    if (!newName.trim()) {
      setActionError('Please enter a station name.');
      return;
    }

    setCreating(true);
    try {
      await createStation(newName.trim());
      setActionFeedback(`Added station "${newName.trim()}" to ${COMPANY_NAME}.`);
      setNewName('');
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err, 'Failed to create test station.'));
    } finally {
      setCreating(false);
    }
  };

  const handleToggleStatus = async (station: Station) => {
    const nextStatus: StationStatus = station.status === 'active' ? 'disabled' : 'active';
    setTogglingId(station.id);
    setActionError(null);
    setActionFeedback(null);
    try {
      await updateStationStatus(station.id, nextStatus);
      setActionFeedback(
        `${nextStatus === 'active' ? 'Enabled' : 'Disabled'} station "${station.name}".`
      );
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err, 'Failed to update station status.'));
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {COMPANY_NAME} — Test Stations
        </h2>
        <p className="text-sm text-muted-foreground">
          Register manufacturing end-of-line test rigs and control station availability for operators.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Unable to load stations</AlertTitle>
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

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Plus className="h-4 w-4 text-primary" />
            Add Test Station
          </CardTitle>
          <CardDescription>
            Create a new active test bench for {COMPANY_NAME}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleCreateStation}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="station-name">Station Name</Label>
              <Input
                id="station-name"
                type="text"
                placeholder="e.g. Radinno EOL Line 3"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                disabled={creating}
              />
            </div>

            <Button type="submit" disabled={creating}>
              {creating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  Add Station
                </>
              )}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Cpu className="h-4 w-4 text-primary" />
            Registered Stations ({filteredStations.length})
          </CardTitle>
          <CardDescription>
            Live status across all {COMPANY_NAME} test benches
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search stations by name or ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
                aria-label="Search test stations"
              />
            </div>

            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as 'all' | StationStatus)}
            >
              <SelectTrigger aria-label="Filter stations by status">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="disabled">Disabled</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, idx) => (
                <Skeleton key={idx} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          ) : filteredStations.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <p className="text-sm font-medium">No test stations found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {stations.length === 0
                  ? 'Add a station above or generate demo data in Demo Tools.'
                  : 'No stations match your active filters.'}
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-lg border border-border md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-secondary/60 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Station Name</th>
                      <th className="px-3 py-2.5 font-medium">Station ID</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredStations.map((station) => {
                      const isBusy = togglingId === station.id;
                      const isActive = station.status === 'active';
                      return (
                        <tr key={station.id} className="hover:bg-secondary/30">
                          <td className="px-3 py-2.5 font-medium text-foreground">
                            {station.name}
                          </td>
                          <td className="px-3 py-2.5 font-mono text-muted-foreground">
                            {station.id}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant={isActive ? 'pass' : 'fail'}>
                              {isActive ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <Ban className="h-3 w-3" />
                              )}
                              {isActive ? 'Active' : 'Disabled'}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className={
                                isActive
                                  ? 'h-7 px-2.5 text-xs text-destructive hover:text-destructive'
                                  : 'h-7 px-2.5 text-xs text-emerald-700 dark:text-emerald-400'
                              }
                              disabled={isBusy}
                              onClick={() => void handleToggleStatus(station)}
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : isActive ? (
                                'Disable'
                              ) : (
                                'Enable'
                              )}
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 md:hidden">
                {filteredStations.map((station) => {
                  const isBusy = togglingId === station.id;
                  const isActive = station.status === 'active';
                  return (
                    <div
                      key={station.id}
                      className="space-y-2.5 rounded-lg border border-border bg-card p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{station.name}</p>
                          <p className="truncate font-mono text-xs text-muted-foreground">
                            {station.id}
                          </p>
                        </div>
                        <Badge variant={isActive ? 'pass' : 'fail'}>
                          {isActive ? 'Active' : 'Disabled'}
                        </Badge>
                      </div>

                      <div className="flex justify-end">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => void handleToggleStatus(station)}
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : isActive ? (
                            'Disable'
                          ) : (
                            'Enable'
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
