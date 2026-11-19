import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { router, useFocusEffect } from "expo-router";
import { setRoomVisible } from "@/push/push";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bubble } from "@/chat/Bubble";
import { Composer } from "@/chat/Composer";
import { MessageMenu } from "@/chat/MessageMenu";
import { setLastSeen } from "@/chat/seen";
import { TypingDots } from "@/chat/TypingDots";
import { useChat, type ChatItem } from "@/chat/useChat";
import { onTour } from "@/dev/tour";
import { env } from "@/env";
import { clock, dayLabel, sameDay } from "@/lib/time";
import { useApp } from "@/state/AppProvider";
import { s } from "@/strings";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import { Avatar } from "@/ui/Avatar";
import { NoticeBox } from "@/ui/NoticeBox";

const HEADER_H = 56;

export default function Room() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { api, me } = useApp();
  const chat = useChat(api);
  const [menuItem, setMenuItem] = useState<ChatItem | null>(null);
  const [replyTo, setReplyTo] = useState<ChatItem | null>(null);
  const [copied, setCopied] = useState(false);
  const listRef = useRef<FlatList<ChatItem>>(null);

  useFocusEffect(
    useCallback(() => {
      setRoomVisible(true);
      return () => setRoomVisible(false);
    }, []),
  );

  // 최신이 아래로 오도록 뒤집은 목록(inverted FlatList).
  const data = [...chat.items].reverse();

  // 캡처용 순회(mock tour): 마지막 "그의" 말풍선 메뉴 열기/닫기.
  const itemsRef = useRef(chat.items);
  itemsRef.current = chat.items;
  useEffect(() => {
    if (!env.mockTour) return;
    return onTour((e) => {
      if (e === "menuOpen") setMenuItem([...itemsRef.current].reverse().find((m) => m.sender !== "user") ?? null);
      else if (e === "menuClose") setMenuItem(null);
    });
  }, []);

  useEffect(() => {
    const lastServer = [...chat.items].reverse().find((m) => !m.local);
    if (lastServer) setLastSeen(lastServer.id);
  }, [chat.items]);

  const jump = useCallback(
    (id: string) => {
      const i = data.findIndex((m) => m.id === id);
      if (i >= 0) listRef.current?.scrollToIndex({ index: i, viewPosition: 0.5, animated: true });
    },
    [data],
  );

  const render = ({ item, index }: { item: ChatItem; index: number }) => {
    const newer = index > 0 ? data[index - 1] : undefined;
    const older = data[index + 1];
    const groupEnd = !newer || newer.sender !== item.sender || clock(newer.at) !== clock(item.at);
    const pill = !older || !sameDay(older.at, item.at);
    return (
      <View>
        {pill ? (
          <View style={{ alignSelf: "center", backgroundColor: c.chatPill, borderRadius: 12, paddingHorizontal: space[3], paddingVertical: 3, marginVertical: space[3] }}>
            <AppText variant="meta" tone="ink">
              {dayLabel(item.at)}
            </AppText>
          </View>
        ) : null}
        <Bubble item={item} groupEnd={groupEnd} onLongPress={setMenuItem} onRetry={chat.retry} onOpenPhoto={(mediaId) => router.push({ pathname: "/photo", params: { mediaId } })} onJumpQuote={jump} />
      </View>
    );
  };

  const iconBtn = (name: "chevron-back" | "search" | "ellipsis-horizontal", label: string, onPress?: () => void) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={{ width: 40, height: 44, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={name} size={name === "chevron-back" ? 28 : 22} color={c.ink} />
    </Pressable>
  );

  const activity = chat.activity || me?.character.activity || "";

  return (
    <View style={{ flex: 1, backgroundColor: c.chat }}>
      <View style={{ backgroundColor: c.surface, paddingTop: insets.top, borderBottomWidth: 1, borderBottomColor: c.line }}>
        <View style={{ height: HEADER_H, flexDirection: "row", alignItems: "center", paddingHorizontal: space[1] }}>
          {iconBtn("chevron-back", s.common.back, () => router.back())}
          <Pressable accessibilityRole="button" accessibilityLabel={s.room.openProfile} onPress={() => router.navigate("/him")} style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: space[2] }}>
            <Avatar initial={me?.character.initial ?? s.charInitial} size={36} />
            <View style={{ flex: 1 }}>
              <AppText variant="headline" bold numberOfLines={1}>
                {me?.character.name ?? s.charShort}
              </AppText>
              {activity ? (
                <AppText variant="meta" tone="inkSub" numberOfLines={1}>
                  {activity}
                </AppText>
              ) : null}
            </View>
          </Pressable>
          {iconBtn("search", s.room.search)}
          {iconBtn("ellipsis-horizontal", s.room.menu)}
        </View>
      </View>

      {chat.offline ? (
        <View accessibilityLiveRegion="polite" style={{ backgroundColor: c.notice, borderBottomWidth: 1, borderBottomColor: c.noticeLine, paddingVertical: space[2], paddingHorizontal: space[4] }}>
          <AppText variant="footnote" tone="onNotice">
            {s.room.offline}
          </AppText>
        </View>
      ) : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={insets.top + HEADER_H}>
        {chat.loaded && chat.items.length === 0 ? (
          <View style={{ flex: 1, justifyContent: "center", padding: space[5] }}>
            <NoticeBox title={s.room.emptyTitle}>{s.room.emptyBody}</NoticeBox>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            inverted
            data={data}
            keyExtractor={(m) => m.id}
            renderItem={render}
            ListHeaderComponent={chat.typing ? <TypingDots /> : undefined}
            contentContainerStyle={{ paddingVertical: space[2] }}
            keyboardDismissMode="interactive"
            keyboardShouldPersistTaps="handled"
            onScrollToIndexFailed={() => {}}
            style={{ flex: 1 }}
          />
        )}
        {copied ? (
          <View pointerEvents="none" style={{ position: "absolute", bottom: 80, alignSelf: "center", backgroundColor: c.ink, borderRadius: radius.field, paddingHorizontal: space[3], paddingVertical: space[2] }}>
            <AppText variant="footnote" tone="bg">
              {s.menu.copied}
            </AppText>
          </View>
        ) : null}
        <Composer replyTo={replyTo} onCancelReply={() => setReplyTo(null)} onSend={(text) => { chat.send(text, replyTo); setReplyTo(null); }} />
      </KeyboardAvoidingView>

      <MessageMenu
        item={menuItem}
        onClose={() => setMenuItem(null)}
        onReact={chat.react}
        onReply={setReplyTo}
        onCopy={(m) => {
          void Clipboard.setStringAsync(m.text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1400);
        }}
      />
    </View>
  );
}
