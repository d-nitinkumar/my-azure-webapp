import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getApiRequests,
  openPage,
  page,
} from "../support/search-browser-harness.mjs";

async function openEventsPage() {
  await page.close();
  await openPage("UTC", "/tests/events/date-range-harness.html");
  await page.getByRole("heading", { name: "Events" }).waitFor();
}

test("selected date range is requested from the API and returned events fit the calendar", async () => {
  await openEventsPage();
  await page.setViewportSize({ width: 1024, height: 768 });
  const searchBox = await page.locator("#events-search").boundingBox();
  const fromBox = await page.getByTestId("input-event-date-from").boundingBox();
  const toBox = await page.getByTestId("input-event-date-to").boundingBox();
  const applyBox = await page.getByTestId("button-apply-event-date-range").boundingBox();
  assert.ok(searchBox && fromBox && toBox && applyBox);
  assert.ok(searchBox.x + searchBox.width < fromBox.x, "search and date filters should share one row");
  assert.ok(fromBox.x + fromBox.width < toBox.x, "From and To fields should share one row");
  assert.ok(toBox.x + toBox.width < applyBox.x, "Apply button should share the filters row");
  assert.ok(Math.abs(searchBox.y - fromBox.y) < 3, "search and date inputs should align vertically");
  await page.getByRole("heading", { name: "Community welcome gathering" }).waitFor();
  await page.getByTestId("input-event-date-from").fill("2026-11-18");
  await page.getByTestId("input-event-date-to").fill("2026-11-21");
  await page.getByTestId("button-apply-event-date-range").click();

  await page.getByRole("heading", { name: "Career stories from alumni" }).waitFor();
  assert.equal(await page.getByRole("heading", { name: "Community welcome gathering" }).count(), 0);
  assert.equal(await page.getByRole("heading", { name: "Community study hall" }).count(), 1);

  const rangeRequest = getApiRequests().find(
    (request) => request.pathname === "/api/v1/events" && request.query.dateFrom === "2026-11-18",
  );
  assert.deepEqual(rangeRequest?.query, {
    dateFrom: "2026-11-18",
    dateTo: "2026-11-21",
  });
  assert.equal(await page.getByTestId("event-month-event-2").textContent(), "Nov");
  assert.equal(await page.getByTestId("event-day-event-2").textContent(), "18");
});

test("date range prevents a reversed range from being requested", async () => {
  await openEventsPage();
  await page.getByTestId("input-event-date-from").fill("2026-11-21");
  await page.getByTestId("input-event-date-to").fill("2026-11-18");
  await page.getByTestId("button-apply-event-date-range").click();

  assert.equal(
    await page.getByTestId("text-event-date-range-error").textContent(),
    "The end date must be on or after the start date.",
  );
  assert.equal(
    getApiRequests().some((request) => request.pathname === "/api/v1/events" && (request.query.dateFrom || request.query.dateTo)),
    false,
  );
});
