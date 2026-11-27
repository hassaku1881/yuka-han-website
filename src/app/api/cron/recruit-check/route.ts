// 毎朝のAirワーク差分チェック（vercel.json の crons から呼ばれる）
// サイトの求人はAirワークから自動で取り込まれるので、ここでは人の手が要るものだけを知らせる：
//  - Airワークの内容が変わり、英語版を訳し直す必要がある求人（英語版は自動で非表示になっている）
//  - Airワークに新しく載った求人（職種の分類は自動判定なので確認が要る）
//  - Airワークから取り込めなかったとき
import { NextResponse } from "next/server";
import { AIRWORK_SITE, getAirworkJobs } from "@/lib/airwork";
import { JOB_OVERRIDES, JOB_CATEGORY_LABELS, OCCUPATION_LABELS } from "@/lib/jobs";
import { BASE_URL } from "@/lib/constants";

export const dynamic = "force-dynamic";

async function notify(subject: string, lines: string[]) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
    body: JSON.stringify({
      from: "yuka-han.com 採用ページ <contact@yuka-han.com>",
      to: ["contact@yuka-han.com"],
      subject,
      text: [...lines, "", `採用ページ：${BASE_URL}/recruit`, `Airワーク：${AIRWORK_SITE}/`].join("\n"),
    }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let jobs;
  try {
    jobs = await getAirworkJobs();
  } catch (e) {
    await notify("【要確認】採用ページ：Airワークの求人を取り込めませんでした", [
      "Airワークの求人ページを読み込めませんでした。採用ページは前回取り込んだ内容のまま表示されています。",
      "Airワーク側の画面の仕組みが変わった可能性があります。",
      "",
      `エラー：${e instanceof Error ? e.message : String(e)}`,
    ]);
    return NextResponse.json({ ok: false });
  }

  const stale = jobs.filter((j) => j.enStale);
  const added = jobs.filter((j) => !JOB_OVERRIDES[j.id]);
  if (stale.length === 0 && added.length === 0) return NextResponse.json({ ok: true, jobs: jobs.length });

  const lines: string[] = [];
  if (stale.length) {
    lines.push("■ 英語版の訳し直しが必要な求人（Airワークの内容が変わったため、英語版は非表示にしています）");
    for (const j of stale) lines.push(`・[${j.id}] ${j.title}（${j.area}）  ${BASE_URL}/recruit/${j.id}`);
    lines.push("");
  }
  if (added.length) {
    lines.push("■ Airワークに新しく載った求人（採用ページには自動で掲載済み。職種・区分は自動判定なので確認してください）");
    for (const j of added)
      lines.push(
        `・[${j.id}] ${j.title}（${j.area}）／${OCCUPATION_LABELS[j.occupation]}・${JOB_CATEGORY_LABELS[j.category]}  ${BASE_URL}/recruit/${j.id}`
      );
    lines.push("");
  }
  lines.push("対応はサイトの src/lib/jobs.ts（JOB_OVERRIDES）で行います。Claude に「採用ページのチェックメールの件」と伝えてください。");

  await notify(`【要確認】採用ページ：英語版${stale.length}件・新着${added.length}件`, lines);
  return NextResponse.json({ ok: true, stale: stale.map((j) => j.id), added: added.map((j) => j.id) });
}
