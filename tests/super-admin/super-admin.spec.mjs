import assert from "node:assert/strict";
import { test } from "node:test";
import { failNextRequest, getApiRequests, getLastApiRequest, openPage, page } from "../support/search-browser-harness.mjs";

for (const role of ["SUPER_ADMIN", "ADMIN"]) {
  test(`${role} sees and can open every existing portal workspace`, async () => {
    await page.close();
    await openPage(
      "UTC",
      `/tests/super-admin-harness.html?role=${role}&route=%2Fdashboard`,
      role,
    );

    await page.getByTestId("text-dashboard-greeting").waitFor();
    assert.equal(
      await page.getByTestId("text-header-user").count(),
      0,
      "signed-in identity should not be duplicated in the portal header",
    );
    assert.match(
      await page.getByTestId("text-dashboard-greeting").textContent(),
      /Search/,
      "the dashboard greeting should use the signed-in staff identity",
    );
    assert.equal(
      await page.getByText(/Your profile is \d+% complete\./).count(),
      0,
      "the member-only profile completion card should not use placeholder data for staff",
    );
    const nav = [
      ["link-nav-community", "/dashboard"],
      ["link-nav-applications", "/admin/registrations"],
      ["link-nav-internal-users", "/admin/users"],
      ["link-nav-member-lookup", "/directory"],
      ["link-nav-events", "/events"],
      ["link-nav-manage-opportunities", "/admin/opportunities"],
      ["link-nav-my-profile", "/profile"],
    ];

    for (const [testId, path] of nav) {
      const link = page.getByTestId(testId);
      assert.equal(await link.getAttribute("href"), path, `${testId} should link to ${path}`);
      await link.click();
      await page.waitForFunction((expectedPath) => window.location.pathname === expectedPath, path);
      assert.equal(
        await link.getAttribute("aria-current"),
        "page",
        `${testId} should be marked active on its page`,
      );
    }
    assert.equal(
      await page.getByTestId("link-nav-opportunities").count(),
      0,
      "staff should see the management link, not the member browse link",
    );
  });
}

test("approved members can browse published opportunities", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs",
    "STUDENT",
  );

  await page.getByTestId("grid-public-jobs").waitFor();
  const jobsLink = page.locator('nav a[href="/jobs"]').first();
  assert.equal(await jobsLink.getAttribute("href"), "/jobs");
  assert.equal(await jobsLink.getAttribute("aria-current"), "page");
});

test("member opportunity cards show four columns on desktop without horizontal overflow", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs",
    "STUDENT",
  );
  await page.setViewportSize({ width: 1024, height: 900 });
  const grid = page.getByTestId("grid-public-jobs");
  await grid.waitFor();
  const columns = await grid.evaluate((element) =>
    getComputedStyle(element).gridTemplateColumns.split(" ").length,
  );
  assert.equal(columns, 4);
  const overflowingCardIds = await grid.locator("article").evaluateAll((cards) =>
    cards.filter((card) => card.scrollWidth > card.clientWidth).map((card) => card.dataset.testid),
  );
  const overflowDetails = await grid.locator("article").evaluateAll((cards) =>
    cards.filter((card) => card.scrollWidth > card.clientWidth).map((card) => ({
      id: card.dataset.testid,
      width: card.clientWidth,
      children: [...card.querySelectorAll("*")]
        .filter((child) => child.scrollWidth > child.clientWidth)
        .map((child) => ({
          tag: child.tagName,
          className: child.className,
          text: child.textContent?.trim().slice(0, 60),
          width: child.clientWidth,
          scrollWidth: child.scrollWidth,
        })),
    })),
  );
  assert.deepEqual(overflowingCardIds, [], JSON.stringify(overflowDetails));
});

