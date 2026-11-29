import { Reserva, StatusReserva } from '../../domain/models';
import { obterBanco } from './database';

interface LinhaLocal {
  id: string;
  quadra_id: string;
  jogador_id: string;
  data: string;
  hora_inicio: number;
  hora_fim: number;
  valor_total: number;
  status: string;
  quadra_nome: string | null;
  jogador_nome: string | null;
}

function deLinha(l: LinhaLocal): Reserva {
  return {
    id: l.id,
    quadraId: l.quadra_id,
    jogadorId: l.jogador_id,
    data: l.data,
    horaInicio: l.hora_inicio,
    horaFim: l.hora_fim,
    valorTotal: l.valor_total,
    status: l.status as StatusReserva,
    quadraNome: l.quadra_nome ?? undefined,
    jogadorNome: l.jogador_nome ?? undefined,
  };
}

const INSERIR = `INSERT OR REPLACE INTO reservas
  (id, quadra_id, jogador_id, data, hora_inicio, hora_fim, valor_total, status, quadra_nome, jogador_nome)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`;

function parametros(r: Reserva) {
  return [
    r.id, r.quadraId, r.jogadorId, r.data, r.horaInicio, r.horaFim, r.valorTotal, r.status,
    r.quadraNome ?? null, r.jogadorNome ?? null,
  ];
}

export const reservaLocal = {
  async listar(): Promise<Reserva[]> {
    const banco = await obterBanco();
    const linhas = await banco.getAllAsync<LinhaLocal>('SELECT * FROM reservas ORDER BY data, hora_inicio');
    return linhas.map(deLinha);
  },

  async listarDaQuadra(quadraId: string, data: string): Promise<Reserva[]> {
    const banco = await obterBanco();
    const linhas = await banco.getAllAsync<LinhaLocal>(
      'SELECT * FROM reservas WHERE quadra_id = ? AND data = ? ORDER BY hora_inicio',
      quadraId,
      data,
    );
    return linhas.map(deLinha);
  },

  async substituirTodas(reservas: Reserva[]): Promise<void> {
    const banco = await obterBanco();
    await banco.withTransactionAsync(async () => {
      await banco.runAsync('DELETE FROM reservas');
      for (const r of reservas) {
        await banco.runAsync(INSERIR, parametros(r));
      }
    });
  },

  async salvar(reserva: Reserva): Promise<void> {
    const banco = await obterBanco();
    await banco.runAsync(INSERIR, parametros(reserva));
  },

  async remover(id: string): Promise<void> {
    const banco = await obterBanco();
    await banco.runAsync('DELETE FROM reservas WHERE id = ?', id);
  },
};
