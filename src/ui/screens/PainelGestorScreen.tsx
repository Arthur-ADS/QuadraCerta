import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { adicionarDias, formatarDataCurta, formatarIntervalo, formatarMoeda } from '../../domain/datetime';
import { Reserva } from '../../domain/models';
import { Aviso, AvisoOffline } from '../components/Aviso';
import { Botao } from '../components/Botao';
import { Cartao } from '../components/Cartao';
import { Chip } from '../components/Chip';
import { EstadoTela } from '../components/EstadoTela';
import { useUsuario } from '../context/AuthContext';
import { cores, espaco, tipografia } from '../theme';
import { usePainel } from '../viewmodels/usePainel';

/** T9 — Painel do gestor */
export function PainelGestorScreen() {
  const usuario = useUsuario();
  const vm = usePainel(usuario.id);

  if (vm.carregando) return <EstadoTela tipo="carregando" mensagem="Calculando indicadores…" />;
  if (vm.erro && !vm.dados) return <EstadoTela tipo="erro" mensagem={vm.erro} onTentarNovamente={vm.recarregar} />;

  const ind = vm.indicadores;
  const offline = vm.origem === 'cache';

  function confirmarCancelamento(r: Reserva) {
    Alert.alert('Cancelar esta reserva?', `${r.jogadorNome ?? 'Jogador'} · ${r.quadraNome ?? ''}\n${formatarDataCurta(r.data)} · ${formatarIntervalo(r.horaInicio, r.horaFim)}`, [
      { text: 'Voltar', style: 'cancel' },
      { text: 'Cancelar reserva', style: 'destructive', onPress: () => vm.cancelar(r) },
    ]);
  }

  return (
    <ScrollView
      style={estilos.tela}
      contentContainerStyle={estilos.conteudo}
      refreshControl={<RefreshControl refreshing={vm.atualizando} onRefresh={vm.recarregar} />}
    >
      <AvisoOffline visivel={offline} />
      <Text style={tipografia.legenda}>Olá, {usuario.nome}</Text>

      <View style={estilos.linha}>
        <Chip rotulo="Esta semana" selecionado={vm.periodo === 'semanaAtual'} onPress={() => vm.setPeriodo('semanaAtual')} />
        <Chip rotulo="Próxima semana" selecionado={vm.periodo === 'proximaSemana'} onPress={() => vm.setPeriodo('proximaSemana')} />
      </View>
      <Text style={tipografia.legenda}>
        Período: {formatarDataCurta(vm.inicioPeriodo)} a {formatarDataCurta(adicionarDias(vm.inicioPeriodo, 6))}
      </Text>

      {ind && (
        <>
          <View style={estilos.indicadores}>
            <Indicador titulo="Reservas hoje" valor={String(ind.reservasHoje)} />
            <Indicador titulo="Reservas no período" valor={String(ind.reservasNoPeriodo)} />
            <Indicador titulo="Receita estimada" valor={formatarMoeda(ind.receitaPeriodo)} />
            <Indicador titulo="Ocupação" valor={`${ind.ocupacaoGeral}%`} />
            <Indicador titulo="Quadras ativas" valor={String(ind.quadrasAtivas)} />
          </View>

          <Cartao>
            <Text style={tipografia.subtitulo}>Ocupação por horário</Text>
            {ind.ocupacaoPorHora.length === 0 ? (
              <Text style={tipografia.legenda}>Cadastre e ative quadras para ver a ocupação.</Text>
            ) : (
              ind.ocupacaoPorHora.map((o) => (
                <View key={o.hora} style={estilos.barraLinha} accessible accessibilityLabel={`${o.hora} horas: ${o.percentual} por cento ocupado`}>
                  <Text style={estilos.barraHora}>{o.hora}h</Text>
                  <View style={estilos.barraFundo}>
                    <View style={[estilos.barra, { width: `${o.percentual}%` }]} />
                  </View>
                  <Text style={estilos.barraValor}>{o.percentual}%</Text>
                </View>
              ))
            )}
          </Cartao>
        </>
      )}

      <Text style={[tipografia.subtitulo, estilos.secao]}>Próximas reservas</Text>
      {vm.quadras.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Chip rotulo="Todas as quadras" selecionado={!vm.quadraFiltro} onPress={() => vm.setQuadraFiltro(null)} />
          {vm.quadras.map((q) => (
            <Chip key={q.id} rotulo={q.nome} selecionado={vm.quadraFiltro === q.id} onPress={() => vm.setQuadraFiltro(q.id)} />
          ))}
        </ScrollView>
      )}
      {vm.erroAcao && <Aviso tipo="erro" texto={vm.erroAcao} />}
      {vm.proximas.length === 0 ? (
        <Text style={tipografia.legenda}>Nenhuma reserva futura.</Text>
      ) : (
        vm.proximas.map((r) => (
          <Cartao key={r.id}>
            <Text style={tipografia.subtitulo}>{r.quadraNome}</Text>
            <Text style={tipografia.corpo}>
              {formatarDataCurta(r.data)} · {formatarIntervalo(r.horaInicio, r.horaFim)} · {r.jogadorNome ?? 'Jogador'}
            </Text>
            <Text style={tipografia.legenda}>{formatarMoeda(r.valorTotal)}</Text>
            <View style={estilos.acao}>
              <Botao titulo="Cancelar reserva" variante="perigo" carregando={vm.cancelando === r.id}
                desabilitado={offline || vm.cancelando !== null} onPress={() => confirmarCancelamento(r)} />
            </View>
          </Cartao>
        ))
      )}
    </ScrollView>
  );
}

function Indicador({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <View style={estilos.indicador} accessible accessibilityLabel={`${titulo}: ${valor}`}>
      <Text style={tipografia.legenda}>{titulo}</Text>
      <Text style={estilos.indicadorValor}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.md, paddingBottom: espaco.xl },
  linha: { flexDirection: 'row', flexWrap: 'wrap', marginTop: espaco.sm },
  secao: { marginTop: espaco.md, marginBottom: espaco.sm },
  indicadores: { flexDirection: 'row', flexWrap: 'wrap', gap: espaco.sm, marginVertical: espaco.md },
  indicador: {
    flexGrow: 1,
    flexBasis: '45%',
    backgroundColor: cores.superficie,
    borderRadius: 12,
    padding: espaco.md,
    borderWidth: 1,
    borderColor: '#E1E6E3',
  },
  indicadorValor: { fontSize: 22, fontWeight: '800', color: cores.primaria, marginTop: espaco.xs },
  barraLinha: { flexDirection: 'row', alignItems: 'center', marginTop: espaco.sm, gap: espaco.sm },
  barraHora: { width: 36, fontSize: 13, color: cores.textoSecundario },
  barraFundo: { flex: 1, height: 14, backgroundColor: cores.ocupadoClaro, borderRadius: 7, overflow: 'hidden' },
  barra: { height: 14, backgroundColor: cores.primaria, borderRadius: 7 },
  barraValor: { width: 42, fontSize: 13, color: cores.texto, textAlign: 'right' },
  acao: { marginTop: espaco.sm, alignSelf: 'flex-start' },
});
