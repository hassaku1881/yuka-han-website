#!/usr/bin/env node
// Airワークの掲載中の求人を取り込み、src/data/airwork-snapshot.json を更新する。
// 内容が変わったときだけコミットして push する（push すると Vercel が自動デプロイ）。
//
// Airワークはクラウド（Vercel・GitHub Actions など）からのアクセスを 403 で拒否するため、
// このスクリプトは han の Mac の launchd から1時間ごとに動かす：
//   ~/Library/LaunchAgents/com.yuka-han.recruit-sync.plist
// 動かす場所は、普段の作業フォルダとは別の専用クローン：
//   ~/Library/Application Support/yuka-han-recruit-sync/repo
// 使い方: node scripts/sync-airwork.mjs [--no-push]

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://arwrk.net/recruit/hmgi14si0uenqxf";
const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");
const SNAPSHOT = join(REPO, "src/data/airwork-snapshot.json");
const push = !process.argv.includes("--no-push");

const git = (...args) => execFileSync("git", ["-C", REPO, ...args], { encoding: "utf8" }).trim();

async function nextData(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" } });
  if (!res.ok) throw new Error(`Airwork ${res.status}: ${url}`);
  const m = (await res.text()).match(/<script id="__NEXT_DATA__" type="application\/json"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`__NEXT_DATA__ not found: ${url}`);
  return JSON.parse(m[1]).props.pageProps;
}

// サイトで使う項目だけを残す（src/lib/airwork.ts の RecruitData と対応）
function pick(r) {
  return {
    id: r.id,
    store: { name: r.store?.name, access: r.store?.access, workAddress: r.store?.workAddress },
    jobOverViewSection: {
      publishedAt: r.jobOverViewSection?.publishedAt,
      title: r.jobOverViewSection?.title,
      salary: r.jobOverViewSection?.salary,
    },
    aboutJobSection: {
      jobCategoryMediumName: r.aboutJobSection?.jobCategoryMediumName,
      jobDescription: r.aboutJobSection?.jobDescription,
    },
    demandPersonalSection: { qualifications: r.demandPersonalSection?.qualifications },
    salarySection: { salaryDetail: r.salarySection?.salaryDetail },
    workHoursSection: { workHoursDetail: r.workHoursSection?.workHoursDetail },
    holidaysSection: { holidaysDetail: r.holidaysSection?.holidaysDetail },
    treatmentSection: { treatmentDetail: r.treatmentSection?.treatmentDetail },
    workingEnvironmentSection: { workingEnvironment: r.workingEnvironmentSection?.workingEnvironment },
    trialDetail: r.trialDetail,
    afterEntrySection: {
      numberOfRecruits: r.afterEntrySection?.numberOfRecruits,
      selectionProcess: r.afterEntrySection?.selectionProcess,
    },
    isFullRemote: !!r.isFullRemote,
  };
}

async function main() {
  if (push) {
    git("fetch", "--quiet", "origin", "main");
    git("reset", "--quiet", "--hard", "origin/main");
  }

  const top = await nextData(`${SITE}/`);
  const ids = [...new Set(top.topData.recruit.items.flatMap((it) => it.jobOffer.map((j) => String(j.id))))];
  if (ids.length === 0 && top.topData.recruit.count > 0) throw new Error("求人IDを1件も読み取れませんでした");
  const jobs = [];
  for (const id of ids) jobs.push(pick((await nextData(`${SITE}/${id}/`)).recruitData));

  let prev = null;
  try {
    prev = JSON.parse(readFileSync(SNAPSHOT, "utf8"));
  } catch {}
  if (prev && JSON.stringify(prev.jobs) === JSON.stringify(jobs)) {
    console.log(`変更なし（${jobs.length}件）`);
    return;
  }

  const updatedAt = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  writeFileSync(SNAPSHOT, JSON.stringify({ updatedAt, jobs }, null, 2) + "\n");
  console.log(`更新（${jobs.length}件）`);
  if (!push) return;

  git("add", "src/data/airwork-snapshot.json");
  git("commit", "--quiet", "-m", `採用ページ：Airワークの求人を取り込み（${jobs.length}件）`);
  git("push", "--quiet", "origin", "HEAD:main");
}

main().catch((e) => {
  console.error(e);
  // Mac の通知で知らせる
  try {
    execFileSync("osascript", [
      "-e",
      `display notification "${String(e.message ?? e).replace(/"/g, "'").slice(0, 150)}" with title "採用ページの同期に失敗しました"`,
    ]);
  } catch {}
  process.exit(1);
});
