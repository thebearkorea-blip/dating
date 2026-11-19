import { Pressable, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { space } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "./AppText";

export function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={() => onChange(!checked)} style={{ flexDirection: "row", alignItems: "center", gap: space[3], minHeight: 44 }}>
      <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: checked ? c.accent : c.inkSub, backgroundColor: checked ? c.accent : "transparent", alignItems: "center", justifyContent: "center" }}>
        {checked ? <Ionicons name="checkmark" size={16} color={c.onAccent} /> : null}
      </View>
      <AppText style={{ flex: 1 }}>{label}</AppText>
    </Pressable>
  );
}
