import { useEffect, useState } from "react";
import { Image, Pressable, View, type ImageSourcePropType } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { clock } from "@/lib/time";
import { s } from "@/strings.ja";
import { useApp } from "@/state/AppProvider";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import type { ChatItem } from "./useChat";

const PHOTO_W = 220;
const PHOTO_H = 275; // 4:5

interface Props {
  item: ChatItem;
  /** 같은 묶음(같은 보낸 사람·같은 분)의 마지막. 시각과 꼬리 모서리는 여기에만 */
  groupEnd: boolean;
  onLongPress: (item: ChatItem) => void;
  onRetry: (id: string) => void;
  onOpenPhoto: (mediaId: string) => void;
  onJumpQuote: (id: string) => void;
}

function Photo({ mediaId, onPress }: { mediaId: string; onPress: () => void }) {
  const { api } = useApp();
  const c = useColors();
  const [src, setSrc] = useState<ImageSourcePropType | null>(null);
  useEffect(() => {
    let live = true;
    void api.mediaSource(mediaId).then((m) => {
      if (live && m) setSrc({ uri: m.uri, headers: m.headers });
    });
    return () => {
      live = false;
    };
  }, [api, mediaId]);
  return (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={s.room.photoAlt} onPress={onPress} style={{ width: PHOTO_W, height: PHOTO_H, borderRadius: radius.card, overflow: "hidden", backgroundColor: c.surface2, alignItems: "center", justifyContent: "center" }}>
      {src ? <Image source={src} style={{ width: PHOTO_W, height: PHOTO_H }} resizeMode="cover" /> : <Ionicons name="image-outline" size={32} color={c.inkSub} />}
    </Pressable>
  );
}

export function Bubble({ item, groupEnd, onLongPress, onRetry, onOpenPhoto, onJumpQuote }: Props) {
  const c = useColors();
  const mine = item.sender === "user";
  const bg = mine ? c.bubbleMe : c.bubbleHim;
  const fg = mine ? "onBubbleMe" : "onBubbleHim";
  const failed = item.local === "failed";
  const tail = groupEnd ? (mine ? { borderBottomRightRadius: radius.tail } : { borderBottomLeftRadius: radius.tail }) : null;
  const reactions = [item.reactions.user, item.reactions.char].filter((e): e is string => !!e);

  const time = (
    <View style={{ justifyContent: "flex-end", alignItems: mine ? "flex-end" : "flex-start", paddingBottom: 2, minWidth: 44 }}>
      {mine && item.local === "sending" ? (
        <AppText variant="meta" tone="inkSub">
          {s.room.sending}
        </AppText>
      ) : (
        <>
          {mine && item.status === "read" ? (
            <AppText variant="meta" tone="inkSub">
              {s.room.read}
            </AppText>
          ) : null}
          {groupEnd && !failed ? (
            <AppText variant="meta" tone="inkSub">
              {clock(item.at)}
            </AppText>
          ) : null}
        </>
      )}
    </View>
  );

  const body = (
    <View style={{ maxWidth: "75%" }}>
      <Pressable
        accessibilityLabel={item.mediaId ? s.room.photoAlt : item.text}
        onLongPress={() => onLongPress(item)}
        delayLongPress={300}
        style={[item.mediaId ? { backgroundColor: "transparent" } : { backgroundColor: bg, paddingHorizontal: space[3], paddingVertical: 9 }, { borderRadius: radius.bubble, opacity: item.local === "sending" ? 0.7 : 1 }, tail]}
      >
        {item.replyTo ? (
          <Pressable accessibilityLabel={s.room.jumpToQuote} onPress={() => onJumpQuote(item.replyTo!.id)} style={{ borderLeftWidth: 3, borderLeftColor: c.accent, paddingLeft: space[2], marginBottom: space[1], gap: 1 }}>
            <AppText variant="meta" tone={fg} bold>
              {item.replyTo.sender === "user" ? s.room.you : s.charShort}
            </AppText>
            <AppText variant="footnote" tone={fg} numberOfLines={2} style={{ opacity: 0.8 }}>
              {item.replyTo.mediaId && !item.replyTo.text ? s.room.quotePhoto : item.replyTo.text}
            </AppText>
          </Pressable>
        ) : null}
        {item.mediaId ? <Photo mediaId={item.mediaId} onPress={() => onOpenPhoto(item.mediaId!)} /> : null}
        {item.text ? (
          <AppText variant="bubble" tone={fg}>
            {item.text}
          </AppText>
        ) : null}
      </Pressable>
      {reactions.length ? (
        <View style={{ flexDirection: "row", alignSelf: mine ? "flex-end" : "flex-start", marginTop: -8, marginHorizontal: space[2], gap: 2, backgroundColor: c.surface, borderRadius: 12, borderWidth: 1, borderColor: c.line, paddingHorizontal: 6, paddingVertical: 1 }}>
          {reactions.map((e) => (
            <AppText key={e} variant="footnote" accessibilityLabel={s.room.reactionBy(e)}>
              {e}
            </AppText>
          ))}
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={{ marginBottom: groupEnd ? space[2] : 2 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: mine ? "flex-end" : "flex-start", paddingHorizontal: space[4], gap: 6 }}>
        {mine ? (
          <>
            {time}
            {body}
          </>
        ) : (
          <>
            {body}
            {time}
          </>
        )}
      </View>
      {failed ? (
        <Pressable accessibilityRole="button" onPress={() => onRetry(item.id)} style={{ alignSelf: "flex-end", flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: space[4], paddingTop: 4 }}>
          <Ionicons name="alert-circle" size={14} color={c.danger} />
          <AppText variant="footnote" tone="danger">
            {s.room.failed}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}
