import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizePhone } from "./phone";

test("acepta las formas comunes de escribir un número argentino", () => {
  for (const phone of [
    "11 2345 6789", "11 2345-6789", "(011) 2345-6789", "011 15 2345 6789", "11 15 2345 6789", "9 11 2345 6789",
    "+54 11 2345 6789", "+54 9 11 2345-6789", "+54 +54 9 11 2345-6789", "+54 011 15 2345 6789", "0054 9 11 2345 6789",
    "5491123456789",
  ]) {
    assert.equal(normalizePhone(phone), "+54 11 2345 6789", phone);
  }
  assert.equal(normalizePhone("0221 15 456 7890"), "+54 2214567890");
  assert.equal(normalizePhone("02320 15 45 6789"), "+54 2320456789");
  assert.equal(normalizePhone("0351 15 515 1515"), "+54 3515151515");
});

test("rechaza los que no sirven para responder", () => {
  for (const phone of ["", "00000000", "2345 6789", "15 2345 6789", "+54 2345 6789", "11 2345 678", "11 2345 67890", "+1", "hola"]) {
    assert.equal(normalizePhone(phone), null, phone);
  }
});

test("respeta el código de otro país", () => {
  assert.equal(normalizePhone("+598 99 123 456"), "+59899123456");
});
