import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BASE_URL } from "@/lib/constants";
import { getPublishedJobs, getJob } from "@/lib/airwork";
import { RecruitDetail } from "@/components/RecruitViews";

type Props = { params: Promise<{ id: string }> };

// Airワークに新しく載った求人も、初回アクセス時にページを作る
export const dynamicParams = true;
export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getPublishedJobs()).map((j) => ({ id: j.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const job = await getJob(id);
  if (!job) return {};
  const url = `${BASE_URL}/recruit/${job.id}`;
  return {
    title: `${job.title}（${job.area}）| 採用情報 | 株式会社ユカハン`,
    description: job.summary,
    alternates: {
      canonical: url,
      ...(job.en && {
        languages: { ja: url, en: `${BASE_URL}/en/recruit/${job.id}`, "x-default": url },
      }),
    },
  };
}

export default async function RecruitDetailPage({ params }: Props) {
  const { id } = await params;
  const job = await getJob(id);
  if (!job) notFound();
  return <RecruitDetail job={job} locale="ja" />;
}
