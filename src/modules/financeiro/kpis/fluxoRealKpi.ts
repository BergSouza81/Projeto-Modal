type StatementLike = {
  type?: string | null;
  statementType?: string | null;
  statementTypeNotes?: string | null;
  description?: string | null;
};

type AggregateCashFlowParams<TStatement> = {
  statements: TStatement[];
  start: Date;
  end: Date;
  getDate: (statement: TStatement) => Date | null;
  getAmount: (statement: TStatement) => number;
  isOutflow: (statement: TStatement) => boolean;
  isOperational?: (statement: TStatement) => boolean;
};

function normalizeText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();
}

export function isOperationalStatement(statement: StatementLike) {
  const raw = `${statement.type ?? ''} ${statement.statementType ?? ''} ${statement.statementTypeNotes ?? ''} ${statement.description ?? ''}`;
  const text = normalizeText(raw);

  if (/(TRANSFER|TRANSF|SALDO\s*INICIAL|AJUSTE|APLICA|RESGATE|ESTORNO\s*INTERNO)/.test(text)) {
    return false;
  }

  return true;
}

export function aggregateOperationalCashFlow<TStatement>({
  statements,
  start,
  end,
  getDate,
  getAmount,
  isOutflow,
  isOperational,
}: AggregateCashFlowParams<TStatement>) {
  const isOperationalFn = isOperational ?? (() => true);

  let entradas = 0;
  let saidas = 0;

  for (const statement of statements) {
    const date = getDate(statement);
    if (!date || date < start || date > end) {
      continue;
    }

    if (!isOperationalFn(statement)) {
      continue;
    }

    const amount = getAmount(statement);
    if (isOutflow(statement)) {
      saidas += amount;
    } else {
      entradas += amount;
    }
  }

  return {
    entradas,
    saidas,
    fluxoReal: entradas - saidas,
  };
}
