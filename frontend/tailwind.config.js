/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: "#D61F45", dark: "#A3122F", soft: "#FFE3E9", tint: "#FFF1F4" },
        ink: { DEFAULT: "#17131C", soft: "#4A3F4F", muted: "#5E5866", line: "#F1E4DE" },
        cream: "#FFF7F3",
        amber: { DEFAULT: "#FFB020", dark: "#8A5A00" },
        ok: { DEFAULT: "#0B7A44", soft: "#E7F6EE" },
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', "system-ui", "sans-serif"],
        bn: ['"Hind Siliguri"', "sans-serif"],
      },
      borderRadius: { "4xl": "28px" },
      boxShadow: {
        soft: "0 20px 50px rgba(120,40,50,0.10)",
        lift: "0 18px 40px rgba(120,40,50,0.14)",
      },
      keyframes: {
        shimmer: { from: { backgroundPosition: "200% 0" }, to: { backgroundPosition: "-200% 0" } },
      },
      animation: { shimmer: "shimmer 1.1s linear infinite" },
    },
  },
  plugins: [],
};
