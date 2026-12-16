import type { ReadingLog, ReservationStatus } from '../types';

export function todayIsoDate(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface ChartBucket {
  key: string;
  label: string;
  pages: number;
  minutes: number;
  sessions: number;
}

export function buildWeeklyReadingSeries(logs: ReadingLog[], weeks = 8): ChartBucket[] {
  const buckets: ChartBucket[] = [];
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  // Align current week start to Monday
  const day = now.getDay();
  const diffToMon = (day + 6) % 7;
  const currentMon = new Date(now);
  currentMon.setDate(now.getDate() - diffToMon);

  const fmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' });

  for (let i = weeks - 1; i >= 0; i--) {
    const start = new Date(currentMon);
    start.setDate(currentMon.getDate() - i * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const startKey = todayIsoDate(start.getTime());
    const endKey = todayIsoDate(end.getTime());

    let pages = 0;
    let minutes = 0;
    let sessions = 0;
    logs.forEach((log) => {
      if (log.activityDate >= startKey && log.activityDate <= endKey) {
        pages += log.pagesRead;
        minutes += log.minutesSpent;
        sessions += 1;
      }
    });

    buckets.push({
      key: startKey,
      label: fmt.format(start),
      pages,
      minutes,
      sessions,
    });
  }

  return buckets;
}

export function buildMonthlyReadingSeries(logs: ReadingLog[], months = 6): ChartBucket[] {
  const buckets: ChartBucket[] = [];
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('id-ID', { month: 'short', year: '2-digit' });

  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const prefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

    let pages = 0;
    let minutes = 0;
    let sessions = 0;
    logs.forEach((log) => {
      if (log.activityDate.startsWith(prefix)) {
        pages += log.pagesRead;
        minutes += log.minutesSpent;
        sessions += 1;
      }
    });

    buckets.push({
      key: prefix,
      label: fmt.format(d),
      pages,
      minutes,
      sessions,
    });
  }

  return buckets;
}

export function computePeriodComparison(logs: ReadingLog[]) {
  const weekly = buildWeeklyReadingSeries(logs, 2);
  const monthly = buildMonthlyReadingSeries(logs, 2);

  const prevWeek = weekly[0] || { pages: 0, minutes: 0, sessions: 0 };
  const currWeek = weekly[1] || { pages: 0, minutes: 0, sessions: 0 };
  const prevMonth = monthly[0] || { pages: 0, minutes: 0, sessions: 0 };
  const currMonth = monthly[1] || { pages: 0, minutes: 0, sessions: 0 };

  return {
    weekPagesDelta: currWeek.pages - prevWeek.pages,
    weekMinutesDelta: currWeek.minutes - prevWeek.minutes,
    currWeek,
    prevWeek,
    monthPagesDelta: currMonth.pages - prevMonth.pages,
    monthMinutesDelta: currMonth.minutes - prevMonth.minutes,
    currMonth,
    prevMonth,
  };
}

export function formatMinutesLabel(minutes: number): string {
  if (minutes <= 0) return '0 mnt';
  if (minutes < 60) return `${minutes} mnt`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m > 0 ? `${h} j ${m} m` : `${h} jam`;
}

export const RESERVATION_STATUS_META: Record<
  ReservationStatus,
  { label: string; colorClass: string; bgClass: string }
> = {
  pending: {
    label: 'Menunggu',
    colorClass: 'text-[#0369A1]',
    bgClass: 'bg-[#EFF7FC] border-[#BAE6FD]',
  },
  approved: {
    label: 'Disetujui',
    colorClass: 'text-emerald-800',
    bgClass: 'bg-emerald-50 border-emerald-200',
  },
  queued: {
    label: 'Dalam Antrean',
    colorClass: 'text-sky-800',
    bgClass: 'bg-sky-50 border-sky-200',
  },
  ready: {
    label: 'Siap Diambil',
    colorClass: 'text-emerald-900',
    bgClass: 'bg-emerald-50 border-emerald-300',
  },
  rejected: {
    label: 'Ditolak',
    colorClass: 'text-[#B91C1C]',
    bgClass: 'bg-red-50 border-red-200',
  },
  expired: {
    label: 'Kedaluwarsa',
    colorClass: 'text-slate-600',
    bgClass: 'bg-slate-100 border-slate-200',
  },
  cancelled: {
    label: 'Dibatalkan',
    colorClass: 'text-slate-600',
    bgClass: 'bg-slate-100 border-slate-200',
  },
};
