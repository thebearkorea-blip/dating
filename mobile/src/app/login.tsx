import { useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, type SignInProvider } from "@/auth/AuthProvider";
import { s } from "@/strings.ja";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import { Avatar } from "@/ui/Avatar";
import { NoticeBox } from "@/ui/NoticeBox";

/** 버튼 모양만. 실제 인증(Clerk SSO)은 AuthProvider 에서 연결한다. LINE 로고·색은 쓰지 않는다. */
export default function Login() {
  const c = useColors();
  const { signIn, isMock } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  // 취소는 signIn 이 조용히 끝낸다. 실패(LINE 이 대시보드에 없을 때 포함)는 모두 일반 오류 문구.
  const run = async (p: SignInProvider) => {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      await signIn(p);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  const btn = (p: SignInProvider, label: string, bg: string, fg: string, icon?: "logo-apple" | "logo-google") => (
    <Pressable key={p} accessibilityRole="button" accessibilityLabel={label} disabled={busy} onPress={() => void run(p)} style={({ pressed }) => ({ height: 52, borderRadius: radius.field, backgroundColor: bg, borderWidth: p === "apple" ? 0 : 1, borderColor: c.line, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space[2], opacity: pressed || busy ? 0.6 : 1 })}>
      {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
      <AppText variant="headline" bold style={{ color: fg }}>
        {label}
      </AppText>
    </Pressable>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, padding: space[5], justifyContent: "center", gap: space[4] }}>
        <View style={{ alignItems: "center", gap: space[3], marginBottom: space[5] }}>
          <Avatar initial={s.charInitial} size={96} />
          <AppText variant="largeTitle" bold>
            {s.login.title}
          </AppText>
          <AppText tone="inkSub" style={{ textAlign: "center" }}>
            {s.login.lead}
          </AppText>
        </View>
        {btn("apple", s.login.apple, c.ink, c.bg, "logo-apple")}
        {btn("line", s.login.line, c.surface, c.ink)}
        {btn("google", s.login.google, c.surface, c.ink, "logo-google")}
        {error ? (
          <AppText tone="danger" accessibilityLiveRegion="polite" style={{ textAlign: "center" }}>
            {s.common.error}
          </AppText>
        ) : null}
        {isMock ? <NoticeBox>{s.login.mockNote}</NoticeBox> : null}
      </View>
    </SafeAreaView>
  );
}
