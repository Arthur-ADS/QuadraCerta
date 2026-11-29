import { Intervalo, Quadra, QuadraInput, ResultadoConsulta } from '../../domain/models';
import { validarQuadra } from '../../domain/rules';
import { quadraLocal } from '../local/quadraLocal';
import { ErroApp, traduzirErro } from '../remote/erros';
import { linhaDeQuadraInput, QuadraLinha, quadraDeLinha } from '../remote/mapeadores';
import { supabase } from '../remote/supabaseClient';
import { consultarComCache, exigirConexao } from './comum';

async function buscarQuadras(gestorId?: string): Promise<Quadra[]> {
  let consulta = supabase.from('quadras').select('*').order('nome');
  if (gestorId) consulta = consulta.eq('gestor_id', gestorId);
  const { data, error } = await consulta;
  if (error) throw error;
  return (data as QuadraLinha[]).map(quadraDeLinha);
}

export const quadraRepository = {
  /** Todas as quadras (visão do jogador). */
  listarTodas(): Promise<ResultadoConsulta<Quadra[]>> {
    return consultarComCache(() => buscarQuadras(), quadraLocal.substituirTodas, quadraLocal.listar);
  },

  /** Quadras do gestor autenticado. */
  listarDoGestor(gestorId: string): Promise<ResultadoConsulta<Quadra[]>> {
    return consultarComCache(() => buscarQuadras(gestorId), quadraLocal.substituirTodas, quadraLocal.listar);
  },

  async buscarPorId(id: string): Promise<ResultadoConsulta<Quadra | null>> {
    return consultarComCache<Quadra | null>(
      async () => {
        const { data, error } = await supabase.from('quadras').select('*').eq('id', id).maybeSingle();
        if (error) throw error;
        return data ? quadraDeLinha(data as QuadraLinha) : null;
      },
      async (q) => {
        if (q) await quadraLocal.salvar(q);
      },
      () => quadraLocal.buscarPorId(id),
    );
  },

  /** Inclui (sem id) ou altera (com id) uma quadra. */
  async salvar(gestorId: string, dados: QuadraInput, id?: string): Promise<Quadra> {
    const erros = validarQuadra(dados);
    if (Object.keys(erros).length > 0) {
      throw new ErroApp('Há campos inválidos no formulário.', 'validacao');
    }
    await exigirConexao();
    const linha = linhaDeQuadraInput(dados);
    const resposta = id
      ? await supabase.from('quadras').update(linha).eq('id', id).select('*').single()
      : await supabase.from('quadras').insert({ ...linha, gestor_id: gestorId }).select('*').single();
    if (resposta.error) throw traduzirErro(resposta.error);
    const quadra = quadraDeLinha(resposta.data as QuadraLinha);
    await quadraLocal.salvar(quadra);
    return quadra;
  },

  async alterarAtiva(quadra: Quadra, ativa: boolean): Promise<Quadra> {
    await exigirConexao();
    const { data, error } = await supabase
      .from('quadras')
      .update({ ativa })
      .eq('id', quadra.id)
      .select('*')
      .single();
    if (error) throw traduzirErro(error);
    const atualizada = quadraDeLinha(data as QuadraLinha);
    await quadraLocal.salvar(atualizada);
    return atualizada;
  },

  /** A RN6 é verificada no app e reforçada por trigger no banco. */
  async excluir(id: string): Promise<void> {
    await exigirConexao();
    const { error } = await supabase.from('quadras').delete().eq('id', id);
    if (error) throw traduzirErro(error);
    await quadraLocal.remover(id);
  },

  /** Horários ocupados na data, sem expor quem reservou. Exige conexão. */
  async horariosOcupados(quadraId: string, data: string): Promise<Intervalo[]> {
    await exigirConexao();
    const { data: linhas, error } = await supabase.rpc('horarios_ocupados', {
      p_quadra_id: quadraId,
      p_data: data,
    });
    if (error) throw traduzirErro(error);
    return (linhas as { hora_inicio: number; hora_fim: number }[]).map((l) => ({
      horaInicio: l.hora_inicio,
      horaFim: l.hora_fim,
    }));
  },
};
