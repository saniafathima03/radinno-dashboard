import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  AdminPortalRoute,
  UserPortalRoute,
  UserPublicOnlyRoute,
} from '@/components/auth/RouteGuards';
import { AppShell } from '@/components/layout/AppShell';
import { PageSkeleton } from '@/components/layout/PageSkeleton';
import { UserShell } from '@/components/layout/UserShell';
import { AuthProvider } from '@/contexts/AuthContext';
import { CompanyProvider } from '@/contexts/CompanyContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { isFirebaseConfigured, missingFirebaseEnvKeys } from '@/lib/firebase';

const LoginPage = lazy(() => import('@/pages/LoginPage'));
const SignupPage = lazy(() => import('@/pages/SignupPage'));
const UserDashboardPage = lazy(() => import('@/pages/UserDashboardPage'));
const UserReviewListPage = lazy(() => import('@/pages/UserReviewListPage'));
const UserProductReviewPage = lazy(() => import('@/pages/UserProductReviewPage'));

const AdminLoginPage = lazy(() => import('@/pages/AdminLoginPage'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const BoardDetailPage = lazy(() => import('@/pages/BoardDetailPage'));
const AdminProductsPage = lazy(() => import('@/pages/AdminProductsPage'));
const AdminUsersPage = lazy(() => import('@/pages/AdminUsersPage'));
const AdminStationsPage = lazy(() => import('@/pages/AdminStationsPage'));
const AdminDemoToolsPage = lazy(() => import('@/pages/AdminDemoToolsPage'));

function UserLayout() {
  return (
    <UserPortalRoute>
      <UserShell>
        <Suspense fallback={<PageSkeleton />}>
          <Outlet />
        </Suspense>
      </UserShell>
    </UserPortalRoute>
  );
}

function AdminLayout() {
  return (
    <AdminPortalRoute>
      <CompanyProvider>
        <AppShell>
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </AppShell>
      </CompanyProvider>
    </AdminPortalRoute>
  );
}

export function App() {
  if (!isFirebaseConfigured) {
    return (
      <ThemeProvider>
        <div className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
          <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-sm space-y-3">
            <h1 className="text-lg font-semibold text-destructive">Firebase Configuration Missing</h1>
            <p className="text-sm text-muted-foreground">
              Copy <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">.env.example</code> to{' '}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">.env</code> and populate all{' '}
              <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">VITE_FIREBASE_*</code> variables.
            </p>
            <p className="rounded-md bg-muted p-2.5 font-mono text-xs text-muted-foreground">
              Missing keys: {missingFirebaseEnvKeys.join(', ')}
            </p>
          </div>
        </div>
      </ThemeProvider>
    );
  }

  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense
              fallback={
                <div className="mx-auto max-w-6xl p-4 sm:p-6">
                  <PageSkeleton />
                </div>
              }
            >
              <Routes>
                {/* Operator / User Portal */}
                <Route
                  path="/login"
                  element={
                    <UserPublicOnlyRoute>
                      <LoginPage />
                    </UserPublicOnlyRoute>
                  }
                />
                <Route
                  path="/signup"
                  element={
                    <UserPublicOnlyRoute>
                      <SignupPage />
                    </UserPublicOnlyRoute>
                  }
                />
                <Route element={<UserLayout />}>
                  <Route path="/" element={<UserDashboardPage />} />
                  <Route path="/review" element={<UserReviewListPage />} />
                  <Route path="/review/:productId" element={<UserProductReviewPage />} />
                </Route>

                {/* Separate Admin Portal */}
                <Route path="/admin" element={<AdminLoginPage />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route path="dashboard" element={<DashboardPage />} />
                  <Route path="products" element={<AdminProductsPage />} />
                  <Route path="boards/:serialNumber" element={<BoardDetailPage />} />
                  <Route path="users" element={<AdminUsersPage />} />
                  <Route path="stations" element={<AdminStationsPage />} />
                  <Route path="demo" element={<AdminDemoToolsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
