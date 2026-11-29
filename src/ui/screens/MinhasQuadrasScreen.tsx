import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Switch, Text, View } from 'react-native';
import { formatarMoeda } from '../../domain/datetime';
import { Quadra, ROTULO_MODALIDADE } from '../../domain/models';
import { podeExcluirQuadra } from '../../domain/rules';
import { traduzirErro } from '../../data/remote/erros';
import { quadraRepository } from '../../data/repositories/quadraRepository';
import { reservaRepository } from '../../data/repositories/reservaRepository';
import { Aviso, AvisoOffline } from '../components/Aviso';
import { Botao } from '../components/Botao';
import { Cartao } from '../components/Cartao';
import { EstadoTela } from '../components/EstadoTela';
import { useUsuario } from '../context/AuthContext';
import { RotasPrincipais } from '../navigation/tipos';
import { cores, espaco, tipografia } from '../theme';
import { useConsulta } from '../viewmodels/useConsulta';

/** T7 — Minhas quadras (gestor) */
export function MinhasQuadrasScreen() {
  const usuario = useUsuario();
  const navigation = useNavigation<NativeStackNavigationProp<RotasPrincipais>>();
  const consulta = useConsulta(useCallback(() => quadraRepository.listarDoGestor(usuario.id), [usuario.id]));
  const [processando, setProcessando] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const offline = consulta.origem === 'cache';

  async function alternarAtiva(quadra: Quadra, ativa: boolean) {
    setProcessando(quadra.id);
    setErroAcao(null);
    try {
      const atualizada = await quadraRepository.alterarAtiva(quadra, ativa);
      consulta.definirDados((consulta.dados ?? []).map((q) => (q.id === atualizada.id ? atualizada : q)));
    } catch (e) {
      setErroAcao(traduzirErro(e).message);
    } finally {
      setProcessando(null);
    }
  }

  async function excluir(quadra: Quadra) {
    setProcessando(quadra.id);
    setErroAcao(null);
    try {
      const reservas = await reservaRepository.listarDoGestor(usuario.id);
      const permissao = podeExcluirQuadra(reservas.dados.filter((r) => r.quadraId === quadra.id), new Date());
      if (!permissao.permitido) {
        setErroAcao(permissao.motivo ?? 'Não é possível excluir esta quadra.');
        return;
      }
      await quadraRepository.excluir(quadra.id);
      await consulta.recarregar();
    } catch (e) {
      setErroAcao(traduzirErro(e).message);
    } finally {
      setProcessando(null);
    }
  }

  function confirmarExclusao(quadra: Quadra) {
    Alert.alert('Excluir quadra?', `"${quadra.nome}" e seu histórico de reservas serão removidos. Esta ação não pode ser desfeita.`, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Excluir', style: 'destructive', onPress: () => excluir(quadra) },
    ]);
  }

  if (consulta.carregando) return <EstadoTela tipo="carregando" mensagem="Carregando suas quadras…" />;
  if (consulta.erro && !consulta.dados) {
    return <EstadoTela tipo="erro" mensagem={consulta.erro} onTentarNovamente={consulta.recarregar} />;
  }

  return (
    <View style={estilos.tela}>
      <FlatList
        contentContainerStyle={estilos.conteudo}
        data={consulta.dados ?? []}
        keyExtractor={(q) => q.id}
        refreshControl={<RefreshControl refreshing={consulta.atualizando} onRefresh={consulta.recarregar} />}
        ListHeaderComponent={
          <View>
            <AvisoOffline visivel={offline} />
            {erroAcao && <Aviso tipo="erro" texto={erroAcao} />}
          </View>
        }
        ListEmptyComponent={
          <EstadoTela
            tipo="vazio"
            mensagem="Você ainda não cadastrou quadras."
            acao={{ titulo: 'Cadastrar quadra', onPress: () => navigation.navigate('FormQuadra') }}
          />
        }
        renderItem={({ item }) => (
          <Cartao>
            <View style={estilos.topo}>
              <View style={{ flex: 1 }}>
                <Text style={tipografia.subtitulo}>{item.nome}</Text>
                <Text style={tipografia.legenda}>
                  {ROTULO_MODALIDADE[item.modalidade]} · {formatarMoeda(item.precoHora)}/h · {item.horaAbertura}h–{item.horaFechamento}h
                </Text>
              </View>
              <View style={estilos.chave}>
                <Text style={tipografia.legenda}>{item.ativa ? 'Ativa' : 'Inativa'}</Text>
                <Switch
                  value={item.ativa}
                  onValueChange={(v) => alternarAtiva(item, v)}
                  disabled={offline || processando !== null}
                  accessibilityLabel={`Quadra ${item.nome} ${item.ativa ? 'ativa' : 'inativa'}`}
                  accessibilityHint="Ativa ou desativa o recebimento de reservas"
                  trackColor={{ true: cores.primaria, false: cores.borda }}
                />
              </View>
            </View>
            <View style={estilos.acoes}>
              <Botao titulo="Editar" variante="secundario" desabilitado={offline || processando !== null}
                onPress={() => navigation.navigate('FormQuadra', { quadra: item })} />
              <Botao titulo="Excluir" variante="perigo" carregando={processando === item.id}
                desabilitado={offline || processando !== null} onPress={() => confirmarExclusao(item)} />
            </View>
          </Cartao>
        )}
      />
      <View style={estilos.rodape}>
        <Botao titulo="Nova quadra" onPress={() => navigation.navigate('FormQuadra')} desabilitado={offline} />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.md, flexGrow: 1 },
  topo: { flexDirection: 'row', alignItems: 'center', gap: espaco.sm },
  chave: { alignItems: 'center' },
  acoes: { flexDirection: 'row', gap: espaco.sm, marginTop: espaco.md },
  rodape: { padding: espaco.md, borderTopWidth: 1, borderTopColor: '#E1E6E3', backgroundColor: cores.superficie },
});
