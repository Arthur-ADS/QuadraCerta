import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { cores, espaco } from '../theme';
import { Botao } from './Botao';

type Props =
  | { tipo: 'carregando'; mensagem?: string }
  | { tipo: 'vazio'; mensagem: string; acao?: { titulo: string; onPress: () => void } }
  | { tipo: 'erro'; mensagem: string; onTentarNovamente?: () => void };

/** Estados de carregamento, lista vazia e erro (R10). */
export function EstadoTela(props: Props) {
  return (
    <View style={estilos.container} accessibilityLiveRegion="polite">
      {props.tipo === 'carregando' && (
        <>
          <ActivityIndicator size="large" color={cores.primaria} accessibilityLabel="Carregando" />
          <Text style={estilos.texto}>{props.mensagem ?? 'Carregando…'}</Text>
        </>
      )}
      {props.tipo === 'vazio' && (
        <>
          <Text style={estilos.titulo}>Nada por aqui</Text>
          <Text style={estilos.texto}>{props.mensagem}</Text>
          {props.acao && <Botao titulo={props.acao.titulo} onPress={props.acao.onPress} variante="secundario" />}
        </>
      )}
      {props.tipo === 'erro' && (
        <>
          <Text style={[estilos.titulo, { color: cores.erro }]}>Algo deu errado</Text>
          <Text style={estilos.texto}>{props.mensagem}</Text>
          {props.onTentarNovamente && (
            <Botao titulo="Tentar novamente" onPress={props.onTentarNovamente} variante="secundario" />
          )}
        </>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: espaco.xl, gap: espaco.md },
  titulo: { fontSize: 18, fontWeight: '700', color: cores.texto, textAlign: 'center' },
  texto: { fontSize: 15, color: cores.textoSecundario, textAlign: 'center' },
});
