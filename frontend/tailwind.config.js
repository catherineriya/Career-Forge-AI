/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      colors: {
        background: {
          DEFAULT: "var(--background)",
          secondary: "var(--background-secondary)",
        },
        card: {
          DEFAULT: "var(--card)",
          elevated: "var(--card-elevated)",
          foreground: "var(--foreground)",
        },
        popover: {
          DEFAULT: "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        foreground: {
          DEFAULT: "var(--foreground)",
          secondary: "var(--foreground-secondary)",
        },
        muted: {
          DEFAULT: "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        border: "var(--border)",
        input: "var(--input)",
        ring: "var(--ring)",
        primary: {
          DEFAULT: "var(--primary)",
          hover: "var(--primary-hover)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--secondary-foreground)",
          accent: "var(--secondary-accent)",
        },
        accent: {
          DEFAULT: "var(--primary)",
          soft: "var(--accent-soft)",
          foreground: "var(--primary-foreground)",
        },
        success: {
          DEFAULT: "var(--success)",
          soft: "var(--success-soft)",
          foreground: "var(--success-foreground)",
        },
        warning: {
          DEFAULT: "var(--warning)",
          soft: "var(--warning-soft)",
          foreground: "var(--warning-foreground)",
        },
        destructive: {
          DEFAULT: "var(--destructive)",
          soft: "var(--destructive-soft)",
          foreground: "var(--destructive-foreground)",
        },
        // Academic Green and Neutral Palette
        academic: {
          50: "#F4F6F4",
          100: "#EAF0EB",
          200: "#D5E0D7",
          300: "#B4C7B7",
          400: "#84A98C",
          500: "#6B907E",
          600: "#52796F", // Primary light accent
          700: "#3F5E56",
          800: "#314943",
          900: "#26332E", // Primary dark text
          950: "#171B18", // Dark mode background
        },
        // Compatibility aliases mapped to academic green/slate
        teal: {
          50: "#F4F6F4",
          100: "#EAF0EB",
          200: "#D5E0D7",
          300: "#B4C7B7",
          400: "#84A98C",
          500: "#52796F",
          600: "#43645C",
          700: "#354F49",
          800: "#283C37",
          900: "#1D2C28",
          950: "#171B18",
        },
        navy: {
          50: "#F7F8F6",
          100: "#F0F2EF",
          200: "#E4E8E3",
          300: "#D1D8D0",
          400: "#AAB5AC",
          500: "#69756E",
          600: "#52796F",
          700: "#354039",
          800: "#242C26",
          900: "#1E2520",
          950: "#171B18",
        },
        forge: {
          50: "#F4F6F4",
          100: "#EAF0EB",
          200: "#D5E0D7",
          300: "#B4C7B7",
          400: "#84A98C",
          500: "#52796F",
          600: "#43645C",
          700: "#354F49",
          800: "#283C37",
          900: "#1D2C28",
          950: "#171B18",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      boxShadow: {
        subtle: "0 1px 2px 0 rgba(0, 0, 0, 0.04)",
        card: "0 1px 3px 0 rgba(0, 0, 0, 0.04), 0 1px 2px -1px rgba(0, 0, 0, 0.02)",
        elevated: "0 4px 6px -1px rgba(0, 0, 0, 0.06), 0 2px 4px -2px rgba(0, 0, 0, 0.04)",
        modal: "0 12px 24px -4px rgba(0, 0, 0, 0.12)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
}
