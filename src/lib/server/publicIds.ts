const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_PUBLIC_ID_INSERT_ATTEMPTS = 5;

function randomCode(length = 6) {
	let code = "";

	for (let i = 0; i < length; i++) {
		code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
	}

	return code;
}

export function generateQuotePublicId() {
	return `Q-${randomCode(6)}`;
}

export function generateOrderPublicId() {
	return `ORD-${randomCode(6)}`;
}

function collectErrorMessages(error: unknown): string[] {
	if (error instanceof Error) {
		const ownMessage = error.message ? [error.message] : [];
		const causeMessages =
			"cause" in error && error.cause != null ? collectErrorMessages(error.cause) : [];
		return [...ownMessage, ...causeMessages];
	}

	return typeof error === "string" ? [error] : [];
}

function isUniqueConstraintError(error: unknown, markers: string[]) {
	return collectErrorMessages(error).some((message) => {
		if (!message.includes("UNIQUE constraint failed")) {
			return false;
		}

		return markers.some((marker) => message.includes(marker));
	});
}

export async function insertWithPublicIdRetry<T>({
	insert,
	generatePublicId,
	collisionMarkers,
	entityName,
}: {
	insert: (publicId: string) => Promise<T>;
	generatePublicId: () => string;
	collisionMarkers: string[];
	entityName: string;
}): Promise<T> {
	for (let attempt = 1; attempt <= MAX_PUBLIC_ID_INSERT_ATTEMPTS; attempt++) {
		try {
			return await insert(generatePublicId());
		} catch (error) {
			if (
				attempt < MAX_PUBLIC_ID_INSERT_ATTEMPTS &&
				isUniqueConstraintError(error, collisionMarkers)
			) {
				continue;
			}

			throw error;
		}
	}

	throw new Error(`Unable to generate a unique public ID for ${entityName}.`);
}
