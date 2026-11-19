import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "@/state/AppProvider";
import { s } from "@/strings.ja";
import { space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { Button } from "@/ui/Button";
import { NoticeBox } from "@/ui/NoticeBox";

/** 18세 미만 — 조용히 끝나는 안내 한 장. */
export default function Blocked() {
  const c = useColors();
  const { signOut } = useApp();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, padding: space[5], justifyContent: "center", gap: space[5] }}>
        <NoticeBox title={s.blocked.title}>{s.blocked.body}</NoticeBox>
        <Button label={s.settings.signOut} kind="secondary" onPress={() => void signOut()} />
      </View>
    </SafeAreaView>
  );
}
