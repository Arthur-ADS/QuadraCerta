/** Cálculo da visão consolidada do gestor (RF11 / R9). */
import { adicionarDias } from './datetime';
import { Quadra, Reserva } from './models';

export interface OcupacaoHora {
  hora: number;
  percentual: number;
}

export interface IndicadoresPainel {
  reservasNoPeriodo: number;
  reservasHoje: number;
  receitaPeriodo: number;
  ocupacaoGeral: number;
  quadrasAtivas: number;
  ocupacaoPorHora: OcupacaoHora[];
}

/**
 * Ocupação de uma hora = horas reservadas naquela hora ÷ horas disponíveis
 * (dias do período × quadras ativas abertas naquela hora).
 * Reservas canceladas não contam.
 */
export function calcularPainel(
  quadras: Quadra[],
  reservas: Reserva[],
  inicioPeriodo: string,
  dias: number,
  hoje: string,
): IndicadoresPainel {
  const fimPeriodo = adicionarDias(inicioPeriodo, dias - 1);
  const ativas = quadras.filter((q) => q.ativa);
  const idsAtivas = new Set(ativas.map((q) => q.id));
  const validas = reservas.filter(
    (r) => r.status !== 'CANCELADA' && r.data >= inicioPeriodo && r.data <= fimPeriodo,
  );

  const ocupacaoPorHora: OcupacaoHora[] = [];
  let totalOcupado = 0;
  let totalDisponivel = 0;

  if (ativas.length > 0) {
    const primeiraHora = Math.min(...ativas.map((q) => q.horaAbertura));
    const ultimaHora = Math.max(...ativas.map((q) => q.horaFechamento));
    for (let hora = primeiraHora; hora < ultimaHora; hora++) {
      const abertas = ativas.filter((q) => q.horaAbertura <= hora && hora < q.horaFechamento).length;
      const disponivel = abertas * dias;
      const ocupado = validas.filter(
        (r) => idsAtivas.has(r.quadraId) && r.horaInicio <= hora && hora < r.horaFim,
      ).length;
      totalOcupado += ocupado;
      totalDisponivel += disponivel;
      ocupacaoPorHora.push({
        hora,
        percentual: disponivel === 0 ? 0 : Math.round((ocupado / disponivel) * 100),
      });
    }
  }

  return {
    reservasNoPeriodo: validas.length,
    reservasHoje: reservas.filter((r) => r.status !== 'CANCELADA' && r.data === hoje).length,
    receitaPeriodo: validas.reduce((soma, r) => soma + r.valorTotal, 0),
    ocupacaoGeral: totalDisponivel === 0 ? 0 : Math.round((totalOcupado / totalDisponivel) * 100),
    quadrasAtivas: ativas.length,
    ocupacaoPorHora,
  };
}
