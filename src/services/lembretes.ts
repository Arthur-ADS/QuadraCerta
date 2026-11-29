/**
 * Recurso nativo (R8): notificação local de lembrete 1 hora antes da reserva (RF14).
 * O identificador da notificação fica no SQLite para cancelar o lembrete
 * quando a reserva é cancelada ou remarcada.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { formatarIntervalo, inicioDaReserva } from '../domain/datetime';
import { Reserva } from '../domain/models';
import { obterBanco } from '../data/local/database';

const CANAL = 'lembretes';
const ANTECEDENCIA_MS = 60 * 60 * 1000;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function prepararPermissao(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CANAL, {
      name: 'Lembretes de reserva',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const atual = await Notifications.getPermissionsAsync();
  if (atual.granted) return true;
  const pedido = await Notifications.requestPermissionsAsync();
  return pedido.granted;
}

/** Agenda o lembrete. Retorna false se não houver permissão ou se faltar menos de 1 h. */
export async function agendarLembrete(reserva: Reserva, nomeQuadra: string): Promise<boolean> {
  try {
    const quando = inicioDaReserva(reserva.data, reserva.horaInicio).getTime() - ANTECEDENCIA_MS;
    if (quando <= Date.now()) return false;
    if (!(await prepararPermissao())) return false;

    await cancelarLembrete(reserva.id);
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Sua reserva começa em 1 hora',
        body: `${nomeQuadra} · ${formatarIntervalo(reserva.horaInicio, reserva.horaFim)}`,
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: quando, channelId: CANAL },
    });
    const banco = await obterBanco();
    await banco.runAsync(
      'INSERT OR REPLACE INTO lembretes (reserva_id, notificacao_id) VALUES (?, ?)',
      reserva.id,
      id,
    );
    return true;
  } catch {
    return false;
  }
}

export async function cancelarLembrete(reservaId: string): Promise<void> {
  try {
    const banco = await obterBanco();
    const linha = await banco.getFirstAsync<{ notificacao_id: string }>(
      'SELECT notificacao_id FROM lembretes WHERE reserva_id = ?',
      reservaId,
    );
    if (linha) {
      await Notifications.cancelScheduledNotificationAsync(linha.notificacao_id);
      await banco.runAsync('DELETE FROM lembretes WHERE reserva_id = ?', reservaId);
    }
  } catch {
    // Falha ao cancelar o lembrete não deve impedir o fluxo principal
  }
}

export async function cancelarTodosLembretes(): Promise<void> {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    const banco = await obterBanco();
    await banco.runAsync('DELETE FROM lembretes');
  } catch {
    // idem
  }
}
