// Airワークの公開求人ページ（arwrk.net）から求人を取り込む。
// 募集要項の正はAirワーク。サイト側では表示用の分類・英訳だけを jobs.ts で持つ。
import { createHash } from "node:crypto";
import { cache } from "react";
import {
  JOB_OVERRIDES,
  type Job,
  type JobCategory,
  type JobContent,
  type Occupation,
} from "@/lib/jobs";

export const AIRWORK_SITE = "https://arwrk.net/recruit/hmgi14si0uenqxf";
export const AIRWORK_REVALIDATE = 3600;

type Text = string | null | undefined;

type RecruitData = {
  id: number;
  store: { name: Text; access: Text; workAddress: Text };
  jobOverViewSection: { publishedAt: Text; title: Text; salary: Text };
  aboutJobSection: { jobCategoryMediumName: Text; jobDescription: Text };
  demandPersonalSection: { qualifications: Text };
  salarySection: { salaryDetail: Text };
  workHoursSection: { workHoursDetail: Text };
  holidaysSection: { holidaysDetail: Text };
  treatmentSection: { treatmentDetail: Text };
  workingEnvironmentSection: { workingEnvironment: Text };
  trialDetail: Text;
  afterEntrySection: { numberOfRecruits: Text; selectionProcess: Text };
  isFullRemote: boolean;
};

async function fetchNextData(url: string) {
  const res = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; yuka-han.com recruit sync)" },
    next: { revalidate: AIRWORK_REVALIDATE },
  });
  if (!res.ok) throw new Error(`Airwork ${res.status}: ${url}`);
  const html = await res.text();
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error(`Airwork: __NEXT_DATA__ not found: ${url}`);
  return JSON.parse(m[1]).props.pageProps;
}

