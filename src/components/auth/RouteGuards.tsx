import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { AlertCircle, Ban, LogOut, RefreshCw, UserX } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';

function FullScreenLoading() {
  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      <PageSkeleton />
    </div>
  );
}

export function UserPublicOnlyRoute({ children }: { children: ReactNode }) {
  const { firebaseUser, profile, loading } = useAuth();

  if (loading) {
    return <FullScreenLoading />;
  }

  if (firebaseUser && profile) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export function UserPortalRoute({ children }: { children: ReactNode }) {
  const { firebaseUser, profile, isDisabled, profileError, loading, signOut, retryProfileListener } =
    useAuth();

  if (loading) {
    return <FullScreenLoading />;
  }

  if (!firebaseUser) {
    return <Navigate to="/login" replace />;
  }

  if (profileError) {
    return (
      <AuthLayout>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertCircle className="h-5 w-5" />
              Profile access error
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <AlertDescription>{profileError}</AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={retryProfileListener}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
            <Button type="button" variant="ghost" className="flex-1" onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </CardFooter>
        </Card>
      </AuthLayout>
    );
  }

  if (!profile) {
    return (
      <AuthLayout>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <UserX className="h-5 w-5" />
              Account Removed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <AlertTitle>Profile not found</AlertTitle>
              <AlertDescription>
                This operator account has been removed by an administrator or has no active profile record.
              </AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter className="flex gap-2">
            <Button type="button" variant="outline" className="flex-1" onClick={retryProfileListener}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button type="button" variant="ghost" className="flex-1" onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </CardFooter>
        </Card>
      </AuthLayout>
    );
  }

  if (isDisabled) {
    return (
      <AuthLayout>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <Ban className="h-5 w-5" />
              Account Disabled
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Alert variant="destructive">
              <AlertTitle>Access revoked</AlertTitle>
              <AlertDescription>
                Your operator account has been disabled by an administrator. Contact your Radinno Labs supervisor for assistance.
              </AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter>
            <Button type="button" variant="outline" className="w-full" onClick={() => void signOut()}>
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
          </CardFooter>
        </Card>
      </AuthLayout>
    );
  }

  return <>{children}</>;
}

export function AdminPortalRoute({ children }: { children: ReactNode }) {
  const { firebaseUser, isAdmin, loading } = useAuth();

  if (loading) {
    return <FullScreenLoading />;
  }

  if (!firebaseUser || !isAdmin) {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
}
