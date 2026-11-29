import { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { cores, espaco } from '../theme';

interface Props {
  children: ReactNode;
  onPress?: () => void;
  descricaoAcessivel?: string;
}

export function Cartao({ children, onPress, descricaoAcessivel }: Props) {
  if (!onPress) return <View style={estilos.cartao}>{children}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={descricaoAcessivel}
      style={({ pressed }) => [estilos.cartao, pressed && { opacity: 0.85 }]}
    >
      {children}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  cartao: {
    backgroundColor: cores.superficie,
    borderRadius: 12,
    padding: espaco.md,
    marginBottom: espaco.md,
    borderWidth: 1,
    borderColor: '#E1E6E3',
  },
});
