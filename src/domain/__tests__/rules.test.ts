import { describe, expect, it } from '@jest/globals';
import { inicioDaSemana } from '../datetime';
import { Quadra, Reserva } from '../models';
import {
  montarAgenda,
  podeAlterarReserva,
  podeExcluirQuadra,
  RegraNegocioError,
  statusExibicao,
  validarCadastro,
  validarNovaReserva,
  validarQuadra,
} from '../rules';

// Quarta-feira, 02/12/2026, 10h
const AGORA = new Date(2026, 11, 2, 10, 0, 0);

const quadra: Quadra = {
  id: 'q1',
  gestorId: 'g1',
  nome: 'Society Setor Bueno',
  modalidade: 'SOCIETY',
  coberta: false,
  precoHora: 120,
  horaAbertura: 8,
  horaFechamento: 23,
  endereco: 'Rua T-55, Setor Bueno',
  latitude: -16.71,
  longitude: -49.26,
  ativa: true,
};

function reserva(parcial: Partial<Reserva>): Reserva {
  return {
    id: 'r1',
    quadraId: 'q1',
    jogadorId: 'j1',
    data: '2026-12-04',
    horaInicio: 20,
    horaFim: 21,
    valorTotal: 120,
    status: 'ATIVA',
    ...parcial,
  };
}

function erroDe(fn: () => unknown): RegraNegocioError {
  try {
    fn();
  } catch (e) {
    if (e instanceof RegraNegocioError) return e;
    throw e;
  }
  throw new Error('Era esperado um erro de regra de negócio');
}

const base = {
  quadra,
  data: '2026-12-04',
  horaInicio: 20,
  duracao: 2,
  ocupados: [],
  reservasDoJogador: [],
  agora: AGORA,
};

describe('validarNovaReserva', () => {
  it('aceita reserva válida e calcula o valor (RN4)', () => {
    expect(validarNovaReserva(base)).toEqual({ horaFim: 22, valorTotal: 240 });
  });

  it('RN1: recusa horário sobreposto', () => {
    const e = erroDe(() => validarNovaReserva({ ...base, ocupados: [{ horaInicio: 21, horaFim: 22 }] }));
    expect(e.codigo).toBe('RN1');
  });

  it('RN1: aceita horário adjacente', () => {
    expect(() => validarNovaReserva({ ...base, ocupados: [{ horaInicio: 22, horaFim: 23 }] })).not.toThrow();
  });

  it('RN1: na remarcação desconsidera o próprio horário', () => {
    const original = reserva({ horaInicio: 20, horaFim: 21 });
    expect(() =>
      validarNovaReserva({ ...base, ocupados: [{ horaInicio: 20, horaFim: 21 }], reservaEmEdicao: original }),
    ).not.toThrow();
  });

  it('RN3: recusa a 4ª reserva ativa da semana', () => {
    const tres = [
      reserva({ id: 'a', data: '2026-11-30' }),
      reserva({ id: 'b', data: '2026-12-02' }),
      reserva({ id: 'c', data: '2026-12-06' }),
    ];
    expect(erroDe(() => validarNovaReserva({ ...base, reservasDoJogador: tres })).codigo).toBe('RN3');
  });

  it('RN3: canceladas e de outras semanas não contam', () => {
    const lista = [
      reserva({ id: 'a', data: '2026-11-30' }),
      reserva({ id: 'b', data: '2026-12-02', status: 'CANCELADA' }),
      reserva({ id: 'c', data: '2026-12-07' }),
      reserva({ id: 'd', data: '2026-12-06' }),
    ];
    expect(() => validarNovaReserva({ ...base, reservasDoJogador: lista })).not.toThrow();
  });

  it('RN4: recusa horário fora do funcionamento e duração inválida', () => {
    expect(erroDe(() => validarNovaReserva({ ...base, horaInicio: 22, duracao: 2 })).codigo).toBe('RN4');
    expect(erroDe(() => validarNovaReserva({ ...base, horaInicio: 7, duracao: 1 })).codigo).toBe('RN4');
    expect(erroDe(() => validarNovaReserva({ ...base, duracao: 3 })).codigo).toBe('RN4');
  });

  it('RN5: recusa passado e mais de 30 dias', () => {
    expect(erroDe(() => validarNovaReserva({ ...base, data: '2026-12-02', horaInicio: 9, duracao: 1 })).codigo).toBe('RN5');
    expect(erroDe(() => validarNovaReserva({ ...base, data: '2027-01-02' })).codigo).toBe('RN5');
    expect(() => validarNovaReserva({ ...base, data: '2027-01-01' })).not.toThrow();
  });

  it('RN6: recusa quadra desativada', () => {
    expect(erroDe(() => validarNovaReserva({ ...base, quadra: { ...quadra, ativa: false } })).codigo).toBe('RN6');
  });
});

