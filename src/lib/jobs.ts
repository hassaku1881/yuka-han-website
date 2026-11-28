// 採用情報：表示用の型・分類・英訳
// 募集要項そのものはAirワークから自動で取り込む（scripts/sync-airwork.mjs → src/lib/airwork.ts）。
// ここで持つのは、Airワークに無い「職種の分類・エリア表示・英訳・補足」だけ。
// 英訳と補足は、reviewedHash（訳したときの日本語の内容）がAirワークの今の内容と一致するときだけ表示される。
// Airワーク側を直すと英訳は自動で非表示になり、毎日のチェックで通知が届く（/api/cron/recruit-check）。

export type JobCategory = "part" | "employee" | "contract" | "registered";

export type Occupation = "facility" | "cleaning" | "support" | "sales" | "other";

export const OCCUPATION_LABELS: Record<Occupation, string> = {
  facility: "施設管理",
  cleaning: "清掃",
  support: "カスタマーサポート",
  sales: "営業",
  other: "その他",
};

export const OCCUPATION_LABELS_EN: Record<Occupation, string> = {
  facility: "Facility Management",
  cleaning: "Cleaning",
  support: "Customer Support",
  sales: "Sales",
  other: "Other",
};

export const JOB_CATEGORY_LABELS: Record<JobCategory, string> = {
  part: "パート・アルバイト",
  employee: "正社員・契約社員",
  contract: "業務委託",
  registered: "登録スタッフ",
};

export const JOB_CATEGORY_LABELS_EN: Record<JobCategory, string> = {
  part: "Part-time",
  employee: "Full-time / Contract employee",
  contract: "Freelance / Contract",
  registered: "Registered Staff",
};

export type JobContent = {
  title: string;
  area: string;
  wage: string;
  summary: string;
  facts: { label: string; value: string }[];
  sections: { heading: string; text: string }[];
  note?: string;
};

export type Job = JobContent & {
  id: string; // AirワークのID
  occupation: Occupation;
  category: JobCategory;
  applyUrl: string;
  termsUrl?: string;
  employmentType: "PART_TIME" | "FULL_TIME" | "CONTRACTOR";
  datePosted: string; // Airワークの掲載日
  updatedAt: string; // Airワークの内容が変わり、サイトに取り込んだ日
  remote?: boolean;
  locality?: string;
  streetAddress?: string;
  hourlyWage?: number;
  sourceHash: string; // 日本語の募集内容のハッシュ
  en?: JobContent;
  enStale?: boolean; // 英訳はあるが、日本語の内容が変わったため非表示
};

export type RecruitLocale = "ja" | "en";

export type JobOverride = {
  occupation?: Occupation;
  category?: JobCategory;
  area?: string;
  termsUrl?: string;
  legacySlug?: string; // 以前のURL（/recruit/xxx）。next.config でリダイレクト
  extraSections?: JobContent["sections"];
  en?: JobContent;
  reviewedHash?: string;
};

function registeredEn(a: { areaEn: string; areaDetailEn: string; patrolEn?: string; patrolCardEn?: string }): JobContent {
  return {
    title: `On-call Property Support Staff (${a.areaEn})`,
    area: a.areaEn,
    wage: `${a.patrolCardEn ? a.patrolCardEn + " / " : ""}Call-out ¥5,500 / Tasks from ¥2,200 (tax incl., guide)`,
    summary: `Spot work in your free time at vacation rentals near you — ${a.patrolEn ? "covering patrols, " : ""}call-outs and light tasks. You decide whether to take each job.`,
    facts: [
      {
        label: "Arrangement",
        value:
          "Registration-based (registering does not create any contract)\nWe offer each job by LINE, and jobs you accept are done as freelance work\nYou can choose every time whether to take a job",
      },
      { label: "Area", value: `Our properties in ${a.areaDetailEn}` },
      {
        label: "Work",
        value: `${a.patrolEn ? "Patrols (covering for staff on days off)\n" : ""}Call-outs (on-site response to guest calls)\nLight tasks (restocking supplies, replacing light bulbs and batteries, being present for contractors, etc.)`,
      },
      {
        label: "Pay (tax incl., guide)",
        value: `${a.patrolEn ? a.patrolEn + "\n" : ""}Regular task (up to 60 min): ¥2,200\n  Over 60 min: +¥1,100 per 30 min\nEmergency call-out (up to 60 min): ¥5,500\n  Over 60 min: +¥1,100 per 30 min\n\n* We show the amount for each job, and you take it only if you agree`,
      },
      { label: "Transport", value: "Not paid as a rule\nSuits people who can get around the area by bicycle or on foot" },
      { label: "Payment", value: "Closed at month-end, paid by bank transfer by the end of the following month" },
      {
        label: "Requirements",
        value:
          "No experience needed\nJapanese language ability is not required\nYou can take and send photos and fill in forms on a smartphone\nYou can use LINE\nEnglish or Chinese is welcome",
      },
      { label: "Selection", value: "Document screening → interview" },
    ],
    sections: [
      {
        heading: "Job description",
        text: `Spot work at our vacation rentals in ${a.areaDetailEn}, when our staff cannot cover everything.\n\n${a.patrolEn ? "[Patrols]\n・Covering the patrol on days our staff member is off\n・Checking the properties and reporting with smartphone photos\n\n" : ""}[Call-outs]\n・On-site response to guest calls (key trouble, equipment problems, noise, etc.)\n\n[Light tasks]\n・Restocking supplies, replacing light bulbs and batteries\n・Being present for contractors, etc.\n\nWe send each job by LINE with the date, place, task and amount. You decide each time whether to take it.`,
      },
      {
        heading: "Registering",
        text: "If you pass the selection, you register your contact details, ID and bank account on our registration form.\nInternational students can take jobs within the limits of their permission to work (28 hours a week in total, including other part-time jobs).",
      },
    ],
    note: "You will be taken to our application form on Airwork (in Japanese). If you pass the selection, we will send you our registration form (ID, bank account, etc.).",
  };
}

