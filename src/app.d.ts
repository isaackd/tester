// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
import type { Session } from "better-auth";
import type { Logger } from "pino";
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			session: Session;
			user: import("better-auth").User;
			logger: Logger;
			requestId: string;
		}
		// interface PageData {}
		interface PageState {
			quoteFlow?: {
				source: "upload";
				modelId: string;
				uploadedAt: number;
			};
		}
		// interface Platform {}
	}
}

declare module "@better-auth/core/db" {
	interface User {
		waveCustomerId: string | null;
		isAdmin: boolean;
	}
}

export {};
