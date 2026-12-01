import type { NextConfig } from "next";

const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
let apiHost = "localhost";
let apiPort = "5000";
let apiProtocol: "http" | "https" = "http";

try {
  const parsed = new URL(apiUrl);
  apiHost = parsed.hostname;
  apiPort = parsed.port;
  apiProtocol = parsed.protocol === "https:" ? "https" : "http";
} catch {
  // fallback defaults
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: apiProtocol,
        hostname: apiHost,
        ...(apiPort ? { port: apiPort } : {}),
        pathname: "/uploads/**",
      },
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
};

export default nextConfig;
