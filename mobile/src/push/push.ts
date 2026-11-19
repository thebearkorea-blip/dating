import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import type { Api } from "@/api/types";

const TOKEN_KEY = "onday.pushToken";
const ASKED_KEY = "onday.pushAsked";

/** 대화방을 보고 있는 동안은 앱이 켜져 있어도 배너를 띄우지 않는다(room.tsx 가 켠다). */
let roomVisible = false;
export const setRoomVisible = (v: boolean) => {
  roomVisible = v;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: !roomVisible, shouldShowList: !roomVisible, shouldPlaySound: false, shouldSetBadge: false }),
});

export type PushPermission = "granted" | "denied" | "undetermined";

export async function getPermission(): Promise<PushPermission> {
  const p = await Notifications.getPermissionsAsync();
  return p.granted ? "granted" : p.canAskAgain ? "undetermined" : "denied";
}

/** 안내 상자를 이미 보였는가(거절·나중에 포함) */
export async function wasAsked(): Promise<boolean> {
  return (await SecureStore.getItemAsync(ASKED_KEY)) === "1";
}
export async function markAsked(): Promise<void> {
  await SecureStore.setItemAsync(ASKED_KEY, "1");
}

/** 권한이 이미 있을 때 토큰을 받아 서버에 등록한다. 실패(시뮬레이터·EAS projectId 없음·네트워크)는 조용히 false. */
export async function registerToken(api: Api): Promise<boolean> {
  try {
    if (!Device.isDevice) return false;
    const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api.putPushToken(data);
    await SecureStore.setItemAsync(TOKEN_KEY, data);
    return true;
  } catch {
    return false;
  }
}

/** OS 권한 요청 → 허용이면 토큰 등록. 허용 여부를 돌려준다. */
export async function requestAndRegister(api: Api): Promise<boolean> {
  const p = await Notifications.requestPermissionsAsync();
  if (!p.granted) return false;
  await registerToken(api);
  return true;
}

/** 로그아웃·계정 삭제 때. 서버 삭제가 실패해도 로컬 토큰은 지운다. */
export async function unregisterToken(api: Api): Promise<void> {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) return;
    await api.deletePushToken(token).catch(() => {});
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch {
    // 무시
  }
}
