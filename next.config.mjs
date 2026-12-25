export default {
  async rewrites() {
    return [
      { source: "/login", destination: "/" },
      { source: "/admin", destination: "/" },
    ];
  },
  allowedDevOrigins: process.env.CODEX_PREVIEW_HOST
    ? [process.env.CODEX_PREVIEW_HOST]
    : [],
  outputFileTracingIncludes: { "/api": ["./schema.sql", "./demo.sql"] },
  serverExternalPackages: ["@electric-sql/pglite", "postgres"],
  devIndicators: false,
};
