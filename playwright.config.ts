import { defineConfig, devices } from "@playwright/test";
import { provisionE2ETestEnvironment } from "./tests/e2e/helpers/testEnvironment";

const e2eEnvironment = provisionE2ETestEnvironment();
const sharedEnv = {
	...process.env,
	...e2eEnvironment.env,
};

export default defineConfig({
	testDir: "./tests/e2e",
	timeout: 180_000,
	expect: {
		timeout: 15_000,
	},
	use: {
		baseURL: "http://127.0.0.1:4173",
		trace: "on-first-retry",
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
	],
	workers: 1,
	webServer: [
		{
			command: "npm run dev -- --host 127.0.0.1 --port 4173",
			url: "http://127.0.0.1:4173",
			env: sharedEnv,
			reuseExistingServer: false,
			timeout: 180_000,
		},
		{
			command: "npm run worker:slicer",
			env: sharedEnv,
			name: "Slicer Worker",
			stdout: "pipe",
			wait: {
				stdout: /slicer_worker\.started/,
			},
			reuseExistingServer: false,
			timeout: 180_000,
			gracefulShutdown: {
				signal: "SIGTERM",
				timeout: 5_000,
			},
		},
	],
});
