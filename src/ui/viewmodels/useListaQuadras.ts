import { useCallback, useMemo, useState } from 'react';
import { Coordenadas, distanciaKm } from '../../domain/geo';
import { Modalidade, Quadra } from '../../domain/models';
import { quadraRepository } from '../../data/repositories/quadraRepository';
import { obterLocalizacaoAtual } from '../../services/localizacao';
import { useConsulta } from './useConsulta';

export type Ordenacao = 'nome' | 'preco' | 'distancia';
export type FiltroCobertura = 'todas' | 'coberta' | 'descoberta';

export interface QuadraNaLista extends Quadra {
  distanciaKm: number | null;
}

/** ViewModel da lista de quadras (T3): busca, filtros e ordenação (RF05, RF13, R9). */
export function useListaQuadras() {
  const consulta = useConsulta(useCallback(() => quadraRepository.listarTodas(), []));
  const [busca, setBusca] = useState('');
  const [modalidade, setModalidade] = useState<Modalidade | null>(null);
  const [cobertura, setCobertura] = useState<FiltroCobertura>('todas');
  const [precoMaximo, setPrecoMaximo] = useState<number | null>(null);
  const [ordenacao, setOrdenacao] = useState<Ordenacao>('nome');
  const [posicao, setPosicao] = useState<Coordenadas | null>(null);
  const [avisoLocalizacao, setAvisoLocalizacao] = useState<string | null>(null);
  const [localizando, setLocalizando] = useState(false);

  const ordenarPorDistancia = useCallback(async () => {
    setLocalizando(true);
    const resultado = await obterLocalizacaoAtual();
    setLocalizando(false);
    if (resultado.tipo === 'ok') {
      setPosicao(resultado.coordenadas);
      setOrdenacao('distancia');
      setAvisoLocalizacao(null);
    } else {
      setAvisoLocalizacao(
        resultado.tipo === 'negada'
          ? 'Permissão de localização negada. Você pode ativá-la nas configurações do aparelho.'
          : 'Não foi possível obter sua localização agora.',
      );
    }
  }, []);

  const quadras: QuadraNaLista[] = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const lista = (consulta.dados ?? [])
      .filter((q) => q.ativa)
      .filter((q) => !termo || q.nome.toLowerCase().includes(termo) || q.endereco.toLowerCase().includes(termo))
      .filter((q) => !modalidade || q.modalidade === modalidade)
      .filter((q) => cobertura === 'todas' || q.coberta === (cobertura === 'coberta'))
      .filter((q) => precoMaximo === null || q.precoHora <= precoMaximo)
      .map((q) => ({
        ...q,
        distanciaKm:
          posicao && q.latitude !== null && q.longitude !== null
            ? distanciaKm(posicao, { latitude: q.latitude, longitude: q.longitude })
            : null,
      }));

    return lista.sort((a, b) => {
      if (ordenacao === 'preco') return a.precoHora - b.precoHora;
      if (ordenacao === 'distancia') return (a.distanciaKm ?? Infinity) - (b.distanciaKm ?? Infinity);
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
  }, [consulta.dados, busca, modalidade, cobertura, precoMaximo, ordenacao, posicao]);

  const filtrosAtivos = !!busca || !!modalidade || cobertura !== 'todas' || precoMaximo !== null;

  function limparFiltros() {
    setBusca('');
    setModalidade(null);
    setCobertura('todas');
    setPrecoMaximo(null);
  }

  return {
    ...consulta,
    quadras,
    busca,
    setBusca,
    modalidade,
    setModalidade,
    cobertura,
    setCobertura,
    precoMaximo,
    setPrecoMaximo,
    ordenacao,
    setOrdenacao,
    ordenarPorDistancia,
    localizando,
    avisoLocalizacao,
    filtrosAtivos,
    limparFiltros,
  };
}
