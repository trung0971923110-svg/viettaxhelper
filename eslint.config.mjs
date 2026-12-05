import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Non-app / temporary / generated directories:
    "scratch/**",
    "scripts/**",
    "data/**",
    "docs/**",
    "public/**",
    "New folder/**",
    ".agents/**",
    ".antigravity/**",
  ]),
  {
    // Dự án chưa bật React Compiler trong next.config.ts:
    // giữ nguyên rules-of-hooks là error, hạ các rule heuristic của React Compiler xuống warn để tránh false-positive trên file lớn & SSR hydration.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      "react-hooks/preserve-manual-memoization": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/refs": "warn",
    },
  },
]);

export default eslintConfig;
