/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        cyber: {
          bg: "#0a0f1d",               // Dark background dominan
          card: "rgba(16, 24, 48, 0.65)", // Background card transparan untuk glassmorphism
          border: "rgba(59, 130, 246, 0.2)", // Border tipis warna biru transparan
          neonBlue: "#00f0ff",         // Warna neon utama sistem
          neonGreen: "#39ff14",        // Indikator Liveness Passed / Online
          neonRed: "#ff007f",          // Indikator Spoofing Attack / Offline
          text: "#e2e8f0"
        }
      },
      boxShadow: {
        neon: "0 0 15px rgba(0, 240, 255, 0.3)",
        neonRed: "0 0 15px rgba(255, 0, 127, 0.3)",
      },
      animation: {
        'spin-slow': 'spin 8s linear infinite',
      }
    },
  },
  plugins: [],
}