describe('podeAlterarReserva (RN2)', () => {
  it('jogador pode cancelar com mais de 2 h de antecedência', () => {
    expect(podeAlterarReserva(reserva({ data: '2026-12-02', horaInicio: 12, horaFim: 13 }), 'JOGADOR', AGORA).permitido).toBe(true);
  });

  it('jogador não pode cancelar com menos de 2 h', () => {
    expect(podeAlterarReserva(reserva({ data: '2026-12-02', horaInicio: 11, horaFim: 12 }), 'JOGADOR', AGORA).permitido).toBe(false);
  });

  it('gestor pode cancelar a qualquer momento', () => {
    expect(podeAlterarReserva(reserva({ data: '2026-12-02', horaInicio: 11, horaFim: 12 }), 'GESTOR', AGORA).permitido).toBe(true);
  });

  it('não altera reserva cancelada ou concluída', () => {
    expect(podeAlterarReserva(reserva({ status: 'CANCELADA' }), 'GESTOR', AGORA).permitido).toBe(false);
    expect(podeAlterarReserva(reserva({ data: '2026-12-01' }), 'GESTOR', AGORA).permitido).toBe(false);
  });
});

describe('demais regras', () => {
  it('statusExibicao marca como concluída a reserva que já terminou', () => {
    expect(statusExibicao(reserva({ data: '2026-12-01' }), AGORA)).toBe('CONCLUIDA');
    expect(statusExibicao(reserva({}), AGORA)).toBe('ATIVA');
  });

  it('RN6: não permite excluir quadra com reserva futura ativa', () => {
    expect(podeExcluirQuadra([reserva({})], AGORA).permitido).toBe(false);
    expect(podeExcluirQuadra([reserva({ status: 'CANCELADA' }), reserva({ data: '2026-11-20' })], AGORA).permitido).toBe(true);
  });

  it('montarAgenda classifica horários', () => {
    const agenda = montarAgenda(quadra, '2026-12-02', [{ horaInicio: 14, horaFim: 16 }], AGORA);
    expect(agenda).toHaveLength(15);
    expect(agenda.find((h) => h.hora === 9)?.situacao).toBe('passado');
    expect(agenda.find((h) => h.hora === 15)?.situacao).toBe('ocupado');
    expect(agenda.find((h) => h.hora === 16)?.situacao).toBe('livre');
  });

  it('validarQuadra aponta campos inválidos', () => {
    const erros = validarQuadra({ ...quadra, nome: 'A', precoHora: 0, horaAbertura: 22, horaFechamento: 10, endereco: '' });
    expect(Object.keys(erros).sort()).toEqual(['endereco', 'horaFechamento', 'nome', 'precoHora']);
    expect(validarQuadra(quadra)).toEqual({});
  });

  it('validarCadastro confere e-mail e senha', () => {
    const erros = validarCadastro({ nome: 'Ana', email: 'ana@', senha: '123', confirmacaoSenha: '1234' });
    expect(Object.keys(erros).sort()).toEqual(['confirmacaoSenha', 'email', 'senha']);
  });

  it('inicioDaSemana retorna a segunda-feira', () => {
    expect(inicioDaSemana('2026-12-06')).toBe('2026-11-30'); // domingo
    expect(inicioDaSemana('2026-11-30')).toBe('2026-11-30'); // segunda
  });
});
