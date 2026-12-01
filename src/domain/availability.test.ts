import { describe, expect, it } from "vitest";
import {
  checkEmployeeAvailability,
  MIN_APPOINTMENT_MINUTES,
  rangesOverlap,
  validateTimeRange,
} from "./availability";
import type {
  AppointmentProposal,
  SchedulingData,
  UnavailableReason,
} from "./availability";
import { hm } from "./dates";

// 2026-03-02 is a Monday, 2026-03-07 a Saturday.
const MON = "2026-03-02";
const SAT = "2026-03-07";

const data: SchedulingData = {
  employees: [
    {
      id: "e1",
      name: "Testi",
      role: "Siivooja",
      phone: "040 XXX 0000",
      workingHours: [{ weekday: 0, startMinutes: hm(8), endMinutes: hm(16) }],
    },
  ],
  customers: [
    {
      id: "c1",
      name: "A",
      address: "Katu 1",
      phone: "09 XXX 0100",
      email: "a@example.com",
      district: "Kallio",
    },
    {
      id: "c1b",
      name: "A2",
      address: "Katu 1",
      phone: "09 XXX 0100",
      email: "a@example.com",
      district: "Kallio",
    },
    {
      id: "c2",
      name: "B",
      address: "Katu 2",
      phone: "09 XXX 0100",
      email: "a@example.com",
      district: "Kallio",
    },
    {
      id: "c3",
      name: "C",
      address: "Katu 3",
      phone: "09 XXX 0100",
      email: "a@example.com",
      district: "Pasila",
    },
  ],
  appointments: [],
  absences: [],
};

const withAppt = (
  customerId: string,
  start: number,
  end: number,
  extra: Partial<SchedulingData> = {},
): SchedulingData => ({
  ...data,
  ...extra,
  appointments: [
    {
      id: "x",
      customerId,
      employeeId: "e1",
      date: MON,
      startMinutes: start,
      endMinutes: end,
      service: "s",
      status: "scheduled",
    },
  ],
});

const prop = (
  customerId: string,
  start: number,
  end: number,
  date = MON,
): AppointmentProposal => ({
  customerId,
  employeeId: "e1",
  date,
  startMinutes: start,
  endMinutes: end,
});

const codes = (r: UnavailableReason[]) => r.map((x) => x.code);

describe("time validation", () => {
  it("accepts a valid range", () =>
    expect(
      validateTimeRange({ startMinutes: hm(9), endMinutes: hm(10) }),
    ).toBeNull());
  it("rejects end before or equal to start", () => {
    expect(
      validateTimeRange({ startMinutes: hm(10), endMinutes: hm(9) })?.code,
    ).toBe("invalid-time-range");
    expect(
      validateTimeRange({ startMinutes: hm(10), endMinutes: hm(10) })?.code,
    ).toBe("invalid-time-range");
  });
  it("enforces the minimum duration exactly at the boundary", () => {
    expect(
      validateTimeRange({ startMinutes: hm(10), endMinutes: hm(10, 15) })?.code,
    ).toBe("too-short");
    expect(
      validateTimeRange({ startMinutes: hm(10), endMinutes: hm(10, 29) })?.code,
    ).toBe("too-short");
    expect(
      validateTimeRange({ startMinutes: hm(10), endMinutes: hm(10, 30) }),
    ).toBeNull();
    expect(
      validateTimeRange({
        startMinutes: hm(10),
        endMinutes: hm(10, MIN_APPOINTMENT_MINUTES + 1),
      }),
    ).toBeNull();
  });
  it("uses half-open intervals", () => {
    expect(
      rangesOverlap(
        { startMinutes: 0, endMinutes: 10 },
        { startMinutes: 10, endMinutes: 20 },
      ),
    ).toBe(false);
    expect(
      rangesOverlap(
        { startMinutes: 0, endMinutes: 11 },
        { startMinutes: 10, endMinutes: 20 },
      ),
    ).toBe(true);
  });
});

