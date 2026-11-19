import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { ClerkProvider, useAuth as useClerkAuth, useSSO } from "@clerk/expo";
import { useSignInWithApple } from "@clerk/expo/apple";
import { tokenCache } from "@clerk/expo/token-cache";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { env } from "@/env";

export type SignInProvider = "apple" | "line" | "google";

export interface AuthState {
  isSignedIn: boolean;
  /** Clerk 세션 복원이 끝났는가(mock 은 항상 true) */
  isLoaded: boolean;
  /** 사용자가 취소하면 조용히 끝나고, 실패하면 throw 한다 */
  signIn(provider: SignInProvider): Promise<void>;
  signOut(): Promise<void>;
  /** API 클라이언트에 주입하는 토큰 함수 */
  getToken(): Promise<string | null>;
  /** Clerk 키가 없거나 EXPO_PUBLIC_MOCK=1 이라 mock 로그인으로 동작 중 */
  isMock: boolean;
}

const Ctx = createContext<AuthState | null>(null);

/** 키가 있고 mock 이 아니면 Clerk. 빌드 때 값이 박히므로 렌더 사이에 바뀌지 않는다(훅 순서 고정). */
const clerkMode = !env.mock && !!env.clerkKey;

WebBrowser.maybeCompleteAuthSession();

const STRATEGY = { google: "oauth_google", line: "oauth_line" } as const;

function MockAuth({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(env.mockStart !== null);
  const signIn = useCallback(async () => setSignedIn(true), []);
  const signOut = useCallback(async () => setSignedIn(false), []);
  const getToken = useCallback(async () => (signedIn ? "mock-token" : null), [signedIn]);
  const value = useMemo<AuthState>(() => ({ isSignedIn: signedIn, isLoaded: true, signIn, signOut, getToken, isMock: true }), [signedIn, signIn, signOut, getToken]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function ClerkAuth({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, getToken, signOut: clerkSignOut } = useClerkAuth();
  const { startSSOFlow } = useSSO();
  const { startAppleAuthenticationFlow } = useSignInWithApple();

  const signIn = useCallback(
    async (provider: SignInProvider) => {
      if (provider === "apple") {
        try {
          const { createdSessionId, setActive } = await startAppleAuthenticationFlow();
          if (!createdSessionId || !setActive) throw new Error("no session");
          await setActive({ session: createdSessionId });
        } catch (e) {
          if ((e as { code?: string }).code === "ERR_REQUEST_CANCELED") return;
          throw e;
        }
        return;
      }
      // LINE 은 Clerk 대시보드에서 켜야 한다. 꺼져 있으면 여기서 오류가 나고 호출한 화면이 일반 오류 문구로 처리한다.
      const { createdSessionId, setActive, authSessionResult } = await startSSOFlow({ strategy: STRATEGY[provider], redirectUrl: AuthSession.makeRedirectUri({ path: "sso-callback" }) });
      if (!createdSessionId || !setActive) {
        if (authSessionResult && authSessionResult.type !== "success") return; // 취소
        throw new Error("no session");
      }
      await setActive({ session: createdSessionId });
    },
    [startSSOFlow, startAppleAuthenticationFlow],
  );
  const signOut = useCallback(() => clerkSignOut(), [clerkSignOut]);
  const get = useCallback(() => getToken(), [getToken]);

  const value = useMemo<AuthState>(() => ({ isSignedIn: !!isSignedIn, isLoaded, signIn, signOut, getToken: get, isMock: false }), [isSignedIn, isLoaded, signIn, signOut, get]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  if (!clerkMode) return <MockAuth>{children}</MockAuth>;
  return (
    <ClerkProvider publishableKey={env.clerkKey} tokenCache={tokenCache}>
      <ClerkAuth>{children}</ClerkAuth>
    </ClerkProvider>
  );
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("AuthProvider 밖에서 호출됨");
  return v;
}
