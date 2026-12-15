/* Day, week, and month calendar. Entries are the store's task list. */

CRM.views = CRM.views || {};

const HOUR_START = 8;
const HOUR_END = 20;

let mode = "week";
let cursor = atMidnight(new Date());

function atMidnight(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function addDays(date, days) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function isoDate(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDate(iso) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function startOfWeek(date) {
  const day = date.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  return addDays(date, mondayOffset);
}

function sameDay(a, b) {
  return isoDate(a) === isoDate(b);
}

function minutesOf(stamp) {
  const [hour, minute] = stamp.slice(11, 16).split(":").map(Number);
  return hour * 60 + minute;
}

function entriesOn(iso) {
  return CRM.store.listTasks()
    .filter((item) => CRM.eventDate(item) === iso)
    .sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
}

function withLanes(entries) {
  const lanes = [];
  return entries.map((entry) => {
    const start = minutesOf(entry.start);
    let lane = lanes.findIndex((end) => end <= start);
    if (lane < 0) {
      lane = lanes.length;
      lanes.push(minutesOf(entry.end));
    } else {
      lanes[lane] = minutesOf(entry.end);
    }
    return { entry, lane, laneCount: 0, lanes };
  }).map((item) => {
    item.laneCount = item.lanes.length;
    return item;
  });
}

function eventBox(entry) {
  const viewStart = HOUR_START * 60;
  const viewEnd = HOUR_END * 60;
  const span = viewEnd - viewStart;
  let top = minutesOf(entry.start);
  let bottom = minutesOf(entry.end);
  if (bottom <= viewStart) {
    top = viewStart;
    bottom = viewStart + 30;
  } else if (top >= viewEnd) {
    top = viewEnd - 30;
    bottom = viewEnd;
  } else {
    top = Math.max(top, viewStart);
    bottom = Math.min(bottom, viewEnd);
    if (bottom - top < 20) bottom = Math.min(viewEnd, top + 20);
  }
  return {
    top: ((top - viewStart) / span) * 100,
    height: ((bottom - top) / span) * 100
  };
}

function eventButton(entry, placed) {
  const client = entry.companyId ? CRM.store.getCompany(entry.companyId) : null;
  const time = entry.start.slice(11, 16);
  const label = `${time} ${entry.description}`;
  const style = placed
    ? ` style="top:${placed.top}%;height:${placed.height}%;left:${(placed.lane / placed.laneCount) * 100}%;width:${100 / placed.laneCount}%"`
    : "";
  return `
    <button type="button" class="cal-event" data-id="${CRM.escape(entry.id)}" data-kind="${CRM.escape(entry.kind)}"${entry.completed ? ' data-done="true"' : ""}${style} title="${CRM.escape(label)}">
      <span>${CRM.escape(time)}</span> ${CRM.escape(entry.description)}
      ${client ? `<small>${CRM.escape(client.name)}</small>` : ""}
    </button>
  `;
}

const SLOT_MINUTES = 30;

let drag = null;
let slotGesture = false;

function clock(minutes) {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function slotStart(column, clientY) {
  const rect = column.getBoundingClientRect();
  const span = (HOUR_END - HOUR_START) * 60;
  const y = Math.min(Math.max(clientY - rect.top, 0), Math.max(rect.height - 0.01, 0));
  const raw = HOUR_START * 60 + (rect.height ? (y / rect.height) * span : 0);
  const snapped = Math.floor(raw / SLOT_MINUTES) * SLOT_MINUTES;
  const earliest = HOUR_START * 60;
  const latest = HOUR_END * 60 - SLOT_MINUTES;
  return Math.min(latest, Math.max(earliest, snapped));
}

function paintSlot(column, startMin, endMin) {
  let slot = column.querySelector(".cal-slot");
  if (!slot) {
    slot = document.createElement("div");
    slot.className = "cal-slot";
    column.appendChild(slot);
  }
  const viewStart = HOUR_START * 60;
  const span = (HOUR_END - HOUR_START) * 60;
  slot.style.top = `${((startMin - viewStart) / span) * 100}%`;
  slot.style.height = `${((endMin - startMin) / span) * 100}%`;
}

function clearSlots(root) {
  root.querySelectorAll(".cal-slot").forEach((slot) => slot.remove());
}

function hourLabels() {
  const labels = [];
  for (let hour = HOUR_START; hour < HOUR_END; hour += 1) {
    labels.push(`<span>${String(hour).padStart(2, "0")}:00</span>`);
  }
  return labels.join("");
}

function dayColumn(date) {
  const iso = isoDate(date);
  const placed = withLanes(entriesOn(iso)).map((item) => ({
    ...eventBox(item.entry),
    lane: item.lane,
    laneCount: item.laneCount,
    entry: item.entry
  }));
  const today = sameDay(date, atMidnight(new Date())) ? " is-today" : "";
  return `
    <div class="cal-column${today}" data-date="${iso}">
      ${placed.map((item) => eventButton(item.entry, item)).join("")}
    </div>
  `;
}

function renderDay() {
  return `
    <div class="cal-timed">
      <div class="cal-hours">${hourLabels()}</div>
      ${dayColumn(cursor)}
    </div>
  `;
}

function renderWeek() {
  const start = startOfWeek(cursor);
  const days = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const heads = days.map((date) => `
    <button type="button" class="cal-day-name${sameDay(date, atMidnight(new Date())) ? " is-today" : ""}" data-open-day="${isoDate(date)}">
      ${date.toLocaleDateString("en-GB", { weekday: "short" })}
      <strong>${date.getDate()}</strong>
    </button>
  `).join("");
  return `
    <div class="cal-scroll">
      <div class="cal-week">
        <div class="cal-corner"></div>
        ${heads}
        <div class="cal-hours">${hourLabels()}</div>
        ${days.map(dayColumn).join("")}
      </div>
    </div>
  `;
}

function renderMonth() {
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const gridStart = startOfWeek(first);
  const names = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const cells = Array.from({ length: 42 }, (_, index) => {
    const date = addDays(gridStart, index);
    const iso = isoDate(date);
    const outside = date.getMonth() !== cursor.getMonth() ? " is-outside" : "";
    const today = sameDay(date, atMidnight(new Date())) ? " is-today" : "";
    const chips = entriesOn(iso).map((entry) => eventButton(entry)).join("");
    return `
      <div class="cal-cell${outside}${today}">
        <button type="button" class="cal-date" data-open-day="${iso}">${date.getDate()}</button>
        <div class="cal-chips">${chips}</div>
      </div>
    `;
  }).join("");
  return `
    <div class="cal-month">
      ${names.map((name) => `<div class="cal-weekday">${name}</div>`).join("")}
      ${cells}
    </div>
  `;
}

function periodLabel() {
  if (mode === "day") {
    return cursor.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }
  if (mode === "week") {
    const start = startOfWeek(cursor);
    const end = addDays(start, 6);
    const sameMonth = start.getMonth() === end.getMonth();
    const startText = start.toLocaleDateString("en-GB", { day: "numeric", month: sameMonth ? undefined : "short" });
    const endText = end.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    return `${startText} – ${endText}`;
  }
  return cursor.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

function shiftCursor(direction) {
  if (mode === "month") {
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + direction, 1);
    return;
  }
  cursor = addDays(cursor, direction * (mode === "week" ? 7 : 1));
}

function clientOptions(selectedId) {
  const options = CRM.store.listCompanies()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((company) => `
      <option value="${CRM.escape(company.id)}"${company.id === selectedId ? " selected" : ""}>${CRM.escape(company.name)}</option>
    `).join("");
  return `<option value="">No client</option>${options}`;
}

CRM.views.calendar = {
  render(root) {
    const canvas = mode === "day" ? renderDay() : mode === "week" ? renderWeek() : renderMonth();
    const kindOptions = CRM.EVENT_TYPES.map((name) => `<option value="${name}">${name}</option>`).join("");
    root.innerHTML = `
      <header class="page-header">
        <div>
          <h1>Calendar</h1>
          <p class="lede">${CRM.escape(periodLabel())}. Add a meeting, call, or task. Each one stays on a single day.</p>
        </div>
        <div class="calendar-tools">
          <button type="button" class="ghost" data-prev>Previous</button>
          <button type="button" class="ghost" data-today>Today</button>
          <button type="button" class="ghost" data-next>Next</button>
          <div class="calendar-modes">
            <button type="button" data-mode="day"${mode === "day" ? ' class="is-active"' : ""}>Day</button>
            <button type="button" data-mode="week"${mode === "week" ? ' class="is-active"' : ""}>Week</button>
            <button type="button" data-mode="month"${mode === "month" ? ' class="is-active"' : ""}>Month</button>
          </div>
          <button type="button" class="primary" data-add aria-label="Add to the calendar">+</button>
        </div>
      </header>
      <div class="calendar-canvas">${canvas}</div>
      <dialog aria-labelledby="calendar-dialog-title">
        <form class="dialog-form">
          <h2 id="calendar-dialog-title">Add to the calendar</h2>
          <p class="form-error" data-error hidden></p>
          <div class="form-grid">
            <label>Type
              <select name="kind" required>${kindOptions}</select>
            </label>
            <label>Client
              <select name="companyId"></select>
            </label>
            <label class="span-2">Description
              <input name="description" required>
            </label>
            <label>Date
              <input name="date" type="date" required>
            </label>
            <label>Start
              <input name="startTime" type="time" required>
            </label>
            <label>End
              <input name="endTime" type="time" required>
            </label>
            <label class="span-2" data-done-label>Done
              <input name="completed" type="checkbox">
            </label>
            <label class="span-2">Notes
              <textarea name="notes"></textarea>
            </label>
          </div>
          <div class="form-actions">
            <button type="button" class="danger-text" data-delete hidden>Delete</button>
            <button type="button" class="ghost" data-cancel>Cancel</button>
            <button type="submit" class="primary">Save</button>
          </div>
        </form>
      </dialog>
    `;

    const dialog = root.querySelector("dialog");
    const form = dialog.querySelector("form");
    const error = form.querySelector("[data-error]");
    const doneLabel = form.querySelector("[data-done-label]");

    function showDone(kind) {
      doneLabel.hidden = kind !== "Task";
      if (kind !== "Task") form.elements.completed.checked = false;
    }

    function openForm(entry, dateIso, startTime, endTime) {
      form.reset();
      error.hidden = true;
      form.dataset.id = entry ? entry.id : "";
      dialog.querySelector("h2").textContent = entry ? "Edit entry" : "Add to the calendar";
      form.querySelector("[data-delete]").hidden = !entry;
      const kind = entry ? entry.kind : "Meeting";
      form.elements.kind.value = kind;
      form.elements.companyId.innerHTML = clientOptions(entry ? entry.companyId : "");
      form.elements.description.value = entry ? entry.description : "";
      form.elements.date.value = entry ? CRM.eventDate(entry) : (dateIso || isoDate(cursor));
      form.elements.startTime.value = entry ? entry.start.slice(11, 16) : (startTime || "09:00");
      form.elements.endTime.value = entry ? entry.end.slice(11, 16) : (endTime || "10:00");
      form.elements.notes.value = entry ? entry.notes : "";
      form.elements.completed.checked = Boolean(entry && entry.completed);
      showDone(kind);
      dialog.showModal();
    }

    form.elements.kind.addEventListener("change", () => showDone(form.elements.kind.value));
    root.querySelector("[data-add]").addEventListener("click", () => openForm(null, isoDate(cursor)));
    root.querySelector("[data-cancel]").addEventListener("click", () => dialog.close());
    root.querySelector("[data-prev]").addEventListener("click", () => {
      shiftCursor(-1);
      CRM.views.calendar.render(root);
    });
    root.querySelector("[data-next]").addEventListener("click", () => {
      shiftCursor(1);
      CRM.views.calendar.render(root);
    });
    root.querySelector("[data-today]").addEventListener("click", () => {
      cursor = atMidnight(new Date());
      CRM.views.calendar.render(root);
    });
    root.querySelectorAll("[data-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        mode = button.dataset.mode;
        CRM.views.calendar.render(root);
      });
    });
    const grid = root.querySelector(".calendar-canvas");

    function rangeAt(column, clientY) {
      const endSlot = slotStart(column, clientY);
      return {
        start: Math.min(drag.start, endSlot),
        end: Math.max(drag.start, endSlot) + SLOT_MINUTES
      };
    }

    function finishDrag(event, open) {
      if (!drag || event.pointerId !== drag.pointerId) return;
      const column = drag.column;
      const range = rangeAt(column, event.clientY);
      const date = column.dataset.date;
      drag = null;
      clearSlots(root);
      if (open) openForm(null, date, clock(range.start), clock(range.end));
    }

    grid.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      const column = event.target.closest(".cal-column");
      if (!column || event.target.closest(".cal-event")) return;
      slotGesture = true;
      drag = { column, start: slotStart(column, event.clientY), pointerId: event.pointerId };
      paintSlot(column, drag.start, drag.start + SLOT_MINUTES);
      if (event.isTrusted) column.setPointerCapture(event.pointerId);
    });
    grid.addEventListener("pointermove", (event) => {
      if (drag && event.pointerId === drag.pointerId) {
        const range = rangeAt(drag.column, event.clientY);
        paintSlot(drag.column, range.start, range.end);
        return;
      }
      if (drag) return;
      const column = event.target.closest(".cal-column");
      if (!column || event.target.closest(".cal-event")) {
        clearSlots(root);
        return;
      }
      root.querySelectorAll(".cal-slot").forEach((slot) => {
        if (slot.parentElement !== column) slot.remove();
      });
      const start = slotStart(column, event.clientY);
      paintSlot(column, start, start + SLOT_MINUTES);
    });
    grid.addEventListener("pointerleave", () => {
      if (!drag) clearSlots(root);
    });
    grid.addEventListener("pointerup", (event) => finishDrag(event, true));
    grid.addEventListener("pointercancel", (event) => {
      finishDrag(event, false);
      setTimeout(() => {
        slotGesture = false;
      }, 0);
    });
    grid.addEventListener("click", (event) => {
      if (slotGesture) {
        slotGesture = false;
        return;
      }
      const opener = event.target.closest("[data-open-day]");
      if (opener) {
        cursor = parseDate(opener.dataset.openDay);
        mode = "day";
        CRM.views.calendar.render(root);
        return;
      }
      const button = event.target.closest(".cal-event");
      if (!button) return;
      const entry = CRM.store.listTasks().find((item) => item.id === button.dataset.id);
      if (entry) openForm(entry);
    });
    root.querySelector("[data-delete]").addEventListener("click", () => {
      if (!form.dataset.id) return;
      if (!window.confirm("Delete this entry?")) return;
      CRM.store.deleteTask(form.dataset.id);
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const date = form.elements.date.value;
      const start = `${date}T${form.elements.startTime.value.slice(0, 5)}`;
      const end = `${date}T${form.elements.endTime.value.slice(0, 5)}`;
      if (end <= start) {
        error.textContent = "End time must be after the start time.";
        error.hidden = false;
        return;
      }
      CRM.store.saveTask({
        id: form.dataset.id,
        kind: form.elements.kind.value,
        description: form.elements.description.value,
        companyId: form.elements.companyId.value,
        start,
        end,
        notes: form.elements.notes.value,
        completed: form.elements.completed.checked
      });
    });
  }
};
