import { Text, type TextProps, type TextStyle } from "react-native";
import { fonts, typography, type Colors, type TextVariant } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";

interface Props extends TextProps {
  variant?: TextVariant;
  /** Colors 의 키. 기본 ink */
  tone?: keyof Colors;
  bold?: boolean;
  /** 편지용 명조 */
  mincho?: boolean;
}

export function AppText({ variant = "body", tone = "ink", bold, mincho, style, ...rest }: Props) {
  const c = useColors();
  const base: TextStyle = { ...typography[variant], color: c[tone], fontFamily: mincho ? fonts.mincho : fonts.sans, fontWeight: bold ? "600" : "400" };
  return <Text {...rest} style={[base, style]} />;
}
