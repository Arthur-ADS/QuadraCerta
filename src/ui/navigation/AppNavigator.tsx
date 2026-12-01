import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Alert, Pressable, Text } from 'react-native';
import { EstadoTela } from '../components/EstadoTela';
import { useAuth } from '../context/AuthContext';
import { CadastroScreen } from '../screens/CadastroScreen';
import { DetalheQuadraScreen } from '../screens/DetalheQuadraScreen';
import { FormQuadraScreen } from '../screens/FormQuadraScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MinhasQuadrasScreen } from '../screens/MinhasQuadrasScreen';
import { MinhasReservasScreen } from '../screens/MinhasReservasScreen';
import { NovaReservaScreen } from '../screens/NovaReservaScreen';
import { PainelGestorScreen } from '../screens/PainelGestorScreen';
import { QuadrasScreen } from '../screens/QuadrasScreen';
import { ALVO_TOQUE_MIN, cores } from '../theme';
import { AbasGestor, AbasJogador, RotasPrincipais } from './tipos';

const Pilha = createNativeStackNavigator<RotasPrincipais>();
const AbasDoJogador = createBottomTabNavigator<AbasJogador>();
const AbasDoGestor = createBottomTabNavigator<AbasGestor>();

const opcoesCabecalho = {
  headerStyle: { backgroundColor: cores.primaria },
  headerTintColor: cores.sobrePrimaria,
  headerTitleStyle: { fontWeight: '700' as const },
};

function BotaoSair() {
  const { sair } = useAuth();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sair da conta"
      style={{ minHeight: ALVO_TOQUE_MIN, minWidth: ALVO_TOQUE_MIN, justifyContent: 'center', paddingHorizontal: 16 }}
      onPress={() =>
        Alert.alert('Sair da conta?', 'Os dados salvos no aparelho serão apagados.', [
          { text: 'Voltar', style: 'cancel' },
          { text: 'Sair', onPress: sair },
        ])
      }
    >
      <Text style={{ color: cores.sobrePrimaria, fontSize: 15, fontWeight: '700' }}>Sair</Text>
    </Pressable>
  );
}

const opcoesAbas = {
  ...opcoesCabecalho,
  headerRight: () => <BotaoSair />,
  tabBarActiveTintColor: cores.primaria,
  tabBarInactiveTintColor: cores.textoSecundario,
  tabBarLabelStyle: { fontSize: 13, fontWeight: '600' as const },
  tabBarStyle: { minHeight: 60 },
  tabBarIcon: () => null,
  tabBarIconStyle: { display: 'none' as const },
};

function rotuloAba(texto: string) {
  return ({ color }: { color: string }) => <Text style={{ color, fontSize: 14, fontWeight: '600' }}>{texto}</Text>;
}

function NavegacaoJogador() {
  return (
    <AbasDoJogador.Navigator screenOptions={opcoesAbas}>
      <AbasDoJogador.Screen name="Quadras" component={QuadrasScreen}
        options={{ title: 'Quadras', tabBarLabel: rotuloAba('Quadras'), tabBarAccessibilityLabel: 'Quadras' }} />
      <AbasDoJogador.Screen name="MinhasReservas" component={MinhasReservasScreen}
        options={{ title: 'Minhas reservas', tabBarLabel: rotuloAba('Minhas reservas'), tabBarAccessibilityLabel: 'Minhas reservas' }} />
    </AbasDoJogador.Navigator>
  );
}

function NavegacaoGestor() {
  return (
    <AbasDoGestor.Navigator screenOptions={opcoesAbas}>
      <AbasDoGestor.Screen name="Painel" component={PainelGestorScreen}
        options={{ title: 'Painel', tabBarLabel: rotuloAba('Painel'), tabBarAccessibilityLabel: 'Painel' }} />
      <AbasDoGestor.Screen name="MinhasQuadras" component={MinhasQuadrasScreen}
        options={{ title: 'Minhas quadras', tabBarLabel: rotuloAba('Minhas quadras'), tabBarAccessibilityLabel: 'Minhas quadras' }} />
    </AbasDoGestor.Navigator>
  );
}

/** Navegação por perfil (R1, R2): cada perfil só acessa as próprias telas. */
export function AppNavigator() {
  const { usuario, restaurando } = useAuth();

  if (restaurando) return <EstadoTela tipo="carregando" mensagem="Abrindo o QuadraCerta…" />;

  return (
    <NavigationContainer>
      <Pilha.Navigator screenOptions={{ ...opcoesCabecalho, headerBackTitle: 'Voltar' }}>
        {!usuario ? (
          <>
            <Pilha.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
            <Pilha.Screen name="Cadastro" component={CadastroScreen} options={{ title: 'Criar conta' }} />
          </>
        ) : usuario.perfil === 'JOGADOR' ? (
          <>
            <Pilha.Screen name="AbasJogador" component={NavegacaoJogador} options={{ headerShown: false }} />
            <Pilha.Screen name="DetalheQuadra" component={DetalheQuadraScreen} options={{ title: 'Detalhes e agenda' }} />
            <Pilha.Screen name="NovaReserva" component={NovaReservaScreen}
              options={({ route }) => ({ title: route.params.reserva ? 'Remarcar reserva' : 'Nova reserva' })} />
          </>
        ) : (
          <>
            <Pilha.Screen name="AbasGestor" component={NavegacaoGestor} options={{ headerShown: false }} />
            <Pilha.Screen name="FormQuadra" component={FormQuadraScreen} options={{ title: 'Quadra' }} />
          </>
        )}
      </Pilha.Navigator>
    </NavigationContainer>
  );
}
