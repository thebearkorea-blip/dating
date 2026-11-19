import { Linking, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { s } from "@/strings.ja";
import { space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { Button } from "@/ui/Button";
import { NoticeBox } from "@/ui/NoticeBox";

/** me.minAppVersion 이 앱 버전보다 높을 때. 스토어 URL 은 출시 때 확정(지금은 App Store 앱 열기). */
export default function UpdateRequired() {
  const c = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, padding: space[5], justifyContent: "center", gap: space[5] }}>
        <NoticeBox title={s.update.title}>{s.update.body}</NoticeBox>
        <Button label={s.update.button} onPress={() => void Linking.openURL("itms-apps://apps.apple.com/")} />
      </View>
    </SafeAreaView>
  );
}
