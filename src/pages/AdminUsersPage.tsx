import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  Users,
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
import { deleteUserAccount, subscribeUsers, updateUserAccess } from '@/services/adminService';
import type { UserProfile, UserRole, UserStatus } from '@/types/domain';

export default function AdminUsersPage() {
  const { profile: currentAdmin } = useAuth();

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionFeedback, setActionFeedback] = useState<string | null>(null);
  const [savingUid, setSavingUid] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<UserProfile | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | UserStatus>('all');

  useEffect(() => {
    setLoading(true);
    setError(null);
    const unsub = subscribeUsers(
      (list) => {
        setUsers(list);
        setLoading(false);
      },
      (err) => {
        setError(getFirebaseErrorMessage(err, 'Unable to load users.'));
        setLoading(false);
      }
    );
    return unsub;
  }, [retryNonce]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.contact.toLowerCase().includes(q)
      );
    });
  }, [users, search, statusFilter]);

  const counts = useMemo(() => {
    let active = 0;
    let disabled = 0;
    let admins = 0;
    for (const u of users) {
      if (u.status === 'active') active += 1;
      else disabled += 1;
      if (u.role === 'admin') admins += 1;
    }
    return { total: users.length, active, disabled, admins };
  }, [users]);

  const handleUpdate = async (
    target: UserProfile,
    updates: { role?: UserRole; status?: UserStatus },
    successMessage: string
  ) => {
    setSavingUid(target.uid);
    setActionError(null);
    setActionFeedback(null);
    try {
      await updateUserAccess(target.uid, updates);
      setActionFeedback(successMessage);
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err, 'Failed to update user access.'));
    } finally {
      setSavingUid(null);
    }
  };

  const handleDeleteUser = async () => {
    if (!confirmDeleteUser) return;
    const target = confirmDeleteUser;
    setDeletingUser(true);
    setSavingUid(target.uid);
    setActionError(null);
    setActionFeedback(null);
    try {
      await deleteUserAccount(target);
      setActionFeedback(
        `Deleted ${target.name || target.username || target.contact} from the user directory and login aliases.`
      );
      setConfirmDeleteUser(null);
    } catch (err) {
      setActionError(getFirebaseErrorMessage(err, 'Failed to delete user account.'));
    } finally {
      setDeletingUser(false);
      setSavingUid(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight sm:text-2xl">
          {COMPANY_NAME} — Operators &amp; Admins
        </h2>
        <p className="text-sm text-muted-foreground">
          Manage registered test-entry operators, toggle account access, and assign administrator roles.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription>Total Accounts</CardDescription>
            <CardTitle className="text-xl tabular-nums">{counts.total}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription>Active</CardDescription>
            <CardTitle className="text-xl tabular-nums text-emerald-600 dark:text-emerald-400">
              {counts.active}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription>Disabled</CardDescription>
            <CardTitle className="text-xl tabular-nums text-red-600 dark:text-red-400">
              {counts.disabled}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="p-4 pb-1">
            <CardDescription>Admins</CardDescription>
            <CardTitle className="text-xl tabular-nums text-primary">{counts.admins}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Unable to load users</AlertTitle>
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
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            User Directory
          </CardTitle>
          <CardDescription>Updates sync in real time across {COMPANY_NAME}.</CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search by name, username, phone, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
                aria-label="Search users"
              />
            </div>

            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as 'all' | UserStatus)}
            >
              <SelectTrigger aria-label="Filter users by status">
                <SelectValue />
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
                <Skeleton key={idx} className="h-14 w-full rounded-lg" />
              ))}
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center">
              <p className="text-sm font-medium">No matching users found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {users.length === 0
                  ? 'Operator accounts created on /signup will appear here.'
                  : 'Try adjusting your search or status filter.'}
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-lg border border-border lg:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-secondary/60 text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Name</th>
                      <th className="px-3 py-2.5 font-medium">Username</th>
                      <th className="px-3 py-2.5 font-medium">Phone / Email</th>
                      <th className="px-3 py-2.5 font-medium">Role</th>
                      <th className="px-3 py-2.5 font-medium">Status</th>
                      <th className="px-3 py-2.5 font-medium text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredUsers.map((user) => {
                      const isSelf = user.uid === currentAdmin?.uid;
                      const isBusy = savingUid === user.uid;
                      const isActive = user.status === 'active';

                      return (
                        <tr key={user.uid} className="hover:bg-secondary/30">
                          <td className="px-3 py-2.5">
                            <div className="flex items-center gap-1.5 font-medium text-foreground">
                              <span>{user.name || 'Unnamed'}</span>
                              {isSelf && (
                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                  You
                                </Badge>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 font-mono text-muted-foreground">
                            {user.username ? `@${user.username}` : '—'}
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground">
                            {user.contact || user.email || '—'}
                          </td>
                          <td className="px-3 py-2.5">
                            <Select
                              value={user.role}
                              disabled={isBusy || isSelf}
                              onValueChange={(value) =>
                                void handleUpdate(
                                  user,
                                  { role: value as UserRole },
                                  `Updated role for ${user.name || user.contact} to ${value}.`
                                )
                              }
                            >
                              <SelectTrigger className="h-8 w-32 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="user">Operator (User)</SelectItem>
                                <SelectItem value="admin">Admin</SelectItem>
                              </SelectContent>
                            </Select>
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
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {isActive ? (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2.5 text-xs text-amber-700 hover:text-amber-800 dark:text-amber-400"
                                  disabled={isBusy || isSelf}
                                  onClick={() =>
                                    void handleUpdate(
                                      user,
                                      { status: 'disabled' },
                                      `Disabled ${user.name || user.contact}.`
                                    )
                                  }
                                >
                                  {isBusy ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Ban className="h-3.5 w-3.5" />
                                  )}
                                  Disable
                                </Button>
                              ) : (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2.5 text-xs text-emerald-700 dark:text-emerald-400"
                                  disabled={isBusy}
                                  onClick={() =>
                                    void handleUpdate(
                                      user,
                                      { status: 'active' },
                                      `Re-enabled ${user.name || user.contact}.`
                                    )
                                  }
                                >
                                  <UserCheck className="h-3.5 w-3.5" />
                                  Enable
                                </Button>
                              )}
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-7 border-destructive/30 px-2.5 text-xs text-destructive hover:bg-destructive hover:text-destructive-foreground"
                                disabled={isBusy || isSelf}
                                title={
                                  isSelf
                                    ? 'You cannot delete your own active admin account'
                                    : `Delete ${user.name || user.username}`
                                }
                                onClick={() => setConfirmDeleteUser(user)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="space-y-3 lg:hidden">
                {filteredUsers.map((user) => {
                  const isSelf = user.uid === currentAdmin?.uid;
                  const isBusy = savingUid === user.uid;
                  const isActive = user.status === 'active';

                  return (
                    <div
                      key={user.uid}
                      className="space-y-3 rounded-lg border border-border bg-card p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-semibold">
                              {user.name || 'Unnamed'}
                            </p>
                            {user.role === 'admin' && (
                              <Badge variant="default" className="text-[10px] px-1.5 py-0">
                                <Shield className="h-2.5 w-2.5" />
                                Admin
                              </Badge>
                            )}
                            {isSelf && (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                You
                              </Badge>
                            )}
                          </div>
                          {user.username && (
                            <p className="font-mono text-xs text-muted-foreground">
                              @{user.username}
                            </p>
                          )}
                          <p className="truncate text-xs text-muted-foreground">
                            {user.contact || user.email}
                          </p>
                        </div>
                        <Badge variant={isActive ? 'pass' : 'fail'}>
                          {isActive ? 'Active' : 'Disabled'}
                        </Badge>
                      </div>

                      <div className="space-y-2">
                        <Select
                          value={user.role}
                          disabled={isBusy || isSelf}
                          onValueChange={(value) =>
                            void handleUpdate(
                              user,
                              { role: value as UserRole },
                              `Updated role for ${user.name || user.contact} to ${value}.`
                            )
                          }
                        >
                          <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="user">Operator (User)</SelectItem>
                            <SelectItem value="admin">Admin</SelectItem>
                          </SelectContent>
                        </Select>

                        <div className="grid grid-cols-2 gap-2">
                          {isActive ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="text-amber-700 hover:text-amber-800 dark:text-amber-400"
                              disabled={isBusy || isSelf}
                              onClick={() =>
                                void handleUpdate(
                                  user,
                                  { status: 'disabled' },
                                  `Disabled ${user.name || user.contact}.`
                                )
                              }
                            >
                              <Ban className="h-3.5 w-3.5" />
                              Disable
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="text-emerald-700 dark:text-emerald-400"
                              disabled={isBusy}
                              onClick={() =>
                                void handleUpdate(
                                  user,
                                  { status: 'active' },
                                  `Re-enabled ${user.name || user.contact}.`
                                )
                              }
                            >
                              <UserCheck className="h-3.5 w-3.5" />
                              Enable
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="border-destructive/30 text-destructive hover:bg-destructive hover:text-destructive-foreground"
                            disabled={isBusy || isSelf}
                            onClick={() => setConfirmDeleteUser(user)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={Boolean(confirmDeleteUser)}
        onOpenChange={(open) => {
          if (!open && !deletingUser) {
            setConfirmDeleteUser(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete User Account?</DialogTitle>
            <DialogDescription>
              This permanently removes the user from the {COMPANY_NAME} directory and revokes portal
              access immediately.
            </DialogDescription>
          </DialogHeader>

          {confirmDeleteUser && (
            <div className="space-y-2 rounded-lg border border-border bg-secondary/40 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-foreground">
                  {confirmDeleteUser.name || 'Unnamed Operator'}
                </span>
                <Badge variant="outline" className="capitalize">
                  {confirmDeleteUser.role}
                </Badge>
              </div>
              {(confirmDeleteUser.username || confirmDeleteUser.contact || confirmDeleteUser.email) && (
                <div className="space-y-0.5 font-mono text-muted-foreground">
                  {confirmDeleteUser.username && <div>@{confirmDeleteUser.username}</div>}
                  {(confirmDeleteUser.contact || confirmDeleteUser.email) && (
                    <div>{confirmDeleteUser.contact || confirmDeleteUser.email}</div>
                  )}
                </div>
              )}
              <p className="pt-1 text-muted-foreground">
                They will be removed from the directory and will no longer be able to access the
                portal. Historical board test logs already recorded by this user remain in history.
              </p>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={deletingUser}
              onClick={() => setConfirmDeleteUser(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={deletingUser}
              onClick={() => void handleDeleteUser()}
            >
              {deletingUser ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4" />
                  Delete User
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
