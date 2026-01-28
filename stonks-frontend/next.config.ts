import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  eslint: { ignoreDuringBuilds: true },
  // Disable StrictMode so client effects (useEffect) don't run twice in dev.
  reactStrictMode: false,
};

export default nextConfig;
