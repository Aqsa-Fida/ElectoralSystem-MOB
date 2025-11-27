/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./App.{js,jsx,ts,tsx}",
    "./app/**/*.{js,jsx,ts,tsx}",
    "./screens/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
     colors: {
        // --- Core Brand Colors (Dark Blue, Teal) ---
        primaryDark: '#0A1833',    // Dark Navy for headers, primary backgrounds
        primaryTeal: '#007BA7',    // Slightly lighter Teal for gradients
        accentBlue: '#00A6C9',     // Bright Teal for buttons, links, accents
        lightTeal: '#007C94',      // Deeper Teal for gradients

        // --- Background Gradients ---
        bgLightBlue: '#c2e9fb',    // Very light blue for soft background
        bgMidBlue: '#a1c4fd',      // Mid-tone blue for soft background

        // --- Text Colors ---
        textDark: '#333333',       // Dark text for titles, important info
        textMedium: '#666666',     // Medium gray for general text
        textLight: '#999999',      // Light gray for placeholders, secondary info
        textWhite: '#FFFFFF',      // White for contrast on dark backgrounds
        textFaded: '#C6E5FF',      // Faded blue for subtle text on dark gradients
        textInfo: '#DCEBE6',       // Light green-blue for introductory text

        // --- Input & Border Colors ---
        inputBg: '#F9F9F9',        // Very light background for input fields
        inputBorder: '#E0E0E0',    // Light border for input fields
        errorRed: '#EF4444',       // Standard red for error messages
      },
      boxShadow: {
        'xl': '0 10px 20px rgba(0, 0, 0, 0.2)', // Custom shadow for cards
      }
    },
  },
  plugins: [],
};
