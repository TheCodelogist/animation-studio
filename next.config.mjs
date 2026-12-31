export default {
  serverExternalPackages: ["playwright", "playwright-core"],
  devIndicators: false,
  // proxy.ts makes Next keep each request in memory, 10 MB by default. The biggest upload is 6 images of 15 MB, a third more as text
  experimental: { proxyClientMaxBodySize: "130mb" },
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};
