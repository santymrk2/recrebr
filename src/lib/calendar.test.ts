import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, addMonths, dayRange, formatDays, formatLongDay, monthWeeks, weekday } from "./calendar";

test("suma días cruzando meses y años", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-03-01", -1), "2028-02-29");
});

test("al cambiar de mes se queda en el último día si no existe el mismo", () => {
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(addMonths("2026-12-15", 1), "2027-01-15");
  assert.equal(addMonths("2027-01-15", -1), "2026-12-15");
});

test("la semana empieza el lunes", () => {
  assert.equal(weekday("2027-01-04"), 0);
  assert.equal(weekday("2027-01-03"), 6);
});

test("todos los meses ocupan 6 semanas y tienen todos sus días en su columna", () => {
  for (const [month, days] of [["2027-01-16", 31], ["2027-02-01", 28], ["2028-02-10", 29], ["2027-08-31", 31]] as const) {
    const weeks = monthWeeks(month);
    assert.equal(weeks.length, 6);
    assert.equal(weeks.flat().filter(Boolean).length, days);
    for (const week of weeks) week.forEach((day, column) => day && assert.equal(weekday(day), column));
  }
});

test("escribe la fecha completa", () => {
  assert.equal(formatLongDay("2027-01-16"), "sábado, 16 de enero de 2027");
});

test("resume los días sueltos y los seguidos", () => {
  assert.deepEqual(dayRange("2027-02-01", "2027-01-30"), ["2027-01-30", "2027-01-31", "2027-02-01"]);
  assert.equal(formatDays(["2027-01-04", "2027-01-07"]), "lun 4 ene, jue 7 ene");
  assert.equal(formatDays([...dayRange("2027-01-04", "2027-01-07"), "2027-01-11"]), "lun 4 ene a jue 7 ene, lun 11 ene");
});
