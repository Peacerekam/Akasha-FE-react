import js from "@eslint/js";
import jsxA11y from "eslint-plugin-jsx-a11y";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

// Roughly the rule set CRA's eslint-config-react-app used to provide
export default tseslint.config(
  { ignores: ["build", "public"] },
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    plugins: { react, "react-hooks": reactHooks, "jsx-a11y": jsxA11y },
    settings: { react: { version: "detect" } },
    rules: {
      eqeqeq: ["warn", "smart"],
      "array-callback-return": "warn",
      "no-useless-concat": "warn",
      "no-template-curly-in-string": "warn",
      "no-self-compare": "warn",
      "no-constant-binary-expression": "warn",

      // in the recommended sets, but CRA never enforced these
      "no-empty": "off",
      "no-var": "off",
      "prefer-const": "off",
      "no-async-promise-executor": "off",
      "no-loss-of-precision": "off",
      "@typescript-eslint/no-empty-object-type": "off",
      "@typescript-eslint/no-explicit-any": "off",
      "@typescript-eslint/ban-ts-comment": "off",

      "@typescript-eslint/no-unused-vars": [
        "warn",
        { args: "none", caughtErrors: "none", ignoreRestSiblings: true },
      ],
      "@typescript-eslint/no-unused-expressions": [
        "error",
        { allowShortCircuit: true, allowTernary: true, allowTaggedTemplates: true },
      ],

      "react-hooks/rules-of-hooks": "error",
      "react/jsx-no-comment-textnodes": "warn",
      "react/jsx-no-duplicate-props": "warn",
      "react/jsx-no-target-blank": "warn",
      "react/no-direct-mutation-state": "warn",
      "react/style-prop-object": "warn",

      "jsx-a11y/alt-text": "warn",
      "jsx-a11y/aria-props": "warn",
      "jsx-a11y/aria-role": ["warn", { ignoreNonDOM: true }],
      "jsx-a11y/heading-has-content": "warn",
      "jsx-a11y/iframe-has-title": "warn",
      "jsx-a11y/img-redundant-alt": "warn",
    },
  },
);
