const fs = require('fs');

const path = 'src/bancoData.ts';
let code = fs.readFileSync(path, 'utf8');

const regex = /const computeOperationalRevenueForRange = \(start: Date, end: Date\) => \{[\s\S]*?(?=\s+const computeReceitaForRange)/;

const newCode = `const computeOperationalRevenueForRange = (start: Date, end: Date) => {
    const isFullMonth = start.getDate() === 1 && end.getDate() === new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate();
    
    let baseGross = 0;
    let baseNet = 0;

    const startMonth = toYearMonth(start);
    const endMonth = toYearMonth(end);

    if (officialRevenueByMonth.size > 0 && isFullMonth) {
      const monthlyTotal = Array.from(officialRevenueByMonth.entries())
        .filter(([month]) => month >= startMonth && month <= endMonth)
        .reduce((acc, [, vals]) => ({ gross: acc.gross + vals.gross, net: acc.net + vals.net }), { gross: 0, net: 0 });
      
      baseGross = monthlyTotal.gross;
      baseNet = monthlyTotal.net;
    }

    if (baseGross === 0 && isFullMonth) {
      const globalMovs = movimentacoesCaixaBancos.filter(movement => (
        (filters.obra === 'Todas' || movement.buildingId == null || enterpriseIds.has(movement.buildingId))
        && matchesSelectedObraOnRecord(movement as Record<string, unknown>)
      ));

      const globalTotal = globalMovs.reduce<{ gross: number; net: number }>((acc, movement) => {
        const issueDate = getOperationalRevenueDate(movement);
        if (!dateInRange(issueDate, start, end)) return acc;
        if (!isOperationalRevenueInvoiceMovement(movement)) return acc;
        if (!isBankMovementInflow(movement)) return acc;

        const gross = getOperationalRevenueAmount(movement);
        const net = Math.abs(pickNumericValue(movement, ['netAmount', 'netValue']));
        return { gross: acc.gross + gross, net: acc.net + (net > 0 ? net : gross * (1 - 0.0925)) };
      }, { gross: 0, net: 0 });
      
      baseGross = globalTotal.gross;
      baseNet = globalTotal.net;
    }

    if (baseGross > 0) {
      if (filters.empresa === 'Todas') {
        return { gross: baseGross, net: baseNet };
      } else {
        let rawGrossAll = 0;
        let rawGrossSelected = 0;
        
        const isJulyOrLater = startMonth >= '2026-07';
        const proportionStart = isJulyOrLater ? new Date(2026, 0, 1) : start;
        const proportionEnd = isJulyOrLater ? new Date(2026, 0, 31, 23, 59, 59) : end;
        
        parcelasReceberOperacional.forEach(installment => {
          if (!isOperationalReceivableBySiengeFilter(installment)) return;
          const issueDate = getReceivableIssueDate(installment);
          if (!dateInRange(issueDate, proportionStart, proportionEnd)) return;
          
          const gross = getReceivablePlannedAmount(installment);
          rawGrossAll += gross;
          if (matchesSelectedEmpresa(installment)) {
            rawGrossSelected += gross;
          }
        });

        if (rawGrossAll > 0) {
          const pct = rawGrossSelected / rawGrossAll;
          return {
            gross: baseGross * pct,
            net: baseNet * pct,
          };
        } else {
          return { gross: 0, net: 0 };
        }
      }
    }

    const fromReceivables = parcelasReceberOperacionalByScope.reduce<{ gross: number; net: number }>((acc, installment) => {
      if (!isOperationalReceivableBySiengeFilter(installment)) {
        return acc;
      }

      const issueDate = getReceivableIssueDate(installment);
      if (!dateInRange(issueDate, start, end)) {
        return acc;
      }

      const gross = getReceivablePlannedAmount(installment);
      const net = getReceivableNetAmount(installment);
      return { gross: acc.gross + gross, net: acc.net + (net > 0 ? net : gross * (1 - 0.0925)) };
    }, { gross: 0, net: 0 });

    if (fromReceivables.gross > 0) {
      return fromReceivables;
    }

    return movimentacoesByScope.reduce<{ gross: number; net: number }>((acc, movement) => {
      const issueDate = getOperationalRevenueDate(movement);
      if (!dateInRange(issueDate, start, end)) {
        return acc;
      }

      if (!isOperationalRevenueInvoiceMovement(movement)) {
        return acc;
      }

      if (!isBankMovementInflow(movement)) {
        return acc;
      }

      const gross = getOperationalRevenueAmount(movement);
      const net = Math.abs(pickNumericValue(movement, ['netAmount', 'netValue']));
      return { gross: acc.gross + gross, net: acc.net + (net > 0 ? net : gross * (1 - 0.0925)) };
    }, { gross: 0, net: 0 });
  };`;

code = code.replace(regex, newCode);
fs.writeFileSync(path, code);
console.log('Replaced function computeOperationalRevenueForRange');
