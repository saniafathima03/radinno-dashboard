import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { getFirebaseErrorMessage } from '@/lib/authErrors';
import { COMPANY_NAME } from '@/lib/companyConfig';
import { signInWithIdentifier } from '@/services/authService';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const { firebaseUser, profile, isAdmin, loading, signOut } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && isAdmin) {
      navigate('/admin/dashboard', { replace: true });
    }
  }, [isAdmin, loading, navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!identifier.trim() || !password) {
      setError('Please enter your administrator email or username and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithIdentifier(identifier, password);
      // AuthContext listener will update profile; if non-admin, notice below handles it cleanly
    } catch (err) {
      setError(getFirebaseErrorMessage(err, 'Unable to sign in to Admin Portal.'));
    } finally {
      setSubmitting(false);
    }
  };

  const signedInNonAdmin = Boolean(!loading && firebaseUser && !isAdmin);
  const isDisabledAccount = profile?.status === 'disabled';
  const isRemovedAccount = Boolean(firebaseUser && !profile);

  return (
    <AuthLayout subtitle={`${COMPANY_NAME} • Administrator Portal`}>
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <CardTitle className="text-xl">Admin Sign In</CardTitle>
          </div>
          <CardDescription>
            Sign in with an administrator account to verify board tests, view telemetry analytics, and manage {COMPANY_NAME} stations and users.
          </CardDescription>
        </CardHeader>

        <form onSubmit={handleSubmit} noValidate>
          <CardContent className="space-y-4">
            {signedInNonAdmin && (
              <Alert variant={isDisabledAccount || isRemovedAccount ? 'destructive' : 'warning'}>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>
                  {isRemovedAccount
                    ? 'Account removed'
                    : isDisabledAccount
                      ? 'Account disabled'
                      : 'Administrator privileges required'}
                </AlertTitle>
                <AlertDescription className="space-y-2">
                  <p>
                    {isRemovedAccount ? (
                      <>
                        The signed-in account (
                        <strong>{firebaseUser?.email || firebaseUser?.uid}</strong>) has been removed
                        from the {COMPANY_NAME} user directory. Sign out below to sign in with an
                        active administrator account.
                      </>
                    ) : isDisabledAccount ? (
                      `The signed-in account (${profile?.name || profile?.username || firebaseUser?.email}) is disabled.`
                    ) : (
                      <>
                        You are currently signed in as{' '}
                        <strong>{profile?.name || profile?.username || firebaseUser?.email}</strong> (role:{' '}
                        <span className="font-mono">{profile?.role ?? 'user'}</span>). Sign in with an active administrator account below.
                      </>
                    )}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void signOut()}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out Current Account
                  </Button>
                </AlertDescription>
              </Alert>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="admin-identifier">Admin Email or Username</Label>
              <Input
                id="admin-identifier"
                type="text"
                autoComplete="username"
                placeholder="admin@radinno.com"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                disabled={submitting}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="admin-password">Password</Label>
              <div className="relative">
                <Input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  className="pr-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-3">
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Verifying admin access...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Sign In to Admin Portal
                </>
              )}
            </Button>

            <Link
              to="/login"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              <ArrowLeft className="h-3 w-3" />
              Back to Operator Sign In
            </Link>
          </CardFooter>
        </form>
      </Card>
    </AuthLayout>
  );
}
