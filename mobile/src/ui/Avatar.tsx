import { View } from "react-native";
import { useColors } from "@/theme/useTheme";
import { AppText } from "./AppText";

/** 이니셜 원형 아바타(얼굴 이미지는 쓰지 않는다). */
export function Avatar({ initial, size = 48 }: { initial: string; size?: number }) {
  const c = useColors();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
      <AppText tone="onAccent" bold style={{ fontSize: size * 0.42, lineHeight: size * 0.6 }}>
        {initial}
      </AppText>
    </View>
  );
}
