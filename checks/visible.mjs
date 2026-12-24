// The checks you can run yourself. We run these and a few more with different data.
import { NotYet, expectError, expectField, expectList, expectStatus, show } from "./harness.mjs";

const visit = (more = {}) => ({ doctorId: 1, patientName: "Asha", startsAt: "2027-01-05T10:00", ...more });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const checks = [
  {
    step: 0, id: "s0.c1", points: 4, text: "/health answers with your name", read: "step 0, part 4",
    async run({ api }) {
      const res = await api("GET", "/health");
      expectStatus(res, 200, "GET /health");
      const name = res.body?.name;
      if (typeof name !== "string" || !name.trim() || name === "your name here") throw new NotYet(`Put your own name in /health. It says ${show(name)} now`);
    }
  },
  {
    step: 1, id: "s1.c1", points: 6, text: "GET /doctors lists the four doctors", read: "step 1, part 2",
    async run({ api }) {
      const res = await api("GET", "/doctors");
      expectList(res, "GET /doctors");
      if (res.body.length !== 4) throw new NotYet(`Expected 4 doctors, got ${res.body.length}`);
      const first = res.body[0];
      if (first?.id !== 1 || first?.name !== "Dr. Meera Iyer" || first?.specialty !== "General") throw new NotYet(`Expected Dr. Meera Iyer first, with id, name and specialty. Got ${show(first)}`);
    }
  },
  {
    step: 2, id: "s2.c1", points: 6, text: "POST /appointments answers 201 with the new visit", read: "step 2, parts 2 and 4",
    async run({ api }) {
      const res = await api("POST", "/appointments", visit());
      expectStatus(res, 201, "Booking a visit");
      const want = { doctorId: 1, patientName: "Asha", startsAt: "2027-01-05T10:00", status: "booked" };
      for (const [key, value] of Object.entries(want)) if (res.body?.[key] !== value) throw new NotYet(`Expected ${key} to be ${show(value)}, got ${show(res.body)}`);
      if (!Number.isInteger(res.body.id)) throw new NotYet(`Expected a number in id, got ${show(res.body.id)}`);
    }
  },
  {
    step: 2, id: "s2.c2", points: 5, text: "The visit is saved in the database", read: "step 2, part 3",
    async run({ api, db }) {
      await api("POST", "/appointments", visit());
      const rows = db.prepare("SELECT * FROM appointments").all();
      if (rows.length !== 1) throw new NotYet(`Booked one visit, but the appointments table has ${rows.length} rows`);
      if (rows[0].patient_name !== "Asha" || rows[0].doctor_id !== 1 || rows[0].starts_at !== "2027-01-05T10:00") throw new NotYet(`The saved row is wrong: ${show(rows[0])}`);
    }
  },
  {
    step: 2, id: "s2.c3", points: 5, text: "Names with a quote mark are saved safely", read: "step 2, part 3",
    async run({ api, db }) {
      for (const [i, patientName] of ["Shaun O'Brien", "x', 1, 'y"].entries()) {
        const startsAt = `2027-01-07T1${i}:00`;
        const res = await api("POST", "/appointments", visit({ patientName, startsAt }));
        expectStatus(res, 201, "Booking a name with a quote mark in it");
        const row = db.prepare("SELECT patient_name FROM appointments WHERE starts_at = ?").get(startsAt);
        if (row?.patient_name !== patientName) throw new NotYet("A name with a quote mark was not saved as it was typed");
      }
    }
  },
  {
    step: 3, id: "s3.c1", points: 4, text: "A missing doctor or patient name is refused with 400", read: "step 3, parts 1 and 2",
    async run({ api }) {
      expectField(await api("POST", "/appointments", visit({ patientName: undefined })), "patientName", "Booking with no patient name");
      expectField(await api("POST", "/appointments", visit({ patientName: "   " })), "patientName", "Booking with only spaces as the name");
      expectField(await api("POST", "/appointments", visit({ doctorId: undefined })), "doctorId", "Booking with no doctor");
    }
  },
  {
    step: 3, id: "s3.c2", points: 4, text: "A time that is not a slot is refused with 400", read: "step 3, part 3",
    async run({ api }) {
      expectField(await api("POST", "/appointments", visit({ startsAt: "tomorrow" })), "startsAt", 'Booking for "tomorrow"');
      expectField(await api("POST", "/appointments", visit({ startsAt: "2027-01-05T10:10" })), "startsAt", "Booking for 10:10");
    }
  },
  {
    step: 3, id: "s3.c3", points: 4, text: "An unknown doctor gives 404", read: "step 3, part 4",
    async run({ api }) {
      expectError(await api("POST", "/appointments", visit({ doctorId: 99 })), 404, "NOT_FOUND", "Booking with doctor 99");
    }
  },
  {
    step: 3, id: "s3.c4", points: 4, text: "Nothing is saved when a booking is refused", read: "step 3, part 5",
    async run({ api, db }) {
      expectStatus(await api("POST", "/appointments", visit({ startsAt: "2027-01-07T09:00" })), 201, "Booking a good visit");
      for (const bad of [{ patientName: "" }, { startsAt: "2027-01-07T14:45" }, { doctorId: 50 }, { doctorId: undefined }]) {
        const res = await api("POST", "/appointments", visit(bad));
        if (res.status < 400) throw new NotYet("A bad booking was accepted");
        if (res.status >= 500) throw new NotYet("A bad booking made your server crash (500) instead of a clear answer");
      }
      const { n } = db.prepare("SELECT COUNT(*) AS n FROM appointments").get();
      if (n !== 1) throw new NotYet(`We sent 1 good and 4 bad bookings, and ${n} were saved`);
    }
  },
  {
    step: 4, id: "s4.c1", points: 6, text: "The list shows one doctor and one date only", read: "step 4, part 2",
    async run({ api }) {
      for (const more of [{}, { patientName: "Ravi", startsAt: "2027-01-05T11:00" }, { patientName: "Other doctor", doctorId: 2 }, { patientName: "Other day", startsAt: "2027-01-06T10:00" }]) {
        expectStatus(await api("POST", "/appointments", visit(more)), 201, "Booking a visit");
      }
      const res = await api("GET", "/appointments?doctorId=1&date=2027-01-05");
      expectList(res, "The day's list");
      const names = res.body.map((v) => v.patientName);
      if (!same(names, ["Asha", "Ravi"])) throw new NotYet(`Doctor 1 has Asha and Ravi on 5 January. Got ${show(names)}`);
      const keys = ["id", "doctorId", "patientName", "startsAt", "status"].filter((key) => res.body[0][key] === undefined);
      if (keys.length) throw new NotYet(`Each visit needs the same names as in step 2. Missing: ${keys.join(", ")}`);
    }
  },
  {
    step: 4, id: "s4.c2", points: 3, text: "A day with no visits gives an empty list", read: "step 4, part 2",
    async run({ api }) {
      const res = await api("GET", "/appointments?doctorId=1&date=2027-01-20");
      expectList(res, "An empty day");
      if (res.body.length) throw new NotYet(`Expected an empty list, got ${show(res.body)}`);
    }
  },
  {
    step: 4, id: "s4.c3", points: 3, text: "A missing doctor or a bad date gives 400", read: "step 4, part 3",
    async run({ api }) {
      expectField(await api("GET", "/appointments?date=2027-01-05"), "doctorId", "Asking without a doctor");
      expectField(await api("GET", "/appointments?doctorId=1"), "date", "Asking without a date");
      expectField(await api("GET", "/appointments?doctorId=1&date=monday"), "date", 'Asking for the date "monday"');
    }
  },
  {
    step: 4, id: "s4.c4", points: 2, text: "Visits are in order of time, however they were booked", read: "step 4, part 2",
    async run({ api }) {
      for (const time of ["15:00", "09:30", "12:00"]) await api("POST", "/appointments", visit({ startsAt: `2027-01-07T${time}` }));
      const res = await api("GET", "/appointments?doctorId=1&date=2027-01-07");
      expectList(res, "The day's list");
      const times = res.body.map((v) => String(v.startsAt).slice(11));
      if (show(times) !== '["09:30","12:00","15:00"]') throw new NotYet(`We booked 15:00, 09:30 and 12:00. Your list should be in order of time, but it is ${show(times)}`);
    }
  },
  {
    step: 5, id: "s5.c2", points: 7, text: "The database itself refuses a double booking", read: "step 5, part 2",
    async run({ db }) {
      const add = db.prepare("INSERT INTO appointments (doctor_id, patient_name, starts_at) VALUES (3, ?, '2027-01-07T14:30')");
      add.run("First");
      try { add.run("Second"); } catch { return; }
      throw new NotYet("We wrote two bookings straight into the database, without your API, and both were saved. Is there a unique index in migrations/002?");
    }
  },
  {
    step: 5, id: "s5.c1", points: 6, text: "The second booking of a slot gets 409", read: "step 5, part 4",
    async run({ api }) {
      expectStatus(await api("POST", "/appointments", visit()), 201, "The first booking");
      expectError(await api("POST", "/appointments", visit({ patientName: "Ravi" })), 409, "SLOT_TAKEN", "The second booking of the same slot");
    }
  },
  {
    step: 5, id: "s5.c3", points: 3, text: "Another doctor or another time can still be booked", read: "step 5, part 3",
    async run({ api }) {
      expectStatus(await api("POST", "/appointments", visit()), 201, "The first booking");
      expectStatus(await api("POST", "/appointments", visit({ doctorId: 2 })), 201, "Same time, another doctor");
      expectStatus(await api("POST", "/appointments", visit({ startsAt: "2027-01-05T10:30" })), 201, "Same doctor, another time");
    }
  },
  {
    step: 6, id: "s6.c1", points: 4, text: "Cancelling answers 200 with status cancelled", read: "step 6, part 1",
    async run({ api, db }) {
      const other = await api("POST", "/appointments", visit({ patientName: "Ravi", startsAt: "2027-01-05T11:00" }));
      const { body } = await api("POST", "/appointments", visit());
      const res = await api("POST", `/appointments/${body?.id}/cancel`);
      expectStatus(res, 200, "Cancelling a visit");
      if (db.prepare("SELECT status FROM appointments WHERE id = ?").get(other.body?.id ?? 0)?.status !== "booked") throw new NotYet("We cancelled Asha, and Ravi's visit was cancelled too");
      if (res.body?.status !== "cancelled" || res.body?.id !== body.id) throw new NotYet(`Expected the visit back with status "cancelled", got ${show(res.body)}`);
      const row = db.prepare("SELECT status FROM appointments WHERE id = ?").get(body.id);
      if (row?.status !== "cancelled") throw new NotYet(`We keep cancelled visits for the records. In the database this one is ${show(row)}`);
    }
  },
  {
    step: 6, id: "s6.c2", points: 4, text: "A cancelled slot can be booked again", read: "step 6, part 3",
    async run({ api }) {
      const { body } = await api("POST", "/appointments", visit());
      expectStatus(await api("POST", `/appointments/${body?.id}/cancel`), 200, "Cancelling a visit");
      expectStatus(await api("POST", "/appointments", visit({ patientName: "Ravi" })), 201, "Booking the slot again after a cancel");
    }
  },
  {
    step: 6, id: "s6.c3", points: 2, text: "Cancelling an unknown visit gives 404", read: "step 6, part 1",
    async run({ api }) {
      expectError(await api("POST", "/appointments/999/cancel"), 404, "NOT_FOUND", "Cancelling visit 999");
    }
  },
  {
    step: 6, id: "s6.c4", points: 2, text: "Cancelled visits are not in the day's list", read: "step 6, part 4",
    async run({ api }) {
      const { body } = await api("POST", "/appointments", visit());
      expectStatus(await api("POST", `/appointments/${body?.id}/cancel`), 200, "Cancelling a visit");
      const res = await api("GET", "/appointments?doctorId=1&date=2027-01-05");
      expectList(res, "The day's list");
      if (res.body.length) throw new NotYet(`The only visit was cancelled, but the list still shows ${show(res.body)}`);
    }
  },
  {
    step: 7, id: "s7.c1", points: 3, text: "An empty day has 16 free slots", read: "step 7, part 2",
    async run({ api }) {
      const res = await api("GET", "/doctors/1/slots?date=2027-01-05");
      expectList(res, "Free slots");
      if (res.body.length !== 16 || res.body[0] !== "2027-01-05T09:00" || res.body[15] !== "2027-01-05T16:30") throw new NotYet(`Expected 16 slots from 2027-01-05T09:00 to 2027-01-05T16:30, got ${res.body.length}: ${show(res.body.slice(0, 3))}`);
    }
  },
  {
    step: 7, id: "s7.c2", points: 4, text: "Booked slots are left out, cancelled ones come back", read: "step 7, part 3",
    async run({ api }) {
      const { body } = await api("POST", "/appointments", visit());
      const free = async () => {
        const res = await api("GET", "/doctors/1/slots?date=2027-01-05");
        expectList(res, "Free slots");
        return res.body;
      };
      const booked = await free();
      if (booked.length !== 15 || booked.includes("2027-01-05T10:00")) throw new NotYet(`10:00 is booked, so 15 slots should be free. Got ${booked.length}`);
      expectStatus(await api("POST", `/appointments/${body?.id}/cancel`), 200, "Cancelling a visit");
      if (!(await free()).includes("2027-01-05T10:00")) throw new NotYet("10:00 was cancelled, so it should be free again");
    }
  },
  {
    step: 7, id: "s7.c3", points: 3, text: "An unknown doctor gives 404, a bad date gives 400", read: "step 7, part 4",
    async run({ api }) {
      expectError(await api("GET", "/doctors/99/slots?date=2027-01-05"), 404, "NOT_FOUND", "Slots of doctor 99");
      expectField(await api("GET", "/doctors/1/slots?date=soon"), "date", 'Slots for the date "soon"');
    }
  }
];
