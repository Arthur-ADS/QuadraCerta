import { useLayoutEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { MODALIDADES, Modalidade, QuadraInput, ROTULO_MODALIDADE } from '../../domain/models';
import { ErrosQuadra, validarQuadra } from '../../domain/rules';
import { traduzirErro } from '../../data/remote/erros';
import { quadraRepository } from '../../data/repositories/quadraRepository';
import { obterLocalizacaoAtual } from '../../services/localizacao';
import { Aviso } from '../components/Aviso';
import { Botao } from '../components/Botao';
import { CampoTexto } from '../components/CampoTexto';
import { Chip } from '../components/Chip';
import { useUsuario } from '../context/AuthContext';
import { PropsTela } from '../navigation/tipos';
import { ALVO_TOQUE_MIN, cores, espaco, tipografia } from '../theme';

interface Formulario {
  nome: string;
  modalidade: Modalidade;
  coberta: boolean;
  precoHora: string;
  horaAbertura: string;
  horaFechamento: string;
  endereco: string;
  latitude: number | null;
  longitude: number | null;
  ativa: boolean;
}

function paraNumero(texto: string): number {
  return texto.trim() === '' ? NaN : Number(texto.replace(',', '.'));
}

/** T8 — Formulário de quadra (inclusão e alteração) */
export function FormQuadraScreen({ route, navigation }: PropsTela<'FormQuadra'>) {
  const usuario = useUsuario();
  const existente = route.params?.quadra;
  const [form, setForm] = useState<Formulario>({
    nome: existente?.nome ?? '',
    modalidade: existente?.modalidade ?? 'FUTSAL',
    coberta: existente?.coberta ?? false,
    precoHora: existente ? String(existente.precoHora).replace('.', ',') : '',
    horaAbertura: existente ? String(existente.horaAbertura) : '8',
    horaFechamento: existente ? String(existente.horaFechamento) : '22',
    endereco: existente?.endereco ?? '',
    latitude: existente?.latitude ?? null,
    longitude: existente?.longitude ?? null,
    ativa: existente?.ativa ?? true,
  });
  const [erros, setErros] = useState<ErrosQuadra>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [localizando, setLocalizando] = useState(false);
  const [avisoLocal, setAvisoLocal] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: existente ? 'Editar quadra' : 'Nova quadra' });
  }, [navigation, existente]);

  const alterar = <K extends keyof Formulario>(campo: K, valor: Formulario[K]) => setForm((f) => ({ ...f, [campo]: valor }));

  async function usarLocalizacao() {
    setLocalizando(true);
    const r = await obterLocalizacaoAtual();
    setLocalizando(false);
    if (r.tipo === 'ok') {
      setForm((f) => ({ ...f, latitude: r.coordenadas.latitude, longitude: r.coordenadas.longitude }));
      setAvisoLocal(null);
    } else {
      setAvisoLocal(r.tipo === 'negada' ? 'Permissão de localização negada.' : 'Não foi possível obter a localização.');
    }
  }

  async function salvar() {
    const dados: QuadraInput = {
      nome: form.nome,
      modalidade: form.modalidade,
      coberta: form.coberta,
      precoHora: paraNumero(form.precoHora),
      horaAbertura: paraNumero(form.horaAbertura),
      horaFechamento: paraNumero(form.horaFechamento),
      endereco: form.endereco,
      latitude: form.latitude,
      longitude: form.longitude,
      ativa: form.ativa,
    };
    const validacao = validarQuadra(dados);
    setErros(validacao);
    setErroGeral(null);
    if (Object.keys(validacao).length > 0) return;

    setSalvando(true);
    try {
      await quadraRepository.salvar(usuario.id, dados, existente?.id);
      navigation.goBack();
    } catch (e) {
      setErroGeral(traduzirErro(e).message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <ScrollView style={estilos.tela} contentContainerStyle={estilos.conteudo} keyboardShouldPersistTaps="handled">
      {erroGeral && <Aviso tipo="erro" texto={erroGeral} />}

      <CampoTexto rotulo="Nome da quadra" value={form.nome} onChangeText={(v) => alterar('nome', v)} erro={erros.nome} maxLength={60} />

      <Text style={estilos.rotulo}>Modalidade</Text>
      <View style={estilos.linha}>
        {MODALIDADES.map((m) => (
          <Chip key={m} rotulo={ROTULO_MODALIDADE[m]} selecionado={form.modalidade === m} onPress={() => alterar('modalidade', m)} />
        ))}
      </View>

      <View style={estilos.linhaChave}>
        <Text style={tipografia.corpo}>Quadra coberta</Text>
        <Switch value={form.coberta} onValueChange={(v) => alterar('coberta', v)} accessibilityLabel="Quadra coberta"
          trackColor={{ true: cores.primaria, false: cores.borda }} />
      </View>

      <CampoTexto rotulo="Preço por hora (R$)" value={form.precoHora} onChangeText={(v) => alterar('precoHora', v)}
        erro={erros.precoHora} keyboardType="decimal-pad" placeholder="Ex.: 120,00" />

      <View style={estilos.linhaCampos}>
        <View style={{ flex: 1 }}>
          <CampoTexto rotulo="Abre às (h)" value={form.horaAbertura} onChangeText={(v) => alterar('horaAbertura', v)}
            erro={erros.horaAbertura} keyboardType="number-pad" maxLength={2} />
        </View>
        <View style={{ flex: 1 }}>
          <CampoTexto rotulo="Fecha às (h)" value={form.horaFechamento} onChangeText={(v) => alterar('horaFechamento', v)}
            erro={erros.horaFechamento} keyboardType="number-pad" maxLength={2} />
        </View>
      </View>

      <CampoTexto rotulo="Endereço" value={form.endereco} onChangeText={(v) => alterar('endereco', v)} erro={erros.endereco} maxLength={120} />

      <Text style={estilos.rotulo}>Localização (usada na busca por proximidade e na previsão do tempo)</Text>
      <Text style={tipografia.legenda}>
        {form.latitude !== null && form.longitude !== null
          ? `Lat ${form.latitude.toFixed(5)}, Long ${form.longitude.toFixed(5)}`
          : 'Não definida'}
      </Text>
      {avisoLocal && <Aviso tipo="alerta" texto={avisoLocal} />}
      <View style={estilos.botaoLocal}>
        <Botao titulo="Usar minha localização atual" variante="secundario" carregando={localizando} onPress={usarLocalizacao}
          dica="Preencha estando no local da quadra" />
      </View>

      <Botao titulo={existente ? 'Salvar alterações' : 'Cadastrar quadra'} onPress={salvar} carregando={salvando} />
    </ScrollView>
  );
}

const estilos = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  conteudo: { padding: espaco.lg, paddingBottom: espaco.xl },
  rotulo: { fontSize: 14, fontWeight: '600', color: cores.texto, marginBottom: espaco.xs },
  linha: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: espaco.sm },
  linhaChave: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: ALVO_TOQUE_MIN, marginBottom: espaco.md },
  linhaCampos: { flexDirection: 'row', gap: espaco.md },
  botaoLocal: { marginVertical: espaco.md },
});
