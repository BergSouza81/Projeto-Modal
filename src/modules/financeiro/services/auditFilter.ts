import { AuditEntry, AuditModule } from '../../../types';

type AuditFilterModule = 'Todos' | AuditModule;

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function filterAuditEntries(
  entries: AuditEntry[],
  moduleFilter: AuditFilterModule,
  searchTerm: string,
): AuditEntry[] {
  const normalizedSearch = normalizeText(searchTerm);

  return entries.filter(entry => {
    if (moduleFilter !== 'Todos' && entry.module !== moduleFilter) {
      return false;
    }

    if (!normalizedSearch) {
      return true;
    }

    const haystack = normalizeText([
      entry.module,
      entry.title,
      entry.description,
      entry.timestamp,
      ...(entry.details ?? []).flatMap(item => [item.label, item.value]),
      JSON.stringify(entry.rawTransactions ?? []),
    ].join(' '));

    return haystack.includes(normalizedSearch);
  });
}
