import type { Aparencia, Expressao, Personagem } from '../domain/types';

interface Props {
  personagem: Personagem | Aparencia;
  expressao?: Expressao;
  tinta?: string;
  className?: string;
  espelhar?: boolean;
}

export const PELE_PADRAO = '#FFE4D4';

/**
 * Desenho paramétrico: cabelo, cores, pele, roupa, barba, óculos e acessório vêm da aparência.
 * Ordem das camadas: cabelo de trás, corpo, rosto, olhos, barba, cabelo da frente, óculos, boca, acessório.
 */
export function Character({ personagem, expressao = 'normal', tinta = '#1B2233', className, espelhar }: Props) {
  const a: Aparencia = 'aparencia' in personagem ? personagem.aparencia : personagem;
  const k = { stroke: tinta, strokeWidth: 2.5, strokeLinejoin: 'round' as const };
  const cabelo = { fill: a.corCabelo, ...k };
  const olhos = [39, 61];
  const pele = a.corPele ?? PELE_PADRAO;
  const acessorio = a.acessorio ?? 'nenhum';
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className} style={espelhar ? { transform: 'scaleX(-1)' } : undefined}>
      {/* ---------- cabelo atrás da cabeça ---------- */}
      {a.cabelo === 'longo' && <path d="M20 52 Q16 16 50 14 Q84 16 80 52 L87 100 L13 100 Z" {...cabelo} />}
      {a.cabelo === 'coque' && <>
        <circle cx="50" cy="15" r="10" {...cabelo} />
        <path d="M21 58 Q16 20 50 20 Q84 20 79 58 Q80 72 70 74 L30 74 Q20 72 21 58 Z" {...cabelo} />
      </>}
      {a.cabelo === 'chanel' && <path d="M19 56 Q14 15 50 14 Q86 15 81 56 L84 79 Q74 84 67 78 L33 78 Q26 84 16 79 Z" {...cabelo} />}
      {a.cabelo === 'cacheado' && [[21, 54], [18, 40], [23, 27], [34, 17], [50, 13], [66, 17], [77, 27], [82, 40], [79, 54]]
        .map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="12.5" {...cabelo} />)}
      {a.cabelo === 'rabo' && <path d="M72 26 Q97 28 93 60 Q91 76 80 73 Q88 56 73 44 Z" {...cabelo} />}

      {/* ---------- corpo e rosto ---------- */}
      <path d="M16 100 Q20 82 50 82 Q80 82 84 100 Z" fill={a.corRoupa} {...k} />
      <ellipse cx="50" cy="54" rx="27" ry="29" fill={pele} {...k} />
      {olhos.map(x => expressao === 'happy'
        ? <path key={x} d={`M${x - 7} 61 Q${x} 52 ${x + 7} 61`} fill="none" stroke={tinta} strokeWidth={3} strokeLinecap="round" />
        : expressao === 'surprised'
          ? <g key={x}><circle cx={x} cy={59} r={7} fill="#fff" stroke={tinta} strokeWidth={2} /><circle cx={x} cy={59} r={2.4} fill={tinta} /></g>
          : <g key={x}>
              <path d={`M${x - 8} 54 Q${x} 49 ${x + 8} 54`} fill="none" stroke={tinta} strokeWidth={2.6} strokeLinecap="round" />
              <ellipse cx={x} cy={60} rx={6} ry={8} fill={a.corOlhos} stroke={tinta} strokeWidth={2} />
              <circle cx={x - 2} cy={57} r={2.4} fill="#fff" /><circle cx={x + 2} cy={63.5} r={1.2} fill="#fff" />
            </g>)}

      {a.barba && <path d="M24.5 62 Q27 84.5 50 84.5 Q73 84.5 75.5 62 Q71 71 62 69.5 Q50 65 38 69.5 Q29 71 24.5 62 Z" {...cabelo} />}

      {/* ---------- cabelo na frente do rosto ---------- */}
      {a.cabelo === 'longo' && <path d="M22 54 Q20 20 50 18 Q80 20 78 54 Q72 40 64 43 Q58 31 50 42 Q42 31 36 43 Q28 40 22 54 Z" {...cabelo} />}
      {a.cabelo === 'espetado' && <path d="M20 56 L11 34 L26 36 L21 15 L38 26 L48 5 L58 24 L75 11 L74 32 L89 30 L80 56 Q74 40 66 44 Q58 31 50 42 Q42 31 34 44 Q26 40 20 56 Z" {...cabelo} />}
      {a.cabelo === 'coque' && <path d="M23 50 Q24 24 50 23 Q76 24 77 50 Q66 34 50 36 Q34 34 23 50 Z" {...cabelo} />}
      {a.cabelo === 'curto' && <path d="M22 52 Q19 19 50 17 Q81 19 78 52 Q75 39 64 37 Q50 31 36 37 Q25 39 22 52 Z" {...cabelo} />}
      {a.cabelo === 'chanel' && <path d="M22 54 Q19 19 50 17 Q81 19 78 54 L78 43 Q50 37 22 43 Z" {...cabelo} />}
      {a.cabelo === 'rabo' && <path d="M22 52 Q19 19 50 17 Q81 19 78 52 Q76 36 58 33 Q40 36 34 45 Q28 40 22 52 Z" {...cabelo} />}
      {a.cabelo === 'cacheado' && [[30, 36], [40, 30], [50, 28], [60, 30], [70, 36]]
        .map(([x, y]) => <circle key={`f${x}`} cx={x} cy={y} r="7.5" {...cabelo} />)}

      {a.oculos && <g fill="none" stroke={tinta} strokeWidth={2.2}>
        <circle cx="39" cy="60" r="9.5" /><circle cx="61" cy="60" r="9.5" /><path d="M48.5 60 Q50 57.5 51.5 60" />
      </g>}
      <ellipse cx="32" cy="70" rx="5" ry="2.4" fill="#FF8FAE" opacity=".65" />
      <ellipse cx="68" cy="70" rx="5" ry="2.4" fill="#FF8FAE" opacity=".65" />
      {expressao === 'happy' && <path d="M43 72 Q50 82 57 72 Z" fill="#C23B5B" stroke={tinta} strokeWidth={2} strokeLinejoin="round" />}
      {expressao === 'surprised' && <ellipse cx="50" cy="75" rx="3.6" ry="4.6" fill="#C23B5B" stroke={tinta} strokeWidth={2} />}
      {expressao === 'normal' && <path d="M45 74 Q50 77 55 74" fill="none" stroke={tinta} strokeWidth={2.4} strokeLinecap="round" />}

      {/* ---------- acessório, por cima de tudo ---------- */}
      {acessorio === 'bone' && <>
        <path d="M21 41 Q20 13 50 13 Q80 13 79 41 Z" fill={a.corRoupa} {...k} />
        <path d="M19 41 Q52 31 95 43 Q60 49 19 46 Z" fill={a.corRoupa} {...k} />
      </>}
      {acessorio === 'fone' && <>
        <path d="M20 56 Q15 9 50 9 Q85 9 80 56" fill="none" stroke={tinta} strokeWidth={5} strokeLinecap="round" />
        <rect x="13" y="47" width="10" height="19" rx="4" fill={a.corRoupa} {...k} />
        <rect x="77" y="47" width="10" height="19" rx="4" fill={a.corRoupa} {...k} />
      </>}
      {acessorio === 'laco' && <>
        <path d="M34 19 L19 10 L21 30 Z" fill={a.corRoupa} {...k} />
        <path d="M34 19 L49 10 L47 30 Z" fill={a.corRoupa} {...k} />
        <circle cx="34" cy="19.5" r="4.5" fill={a.corRoupa} {...k} />
      </>}
    </svg>
  );
}

export function Logo({ size = 40, tinta = '#1B2233', fundo = '#FFD1DF', estrela = '#FF4F86' }: { size?: number; tinta?: string; fundo?: string; estrela?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 180 180" aria-hidden="true">
      <rect x="3" y="3" width="174" height="174" rx="34" fill={fundo} stroke={tinta} strokeWidth="5" />
      <path d="M28 130 H152" fill="none" stroke={tinta} strokeWidth="9" strokeLinecap="round" />
      <path d="M85 130 C85 98, 98 80, 112 70" fill="none" stroke={tinta} strokeWidth="9" strokeLinecap="round" />
      {[50, 85, 135].map(x => <circle key={x} cx={x} cy="130" r="11" fill="#fff" stroke={tinta} strokeWidth="5" />)}
      <polygon points="120,34 126.5,52 145.5,52.6 130.5,64.3 135.8,82.6 120,71.8 104.2,82.6 109.5,64.3 94.5,52.6 113.5,52" fill={estrela} stroke={tinta} strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}
