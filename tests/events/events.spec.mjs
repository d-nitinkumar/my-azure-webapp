import assert from "node:assert/strict";
import { test } from "node:test";
import {
  openPage,
  page,
  waitForCards,
} from "../support/search-browser-harness.mjs";

test("event search and type filters update events", async () => {
  await page.getByTestId("test-page-events").click();
  await page.getByTestId("card-event-event-1").waitFor();
  await page.getByTestId("input-events-search").fill("Career stories");
  await page.getByTestId("card-event-event-2").waitFor();
  await waitForCards("card-event-", 1);

  await page.getByTestId("input-events-search").fill("");
  await page.getByTestId("select-events-type").selectOption("Community");
  await waitForCards("card-event-", 2);
  assert.equal(await page.getByTestId("text-events-result-count").textContent(), "2 events found");
});

test("event interest is a truthful browser-saved preference, not registration", async () => {
  await page.getByTestId("test-page-events").click();
  await page.getByTestId("card-event-event-1").waitFor();
  const interest = page.getByTestId("button-interest-event-event-1");
  await interest.click();

  assert.equal(await interest.getAttribute("aria-pressed"), "true");
  assert.match(await interest.textContent(), /Interested/);
  assert.match(await page.locator("body").textContent(), /do not register you for an event/i);
  assert.deepEqual(
    await page.evaluate(() => JSON.parse(localStorage.getItem("cg-registered-events") ?? "[]")),
    ["event-1"],
  );

  await interest.click();
  assert.equal(await interest.getAttribute("aria-pressed"), "false");
});

test("calendar view selects a highlighted date and shows its events", async () => {
  await page.getByTestId("test-page-events").click();
  await page.getByTestId("card-event-event-1").waitFor();
  await page.getByTestId("button-events-calendar-view").click();

  const eventDate = page.locator(
    '[data-slot="calendar"] [role="gridcell"][data-day="2026-11-18"]',
  );
  await eventDate.waitFor();
  assert.match(
    await eventDate.getAttribute("class"),
    /bg-primary\/10/,
    "event dates should be highlighted in the calendar",
  );

  await eventDate.locator("button").click();
  const selectedEvent = page.getByTestId("card-calendar-event-event-2");
  await selectedEvent.waitFor();
  assert.equal(
    await selectedEvent.getByRole("heading", { level: 3 }).textContent(),
    "Career stories from alumni",
  );
  assert.equal(
    await page.getByTestId("text-calendar-selected-date").textContent(),
    "Wednesday, November 18",
  );

  await page.getByTestId("button-events-list-view").click();
  await page.getByTestId("card-event-event-2").waitFor();
  assert.equal(
    await page.getByTestId("card-event-event-2").getByRole("heading", { level: 2 }).textContent(),
    "Career stories from alumni",
  );

  await page.getByTestId("button-events-calendar-view").click();
  assert.equal(
    await page.getByTestId("text-calendar-selected-date").textContent(),
    "Wednesday, November 18",
    "the selected date should remain active after returning to calendar view",
  );
  const retainedDate = page.locator(
    '[data-slot="calendar"] [role="gridcell"][data-day="2026-11-18"] button',
  );
  assert.equal(
    await retainedDate.getAttribute("data-selected-single"),
    "true",
    "the previously selected date should remain selected in the calendar",
  );
  const retainedEvent = page.getByTestId("card-calendar-event-event-2");
  await retainedEvent.waitFor();
  assert.equal(
    await retainedEvent.getByRole("heading", { level: 3 }).textContent(),
    "Career stories from alumni",
    "the selected date should continue to show its matching event",
  );
});

test("calendar keeps date-only events on the correct day across time zones", async () => {
  for (const timezoneId of ["UTC", "America/Los_Angeles"]) {
    await page.close();
    await openPage(timezoneId);

    assert.equal(
      await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone),
      timezoneId,
      "the browser context should use the timezone under test",
    );
    await page.getByTestId("test-page-events").click();
    await page.getByTestId("card-event-event-1").waitFor();
    await page.getByTestId("button-events-calendar-view").click();

    const eventDate = page.locator(
      '[data-slot="calendar"] [role="gridcell"][data-day="2026-11-18"]',
    );
    await eventDate.waitFor();
    assert.match(
      await eventDate.getAttribute("class"),
      /bg-primary\/10/,
      `${timezoneId}: November 18 should remain highlighted`,
    );

    await eventDate.locator("button").click();
    const selectedEvent = page.getByTestId("card-calendar-event-event-2");
    await selectedEvent.waitFor();
    assert.equal(
      await page.getByTestId("text-calendar-selected-date").textContent(),
      "Wednesday, November 18",
      `${timezoneId}: the selected calendar date should remain November 18`,
    );
    assert.equal(
      await selectedEvent.getByRole("heading", { level: 3 }).textContent(),
      "Career stories from alumni",
      `${timezoneId}: November 18 should show its matching event`,
    );
  }
});

test("calendar navigation reveals and selects events in a later month", async () => {
  await page.getByTestId("test-page-events").click();
  await page.getByTestId("card-event-event-1").waitFor();
  await page.getByTestId("button-events-calendar-view").click();
  await page.getByRole("button", { name: "Go to the Next Month" }).click();

  const decemberEventDate = page.locator(
    '[data-slot="calendar"] [role="gridcell"][data-day="2026-12-04"]',
  );
  await decemberEventDate.waitFor();
  assert.match(
    await decemberEventDate.getAttribute("class"),
    /bg-primary\/10/,
    "the later month's event date should be highlighted",
  );

  await decemberEventDate.locator("button").click();
  const selectedEvent = page.getByTestId("card-calendar-event-event-4");
  await selectedEvent.waitFor();
  assert.equal(
    await selectedEvent.getByRole("heading", { level: 3 }).textContent(),
    "Career planning workshop",
  );
});
