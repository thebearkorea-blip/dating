import { useEffect, useRef } from "react";
import { Animated, Easing, View } from "react-native";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { s } from "@/strings.ja";

/** 그가 입력 중일 때 말풍선 모양 안의 점 3개. */
export function TypingDots() {
  const c = useColors();
  const vals = useRef([new Animated.Value(0), new Animated.Value(0), new Animated.Value(0)]).current;
  useEffect(() => {
    const loops = vals.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(v, { toValue: 1, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 320, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.delay(480 - i * 160),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [vals]);
  return (
    <View accessible accessibilityLabel={s.room.typing} style={{ alignSelf: "flex-start", marginHorizontal: space[4], marginVertical: space[1], backgroundColor: c.bubbleHim, borderRadius: radius.bubble, borderBottomLeftRadius: radius.tail, paddingHorizontal: space[4], paddingVertical: 14, flexDirection: "row", gap: 5 }}>
      {vals.map((v, i) => (
        <Animated.View key={i} style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: c.inkSub, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }) }} />
      ))}
    </View>
  );
}
