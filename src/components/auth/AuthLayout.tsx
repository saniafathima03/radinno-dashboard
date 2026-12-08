import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/layout/BrandLogo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

interface AuthLayoutProps {
  children: ReactNode;
  subtitle?: string;
}

export function AuthLayout({ children, subtitle }: AuthLayoutProps) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-background p-4 text-foreground sm:p-6">
      <div className="fixed right-4 top-4 z-20">
        <ThemeToggle />
      </div>

      <div className="flex w-full max-w-md flex-col items-center gap-6">
        <BrandLogo size="lg" subtitle={subtitle} />
        <div className="w-full">{children}</div>
      </div>
    </div>
  );
}
