import { useEffect } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import * as Notifications from "expo-notifications";
import type { Api } from "@/api/types";
import { env } from "@/env";
import { s } from "@/strings";
import { getPermission, markAsked, registerToken, requestAndRegister, wasAsked } from "./push";

/** 대화 목록 첫 진입: 허용 상태면 토큰만 갱신, 한 번도 안 물었으면 안내 상자 → OS 권한 요청. */
export function usePushPrompt(api: Api) {
  useEffect(() => {
    if (env.mock) return; // mock 은 안내 상자가 화면 캡처를 가리므로 건너뛴다
    let live = true;
    (async () => {
      const perm = await getPermission();
      if (!live) return;
      if (perm === "granted") return void (await registerToken(api));
      if (perm !== "undetermined" || (await wasAsked()) || !live) return;
      await markAsked();
      Alert.alert(s.push.title, s.push.body, [
        { text: s.push.later, style: "cancel" },
        { text: s.push.allow, onPress: () => void requestAndRegister(api) },
      ]);
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [api]);
}

/** 알림을 누르면 대화방으로. 대화방이 열릴 수 있는 상태(enabled)일 때만 처리한다. */
export function usePushNavigation(enabled: boolean) {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!enabled || !last || last.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    router.navigate("/room");
    void Notifications.clearLastNotificationResponseAsync();
  }, [enabled, last]);
}
