import { StyleSheet, Text, View } from 'react-native';
import { cores, espaco } from '../theme';

type Tipo = 'info' | 'alerta' | 'erro';

const ESTILO: Record<Tipo, { fundo: string; texto: string }> = {
  info: { fundo: cores.primariaClara, texto: cores.primaria },
  alerta: { fundo: cores.avisoClaro, texto: cores.aviso },
  erro: { fundo: cores.erroClaro, texto: cores.erro },
};

export function Aviso({ texto, tipo = 'info' }: { texto: string; tipo?: Tipo }) {
  const cor = ESTILO[tipo];
  return (
    <View
      style={[estilos.caixa, { backgroundColor: cor.fundo }]}
      accessibilityRole={tipo === 'erro' ? 'alert' : 'text'}
      accessibilityLiveRegion="polite"
    >
      <Text style={[estilos.texto, { color: cor.texto }]}>{texto}</Text>
    </View>
  );
}

/** Faixa exibida quando os dados vêm do cache por falta de conexão (R5). */
export function AvisoOffline({ visivel }: { visivel: boolean }) {
  if (!visivel) return null;
  return <Aviso tipo="alerta" texto="Sem conexão: exibindo os últimos dados salvos no aparelho. Reservas e alterações estão indisponíveis." />;
}

const estilos = StyleSheet.create({
  caixa: { borderRadius: 8, padding: espaco.md, marginBottom: espaco.md },
  texto: { fontSize: 14, fontWeight: '500' },
});
