import { describe, expect, it } from "vitest";
import {
	attended,
	canJoin,
	classState,
	formatMinutes,
	isoToLagos,
	lagosToIso,
	lengthMinutes,
} from "./live-class-status";

const at = (iso: string) => new Date(iso).getTime();
const cls = {
	starts_at: "2026-12-01T13:00:00.000Z",
	ends_at: "2026-12-01T15:00:00.000Z",
	cancelled: false,
};

describe("classState", () => {
	it("is upcoming until fifteen minutes before the start", () => {
		expect(classState(cls, at("2026-12-01T12:44:00Z"))).toBe("upcoming");
		expect(classState(cls, at("2026-12-01T12:45:00Z"))).toBe("open");
	});
	it("is live from the start until the end", () => {
		expect(classState(cls, at("2026-12-01T13:00:00Z"))).toBe("live");
		expect(classState(cls, at("2026-12-01T14:59:59Z"))).toBe("live");
		expect(classState(cls, at("2026-12-01T15:00:00Z"))).toBe("ended");
	});
	it("is cancelled whatever the time", () => {
		expect(
			classState({ ...cls, cancelled: true }, at("2026-12-01T13:30:00Z")),
		).toBe("cancelled");
	});
	it("lets students in only while open or live", () => {
		expect(canJoin("open")).toBe(true);
		expect(canJoin("live")).toBe(true);
		expect(canJoin("upcoming")).toBe(false);
		expect(canJoin("ended")).toBe(false);
		expect(canJoin("cancelled")).toBe(false);
	});
});

describe("Lagos times", () => {
	it("reads a typed date and time as WAT", () => {
		expect(lagosToIso("2026-12-01", "14:00")).toBe("2026-12-01T13:00:00.000Z");
		expect(lagosToIso("2026-12-01", "00:30")).toBe("2026-11-30T23:30:00.000Z");
	});
	it("refuses what isn't a date and time", () => {
		expect(lagosToIso("1/12/2026", "14:00")).toBeNull();
		expect(lagosToIso("2026-12-01", "2pm")).toBeNull();
		expect(lagosToIso("2026-13-45", "14:00")).toBeNull();
	});
	it("gives an instant back as the form shows it", () => {
		expect(isoToLagos("2026-11-30T23:30:00.000Z")).toEqual({
			date: "2026-12-01",
			time: "00:30",
		});
	});
});

describe("minutes", () => {
	it("writes a length", () => {
		expect(formatMinutes(45)).toBe("45 min");
		expect(formatMinutes(60)).toBe("1 hr");
		expect(formatMinutes(90)).toBe("1 hr 30 min");
		expect(formatMinutes(120)).toBe("2 hrs");
	});
	it("counts a student present for half the class or more", () => {
		expect(lengthMinutes(cls)).toBe(120);
		expect(attended(60, 120)).toBe(true);
		expect(attended(59, 120)).toBe(false);
		expect(attended(null, 120)).toBe(false);
	});
});
