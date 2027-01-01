// Keep both production domains on a single canonical origin.
export const site =
  process.env.VERCEL_ENV === "production"
    ? "https://picklog-ai.vercel.app"
    : process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? "https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL
      : "http://localhost:3000";
