import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // La vista del chat se lee del disco: sin esto no viaja con la función.
  outputFileTracingIncludes: {
    "/api/mcp": ["./src/generated/mcp/clock.html"],
  },
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
