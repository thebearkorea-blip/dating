import { useCallback, useState } from "react";
import { Pressable, ScrollView, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Message, MessagesPage } from "@/api/types";
import { getLastSeen } from "@/chat/seen";
import { listTime } from "@/lib/time";
import { usePushPrompt } from "@/push/usePush";
import { useApp } from "@/state/AppProvider";
import { s } from "@/strings.ja";
import { fonts, radius, space, typography } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import { Avatar } from "@/ui/Avatar";

function unreadCount(list: Message[]): number {
  const seen = getLastSeen();
  const from = seen ? list.findIndex((m) => m.id === seen) + 1 : 0;
  return list.slice(from).filter((m) => m.sender !== "user").length;
}

export default function TalkList() {
  const c = useColors();
  const { api, me } = useApp();
  const [page, setPage] = useState<MessagesPage | null>(null);
  usePushPrompt(api);

  useFocusEffect(
    useCallback(() => {
      let live = true;
      const load = () =>
        api
          .getMessages()
          .then((p) => live && setPage(p))
          .catch(() => {});
      void load();
      const t = setInterval(() => void load(), 5000);
      return () => {
        live = false;
        clearInterval(t);
      };
    }, [api]),
  );

  const last = page && page.messages.length ? page.messages[page.messages.length - 1] : null;
  const unread = page ? unreadCount(page.messages) : 0;
  const preview = last ? (last.text ? last.text : last.mediaId ? s.talk.photoPreview : "") : s.talk.noMessage;
  const name = me?.character.name ?? s.charShort;
  const activity = page?.activity || me?.character.activity || "";

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: space[5] }}>
        <View style={{ paddingHorizontal: space[4], paddingTop: space[3], paddingBottom: space[3], gap: space[3] }}>
          <AppText variant="largeTitle" bold accessibilityRole="header">
            {s.talk.title}
          </AppText>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[2], backgroundColor: c.surface2, borderRadius: radius.field, paddingHorizontal: space[3], height: 40 }}>
            <Ionicons name="search" size={18} color={c.inkSub} />
            <TextInput editable={false} placeholder={s.talk.searchPlaceholder} placeholderTextColor={c.inkSub} accessibilityLabel={s.talk.searchPlaceholder} style={{ flex: 1, fontFamily: fonts.sans, fontSize: typography.body.fontSize, color: c.ink }} />
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${name}。${preview}${unread ? `。${s.talk.unread(unread)}` : ""}`}
          onPress={() => router.push("/room")}
          style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space[3], paddingHorizontal: space[4], paddingVertical: space[3], backgroundColor: pressed ? c.surface2 : c.surface, borderTopWidth: 1, borderBottomWidth: 1, borderColor: c.line })}
        >
          <Avatar initial={me?.character.initial ?? s.charInitial} size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: space[2] }}>
              <AppText variant="headline" bold>
                {name}
              </AppText>
              {activity ? (
                <AppText variant="footnote" tone="inkSub" numberOfLines={1} style={{ flex: 1 }}>
                  {activity}
                </AppText>
              ) : null}
            </View>
            <AppText tone="inkSub" numberOfLines={1}>
              {preview}
            </AppText>
          </View>
          <View style={{ alignItems: "flex-end", gap: 6, alignSelf: "stretch", justifyContent: "center" }}>
            {last ? (
              <AppText variant="meta" tone="inkSub">
                {listTime(last.at)}
              </AppText>
            ) : null}
            {unread > 0 ? (
              <View style={{ minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 6, backgroundColor: c.accent, alignItems: "center", justifyContent: "center" }}>
                <AppText variant="meta" tone="onAccent" bold>
                  {unread}
                </AppText>
              </View>
            ) : null}
          </View>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
