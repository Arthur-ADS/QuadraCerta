import { Pressable, StyleSheet, Text } from 'react-native';
import { ALVO_TOQUE_MIN, cores, espaco } from '../theme';

interface Props {
  rotulo: string;
  selecionado?: boolean;
  onPress: () => void;
  desabilitado?: boolean;
  descricaoAcessivel?: string;
}

/** Opção selecionável (filtros, datas, horários). */
export function Chip({ rotulo, selecionado, onPress, desabilitado, descricaoAcessivel }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={desabilitado}
      accessibilityRole="button"
      accessibilityLabel={descricaoAcessivel ?? rotulo}
      accessibilityState={{ selected: !!selecionado, disabled: !!desabilitado }}
      hitSlop={4}
      style={[estilos.chip, selecionado && estilos.selecionado, desabilitado && estilos.desabilitado]}
    >
      <Text style={[estilos.texto, selecionado && estilos.textoSelecionado, desabilitado && estilos.textoDesabilitado]}>
        {rotulo}
      </Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  chip: {
    minHeight: ALVO_TOQUE_MIN - 8,
    minWidth: ALVO_TOQUE_MIN,
    paddingHorizontal: espaco.md,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: cores.borda,
    backgroundColor: cores.superficie,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: espaco.sm,
    marginBottom: espaco.sm,
  },
  selecionado: { backgroundColor: cores.primaria, borderColor: cores.primaria },
  desabilitado: { backgroundColor: cores.ocupadoClaro, borderColor: cores.ocupadoClaro },
  texto: { fontSize: 14, color: cores.texto, fontWeight: '500' },
  textoSelecionado: { color: cores.sobrePrimaria },
  textoDesabilitado: { color: cores.ocupado, textDecorationLine: 'line-through' },
});
