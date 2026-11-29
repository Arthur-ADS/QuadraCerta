import { Reserva, ResultadoConsulta } from '../../domain/models';
import { reservaLocal } from '../local/reservaLocal';
import { traduzirErro } from '../remote/erros';
import { ReservaLinha, reservaDeLinha } from '../remote/mapeadores';
import { supabase } from '../remote/supabaseClient';
import { consultarComCache, exigirConexao } from './comum';

const CAMPOS_JOGADOR = '*, quadras(nome)';
const CAMPOS_GESTOR = '*, quadras!inner(nome, gestor_id), usuarios(nome)';

export interface DadosReserva {
  quadraId: string;
  jogadorId: string;
  data: string;
  horaInicio: number;
  horaFim: number;
  valorTotal: number;
}

async function salvarLocal(linha: unknown): Promise<Reserva> {
  const reserva = reservaDeLinha(linha as ReservaLinha);
  await reservaLocal.salvar(reserva);
  return reserva;
}

export const reservaRepository = {
  listarDoJogador(jogadorId: string): Promise<ResultadoConsulta<Reserva[]>> {
    return consultarComCache(
      async () => {
        const { data, error } = await supabase
          .from('reservas')
          .select(CAMPOS_JOGADOR)
          .eq('jogador_id', jogadorId)
          .order('data')
          .order('hora_inicio');
        if (error) throw error;
        return (data as ReservaLinha[]).map(reservaDeLinha);
      },
      reservaLocal.substituirTodas,
      reservaLocal.listar,
    );
  },

  listarDoGestor(gestorId: string): Promise<ResultadoConsulta<Reserva[]>> {
    return consultarComCache(
      async () => {
        const { data, error } = await supabase
          .from('reservas')
          .select(CAMPOS_GESTOR)
          .eq('quadras.gestor_id', gestorId)
          .order('data')
          .order('hora_inicio');
        if (error) throw error;
        return (data as ReservaLinha[]).map(reservaDeLinha);
      },
      reservaLocal.substituirTodas,
      reservaLocal.listar,
    );
  },

  async criar(dados: DadosReserva): Promise<Reserva> {
    await exigirConexao();
    const { data, error } = await supabase
      .from('reservas')
      .insert({
        quadra_id: dados.quadraId,
        jogador_id: dados.jogadorId,
        data: dados.data,
        hora_inicio: dados.horaInicio,
        hora_fim: dados.horaFim,
        valor_total: dados.valorTotal,
      })
      .select(CAMPOS_JOGADOR)
      .single();
    if (error) throw traduzirErro(error);
    return salvarLocal(data);
  },

  async remarcar(id: string, dados: Omit<DadosReserva, 'jogadorId'>): Promise<Reserva> {
    await exigirConexao();
    const { data, error } = await supabase
      .from('reservas')
      .update({
        quadra_id: dados.quadraId,
        data: dados.data,
        hora_inicio: dados.horaInicio,
        hora_fim: dados.horaFim,
        valor_total: dados.valorTotal,
      })
      .eq('id', id)
      .select(CAMPOS_JOGADOR)
      .single();
    if (error) throw traduzirErro(error);
    return salvarLocal(data);
  },

  /** Cancelamento é uma exclusão lógica: a reserva permanece no histórico. */
  async cancelar(reserva: Reserva): Promise<Reserva> {
    await exigirConexao();
    const { error } = await supabase.from('reservas').update({ status: 'CANCELADA' }).eq('id', reserva.id);
    if (error) throw traduzirErro(error);
    const cancelada: Reserva = { ...reserva, status: 'CANCELADA' };
    await reservaLocal.salvar(cancelada);
    return cancelada;
  },

  /** Exclusão física, permitida apenas para reservas que não estão ativas. */
  async removerDoHistorico(id: string): Promise<void> {
    await exigirConexao();
    const { error } = await supabase.from('reservas').delete().eq('id', id);
    if (error) throw traduzirErro(error);
    await reservaLocal.remover(id);
  },
};
