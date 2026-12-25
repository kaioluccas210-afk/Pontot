import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#172033", muted: "#687386", brand: "#4f46e5", canvas: "#f5f7fb" }, boxShadow: { soft: "0 12px 35px rgba(23,32,51,.07)" } } },
  plugins: []
};
export default config;
