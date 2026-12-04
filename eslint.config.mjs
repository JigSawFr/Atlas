// The site's scripts are classic scripts run by the page (not modules); the tests are Node modules.
import js from "@eslint/js";
import globals from "globals";

export default [
  { ignores: ["node_modules/", "library/", "build/", "data/"] },
  js.configs.recommended,
  // `catch (e) { /* not kept */ }` is how the page treats a storage that refuses; `{ s, n, ...f }` drops keys on purpose; a handler's unused parameters stay for its callers.
  { rules: { "no-unused-vars": ["error", { args: "none", caughtErrors: "none", ignoreRestSiblings: true }] } },
  {
    files: ["site/assets/**/*.js"],
    languageOptions: { sourceType: "script", ecmaVersion: 2023, globals: { ...globals.browser } },
  },
  {
    files: ["site/assets/sw.js"],
    languageOptions: { globals: { ...globals.serviceworker } },
  },
  {
    files: ["tests/js/**/*.mjs", "eslint.config.mjs"],
    languageOptions: { sourceType: "module", ecmaVersion: 2023, globals: { ...globals.node } },
  },
  {
    // Its callbacks run in the page.
    files: ["tests/js/smoke.mjs"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
];
