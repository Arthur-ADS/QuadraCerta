import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { configuracaoValida } from './src/config/env';
import { EstadoTela } from './src/ui/components/EstadoTela';
import { AuthProvider } from './src/ui/context/AuthContext';
import { AppNavigator } from './src/ui/navigation/AppNavigator';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {configuracaoValida ? (
        <AuthProvider>
          <AppNavigator />
        </AuthProvider>
      ) : (
        <EstadoTela
          tipo="erro"
          mensagem="Configuração pendente: defina EXPO_PUBLIC_SUPABASE_URL e EXPO_PUBLIC_SUPABASE_ANON_KEY no arquivo .env (veja o README)."
        />
      )}
    </SafeAreaProvider>
  );
}
