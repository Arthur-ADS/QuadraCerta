import { useEffect, useMemo, useState } from 'react';
import { Reserva } from '../../domain/models';
import { RegraNegocioError, validarNovaReserva } from '../../domain/rules';
import { traduzirErro } from '../../data/remote/erros';
import { reservaRepository } from '../../data/repositories/reservaRepository';
import { agendarLembrete, cancelarLembrete } from '../../services/lembretes';
import { chuvaNoIntervalo } from '../../services/previsaoTempo';
import { useUsuario } from '../context/AuthContext';
import { useAgenda } from './useAgenda';

interface Params {
  quadraId: string;
  data?: string;
  hora?: number;
  /** Presente quando a tela é usada para remarcar (RF08) */
  reserva?: Reserva;
}

export interface ResultadoConfirmacao {
  reserva: Reserva;
  lembreteAgendado: boolean;
}

/** ViewModel da nova reserva / remarcação (T5): aplica RN1 a RN6 antes de enviar. */
export function useNovaReserva({ quadraId, data, hora, reserva }: Params) {
  const usuario = useUsuario();
  const agenda = useAgenda(quadraId, data ?? reserva?.data);
  const [horaInicio, setHoraInicio] = useState<number | null>(hora ?? reserva?.horaInicio ?? null);
  const [duracao, setDuracao] = useState<number>(reserva ? reserva.horaFim - reserva.horaInicio : 1);
  const [minhasReservas, setMinhasReservas] = useState<Reserva[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    reservaRepository
      .listarDoJogador(usuario.id)
      .then((r) => setMinhasReservas(r.dados))
      .catch(() => setMinhasReservas([]));
  }, [usuario.id]);

  // Ao trocar de data, o horário escolhido deixa de valer
  function escolherData(novaData: string) {
    agenda.setData(novaData);
    setHoraInicio(null);
    setErro(null);
  }

  const horaFim = horaInicio !== null ? horaInicio + duracao : null;
  const valorTotal = agenda.quadra ? agenda.quadra.precoHora * duracao : 0;
  const chanceChuva =
    horaInicio !== null && horaFim !== null && agenda.quadra && !agenda.quadra.coberta
      ? chuvaNoIntervalo(agenda.previsao, horaInicio, horaFim)
      : null;

  // Horas livres considerando a própria reserva como livre na remarcação
  const horasLivres = useMemo(() => {
    const propria =
      reserva && reserva.data === agenda.data
        ? Array.from({ length: reserva.horaFim - reserva.horaInicio }, (_, i) => reserva.horaInicio + i)
        : [];
    return agenda.agenda.filter((h) => h.situacao === 'livre' || propria.includes(h.hora)).map((h) => h.hora);
  }, [agenda.agenda, agenda.data, reserva]);

  async function confirmar(): Promise<ResultadoConfirmacao | null> {
    if (!agenda.quadra || horaInicio === null) {
      setErro('Escolha um horário.');
      return null;
    }
    if (!agenda.ocupados) {
      setErro('Não foi possível consultar a agenda. Verifique sua conexão.');
      return null;
    }
    setErro(null);
    setEnviando(true);
    try {
      const validada = validarNovaReserva({
        quadra: agenda.quadra,
        data: agenda.data,
        horaInicio,
        duracao,
        ocupados: agenda.ocupados,
        reservasDoJogador: minhasReservas,
        agora: new Date(),
        reservaEmEdicao: reserva,
      });
      const dados = {
        quadraId: agenda.quadra.id,
        data: agenda.data,
        horaInicio,
        horaFim: validada.horaFim,
        valorTotal: validada.valorTotal,
      };
      const salva = reserva
        ? await reservaRepository.remarcar(reserva.id, dados)
        : await reservaRepository.criar({ ...dados, jogadorId: usuario.id });

      if (reserva) await cancelarLembrete(reserva.id);
      const lembreteAgendado = await agendarLembrete(salva, agenda.quadra.nome);
      return { reserva: salva, lembreteAgendado };
    } catch (e) {
      const mensagem = e instanceof RegraNegocioError ? e.message : traduzirErro(e).message;
      setErro(mensagem);
      // Se outra pessoa reservou antes (RN1 no servidor), atualiza a agenda
      agenda.recarregarAgenda();
      return null;
    } finally {
      setEnviando(false);
    }
  }

  return {
    ...agenda,
    escolherData,
    horasLivres,
    horaInicio,
    setHoraInicio: (h: number) => {
      setHoraInicio(h);
      setErro(null);
    },
    duracao,
    setDuracao: (d: number) => {
      setDuracao(d);
      setErro(null);
    },
    horaFim,
    valorTotal,
    chanceChuva,
    erro,
    enviando,
    confirmar,
    remarcando: !!reserva,
  };
}
