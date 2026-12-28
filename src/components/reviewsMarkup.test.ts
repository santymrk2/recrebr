import assert from "node:assert/strict";
import { test } from "node:test";
import { renderReviewsMarkup } from "./reviewsMarkup";

const review = (n: number) => ({ id: `r${n}`, name: `Persona ${n}`, event: "", text: `Texto ${n}` });
const count = (html: string, part: string) => html.split(part).length - 1;

test("sin reseñas no hay sección", () => assert.equal(renderReviewsMarkup([]), ""));

test("con pocas quedan quietas y sin repetir", () => {
  const html = renderReviewsMarkup([review(1), review(2)]);
  assert.ok(!html.includes("reviews-track"));
  assert.equal(count(html, "Texto 1"), 1);
});

test("la cinta tiene dos vueltas iguales y una sola copia se lee", () => {
  const html = renderReviewsMarkup([1, 2, 3, 4, 5].map(review));
  assert.equal(count(html, "<ul"), 4);
  assert.equal(count(html, '<ul aria-hidden="true">'), 3);
});

test("escapa lo que se escribe en el panel", () => {
  assert.ok(renderReviewsMarkup([{ ...review(1), text: "<script>" }]).includes("&lt;script&gt;"));
});
