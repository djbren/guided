import shared, { typedRules } from "./eslint.shared.mjs";
import vue from "eslint-plugin-vue";
import { withVueTs, vueTsConfigs } from "@vue/eslint-config-typescript";
import accessibility from "eslint-plugin-vuejs-accessibility";
import globals from "globals";
import prettier from "eslint-config-prettier";

export default withVueTs(
  ...shared,
  vue.configs["flat/recommended"],
  vueTsConfigs.strictTypeChecked,
  accessibility.configs["flat/recommended"],
  { files: ["**/*.{ts,vue}"], rules: typedRules },
  {
    files: ["**/*.vue", "examples/**/*.ts", "tests/**/*.ts"],
    languageOptions: { globals: globals.browser },
  },
  { files: ["e2e/**/*.ts"], languageOptions: { globals: globals.node } },
  // Core assignment analysis cannot see Vue template reads; unused-variable checks remain enabled.
  { files: ["**/*.vue"], rules: { "no-useless-assignment": "off" } },
  {
    files: ["**/*.vue"],
    rules: {
      "vuejs-accessibility/label-has-for": [
        "error",
        { required: { some: ["nesting", "id"] } },
      ],
    },
  },
  prettier,
);
