import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "./AppText";

interface Props {
  label: string;
  value?: string;
  onPress?: () => void;
  destructive?: boolean;
  /** 오른쪽에 넣을 것(토글 등) */
  right?: ReactNode;
}

/** 설정 등의 한 줄. onPress 가 있으면 눌림 + 화살표. */
export function ListRow({ label, value, onPress, destructive, right }: Props) {
  const c = useColors();
  const body = (
    <View style={{ minHeight: 48, flexDirection: "row", alignItems: "center", paddingHorizontal: space[4], paddingVertical: space[2], gap: space[3] }}>
      <AppText tone={destructive ? "danger" : "ink"} style={{ flex: 1 }}>
        {label}
      </AppText>
      {value ? <AppText tone="inkSub">{value}</AppText> : null}
      {right}
      {onPress && !destructive ? <Ionicons name="chevron-forward" size={18} color={c.inkSub} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => ({ backgroundColor: pressed ? c.surface2 : "transparent" })}>
      {body}
    </Pressable>
  );
}
