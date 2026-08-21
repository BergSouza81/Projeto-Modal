export function getMostRecentSyncAt(candidates: Array<string | null | undefined>): string | null {
  let mostRecent: string | null = null;
  let mostRecentTime = Number.NEGATIVE_INFINITY;

  for (const candidate of candidates) {
    if (!candidate) continue;
    const time = new Date(candidate).getTime();
    if (Number.isNaN(time)) continue;

    if (time > mostRecentTime) {
      mostRecentTime = time;
      mostRecent = candidate;
    }
  }

  return mostRecent;
}

export function formatLastUpdatedAt(value: string | null | undefined): string {
  if (!value) {
    return 'Sem atualização';
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return 'Sem atualização';
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(parsed);
}
