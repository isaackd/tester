import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vitest/config";

import Icons from "unplugin-icons/vite";

export default defineConfig({
	plugins: [sveltekit(), Icons({ compiler: "svelte" })],
	test: {
		environment: "node",
		include: ["tests/**/*.test.ts"],
		testTimeout: 300000,
		hookTimeout: 300000,
	},
	server: {
		port: Number(process.env.PORT) || 5173,
	},
	preview: {
		port: Number(process.env.PORT) || 5173,
	},
});
