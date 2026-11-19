import { Modal, Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { s } from "@/strings.ja";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import type { ChatItem } from "./useChat";

export const REACTIONS = ["❤️", "😂", "😮", "😢", "👍", "🥺"] as const;

interface Props {
  item: ChatItem | null;
  onClose: () => void;
  onReact: (id: string, emoji: string | null) => void;
  onReply: (item: ChatItem) => void;
  onCopy: (item: ChatItem) => void;
}

/** 길게 누른 메뉴: リアクション(그의 메시지에만) · 返信 · コピー. */
export function MessageMenu({ item, onClose, onReact, onReply, onCopy }: Props) {
  const c = useColors();
  if (!item) return null;
  const canReact = item.sender !== "user";
  const action = (label: string, icon: "arrow-undo-outline" | "copy-outline", fn: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label} onPress={() => { fn(); onClose(); }} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: space[3], paddingHorizontal: space[4], minHeight: 48, backgroundColor: pressed ? c.surface2 : "transparent" })}>
      <Ionicons name={icon} size={20} color={c.ink} />
      <AppText>{label}</AppText>
    </Pressable>
  );
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} accessibilityViewIsModal>
      <Pressable accessibilityLabel={s.menu.close} onPress={onClose} style={{ flex: 1, backgroundColor: c.scrim, justifyContent: "center", paddingHorizontal: space[5] }}>
        <View accessibilityLabel={s.menu.title} style={{ backgroundColor: c.surface, borderRadius: radius.card, overflow: "hidden" }}>
          {canReact ? (
            <View style={{ padding: space[3], gap: space[2], borderBottomWidth: 1, borderBottomColor: c.line }}>
              <AppText variant="footnote" tone="inkSub">
                {s.menu.react}
              </AppText>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                {REACTIONS.map((e) => {
                  const on = item.reactions.user === e;
                  return (
                    <Pressable key={e} accessibilityRole="button" accessibilityLabel={s.room.reactionBy(e)} onPress={() => { onReact(item.id, on ? null : e); onClose(); }} style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: on ? c.bubbleMe : "transparent" }}>
                      <AppText style={{ fontSize: 24, lineHeight: 30 }}>{e}</AppText>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          {action(s.menu.reply, "arrow-undo-outline", () => onReply(item))}
          {item.text ? action(s.menu.copy, "copy-outline", () => onCopy(item)) : null}
        </View>
      </Pressable>
    </Modal>
  );
}
