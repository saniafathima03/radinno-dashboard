import type { PeriodPreset } from '@/types/domain';

export function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

export function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

export function parseDateInput(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

export function getPeriodRange(
  preset: PeriodPreset,
  customStartKey?: string,
  customEndKey?: string,
  referenceDate = new Date()
): { start: Date; end: Date; startKey: string; endKey: string } {
  const todayStart = startOfDay(referenceDate);
  const todayEnd = endOfDay(referenceDate);

  let start = todayStart;
  let end = todayEnd;

  switch (preset) {
    case 'day': {
      start = todayStart;
      end = todayEnd;
      break;
    }
    case 'week': {
      // Current week starting Monday through today (or Sunday end)
      const dayOfWeek = todayStart.getDay(); // 0=Sun, 1=Mon
      const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
      start = new Date(todayStart);
      start.setDate(todayStart.getDate() - diffToMonday);
      end = todayEnd;
      break;
    }
    case 'month': {
      start = new Date(todayStart.getFullYear(), todayStart.getMonth(), 1, 0, 0, 0, 0);
      end = todayEnd;
      break;
    }
    case 'year': {
      start = new Date(todayStart.getFullYear(), 0, 1, 0, 0, 0, 0);
      end = todayEnd;
      break;
    }
    case 'custom': {
      const parsedStart = customStartKey ? startOfDay(parseDateInput(customStartKey)) : todayStart;
      const parsedEnd = customEndKey ? endOfDay(parseDateInput(customEndKey)) : todayEnd;
      if (parsedStart <= parsedEnd) {
        start = parsedStart;
        end = parsedEnd;
      } else {
        start = startOfDay(parsedEnd);
        end = endOfDay(parsedStart);
      }
      break;
    }
  }

  return {
    start,
    end,
    startKey: formatDateKey(start),
    endKey: formatDateKey(end),
  };
}

export function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

export function formatTimestamp(
  value?: { toDate?: () => Date } | null,
  fallback = 'Just now'
): string {
  if (!value || typeof value.toDate !== 'function') {
    return fallback;
  }
  const date = value.toDate();
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return fallback;
  }
  return formatDateTime(date);
}
