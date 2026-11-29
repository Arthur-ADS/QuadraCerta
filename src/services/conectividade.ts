import NetInfo, { NetInfoState, useNetInfo } from '@react-native-community/netinfo';

function online(estado: Pick<NetInfoState, 'isConnected' | 'isInternetReachable'>): boolean {
  // null = ainda verificando; só consideramos offline quando há certeza
  return estado.isConnected !== false && estado.isInternetReachable !== false;
}

export async function estaOnline(): Promise<boolean> {
  return online(await NetInfo.fetch());
}

/** Hook usado pelas telas para exibir o aviso de modo offline. */
export function useOnline(): boolean {
  return online(useNetInfo());
}
