import { describe, expect, it } from "vitest";
import type { SchedulingData } from "./availability";
import { checkEmployeeAvailability } from "./availability";
import { checkBreakWarnings } from "./breakWarnings";
import { hm } from "./dates";
import { warningMessage } from "../components/calendar/messages";

// 2026-03-02 is a Monday.
const MON = "2026-03-02";

const data: SchedulingData = {
  employees: [
    {
      id: "e1",
      name: "Aino",
      role: "Siivooja",
      phone: "040 XXX 0000",
      workingHours: [{ weekday: 0, startMinutes: hm(7), endMinutes: hm(20) }],
    },
  ],
  customers: [
    {
      id: "munk",
      name: "Munkkiniemi",
      address: "Katu 1",
      phone: "09 XXX 0100",
      email: "a@example.com",
      district: "Munkkiniemi",
    },
    {
      id: "munk2",
      name: "Munkkiniemi 2",
      address: "Katu 2",
      phone: "09 XXX 0100",
      email: "a@example.com",
      district: "Munkkiniemi",
    },
    {
      id: "pasila",
      name: "Pasila",
      address: "Katu 3",
      phone: "09 XXX 0100",
      email: "a@example.com",
      district: "Pasila",
    },
  ],
  appointments: [],
  absences: [],
};

let n = 0;
const appt = (
  customerId: string,
  start: number,
  end: number,
  status: "scheduled" | "cancelled" = "scheduled",
) => ({
  id: `a${n++}`,
  customerId,
  employeeId: "e1",
  date: MON,
  startMinutes: start,
  endMinutes: end,
  service: "s",
  status,
});
const withAppts = (
  ...appointments: ReturnType<typeof appt>[]
): SchedulingData => ({ ...data, appointments });
const prop = (customerId: string, start: number, end: number) => ({
  customerId,
  employeeId: "e1",
  date: MON,
  startMinutes: start,
  endMinutes: end,
});
const codes = (
  d: SchedulingData,
  p: ReturnType<typeof prop>,
  ignore?: string,
) =>
  checkBreakWarnings(d, p, { ignoreAppointmentId: ignore }).map((w) => w.code);

describe("travel boundary", () => {
  const d = withAppts(appt("munk", hm(9), hm(11)));
  it("Munkkiniemi 11:00 -> Pasila 11:30 is available (exactly 30 min)", () =>
    expect(
      checkEmployeeAvailability(d, prop("pasila", hm(11, 30), hm(13))),
    ).toEqual([]));
  it("rejects a 29 min gap", () =>
    expect(
      checkEmployeeAvailability(d, prop("pasila", hm(11, 29), hm(13))).map(
        (r) => r.code,
      ),
    ).toEqual(["insufficient-travel"]));
});

describe("no lunch reminders", () => {
  it("does not warn about midday appointments", () => {
    expect(codes(data, prop("munk", hm(11), hm(12)))).toEqual([]);
    expect(codes(data, prop("munk", hm(10, 30), hm(11, 30)))).toEqual([]);
  });
  it("gives no warnings on a day off", () =>
    expect(
      checkBreakWarnings(data, {
        ...prop("munk", hm(11), hm(12)),
        date: "2026-03-03",
      }),
    ).toEqual([]));
  it("counts from the first appointment, not the shift start", () =>
    expect(codes(data, prop("munk", hm(15), hm(19)))).toEqual([]));
});

describe("continuous work warning", () => {
  it("allows exactly four hours", () =>
    expect(codes(data, prop("munk", hm(7), hm(11)))).toEqual([]));
  it("warns above four hours", () =>
    expect(codes(data, prop("munk", hm(12), hm(16, 1)))).toEqual([
      "long-continuous-work",
    ]));
  it("counts required travel as work", () => {
    // 3h appointment + 30 min travel + 30 min appointment = 4h exactly -> ok; one more minute warns.
    const d = withAppts(appt("munk", hm(12), hm(15)));
    expect(codes(d, prop("pasila", hm(15, 30), hm(16)))).toEqual([]);
    expect(codes(d, prop("pasila", hm(15, 30), hm(16, 1)))).toEqual([
      "long-continuous-work",
    ]);
  });
  it("does not count travel towards the 30 min break", () => {
    // Gap 30 min minus 30 min travel = 0 free minutes, so the chain continues.
    const d = withAppts(appt("munk", hm(12), hm(15)));
    expect(codes(d, prop("pasila", hm(15, 30), hm(16, 30)))).toContain(
      "long-continuous-work",
    );
  });
  it("a gap shorter than 30 free minutes does not reset the counter", () => {
    const d = withAppts(appt("munk", hm(12), hm(15)));
    expect(codes(d, prop("munk2", hm(15, 44), hm(16, 30)))).toContain(
      "long-continuous-work",
    ); // 29 free min
    expect(codes(d, prop("munk2", hm(16, 15), hm(17, 30)))).toEqual([]); // 60 min gap - 15 travel = 45 free
  });
  it("exactly 30 free minutes after travel resets the counter", () => {
    const d = withAppts(appt("munk", hm(12), hm(15)));
    // 15 min travel + 30 min free = 45 min gap.
    expect(codes(d, prop("munk2", hm(15, 45), hm(17)))).toEqual([]);
  });
  it("formats the Finnish reminder with the planned duration", () =>
    expect(
      warningMessage({
        code: "long-continuous-work",
        workMinutes: 270,
        maxMinutes: 240,
        minBreakMinutes: 30,
      }),
    ).toBe(
      "Taukomuistutus: Suunniteltu työjakso on 4 h 30 min ilman riittävää taukoa. Huolehdi vähintään 30 minuutin tauosta.",
    ));
  it("ignores cancelled appointments and the edited appointment itself", () => {
    const cancelled = withAppts(appt("munk", hm(12), hm(15), "cancelled"));
    expect(codes(cancelled, prop("munk", hm(15), hm(17)))).toEqual([]);
    const original = appt("munk", hm(12), hm(15));
    expect(
      codes(withAppts(original), prop("munk", hm(12), hm(15, 30)), original.id),
    ).toEqual([]);
  });
});
