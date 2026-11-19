import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "@/state/AppProvider";
import { resetLastSeen } from "@/chat/seen";
import { s } from "@/strings.ja";
import { space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import { Button } from "@/ui/Button";
import { NoticeBox } from "@/ui/NoticeBox";

/** 계정 삭제 — 안내 → 확인 → 실행 → 로그아웃까지 끝까지 진행. 서버가 구독 해지에 실패하면(502 billing) 삭제하지 않고 오류를 보인다. */
export default function DeleteAccount() {
  const c = useColors();
  const { api, signOut } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const run = async () => {
    setBusy(true);
    setError(false);
    try {
      await api.deleteAccount();
      resetLastSeen();
      await signOut();
    } catch {
      setError(true);
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, padding: space[5], justifyContent: "center", gap: space[4] }}>
        <AppText variant="largeTitle" bold accessibilityRole="header">
          {s.settings.deleteAccount}
        </AppText>
        <NoticeBox title={s.settings.deleteAccountBody}>{s.settings.deleteAccountWarn}</NoticeBox>
        {error ? (
          <AppText tone="danger" accessibilityLiveRegion="polite">
            {s.common.error}
          </AppText>
        ) : null}
        <Button label={s.settings.deleteAccountConfirm} kind="danger" busy={busy} onPress={() => void run()} />
        <Button label={s.settings.keep} kind="plain" disabled={busy} onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}
