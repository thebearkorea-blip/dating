import { TextInput, View, type TextInputProps } from "react-native";
import { fonts, radius, space, typography } from "@/theme/tokens";
import { useColors } from "@/theme/useTheme";
import { AppText } from "./AppText";

export function TextField({ label, ...rest }: TextInputProps & { label: string }) {
  const c = useColors();
  return (
    <View style={{ gap: space[1] }}>
      <AppText variant="footnote" tone="inkSub">
        {label}
      </AppText>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={c.inkSub}
        {...rest}
        style={{ minHeight: 48, borderRadius: radius.field, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, color: c.ink, paddingHorizontal: space[3], fontFamily: fonts.sans, fontSize: typography.body.fontSize }}
      />
    </View>
  );
}
