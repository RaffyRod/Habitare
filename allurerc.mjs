import { defineConfig } from "allure";

/**
 * Allure Report 3 (Awesome) for Habitare e2e attack wave.
 * singleFile avoids Windows EPERM on awesome/ → root flatten rename.
 */
export default defineConfig({
  name: "Habitare · E2E attack",
  output: "./allure-report",
  plugins: {
    awesome: {
      options: {
        singleFile: true,
        reportLanguage: "en",
        theme: "dark",
        reportName: "Habitare · E2E attack",
      },
    },
  },
});
