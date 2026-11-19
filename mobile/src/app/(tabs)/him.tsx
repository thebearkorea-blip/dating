import { useEffect, useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Him } from "@/api/types";
import { useApp } from "@/state/AppProvider";
import { s } from "@/strings.ja";
import { radius, space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "@/ui/AppText";
import { Avatar } from "@/ui/Avatar";
import { NoticeBox } from "@/ui/NoticeBox";

export default function HimProfile() {
  const c = useColors();
  const { api } = useApp();
  const [him, setHim] = useState<Him | null>(null);
  useEffect(() => {
    api.getHim().then(setHim).catch(() => {});
  }, [api]);

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ alignItems: "center", padding: space[5], gap: space[4] }}>
        <Avatar initial={him?.initial ?? s.charInitial} size={112} />
        <View style={{ alignItems: "center", gap: space[1] }}>
          <AppText variant="largeTitle" bold accessibilityRole="header">
            {s.charName}
          </AppText>
          <AppText tone="inkSub">{s.him.meta}</AppText>
          <View style={{ marginTop: space[2], borderRadius: 10, borderWidth: 1, borderColor: c.line, paddingHorizontal: space[2], paddingVertical: 1 }}>
            <AppText variant="meta" tone="inkSub">
              {s.him.aiTag}
            </AppText>
          </View>
        </View>
        {him?.tagline ? (
          <AppText mincho tone="inkSub" style={{ textAlign: "center" }}>
            {him.tagline}
          </AppText>
        ) : null}
        {him?.debutLine ? (
          <View style={{ alignSelf: "stretch", backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: space[4] }}>
            <AppText variant="headline" bold>
              {him.debutLine}
            </AppText>
          </View>
        ) : null}
        {him?.activity ? (
          <View style={{ alignSelf: "stretch", backgroundColor: c.surface, borderRadius: radius.card, borderWidth: 1, borderColor: c.line, padding: space[4], gap: space[1] }}>
            <AppText variant="footnote" tone="inkSub">
              {s.him.today}
            </AppText>
            <AppText>{him.activity}</AppText>
          </View>
        ) : null}
        <NoticeBox title={him?.aboutTitle ?? s.him.about} style={{ alignSelf: "stretch" }}>
          {him?.aboutBody ?? s.him.aboutBody}
        </NoticeBox>
      </ScrollView>
    </SafeAreaView>
  );
}