describe("checkEmployeeAvailability", () => {
  it("accepts a valid appointment", () =>
    expect(checkEmployeeAvailability(data, prop("c1", hm(9), hm(11)))).toEqual(
      [],
    ));

  it("reports invalid ranges without further checks", () =>
    expect(
      codes(checkEmployeeAvailability(data, prop("c1", hm(11), hm(9)))),
    ).toEqual(["invalid-time-range"]));

  it("reports unknown customer and employee", () => {
    expect(
      codes(checkEmployeeAvailability(data, prop("nope", hm(9), hm(11)))),
    ).toEqual(["unknown-customer"]);
    expect(
      codes(
        checkEmployeeAvailability(data, {
          ...prop("c1", hm(9), hm(11)),
          employeeId: "nope",
        }),
      ),
    ).toEqual(["unknown-employee"]);
  });

  describe("working hours", () => {
    it("allows exact boundaries", () =>
      expect(
        checkEmployeeAvailability(data, prop("c1", hm(8), hm(12))),
      ).toEqual([]));
    it("rejects starting early and ending late", () => {
      expect(
        codes(checkEmployeeAvailability(data, prop("c1", hm(7, 30), hm(9)))),
      ).toEqual(["outside-working-hours"]);
      expect(
        codes(checkEmployeeAvailability(data, prop("c1", hm(15), hm(16, 30)))),
      ).toEqual(["outside-working-hours"]);
    });
    it("rejects a day off", () =>
      expect(
        codes(checkEmployeeAvailability(data, prop("c1", hm(9), hm(11), SAT))),
      ).toEqual(["day-off"]));
  });

  describe("absences", () => {
    const fullDay = {
      id: "a",
      employeeId: "e1",
      startDate: MON,
      endDate: MON,
      category: "sick" as const,
    };
    it("rejects any time on a full-day absence", () =>
      expect(
        codes(
          checkEmployeeAvailability(
            { ...data, absences: [fullDay] },
            prop("c1", hm(9), hm(11)),
          ),
        ),
      ).toEqual(["absence"]));
    it("rejects only the blocked part of a partial-day absence", () => {
      const partial = {
        ...fullDay,
        timeRange: { startMinutes: hm(13), endMinutes: hm(15) },
      };
      const d = { ...data, absences: [partial] };
      expect(checkEmployeeAvailability(d, prop("c1", hm(9), hm(11)))).toEqual(
        [],
      );
      expect(
        checkEmployeeAvailability(d, prop("c1", hm(12, 30), hm(13))),
      ).toEqual([]);
      expect(
        codes(checkEmployeeAvailability(d, prop("c1", hm(14), hm(15, 30)))),
      ).toEqual(["absence"]);
    });
    it("ignores absences on other dates and employees", () => {
      const other = {
        ...fullDay,
        startDate: "2026-03-03",
        endDate: "2026-03-04",
      };
      expect(
        checkEmployeeAvailability(
          { ...data, absences: [other, { ...fullDay, employeeId: "z" }] },
          prop("c1", hm(9), hm(11)),
        ),
      ).toEqual([]);
    });
  });

  describe("overlap", () => {
    it("rejects overlapping appointments", () =>
      expect(
        codes(
          checkEmployeeAvailability(
            withAppt("c1", hm(9), hm(11)),
            prop("c1", hm(10), hm(12)),
          ),
        ),
      ).toEqual(["overlap"]));
    it("allows exact back-to-back at the same location", () =>
      expect(
        checkEmployeeAvailability(
          withAppt("c1", hm(9), hm(10)),
          prop("c1b", hm(10), hm(11)),
        ),
      ).toEqual([]));
    it("ignores cancelled appointments and the ignored id", () => {
      const d = withAppt("c1", hm(9), hm(11));
      const cancelled = {
        ...d,
        appointments: d.appointments.map((a) => ({
          ...a,
          status: "cancelled" as const,
        })),
      };
      expect(
        checkEmployeeAvailability(cancelled, prop("c1", hm(9), hm(11))),
      ).toEqual([]);
      expect(
        checkEmployeeAvailability(d, prop("c1", hm(9), hm(11)), {
          ignoreAppointmentId: "x",
        }),
      ).toEqual([]);
    });
    it("ignores other employees", () => {
      const d = withAppt("c1", hm(9), hm(11));
      d.appointments[0]!.employeeId = "other";
      expect(checkEmployeeAvailability(d, prop("c1", hm(9), hm(11)))).toEqual(
        [],
      );
    });
  });

  describe("travel", () => {
    it("needs no buffer at the same location", () =>
      expect(
        checkEmployeeAvailability(
          withAppt("c1", hm(9), hm(10)),
          prop("c1b", hm(10), hm(11)),
        ),
      ).toEqual([]));
    it("needs 15 min within the same district (exact boundary ok)", () => {
      const d = withAppt("c1", hm(9), hm(10));
      expect(
        checkEmployeeAvailability(d, prop("c2", hm(10, 15), hm(11))),
      ).toEqual([]);
      const r = checkEmployeeAvailability(d, prop("c2", hm(10, 14), hm(11)));
      expect(r).toMatchObject([
        {
          code: "insufficient-travel",
          direction: "before",
          requiredMinutes: 15,
          availableMinutes: 14,
        },
      ]);
    });
    it("needs 30 min between districts (exact boundary ok)", () => {
      const d = withAppt("c1", hm(9), hm(10));
      expect(
        checkEmployeeAvailability(d, prop("c3", hm(10, 30), hm(11))),
      ).toEqual([]);
      expect(
        codes(checkEmployeeAvailability(d, prop("c3", hm(10, 29), hm(11)))),
      ).toEqual(["insufficient-travel"]);
    });
    it("checks travel after the proposed appointment", () => {
      const d = withAppt("c3", hm(11), hm(13, 30));
      expect(
        checkEmployeeAvailability(d, prop("c1", hm(9), hm(10, 30))),
      ).toEqual([]);
      expect(
        checkEmployeeAvailability(d, prop("c1", hm(9), hm(10, 31))),
      ).toMatchObject([{ code: "insufficient-travel", direction: "after" }]);
    });
    it("applies no buffer before the first or after the last appointment", () =>
      expect(checkEmployeeAvailability(data, prop("c3", hm(8), hm(9)))).toEqual(
        [],
      ));
    it("does not count absence time as travel time", () => {
      const absence = {
        id: "a",
        employeeId: "e1",
        startDate: MON,
        endDate: MON,
        timeRange: { startMinutes: hm(10, 15), endMinutes: hm(10, 45) },
        category: "other" as const,
      };
      const d = withAppt("c1", hm(9), hm(10), { absences: [absence] });
      expect(
        checkEmployeeAvailability(d, prop("c2", hm(11), hm(11, 45))),
      ).toEqual([]);
      expect(
        checkEmployeeAvailability(d, prop("c3", hm(11), hm(11, 45))),
      ).toMatchObject([
        {
          code: "insufficient-travel",
          requiredMinutes: 30,
          availableMinutes: 15,
        },
      ]);
    });
  });
});
