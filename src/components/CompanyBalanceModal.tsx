import React, { useEffect, useMemo, useRef, useState } from 'react';

interface CompanyBalanceModalProps {
  isOpen: boolean;
  companyId: string;
  companyName: string;
  genesisEntradas: number;
  genesisSaidas: number;
  onClose: () => void;
  onSuccess?: (updatedCompany: { companyId: string; valorAlimentado: number; saldoFinal: number }) => void;
  onSave?: (updatedCompany: { companyId: string; valorAlimentado: number; saldoFinal: number }) => void;
  apiUpdateBalance?: (payload: { companyId: string; valorAlimentado: number; saldoFinal: number }) => Promise<void>;
  companyList?: Array<{ id: string | number; name?: string; entradas?: number; saidas?: number }>;
}

type CategoryOption =
  | 'Outras Entradas (Entradas Operacionais)'
  | 'Outras Saídas (Saídas Operacionais)';

interface HistoryEntry {
  id: string;
  companyId: string;
  companyName: string;
  category: CategoryOption;
  month: string;
  value: number;
  description: string;
}

const DEFAULT_CATEGORIES: CategoryOption[] = [
  'Outras Entradas (Entradas Operacionais)',
  'Outras Saídas (Saídas Operacionais)',
];

const MONTH_OPTIONS = [
  'JAN/2026', 'FEV/2026', 'MAR/2026', 'ABR/2026', 'MAI/2026', 'JUN/2026',
  'JUL/2026', 'AGO/2026', 'SET/2026', 'OUT/2026', 'NOV/2026', 'DEZ/2026',
];

