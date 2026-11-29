import { describe, expect, it } from '@jest/globals';
import { distanciaKm } from '../geo';
import { Quadra, Reserva } from '../models';
import { calcularPainel } from '../painel';

const q = (id: string, abertura: number, fechamento: number, ativa = true): Quadra => ({
  id,
  gestorId: 'g1',
  nome: id,
  modalidade: 'FUTSAL',
  coberta: true,
  precoHora: 100,
  horaAbertura: abertura,
  horaFechamento: fechamento,
  endereco: 'Rua Teste',
  latitude: null,
  longitude: null,
  ativa,
});

const r = (id: string, quadraId: string, data: string, inicio: number, fim: number, status: Reserva['status'] = 'ATIVA'): Reserva => ({
  id,
  quadraId,
  jogadorId: 'j1',
  data,
  horaInicio: inicio,
  horaFim: fim,
  valorTotal: (fim - inicio) * 100,
  status,
});

describe('calcularPainel', () => {
  const quadras = [q('A', 18, 20), q('B', 19, 20), q('C', 8, 22, false)];
  const reservas = [
    r('1', 'A', '2026-11-30', 18, 20),
    r('2', 'B', '2026-11-30', 19, 20),
    r('3', 'A', '2026-12-01', 19, 20, 'CANCELADA'),
    r('4', 'A', '2026-12-10', 18, 19), // fora do período
  ];

  const painel = calcularPainel(quadras, reservas, '2026-11-30', 7, '2026-11-30');

  it('ignora quadras inativas, canceladas e reservas fora do período', () => {
    expect(painel.quadrasAtivas).toBe(2);
    expect(painel.reservasNoPeriodo).toBe(2);
    expect(painel.receitaPeriodo).toBe(300);
    expect(painel.reservasHoje).toBe(2);
  });

  it('calcula a ocupação por hora', () => {
    // 18h: 1 quadra aberta × 7 dias = 7; ocupado 1 → 14%
    // 19h: 2 quadras × 7 dias = 14; ocupado 2 → 14%
    expect(painel.ocupacaoPorHora).toEqual([
      { hora: 18, percentual: 14 },
      { hora: 19, percentual: 14 },
    ]);
    expect(painel.ocupacaoGeral).toBe(14);
  });

  it('retorna zeros sem quadras ativas', () => {
    const vazio = calcularPainel([], [], '2026-11-30', 7, '2026-11-30');
    expect(vazio.ocupacaoGeral).toBe(0);
    expect(vazio.ocupacaoPorHora).toEqual([]);
  });
});

describe('distanciaKm', () => {
  it('calcula a distância entre dois pontos de Goiânia', () => {
    const setorBueno = { latitude: -16.7106, longitude: -49.2649 };
    const vilaNova = { latitude: -16.6762, longitude: -49.2425 };
    expect(distanciaKm(setorBueno, vilaNova)).toBeGreaterThan(4);
    expect(distanciaKm(setorBueno, vilaNova)).toBeLessThan(5);
  });
});
