import { useCallback, useMemo, useState } from 'react';
import { adicionarDias, hojeISO, inicioDaSemana } from '../../domain/datetime';
import { Quadra, Reserva, ResultadoConsulta } from '../../domain/models';
import { calcularPainel } from '../../domain/painel';
import { statusExibicao } from '../../domain/rules';
import { traduzirErro } from '../../data/remote/erros';
import { quadraRepository } from '../../data/repositories/quadraRepository';
import { reservaRepository } from '../../data/repositories/reservaRepository';
import { useConsulta } from './useConsulta';

export type Periodo = 'semanaAtual' | 'proximaSemana';

interface DadosPainel {
  quadras: Quadra[];
  reservas: Reserva[];
}

/** ViewModel do painel do gestor (T9): indicadores e reservas recebidas (RF10, RF11). */
export function usePainel(gestorId: string) {
  const consultar = useCallback(async (): Promise<ResultadoConsulta<DadosPainel>> => {
    const [quadras, reservas] = await Promise.all([
      quadraRepository.listarDoGestor(gestorId),
      reservaRepository.listarDoGestor(gestorId),
    ]);
    const origem = quadras.origem === 'cache' || reservas.origem === 'cache' ? 'cache' : 'remoto';
    return { dados: { quadras: quadras.dados, reservas: reservas.dados }, origem };
  }, [gestorId]);

  const consulta = useConsulta(consultar);
  const [periodo, setPeriodo] = useState<Periodo>('semanaAtual');
  const [quadraFiltro, setQuadraFiltro] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [cancelando, setCancelando] = useState<string | null>(null);

  const hoje = hojeISO();
  const inicio = periodo === 'semanaAtual' ? inicioDaSemana(hoje) : adicionarDias(inicioDaSemana(hoje), 7);

  const indicadores = useMemo(() => {
    const d = consulta.dados;
    return d ? calcularPainel(d.quadras, d.reservas, inicio, 7, hoje) : null;
  }, [consulta.dados, inicio, hoje]);

  const proximas = useMemo(() => {
    const agora = new Date();
    return (consulta.dados?.reservas ?? [])
      .filter((r) => statusExibicao(r, agora) === 'ATIVA')
      .filter((r) => !quadraFiltro || r.quadraId === quadraFiltro);
  }, [consulta.dados, quadraFiltro]);

  async function cancelar(reserva: Reserva) {
    setCancelando(reserva.id);
    setErroAcao(null);
    try {
      await reservaRepository.cancelar(reserva);
      await consulta.recarregar();
    } catch (e) {
      setErroAcao(traduzirErro(e).message);
    } finally {
      setCancelando(null);
    }
  }

  return {
    ...consulta,
    periodo,
    setPeriodo,
    inicioPeriodo: inicio,
    indicadores,
    quadras: consulta.dados?.quadras ?? [],
    proximas,
    quadraFiltro,
    setQuadraFiltro,
    cancelar,
    cancelando,
    erroAcao,
  };
}