test("member Jobs list uses compact rows with organization details and save controls", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs",
    "STUDENT",
  );
  await page.setViewportSize({ width: 1024, height: 900 });
  await page.getByTestId("button-view-list").click();
  const list = page.getByTestId("list-public-jobs");
  await list.waitFor();

  const row = list.getByTestId("row-public-job-job-1");
  const rowText = await row.textContent();
  assert.match(rowText, /Community Partnerships Manager/);
  assert.match(rowText, /Civic Thread/);
  assert.match(rowText, /Full-time/);
  assert.match(rowText, /On-site/);
  assert.match(rowText, /Oakland, CA/);
  assert.match(rowText, /1 day ago/);
  assert.equal(
    await row.getByTestId("button-save-job-list-job-1").getAttribute("aria-label"),
    "Save Community Partnerships Manager",
  );

  const overflowingRows = await list.locator("article").evaluateAll((rows) =>
    rows.filter((item) => item.scrollWidth > item.clientWidth).map((item) => item.dataset.testid),
  );
  assert.deepEqual(overflowingRows, []);
});

test("Jobs no longer exposes Partner access or its inline management panel", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs%3Fmanage%3Dtrue",
    "STUDENT",
  );
  await page.getByTestId("grid-public-jobs").waitFor();
  assert.equal(await page.getByText("Partner access", { exact: true }).count(), 0);
  assert.equal(await page.getByTestId("section-job-management").count(), 0);
  await page.waitForFunction(() => !new URL(location.href).searchParams.has("manage"));
  assert.equal(getApiRequests().some((request) => request.pathname === "/api/v1/admin/opportunities"), false);
});

test("public opportunity views show relative publish age and use creation date for older records", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs",
    "STUDENT",
  );

  await page.getByTestId("grid-public-jobs").waitFor();
  assert.equal(await page.getByTestId("text-job-posted-job-1").textContent(), "1 day ago");
  assert.equal(await page.getByTestId("text-job-posted-job-2").textContent(), "1 month ago");

  await page.getByTestId("button-view-list").click();
  await page.getByTestId("list-public-jobs").waitFor();
  assert.equal(await page.getByTestId("text-job-posted-job-1").textContent(), "1 day ago");
  assert.equal(await page.getByTestId("text-job-posted-job-2").textContent(), "1 month ago");
});

test("members have a fixed filter panel and share job filters in the URL", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs",
    "STUDENT",
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByTestId("grid-public-jobs").waitFor();

  const panel = page.getByTestId("job-filter-panel");
  await panel.waitFor();
  assert.equal(await page.getByTestId("button-open-job-filters").count(), 0);
  assert.equal(await page.getByTestId("button-close-job-filters").count(), 0);
  const layoutColumns = await page.getByTestId("jobs-results-layout").evaluate((element) =>
    getComputedStyle(element).gridTemplateColumns,
  );
  assert.notEqual(layoutColumns, "none", "filter panel should reserve a results column");
  const panelBounds = await panel.boundingBox();
  const resultsBounds = await page.getByTestId("grid-public-jobs").boundingBox();
  assert.ok(panelBounds && resultsBounds && panelBounds.x > resultsBounds.x, "filter panel should sit to the right of jobs");
  assert.equal(
    await page.getByTestId("grid-public-jobs").evaluate((element) => getComputedStyle(element).gridTemplateColumns.split(" ").length),
    3,
    "three job cards should fit in each row beside the permanent filters",
  );

  const searchInput = page.getByTestId("input-search-jobs");
  assert.equal(await searchInput.getAttribute("type"), "text");
  assert.equal(await searchInput.getAttribute("role"), "searchbox");
  await searchInput.fill("Civic");
  await page.getByTestId("button-clear-job-search").waitFor();
  assert.equal(await page.getByTestId("button-clear-job-search").count(), 1);
  await page.getByTestId("button-clear-job-search").click();
  await page.waitForFunction(() => !new URL(location.href).searchParams.has("search"));

  await page.getByTestId("checkbox-job-type-contract").check();
  await page.getByTestId("grid-public-jobs").getByTestId("card-public-job-job-2").waitFor();
  await page.waitForFunction(() => new URL(location.href).searchParams.get("types") === "Contract");
  assert.equal(await page.getByTestId("grid-public-jobs").getByTestId("card-public-job-job-1").count(), 0);
  assert.match(await page.getByTestId("grid-public-jobs").textContent(), /Learning Program Coordinator/);
  assert.match(await page.getByTestId("grid-public-jobs").textContent(), /Contract/);

  await page.getByTestId("button-reset-job-filters").click();
  await page.getByTestId("input-filter-job-location").fill("Oakland");
  await page.waitForFunction(() => new URL(location.href).searchParams.get("location") === "Oakland");
  await page.getByTestId("grid-public-jobs").getByTestId("card-public-job-job-1").waitFor();
  await page.waitForFunction(() =>
    document.querySelectorAll('[data-testid="grid-public-jobs"] > article').length === 1,
  );
  assert.equal(await page.getByTestId("grid-public-jobs").locator("article").count(), 1);
  assert.match(await page.getByTestId("grid-public-jobs").textContent(), /Civic Thread/);

  await page.getByTestId("button-reset-job-filters").click();
  await page.getByTestId("checkbox-job-position-remote").check();
  await page.waitForFunction(() => new URL(location.href).searchParams.get("workModes") === "REMOTE");
  await page.getByTestId("empty-public-jobs").waitFor();
  assert.equal(await page.getByTestId("grid-public-jobs").count(), 0);
  assert.equal(await panel.count(), 1, "the filter panel remains visible after applying filters");
});

