import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#172033", muted: "#667085", brand: "#5b5bd6", soft: "#f5f6fb" }, boxShadow: { soft: "0 12px 35px rgba(23,32,51,.07)" } } },
  plugins: []
} satisfies Config;