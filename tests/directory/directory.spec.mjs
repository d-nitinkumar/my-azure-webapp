import assert from "node:assert/strict";
import { test } from "node:test";
import {
  failNextRequest,
  page,
  waitForCards,
} from "../support/search-browser-harness.mjs";

test("directory search, role, and location filters update members", async () => {
  await waitForCards("card-directory-member-", 8);

  await page.getByTestId("select-directory-role").selectOption("Alumni");
  await waitForCards("card-directory-member-", 3);
  assert.equal(await page.getByTestId("text-directory-result-count").textContent(), "3 members found");

  await page.getByTestId("input-directory-location").fill("Chicago");
  await waitForCards("card-directory-member-", 1);
  assert.equal(await page.getByTestId("text-member-name-member-1").textContent(), "Amina Okafor");
});

test("directory list and map views open selected member details", async () => {
  await waitForCards("card-directory-member-", 8);
  await page.getByTestId("button-directory-map-view").click();
  await page.getByTestId("iframe-directory-map").waitFor();
  const marker = page.getByTestId("button-directory-map-member-member-1");
  await marker.waitFor();
  await marker.click();

  const details = page.getByTestId("text-directory-detail-name");
  await details.waitFor();
  assert.equal(await details.textContent(), "Amina Okafor");
  assert.match(await page.getByTestId("text-directory-detail-bio").textContent(), /community organizations/);

  await page.keyboard.press("Escape");
  await page.getByTestId("button-directory-list-view").click();
  await page.getByTestId("button-directory-details-member-2").click();
  assert.equal(await page.getByTestId("text-directory-detail-name").textContent(), "Jon Bell");
});

test("directory search shows an empty state for a successful zero-result response", async () => {
  await waitForCards("card-directory-member-", 8);
  await page.getByTestId("input-directory-search").fill("no-matching-member");
  await page.getByTestId("empty-state").waitFor();
  assert.match(await page.getByTestId("empty-state").textContent(), /No members match those filters/);

  await page.getByTestId("button-empty-state-action").click();
  await waitForCards("card-directory-member-", 8);
});

test("a failed directory request shows an error rather than an empty result", async () => {
  await waitForCards("card-directory-member-", 8);
  failNextRequest("/api/v1/directory");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByTestId("status-members-error").waitFor();
  assert.equal(await page.getByTestId("empty-state").count(), 0);
  assert.match(await page.getByTestId("status-members-error").textContent(), /connection error/);

  await page.getByTestId("button-retry-members").click();
  await waitForCards("card-directory-member-", 8);
  assert.equal(await page.getByTestId("status-members-error").count(), 0);
});
