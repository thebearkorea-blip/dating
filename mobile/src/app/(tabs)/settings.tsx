import { useCallback, useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Alert, Linking, Pressable, ScrollView, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Settings } from "@/api/types";
import { resetLastSeen } from "@/chat/seen";
import { onTour } from "@/dev/tour";
import { PAGES, openPage } from "@/lib/links";
import { env } from "@/env";
import { dateText } from "@/lib/time";
import { getPermission, requestAndRegister, type PushPermission } from "@/push/push";
import { useApp } from "@/state/AppProvider";
import { s } from "@/strings";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import { Button } from "@/ui/Button";
import { ListRow } from "@/ui/ListRow";
import { NoticeBox } from "@/ui/NoticeBox";
import { TextField } from "@/ui/TextField";

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function SettingsScreen() {
  const c = useColors();
  const { api, signOut } = useApp();
  const [st, setSt] = useState<Settings | null>(null);
  const [name, setName] = useState("");
  const [city, setCity] = useState<Settings["city"]>("tokyo");
  const [from, setFrom] = useState("");
  const [until, setUntil] = useState("");
  const [max, setMax] = useState(2);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [perm, setPerm] = useState<PushPermission | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  // 캡처용 순회(mock tour): 맨 아래로 스크롤.
  useEffect(() => {
    if (!env.mockTour) return;
    return onTour((e) => {
      if (e === "scrollEnd") scrollRef.current?.scrollToEnd({ animated: false });
    });
  }, []);

  const apply = (v: Settings) => {
    setSt(v);
    setName(v.displayName);
    setCity(v.city);
    setFrom(v.pushWindow.start);
    setUntil(v.pushWindow.end);
    setMax(v.pushMax);
  };

  useFocusEffect(
    useCallback(() => {
      api.getSettings().then(apply).catch(() => {});
      getPermission().then(setPerm).catch(() => {});
    }, [api]),
  );

  const save = async () => {
    if (!name.trim() || !HHMM.test(from) || !HHMM.test(until) || from === until) return setNote(s.common.error);
    setBusy(true);
    setNote(null);
    try {
      apply(await api.patchSettings({ displayName: name.trim(), city, pushWindow: { start: from, end: until }, pushMax: max }));
      setNote(s.settings.saved);
    } catch {
      setNote(s.common.error);
    } finally {
      setBusy(false);
    }
  };

  const enablePush = () => {
    if (perm === "denied") return void Linking.openSettings();
    requestAndRegister(api)
      .then(() => getPermission().then(setPerm))
      .catch(() => {});
  };

  const deleteConversations = () =>
    Alert.alert(s.settings.deleteConversations, s.settings.dataNote, [
      { text: s.settings.keep, style: "cancel" },
      {
        text: s.settings.deleteConversationsConfirm,
        style: "destructive",
        onPress: () => {
          api
            .deleteConversations()
            .then(() => resetLastSeen())
            .catch(() => setNote(s.common.error));
        },
      },
    ]);

  const group = (title: string, children: ReactNode) => (
    <View style={{ gap: space[2] }}>
      <AppText variant="footnote" tone="inkSub" style={{ paddingHorizontal: space[2] }}>
        {title}
      </AppText>
      {children}
    </View>
  );
  const card = (children: ReactNode) => <View style={{ backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, overflow: "hidden", padding: space[4], gap: space[3] }}>{children}</View>;
  const rows = (children: ReactNode) => <View style={{ backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, overflow: "hidden" }}>{children}</View>;

  const plan = st?.plan;
  const planLine = !plan ? "" : plan.plan === "paid" ? (plan.periodEnd ? (plan.cancelAtPeriodEnd ? s.settings.planPaidEnds(dateText(plan.periodEnd)) : s.settings.planPaidRenews(dateText(plan.periodEnd))) : s.settings.planPaid) : s.settings.planFree;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: space[4], gap: space[5] }} keyboardShouldPersistTaps="handled">
        <AppText variant="largeTitle" bold accessibilityRole="header">
          {s.settings.title}
        </AppText>

        {group(
          s.settings.profileSection,
          card(
            <>
              <TextField label={s.settings.name} value={name} onChangeText={setName} maxLength={40} />
              <View style={{ gap: space[1] }}>
                <AppText variant="footnote" tone="inkSub">
                  {s.settings.city}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
                  {(st?.cities ?? []).map((ct) => (
                    <Pressable key={ct.id} accessibilityRole="button" accessibilityState={{ selected: city === ct.id }} onPress={() => setCity(ct.id)} style={{ paddingHorizontal: space[3], height: 36, borderRadius: 18, justifyContent: "center", backgroundColor: city === ct.id ? c.accent : c.surface2 }}>
                      <AppText variant="footnote" tone={city === ct.id ? "onAccent" : "ink"}>
                        {ct.label}
                      </AppText>
                    </Pressable>
                  ))}
                </View>
              </View>
            </>,
          ),
        )}

        {group(
          s.settings.receiveSection,
          card(
            <>
              <AppText variant="footnote" tone="inkSub">
                {s.settings.messagesFrom}
              </AppText>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: space[2] }}>
                <View style={{ flex: 1 }}>
                  <TextField label={s.settings.from} value={from} onChangeText={setFrom} maxLength={5} keyboardType="numbers-and-punctuation" />
                </View>
                <AppText style={{ paddingBottom: 14 }}>〜</AppText>
                <View style={{ flex: 1 }}>
                  <TextField label={s.settings.until} value={until} onChangeText={setUntil} maxLength={5} keyboardType="numbers-and-punctuation" />
                </View>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space[3] }}>
                <AppText style={{ flex: 1 }}>{s.settings.maxPerDay}</AppText>
                <Pressable accessibilityRole="button" accessibilityLabel={s.settings.less} onPress={() => setMax((m) => Math.max(0, m - 1))} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
                  <AppText variant="headline">−</AppText>
                </Pressable>
                <AppText bold style={{ minWidth: 40, textAlign: "center" }}>
                  {s.settings.maxPerDayUnit(max)}
                </AppText>
                <Pressable accessibilityRole="button" accessibilityLabel={s.settings.more} onPress={() => setMax((m) => Math.min(4, m + 1))} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
                  <AppText variant="headline">＋</AppText>
                </Pressable>
              </View>
              {perm !== null ? (
                perm === "granted" ? (
                  <AppText variant="footnote" tone="inkSub">
                    {s.push.settingsRow}：{s.push.settingsOn}
                  </AppText>
                ) : (
                  <>
                    {perm === "denied" ? (
                      <AppText variant="footnote" tone="inkSub">
                        {s.push.settingsDenied}
                      </AppText>
                    ) : null}
                    <Button label={perm === "denied" ? s.push.settingsOpen : s.push.settingsEnable} kind="secondary" onPress={enablePush} />
                  </>
                )
              ) : null}
              {note ? (
                <AppText variant="footnote" tone={note === s.settings.saved ? "inkSub" : "danger"} accessibilityLiveRegion="polite">
                  {note}
                </AppText>
              ) : null}
              <Button label={s.settings.save} onPress={() => void save()} busy={busy} />
            </>,
          ),
        )}

        {group(
          s.settings.planSection,
          card(
            <>
              <AppText bold>{planLine}</AppText>
              {st ? <AppText tone="inkSub">{s.settings.quota(st.quota.limit, st.quota.left)}</AppText> : null}
              {plan?.plan !== "paid" ? (
                <>
                  <AppText variant="headline" bold>
                    {s.settings.price}
                  </AppText>
                  <AppText tone="inkSub">{s.settings.features}</AppText>
                  <AppText variant="footnote" tone="inkSub">
                    {s.settings.noGrowth}
                  </AppText>
                  {/* 구독 버튼은 자리만(IAP 는 이번 범위 밖) */}
                  <Button label={s.settings.subscribe} onPress={() => {}} />
                </>
              ) : null}
            </>,
          ),
        )}

        {group(
          s.settings.dataSection,
          <>
            <NoticeBox>{s.settings.dataNote}</NoticeBox>
            {rows(
              <>
                <ListRow label={s.settings.deleteConversations} destructive onPress={deleteConversations} />
                <ListRow label={s.settings.deleteAccount} destructive onPress={() => router.push("/delete-account")} />
              </>,
            )}
          </>,
        )}

        {group(
          s.settings.legalSection,
          rows(
            <>
              <ListRow label={s.settings.terms} onPress={() => openPage(PAGES.terms)} />
              <ListRow label={s.settings.privacy} onPress={() => openPage(PAGES.privacy)} />
              <ListRow label={s.settings.tokushoho} onPress={() => openPage(PAGES.tokushoho)} />
              <ListRow label={s.settings.safety} onPress={() => openPage(PAGES.safety)} />
              <ListRow label={s.settings.support} onPress={() => openPage(PAGES.support)} />
            </>,
          ),
        )}

        <Button label={s.settings.signOut} kind="secondary" onPress={() => void signOut()} />
        {env.lang === "ko" ? (
          <AppText variant="footnote" tone="inkSub" style={{ textAlign: "center" }}>
            KO 확인용
          </AppText>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}
