import AsyncStorage from '@react-native-async-storage/async-storage';
import { Perfil, Usuario } from '../../domain/models';
import { cancelarTodosLembretes } from '../../services/lembretes';
import { estaOnline } from '../../services/conectividade';
import { limparCache } from '../local/database';
import { traduzirErro } from '../remote/erros';
import { supabase } from '../remote/supabaseClient';
import { exigirConexao } from './comum';

const CHAVE_USUARIO = 'quadracerta.usuario';

async function carregarPerfil(id: string): Promise<Usuario> {
  const { data, error } = await supabase
    .from('usuarios')
    .select('id, nome, email, perfil')
    .eq('id', id)
    .single();
  if (error) throw traduzirErro(error);
  const usuario = data as Usuario;
  await AsyncStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
  return usuario;
}

async function perfilEmCache(id: string): Promise<Usuario | null> {
  const texto = await AsyncStorage.getItem(CHAVE_USUARIO);
  if (!texto) return null;
  const usuario = JSON.parse(texto) as Usuario;
  return usuario.id === id ? usuario : null;
}

export interface DadosNovoUsuario {
  nome: string;
  email: string;
  senha: string;
  perfil: Perfil;
}

export const authRepository = {
  async entrar(email: string, senha: string): Promise<Usuario> {
    await exigirConexao();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password: senha,
    });
    if (error) throw traduzirErro(error);
    return carregarPerfil(data.user.id);
  },

  /** Retorna null quando o projeto exige confirmação de e-mail antes do login. */
  async cadastrar(dados: DadosNovoUsuario): Promise<Usuario | null> {
    await exigirConexao();
    const { data, error } = await supabase.auth.signUp({
      email: dados.email.trim().toLowerCase(),
      password: dados.senha,
      options: { data: { nome: dados.nome.trim(), perfil: dados.perfil } },
    });
    if (error) throw traduzirErro(error);
    if (!data.session || !data.user) return null;
    return carregarPerfil(data.user.id);
  },

  /** Restaura a sessão salva; sem conexão usa o perfil guardado no aparelho. */
  async usuarioAtual(): Promise<Usuario | null> {
    const { data } = await supabase.auth.getSession();
    const sessao = data.session;
    if (!sessao) return null;
    if (await estaOnline()) {
      try {
        return await carregarPerfil(sessao.user.id);
      } catch {
        // segue para o cache
      }
    }
    return perfilEmCache(sessao.user.id);
  },

  async sair(): Promise<void> {
    await cancelarTodosLembretes();
    await limparCache();
    await AsyncStorage.removeItem(CHAVE_USUARIO);
    await supabase.auth.signOut({ scope: 'local' });
  },
};