test("jobs list and detail recover from API errors with useful retry actions", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs",
    "STUDENT",
  );
  await page.getByTestId("grid-public-jobs").waitFor();
  failNextRequest("/api/v1/jobs", 2, 503);
  await page.getByTestId("input-search-jobs").fill("Civic Thread");
  await page.getByTestId("error-public-jobs").waitFor();
  assert.match(await page.getByTestId("error-public-jobs").textContent(), /temporarily unavailable/i);
  await page.waitForFunction(() => !document.querySelector('[data-testid="button-retry-public-jobs"]')?.disabled);
  await page.getByTestId("button-retry-public-jobs").click();
  await page.getByTestId("card-public-job-job-1").waitFor();

  failNextRequest("/api/v1/jobs/job-1", 2, 503);
  await page.getByTestId("link-view-job-job-1").click();
  await page.getByTestId("error-job-detail").waitFor();
  assert.match(await page.getByTestId("error-job-detail").textContent(), /temporarily unavailable/i);
  await page.waitForFunction(() => !document.querySelector('[data-testid="button-retry-job-detail"]')?.disabled);
  await page.getByTestId("button-retry-job-detail").click();
  await page.getByTestId("heading-job-detail-job-1").waitFor();
});

test("job details open in a bottom sheet with similar and same-organization jobs", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs",
    "STUDENT",
  );
  await page.setViewportSize({ width: 1280, height: 850 });
  await page.getByTestId("input-search-jobs").fill("Civic Thread");
  await page.getByTestId("card-public-job-job-civic-thread-ux").waitFor();
  await page.getByTestId("link-view-job-job-1").click();
  await page.waitForFunction(() => window.location.pathname === "/jobs/job-1");

  const dialog = page.getByRole("dialog", { name: "Community Partnerships Manager" });
  await dialog.waitFor();
  const dialogBounds = await dialog.boundingBox();
  assert.ok(dialogBounds && dialogBounds.y > 0, "details should leave the top of the Jobs page visible");
  assert.ok(dialogBounds && dialogBounds.height < 850, "details should not cover the full viewport");
  assert.equal(await page.getByTestId("public-jobs-page").count(), 1);
  const similarJobCard = page.getByTestId("section-similar-jobs").getByTestId("card-related-job-job-4");
  assert.equal(await similarJobCard.getByTestId("link-related-job-job-4").count(), 1);
  assert.match(await similarJobCard.textContent(), /Health Access Program Coordinator/);
  assert.match(await similarJobCard.textContent(), /Onsite/);
  assert.match(await similarJobCard.textContent(), /3–5 Years/);
  assert.match(await similarJobCard.getByTestId("text-related-job-posted-job-4").textContent(), /2 days ago/);
  const relatedSaveButton = similarJobCard.getByTestId("button-save-related-job-job-4");
  assert.equal(await relatedSaveButton.getAttribute("aria-pressed"), "false");
  await relatedSaveButton.click();
  assert.equal(await relatedSaveButton.getAttribute("aria-pressed"), "true");
  assert.equal(await page.getByTestId("section-company-jobs").getByTestId("link-related-job-job-civic-thread-ux").count(), 1);
  assert.equal(await page.getByTestId("button-apply-job-job-1").count(), 1);
  const saveButton = page.getByTestId("job-detail-sheet").getByTestId("button-save-job-job-1");
  await saveButton.click();
  assert.equal(await saveButton.getAttribute("aria-pressed"), "true");

  await page.getByTestId("button-close-job-detail").click();
  await page.waitForFunction(() => window.location.pathname === "/jobs");
  await page.getByTestId("public-jobs-page").waitFor();
  assert.equal(await page.getByRole("dialog").count(), 0);
  assert.equal(await page.getByTestId("input-search-jobs").inputValue(), "Civic Thread");
});

