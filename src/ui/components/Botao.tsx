import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { ALVO_TOQUE_MIN, cores, espaco } from '../theme';

type Variante = 'primario' | 'secundario' | 'perigo' | 'texto';

interface Props {
  titulo: string;
  onPress: () => void;
  variante?: Variante;
  carregando?: boolean;
  desabilitado?: boolean;
  dica?: string;
}

const COR_TEXTO: Record<Variante, string> = {
  primario: cores.sobrePrimaria,
  secundario: cores.primaria,
  perigo: cores.erro,
  texto: cores.primaria,
};

export function Botao({ titulo, onPress, variante = 'primario', carregando, desabilitado, dica }: Props) {
  const inativo = !!(desabilitado || carregando);
  return (
    <Pressable
      onPress={onPress}
      disabled={inativo}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityHint={dica}
      accessibilityState={{ disabled: inativo, busy: !!carregando }}
      style={({ pressed }) => [
        estilos.base,
        estilos[variante],
        inativo && estilos.inativo,
        pressed && estilos.pressionado,
      ]}
    >
      {carregando ? (
        <ActivityIndicator color={COR_TEXTO[variante]} />
      ) : (
        <Text style={[estilos.rotulo, { color: COR_TEXTO[variante] }]}>{titulo}</Text>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    minHeight: ALVO_TOQUE_MIN,
    borderRadius: 24,
    paddingHorizontal: espaco.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primario: { backgroundColor: cores.primaria },
  secundario: { borderWidth: 1.5, borderColor: cores.primaria, backgroundColor: cores.superficie },
  perigo: { borderWidth: 1.5, borderColor: cores.erro, backgroundColor: cores.superficie },
  texto: { backgroundColor: 'transparent', paddingHorizontal: espaco.md },
  inativo: { opacity: 0.45 },
  pressionado: { opacity: 0.8 },
  rotulo: { fontSize: 15, fontWeight: '600' },
});
