import NetInfo, { NetInfoState, useNetInfo } from '@react-native-community/netinfo';

function online(estado: Pick<NetInfoState, 'isConnected' | 'isInternetReachable'>): boolean {
  // isInternetReachable pode ser null enquanto o teste ainda não terminou
  return estado.isConnected === true && estado.isInternetReachable !== false;
}

export async function estaOnline(): Promise<boolean> {
  return online(await NetInfo.fetch());
}

/** Hook usado pelas telas para exibir o aviso de modo offline. */
export function useOnline(): boolean {
  return online(useNetInfo());
}
