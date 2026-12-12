/** @type {import('@stryker-mutator/api/core').StrykerOptions} */
const config = {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  mutate: [
    "src/data.ts",
    "src/city-view/civicRadar.ts",
    "src/compare/compare.ts",
    "src/game/cityGame.ts",
    "src/url-state/urlState.ts",
    "src/cartogram/cartogramLens.ts",
    "src/br/brData.ts",
    "src/br/stateView.ts",
    "src/city-view/eleicoesSection.ts",
    "!src/**/*.test.ts",
  ],
  vitest: {
    configFile: "vitest.config.ts",
    related: true,
  },
  reporters: ["clear-text", "progress", "html", "json"],
  htmlReporter: { fileName: "reports/mutation/index.html" },
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  thresholds: { high: 80, low: 60, break: null },
  timeoutMS: 10000,
  timeoutFactor: 2,
  dryRunTimeoutMinutes: 5,
  concurrency: 4,
  disableTypeChecks: true,
  incremental: false,
  tempDirName: ".stryker-tmp",
  cleanTempDir: "always",
};

export default config;