test("job detail sheet is bounded on mobile and dismisses with Escape or backdrop", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs%2Fjob-1",
    "STUDENT",
  );
  await page.setViewportSize({ width: 390, height: 844 });

  let dialog = page.getByRole("dialog", { name: "Community Partnerships Manager" });
  await dialog.waitFor();
  let bounds = await dialog.boundingBox();
  assert.ok(bounds && bounds.y > 0 && bounds.y < 844);
  assert.equal(bounds?.x, 0);
  assert.ok(bounds && bounds.height < 844);

  await page.keyboard.press("Escape");
  await page.waitForFunction(() => window.location.pathname === "/jobs");

  await page.goto(new URL(
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs%2Fjob-1",
    page.url(),
  ).toString());
  dialog = page.getByRole("dialog", { name: "Community Partnerships Manager" });
  await dialog.waitFor();
  bounds = await dialog.boundingBox();
  assert.ok(bounds && bounds.y > 0);
  await page.getByTestId("job-detail-overlay").click({ position: { x: 10, y: 10 } });
  await page.waitForFunction(() => window.location.pathname === "/jobs");
  assert.equal(await page.getByRole("dialog").count(), 0);
});

test("creating a draft sends blank optional fields as null", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  await page.setViewportSize({ width: 1024, height: 900 });

  const pageTitle = page.getByTestId("text-page-title");
  await pageTitle.waitFor();
  assert.equal(await pageTitle.evaluate((element) => element.closest("header") !== null), true);
  const listing = page.locator('section[aria-labelledby="list-heading"]');
  const listingBox = await listing.boundingBox();
  const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  const summaryBox = await page.locator('section[aria-label="Opportunity summary"]').boundingBox();
  assert.ok(listingBox && Math.abs(listingBox.x) <= 1, "listing should reach the left edge of the content area");
  assert.ok(listingBox && Math.abs(listingBox.x + listingBox.width - viewportWidth) <= 1, "listing should reach the right edge of the content area");
  assert.ok(summaryBox && listingBox && summaryBox.x > listingBox.x, "summary cards should retain their inset position above the full-width listing");
  assert.equal(
    await listing.evaluate((element) => getComputedStyle(element).borderRadius),
    "0px",
    "listing corners should be square",
  );
  const columnHeader = page.getByTestId("admin-opportunity-table-header");
  for (const column of ["Organization", "Opportunity", "Category", "Location", "Deadline", "Status", "Actions"]) {
    await columnHeader.getByText(column, { exact: true }).waitFor();
  }
  const sampleRow = page.getByTestId("row-admin-opportunity-job-1");
  await sampleRow.waitFor();
  assert.match(await sampleRow.textContent(), /Civic Thread/);
  assert.match(await sampleRow.textContent(), /Community Partnerships Manager/);
  assert.equal(await sampleRow.locator(":scope > div").count(), 7, "organization, opportunity and category should have distinct cells");
  assert.ok(
    await sampleRow.evaluate((element) => element.scrollWidth <= element.clientWidth),
    "the expanded table columns should fit the desktop content width",
  );
  const listingFooterBox = await listing.locator("footer").boundingBox();
  assert.ok(
    listingBox && listingFooterBox &&
      Math.abs(listingFooterBox.y + listingFooterBox.height - (listingBox.y + listingBox.height)) <= 2,
    "pagination footer should stay at the bottom of the listing panel",
  );
  assert.ok(
    listingBox && Math.abs(listingBox.y + listingBox.height - (viewportHeight - 32)) <= 4,
    "the listing panel and pagination footer should align with the bottom of the viewport content",
  );

  await page.getByRole("button", { name: "Post a job" }).click();
  await page.getByRole("heading", { name: "Post a job" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Save listing" }).count(), 0);
  assert.equal(await page.getByLabel("Listing status").count(), 0);
  await page.getByTestId("button-opportunity-next").click();
  await page.getByTestId("text-opportunity-validation").waitFor();
  await page.getByLabel("Opportunity title *").fill("Community Program Assistant");
  await page.getByLabel("Organization *").fill("Northstar Foundation");
  await page.getByLabel("Location *").fill("Boston, MA");
  await page.getByLabel("Full description *").fill("Support the delivery of community programs and partner activities.");
  assert.equal(await page.getByTestId("text-opportunity-validation").count(), 0);
  assert.equal(await page.getByRole("button", { name: "Save draft" }).isDisabled(), false);
  await page.getByTestId("button-opportunity-next").click();
  await page.getByTestId("section-opportunity-requirements").waitFor();
  await page.getByTestId("button-opportunity-next").click();
  await page.getByTestId("section-opportunity-application").waitFor();
  const applicationUrl = page.getByLabel("External application URL");
  assert.equal(await applicationUrl.getAttribute("required"), null);
  assert.equal(await page.getByText("Add the organization’s external application URL before publishing.").count(), 0);
  assert.equal(await page.getByTestId("button-opportunity-publish").isDisabled(), false);
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByText("Draft saved", { exact: true }).waitFor();
  const toastViewport = await page.getByTestId("toast-viewport").boundingBox();
  assert.ok(toastViewport && toastViewport.x > 500 && toastViewport.y < 20, "success toast should appear at the top right");

  const request = getLastApiRequest();
  assert.equal(request?.method, "POST");
  assert.equal(request?.pathname, "/api/v1/admin/opportunities");
  assert.equal(request?.body.status, "DRAFT");
  assert.equal(request?.body.companyLogoUrl, null);
  assert.equal(request?.body.applicationStartDate, null);
  assert.equal(request?.body.applicationDeadline, null);
  assert.equal(request?.body.applicationUrl, null);
  assert.equal(request?.body.contactEmail, null);
});

test("Post a job validates required fields and keeps server save errors retryable", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  await page.getByRole("button", { name: "Post a job" }).click();
  await page.getByRole("button", { name: "Save draft" }).click();
  assert.match(await page.getByTestId("text-opportunity-validation").textContent(), /title|organization|location|description/i);
  assert.equal(
    getApiRequests().some((request) => request.method === "POST" && request.pathname === "/api/v1/admin/opportunities"),
    false,
    "invalid form data should not be sent to the API",
  );

  await page.getByLabel("Opportunity title *").fill("Community Program Assistant");
  await page.getByLabel("Organization *").fill("Northstar Foundation");
  await page.getByLabel("Location *").fill("Boston, MA");
  await page.getByLabel("Full description *").fill("Support the delivery of community programs and partner activities.");
  failNextRequest("/api/v1/admin/opportunities", 1, 503);
  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByTestId("text-opportunity-save-error").waitFor();
  assert.match(await page.getByTestId("text-opportunity-save-error").textContent(), /unavailable|try again/i);
  assert.equal(await page.getByTestId("heading-opportunity-editor").count(), 1, "the form should stay open after an API error");

  await page.getByRole("button", { name: "Save draft" }).click();
  await page.getByText("Draft saved", { exact: true }).waitFor();
});

