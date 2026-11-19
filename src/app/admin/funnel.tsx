import { campaignRows, funnel } from "@/admin/queries";
import { getDb } from "@/db/client";
import { ImmersionCard } from "./immersion";

const pct = (r: number | null) => (r === null ? "-" : `${(r * 100).toFixed(1)}%`);

export async function FunnelTab() {
  const { steps, extra } = await funnel(getDb());
  const campaigns = await campaignRows(getDb());
  return (
    <div className="flex flex-col gap-4 text-sm">
      <ImmersionCard />
      <table className="w-full text-left">
        <thead>
          <tr>
            <th>단계</th>
            <th>사용자</th>
            <th>직전 대비</th>
            <th>가입 대비</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((s) => (
            <tr key={s.key}>
              <td>{s.label}</td>
              <td>{s.count}</td>
              <td>{pct(s.fromPrev)}</td>
              <td>{pct(s.fromSignup)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[var(--color-ink-soft)]">
        기타: {["invite_link_open", "quota_exhausted", "paywall_shown", "cancel", "breakup", "reconcile"].map((k) => `${k} ${extra[k] ?? 0}`).join(" · ")}
      </p>
      <table className="w-full text-left">
        <caption className="text-left font-semibold">캠페인 (최근 30일)</caption>
        <thead>
          <tr>
            <th>코드</th>
            <th>열림</th>
            <th>가입</th>
            <th>첫 메시지</th>
          </tr>
        </thead>
        <tbody>
          {campaigns.map((c) => (
            <tr key={c.code}>
              <td>{c.code}</td>
              <td>{c.opens}</td>
              <td>{c.signups}</td>
              <td>{c.firstMessages}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
