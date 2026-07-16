import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Enables forbidden() / unauthorized(), used by the document page so an
    // unauthorized user gets a real 403 instead of a redirect. Experimental in
    // Next 16, but documented — see ARCHITECTURE.md.
    authInterrupts: true,
  },
};

export default nextConfig;