test("deleting an opportunity uses the in-app confirmation dialog", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  let nativeDialogShown = false;
  page.once("dialog", async (dialog) => {
    nativeDialogShown = true;
    await dialog.dismiss();
  });

  await page.getByRole("button", { name: /^Delete / }).first().click();
  const confirmation = page.getByRole("dialog");
  await confirmation.getByRole("heading", { name: "Delete this listing?" }).waitFor();
  await confirmation.getByRole("button", { name: "Cancel" }).waitFor();
  await confirmation.getByRole("button", { name: "Delete listing" }).waitFor();
  assert.equal(nativeDialogShown, false);
});

test("admins view full opportunity details and edit from the detail view", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  await page.getByText("Community Partnerships Manager", { exact: true }).waitFor();

  assert.equal(
    await page.getByRole("button", { name: "Edit Community Partnerships Manager" }).count(),
    0,
    "the listing row should not expose a direct edit action",
  );
  await page.getByRole("button", { name: "View details for Community Partnerships Manager" }).click();

  const details = page.getByRole("dialog", { name: "Community Partnerships Manager" });
  await details.getByText("Build partnerships with community organizations.", { exact: true }).waitFor();
  await details.getByRole("definition").filter({ hasText: "Oakland, CA" }).waitFor();
  await details.getByRole("link", { name: "https://example.org/jobs/community-partnerships" }).waitFor();
  assert.equal(await details.getByLabel("Listing status").inputValue(), "PUBLISHED");

  await details.getByRole("button", { name: "Edit listing" }).click();
  const editor = page.getByRole("dialog", { name: "Edit opportunity" });
  await editor.waitFor();
  assert.equal(await editor.getByLabel("Opportunity title *").inputValue(), "Community Partnerships Manager");
  assert.equal(await editor.getByLabel("Organization *").inputValue(), "Civic Thread");
  await editor.getByRole("button", { name: "Save listing" }).waitFor();
  assert.equal(await editor.getByRole("button", { name: "Save draft" }).count(), 0);
  assert.equal(await editor.getByLabel("Listing status").count(), 0);
});

