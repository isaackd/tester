import { EventEmitter } from "node:events";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

const { spawnMock } = vi.hoisted(() => ({
	spawnMock: vi.fn(),
}));

vi.mock("node:child_process", () => ({
	spawn: spawnMock,
}));

import { runPrusaSlicer } from "../../src/lib/server/slicer/runPrusaSlicer";

function createSuccessfulChildProcess() {
	const child = new EventEmitter() as EventEmitter & {
		stdout: EventEmitter;
		stderr: EventEmitter;
		kill: ReturnType<typeof vi.fn>;
		killed: boolean;
	};

	child.stdout = new EventEmitter();
	child.stderr = new EventEmitter();
	child.kill = vi.fn(() => {
		child.killed = true;
		return true;
	});
	child.killed = false;

	queueMicrotask(() => {
		child.stdout.emit("data", "");
		child.stderr.emit("data", "");
		child.emit("close", 0, null);
	});

	return child;
}

describe("runPrusaSlicer config loading", () => {
	afterEach(() => {
		delete process.env.PRUSA_SLICER_CONFIG_PATH;
		spawnMock.mockReset();
	});

	it("uses PRUSA_SLICER_CONFIG_PATH when provided", async () => {
		process.env.PRUSA_SLICER_CONFIG_PATH = "/etc/protomass/printer.ini";
		spawnMock.mockReturnValue(createSuccessfulChildProcess());

		await runPrusaSlicer("/tmp/input.stl", "/tmp/output.gcode");

		expect(spawnMock).toHaveBeenCalledTimes(1);
		const [, args] = spawnMock.mock.calls[0] as [string, string[]];
		expect(args).toContain("--load");
		expect(args).toContain("/etc/protomass/printer.ini");
	});

	it("falls back to the checked-in printer profile when env is absent", async () => {
		spawnMock.mockReturnValue(createSuccessfulChildProcess());

		await runPrusaSlicer("/tmp/input.stl", "/tmp/output.gcode");

		expect(spawnMock).toHaveBeenCalledTimes(1);
		const [, args] = spawnMock.mock.calls[0] as [string, string[]];
		expect(args).toContain("--load");
		expect(args).toContain(path.resolve(process.cwd(), "ops/printer.ini"));
	});
});
