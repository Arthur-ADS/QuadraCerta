import { useFocusEffect } from '@react-navigation/native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { OrigemDados, ResultadoConsulta } from '../../domain/models';
import { traduzirErro } from '../../data/remote/erros';
import { useOnline } from '../../services/conectividade';

export interface EstadoConsulta<T> {
  dados: T | null;
  carregando: boolean;
  atualizando: boolean;
  erro: string | null;
  origem: OrigemDados | null;
  recarregar: () => Promise<void>;
  definirDados: (dados: T) => void;
}

/**
 * Executa uma consulta sempre que a tela recebe foco e expõe os estados
 * de carregamento, erro e origem dos dados para a interface (R10).
 */
export function useConsulta<T>(consultar: () => Promise<ResultadoConsulta<T>>): EstadoConsulta<T> {
  const [dados, setDados] = useState<T | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [origem, setOrigem] = useState<OrigemDados | null>(null);
  const jaCarregou = useRef(false);

  const executar = useCallback(async () => {
    if (jaCarregou.current) setAtualizando(true);
    else setCarregando(true);
    try {
      const resultado = await consultar();
      setDados(resultado.dados);
      setOrigem(resultado.origem);
      setErro(null);
      jaCarregou.current = true;
    } catch (e) {
      setErro(traduzirErro(e).message);
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, [consultar]);

  useFocusEffect(
    useCallback(() => {
      executar();
    }, [executar]),
  );

  // Quando a conexão cai ou volta com a tela aberta, consulta de novo para
  // alternar entre servidor e cache e mostrar (ou esconder) o aviso offline.
  const online = useOnline();
  const onlineAnterior = useRef(online);
  useEffect(() => {
    if (onlineAnterior.current === online) return;
    onlineAnterior.current = online;
    if (jaCarregou.current) executar();
  }, [online, executar]);

  return { dados, carregando, atualizando, erro, origem, recarregar: executar, definirDados: setDados };
}