/** 前後の空白を除き、3行以上の空行を詰め、直前と同じ行の繰り返しを消す */
function clean(s: Text): string {
  if (!s) return "";
  const out = s.replace(/\r/g, "").split("\n").map((l) => l.replace(/\s+$/, ""));
  // Airワークは保険欄を「【社会保険】\n雇用保険\n【社会保険】\n雇用保険」と二重に出すことがある
  for (let i = 0; i + 3 < out.length; i++) {
    if (out[i] && out[i] === out[i + 2] && out[i + 1] === out[i + 3]) {
      out.splice(i + 2, 2);
      i--;
    }
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

const stripPrefix = (s: string, prefix: RegExp) => s.replace(prefix, "").trim();

function parseTitle(raw: string) {
  const m = raw.match(/^【([^】]+)】\s*(.*)$/);
  const employment = m ? m[1] : "";
  const rest = m ? m[2] : raw;
  const [title, ...catchParts] = rest.split("／");
  return { employment, title: title.trim(), catchphrase: catchParts.join("／").trim() };
}

function guessCategory(employment: string, description: string): JobCategory {
  if (/アルバイト|パート/.test(employment)) return "part";
  if (/正社員|契約社員/.test(employment)) return "employee";
  if (/登録制/.test(description)) return "registered";
  return "contract";
}

function guessOccupation(category: string): Occupation {
  if (/清掃|クリーニング/.test(category)) return "cleaning";
  if (/チャット|コールセンター|カスタマー|コンシェルジュ/.test(category)) return "support";
  if (/施設管理|保全|設備/.test(category)) return "facility";
  if (/営業/.test(category)) return "sales";
  return "other";
}

function summarize(catchphrase: string, description: string) {
  if (catchphrase) return catchphrase;
  const sentences = description.replace(/\n+/g, "").match(/[^。]+。/g) ?? [description];
  let s = "";
  for (const x of sentences) {
    if ((s + x).length > 110 && s) break;
    s += x;
  }
  return s;
}

const toIsoDate = (d: Text) => (d ? d.replace(/\//g, "-") : new Date().toISOString().slice(0, 10));

/** 日本語の募集内容のハッシュ。英訳がどの内容を元にしたかの照合に使う */
export function contentHash(c: Pick<JobContent, "title" | "wage" | "facts" | "sections">) {
  return createHash("sha256").update(JSON.stringify([c.title, c.wage, c.facts, c.sections])).digest("hex").slice(0, 12);
}

function toJob(r: RecruitData, fetchedAt: string): Job {
  const id = String(r.id);
  const o = JOB_OVERRIDES[id] ?? {};
  const { employment, title, catchphrase } = parseTitle(r.jobOverViewSection.title ?? "");
  const description = clean(
    (r.aboutJobSection.jobDescription ?? "").replace(/^(雇用形態|職種)：.*\n/gm, "")
  );
  const workAddress = clean(r.store.workAddress);
  const locality = workAddress.match(/東京都(\S+?[区市町村])/)?.[1];
  const access = clean(r.store.access);
  const remote = r.isFullRemote;

  const salary = clean(r.salarySection.salaryDetail)
    .split("\n")
    .filter((l) => !l.startsWith("基本給："))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");

  const facts: Job["facts"] = [
    { label: "雇用形態", value: employment },
    { label: "給与・報酬", value: salary },
    { label: "勤務地", value: remote ? "フルリモート" : [workAddress, access].filter(Boolean).join("\n") },
    { label: "勤務時間・契約期間", value: clean(r.workHoursSection.workHoursDetail) },
    { label: "休日", value: clean(r.holidaysSection.holidaysDetail) },
    { label: "加入保険・待遇", value: clean(r.treatmentSection.treatmentDetail) },
    { label: "受動喫煙対策", value: clean(r.workingEnvironmentSection.workingEnvironment) },
    { label: "試用期間", value: stripPrefix(clean(r.trialDetail), /^試用・研修期間：/) },
    { label: "応募資格", value: clean(r.demandPersonalSection.qualifications) },
    { label: "選考", value: clean(r.afterEntrySection.selectionProcess) },
    { label: "募集人数", value: clean(r.afterEntrySection.numberOfRecruits) },
  ].filter((f) => f.value && f.value !== "【社会保険】");

  const base = {
    title,
    wage: clean(r.jobOverViewSection.salary),
    facts,
    sections: [{ heading: "仕事内容", text: description }],
  };
  const hash = contentHash(base);
  const reviewed = o.reviewedHash === hash;

  const category = o.category ?? guessCategory(employment, description);
  const hourly = clean(r.jobOverViewSection.salary).match(/^時給\s*([\d,]+)円$/);

  return {
    ...base,
    id,
    sourceHash: hash,
    occupation: o.occupation ?? guessOccupation(r.aboutJobSection.jobCategoryMediumName ?? ""),
    category,
    area: o.area ?? (remote ? "フルリモート" : [locality, access.split("\n")[0]].filter(Boolean).join("・")),
    summary: summarize(catchphrase, description),
    // 補足の本文と英訳は、元にした日本語の内容から変わっていないときだけ出す
    sections: reviewed && o.extraSections ? [...base.sections, ...o.extraSections] : base.sections,
    en: reviewed ? o.en : undefined,
    enStale: !!o.en && !reviewed,
    termsUrl: o.termsUrl,
    applyUrl: `${AIRWORK_SITE}/${id}/`,
    employmentType: category === "part" ? "PART_TIME" : category === "employee" ? "FULL_TIME" : "CONTRACTOR",
    datePosted: toIsoDate(r.jobOverViewSection.publishedAt),
    updatedAt: fetchedAt,
    remote,
    locality,
    streetAddress: workAddress.split("\n").pop()?.replace(/^東京都\S+?[区市町村]/, "") || undefined,
    hourlyWage: hourly ? Number(hourly[1].replace(/,/g, "")) : undefined,
  };
}

/** Airワークに掲載中の求人（掲載順）。取得に失敗したら例外を投げ、前回のページを出し続ける */
export const getAirworkJobs = cache(async (): Promise<Job[]> => {
  const fetchedAt = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
  const top = await fetchNextData(`${AIRWORK_SITE}/`);
  const items: { jobOffer: { id: number }[] }[] = top.topData.recruit.items;
  const ids = [...new Set(items.flatMap((it) => it.jobOffer.map((j) => String(j.id))))];
  const jobs = await Promise.all(
    ids.map(async (id) => toJob((await fetchNextData(`${AIRWORK_SITE}/${id}/`)).recruitData, fetchedAt))
  );
  return jobs;
});

export async function getPublishedJobs() {
  return getAirworkJobs();
}

export async function getPublishedJobsEn() {
  return (await getAirworkJobs()).filter((j) => j.en);
}

export async function getJob(id: string) {
  return (await getAirworkJobs()).find((j) => j.id === id);
}