export const CompanyBalanceModal: React.FC<CompanyBalanceModalProps> = ({
  isOpen,
  companyId,
  companyName,
  genesisEntradas,
  genesisSaidas,
  onClose,
  onSuccess,
  onSave,
  apiUpdateBalance,
  companyList,
}) => {
  const companyOptions = useMemo(() => {
    if (companyList && companyList.length > 0) {
      return companyList;
    }

    return [{ id: companyId, name: companyName, entradas: genesisEntradas, saidas: genesisSaidas }];
  }, [companyId, companyList, companyName, genesisEntradas, genesisSaidas]);

  const [selectedCompanyId, setSelectedCompanyId] = useState(String(companyOptions[0]?.id ?? companyId));
  const [selectedCategory, setSelectedCategory] = useState<CategoryOption>(DEFAULT_CATEGORIES[0]);
  const [selectedMonth, setSelectedMonth] = useState<string>(MONTH_OPTIONS[6]);
  const [valorAlimentado, setValorAlimentado] = useState<string>('');
  const [descricao, setDescricao] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([
    {
      id: 'initial-1',
      companyId: String(companyOptions[0]?.id ?? companyId),
      companyName: companyOptions[0]?.name ?? companyName,
      category: 'Outras Entradas (Entradas Operacionais)',
      month: 'JUL/2026',
      value: 12500,
      description: 'Ajuste inicial de operação',
    },
    {
      id: 'initial-2',
      companyId: String(companyOptions[0]?.id ?? companyId),
      companyName: companyOptions[0]?.name ?? companyName,
      category: 'Outras Saídas (Saídas Operacionais)',
      month: 'JUL/2026',
      value: 3200,
      description: 'Pagamento de contingência',
    },
  ]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!companyOptions.length) return;

    const nextCompanyId = String(companyOptions[0]?.id ?? companyId);
    setSelectedCompanyId(prev => prev || nextCompanyId);
  }, [companyOptions, companyId]);

  useEffect(() => {
    if (isOpen) {
      const firstCompany = companyOptions[0];
      setSelectedCompanyId(String(firstCompany?.id ?? companyId));
      setSelectedCategory(DEFAULT_CATEGORIES[0]);
      setSelectedMonth(MONTH_OPTIONS[6]);
      setValorAlimentado('');
      setDescricao('');
      setEditingId(null);
      window.setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen, companyId, companyOptions]);

  const selectedCompany = companyOptions.find(item => String(item.id) === selectedCompanyId) ?? companyOptions[0];

  const resetForm = () => {
    setSelectedCountryOrCategory();
    setSelectedMonth(MONTH_OPTIONS[6]);
    setValorAlimentado('');
    setDescricao('');
    setEditingId(null);
  };

  const setSelectedCountryOrCategory = () => {
    setSelectedCategory(DEFAULT_CATEGORIES[0]);
  };

  const handleSave = () => {
    const numericValue = Number(valorAlimentado.replace(',', '.'));

    if (!selectedCompany || !Number.isFinite(numericValue) || numericValue <= 0) {
      return;
    }

    const payload = {
      id: editingId ?? `${Date.now()}`,
      companyId: String(selectedCompany.id),
      companyName: selectedCompany.name ?? 'Empresa',
      category: selectedCategory,
      month: selectedMonth,
      value: numericValue,
      description: descricao.trim() || 'Ajuste manual sem descrição',
    };

    setHistory(prev => {
      if (editingId) {
        return prev.map(item => (item.id === editingId ? payload : item));
      }

      return [payload, ...prev];
    });

    const saldoFinal = numericValue;
    const updatedCompany = {
      companyId: String(selectedCompany.id),
      valorAlimentado: numericValue,
      saldoFinal,
    };

    onSave?.(updatedCompany);
    onSuccess?.(updatedCompany);

    if (apiUpdateBalance) {
      apiUpdateBalance(updatedCompany).catch(() => undefined);
    }

    resetForm();
  };

  const handleEdit = (entry: HistoryEntry) => {
    setSelectedCompanyId(String(entry.companyId));
    setSelectedCategory(entry.category);
    setSelectedMonth(entry.month);
    setValorAlimentado(String(entry.value));
    setDescricao(entry.description);
    setEditingId(entry.id);
    window.setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleRemove = (id: string) => {
    setHistory(prev => prev.filter(entry => entry.id !== id));
    if (editingId === id) {
      resetForm();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-xl border border-slate-700 bg-slate-900 p-6 text-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between border-b border-slate-700 pb-4">
          <div>
            <h3 className="text-xl font-bold text-white">Lançamento e Ajuste de Saldo</h3>
          </div>
          <button
            type="button"
            aria-label="Fechar modal de ajuste de saldo"
            onClick={onClose}
            className="rounded-lg border border-slate-700 bg-slate-800 p-2 text-slate-300 transition hover:border-slate-500 hover:text-white"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
              <path d="M6 18L18 6M6 6l12 12" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-2 text-sm font-medium text-slate-200">
            Empresa
            <select
              value={selectedCompanyId}
              onChange={(event) => setSelectedCompanyId(event.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-500"
            >
              {companyOptions.map((company) => (
                <option key={String(company.id)} value={String(company.id)}>
                  {company.name ?? `Empresa ${company.id}`}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-slate-200">
            Categoria de Destino
            <select
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value as CategoryOption)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-500"
            >
              {DEFAULT_CATEGORIES.map(category => (
                <option key={category} value={category}>{category}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-slate-200">
            Mês / Período
            <select
              value={selectedMonth}
              onChange={(event) => setSelectedMonth(event.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-500"
            >
              {MONTH_OPTIONS.map(month => (
                <option key={month} value={month}>{month}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-slate-200">
            Valor (R$)
            <input
              ref={inputRef}
              type="number"
              min="0"
              step="0.01"
              value={valorAlimentado}
              onChange={(event) => setValorAlimentado(event.target.value)}
              placeholder="0,00"
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-500"
            />
          </label>

          <label className="flex flex-col gap-2 text-sm font-medium text-slate-200 md:col-span-2">
            Observação / Descrição (Opcional)
            <input
              type="text"
              value={descricao}
              onChange={(event) => setDescricao(event.target.value)}
              placeholder="Descreva a justificativa do ajuste"
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-500"
            />
          </label>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-cyan-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500"
          >
            {editingId ? 'Atualizar Ajuste' : 'Salvar Alteração'}
          </button>
        </div>

        <div className="mt-8 border-t border-slate-700 pt-5">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-sm font-semibold uppercase tracking-[0.12em] text-slate-300">Lançamentos do Dia / Histórico</h4>
            <span className="text-xs text-slate-400">{history.length} itens</span>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-700">
            <table className="w-full text-left text-sm text-slate-200">
              <thead className="bg-slate-800 text-slate-300">
                <tr>
                  <th className="px-3 py-2 font-medium">Empresa</th>
                  <th className="px-3 py-2 font-medium">Categoria</th>
                  <th className="px-3 py-2 font-medium">Mês</th>
                  <th className="px-3 py-2 font-medium text-right">Valor</th>
                  <th className="px-3 py-2 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700 bg-slate-900">
                {history.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-4 text-center text-slate-400">
                      Nenhum lançamento registrado.
                    </td>
                  </tr>
                ) : (
                  history.map(entry => (
                    <tr key={entry.id} className="align-top">
                      <td className="px-3 py-3">{entry.companyName}</td>
                      <td className="px-3 py-3">{entry.category}</td>
                      <td className="px-3 py-3">{entry.month}</td>
                      <td className="px-3 py-3 text-right font-semibold text-cyan-300">
                        {new Intl.NumberFormat('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                          minimumFractionDigits: 2,
                        }).format(entry.value)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(entry)}
                            className="rounded-md border border-slate-600 bg-slate-800 px-2 py-1 text-xs font-medium text-slate-200 transition hover:border-cyan-500 hover:text-white"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemove(entry.id)}
                            className="rounded-md border border-rose-700 bg-rose-900/30 px-2 py-1 text-xs font-medium text-rose-200 transition hover:bg-rose-900/60"
                          >
                            Remover
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
