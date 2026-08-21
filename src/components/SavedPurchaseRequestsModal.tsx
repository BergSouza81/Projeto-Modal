import { useEffect, useState } from 'react';
import { ExternalLink, FileText, FolderOpen, X } from 'lucide-react';
import { createPortal } from 'react-dom';

type SavedRequest = { requestNumber: string; savedAt: string; pdfFileName: string | null; project?: string; requester?: string };

export default function SavedPurchaseRequestsModal({ onClose }: { onClose: () => void }) {
  const [requests, setRequests] = useState<SavedRequest[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/suprimentos/solicitacoes-compra')
      .then(async response => {
        const payload = await response.json() as { items?: SavedRequest[]; message?: string };
        if (!response.ok) throw new Error(payload.message || 'Não foi possível carregar as requisições.');
        setRequests(payload.items || []);
      })
      .catch(loadError => setError(loadError instanceof Error ? loadError.message : 'Não foi possível carregar as requisições.'))
      .finally(() => setLoading(false));
  }, []);

  return createPortal(<div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/80 p-4">
    <section className="w-full max-w-3xl rounded-xl border border-slate-700 bg-[#0b1329] shadow-2xl">
      <header className="flex items-center justify-between border-b border-slate-700 px-5 py-4"><div className="flex items-center gap-3"><span className="rounded bg-orange-500/15 p-2 text-orange-400"><FolderOpen size={19} /></span><div><h2 className="font-bold text-white">Requisições salvas</h2><p className="text-xs text-slate-400">Documentos PDF armazenados em backup/Suprimentos.</p></div></div><button onClick={onClose} className="rounded p-2 text-slate-300 hover:bg-slate-800" aria-label="Fechar"><X size={20} /></button></header>
      <div className="max-h-[65vh] overflow-y-auto p-5">{loading && <p className="py-8 text-center text-sm text-slate-400">Carregando requisições...</p>}{error && <p className="rounded border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}{!loading && !error && requests.length === 0 && <p className="py-8 text-center text-sm text-slate-400">Ainda não há requisições salvas.</p>}{requests.map(request => <article key={`${request.requestNumber}-${request.savedAt}`} className="mb-3 flex items-center justify-between gap-4 rounded-lg border border-slate-700 bg-slate-900/40 p-4"><div className="flex min-w-0 items-center gap-3"><FileText className="shrink-0 text-orange-400" size={20} /><div className="min-w-0"><p className="truncate text-sm font-bold text-white">{request.requestNumber}</p><p className="mt-1 text-xs text-slate-400">{request.project || 'Obra não informada'} · {request.requester || 'Solicitante não informado'}</p><p className="mt-1 text-[11px] text-slate-500">Salva em {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(request.savedAt))}</p></div></div>{request.pdfFileName ? <a href={`/banco/backup/Suprimentos/${encodeURIComponent(request.pdfFileName)}`} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 rounded border border-orange-500/40 px-3 py-2 text-xs font-bold text-orange-400 hover:bg-orange-500 hover:text-white">Abrir PDF <ExternalLink size={14} /></a> : <span className="text-xs text-slate-500">PDF indisponível</span>}</article>)}</div>
    </section>
  </div>, document.body);
}
