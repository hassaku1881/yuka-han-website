import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BASE_URL } from "@/lib/constants";
import { getPublishedJobsEn, getJob } from "@/lib/airwork";
import { RecruitDetail } from "@/components/RecruitViews";

type Props = { params: Promise<{ locale: string; id: string }> };

export const dynamicParams = true;
export const revalidate = 3600;

export async function generateStaticParams() {
  return (await getPublishedJobsEn()).map((j) => ({ locale: "en", id: j.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const job = await getJob(id);
  if (!job?.en) return {};
  const ja = `${BASE_URL}/recruit/${job.id}`;
  return {
    title: `${job.en.title} (${job.en.area}) | Careers | Yuka-Han & Co.`,
    description: job.en.summary,
    alternates: {
      canonical: `${BASE_URL}/en/recruit/${job.id}`,
      languages: { ja, en: `${BASE_URL}/en/recruit/${job.id}`, "x-default": ja },
    },
  };
}

export default async function LocaleRecruitDetailPage({ params }: Props) {
  const { locale, id } = await params;
  if (locale !== "en") notFound();
  const job = await getJob(id);
  if (!job?.en) notFound();
  return <RecruitDetail job={job} locale="en" />;
}
