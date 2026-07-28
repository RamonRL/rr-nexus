import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // @libsql/client carga bindings nativos: hay que dejarlo fuera del bundle del
  // servidor para que Turbopack no intente empaquetarlo.
  serverExternalPackages: ["@libsql/client"],
};

export default nextConfig;
