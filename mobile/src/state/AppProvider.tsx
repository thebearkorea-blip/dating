import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createHttpApi, type ApiHooks } from "@/api/client";
import { createMockApi } from "@/api/mock";
import { ApiError, type Api, type Me } from "@/api/types";
import { useAuth } from "@/auth/AuthProvider";
import { env } from "@/env";
import { unregisterToken } from "@/push/push";

interface AppState {
  api: Api;
  /** 로그인 뒤 GET me 결과. 아직 없으면 null */
  me: Me | null;
  /** 서버가 underage(403)를 준 상태 */
  underage: boolean;
  /** 서버가 onboarding_required(409)를 줬거나 me.onboarded 가 false */
  needsOnboarding: boolean;
  /** me 불러오기 실패(네트워크 등) */
  loadFailed: boolean;
  refreshMe(): Promise<void>;
  signOut(): Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [me, setMe] = useState<Me | null>(null);
  const [underage, setUnderage] = useState(false);
  const [forcedOnboarding, setForcedOnboarding] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const tokenRef = useRef(auth.getToken);
  tokenRef.current = auth.getToken;
  const signOutRef = useRef(auth.signOut);
  signOutRef.current = auth.signOut;

  const api = useMemo<Api>(() => {
    const hooks: ApiHooks = {
      onUnauthorized: () => void signOutRef.current(),
      onUnderage: () => setUnderage(true),
      onOnboardingRequired: () => setForcedOnboarding(true),
    };
    return env.mock ? createMockApi(hooks) : createHttpApi(env.apiUrl, () => tokenRef.current(), hooks);
  }, []);

  const refreshMe = useCallback(async () => {
    try {
      const m = await api.getMe();
      setMe(m);
      setForcedOnboarding(!m.onboarded);
      setLoadFailed(false);
    } catch (e) {
      if (!(e instanceof ApiError && (e.status === 401 || e.code === "underage"))) setLoadFailed(true);
    }
  }, [api]);

  // 푸시 토큰 삭제(토큰이 유효할 때) → 로그아웃 순서. 삭제 실패는 로그아웃을 막지 않는다.
  const signOut = useCallback(async () => {
    await unregisterToken(api);
    await auth.signOut();
  }, [api, auth]);

  useEffect(() => {
    if (auth.isSignedIn) void refreshMe();
    else {
      setMe(null);
      setUnderage(false);
      setForcedOnboarding(false);
      setLoadFailed(false);
    }
  }, [auth.isSignedIn, refreshMe]);

  const needsOnboarding = forcedOnboarding || (me !== null && !me.onboarded);
  const value = useMemo<AppState>(() => ({ api, me, underage, needsOnboarding, loadFailed, refreshMe, signOut }), [api, me, underage, needsOnboarding, loadFailed, refreshMe, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("AppProvider 밖에서 호출됨");
  return v;
}
