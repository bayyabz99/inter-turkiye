import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const config: NextConfig = {
  experimental: { cpus: 3 },
  outputFileTracingIncludes: { "/*": ["./public/data/**/*.json"] },
};
export default createNextIntlPlugin("./lib/i18n-request.ts")(config);