test("admins change opportunity status from View details instead of Edit", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  await page.getByRole("button", { name: "View details for Community Partnerships Manager" }).click();
  const details = page.getByRole("dialog", { name: "Community Partnerships Manager" });
  const statusSelect = details.getByLabel("Listing status");
  await statusSelect.selectOption("CLOSED");
  await details.getByRole("button", { name: "Close listing" }).click();
  await page.getByText("Opportunity closed", { exact: true }).waitFor();

  const request = getLastApiRequest();
  assert.equal(request?.method, "PATCH");
  assert.equal(request?.pathname, "/api/v1/admin/opportunities/job-1");
  assert.equal(request?.body.status, "CLOSED");
  assert.equal(await statusSelect.inputValue(), "CLOSED");
});

test("a new opportunity can publish directly from the Post a job form and appear in Jobs", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  await page.getByRole("button", { name: "Post a job" }).click();
  await page.getByLabel("Opportunity title *").fill("Youth Programs Associate");
  await page.getByLabel("Organization *").fill("Harbor Community");
  await page.getByLabel("Location *").fill("Remote");
  await page.getByLabel("Full description *").fill("Coordinate learning programs and support community participants.");
  await page.getByTestId("button-opportunity-next").click();
  await page.getByTestId("button-opportunity-next").click();
  assert.equal(await page.getByTestId("button-opportunity-publish").isDisabled(), false);
  await page.getByTestId("button-opportunity-publish").click();
  await page.getByText("Opportunity published", { exact: true }).waitFor();

  const request = getLastApiRequest();
  assert.equal(request?.method, "POST");
  assert.equal(request?.pathname, "/api/v1/admin/opportunities");
  assert.equal(request?.body.status, "PUBLISHED");
  assert.equal(request?.body.applicationUrl, null);

  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs",
    "STUDENT",
  );
  await page.getByTestId("grid-public-jobs").getByText("Youth Programs Associate", { exact: true }).waitFor();
});

