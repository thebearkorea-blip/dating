import type { ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "./AppText";

/** 앱이 직접 말하는 안내(가입·연령·동의·설정·안전). 캐릭터 말풍선과 구분되는 notice 색 상자. */
export function NoticeBox({ title, children, style }: { title?: string; children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[{ backgroundColor: c.notice, borderColor: c.noticeLine, borderWidth: 1, borderRadius: radius.card, padding: space[4], gap: space[2] }, style]}>
      {title ? (
        <AppText variant="headline" tone="onNotice" bold>
          {title}
        </AppText>
      ) : null}
      {typeof children === "string" ? (
        <AppText variant="body" tone="onNotice">
          {children}
        </AppText>
      ) : (
        children
      )}
    </View>
  );
}
