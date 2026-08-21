import { ReactNode } from 'react';

interface ContractsKpiCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon?: ReactNode;
  toneClassName: string;
}

export default function ContractsKpiCard({ title, value, subtitle, icon, toneClassName }: ContractsKpiCardProps) {
  return (
    <div className={`rounded-2xl border p-4 shadow-xl shadow-slate-950/20 ${toneClassName}`}>
      <div className="kpi-metric-row items-start">
        <div className="kpi-metric-content">
          <div className="kpi-metric-title-row">
            <p className="kpi-metric-title-text text-[10px] font-black uppercase tracking-[0.28em] text-white/70">{title}</p>
            {icon ? <div className="kpi-metric-icon rounded-xl border border-white/15 bg-white/10 p-2 text-white">{icon}</div> : null}
          </div>
          <p className="kpi-metric-value mt-2 text-2xl md:text-3xl font-black leading-none text-white">{value}</p>
          {subtitle ? <p className="mt-2 text-xs text-white/75">{subtitle}</p> : null}
        </div>
      </div>
    </div>
  );
}
