import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Building2,
  ChevronDown,
  Cpu,
  DatabaseZap,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Radio,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Separator } from '@/components/ui/separator';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { useAuth } from '@/contexts/AuthContext';
import { useCompany } from '@/contexts/CompanyContext';
import { COMPANY_NAME } from '@/lib/companyConfig';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
}

const adminNavItems: NavItem[] = [
  { label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard },
  { label: 'Products', to: '/admin/products', icon: Package },
  { label: 'Users', to: '/admin/users', icon: Users },
  { label: 'Test Stations', to: '/admin/stations', icon: Cpu },
  { label: 'Demo Tools', to: '/admin/demo', icon: DatabaseZap },
];

function getInitials(name?: string, email?: string) {
  const source = (name || email || 'A').trim();
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { profile, firebaseUser, signOut } = useAuth();
  const { liveConnected } = useCompany();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const currentNav = adminNavItems.find((item) => location.pathname.startsWith(item.to));
  const pageTitle = location.pathname.startsWith('/admin/boards/')
    ? 'Board Details'
    : (currentNav?.label ?? 'Admin Dashboard');

  const displayName = profile?.name || firebaseUser?.displayName || 'Admin';
  const displayContact = profile?.contact || profile?.email || firebaseUser?.email || '';
  const initials = getInitials(displayName, displayContact);

  const handleSignOut = async () => {
    await signOut();
    navigate('/admin', { replace: true });
  };

  const renderNavContent = () => (
    <div className="flex h-full flex-col">
      <div className="flex h-14 items-center px-4">
        <BrandLogo />
      </div>

      <Separator />

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4" aria-label="Admin navigation">
        <div className="space-y-1">
          <p className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Administration
          </p>
          {adminNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-accent text-accent-foreground'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>

      <Separator />

      <div className="p-3">
        <div className="rounded-lg border border-border bg-secondary/50 p-3">
          <div className="flex items-center justify-between gap-2 text-xs font-medium">
            <span className="flex items-center gap-1.5">
              <Activity className="h-3.5 w-3.5 text-primary" />
              <span>{COMPANY_NAME}</span>
            </span>
            <Badge variant="default" className="text-[10px] px-1.5 py-0">
              Admin
            </Badge>
          </div>
          <p className="mt-1 truncate text-[11px] text-muted-foreground">
            Full verification &amp; management access
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-clip bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-card lg:block">
        <div className="sticky top-0 h-screen">{renderNavContent()}</div>
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-64 max-w-[80vw] flex-col border-r border-border bg-card shadow-xl">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-2 top-2.5"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </Button>
            {renderNavContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-card/95 px-3 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0 lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <h1 className="truncate text-base font-semibold sm:text-lg">{pageTitle}</h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge variant="outline" className="hidden md:inline-flex gap-1.5">
              <Building2 className="h-3 w-3 text-primary" />
              <span>{COMPANY_NAME}</span>
            </Badge>

            <Badge
              variant={liveConnected ? 'pass' : 'secondary'}
              className="hidden sm:inline-flex"
            >
              <Radio className={cn('h-3 w-3', liveConnected && 'animate-pulse')} />
              <span>{liveConnected ? 'Live' : 'Standby'}</span>
            </Badge>

            <ThemeToggle />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 px-2.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">
                    {initials}
                  </span>
                  <span className="hidden max-w-[120px] truncate sm:inline">{displayName}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-medium text-foreground">{displayName}</p>
                      <Badge variant="default" className="text-[10px] px-1.5 py-0">
                        <Shield className="h-2.5 w-2.5" />
                        Admin
                      </Badge>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">{displayContact}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => void handleSignOut()}
                  className="text-destructive focus:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Sign Out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-3 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
