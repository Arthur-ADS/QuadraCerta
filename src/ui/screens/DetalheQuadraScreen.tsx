import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatarDataCurta, formatarMoeda } from '../../domain/datetime';
import { ROTULO_MODALIDADE } from '../../domain/models';
import { LIMIAR_ALERTA_CHUVA } from '../../services/previsaoTempo';
import { Aviso, AvisoOffline } from '../components/Aviso';
import { Botao } from '../components/Botao';
import { Cartao } from '../components/Cartao';
import { Chip } from '../components/Chip';
import { EstadoTela } from '../components/EstadoTela';
import { SeletorData } from '../components/SeletorData';
import { PropsTela } from '../navigation/tipos';
import { cores, espaco, tipografia } from '../theme';
import { useAgenda } from '../viewmodels/useAgenda';

const ROTULO_SITUACAO = { livre: 'livre', ocupado: 'ocupado', passado: 'encerrado' };

/** T4 — Detalhe e agenda da quadra */
export function DetalheQuadraScreen({ route, navigation }: PropsTela<'DetalheQuadra'>) {
  const vm = useAgenda(route.params.quadraId);
  const { quadra } = vm;

  if (vm.carregandoQuadra) return <EstadoTela tipo="carregando" />;
  if (!quadra) {
    return <EstadoTela tipo="erro" mensagem={vm.erroQuadra ?? 'Quadra não encontrada.'} onTentarNovamente={vm.recarregarQuadra} />;
  }

  const temPrevisao = vm.previsao !== null;
  const horasComChuva = vm.agenda.filter((h) => h.situacao === 'livre' && (vm.previsao?.[h.hora] ?? 0) >= LIMIAR_ALERTA_CHUVA);

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo}>
      <AvisoOffline visivel={vm.origemQuadra === 'cache'} />
      <Cartao>
        <Text style={tipografia.titulo} accessibilityRole="header">{quadra.nome}</Text>
        <Text style={tipografia.legenda}>
          {ROTULO_MODALIDADE[quadra.modalidade]} · {quadra.coberta ? 'Coberta' : 'Descoberta'}
        </Text>
        <Text style={tipografia.corpo}>{quadra.endereco}</Text>
        <Text style={tipografia.corpo}>
          Funciona das {quadra.horaAbertura}h às {quadra.horaFechamento}h · {formatarMoeda(quadra.precoHora)} por hora
        </Text>
      </Cartao>

      <Text style={[tipografia.subtitulo, estilos.secao]}>Agenda de {formatarDataCurta(vm.data)}</Text>
      <SeletorData datas={vm.datas} selecionada={vm.data} onSelecionar={vm.setData} />

      {!quadra.coberta && (
        <Aviso
          tipo={horasComChuva.length ? 'alerta' : 'info'}
          texto={
            !temPrevisao
              ? 'Previsão do tempo indisponível para esta data.'
              : horasComChuva.length
                ? `Atenção: chance de chuva de ${LIMIAR_ALERTA_CHUVA}% ou mais em ${horasComChuva.length} horário(s) livre(s). Quadra descoberta.`
                : 'Sem previsão relevante de chuva para esta data.'
          }
        />
      )}

      {vm.carregandoAgenda ? (
        <EstadoTela tipo="carregando" mensagem="Consultando horários…" />
      ) : vm.erroAgenda ? (
        <EstadoTela tipo="erro" mensagem={vm.erroAgenda} onTentarNovamente={vm.recarregarAgenda} />
      ) : (
        <View style={estilos.grade}>
          {vm.agenda.map((h) => {
            const chuva = vm.previsao?.[h.hora];
            const rotulo = `${h.hora}h${chuva !== undefined && h.situacao === 'livre' ? ` · ${chuva}%☂` : ''}`;
            return (
              <Chip
                key={h.hora}
                rotulo={rotulo}
                desabilitado={h.situacao !== 'livre'}
                descricaoAcessivel={`${h.hora} horas, ${ROTULO_SITUACAO[h.situacao]}${chuva !== undefined ? `, ${chuva} por cento de chance de chuva` : ''}`}
                onPress={() => navigation.navigate('NovaReserva', { quadraId: quadra.id, data: vm.data, hora: h.hora })}
              />
            );
          })}
        </View>
      )}
      <Text style={tipografia.legenda}>Horários riscados estão ocupados ou já passaram. Toque em um horário livre para reservar.</Text>

      <View style={estilos.acao}>
        <Botao
          titulo="Reservar horário"
          desabilitado={!quadra.ativa || vm.origemQuadra === 'cache'}
          onPress={() => navigation.navigate('NovaReserva', { quadraId: quadra.id, data: vm.data })}
        />
      </View>
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.md },
  secao: { marginBottom: espaco.sm, marginTop: espaco.sm },
  grade: { flexDirection: 'row', flexWrap: 'wrap', marginTop: espaco.sm },
  acao: { marginTop: espaco.lg, marginBottom: espaco.xl },
});
