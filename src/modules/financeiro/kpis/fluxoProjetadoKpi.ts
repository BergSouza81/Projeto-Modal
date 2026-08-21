type MovementLike = {
  type?: string | null;
  movementType?: string | null;
  entryType?: string | null;
  statementType?: string | null;
  statementTypeNotes?: string | null;
  description?: string | null;
};

type AggregateProjectedReceiptsParams<TMovement> = {
  movements: TMovement[];
  start: Date;
  end: Date;
  getProjectionDate: (movement: TMovement) => Date | null;
  getAmount: (movement: TMovement) => number;
  isInflow: (movement: TMovement) => boolean;
  isProjectedOperational?: (movement: TMovement) => boolean;
};

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export function isProjectedOperationalMovement(movement: MovementLike) {
  const raw = `${movement.type ?? ''} ${movement.movementType ?? ''} ${movement.entryType ?? ''} ${movement.statementType ?? ''} ${movement.statementTypeNotes ?? ''} ${movement.description ?? ''}`;
  const text = normalizeText(raw);

  if (/(TRANSFER|TRANSF|AJUSTE|APLICA|RESGATE|ESTORNO\s*INTERNO|SAQUE\s*BANCARIO|SALDO\s*INICIAL)/.test(text)) {
    return false;
  }

  return true;
}

export function aggregateProjectedReceipts<TMovement>({
  movements,
  start,
  end,
  getProjectionDate,
  getAmount,
  isInflow,
  isProjectedOperational,
}: AggregateProjectedReceiptsParams<TMovement>) {
  const isProjectedOperationalFn = isProjectedOperational ?? (() => true);

  return movements.reduce((sum, movement) => {
    const projectionDate = getProjectionDate(movement);
    if (!projectionDate || projectionDate < start || projectionDate > end) {
      return sum;
    }

    if (!isInflow(movement)) {
      return sum;
    }

    if (!isProjectedOperationalFn(movement)) {
      return sum;
    }

    return sum + Math.abs(getAmount(movement));
  }, 0);
}
