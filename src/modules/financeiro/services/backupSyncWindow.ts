export type BackupSyncWindow = {
  startDate: string;
  endDate: string;
};

export type BackupSyncWindowOptions = {
  hasCache: boolean;
  now?: Date;
  days?: number;
  minDate: string;
  maxDate: string;
};

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function clampIsoDate(value: string, minDate: string, maxDate: string) {
  if (value < minDate) return minDate;
  if (value > maxDate) return maxDate;
  return value;
}

export function buildBackupSyncWindow({
  hasCache,
  now = new Date(),
  days = 3,
  minDate,
  maxDate,
}: BackupSyncWindowOptions): BackupSyncWindow {
  const endDate = clampIsoDate(toIsoDate(now), minDate, maxDate);

  if (!hasCache) {
    return {
      startDate: minDate,
      endDate: maxDate,
    };
  }

  const start = new Date(now);
  start.setDate(start.getDate() - days);

  return {
    startDate: clampIsoDate(toIsoDate(start), minDate, maxDate),
    endDate,
  };
}