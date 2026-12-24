// The ready-made booking desk. It only uses YOUR API. You don't need to change this file.
import { times } from "./times.js";

const el = (id) => document.getElementById(id);
const tileNames = ["Set up", "Doctors", "Book", "Bad input", "The day", "No doubles", "Cancel", "Free slots"];
const working = new Set(JSON.parse(localStorage.getItem("tiles") ?? "[]"));
let doctorId = 1;

function light(step, on = true) {
  on ? working.add(step) : working.delete(step);
  localStorage.setItem("tiles", JSON.stringify([...working]));
  drawTiles();
}
function drawTiles() {
  el("tiles").replaceChildren(...tileNames.map((name, step) => {
    const li = document.createElement("li");
    li.className = working.has(step) ? "on" : "";
    const title = document.createElement("b");
    title.textContent = name;
    li.append(title, working.has(step) ? "Working" : `Step ${step}`);
    return li;
  }));
}
async function call(method, url, body) {
  try {
    const res = await fetch(url, { method, headers: body && { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json().catch(() => null) };
  } catch {
    return { status: 0, data: null };
  }
}
function say(text, kind = "") {
  el("message").textContent = text;
  el("message").className = kind;
}

async function loadHealth() {
  const { status, data } = await call("GET", "/health");
  const named = status === 200 && data?.name && data.name !== "your name here";
  el("hello").textContent = status === 0 ? "The server is not running. Start it with: npm run dev"
    : named ? `Built by ${data.name}` : "The server is running. Now put your name in /health.";
  light(0, Boolean(named));
}

async function loadDoctors() {
  const { status, data } = await call("GET", "/doctors");
  const ok = status === 200 && Array.isArray(data);
  light(1, ok);
  el("doctors-wait").hidden = ok;
  if (!ok) return;
  el("doctors").replaceChildren(...data.map((doctor) => {
    const button = document.createElement("button");
    const small = document.createElement("small");
    small.textContent = doctor.specialty;
    button.append(doctor.name, small);
    button.setAttribute("aria-pressed", String(doctor.id === doctorId));
    button.onclick = () => { doctorId = doctor.id; refresh(); };
    return button;
  }));
}

async function loadDay() {
  const date = el("date").value;
  if (!date) return;
  const { status, data } = await call("GET", `/appointments?doctorId=${doctorId}&date=${date}`);
  const ok = status === 200 && Array.isArray(data);
  light(4, ok);
  el("day-wait").hidden = ok;
  el("day").replaceChildren();

  const slots = await call("GET", `/doctors/${doctorId}/slots?date=${date}`);
  const slotsOk = slots.status === 200 && Array.isArray(slots.data);
  light(7, slotsOk);
  const old = el("time").value;
  const free = slotsOk ? slots.data.map((slot) => slot.slice(11)) : times;
  el("time").replaceChildren(...free.map((time) => new Option(time, time)));
  if (free.includes(old)) el("time").value = old;
  if (free.length === 0) el("time").append(new Option("No free times", ""));
  document.querySelector("#form button").disabled = free.length === 0;
  if (!ok) return;

  el("day").replaceChildren(...times.map((time) => {
    const here = data.filter((visit) => visit.startsAt === `${date}T${time}`);
    const box = document.createElement("div");
    box.className = `slot ${here.length > 1 ? "clash" : here.length ? "taken" : ""}`;
    const clock = document.createElement("time");
    clock.textContent = time;
    box.append(clock, ...here.map((visit) => {
      const row = document.createElement("p");
      const cancel = document.createElement("button");
      cancel.textContent = "Cancel";
      cancel.onclick = () => cancelVisit(visit);
      row.append(visit.patientName, cancel);
      return row;
    }));
    return box;
  }));
}

async function cancelVisit(visit) {
  const { status } = await call("POST", `/appointments/${visit.id}/cancel`);
  light(6, status === 200);
  status === 200 ? say(`Cancelled ${visit.patientName}'s visit.`, "good") : say("Cancel doesn't work yet. That's step 6.", "bad");
  refresh();
}

el("form").onsubmit = async (event) => {
  event.preventDefault();
  const patientName = el("patient").value;
  const time = el("time").value;
  const { status, data } = await call("POST", "/appointments", { doctorId, patientName, startsAt: `${el("date").value}T${time}` });
  if (status === 201) {
    light(2);
    if (patientName.trim() === "") light(3, false);
    say(`Booked ${patientName || "someone with no name (step 3 will stop this)"} at ${time}.`, "good");
    el("patient").value = "";
  } else if (status === 409) {
    light(5);
    say(data?.error?.message ?? "That time is taken.", "bad");
  } else if (status === 400) {
    light(3);
    say(data?.error?.message ?? "Something in the form is wrong.", "bad");
  } else if (status === 0) {
    say("The server is not running.", "bad");
  } else {
    say(status === 404 ? "Booking doesn't work yet. That's step 2." : `Your API answered ${status}. Look at the terminal for the reason.`, "bad");
  }
  refresh();
};

async function refresh() {
  await loadHealth();
  await loadDoctors();
  await loadDay();
}
el("date").onchange = refresh;
drawTiles();
refresh();
