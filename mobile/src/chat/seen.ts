/**
 * 대화방에서 마지막으로 본 메시지 id(앱 메모리). 대화 목록의 안 읽은 수 계산용 임시 구현.
 * 서버가 안 읽은 수를 주기 전까지 클라이언트에서 센다(앱 재시작 시 전부 안 읽음으로 돌아감).
 */
let lastSeenId: string | null = null;

export const getLastSeen = () => lastSeenId;
export const setLastSeen = (id: string | null) => {
  if (id) lastSeenId = id;
};
export const resetLastSeen = () => {
  lastSeenId = null;
};