/** 2026-11 以降の書式（巡回は当日中なら時間自由・駆け付け登録あり・書類選考のみ）の登録スタッフ */
function registeredEnV2(a: { areaEn: string; areaDetailEn: string; focusEn?: string; patrolExampleEn?: string }): JobContent {
  return {
    title: `Patrol & Call-out Staff, registration-based (${a.areaEn})`,
    area: a.areaEn,
    wage: "Patrol from ¥550 / Call-out ¥5,500 / Tasks ¥2,200 (tax incl., guide)",
    summary:
      "Patrols you can do at any time on the day, call-outs and light tasks at our accommodations. You decide whether to take each job.",
    facts: [
      {
        label: "Arrangement",
        value:
          "Freelance work, one job at a time (registration-based)\nWe offer each job by LINE, and you choose every time whether to take it\nNo fixed hours. Patrols can be done at any time on the day",
      },
      { label: "Area", value: `Our accommodations in ${a.areaDetailEn}` },
      {
        label: "Pay (tax incl., guide)",
        value: `Patrol (one property, about 10 min): ¥550 per round\nPatrol (several properties in an area): set per area${a.patrolExampleEn ?? ""}\nRegular task (light work, up to 60 min): ¥2,200\nEmergency call-out (up to 60 min): ¥5,500\nOver 60 min: +¥1,100 per 30 min\nEmergency responder registration: ¥11,000 on signing + ¥11,000 per year\n* We show the amount for each patrol, call-out or task, and you take it only if you agree`,
      },
      {
        label: "Contract",
        value: "Each job is a separate freelance contract, so there is no renewal\nEmergency responder registration is renewed every year",
      },
      { label: "Transport", value: "Not paid as a rule\nSuits people who can get around the area by bicycle or on foot" },
      { label: "Payment", value: "Closed at month-end, paid by bank transfer by the end of the following month" },
      {
        label: "Requirements",
        value:
          "You can take and send photos and fill in forms on a smartphone\nYou can use LINE\nNo experience needed. Japanese language ability is not required. English or Chinese is welcome",
      },
      {
        label: "Selection",
        value:
          "Document screening only\nPlease send a résumé with a photo and your address. If you have another job, include where you work and your working days and hours\nIf you pass, we will send you our registration form (ID, bank account, etc.)\nWe may call you to explain the work if needed",
      },
    ],
    sections: [
      {
        heading: "Job description",
        text: `Work at our accommodations in ${a.areaDetailEn}.\n\n[Patrols]\n・Regular or one-off patrols, depending on the property or area\n・Any time is fine as long as you do it that day\n・Check the property and report with smartphone photos\n\n[Call-outs]\n・On-site response to guest calls (key trouble, equipment problems, noise, etc.)\n\n[Light tasks]\n・Restocking supplies, replacing light bulbs and batteries, being present for contractors, etc.\n\n[Emergency responder registration]\n・Licensed accommodations must name someone who can rush to the property in an emergency\n・If your home is within about a 10-minute walk (1 km in a straight line) of a property, we may ask you to register as its emergency responder${a.focusEn ? `\n・We are especially looking for emergency responders around ${a.focusEn}` : ""}\n・If you register, we sign a one-year freelance contract\n\n[How jobs work]\nAfter you register, we send each job by LINE with the date, place, task and amount. You decide each time whether to take it. Each job you accept is a separate freelance job.`,
      },
      {
        heading: "For international students",
        text: "You can take jobs within the limits of your permission to work (28 hours a week in total, including other part-time jobs).",
      },
    ],
    note: "You will be taken to our application form on Airwork (in Japanese). After you apply, we will ask you to send your résumé.",
  };
}

