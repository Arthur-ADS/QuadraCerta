import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatarMoeda } from '../../domain/datetime';
import { formatarDistancia } from '../../domain/geo';
import { MODALIDADES, ROTULO_MODALIDADE } from '../../domain/models';
import { Aviso, AvisoOffline } from '../components/Aviso';
import { Cartao } from '../components/Cartao';
import { CampoTexto } from '../components/CampoTexto';
import { Chip } from '../components/Chip';
import { EstadoTela } from '../components/EstadoTela';
import { RotasPrincipais } from '../navigation/tipos';
import { cores, espaco, tipografia } from '../theme';
import { QuadraNaLista, useListaQuadras } from '../viewmodels/useListaQuadras';

const FAIXAS_PRECO = [80, 120, 200];

/** T3 — Quadras (jogador) */
export function QuadrasScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RotasPrincipais>>();
  const vm = useListaQuadras();

  if (vm.carregando) return <EstadoTela tipo="carregando" mensagem="Buscando quadras…" />;
  if (vm.erro && !vm.dados) return <EstadoTela tipo="erro" mensagem={vm.erro} onTentarNovamente={vm.recarregar} />;

  const filtros = (
    <View>
      <AvisoOffline visivel={vm.origem === 'cache'} />
      <CampoTexto
        rotulo="Buscar quadra"
        placeholder="Nome ou bairro"
        value={vm.busca}
        onChangeText={vm.setBusca}
        returnKeyType="search"
      />

      <Text style={estilos.rotuloFiltro}>Modalidade</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Chip rotulo="Todas" selecionado={!vm.modalidade} onPress={() => vm.setModalidade(null)} />
        {MODALIDADES.map((m) => (
          <Chip key={m} rotulo={ROTULO_MODALIDADE[m]} selecionado={vm.modalidade === m} onPress={() => vm.setModalidade(m)} />
        ))}
      </ScrollView>

      <Text style={estilos.rotuloFiltro}>Cobertura e preço por hora</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <Chip rotulo="Coberta" selecionado={vm.cobertura === 'coberta'}
          onPress={() => vm.setCobertura(vm.cobertura === 'coberta' ? 'todas' : 'coberta')} />
        <Chip rotulo="Descoberta" selecionado={vm.cobertura === 'descoberta'}
          onPress={() => vm.setCobertura(vm.cobertura === 'descoberta' ? 'todas' : 'descoberta')} />
        {FAIXAS_PRECO.map((p) => (
          <Chip key={p} rotulo={`Até R$ ${p}`} selecionado={vm.precoMaximo === p}
            onPress={() => vm.setPrecoMaximo(vm.precoMaximo === p ? null : p)} />
        ))}
      </ScrollView>

      <Text style={estilos.rotuloFiltro}>Ordenar por</Text>
      <View style={estilos.linha}>
        <Chip rotulo="Nome" selecionado={vm.ordenacao === 'nome'} onPress={() => vm.setOrdenacao('nome')} />
        <Chip rotulo="Menor preço" selecionado={vm.ordenacao === 'preco'} onPress={() => vm.setOrdenacao('preco')} />
        <Chip
          rotulo={vm.localizando ? 'Localizando…' : 'Mais próximas'}
          selecionado={vm.ordenacao === 'distancia'}
          onPress={vm.ordenarPorDistancia}
          desabilitado={vm.localizando}
          descricaoAcessivel="Ordenar pelas quadras mais próximas usando sua localização"
        />
      </View>
      {vm.avisoLocalizacao && <Aviso tipo="alerta" texto={vm.avisoLocalizacao} />}
      {vm.erro && <Aviso tipo="erro" texto={vm.erro} />}
      <Text style={estilos.contagem} accessibilityLiveRegion="polite">
        {vm.quadras.length} {vm.quadras.length === 1 ? 'quadra encontrada' : 'quadras encontradas'}
      </Text>
    </View>
  );

  return (
    <FlatList
      style={estilos.tela}
      contentContainerStyle={estilos.conteudo}
      data={vm.quadras}
      keyExtractor={(q) => q.id}
      ListHeaderComponent={filtros}
      refreshControl={<RefreshControl refreshing={vm.atualizando} onRefresh={vm.recarregar} />}
      ListEmptyComponent={
        <EstadoTela
          tipo="vazio"
          mensagem={vm.filtrosAtivos ? 'Nenhuma quadra corresponde aos filtros.' : 'Ainda não há quadras cadastradas.'}
          acao={vm.filtrosAtivos ? { titulo: 'Limpar filtros', onPress: vm.limparFiltros } : undefined}
        />
      }
      renderItem={({ item }) => (
        <ItemQuadra quadra={item} onPress={() => navigation.navigate('DetalheQuadra', { quadraId: item.id })} />
      )}
    />
  );
}

function ItemQuadra({ quadra, onPress }: { quadra: QuadraNaLista; onPress: () => void }) {
  const detalhes = [
    ROTULO_MODALIDADE[quadra.modalidade],
    quadra.coberta ? 'Coberta' : 'Descoberta',
    quadra.distanciaKm !== null ? formatarDistancia(quadra.distanciaKm) : null,
  ].filter(Boolean).join(' · ');

  return (
    <Cartao
      onPress={onPress}
      descricaoAcessivel={`${quadra.nome}, ${detalhes}, ${formatarMoeda(quadra.precoHora)} por hora. Toque para ver a agenda.`}
    >
      <View style={estilos.itemTopo}>
        <Text style={tipografia.subtitulo}>{quadra.nome}</Text>
        <Text style={estilos.preco}>{formatarMoeda(quadra.precoHora)}/h</Text>
      </View>
      <Text style={tipografia.legenda}>{detalhes}</Text>
      <Text style={tipografia.legenda}>{quadra.endereco}</Text>
    </Cartao>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.md, flexGrow: 1 },
  rotuloFiltro: { fontSize: 14, fontWeight: '600', color: cores.texto, marginBottom: espaco.xs },
  linha: { flexDirection: 'row', flexWrap: 'wrap' },
  contagem: { ...tipografia.legenda, marginVertical: espaco.sm },
  itemTopo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: espaco.sm, marginBottom: espaco.xs },
  preco: { fontSize: 16, fontWeight: '700', color: cores.primaria },
});
