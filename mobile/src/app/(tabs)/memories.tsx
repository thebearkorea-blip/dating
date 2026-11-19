import { useCallback, useState } from "react";
import { Alert, FlatList, Pressable, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Memory } from "@/api/types";
import { useApp } from "@/state/AppProvider";
import { s } from "@/strings.ja";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import { NoticeBox } from "@/ui/NoticeBox";

export default function Memories() {
  const c = useColors();
  const { api } = useApp();
  const [items, setItems] = useState<Memory[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      api.getMemories().then(setItems).catch(() => {});
    }, [api]),
  );

  const forget = (m: Memory) =>
    Alert.alert(s.memories.confirmTitle, `${m.fact}\n${s.memories.confirmBody}`, [
      { text: s.common.cancel, style: "cancel" },
      {
        text: s.memories.confirmYes,
        style: "destructive",
        onPress: () => {
          setItems((cur) => cur?.filter((x) => x.id !== m.id) ?? null);
          api.deleteMemory(m.id).catch(() => api.getMemories().then(setItems).catch(() => {}));
        },
      },
    ]);

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={items ?? []}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: space[4], gap: space[2] }}
        ListHeaderComponent={
          <AppText variant="largeTitle" bold accessibilityRole="header" style={{ marginBottom: space[3] }}>
            {s.tab.memories}
          </AppText>
        }
        ListEmptyComponent={items ? <NoticeBox>{s.memories.empty}</NoticeBox> : undefined}
        renderItem={({ item }) => (
          <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: space[4] }}>
            <AppText style={{ flex: 1 }}>{item.fact}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel={`${item.fact}：${s.memories.forget}`} onPress={() => forget(item)} hitSlop={8}>
              <AppText variant="footnote" tone="danger">
                {s.memories.forget}
              </AppText>
            </Pressable>
          </View>
        )}
      />
    </SafeAreaView>
  );
}
