import { COMPANY_NAME } from '@/lib/companyConfig';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  subtitle?: string;
  size?: 'sm' | 'lg';
  className?: string;
}

export function BrandLogo({ subtitle, size = 'sm', className }: BrandLogoProps) {
  const isLarge = size === 'lg';

  return (
    <div
      className={cn(
        'inline-flex min-w-0 items-center',
        isLarge ? 'flex-col gap-1.5 text-center' : 'gap-2.5',
        className
      )}
    >
      <svg
        viewBox="0 0 360 96"
        role="img"
        aria-label={COMPANY_NAME}
        className={cn('w-auto shrink-0 select-none', isLarge ? 'h-14 sm:h-16' : 'h-8 sm:h-9')}
      >
        {/* Left Wing (Cobalt Blue) - 3 concentric arcs */}
        <g fill="#0038A8">
          <path d="M 6 6 C 48 6 70 28 70 72 L 70 90 L 56 90 L 56 72 C 56 36 39 20 6 20 Z" />
          <path d="M 6 28 C 35 28 50 43 50 72 L 50 90 L 36 90 L 36 72 C 36 51 27 42 6 42 Z" />
          <path d="M 6 50 C 23 50 30 58 30 74 L 30 90 L 16 90 L 16 74 C 16 66 13 64 6 64 Z" />
        </g>

        {/* Right Wing (Teal) - 3 concentric arcs */}
        <g fill="#00C8B8">
          <path d="M 118 6 C 76 6 54 28 54 72 L 54 90 L 68 90 L 68 72 C 68 36 85 20 118 20 Z" />
          <path d="M 118 28 C 89 28 74 43 74 72 L 74 90 L 88 90 L 88 72 C 88 51 97 42 118 42 Z" />
          <path d="M 118 50 C 101 50 94 58 94 74 L 94 90 L 108 90 L 108 74 C 108 66 111 64 118 64 Z" />
        </g>

        {/* Re-draw top blue outer wing overlap to match the interlocking brand mark */}
        <path
          d="M 6 6 C 48 6 70 28 70 72 L 70 90 L 56 90 L 56 72 C 56 36 39 20 6 20 Z"
          fill="#0038A8"
        />

        {/* Stacked Wordmark */}
        <text
          x="136"
          y="44"
          fill="currentColor"
          className="text-foreground"
          fontFamily="Inter, system-ui, -apple-system, sans-serif"
          fontWeight="800"
          fontSize="40"
          letterSpacing="1"
        >
          RADINNO
        </text>
        <text
          x="136"
          y="87"
          fill="currentColor"
          className="text-foreground"
          fontFamily="Inter, system-ui, -apple-system, sans-serif"
          fontWeight="800"
          fontSize="40"
          letterSpacing="1"
        >
          LABS
        </text>
      </svg>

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
