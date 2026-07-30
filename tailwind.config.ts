import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        tajawal: ["Tajawal", "sans-serif"],
        plex: ["'IBM Plex Sans Arabic'", "Tajawal", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
