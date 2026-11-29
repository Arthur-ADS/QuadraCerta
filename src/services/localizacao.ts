/**
 * Recurso nativo (R8): geolocalização em primeiro plano, mediante permissão
 * (RNF08 / LGPD). A posição não é enviada ao servidor.
 */
import * as Location from 'expo-location';
import { Coordenadas } from '../domain/geo';

export type ResultadoLocalizacao =
  | { tipo: 'ok'; coordenadas: Coordenadas }
  | { tipo: 'negada' }
  | { tipo: 'indisponivel' };

export async function obterLocalizacaoAtual(): Promise<ResultadoLocalizacao> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return { tipo: 'negada' };

    const ultima = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60 * 1000 });
    const posicao = ultima ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return {
      tipo: 'ok',
      coordenadas: { latitude: posicao.coords.latitude, longitude: posicao.coords.longitude },
    };
  } catch {
    return { tipo: 'indisponivel' };
  }
}
