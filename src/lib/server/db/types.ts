/* eslint-disable @typescript-eslint/no-unused-vars */
import { db } from ".";

const _userQuery = db.query.user.findFirst();
const _orderWithUserQuery = db.query.orders.findFirst({
	with: {
		user: true,
	},
});

const _verificationQuery = db.query.verification.findFirst();

const _sessionQuery = db.query.session.findFirst();

export type User = Awaited<typeof _userQuery>;
export type OrderWithUser = Awaited<typeof _orderWithUserQuery>;
export type Verification = Awaited<typeof _verificationQuery>;
export type Session = Awaited<typeof _sessionQuery>;
