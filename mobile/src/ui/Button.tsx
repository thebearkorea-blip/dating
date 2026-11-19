import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from "react-native";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "./AppText";

type Kind = "primary" | "secondary" | "danger" | "plain";

interface Props {
  label: string;
  onPress: () => void;
  kind?: Kind;
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ label, onPress, kind = "primary", disabled, busy, style }: Props) {
  const c = useColors();
  const bg = kind === "primary" ? c.accent : kind === "danger" ? c.danger : kind === "secondary" ? c.surface2 : "transparent";
  const fg = kind === "primary" ? c.onAccent : kind === "danger" ? "#ffffff" : c.ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled || !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [{ minHeight: 48, borderRadius: radius.field, backgroundColor: bg, alignItems: "center", justifyContent: "center", paddingHorizontal: space[4], opacity: disabled ? 0.45 : pressed ? 0.8 : 1, flexDirection: "row", gap: space[2] }, style]}
    >
      {busy ? <ActivityIndicator color={fg} /> : null}
      <AppText variant="headline" bold style={{ color: fg }}>
        {label}
      </AppText>
    </Pressable>
  );
}
