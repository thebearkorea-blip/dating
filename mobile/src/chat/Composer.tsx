import { useEffect, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { s } from "@/strings.ja";
import { fonts, space, typography } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import type { ChatItem } from "./useChat";

interface Props {
  replyTo: ChatItem | null;
  onCancelReply: () => void;
  onSend: (text: string) => void;
}

const LINE = typography.bubble.lineHeight;
const MAX_LINES = 5;

/** +·写真·스티커·마이크는 이번에는 모양만(동작 없음). */
export function Composer({ replyTo, onCancelReply, onSend }: Props) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState("");
  const [kb, setKb] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener("keyboardWillShow", () => setKb(true));
    const b = Keyboard.addListener("keyboardWillHide", () => setKb(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);

  const can = text.trim().length > 0;
  const submit = () => {
    if (!can) return;
    onSend(text.trim());
    setText("");
  };
  const stub = (icon: "add" | "image-outline", label: string) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} style={{ width: 36, height: 40, alignItems: "center", justifyContent: "center" }}>
      <Ionicons name={icon} size={26} color={c.inkSub} />
    </Pressable>
  );

  return (
    <View style={{ backgroundColor: c.surface, borderTopWidth: 1, borderTopColor: c.line, paddingBottom: kb ? space[2] : Math.max(insets.bottom, space[2]) }}>
      {replyTo ? (
        <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: space[4], paddingTop: space[2], gap: space[2] }}>
          <View style={{ flex: 1, borderLeftWidth: 3, borderLeftColor: c.accent, paddingLeft: space[2] }}>
            <AppText variant="meta" tone="inkSub" bold>
              {replyTo.sender === "user" ? s.room.replyingToYourself : s.room.replyingTo(s.charShort)}
            </AppText>
            <AppText variant="footnote" tone="inkSub" numberOfLines={1}>
              {replyTo.text || s.room.quotePhoto}
            </AppText>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={s.room.cancelReply} onPress={onCancelReply} hitSlop={8}>
            <Ionicons name="close" size={20} color={c.inkSub} />
          </Pressable>
        </View>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "flex-end", paddingHorizontal: space[2], paddingTop: space[2], gap: 2 }}>
        {stub("add", s.room.plus)}
        {stub("image-outline", s.room.photo)}
        <View style={{ flex: 1, flexDirection: "row", alignItems: "flex-end", backgroundColor: c.bg, borderRadius: 20, borderWidth: 1, borderColor: c.line, paddingLeft: space[3], paddingRight: space[1] }}>
          <TextInput
            value={text}
            onChangeText={setText}
            multiline
            placeholder={s.room.placeholder}
            placeholderTextColor={c.inkSub}
            accessibilityLabel={s.room.placeholder}
            style={{ flex: 1, color: c.ink, fontFamily: fonts.sans, fontSize: typography.bubble.fontSize, lineHeight: LINE, maxHeight: LINE * MAX_LINES + 16, paddingTop: 8, paddingBottom: 8 }}
          />
          <Pressable accessibilityRole="button" accessibilityLabel={s.room.sticker} style={{ width: 36, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Ionicons name="happy-outline" size={22} color={c.inkSub} />
          </Pressable>
        </View>
        {can ? (
          <Pressable accessibilityRole="button" accessibilityLabel={s.room.send} onPress={submit} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.accent, alignItems: "center", justifyContent: "center", marginLeft: 2 }}>
            <Ionicons name="arrow-up" size={22} color={c.onAccent} />
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel={s.room.mic} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", marginLeft: 2 }}>
            <Ionicons name="mic-outline" size={24} color={c.inkSub} />
          </Pressable>
        )}
      </View>
    </View>
  );
}