/** キーはAirワークの求人ID */
export const JOB_OVERRIDES: Record<string, JobOverride> = {
  "13222355": { occupation: "facility", category: "part", area: "葛飾エリア", legacySlug: "katsushika-facility" },
  "13222419": {
    occupation: "facility",
    category: "part",
    area: "新宿エリア（新宿三丁目駅 徒歩3分）",
    legacySlug: "shinjuku-facility",
    reviewedHash: "a4e8cd27e016",
    extraSections: [
      {
        heading: "やさしい にほんご",
        text: "■ １しゅうかんに １かい：見まわり（ながくても １５分）\n・げんかんと ゴミおきばを 見ます\n・きょうようぶを かんたんに そうじします\n・ゆうびんぶつを かくにんして とります\n・スマホで しゃしんを とって、ほうこくします\n　→ はやいときは ２ふんで おわります\n　→ みじかくても 手当は へりません\n\n■ おきゅうりょう\n・見まわり手当　１かげつ ６，０００円\n・時給　１，３００円（見まわり いがいの さぎょう）\n・こうつうひは 出ません\n\n■ 留学生の みなさんへ\nこのしごとは、１しゅうかんに １５ふんだけです。\n「しかくがい かつどう」の ２８じかんのうち、\nつかうのは １％より すくないです。\nほかの アルバイトと いっしょに できます。\n（ざいりゅうカードの「資格外活動許可」が ひつようです）\n\n■ おうぼ\nこの ページの「応募フォームへ進む」から おうぼ して ください。\nおうぼの あとで、しゃしんを はった りれきしょを おくって いただきます。",
      },
    ],
    en: {
      title: "Property Check & Maintenance Staff",
      area: "Shinjuku (3 min walk from Shinjuku-sanchome Sta.)",
      wage: "¥6,000/month patrol allowance + ¥1,300/hour for other tasks",
      summary:
        "One check a week, 15 minutes at most, for ¥6,000 a month. International students can take this job while using almost none of their 28-hour weekly work limit.",
      facts: [
        { label: "Employment", value: "Part-time" },
        { label: "Contract period", value: "3 months (may be renewed — renewal is the norm / no cap on renewals)" },
        { label: "Probation period", value: "None" },
        { label: "Location", value: "5-11-2 Shinjuku, Shinjuku-ku, Tokyo (3 min walk from Shinjuku-sanchome Station)" },
        {
          label: "Pay",
          value:
            "Patrol allowance: ¥6,000/month (one weekly check, up to 15 min)\nOther tasks: ¥1,300 per hour (paid by the minute)\nEmergency call-out: ¥3,000 per visit + hourly pay (late-night premium applies)",
        },
        { label: "Hours", value: "One check a week (up to 15 min)\nThe day and time are agreed between 9:00 and 20:00\nOther tasks are requested as needed" },
        { label: "Days off", value: "Any day other than your check day" },
        { label: "Breaks / overtime", value: "No breaks / No overtime" },
        { label: "Insurance", value: "Workers' accident compensation insurance (employment insurance, health insurance and employees' pension do not apply)" },
        { label: "Commuting allowance", value: "Not provided. This job suits people who can walk or cycle to the site." },
        { label: "Smoking", value: "No smoking indoors" },
        { label: "Scope of changes", value: "No change to duties or workplace (no transfers)" },
        { label: "Bonus / raises", value: "No bonus / Raises available" },
        {
          label: "Requirements",
          value:
            "No requirements for age, education, experience, or qualifications\nJapanese language ability is not required\nYou need to be able to take and send photos with a smartphone",
        },
        { label: "Selection", value: "Document screening (résumé with a photo) → interview (online OK)\nWe will email you the result within 7 days of the interview" },
        { label: "Openings", value: "1" },
      ],
      sections: [
        {
          heading: "Job description",
          text: "Check on and look after our vacation rental units in an apartment building, a 3-minute walk from Shinjuku-sanchome Station. The units are on floors 1–3 and you will use the stairs.\n\n[Weekly check — once a week, 15 minutes at most]\n・Check the entrance and the garbage area\n・Light cleaning of shared areas and collecting the mail\n・Take photos with your smartphone and send a completion report\nIt takes 15 minutes at most, and often just a few. Your allowance stays the same even when it is quick.\n\n[Other tasks — occasional, hourly pay]\n・Cleaning inside guest rooms, weeding\n・Buying and restocking supplies, replacing light bulbs and batteries\n・Being present for construction work or equipment inspections\nTasks other than the weekly check are paid at ¥1,300 per hour, calculated by the minute.\n\n[Emergency call-outs]\nWe may ask you to go to the site when there is trouble. You receive ¥3,000 per visit plus hourly pay, with a late-night premium. If you are not available, another staff member will handle it.",
        },
        {
          heading: "For international students",
          text: "The weekly check takes about 15 minutes — less than 1% of the 28 hours a week you are allowed to work. You can easily combine it with another part-time job. You need permission to engage in activities outside your status of residence (shown on the back of your residence card).",
        },
      ],
      note: "You will be taken to our application form on Airwork (in Japanese). After you apply, we will ask you to send a résumé with a photo (English or Japanese).",
    },
  },
  "9932023": { occupation: "support", category: "contract", legacySlug: "customer-support" },
  "13222538": {
    occupation: "facility",
    category: "registered",
    area: "葛飾区・京成線エリア",
    legacySlug: "oncall-keisei",
    reviewedHash: "5340055ae359",
    en: registeredEn({
      areaEn: "Katsushika – Keisei Line area",
      areaDetailEn: "the Keisei Line area of Katsushika (Horikiri-shobuen, Ohanajaya, Aoto, Yotsugi, Keisei-Tateishi)",
      patrolEn: "Patrol (about 75 min): ¥3,300 per round",
      patrolCardEn: "Patrol ¥3,300",
    }),
  },
  "13222616": {
    occupation: "facility",
    category: "registered",
    area: "葛飾区・新小岩エリア",
    legacySlug: "oncall-shinkoiwa",
    reviewedHash: "3a131e6c8d21",
    en: registeredEnV2({ areaEn: "Katsushika – Shin-Koiwa area", areaDetailEn: "the Shin-Koiwa area of Katsushika" }),
  },
  "13222648": {
    occupation: "facility",
    category: "registered",
    area: "新宿エリア",
    legacySlug: "oncall-shinjuku",
    reviewedHash: "9967cbc57b79",
    en: registeredEn({ areaEn: "Shinjuku area", areaDetailEn: "the Shinjuku area" }),
  },
  "13222681": {
    occupation: "facility",
    category: "registered",
    area: "江戸川区・一之江/瑞江エリア",
    legacySlug: "oncall-ichinoe",
    reviewedHash: "75536c3edbc4",
    en: registeredEn({ areaEn: "Edogawa – Ichinoe / Mizue area", areaDetailEn: "the Ichinoe / Mizue area of Edogawa" }),
  },
  "13666449": {
    occupation: "facility",
    category: "registered",
    area: "葛飾区・堀切エリア",
    reviewedHash: "65aaa5fc985c",
    en: registeredEnV2({
      areaEn: "Katsushika – Horikiri area",
      areaDetailEn: "the Horikiri 2-chome area of Katsushika",
      focusEn: "Horikiri 2-chome",
    }),
  },
  "14394972": {
    occupation: "facility",
    category: "registered",
    area: "葛飾区・亀有エリア",
    reviewedHash: "a933fc0f56a2",
    en: registeredEnV2({
      areaEn: "Katsushika – Kameari area",
      areaDetailEn: "the Kameari 5-chome area of Katsushika",
      focusEn: "Kameari 5-chome",
    }),
  },
  "14394965": {
    occupation: "facility",
    category: "registered",
    area: "葛飾区・柴又エリア",
    reviewedHash: "126d47922ad4",
    en: registeredEnV2({
      areaEn: "Katsushika – Shibamata area",
      areaDetailEn: "the Shibamata 3-chome area of Katsushika",
      focusEn: "Shibamata 3-chome",
    }),
  },
  "14394953": {
    occupation: "facility",
    category: "registered",
    area: "葛飾区",
    reviewedHash: "ec780e6e6a85",
    en: registeredEnV2({
      areaEn: "Katsushika",
      areaDetailEn: "Katsushika",
      patrolExampleEn: " (e.g. Keisei Line area: about 75 min, ¥3,300 per round)",
    }),
  },
  "14241075": { occupation: "cleaning", category: "contract", area: "葛飾区" },
};

/** 英語版を持つ求人ID（ヘッダーの言語切替用） */
export const EN_JOB_IDS = Object.entries(JOB_OVERRIDES)
  .filter(([, o]) => o.en)
  .map(([id]) => id);

/** 以前のURL → AirワークID */
export const LEGACY_JOB_SLUGS = Object.fromEntries(
  Object.entries(JOB_OVERRIDES)
    .filter(([, o]) => o.legacySlug)
    .map(([id, o]) => [o.legacySlug!, id])
);

/** 表示言語に応じた本文を返す（英語版が無ければ null） */
export function jobContent(job: Job, locale: RecruitLocale): JobContent | null {
  if (locale === "en") return job.en ?? null;
  return job;
}
