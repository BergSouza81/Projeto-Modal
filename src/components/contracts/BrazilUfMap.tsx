interface BrazilUfMapProps {
  data: Array<{ uf: string; valor: number; percentual: number; contratos: number }>;
}

function formatMillionsOrThousands(value: number) {
  const miValue = value / 1_000_000;
  const absMi = Math.abs(miValue);
  if (absMi >= 1) {
    const unidade = absMi >= 2 ? 'Milhões' : 'Milhão';
    return `R$ ${miValue.toFixed(2).replace('.', ',')} ${unidade}`;
  }

  const mil = Math.round(value / 1_000);
  return `R$ ${mil.toLocaleString('pt-BR')} Mil`;
}

type StateTile = {
  uf: string;
  x: number;
  y: number;
  w: number;
  h: number;
};

const STATE_TILES: StateTile[] = [
  { uf: 'RR', x: 135, y: 20, w: 34, h: 24 },
  { uf: 'AP', x: 265, y: 22, w: 34, h: 24 },
  { uf: 'AM', x: 82, y: 62, w: 52, h: 30 },
  { uf: 'PA', x: 152, y: 60, w: 58, h: 30 },
  { uf: 'TO', x: 166, y: 102, w: 42, h: 24 },
  { uf: 'RO', x: 78, y: 112, w: 38, h: 24 },
  { uf: 'AC', x: 28, y: 118, w: 42, h: 20 },
  { uf: 'MA', x: 222, y: 94, w: 42, h: 22 },
  { uf: 'PI', x: 250, y: 120, w: 38, h: 24 },
  { uf: 'CE', x: 298, y: 118, w: 34, h: 18 },
  { uf: 'RN', x: 336, y: 122, w: 20, h: 14 },
  { uf: 'PB', x: 332, y: 140, w: 22, h: 14 },
  { uf: 'PE', x: 306, y: 152, w: 34, h: 18 },
  { uf: 'AL', x: 300, y: 174, w: 26, h: 14 },
  { uf: 'SE', x: 328, y: 172, w: 20, h: 14 },
  { uf: 'BA', x: 258, y: 156, w: 42, h: 36 },
  { uf: 'MT', x: 118, y: 148, w: 46, h: 34 },
  { uf: 'GO', x: 176, y: 162, w: 34, h: 28 },
  { uf: 'DF', x: 206, y: 176, w: 14, h: 12 },
  { uf: 'MS', x: 108, y: 204, w: 38, h: 30 },
  { uf: 'MG', x: 216, y: 202, w: 58, h: 38 },
  { uf: 'ES', x: 286, y: 210, w: 18, h: 24 },
  { uf: 'RJ', x: 286, y: 240, w: 20, h: 16 },
  { uf: 'SP', x: 200, y: 250, w: 42, h: 26 },
  { uf: 'PR', x: 182, y: 288, w: 34, h: 24 },
  { uf: 'SC', x: 212, y: 318, w: 28, h: 18 },
  { uf: 'RS', x: 194, y: 344, w: 42, h: 24 },
];

function pickHeatColor(percentual: number) {
  if (percentual >= 30) return '#f97316';
  if (percentual >= 15) return '#f59e0b';
  if (percentual >= 7) return '#38bdf8';
  return '#1f2937';
}

export default function BrazilUfMap({ data }: BrazilUfMapProps) {
  const maxPercentual = Math.max(...data.map(item => item.percentual), 1);
  const lookup = new Map(data.map(item => [item.uf, item]));

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0b1329] p-5 shadow-xl shadow-slate-950/30">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Receita por UF</p>
          <h3 className="mt-1 text-sm font-bold text-white">Mapa visual da carteira</h3>
        </div>
        <span className="text-[10px] font-bold text-slate-500">heatmap geográfico</span>
      </div>

      <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
        <svg viewBox="0 0 380 410" className="h-[340px] w-full">
          <defs>
            <linearGradient id="brazil-map-glow" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0%" stopColor="#0f172a" />
              <stop offset="100%" stopColor="#030712" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="380" height="410" rx="24" fill="url(#brazil-map-glow)" />
          <path
            d="M74 58 L150 38 L224 48 L294 86 L326 152 L312 230 L278 290 L218 338 L152 332 L102 292 L66 222 L58 152 Z"
            fill="rgba(15,23,42,0.9)"
            stroke="#1f2937"
            strokeWidth="2"
          />
          {STATE_TILES.map(tile => {
            const item = lookup.get(tile.uf);
            const percentual = item?.percentual ?? 0;
            const fill = pickHeatColor((percentual / maxPercentual) * 100);
            const stroke = item ? '#ffffff' : '#334155';
            return (
              <g key={tile.uf}>
                <rect x={tile.x} y={tile.y} width={tile.w} height={tile.h} rx="8" fill={fill} stroke={stroke} strokeWidth="1.2" opacity={item ? 0.95 : 0.4} />
                <text x={tile.x + tile.w / 2} y={tile.y + tile.h / 2 + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#ffffff">
                  {tile.uf}
                </text>
              </g>
            );
          })}
          <text x="18" y="26" fill="#94a3b8" fontSize="10" fontWeight="700" letterSpacing="3">
            BRASIL - UF
          </text>
        </svg>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        {data.slice(0, 8).map(item => (
          <div key={item.uf} className="rounded-xl border border-slate-800 bg-slate-950/30 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-black text-white">{item.uf}</span>
              <span className="text-slate-500">{item.contratos} contratos</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-800">
              <div className="h-full rounded-full bg-orange-500" style={{ width: `${Math.max(item.percentual, 4)}%` }} />
            </div>
            <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
              <span>{item.percentual.toFixed(1)}%</span>
                <span>{formatMillionsOrThousands(item.valor)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
