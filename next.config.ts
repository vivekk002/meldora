import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/index.html",
        destination: "/",
        permanent: true,
      },
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.meldora.site" }],
        destination: "https://meldora.site/:path*",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
