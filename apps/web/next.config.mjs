/** Static export: no server runtime (PRD 5.1). */
const nextConfig = {
  output: "export",
  transpilePackages: ["@jobwatch/core", "@jobwatch/companies"],
  images: { unoptimized: true },
};
export default nextConfig;
