/**
 * Integração externa (R7): previsão de chuva por hora via Open-Meteo.
 * API gratuita, sem chave de acesso. Em caso de falha retorna null e o app
 * apenas deixa de exibir o alerta (degradação graciosa, RNF09).
 */
import { OPEN_METEO_URL, TEMPO_LIMITE_REDE_MS } from '../config/env';
import { diferencaEmDias, hojeISO } from '../domain/datetime';

/** Probabilidade de chuva (0–100) por hora do dia. */
export type PrevisaoPorHora = Record<number, number>;

/** A Open-Meteo oferece previsão para até 16 dias. */
export const DIAS_COM_PREVISAO = 15;

export const LIMIAR_ALERTA_CHUVA = 50;

interface RespostaOpenMeteo {
  hourly?: { time: string[]; precipitation_probability: (number | null)[] };
}

export async function buscarPrevisaoChuva(
  latitude: number,
  longitude: number,
  data: string,
): Promise<PrevisaoPorHora | null> {
  if (diferencaEmDias(hojeISO(), data) > DIAS_COM_PREVISAO) return null;

  const parametros = new URLSearchParams({
    latitude: latitude.toFixed(4),
    longitude: longitude.toFixed(4),
    hourly: 'precipitation_probability',
    timezone: 'America/Sao_Paulo',
    start_date: data,
    end_date: data,
  });

  const controle = new AbortController();
  const temporizador = setTimeout(() => controle.abort(), TEMPO_LIMITE_REDE_MS);
  try {
    const resposta = await fetch(`${OPEN_METEO_URL}?${parametros.toString()}`, { signal: controle.signal });
    if (!resposta.ok) return null;
    const corpo = (await resposta.json()) as RespostaOpenMeteo;
    if (!corpo.hourly) return null;

    const previsao: PrevisaoPorHora = {};
    corpo.hourly.time.forEach((instante, i) => {
      const hora = Number(instante.slice(11, 13));
      const probabilidade = corpo.hourly!.precipitation_probability[i];
      if (probabilidade !== null && probabilidade !== undefined) previsao[hora] = probabilidade;
    });
    return previsao;
  } catch {
    return null;
  } finally {
    clearTimeout(temporizador);
  }
}

/** Maior probabilidade de chuva entre as horas da reserva. */
export function chuvaNoIntervalo(previsao: PrevisaoPorHora | null, horaInicio: number, horaFim: number): number | null {
  if (!previsao) return null;
  const valores: number[] = [];
  for (let h = horaInicio; h < horaFim; h++) {
    if (previsao[h] !== undefined) valores.push(previsao[h]);
  }
  return valores.length ? Math.max(...valores) : null;
}
