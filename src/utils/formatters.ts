import type { Timestamp } from 'firebase/firestore';

export function toMillis(ts?: Timestamp | null): number {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000;
  return 0;
}

export function formatTanggalId(ts?: Timestamp | Date | number | null, includeTime = false): string {
  if (!ts) return '—';
  let date: Date;
  if (ts instanceof Date) {
    date = ts;
  } else if (typeof ts === 'number') {
    date = new Date(ts);
  } else {
    date = new Date(toMillis(ts));
  }
  if (Number.isNaN(date.getTime())) return '—';

  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  };
  if (includeTime) {
    options.hour = '2-digit';
    options.minute = '2-digit';
  }
  return new Intl.DateTimeFormat('id-ID', options).format(date);
}

export function hitungDetailTenggat(dueAt?: Timestamp | null, nowMs = Date.now()): {
  isOverdue: boolean;
  isDueSoon: boolean;
  overdueDays: number;
  overdueLabel: string;
} {
  const dueMs = toMillis(dueAt);
  if (!dueMs) {
    return { isOverdue: false, isDueSoon: false, overdueDays: 0, overdueLabel: '—' };
  }
  const diffMs = dueMs - nowMs;
  if (diffMs < 0) {
    const absMs = Math.abs(diffMs);
    const days = Math.max(1, Math.ceil(absMs / (1000 * 60 * 60 * 24)));
    const minutes = Math.max(1, Math.floor(absMs / (1000 * 60)));
    const hours = Math.floor(absMs / (1000 * 60 * 60));
    const overdueLabel =
      absMs < 1000 * 60 * 60
        ? `Terlambat ${minutes} menit`
        : absMs < 1000 * 60 * 60 * 24
          ? `Terlambat ${hours} jam`
          : `Terlambat ${days} hari`;
    return {
      isOverdue: true,
      isDueSoon: false,
      overdueDays: days,
      overdueLabel,
    };
  }

  const hoursLeft = Math.ceil(diffMs / (1000 * 60 * 60));
  const daysLeft = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffMs < 1000 * 60 * 60) {
    const minsLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60)));
    return {
      isOverdue: false,
      isDueSoon: true,
      overdueDays: 0,
      overdueLabel: `Jatuh tempo ${minsLeft} menit lagi`,
    };
  }
  if (diffMs <= 1000 * 60 * 60 * 24) {
    return {
      isOverdue: false,
      isDueSoon: true,
      overdueDays: 0,
      overdueLabel: `Jatuh tempo ${hoursLeft} jam lagi`,
    };
  }
  return {
    isOverdue: false,
    isDueSoon: false,
    overdueDays: 0,
    overdueLabel: `Sisa ${daysLeft} hari`,
  };
}

export function formatUkuranFile(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isSafeAssetUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
