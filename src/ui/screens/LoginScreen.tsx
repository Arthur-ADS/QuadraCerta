import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { emailValido } from '../../domain/rules';
import { traduzirErro } from '../../data/remote/erros';
import { Aviso } from '../components/Aviso';
import { Botao } from '../components/Botao';
import { CampoTexto } from '../components/CampoTexto';
import { useAuth } from '../context/AuthContext';
import { PropsTela } from '../navigation/tipos';
import { cores, espaco, tipografia } from '../theme';

/** T1 — Login */
export function LoginScreen({ navigation }: PropsTela<'Login'>) {
  const { entrar } = useAuth();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erros, setErros] = useState<{ email?: string; senha?: string }>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function aoEntrar() {
    const novosErros = {
      email: emailValido(email) ? undefined : 'Informe um e-mail válido.',
      senha: senha.length > 0 ? undefined : 'Informe sua senha.',
    };
    setErros(novosErros);
    setErroGeral(null);
    if (novosErros.email || novosErros.senha) return;

    setEnviando(true);
    try {
      await entrar(email, senha);
    } catch (e) {
      setErroGeral(traduzirErro(e).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={estilos.tela} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
        <View style={estilos.cabecalho}>
          <Text style={estilos.marca} accessibilityRole="header">
            QuadraCerta
          </Text>
          <Text style={tipografia.corpo}>Entre para reservar ou gerenciar quadras.</Text>
        </View>

        {erroGeral && <Aviso tipo="erro" texto={erroGeral} />}

        <CampoTexto
          rotulo="E-mail"
          value={email}
          onChangeText={setEmail}
          erro={erros.email}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          textContentType="emailAddress"
        />
        <CampoTexto
          rotulo="Senha"
          value={senha}
          onChangeText={setSenha}
          erro={erros.senha}
          secureTextEntry
          autoComplete="password"
          onSubmitEditing={aoEntrar}
        />

        <View style={estilos.acoes}>
          <Botao titulo="Entrar" onPress={aoEntrar} carregando={enviando} />
          <Botao titulo="Criar conta" variante="secundario" onPress={() => navigation.navigate('Cadastro')} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { flexGrow: 1, justifyContent: 'center', padding: espaco.lg },
  cabecalho: { marginBottom: espaco.xl, gap: espaco.sm },
  marca: { fontSize: 32, fontWeight: '800', color: cores.primaria },
  acoes: { gap: espaco.md, marginTop: espaco.sm },
});
