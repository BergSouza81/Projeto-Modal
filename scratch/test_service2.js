"use strict";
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
exports.buildProjectedCashFlow = buildProjectedCashFlow;
var date_fns_1 = require("date-fns");
var locale_1 = require("date-fns/locale");
function buildProjectedCashFlow(snapshot, startDateStr, endDateStr, viewMode) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j;
    if (viewMode === void 0) { viewMode = 'Meses'; }
    var financeiro = ((_a = snapshot === null || snapshot === void 0 ? void 0 : snapshot.financeiro) === null || _a === void 0 ? void 0 : _a.datasets) || {};
    // Entradas = contasReceberParcelas + contasReceberOperacional
    var entradasRaw = __spreadArray(__spreadArray([], (((_b = financeiro.contasReceberParcelas) === null || _b === void 0 ? void 0 : _b.items) || []), true), (((_c = financeiro.contasReceberOperacional) === null || _c === void 0 ? void 0 : _c.items) || []), true);
    // Remove duplicatas se houver baseado em ID (documentId ou id)
    var entradasMap = new Map();
    entradasRaw.forEach(function (e) {
        var id = e.id || e.documentId || e.movementId;
        if (id && !entradasMap.has(id)) {
            entradasMap.set(id, e);
        }
        else if (!id) {
            // Se não tem ID, deixa passar
            entradasMap.set(Math.random(), e);
        }
    });
    var entradas = Array.from(entradasMap.values());
    // Saídas = contasPagarParcelas + notasFiscaisCompra
    var saidasRaw = __spreadArray(__spreadArray([], (((_d = financeiro.contasPagarParcelas) === null || _d === void 0 ? void 0 : _d.items) || []), true), (((_e = financeiro.notasFiscaisCompra) === null || _e === void 0 ? void 0 : _e.items) || []), true);
    // Remove duplicates for Saídas
    var saidasMap = new Map();
    saidasRaw.forEach(function (e) {
        var id = e.id || e.documentId || e.movementId || e.billId || e.sequentialNumber;
        if (id && !saidasMap.has(id)) {
            saidasMap.set(id, e);
        }
        else if (!id) {
            saidasMap.set(Math.random(), e);
        }
    });
    var saidas = Array.from(saidasMap.values());
    // Função para extrair o período
    var getPeriodKey = function (dateStr) {
        if (!dateStr)
            return 'Sem Data';
        var d = (0, date_fns_1.parseISO)(dateStr);
        // Tenta formato dd/MM/yyyy se ISO falhar
        if (!(0, date_fns_1.isValid)(d) && dateStr.includes('/')) {
            var parts = dateStr.split(' ')[0].split('/');
            if (parts.length === 3) {
                d = new Date("".concat(parts[2], "-").concat(parts[1], "-").concat(parts[0], "T00:00:00"));
            }
        }
        if (!(0, date_fns_1.isValid)(d))
            return 'Sem Data';
        if (viewMode === 'Meses') {
            return (0, date_fns_1.format)(d, 'MMM/yyyy', { locale: locale_1.ptBR }).toUpperCase();
        }
        else if (viewMode === 'Semanas') {
            return "Sem ".concat((0, date_fns_1.format)(d, 'I - yyyy', { locale: locale_1.ptBR }));
        }
        else {
            return (0, date_fns_1.format)(d, 'dd/MM', { locale: locale_1.ptBR });
        }
    };
    var periodSet = new Set();
    var categoriesEntrada = new Map();
    var categoriesSaida = new Map();
    // Process Entradas
    entradas.forEach(function (item) {
        var amount = item.valor || item.amount || item.balance || item.value || 0;
        if (amount === 0)
            return;
        var dateStr = item.dataRecebimento || item.dueDate || item.date || item.issueDate;
        var period = getPeriodKey(dateStr);
        periodSet.add(period);
        var category = item.categoria || item.category || item.tipoMovimento || 'Outras Entradas';
        if (!categoriesEntrada.has(category)) {
            categoriesEntrada.set(category, {});
        }
        var catData = categoriesEntrada.get(category);
        catData[period] = (catData[period] || 0) + amount;
    });
    // Process Saídas
    saidas.forEach(function (item) {
        var amount = item.valor || item.amount || item.balance || item.value || item.itemsTotalAmount || 0;
        if (amount === 0)
            return;
        var dateStr = item.dataPagamento || item.dueDate || item.date || item.issueDate || item.movementDate;
        var period = getPeriodKey(dateStr);
        periodSet.add(period);
        var category = item.categoria || item.category || item.centroCusto || 'Outras Saídas';
        if (!categoriesSaida.has(category)) {
            categoriesSaida.set(category, {});
        }
        var catData = categoriesSaida.get(category);
        catData[period] = (catData[period] || 0) + amount;
    });
    // Order periods simply alphabetically for now or parsing as dates if possible
    // To keep it simple, we will sort them by raw parsing (if possible)
    var periods = Array.from(periodSet).sort(function (a, b) {
        if (a === 'Sem Data')
            return 1;
        if (b === 'Sem Data')
            return -1;
        // Tenta montar data baseada no MMM/yyyy
        return a.localeCompare(b);
    });
    var rows = [];
    var totalEntradas = {};
    var totalSaidas = {};
    var resultado = {};
    var saldoAcumulado = {};
    // Build ENTRADAS rows
    rows.push({ label: 'ENTRADAS OPERACIONAIS', category: '', type: 'ENTRADA', values: {}, total: 0, isHeader: true });
    categoriesEntrada.forEach(function (values, catName) {
        var rowTotal = 0;
        periods.forEach(function (p) {
            var val = values[p] || 0;
            rowTotal += val;
            totalEntradas[p] = (totalEntradas[p] || 0) + val;
        });
        rows.push({ label: catName, category: catName, type: 'ENTRADA', values: values, total: rowTotal });
    });
    // Build SAÍDAS rows
    rows.push({ label: 'SAÍDAS OPERACIONAIS', category: '', type: 'SAÍDA', values: {}, total: 0, isHeader: true });
    categoriesSaida.forEach(function (values, catName) {
        var rowTotal = 0;
        periods.forEach(function (p) {
            var val = values[p] || 0;
            rowTotal += val;
            totalSaidas[p] = (totalSaidas[p] || 0) + val;
        });
        rows.push({ label: catName, category: catName, type: 'SAÍDA', values: values, total: rowTotal });
    });
    var acumulado = 0;
    periods.forEach(function (p) {
        var e = totalEntradas[p] || 0;
        var s = totalSaidas[p] || 0;
        var res = e - s;
        resultado[p] = res;
        acumulado += res;
        saldoAcumulado[p] = acumulado;
    });
    // Saldo Inicial mock
    var saldoInicial = ((_j = (_h = (_g = (_f = snapshot === null || snapshot === void 0 ? void 0 : snapshot.financeiro) === null || _f === void 0 ? void 0 : _f.datasets) === null || _g === void 0 ? void 0 : _g.balances) === null || _h === void 0 ? void 0 : _h.items) === null || _j === void 0 ? void 0 : _j.reduce(function (acc, b) { return acc + (b.balance || 0); }, 0)) || 0;
    if (saldoInicial !== 0) {
        // Reajusta saldo acumulado considerando o inicial
        var ac_1 = saldoInicial;
        periods.forEach(function (p) {
            ac_1 += resultado[p] || 0;
            saldoAcumulado[p] = ac_1;
        });
    }
    return {
        periods: periods,
        rows: rows,
        totalEntradas: totalEntradas,
        totalSaidas: totalSaidas,
        resultado: resultado,
        saldoAcumulado: saldoAcumulado
    };
}
