import assert from "node:assert/strict";
import { test } from "node:test";
import {
  failNextRequest,
  getApiRequests,
  page,
  waitForCards,
  openPage,
} from "../support/search-browser-harness.mjs";

test("opportunity search, type, and location filters update results", async () => {
  await page.getByTestId("test-page-jobs").click();
  await page.getByTestId("card-job-job-1").waitFor();
  assert.equal(await page.getByTestId("text-page-title").count(), 0);
  assert.equal(await page.getByLabel("Search opportunities").count(), 1);
  await page.getByTestId("input-jobs-search").fill("health");
  await page.getByTestId("card-job-job-4").waitFor();
  await waitForCards("card-job-", 1);

  await page.getByTestId("input-jobs-search").fill("");
  await page.getByTestId("select-jobs-type").selectOption("Fellowship");
  await waitForCards("card-job-", 1);
  assert.equal(await page.getByTestId("text-job-detail-title").count(), 0);
  assert.match(await page.locator('[data-testid="card-job-job-3"]').textContent(), /Data & Insights Fellow/);

  await page.getByTestId("input-jobs-location").fill("Chicago");
  await page.getByTestId("empty-state").waitFor();
  assert.match(await page.getByTestId("empty-state").textContent(), /No opportunities match those filters/);
});

test("opportunities switch between six cards and a list", async () => {
  await page.getByTestId("test-page-jobs").click();
  await page.getByTestId("container-jobs-results").waitFor();
  await waitForCards("card-job-", 6);

  const results = page.getByTestId("container-jobs-results");
  assert.equal(await results.getAttribute("data-view"), "cards");
  assert.equal(await page.locator("header").getByTestId("input-jobs-search").count(), 1);
  assert.equal(await page.getByTestId("text-header-user").count(), 0);
  assert.equal(await page.getByTestId("button-jobs-cards-view").getAttribute("aria-pressed"), "true");

  await page.getByTestId("button-jobs-list-view").click();
  await page.waitForFunction(
    () => document.querySelector('[data-testid="container-jobs-results"]')?.getAttribute("data-view") === "list",
  );
  assert.equal(await page.getByTestId("button-jobs-list-view").getAttribute("aria-pressed"), "true");

  await page.getByTestId("button-jobs-cards-view").click();
  await page.waitForFunction(
    () => document.querySelector('[data-testid="container-jobs-results"]')?.getAttribute("data-view") === "cards",
  );
  await waitForCards("card-job-", 6);
});

test("opportunities can be saved and unsaved from both list and detail pages", async () => {
  await page.goto(new URL(
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs%2Fjob-1",
    page.url(),
  ).toString());
  await page.getByTestId("text-job-detail-title").waitFor();

  const detailSave = page.getByTestId("button-save-job-detail");
  await detailSave.click();
  assert.equal(await detailSave.getAttribute("aria-pressed"), "true");
  assert.match(await detailSave.textContent(), /Saved in this browser/);

  await page.getByTestId("link-back-jobs").click();
  await page.getByTestId("card-job-job-1").waitFor();
  assert.match(await page.getByTestId("text-jobs-saved-count").textContent(), /1 saved in this browser/);
  const listSave = page.getByTestId("button-save-job-job-1");
  assert.match(await listSave.getAttribute("aria-label"), /Unsave/);
  await listSave.click();
  assert.match(await page.getByTestId("text-jobs-saved-count").textContent(), /0 saved in this browser/);
});

test("an approved member submits an in-portal application and sees its applied state", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs%2Fjob-1",
    "STUDENT",
  );
  const applyButton = page.getByTestId("button-apply-job-job-1");
  await applyButton.waitFor();
  await page.getByRole("heading", { name: "Community Partnerships Manager" }).waitFor();
  assert.equal(await applyButton.isDisabled(), false);

  await applyButton.click();
  const dialog = page.getByRole("dialog", { name: "Submit your application?" });
  await dialog.getByText("search-tests@example.org").waitFor();
  await dialog.getByRole("button", { name: "Submit application" }).click();
  await page.getByText("Application submitted", { exact: true }).waitFor();

  const submitRequest = getApiRequests().find((request) =>
    request.method === "POST" && request.pathname === "/api/v1/jobs/job-1/applications",
  );
  assert.ok(submitRequest, "Apply should submit to the portal API rather than navigate to the external URL");
  await page.getByRole("button", { name: "Applied" }).waitFor();
  assert.equal(await page.getByTestId("button-apply-job-job-1").isDisabled(), true);
});

test("an API failure during application submission keeps the confirmation retryable", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs%2Fjob-2",
    "STUDENT",
  );
  failNextRequest("/api/v1/jobs/job-2/applications", 1, 503);
  await page.getByTestId("button-apply-job-job-2").click();
  const dialog = page.getByRole("dialog", { name: "Submit your application?" });
  await dialog.getByRole("button", { name: "Submit application" }).click();
  await page.getByText("Could not submit application", { exact: true }).waitFor();
  assert.equal(await dialog.count(), 1, "the confirmation should remain open after a failed request");
  await dialog.getByRole("button", { name: "Submit application" }).click();
  await page.getByText("Application submitted", { exact: true }).waitFor();
});

test("management shows applicant totals and the applicant profile list", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs%2Fjob-3",
    "STUDENT",
  );
  await page.getByTestId("button-apply-job-job-3").click();
  const applicationDialog = page.getByRole("dialog", { name: "Submit your application?" });
  await applicationDialog.getByRole("button", { name: "Submit application" }).click();
  await page.getByText("Application submitted", { exact: true }).waitFor();

  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  assert.equal(
    await page.getByTestId("admin-opportunity-table-header").getByText("Applicants", { exact: true }).count(),
    0,
  );
  const row = page.getByTestId("row-admin-opportunity-job-3");
  await row.getByTestId("button-applicants-job-3").getByText("1", { exact: true }).waitFor();
  await row.getByTestId("button-applicants-job-3").click();
  const applicants = page.getByRole("dialog", { name: "Applicants for Data & Insights Fellow" });
  await applicants.getByText("Search Tester", { exact: true }).waitFor();
  await applicants.getByText("search-tests@example.org", { exact: true }).waitFor();
  const applicantStatus = applicants.getByTestId("select-applicant-status-search-test-member");
  assert.equal(await applicantStatus.inputValue(), "APPLIED");
  await applicantStatus.selectOption("SHORTLISTED");
  await applicants.getByTestId("button-save-applicant-status-search-test-member").click();
  await page.getByText("Applicant status updated", { exact: true }).waitFor();
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="select-applicant-status-search-test-member"]')?.value === "SHORTLISTED",
  );
  await applicants.getByTestId("button-close-dialog").click();
  await row.getByRole("button", { name: "View details for Data & Insights Fellow" }).click();
  const details = page.getByRole("dialog", { name: "Data & Insights Fellow" });
  await details.waitFor();
  assert.equal(await details.getByRole("tab", { name: /Applicants/ }).count(), 0);
});
