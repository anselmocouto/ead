import type { Aparencia } from '../domain/types';

export const CABELOS: [Aparencia['cabelo'], string][] = [
  ['longo', 'Longo'], ['curto', 'Curto'], ['espetado', 'Espetado'], ['cacheado', 'Cacheado'],
  ['chanel', 'Chanel'], ['rabo', 'Rabo de cavalo'], ['coque', 'Coque'], ['careca', 'Careca'],
];
export const ACESSORIOS: [NonNullable<Aparencia['acessorio']>, string][] = [
  ['nenhum', 'Nenhum'], ['bone', 'Boné'], ['fone', 'Fone de ouvido'], ['laco', 'Laço'],
];
export const TONS_DE_PELE = ['#FFE4D4', '#F5CFB0', '#E0AC84', '#C08A5E', '#96623F', '#6B4127'];

/** Aparências prontas para começar um personagem: é só escolher uma e ajustar. */
export const MODELOS: { nome: string; aparencia: Aparencia }[] = [
  { nome: 'Cabelo longo', aparencia: { cabelo: 'longo', corCabelo: '#FF4F86', corOlhos: '#8A2C7E', corRoupa: '#3D2B5E', oculos: false, fundo: '#2A1A24' } },
  { nome: 'Espetado', aparencia: { cabelo: 'espetado', corCabelo: '#2F8CFF', corOlhos: '#1E4FA8', corRoupa: '#243B6B', oculos: false, fundo: '#16213A' } },
  { nome: 'Coque e óculos', aparencia: { cabelo: 'coque', corCabelo: '#C9CDD6', corOlhos: '#4A3B2A', corRoupa: '#2E7D5B', oculos: true, fundo: '#17291F' } },
  { nome: 'Cacheado', aparencia: { cabelo: 'cacheado', corCabelo: '#2B1B14', corOlhos: '#3A2416', corRoupa: '#E3B341', oculos: false, fundo: '#2B2412', corPele: '#96623F' } },
  { nome: 'Curto e barba', aparencia: { cabelo: 'curto', corCabelo: '#4A3020', corOlhos: '#2F5D3A', corRoupa: '#8B2E2E', oculos: false, fundo: '#2A1616', corPele: '#E0AC84', barba: true } },
  { nome: 'Chanel', aparencia: { cabelo: 'chanel', corCabelo: '#7B3FE4', corOlhos: '#4B2A8F', corRoupa: '#1F6F78', oculos: true, fundo: '#132528', corPele: '#F5CFB0' } },
  { nome: 'Rabo de cavalo', aparencia: { cabelo: 'rabo', corCabelo: '#E8742C', corOlhos: '#2C6B8A', corRoupa: '#2D4F8F', oculos: false, fundo: '#141F33', corPele: '#F5CFB0', acessorio: 'fone' } },
  { nome: 'Boné', aparencia: { cabelo: 'curto', corCabelo: '#1B1B1F', corOlhos: '#3A2416', corRoupa: '#3FB950', oculos: false, fundo: '#132517', corPele: '#C08A5E', acessorio: 'bone' } },
  { nome: 'Careca e barba', aparencia: { cabelo: 'careca', corCabelo: '#A9AEB8', corOlhos: '#35506B', corRoupa: '#5B6470', oculos: true, fundo: '#1A1E24', corPele: '#6B4127', barba: true } },
  { nome: 'Laço', aparencia: { cabelo: 'cacheado', corCabelo: '#6B3A1E', corOlhos: '#2F5D3A', corRoupa: '#D6457A', oculos: false, fundo: '#2A141D', corPele: '#C08A5E', acessorio: 'laco' } },
];
