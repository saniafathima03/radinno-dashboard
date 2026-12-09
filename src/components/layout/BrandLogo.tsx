import radinnoLogoDark from '@/assets/radinno-logo-dark.png';
import radinnoLogoLight from '@/assets/radinno-logo.png';
import { useTheme } from '@/contexts/ThemeContext';
import { COMPANY_NAME } from '@/lib/companyConfig';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  subtitle?: string;
  size?: 'sm' | 'lg';
  className?: string;
}

export function BrandLogo({ subtitle, size = 'sm', className }: BrandLogoProps) {
  const { theme } = useTheme();
  const isLarge = size === 'lg';

  return (
    <div
      className={cn(
        'inline-flex min-w-0 items-center',
        isLarge ? 'flex-col gap-1.5 text-center' : 'gap-2.5',
        className
      )}
    >
      <img
        src={theme === 'dark' ? radinnoLogoDark : radinnoLogoLight}
        alt={COMPANY_NAME}
        className={cn(
          'w-auto shrink-0 select-none object-contain',
          isLarge ? 'h-14 sm:h-16' : 'h-8 sm:h-9'
        )}
        draggable={false}
      />

      {subtitle && (
        <p
          className={cn(
            'truncate text-xs font-medium text-muted-foreground',
            isLarge ? 'block' : 'hidden xl:block'
          )}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}
