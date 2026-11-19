import { useEffect, useState } from "react";
import { Image, Pressable, View, type ImageSourcePropType } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useApp } from "@/state/AppProvider";
import { s } from "@/strings.ja";

/** 사진 전체 화면. 배경은 항상 어둡게. */
export default function Photo() {
  const { mediaId } = useLocalSearchParams<{ mediaId: string }>();
  const { api } = useApp();
  const [src, setSrc] = useState<ImageSourcePropType | null>(null);
  useEffect(() => {
    let live = true;
    if (mediaId)
      void api.mediaSource(mediaId).then((m) => {
        if (live && m) setSrc({ uri: m.uri, headers: m.headers });
      });
    return () => {
      live = false;
    };
  }, [api, mediaId]);
  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      {src ? <Image source={src} accessibilityLabel={s.room.photoAlt} resizeMode="contain" style={{ flex: 1 }} /> : <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}><Ionicons name="image-outline" size={64} color="#8a847d" /></View>}
      <SafeAreaView edges={["top"]} style={{ position: "absolute", top: 0, left: 0, right: 0, alignItems: "flex-end" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.photo.close} onPress={() => router.back()} hitSlop={8} style={{ width: 44, height: 44, margin: 8, borderRadius: 22, backgroundColor: "rgba(0,0,0,.5)", alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="close" size={26} color="#ffffff" />
        </Pressable>
      </SafeAreaView>
    </View>
  );
}
