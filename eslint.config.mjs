import next from "eslint-config-next/core-web-vitals";
const config = [...next, { ignores: ["playwright-report/**", "test-results/**", "coverage/**"] }];

export default config;
