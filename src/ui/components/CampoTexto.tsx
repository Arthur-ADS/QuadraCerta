import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { ALVO_TOQUE_MIN, cores, espaco } from '../theme';

interface Props extends TextInputProps {
  rotulo: string;
  erro?: string;
}

/** Campo com rótulo sempre visível e mensagem de erro anunciada ao leitor de tela. */
export function CampoTexto({ rotulo, erro, style, ...props }: Props) {
  return (
    <View style={estilos.container}>
      <Text style={estilos.rotulo} nativeID={`rotulo-${rotulo}`}>
        {rotulo}
      </Text>
      <TextInput
        accessibilityLabel={rotulo}
        accessibilityLabelledBy={`rotulo-${rotulo}`}
        accessibilityHint={erro}
        placeholderTextColor={cores.textoSecundario}
        style={[estilos.campo, erro ? estilos.campoErro : null, style]}
        {...props}
      />
      {erro ? (
        <Text style={estilos.erro} accessibilityLiveRegion="polite">
          {erro}
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  container: { marginBottom: espaco.md },
  rotulo: { fontSize: 14, fontWeight: '600', color: cores.texto, marginBottom: espaco.xs },
  campo: {
    minHeight: ALVO_TOQUE_MIN,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 8,
    paddingHorizontal: espaco.md,
    fontSize: 16,
    color: cores.texto,
    backgroundColor: cores.superficie,
  },
  campoErro: { borderColor: cores.erro, borderWidth: 2 },
  erro: { color: cores.erro, fontSize: 13, marginTop: espaco.xs },
});
