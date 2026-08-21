"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildCashFlowData = buildCashFlowData;
var date_fns_1 = require("date-fns");
var locale_1 = require("date-fns/locale");
function buildCashFlowData(snapshot, startDateStr, endDateStr, filters) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m;
    var financeiro = ((_a = snapshot === null || snapshot === void 0 ? void 0 : snapshot.financeiro) === null || _a === void 0 ? void 0 : _a.datasets) || {};
    // Real data parsing from Sienge payload using actual endpoints
    var receivablesRaw = __spreadArray(__spreadArray(__spreadArray([], (((_b = financeiro.contasReceberParcelas) === null || _b === void 0 ? void 0 : _b.items) || []), true), (((_c = financeiro.contasReceberOperacional) === null || _c === void 0 ? void 0 : _c.items) || []), true), (((_d = snapshot === null || snapshot === void 0 ? void 0 : snapshot.receivables) === null || _d === void 0 ? void 0 : _d.items) || []), true);
    var payablesRaw = __spreadArray(__spreadArray(__spreadArray([], (((_e = financeiro.contasPagarParcelas) === null || _e === void 0 ? void 0 : _e.items) || []), true), (((_f = financeiro.notasFiscaisCompra) === null || _f === void 0 ? void 0 : _f.items) || []), true), (((_g = snapshot === null || snapshot === void 0 ? void 0 : snapshot.payables) === null || _g === void 0 ? void 0 : _g.items) || []), true);
    // Remove duplicatas
    var recMap = new Map();
    receivablesRaw.forEach(function (r) {
        var id = r.id || r.documentId || r.movementId;
        if (id)
            recMap.set(id, r);
        else
            recMap.set(Math.random(), r);
    });
    var receivables = Array.from(recMap.values());
    var payMap = new Map();
    payablesRaw.forEach(function (p) {
        var id = p.id || p.documentId || p.movementId || p.billId || p.sequentialNumber;
        if (id)
            payMap.set(id, p);
        else
            payMap.set(Math.random(), p);
    });
    var payables = Array.from(payMap.values());
    var movements = ((_h = snapshot === null || snapshot === void 0 ? void 0 : snapshot.movements) === null || _h === void 0 ? void 0 : _h.items) || [];
    var balances = ((_l = (_k = (_j = snapshot === null || snapshot === void 0 ? void 0 : snapshot.financeiro) === null || _j === void 0 ? void 0 : _j.datasets) === null || _k === void 0 ? void 0 : _k.saldosContas) === null || _l === void 0 ? void 0 : _l.items) || ((_m = snapshot === null || snapshot === void 0 ? void 0 : snapshot.balances) === null || _m === void 0 ? void 0 : _m.items) || [];
    var today = new Date();
    var saldoInicial = 0;
    balances.forEach(function (b) { return saldoInicial += (b.balance || 0); });
    var entradasPrev = 0;
    var recebimentosHoje = 0;
    var agingReceber = { vencidas: 0, d30: 0, d60: 0, d90: 0, d90plus: 0 };
    receivables.forEach(function (r) {
        var amount = r.balance || r.amount || r.valor || r.value || 0;
        if (amount === 0)
            return;
        entradasPrev += amount;
        var dueDateStr = r.dueDate || r.date || r.issueDate;
        if (dueDateStr) {
            var due = (0, date_fns_1.parseISO)(dueDateStr);
            var diff = (0, date_fns_1.differenceInDays)(due, today);
            if (diff === 0)
                recebimentosHoje += amount;
            if (diff < 0)
                agingReceber.vencidas += amount;
            else if (diff <= 30)
                agingReceber.d30 += amount;
            else if (diff <= 60)
                agingReceber.d60 += amount;
            else if (diff <= 90)
                agingReceber.d90 += amount;
            else
                agingReceber.d90plus += amount;
        }
    });
    var saidasPrev = 0;
    var pagamentosHoje = 0;
    var agingPagar = { vencidas: 0, d30: 0, d60: 0, d90: 0, d90plus: 0 };
    payables.forEach(function (p) {
        var amount = p.balance || p.amount || p.valor || p.value || p.itemsTotalAmount || 0;
        if (amount === 0)
            return;
        saidasPrev += amount;
        var dueDateStr = p.dueDate || p.date || p.issueDate || p.movementDate;
        if (dueDateStr) {
            var due = (0, date_fns_1.parseISO)(dueDateStr);
            var diff = (0, date_fns_1.differenceInDays)(due, today);
            if (diff === 0)
                pagamentosHoje += amount;
            if (diff < 0)
                agingPagar.vencidas += amount;
            else if (diff <= 30)
                agingPagar.d30 += amount;
            else if (diff <= 60)
                agingPagar.d60 += amount;
            else if (diff <= 90)
                agingPagar.d90 += amount;
            else
                agingPagar.d90plus += amount;
        }
    });
    var saldoPrev = saldoInicial + entradasPrev - saidasPrev;
    var necessidadeCaixa = saldoPrev < 0 ? saldoPrev : 0;
    var fmt = function (val) { return "R$ ".concat(val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })); };
    var newKpis = {
        saldoInicial: fmt(saldoInicial),
        entradasPrevistas: fmt(entradasPrev),
        saidasPrevistas: fmt(saidasPrev),
        saldoPrevisto: fmt(saldoPrev),
        recebimentosHoje: fmt(recebimentosHoje),
        pagamentosHoje: fmt(pagamentosHoje),
        saldoDisponivel: fmt(saldoInicial),
        necessidadeCaixa: fmt(necessidadeCaixa),
    };
    // Because the actual data might be completely empty, we will return empty table structures.
    // In a real scenario, we would map the days between startDate and endDate.
    // Process Tables
    var dailyTable = [];
    var weeklyTable = [];
    var monthlyTable = [];
    if (startDateStr && endDateStr) {
        var curr = (0, date_fns_1.parseISO)(startDateStr);
        var end = (0, date_fns_1.parseISO)(endDateStr);
        var currentBalance = saldoInicial;
        // Monthly aggregation map
        var monthsMap = new Map();
        // Weekly aggregation map 
        var weeksMap = new Map();
        // Map all movements by day
        var dayMap_1 = new Map();
        receivables.forEach(function (r) {
            var amount = r.balance || r.amount || r.valor || r.value || 0;
            if (amount === 0)
                return;
            var dueDateStr = r.dueDate || r.date || r.issueDate;
            if (dueDateStr) {
                var d = dueDateStr.split('T')[0];
                var ex = dayMap_1.get(d) || { entradas: 0, saidas: 0 };
                ex.entradas += amount;
                dayMap_1.set(d, ex);
            }
        });
        payables.forEach(function (p) {
            var amount = p.balance || p.amount || p.valor || p.value || p.itemsTotalAmount || 0;
            if (amount === 0)
                return;
            var dueDateStr = p.dueDate || p.date || p.issueDate || p.movementDate;
            if (dueDateStr) {
                var d = dueDateStr.split('T')[0];
                var ex = dayMap_1.get(d) || { entradas: 0, saidas: 0 };
                ex.saidas += amount;
                dayMap_1.set(d, ex);
            }
        });
        // Generate daily sequence up to 10 days for performance in UI
        var daysToGen = Math.min((0, date_fns_1.differenceInDays)(end, curr) + 1, 31);
        for (var i = 0; i < daysToGen; i++) {
            var d = (0, date_fns_1.addDays)(curr, i);
            var dateStr = (0, date_fns_1.format)(d, 'yyyy-MM-dd');
            var dayData = dayMap_1.get(dateStr) || { entradas: 0, saidas: 0 };
            currentBalance = currentBalance + dayData.entradas - dayData.saidas;
            dailyTable.push({
                data: (0, date_fns_1.format)(d, 'dd/MM (E)', { locale: locale_1.ptBR }),
                entradas: dayData.entradas,
                saidas: dayData.saidas,
                saldoDia: dayData.entradas - dayData.saidas,
                saldoAcumulado: currentBalance
            });
            // Aggregate Weekly
            var weekStr = "Semana ".concat(Math.ceil(d.getDate() / 7), " - ").concat((0, date_fns_1.format)(d, 'MMM', { locale: locale_1.ptBR }));
            var wk = weeksMap.get(weekStr) || { entradas: 0, saidas: 0, resultado: 0, saldo: 0 };
            wk.entradas += dayData.entradas;
            wk.saidas += dayData.saidas;
            wk.resultado = wk.entradas - wk.saidas;
            wk.saldo = currentBalance;
            weeksMap.set(weekStr, wk);
            // Aggregate Monthly
            var monthStr = (0, date_fns_1.format)(d, 'MMM/yyyy', { locale: locale_1.ptBR });
            var mo = monthsMap.get(monthStr) || { entradas: 0, saidas: 0, resultado: 0, saldo: 0 };
            mo.entradas += dayData.entradas;
            mo.saidas += dayData.saidas;
            mo.resultado = mo.entradas - mo.saidas;
            mo.saldo = currentBalance;
            monthsMap.set(monthStr, mo);
        }
        weeksMap.forEach(function (val, key) { return weeklyTable.push(__assign({ semana: key }, val)); });
        monthsMap.forEach(function (val, key) { return monthlyTable.push(__assign({ mes: key }, val)); });
    }
    var passadoFuturoChart = [
        { period: (0, date_fns_1.format)(today, 'MMM/yy', { locale: locale_1.ptBR }), entradas: 0, saidas: 0, saldo: saldoInicial }
    ];
    var projecao90dChart = [
        { day: 'Hoje', saldo: saldoInicial },
        { day: '+30 dias', saldo: saldoInicial + agingReceber.d30 - agingPagar.d30 },
        { day: '+60 dias', saldo: saldoInicial + agingReceber.d60 - agingPagar.d60 },
        { day: '+90 dias', saldo: saldoInicial + agingReceber.d90 - agingPagar.d90 },
    ];
    var indicadores = {
        liquidezCorrente: saidasPrev > 0 ? (saldoInicial / saidasPrev).toFixed(2).replace('.', ',') : '0,00',
        disponibilidade: fmt(saldoInicial),
        saldoMedio: fmt(saldoInicial),
        burnRate: fmt(saidasPrev > 0 ? saidasPrev : 0),
        runway: saidasPrev > 0 ? "".concat((saldoInicial / saidasPrev).toFixed(1).replace('.', ','), " meses") : '0,0 meses'
    };
    return {
        newKpis: newKpis,
        dailyTable: dailyTable,
        weeklyTable: weeklyTable,
        monthlyTable: monthlyTable,
        passadoFuturoChart: passadoFuturoChart,
        projecao90dChart: projecao90dChart,
        aging: { receber: agingReceber, pagar: agingPagar },
        indicadores: indicadores,
        // OLD FALLBACK PROPERTIES
        kpis: {},
        bankAccounts: [],
        chartData: [],
        curvaSData: [],
        agingData: [],
        distribuicaoSaidas: [],
        tableData: [],
        porPeriodoData: [],
        acumuladoDiaData: [],
        caixaKpis: { dinamica: [] }
    };
}