test("publishing without an external application URL works without checklist items", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  await page.getByText("Research Coordinator", { exact: true }).waitFor();
  await page.getByRole("button", { name: "View details for Research Coordinator" }).click();

  const details = page.getByRole("dialog", { name: "Research Coordinator" });
  const statusPanel = details.locator("aside");
  assert.equal(await statusPanel.getByText("External application URL", { exact: true }).count(), 0);
  assert.equal(await statusPanel.getByText("Application deadline", { exact: true }).count(), 0);
  assert.equal(await statusPanel.getByText("No deadline set", { exact: true }).count(), 0);
  await details.getByLabel("Listing status").selectOption("PUBLISHED");
  const publishButton = details.getByRole("button", { name: "Publish listing" });
  assert.equal(await publishButton.isDisabled(), false);
  await publishButton.click();
  await page.getByText("Opportunity published", { exact: true }).waitFor();
  const request = getApiRequests().find((request) =>
    request.method === "PATCH" && request.pathname === "/api/v1/admin/opportunities/draft-no-application-url",
  );
  assert.ok(request, "publishing should use the existing update endpoint");
  assert.equal(request.body.status, "PUBLISHED");
  assert.equal(request.body.applicationUrl, null);
});

test("publishing with a past deadline shows an actionable blocker", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  await page.getByText("Community Mentor", { exact: true }).waitFor();
  await page.getByRole("button", { name: "View details for Community Mentor" }).click();

  const details = page.getByRole("dialog", { name: "Community Mentor" });
  await details.getByTestId("publish-readiness").waitFor();
  assert.match(await details.getByTestId("publish-readiness").textContent(), /deadline has passed/i);
  await details.getByLabel("Listing status").selectOption("PUBLISHED");
  assert.equal(await details.getByRole("button", { name: "Publish listing" }).isDisabled(), true);
  assert.equal(
    getApiRequests().some((request) =>
      request.method === "PATCH" && request.pathname === "/api/v1/admin/opportunities/draft-expired-deadline",
    ),
    false,
    "a listing with an expired deadline should not be sent to the publish API",
  );
});

test("publishing a valid draft makes it available in the member Jobs section", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  await page.getByText("Backend Developer", { exact: true }).waitFor();
  await page.getByRole("button", { name: "View details for Backend Developer" }).click();
  const details = page.getByRole("dialog", { name: "Backend Developer" });
  await details.getByLabel("Listing status").selectOption("PUBLISHED");
  await details.getByRole("button", { name: "Publish listing" }).click();
  await page.getByText("Opportunity published", { exact: true }).waitFor();
  await details.getByText("This opportunity is published for members.", { exact: true }).waitFor();

  const publishRequest = getApiRequests().find((request) =>
    request.method === "PATCH" && request.pathname === "/api/v1/admin/opportunities/draft-backend-developer",
  );
  assert.ok(publishRequest, "publishing should use the existing update endpoint");
  assert.equal(publishRequest.body.status, "PUBLISHED");

  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs",
    "STUDENT",
  );
  await page.waitForTimeout(750);
  assert.ok(await page.getByTestId("grid-public-jobs").count(), "member Jobs cards should load");
  const memberListing = page.getByTestId("grid-public-jobs").getByText("Backend Developer", { exact: true });
  await page.waitForTimeout(750);
  assert.ok(
    await memberListing.count(),
    `published opportunity should appear in Jobs; url=${page.url()} requests=${JSON.stringify(getApiRequests())}`,
  );
});

