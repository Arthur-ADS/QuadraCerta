import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatarDataCurta, formatarIntervalo, formatarMoeda } from '../../domain/datetime';
import { ANTECEDENCIA_CANCELAMENTO_HORAS, DURACOES_PERMITIDAS, LIMITE_RESERVAS_SEMANA } from '../../domain/rules';
import { LIMIAR_ALERTA_CHUVA } from '../../services/previsaoTempo';
import { useOnline } from '../../services/conectividade';
import { Aviso } from '../components/Aviso';
import { Botao } from '../components/Botao';
import { Cartao } from '../components/Cartao';
import { Chip } from '../components/Chip';
import { EstadoTela } from '../components/EstadoTela';
import { SeletorData } from '../components/SeletorData';
import { PropsTela } from '../navigation/tipos';
import { cores, espaco, tipografia } from '../theme';
import { useNovaReserva } from '../viewmodels/useNovaReserva';

/** T5 — Nova reserva (também usada para remarcar) */
export function NovaReservaScreen({ route, navigation }: PropsTela<'NovaReserva'>) {
  const vm = useNovaReserva(route.params);
  const online = useOnline();

  if (vm.carregandoQuadra) return <EstadoTela tipo="carregando" />;
  if (!vm.quadra) return <EstadoTela tipo="erro" mensagem={vm.erroQuadra ?? 'Quadra não encontrada.'} />;

  async function aoConfirmar() {
    const resultado = await vm.confirmar();
    if (!resultado) return;
    const { reserva, lembreteAgendado } = resultado;
    Alert.alert(
      vm.remarcando ? 'Reserva remarcada' : 'Reserva confirmada',
      `${vm.quadra!.nome}\n${formatarDataCurta(reserva.data)} · ${formatarIntervalo(reserva.horaInicio, reserva.horaFim)}\n` +
        `Total: ${formatarMoeda(reserva.valorTotal)}` +
        (lembreteAgendado ? '\n\nVocê receberá um lembrete 1 hora antes.' : ''),
    );
    navigation.reset({ index: 0, routes: [{ name: 'AbasJogador', params: { screen: 'MinhasReservas' } }] });
  }

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo}>
      <Text style={tipografia.titulo} accessibilityRole="header">{vm.quadra.nome}</Text>
      {!online && <Aviso tipo="alerta" texto="Sem conexão: não é possível reservar agora." />}

      <Text style={estilos.rotulo}>Data</Text>
      <SeletorData datas={vm.datas} selecionada={vm.data} onSelecionar={vm.escolherData} />

      <Text style={estilos.rotulo}>Horário de início</Text>
      {vm.carregandoAgenda ? (
        <Text style={tipografia.legenda}>Consultando horários…</Text>
      ) : vm.erroAgenda ? (
        <Aviso tipo="erro" texto={vm.erroAgenda} />
      ) : vm.horasLivres.length === 0 ? (
        <Aviso tipo="info" texto="Não há horários livres nesta data. Escolha outro dia." />
      ) : (
        <View style={estilos.grade}>
          {vm.horasLivres.map((h) => (
            <Chip key={h} rotulo={`${h}h`} selecionado={vm.horaInicio === h} onPress={() => vm.setHoraInicio(h)}
              descricaoAcessivel={`Começar às ${h} horas`} />
          ))}
        </View>
      )}

      <Text style={estilos.rotulo}>Duração</Text>
      <View style={estilos.grade}>
        {DURACOES_PERMITIDAS.map((d) => (
          <Chip key={d} rotulo={`${d} hora${d > 1 ? 's' : ''}`} selecionado={vm.duracao === d} onPress={() => vm.setDuracao(d)} />
        ))}
      </View>

      <Cartao>
        <Text style={tipografia.legenda}>Resumo</Text>
        <Text style={tipografia.corpo}>
          {formatarDataCurta(vm.data)}
          {vm.horaInicio !== null && vm.horaFim !== null ? ` · ${formatarIntervalo(vm.horaInicio, vm.horaFim)}` : ' · escolha o horário'}
        </Text>
        <Text style={estilos.total} accessibilityLabel={`Valor total ${formatarMoeda(vm.valorTotal)}`}>
          Valor total: {formatarMoeda(vm.valorTotal)}
        </Text>
      </Cartao>

      {vm.chanceChuva !== null && vm.chanceChuva >= LIMIAR_ALERTA_CHUVA && (
        <Aviso tipo="alerta" texto={`Previsão de ${vm.chanceChuva}% de chance de chuva nesse horário. A quadra é descoberta.`} />
      )}

      <Aviso
        tipo="info"
        texto={`Cancelamento e remarcação permitidos até ${ANTECEDENCIA_CANCELAMENTO_HORAS} horas antes do início. Limite de ${LIMITE_RESERVAS_SEMANA} reservas ativas por semana.`}
      />
      {vm.erro && <Aviso tipo="erro" texto={vm.erro} />}

      <View style={estilos.acao}>
        <Botao
          titulo={vm.remarcando ? 'Confirmar remarcação' : 'Confirmar reserva'}
          onPress={aoConfirmar}
          carregando={vm.enviando}
          desabilitado={!online || vm.horaInicio === null}
        />
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.md },
  rotulo: { fontSize: 15, fontWeight: '600', color: cores.texto, marginTop: espaco.md, marginBottom: espaco.sm },
  grade: { flexDirection: 'row', flexWrap: 'wrap' },
  total: { fontSize: 18, fontWeight: '700', color: cores.primaria, marginTop: espaco.xs },
  acao: { marginVertical: espaco.lg },
});
