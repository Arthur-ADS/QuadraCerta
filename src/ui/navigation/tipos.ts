import { NavigatorScreenParams } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Quadra, Reserva } from '../../domain/models';

export type AbasJogador = {
  Quadras: undefined;
  MinhasReservas: undefined;
};

export type AbasGestor = {
  Painel: undefined;
  MinhasQuadras: undefined;
};

export type RotasPrincipais = {
  Login: undefined;
  Cadastro: undefined;
  AbasJogador: NavigatorScreenParams<AbasJogador> | undefined;
  AbasGestor: NavigatorScreenParams<AbasGestor> | undefined;
  DetalheQuadra: { quadraId: string };
  NovaReserva: { quadraId: string; data?: string; hora?: number; reserva?: Reserva };
  FormQuadra: { quadra?: Quadra } | undefined;
};

export type PropsTela<Nome extends keyof RotasPrincipais> = NativeStackScreenProps<RotasPrincipais, Nome>;
