import { ScrollView } from 'react-native';
import { formatarDataCurta, hojeISO } from '../../domain/datetime';
import { Chip } from './Chip';

interface Props {
  datas: string[];
  selecionada: string;
  onSelecionar: (data: string) => void;
}

/** Lista horizontal das datas reserváveis (hoje até +30 dias, RN5). */
export function SeletorData({ datas, selecionada, onSelecionar }: Props) {
  const hoje = hojeISO();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Escolha a data">
      {datas.map((d) => (
        <Chip
          key={d}
          rotulo={d === hoje ? 'Hoje' : formatarDataCurta(d)}
          selecionado={d === selecionada}
          onPress={() => onSelecionar(d)}
        />
      ))}
    </ScrollView>
  );
}
