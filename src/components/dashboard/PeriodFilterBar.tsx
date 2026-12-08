import { Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { PeriodPreset } from '@/types/domain';

interface PeriodFilterBarProps {
  preset: PeriodPreset;
  onPresetChange: (preset: PeriodPreset) => void;
  customStart: string;
  customEnd: string;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
  startKey: string;
  endKey: string;
}

const PRESET_OPTIONS: ReadonlyArray<{ value: PeriodPreset; label: string }> = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
  { value: 'custom', label: 'Custom' },
];

export function PeriodFilterBar({
  preset,
  onPresetChange,
  customStart,
  customEnd,
  onCustomStartChange,
  onCustomEndChange,
  startKey,
  endKey,
}: PeriodFilterBarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Period filter">
          {PRESET_OPTIONS.map((option) => {
            const active = preset === option.value;
            return (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={active ? 'default' : 'outline'}
                className={cn('h-8 px-3 text-xs sm:text-sm')}
                onClick={() => onPresetChange(option.value)}
              >
                {option.label}
              </Button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Calendar className="h-3.5 w-3.5 shrink-0" />
          <span className="font-mono">
            {startKey === endKey ? startKey : `${startKey} → ${endKey}`}
          </span>
        </div>
      </div>

      {preset === 'custom' && (
        <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2 md:max-w-md">
          <div className="space-y-1">
            <Label htmlFor="custom-start-date" className="text-xs">
              Start Date
            </Label>
            <Input
              id="custom-start-date"
              type="date"
              value={customStart}
              max={customEnd || undefined}
              onChange={(e) => onCustomStartChange(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="custom-end-date" className="text-xs">
              End Date
            </Label>
            <Input
              id="custom-end-date"
              type="date"
              value={customEnd}
              min={customStart || undefined}
              onChange={(e) => onCustomEndChange(e.target.value)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
