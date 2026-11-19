import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { env } from "@/env";

export type SignInProvider = "apple" | "line" | "google";

export interface AuthState {
  isSignedIn: boolean;
  signIn(provider: SignInProvider): Promise<void>;
  signOut(): Promise<void>;
  /** API 클라이언트에 주입하는 토큰 함수 */
  getToken(): Promise<string | null>;
  /** Clerk 키가 없어 mock 로그인으로 동작 중 */
  isMock: boolean;
}

const Ctx = createContext<AuthState | null>(null);

/**
 * Clerk Expo SDK(@clerk/clerk-expo)를 붙일 자리.
 * EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY 가 있으면 여기서 <ClerkProvider> 와 SSO(Apple·LINE·Google)로 바꾼다 —
 * 지금은 키·계정이 없으므로 키 유무와 관계없이 mock 로그인으로 동작한다(isMock 으로 화면이 알 수 있다).
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(false);
  const isMock = env.mock || !env.clerkKey;

  const signIn = useCallback(async () => setSignedIn(true), []);
  const signOut = useCallback(async () => setSignedIn(false), []);
  const getToken = useCallback(async () => (signedIn ? "mock-token" : null), [signedIn]);

  const value = useMemo<AuthState>(() => ({ isSignedIn: signedIn, signIn, signOut, getToken, isMock }), [signedIn, signIn, signOut, getToken, isMock]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("AuthProvider 밖에서 호출됨");
  return v;
}
