import { defineConfig } from "@playwright/test";
import { API, SUPABASE } from "./tests/mock-api";

// Tests run against a production build with fake service URLs; every request
// to them is answered by tests/mock-api.ts. No real project is touched.
export default defineConfig({
  testDir: "tests",
  // components.spec.ts needs `npm run dev`; run it on its own.
  testMatch: "portals.spec.ts",
  workers: 1,
  use: { channel: "msedge", baseURL: "http://127.0.0.1:3100" },
  webServer: {
    command: "npm run build && npx next start -p 3100",
    url: "http://127.0.0.1:3100/founder/login",
    timeout: 240000,
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_SUPABASE_URL: SUPABASE,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
      NEXT_PUBLIC_API_URL: API,
      NEXT_DIST_DIR: ".next-test",
    },
  },
});
