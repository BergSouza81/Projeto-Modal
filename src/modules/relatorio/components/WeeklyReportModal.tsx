import { useState } from 'react';
import { createPortal } from 'react-dom';
import { FileDown, X } from 'lucide-react';
import { generateWeeklyReportPdf } from '../../suprimentos/services/generateWeeklyReportPdf';
import { SiengeBancoSnapshot } from '../../../bancoData';

type Props = {
  onClose: () => void;
  snapshot: SiengeBancoSnapshot | null;
  dateRange?: { startDate: string; endDate: string };
};

export default function WeeklyReportModal({ onClose, snapshot, dateRange }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  
  const [startDate, setStartDate] = useState(dateRange?.startDate || '2026-01-01');
  const [endDate, setEndDate] = useState(dateRange?.endDate || today);
  const [isGenerating, setIsGenerating] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      await generateWeeklyReportPdf(startDate, endDate);
      onClose();
    } catch (error) {
      console.error(error);
      alert('Erro ao gerar relatório.');
    } finally {
      setIsGenerating(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 animate-fade-in backdrop-blur-sm">
      <div className="flex w-full max-w-md flex-col overflow-hidden rounded-xl bg-slate-900 border border-slate-700 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/50 p-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <FileDown size={20} className="text-red-400" />
            Emite Relatório Semanal
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 flex flex-col gap-5">
          <p className="text-sm text-slate-300">
            Selecione o intervalo de tempo para gerar o PDF com os indicadores logísticos e de suprimentos. 
            Você poderá escolher onde salvar o arquivo ao concluir.
          </p>

          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Data Inicial</label>
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="rounded-md border border-slate-700 bg-slate-950 p-2.5 text-sm font-medium text-white shadow-inner outline-none transition focus:border-red-500 focus:ring-1 focus:ring-red-500"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">Data Final</label>
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="rounded-md border border-slate-700 bg-slate-950 p-2.5 text-sm font-medium text-white shadow-inner outline-none transition focus:border-red-500 focus:ring-1 focus:ring-red-500"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 bg-slate-900/50 p-4">
          <button
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-sm font-bold text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Cancelar
          </button>
          <button
            onClick={handleGenerate}
            disabled={isGenerating || !startDate || !endDate}
            className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-2 text-sm font-bold text-white shadow-lg transition hover:bg-red-500 disabled:opacity-50"
          >
            <FileDown size={16} />
            {isGenerating ? 'Gerando...' : 'Gerar PDF'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
