import type { NextConfig } from "next";
import { LEGACY_JOB_SLUGS } from "./src/lib/jobs";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // 求人のURLをAirワークの求人IDに統一（旧URL → 新URL）
      ...Object.entries(LEGACY_JOB_SLUGS).flatMap(([slug, id]) => [
        { source: `/recruit/${slug}`, destination: `/recruit/${id}`, permanent: true },
        { source: `/en/recruit/${slug}`, destination: `/en/recruit/${id}`, permanent: true },
      ]),
      // 旧ランダムID → 新フォーマットID へのリダイレクト
      {
        source: "/articles/y_v8jj93a1",
        destination: "/articles/2026010012",
        permanent: true,
      },
      {
        source: "/articles/qnsjwoza43j6",
        destination: "/articles/2026020013",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
