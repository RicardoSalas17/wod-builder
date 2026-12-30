import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  // La vista del chat se lee del disco: sin esto no viaja con la función.
  outputFileTracingIncludes: {
    "/api/mcp": ["./src/generated/mcp/clock.html"],
  },
  // El chat muestra el reloj desde otro dominio y ahí también necesita la fuente.
  headers: async () => [
    {
      source: "/fonts/:file*",
      headers: [
        { key: "Access-Control-Allow-Origin", value: "*" },
        { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
      ],
    },
  ],
};

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

export default withNextIntl(nextConfig);
