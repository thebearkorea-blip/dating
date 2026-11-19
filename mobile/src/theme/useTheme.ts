import { useColorScheme } from "react-native";
import { dark, light, type Colors } from "./tokens";

/** 시스템 라이트·다크 설정을 따른다. */
export function useColors(): Colors {
  return useColorScheme() === "dark" ? dark : light;
}
