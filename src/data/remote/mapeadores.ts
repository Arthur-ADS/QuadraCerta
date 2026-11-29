/** Conversão entre as linhas do banco (snake_case) e os modelos do domínio. */
import { Modalidade, Quadra, QuadraInput, Reserva, StatusReserva } from '../../domain/models';

export interface QuadraLinha {
  id: string;
  gestor_id: string;
  nome: string;
  modalidade: string;
  coberta: boolean;
  preco_hora: number | string;
  hora_abertura: number;
  hora_fechamento: number;
  endereco: string;
  latitude: number | null;
  longitude: number | null;
  ativa: boolean;
}

export interface ReservaLinha {
  id: string;
  quadra_id: string;
  jogador_id: string;
  data: string;
  hora_inicio: number;
  hora_fim: number;
  valor_total: number | string;
  status: string;
  quadras?: { nome: string } | null;
  usuarios?: { nome: string } | null;
}

export function quadraDeLinha(l: QuadraLinha): Quadra {
  return {
    id: l.id,
    gestorId: l.gestor_id,
    nome: l.nome,
    modalidade: l.modalidade as Modalidade,
    coberta: l.coberta,
    precoHora: Number(l.preco_hora),
    horaAbertura: l.hora_abertura,
    horaFechamento: l.hora_fechamento,
    endereco: l.endereco,
    latitude: l.latitude,
    longitude: l.longitude,
    ativa: l.ativa,
  };
}

export function linhaDeQuadraInput(q: QuadraInput) {
  return {
    nome: q.nome.trim(),
    modalidade: q.modalidade,
    coberta: q.coberta,
    preco_hora: q.precoHora,
    hora_abertura: q.horaAbertura,
    hora_fechamento: q.horaFechamento,
    endereco: q.endereco.trim(),
    latitude: q.latitude,
    longitude: q.longitude,
    ativa: q.ativa,
  };
}

export function reservaDeLinha(l: ReservaLinha): Reserva {
  return {
    id: l.id,
    quadraId: l.quadra_id,
    jogadorId: l.jogador_id,
    data: l.data,
    horaInicio: l.hora_inicio,
    horaFim: l.hora_fim,
    valorTotal: Number(l.valor_total),
    status: l.status as StatusReserva,
    quadraNome: l.quadras?.nome,
    jogadorNome: l.usuarios?.nome,
  };
}
