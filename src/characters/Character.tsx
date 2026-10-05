import type { Aparencia, Expressao, Personagem } from '../domain/types';

interface Props {
  personagem: Personagem | Aparencia;
  expressao?: Expressao;
  tinta?: string;
  className?: string;
  espelhar?: boolean;
}

/** Desenho paramétrico: cabelo, cores, roupa e óculos vêm da aparência. */
export function Character({ personagem, expressao = 'normal', tinta = '#1B2233', className, espelhar }: Props) {
  const a: Aparencia = 'aparencia' in personagem ? personagem.aparencia : personagem;
  const k = { stroke: tinta, strokeWidth: 2.5, strokeLinejoin: 'round' as const };
  const olhos = [39, 61];
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className} style={espelhar ? { transform: 'scaleX(-1)' } : undefined}>
      {a.cabelo === 'longo' && <path d="M20 52 Q16 16 50 14 Q84 16 80 52 L87 100 L13 100 Z" fill={a.corCabelo} {...k} />}
      {a.cabelo === 'coque' && <>
        <circle cx="50" cy="15" r="10" fill={a.corCabelo} {...k} />
        <path d="M21 58 Q16 20 50 20 Q84 20 79 58 Q80 72 70 74 L30 74 Q20 72 21 58 Z" fill={a.corCabelo} {...k} />
      </>}
      <path d="M16 100 Q20 82 50 82 Q80 82 84 100 Z" fill={a.corRoupa} {...k} />
      <ellipse cx="50" cy="54" rx="27" ry="29" fill="#FFE4D4" {...k} />
      {olhos.map(x => expressao === 'happy'
        ? <path key={x} d={`M${x - 7} 61 Q${x} 52 ${x + 7} 61`} fill="none" stroke={tinta} strokeWidth={3} strokeLinecap="round" />
        : expressao === 'surprised'
          ? <g key={x}><circle cx={x} cy={59} r={7} fill="#fff" stroke={tinta} strokeWidth={2} /><circle cx={x} cy={59} r={2.4} fill={tinta} /></g>
          : <g key={x}>
              <path d={`M${x - 8} 54 Q${x} 49 ${x + 8} 54`} fill="none" stroke={tinta} strokeWidth={2.6} strokeLinecap="round" />
              <ellipse cx={x} cy={60} rx={6} ry={8} fill={a.corOlhos} stroke={tinta} strokeWidth={2} />
              <circle cx={x - 2} cy={57} r={2.4} fill="#fff" /><circle cx={x + 2} cy={63.5} r={1.2} fill="#fff" />
            </g>)}
      {a.cabelo === 'longo' && <path d="M22 54 Q20 20 50 18 Q80 20 78 54 Q72 40 64 43 Q58 31 50 42 Q42 31 36 43 Q28 40 22 54 Z" fill={a.corCabelo} {...k} />}
      {a.cabelo === 'espetado' && <path d="M20 56 L11 34 L26 36 L21 15 L38 26 L48 5 L58 24 L75 11 L74 32 L89 30 L80 56 Q74 40 66 44 Q58 31 50 42 Q42 31 34 44 Q26 40 20 56 Z" fill={a.corCabelo} {...k} />}
      {a.cabelo === 'coque' && <path d="M23 50 Q24 24 50 23 Q76 24 77 50 Q66 34 50 36 Q34 34 23 50 Z" fill={a.corCabelo} {...k} />}
      {a.oculos && <g fill="none" stroke={tinta} strokeWidth={2.2}>
        <circle cx="39" cy="60" r="9.5" /><circle cx="61" cy="60" r="9.5" /><path d="M48.5 60 Q50 57.5 51.5 60" />
      </g>}
      <ellipse cx="32" cy="70" rx="5" ry="2.4" fill="#FF8FAE" opacity=".65" />
      <ellipse cx="68" cy="70" rx="5" ry="2.4" fill="#FF8FAE" opacity=".65" />
      {expressao === 'happy' && <path d="M43 72 Q50 82 57 72 Z" fill="#C23B5B" stroke={tinta} strokeWidth={2} strokeLinejoin="round" />}
      {expressao === 'surprised' && <ellipse cx="50" cy="75" rx="3.6" ry="4.6" fill="#C23B5B" stroke={tinta} strokeWidth={2} />}
      {expressao === 'normal' && <path d="M45 74 Q50 77 55 74" fill="none" stroke={tinta} strokeWidth={2.4} strokeLinecap="round" />}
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
