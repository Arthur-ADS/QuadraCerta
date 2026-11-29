import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Usuario } from '../../domain/models';
import { authRepository, DadosNovoUsuario } from '../../data/repositories/authRepository';

interface AuthContexto {
  usuario: Usuario | null;
  restaurando: boolean;
  entrar: (email: string, senha: string) => Promise<void>;
  /** Retorna false quando é preciso confirmar o e-mail antes de entrar. */
  cadastrar: (dados: DadosNovoUsuario) => Promise<boolean>;
  sair: () => Promise<void>;
}

const Contexto = createContext<AuthContexto | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [restaurando, setRestaurando] = useState(true);

  useEffect(() => {
    authRepository
      .usuarioAtual()
      .then(setUsuario)
      .catch(() => setUsuario(null))
      .finally(() => setRestaurando(false));
  }, []);

  const entrar = useCallback(async (email: string, senha: string) => {
    setUsuario(await authRepository.entrar(email, senha));
  }, []);

  const cadastrar = useCallback(async (dados: DadosNovoUsuario) => {
    const novo = await authRepository.cadastrar(dados);
    if (novo) setUsuario(novo);
    return novo !== null;
  }, []);

  const sair = useCallback(async () => {
    await authRepository.sair();
    setUsuario(null);
  }, []);

  const valor = useMemo(
    () => ({ usuario, restaurando, entrar, cadastrar, sair }),
    [usuario, restaurando, entrar, cadastrar, sair],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useAuth(): AuthContexto {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('useAuth deve ser usado dentro de AuthProvider');
  return contexto;
}

/** Usuário autenticado (uso exclusivo nas telas protegidas). */
export function useUsuario(): Usuario {
  const { usuario } = useAuth();
  if (!usuario) throw new Error('Tela protegida acessada sem usuário autenticado');
  return usuario;
}
