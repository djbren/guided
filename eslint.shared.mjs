import js from "@eslint/js";
import ts from "typescript-eslint";
import globals from "globals";
import prettier from "eslint-config-prettier";

/** @type {import("eslint").Linter.RulesRecord} */
export const typedRules = {
  "@typescript-eslint/consistent-type-imports": "error",
  "@typescript-eslint/no-unused-vars": [
    "error",
    { argsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
  ],
};

export default [
  {
    ignores: [
      "**/dist/**",
      "**/coverage/**",
      "**/node_modules/**",
      "playwright-report/**",
      "test-results/**",
      "profiles/**",
    ],
  },
  js.configs.recommended,
  ...ts.configs.strictTypeChecked.map((config) => ({
    ...config,
    files: ["**/*.{ts,tsx}"],
  })),
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ["*.config.ts"],
          defaultProject: "tsconfig.node.json",
        },
      },
    },
    rules: typedRules,
  },
  {
    files: [
      "*.{js,mjs,ts}",
      "scripts/**/*.{js,mjs,ts}",
      "tests/**/*.{js,mjs,ts}",
      "packages/*/tests/**/*.{js,mjs,ts}",
    ],
    languageOptions: { globals: globals.node },
  },
  {
    linterOptions: {
      reportUnusedDisableDirectives: /** @type {const} */ ("error"),
    },
  },
  prettier,
];
