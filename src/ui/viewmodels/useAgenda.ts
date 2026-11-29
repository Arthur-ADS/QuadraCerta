import { useCallback, useEffect, useMemo, useState } from 'react';
import { hojeISO } from '../../domain/datetime';
import { Intervalo } from '../../domain/models';
import { datasReservaveis, montarAgenda } from '../../domain/rules';
import { traduzirErro } from '../../data/remote/erros';
import { quadraRepository } from '../../data/repositories/quadraRepository';
import { buscarPrevisaoChuva, PrevisaoPorHora } from '../../services/previsaoTempo';
import { useConsulta } from './useConsulta';

/**
 * ViewModel compartilhado pelas telas de detalhe (T4) e de nova reserva (T5):
 * carrega a quadra, os horários ocupados da data escolhida e a previsão de chuva.
 */
export function useAgenda(quadraId: string, dataInicial?: string) {
  const quadraConsulta = useConsulta(useCallback(() => quadraRepository.buscarPorId(quadraId), [quadraId]));
  const quadra = quadraConsulta.dados ?? null;

  const [data, setData] = useState(dataInicial ?? hojeISO());
  const [ocupados, setOcupados] = useState<Intervalo[] | null>(null);
  const [carregandoAgenda, setCarregandoAgenda] = useState(true);
  const [erroAgenda, setErroAgenda] = useState<string | null>(null);
  const [previsao, setPrevisao] = useState<PrevisaoPorHora | null>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true;
    setCarregandoAgenda(true);
    setErroAgenda(null);
    quadraRepository
      .horariosOcupados(quadraId, data)
      .then((lista) => ativo && setOcupados(lista))
      .catch((e) => {
        if (!ativo) return;
        setOcupados(null);
        setErroAgenda(traduzirErro(e).message);
      })
      .finally(() => ativo && setCarregandoAgenda(false));
    return () => {
      ativo = false;
    };
  }, [quadraId, data, versao]);

  // A previsão só interessa para quadras descobertas com localização cadastrada
  useEffect(() => {
    let ativo = true;
    setPrevisao(null);
    if (quadra && !quadra.coberta && quadra.latitude !== null && quadra.longitude !== null) {
      buscarPrevisaoChuva(quadra.latitude, quadra.longitude, data).then((p) => ativo && setPrevisao(p));
    }
    return () => {
      ativo = false;
    };
  }, [quadra, data]);

  const agenda = useMemo(
    () => (quadra && ocupados ? montarAgenda(quadra, data, ocupados, new Date()) : []),
    [quadra, ocupados, data],
  );

  return {
    quadra,
    carregandoQuadra: quadraConsulta.carregando,
    erroQuadra: quadraConsulta.erro,
    origemQuadra: quadraConsulta.origem,
    recarregarQuadra: quadraConsulta.recarregar,
    datas: datasReservaveis(new Date()),
    data,
    setData,
    ocupados,
    agenda,
    carregandoAgenda,
    erroAgenda,
    recarregarAgenda: () => setVersao((v) => v + 1),
    previsao,
  };
}
