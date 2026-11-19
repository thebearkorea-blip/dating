/** Clerk SSO 의 복귀 주소(onday://sso-callback)는 인증 창이 가로챈다. 라우터가 같은 주소를 화면으로 열지 않게 홈으로 돌린다. */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  return path.includes("sso-callback") ? "/" : path;
}
