import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useMemo, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { formatarDataCurta, formatarIntervalo, formatarMoeda } from '../../domain/datetime';
import { Reserva, StatusReserva } from '../../domain/models';
import { podeAlterarReserva, statusExibicao } from '../../domain/rules';
import { traduzirErro } from '../../data/remote/erros';
import { reservaRepository } from '../../data/repositories/reservaRepository';
import { cancelarLembrete } from '../../services/lembretes';
import { Aviso, AvisoOffline } from '../components/Aviso';
import { Botao } from '../components/Botao';
import { Cartao } from '../components/Cartao';
import { Chip } from '../components/Chip';
import { EstadoTela } from '../components/EstadoTela';
import { useUsuario } from '../context/AuthContext';
import { RotasPrincipais } from '../navigation/tipos';
import { cores, espaco, tipografia } from '../theme';
import { useConsulta } from '../viewmodels/useConsulta';

const ROTULO_STATUS: Record<StatusReserva, string> = { ATIVA: 'Ativa', CANCELADA: 'Cancelada', CONCLUIDA: 'Concluída' };

/** T6 — Minhas reservas (jogador) */
export function MinhasReservasScreen() {
  const usuario = useUsuario();
  const navigation = useNavigation<NativeStackNavigationProp<RotasPrincipais>>();
  const consulta = useConsulta(useCallback(() => reservaRepository.listarDoJogador(usuario.id), [usuario.id]));
  const [aba, setAba] = useState<'proximas' | 'historico'>('proximas');
  const [processando, setProcessando] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);

  const lista = useMemo(() => {
    const momento = new Date();
    const todas = consulta.dados ?? [];
    if (aba === 'proximas') return todas.filter((r) => statusExibicao(r, momento) === 'ATIVA');
    return todas.filter((r) => statusExibicao(r, momento) !== 'ATIVA').reverse();
  }, [consulta.dados, aba]);
  const agora = new Date();

  async function executar(reserva: Reserva, acao: () => Promise<void>) {
    setProcessando(reserva.id);
    setErroAcao(null);
    try {
      await acao();
      await consulta.recarregar();
    } catch (e) {
      setErroAcao(traduzirErro(e).message);
    } finally {
      setProcessando(null);
    }
  }

  function confirmarCancelamento(reserva: Reserva) {
    Alert.alert('Cancelar reserva?', `${reserva.quadraNome ?? 'Quadra'} · ${formatarDataCurta(reserva.data)} · ${formatarIntervalo(reserva.horaInicio, reserva.horaFim)}`, [
      { text: 'Voltar', style: 'cancel' },
      {
        text: 'Cancelar reserva',
        style: 'destructive',
        onPress: () =>
          executar(reserva, async () => {
            await reservaRepository.cancelar(reserva);
            await cancelarLembrete(reserva.id);
          }),
      },
    ]);
  }

  function confirmarRemocao(reserva: Reserva) {
    Alert.alert('Remover do histórico?', 'Esta ação não pode ser desfeita.', [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Remover', style: 'destructive', onPress: () => executar(reserva, () => reservaRepository.removerDoHistorico(reserva.id)) },
    ]);
  }

  if (consulta.carregando) return <EstadoTela tipo="carregando" mensagem="Carregando suas reservas…" />;
  if (consulta.erro && !consulta.dados) {
    return <EstadoTela tipo="erro" mensagem={consulta.erro} onTentarNovamente={consulta.recarregar} />;
  }

  const offline = consulta.origem === 'cache';

  return (
    <FlatList
      style={estilos.tela}
      contentContainerStyle={estilos.conteudo}
      data={lista}
      keyExtractor={(r) => r.id}
      refreshControl={<RefreshControl refreshing={consulta.atualizando} onRefresh={consulta.recarregar} />}
      ListHeaderComponent={
        <View>
          <AvisoOffline visivel={offline} />
          <View style={estilos.linha}>
            <Chip rotulo="Próximas" selecionado={aba === 'proximas'} onPress={() => setAba('proximas')} />
            <Chip rotulo="Histórico" selecionado={aba === 'historico'} onPress={() => setAba('historico')} />
          </View>
          {erroAcao && <Aviso tipo="erro" texto={erroAcao} />}
        </View>
      }
      ListEmptyComponent={
        <EstadoTela
          tipo="vazio"
          mensagem={aba === 'proximas' ? 'Você não tem reservas futuras.' : 'Seu histórico está vazio.'}
          acao={aba === 'proximas' ? { titulo: 'Buscar quadras', onPress: () => navigation.navigate('AbasJogador', { screen: 'Quadras' }) } : undefined}
        />
      }
      renderItem={({ item }) => {
        const status = statusExibicao(item, agora);
        const permissao = podeAlterarReserva(item, 'JOGADOR', agora);
        return (
          <Cartao>
            <View style={estilos.topo}>
              <Text style={tipografia.subtitulo}>{item.quadraNome ?? 'Quadra'}</Text>
              <Text style={[estilos.status, status === 'CANCELADA' && { color: cores.erro }]}>{ROTULO_STATUS[status]}</Text>
            </View>
            <Text style={tipografia.corpo}>
              {formatarDataCurta(item.data)} · {formatarIntervalo(item.horaInicio, item.horaFim)} · {formatarMoeda(item.valorTotal)}
            </Text>
            {status === 'ATIVA' && (
              <>
                {!permissao.permitido && <Text style={estilos.motivo}>{permissao.motivo}</Text>}
                <View style={estilos.acoes}>
                  <Botao
                    titulo="Remarcar"
                    variante="secundario"
                    desabilitado={offline || !permissao.permitido || processando !== null}
                    onPress={() => navigation.navigate('NovaReserva', { quadraId: item.quadraId, reserva: item })}
                  />
                  <Botao
                    titulo="Cancelar"
                    variante="perigo"
                    carregando={processando === item.id}
                    desabilitado={offline || !permissao.permitido || processando !== null}
                    onPress={() => confirmarCancelamento(item)}
                  />
                </View>
              </>
            )}
            {status === 'CANCELADA' && (
              <View style={estilos.acoes}>
                <Botao
                  titulo="Remover do histórico"
                  variante="texto"
                  carregando={processando === item.id}
                  desabilitado={offline || processando !== null}
                  onPress={() => confirmarRemocao(item)}
                />
              </View>
            )}
          </Cartao>
        );
      }}
    />
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.md, flexGrow: 1 },
  linha: { flexDirection: 'row', marginBottom: espaco.sm },
  topo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: espaco.xs },
  status: { fontSize: 13, fontWeight: '700', color: cores.primaria },
  motivo: { ...tipografia.legenda, marginTop: espaco.sm },
  acoes: { flexDirection: 'row', gap: espaco.sm, marginTop: espaco.md, flexWrap: 'wrap' },
});