test("admin search, status filter, and row size use the filtered list API", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=ADMIN&route=%2Fadmin%2Fopportunities",
    "ADMIN",
  );
  await page.getByText("Listings", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("text-page-title").textContent(), "Opportunity management");
  assert.equal(await page.getByText("JKCF Portal · Staff workspace", { exact: true }).count(), 0);
  assert.equal(await page.getByText("Keep pathways to meaningful work current, complete, and ready for the community.", { exact: true }).count(), 0);
  assert.equal(await page.getByText("Published opportunities send members to the organization’s external application page. The portal does not accept or track applications.", { exact: true }).count(), 0);
  const summaryBounds = await page.getByLabel("Opportunity summary").boundingBox();
  const viewport = page.viewportSize();
  assert.ok(
    summaryBounds && viewport &&
      summaryBounds.x >= 16 &&
      viewport.width - summaryBounds.x - summaryBounds.width >= 16 &&
      summaryBounds.y > 0,
    "summary cards should have top and side spacing",
  );
  const summaryCards = await page.getByLabel("Opportunity summary").locator(":scope > div").evaluateAll((cards) =>
    cards.map((card) => {
      const bounds = card.getBoundingClientRect();
      return { x: bounds.x, y: bounds.y, width: bounds.width };
    }),
  );
  assert.equal(summaryCards.length, 4);
  assert.ok(
    summaryCards.every((card) => Math.abs(card.y - summaryCards[0].y) < 1),
    "all four summary cards should fit on one row",
  );

  await page.getByLabel("Rows per page").selectOption("15");
  await page.getByPlaceholder("Search title or organization").fill("northstar");
  await page.getByLabel("Filter by status").selectOption("DRAFT");
  await page.getByText("No matching opportunities").waitFor();

  let currentUrl = new URL(page.url());
  assert.equal(currentUrl.searchParams.get("search"), "northstar");
  assert.equal(currentUrl.searchParams.get("status"), "DRAFT");
  assert.equal(currentUrl.searchParams.get("pageSize"), "15");

  assert.ok(
    getApiRequests().some((request) =>
      request.pathname === "/api/v1/admin/opportunities" &&
      request.query.search === "northstar" &&
      request.query.status === "DRAFT" &&
      request.query.page === "1" &&
      request.query.pageSize === "15",
    ),
    "search, status, page, and selected row size should be sent to the API",
  );

  await page.goBack();
  await page.waitForFunction(() => new URLSearchParams(window.location.search).get("status") === null);
  assert.equal(await page.getByLabel("Filter by status").inputValue(), "");
  assert.equal(await page.getByPlaceholder("Search title or organization").inputValue(), "northstar");

  await page.goForward();
  await page.waitForFunction(() => new URLSearchParams(window.location.search).get("status") === "DRAFT");
  assert.equal(await page.getByLabel("Filter by status").inputValue(), "DRAFT");
});

test("the member Opportunities item stays active on an opportunity detail page", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fjobs%2Fjob-1",
    "STUDENT",
  );

  await page.getByTestId("heading-job-detail-job-1").waitFor();
  assert.equal(await page.locator('nav a[href="/jobs"]').first().getAttribute("aria-current"), "page");
});

for (const role of ["SUPER_ADMIN", "ADMIN"]) {
  test(`${role} can open the Manage Opportunities page`, async () => {
    await page.close();
    await openPage(
      "UTC",
      `/tests/super-admin-harness.html?role=${role}&route=%2Fdashboard`,
      role,
    );

    const manageLink = page.getByTestId("link-nav-manage-opportunities");
    await manageLink.waitFor();
    assert.equal(await manageLink.getAttribute("href"), "/admin/opportunities");
    await manageLink.click();
    await page.waitForFunction(() => window.location.pathname === "/admin/opportunities");
    await page.getByTestId("text-page-title").waitFor();
    assert.equal(await page.getByTestId("text-page-title").textContent(), "Opportunity management");
  });
}

test("members do not see or open Manage Opportunities", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fdashboard",
    "STUDENT",
  );
  assert.equal(await page.getByTestId("link-nav-manage-opportunities").count(), 0);

  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=STUDENT&route=%2Fadmin%2Fopportunities",
    "STUDENT",
  );
  await page.waitForFunction(() => window.location.pathname === "/dashboard");
  assert.equal(await page.getByTestId("text-page-title").count(), 0);
});

test("other internal roles remain restricted to their assigned workspaces", async () => {
  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=OPERATOR&route=%2Fjobs",
    "OPERATOR",
  );
  await page.waitForFunction(() => window.location.pathname === "/events");
  assert.equal(await page.getByTestId("link-nav-opportunities").count(), 0);

  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=REVIEWER&route=%2Fevents",
    "REVIEWER",
  );
  await page.waitForFunction(() => window.location.pathname === "/admin/registrations");
  assert.equal(await page.getByTestId("link-nav-events").count(), 0);

  await page.close();
  await openPage(
    "UTC",
    "/tests/super-admin-harness.html?role=SUPPORT&route=%2Fjobs",
    "SUPPORT",
  );
  await page.waitForFunction(() => window.location.pathname === "/directory");
  assert.equal(await page.getByTestId("link-nav-opportunities").count(), 0);
});
