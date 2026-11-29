import { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Perfil } from '../../domain/models';
import { DadosCadastro, validarCadastro } from '../../domain/rules';
import { traduzirErro } from '../../data/remote/erros';
import { Aviso } from '../components/Aviso';
import { Botao } from '../components/Botao';
import { CampoTexto } from '../components/CampoTexto';
import { Chip } from '../components/Chip';
import { useAuth } from '../context/AuthContext';
import { PropsTela } from '../navigation/tipos';
import { cores, espaco, tipografia } from '../theme';

/** T2 — Cadastro */
export function CadastroScreen({ navigation }: PropsTela<'Cadastro'>) {
  const { cadastrar } = useAuth();
  const [dados, setDados] = useState<DadosCadastro>({ nome: '', email: '', senha: '', confirmacaoSenha: '' });
  const [perfil, setPerfil] = useState<Perfil>('JOGADOR');
  const [erros, setErros] = useState<Partial<Record<keyof DadosCadastro, string>>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const alterar = (campo: keyof DadosCadastro) => (valor: string) => setDados((d) => ({ ...d, [campo]: valor }));

  async function aoCadastrar() {
    const validacao = validarCadastro(dados);
    setErros(validacao);
    setErroGeral(null);
    if (Object.keys(validacao).length > 0) return;

    setEnviando(true);
    try {
      const entrou = await cadastrar({ nome: dados.nome, email: dados.email, senha: dados.senha, perfil });
      if (!entrou) {
        Alert.alert('Confirme seu e-mail', 'Enviamos um link de confirmação. Depois de confirmar, entre com seu e-mail e senha.');
        navigation.goBack();
      }
    } catch (e) {
      setErroGeral(traduzirErro(e).message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
      {erroGeral && <Aviso tipo="erro" texto={erroGeral} />}

      <Text style={[tipografia.subtitulo, estilos.secao]}>Como você vai usar o app?</Text>
      <View style={estilos.linha} accessibilityRole="radiogroup">
        <Chip rotulo="Sou jogador" selecionado={perfil === 'JOGADOR'} onPress={() => setPerfil('JOGADOR')} />
        <Chip rotulo="Sou gestor de quadras" selecionado={perfil === 'GESTOR'} onPress={() => setPerfil('GESTOR')} />
      </View>
      <Text style={[tipografia.legenda, estilos.secao]}>
        {perfil === 'JOGADOR'
          ? 'Jogadores buscam quadras, reservam e cancelam horários.'
          : 'Gestores cadastram quadras e acompanham reservas e ocupação.'}
      </Text>

      <CampoTexto rotulo="Nome" value={dados.nome} onChangeText={alterar('nome')} erro={erros.nome} autoComplete="name" />
      <CampoTexto
        rotulo="E-mail"
        value={dados.email}
        onChangeText={alterar('email')}
        erro={erros.email}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
      />
      <CampoTexto
        rotulo="Senha (mínimo 6 caracteres)"
        value={dados.senha}
        onChangeText={alterar('senha')}
        erro={erros.senha}
        secureTextEntry
      />
      <CampoTexto
        rotulo="Confirme a senha"
        value={dados.confirmacaoSenha}
        onChangeText={alterar('confirmacaoSenha')}
        erro={erros.confirmacaoSenha}
        secureTextEntry
      />

      <Botao titulo="Criar conta" onPress={aoCadastrar} carregando={enviando} />
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.lg },
  secao: { marginBottom: espaco.sm },
  linha: { flexDirection: 'row', flexWrap: 'wrap' },
});
