import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, type CityId } from "@/api/types";
import { CITIES, defaultCity, deviceTimezone } from "@/lib/cities";
import { PAGES, openPage } from "@/lib/links";
import { useApp } from "@/state/AppProvider";
import { s } from "@/strings.ja";
import { space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import { Button } from "@/ui/Button";
import { CheckRow } from "@/ui/CheckRow";
import { NoticeBox } from "@/ui/NoticeBox";
import { TextField } from "@/ui/TextField";

/** 이름·출생 연도·AI 고지·외부 AI 전송 동의·약관. 18세 미만이면 서버가 403 underage → 차단 화면으로 바뀐다. */
export default function Onboarding() {
  const c = useColors();
  const { api, refreshMe } = useApp();
  const [tz] = useState(deviceTimezone);
  const [city, setCity] = useState<CityId>(() => defaultCity(deviceTimezone()));
  const [name, setName] = useState("");
  const [year, setYear] = useState("");
  const [ai, setAi] = useState(false);
  const [send, setSend] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const birthYear = Number.parseInt(year, 10);
    if (!name.trim() || !ai || !send || !terms) return setError(s.onboarding.errInvalid);
    if (!/^\d{4}$/.test(year) || birthYear < 1900 || birthYear > new Date().getFullYear()) return setError(s.onboarding.errYear);
    setError(null);
    setBusy(true);
    try {
      await api.postOnboarding({ displayName: name.trim(), city, timezone: tz, birthYear, aiNotice: ai, terms, aiTransferConsent: send });
      await refreshMe();
    } catch (e) {
      // 403 underage 는 AppProvider 가 차단 화면으로 바꾼다.
      if (!(e instanceof ApiError && e.code === "underage")) setError(e instanceof ApiError && e.code === "invalid" ? s.onboarding.errInvalid : s.onboarding.errGeneric);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: space[5], gap: space[4] }} keyboardShouldPersistTaps="handled">
          <AppText variant="largeTitle" bold>
            {s.onboarding.title}
          </AppText>
          <AppText tone="inkSub">{s.onboarding.lead}</AppText>
          <TextField label={s.onboarding.name} value={name} onChangeText={setName} maxLength={40} autoCorrect={false} />
          <TextField label={s.onboarding.birthYear} value={year} onChangeText={setYear} placeholder={s.onboarding.birthYearPlaceholder} keyboardType="number-pad" maxLength={4} />
          <View style={{ gap: space[1] }}>
            <AppText variant="footnote" tone="inkSub">
              {s.onboarding.city}
            </AppText>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
              {CITIES.map((ct) => (
                <Pressable key={ct.id} accessibilityRole="button" accessibilityState={{ selected: city === ct.id }} onPress={() => setCity(ct.id)} style={{ paddingHorizontal: space[3], height: 36, borderRadius: 18, justifyContent: "center", backgroundColor: city === ct.id ? c.accent : c.surface2 }}>
                  <AppText variant="footnote" tone={city === ct.id ? "onAccent" : "ink"}>
                    {ct.label}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </View>
          <NoticeBox title={s.onboarding.aiTitle}>{s.onboarding.aiBody}</NoticeBox>
          <CheckRow label={s.onboarding.aiCheck} checked={ai} onChange={setAi} />
          <NoticeBox title={s.onboarding.sendTitle}>{s.onboarding.sendBody}</NoticeBox>
          <CheckRow label={s.onboarding.sendCheck} checked={send} onChange={setSend} />
          <CheckRow label={s.onboarding.termsCheck} checked={terms} onChange={setTerms} />
          <View style={{ flexDirection: "row", gap: space[4] }}>
            <AppText variant="footnote" tone="accent" onPress={() => openPage(PAGES.terms)}>
              {s.onboarding.terms}
            </AppText>
            <AppText variant="footnote" tone="accent" onPress={() => openPage(PAGES.privacy)}>
              {s.onboarding.privacy}
            </AppText>
          </View>
          {error ? (
            <AppText tone="danger" accessibilityLiveRegion="polite">
              {error}
            </AppText>
          ) : null}
          <Button label={s.onboarding.start} onPress={() => void submit()} busy={busy} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
