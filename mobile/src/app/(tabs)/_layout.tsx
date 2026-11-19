import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { s } from "@/strings.ja";
import { fonts } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";

type IconName = keyof typeof Ionicons.glyphMap;

export default function TabsLayout() {
  const c = useColors();
  const tab = (name: string, title: string, icon: IconName, iconOn: IconName) => (
    <Tabs.Screen
      name={name}
      options={{ title, tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? iconOn : icon} size={size} color={String(color)} />, tabBarAccessibilityLabel: title }}
    />
  );
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.inkSub,
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.line },
        tabBarLabelStyle: { fontFamily: fonts.sans, fontSize: 11 },
        sceneStyle: { backgroundColor: c.bg },
      }}
    >
      {tab("index", s.tab.chat, "chatbubble-outline", "chatbubble")}
      {tab("him", s.tab.him, "person-outline", "person")}
      {tab("memories", s.tab.memories, "albums-outline", "albums")}
      {tab("settings", s.tab.settings, "settings-outline", "settings")}
    </Tabs>
  );
}
