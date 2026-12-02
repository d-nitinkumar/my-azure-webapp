import assert from "node:assert/strict";
import { test } from "node:test";
import {
  failNextRequest,
  getApiRequests,
  openPage,
  page,
} from "../support/search-browser-harness.mjs";

async function assertWithinViewport(locator, viewportWidth) {
  await locator.scrollIntoViewIfNeeded();
  const bounds = await locator.boundingBox();
  assert.ok(bounds, "Expected the registration control to have visible bounds");
  assert.ok(bounds.x >= 0, `Control starts outside the viewport at x=${bounds.x}`);
  assert.ok(
    bounds.x + bounds.width <= viewportWidth + 1,
    `Control ends outside the viewport at x=${bounds.x + bounds.width}`,
  );
}

test("external dashboard explains an outage and recovers after retry", async () => {
  failNextRequest("/api/v1/dashboard");
  await page.getByTestId("test-page-dashboard").click();

  const failure = page.getByTestId("status-external-dashboard-error");
  await failure.waitFor();
  assert.match(await failure.textContent(), /temporarily unavailable/i);
  assert.equal(
    await page.getByTestId("button-retry-external-dashboard").isDisabled(),
    false,
  );

  await page.getByTestId("button-retry-external-dashboard").click();
  await page.getByTestId("text-dashboard-greeting").waitFor();
  assert.match(
    await page.getByTestId("text-dashboard-greeting").textContent(),
    /Search/,
  );
  await page.getByTestId("card-member-dashboard-event-event-2").waitFor();
  await page.getByTestId("card-member-dashboard-job-job-1").waitFor();
  assert.equal(await page.getByTestId("link-member-dashboard-job-job-1").getAttribute("href"), "/jobs/job-1");
});

test("external profile hides account data during session failure and recovers on retry", async () => {
  await page.close();
  failNextRequest("/api/v1/auth/me");
  await openPage("UTC", "/tests/profile-harness.html");

  const failure = page.getByTestId("status-profile-load-error");
  await failure.waitFor();
  assert.match(await failure.textContent(), /could not load your profile/i);
  assert.equal(await page.getByTestId("text-profile-email").count(), 0);

  await page.getByTestId("test-refresh-auth").click();
  await page.getByTestId("text-profile-email").waitFor();
  assert.equal(
    await page.getByTestId("text-profile-email").textContent(),
    "search-tests@example.org",
  );
  assert.equal(
    await page.getByTestId("text-profile-mobile").textContent(),
    "+1 555 0100",
  );
  assert.equal(await page.getByTestId("text-profile-name").textContent(), "Search Tester");
  assert.equal(
    await page.getByTestId("text-profile-email").locator("a").getAttribute("href"),
    "mailto:search-tests@example.org",
  );
  assert.equal(await page.getByTestId("button-edit-profile").count(), 1);
  assert.equal(
    await page.getByTestId("text-header-user-name").textContent(),
    "Search Tester",
  );
  assert.doesNotMatch(await page.locator("body").textContent(), /Maya Okafor|Maya Rodriguez/);
});

test("unknown routes provide a working return link", async () => {
  await page.goto(new URL("/route-that-does-not-exist", page.url()).toString());
  await page.getByTestId("page-not-found").waitFor();
  assert.equal(await page.getByTestId("link-not-found-portal").getAttribute("href"), "/");
  assert.match(await page.getByTestId("page-not-found").textContent(), /couldn’t find that page/i);
});

test("external member profile saves through the existing profile API", async () => {
  await page.close();
  await openPage("UTC", "/tests/profile-harness.html");
  await page.getByTestId("button-edit-profile").waitFor();
  assert.equal(await page.getByTestId("input-profile-location").count(), 0);
  await page.getByTestId("button-edit-profile").click();
  await page.getByTestId("input-profile-location").waitFor();
  await page.getByTestId("input-profile-location").fill("Oakland, CA");

  const updateRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/v1/profile" && request.method() === "PATCH";
  });
  await page.getByTestId("button-save-profile").click();

  const request = await updateRequest;
  assert.equal(request.postDataJSON().location, "Oakland, CA");
  await page.getByTestId("status-profile-saved").waitFor();
  assert.equal(await page.getByTestId("input-profile-location").count(), 0);
});

test("external member profile allows blank optional details without a runtime error", async () => {
  await page.close();
  await openPage("UTC", "/tests/profile-harness.html");
  await page.getByTestId("button-edit-profile").click();
  await page.getByTestId("input-profile-name").fill("");
  await page.getByTestId("input-profile-role").fill("");
  await page.getByTestId("input-profile-location").fill("");

  const updateRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/v1/profile" && request.method() === "PATCH";
  });
  await page.getByTestId("button-save-profile").click();

  const request = await updateRequest;
  assert.deepEqual(
    {
      name: request.postDataJSON().name,
      role: request.postDataJSON().role,
      location: request.postDataJSON().location,
    },
    { name: "", role: "", location: "" },
  );
  await page.getByTestId("status-profile-saved").waitFor();
  assert.equal(await page.getByTestId("status-profile-save-error").count(), 0);
});

test("internal member profile can be edited and saved through the same profile API", async () => {
  await page.close();
  await openPage("UTC", "/tests/profile-harness.html", "REVIEWER");
  await page.getByTestId("button-edit-profile").waitFor();
  assert.match(await page.locator("body").textContent(), /JKCF staff member/);
  assert.equal(await page.getByTestId("textarea-profile-bio").count(), 0);

  await page.getByTestId("button-edit-profile").click();
  await page.getByTestId("textarea-profile-bio").fill("I support JKCF member services.");
  const updateRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/v1/profile" && request.method() === "PATCH";
  });
  await page.getByTestId("button-save-profile").click();
  const request = await updateRequest;
  assert.equal(request.postDataJSON().bio, "I support JKCF member services.");
  await page.getByTestId("status-profile-saved").waitFor();
});

test("external dashboard greeting and header show the full saved profile name", async () => {
  await page.close();
  await openPage("UTC", "/tests/profile-harness.html", "STUDENT");
  await page.getByTestId("test-show-dashboard").click();

  assert.equal(
    await page.getByTestId("text-dashboard-greeting").textContent(),
    "Welcome back, Search Tester.",
  );
  assert.equal(
    await page.getByTestId("text-header-user-name").textContent(),
    "Search Tester",
  );
});

test("internal dashboard greeting and header show the full saved profile name", async () => {
  await page.close();
  await openPage("UTC", "/tests/profile-harness.html", "REVIEWER");
  await page.getByTestId("test-show-dashboard").click();

  assert.equal(
    await page.getByTestId("text-dashboard-greeting").textContent(),
    "Welcome back, Search Tester.",
  );
  assert.equal(
    await page.getByTestId("text-header-user-name").textContent(),
    "Search Tester",
  );
  assert.doesNotMatch(
    await page.getByTestId("text-dashboard-greeting").textContent(),
    /@/,
  );
});

test("external members can open the events list", async () => {
  await page.close();
  await openPage("UTC", "/events", "STUDENT");
  await page.getByRole("heading", { name: "Events" }).waitFor();
  await page.getByText("Community welcome gathering").waitFor();
  assert.equal(await page.getByTestId("event-month-event-1").textContent(), "Nov");
  assert.equal(await page.getByTestId("event-day-event-1").textContent(), "12");
  assert.doesNotMatch(await page.locator("body").textContent(), /Invalid Date|UNDEFINED 2025/i);
  assert.equal(await page.getByRole("button", { name: /host an event/i }).count(), 0);
});

test("events list shows a clear message when no events are available", async () => {
  await page.close();
  await openPage("UTC", "/events", "STUDENT");
  await page.route("**/api/v1/events*", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([]),
  }));
  await page.reload();

  const emptyState = page.getByTestId("status-events-empty");
  await emptyState.waitFor();
  assert.match(await emptyState.textContent(), /no events available/i);
  assert.match(await emptyState.textContent(), /community events will appear here/i);
});

test("events search explains when no events match the search", async () => {
  await page.close();
  await openPage("UTC", "/events", "STUDENT");
  await page.locator("#events-search").fill("no event has this name");

  const emptyState = page.getByTestId("status-event-search-empty");
  await emptyState.waitFor();
  assert.match(await emptyState.textContent(), /no search results/i);
  assert.match(await emptyState.textContent(), /no events match/i);
});

test("external members can register for an event and see the refreshed attendee count", async () => {
  await page.close();
  await openPage("UTC", "/events", "STUDENT");
  const registrationRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/v1/events/event-4/registrations" && request.method() === "POST";
  });

  await page.getByTestId("button-register-event-event-4").click();
  const request = await registrationRequest;
  assert.equal(request.method(), "POST");
  await page.getByTestId("button-register-event-event-4").getByText("Registered").waitFor();
  assert.equal(await page.getByTestId("event-attendee-count-event-4").count(), 0);
});

test("internal members do not see event registration buttons", async () => {
  await page.close();
  await openPage("UTC", "/events", "ADMIN");
  assert.equal(await page.getByTestId("button-register-event-event-1").count(), 0);
});

test("desktop event filters keep search compact and place date labels beside inputs", async () => {
  await page.close();
  await openPage("UTC", "/events", "STUDENT");
  await page.setViewportSize({ width: 1440, height: 900 });

  const filterBox = await page.getByRole("region", { name: "Filter events" }).boundingBox();
  const searchBox = await page.locator("#events-search").boundingBox();
  const fromLabel = await page.getByText("From", { exact: true }).boundingBox();
  const fromDate = await page.getByTestId("input-event-date-from").boundingBox();

  assert.ok(filterBox && searchBox && fromLabel && fromDate);
  assert.ok(searchBox.width < filterBox.width * 0.4);
  assert.ok(fromLabel.x + fromLabel.width < fromDate.x);
});

test("approved external members can open the Directory from navigation", async () => {
  await page.close();
  await openPage("UTC", "/dashboard", "STUDENT");
  await page.getByRole("link", { name: "Directory" }).click();
  await page.getByRole("heading", { name: "Find your people, nearby." }).waitFor();
  await page.getByText("Amina Okafor", { exact: true }).first().waitFor();
});

test("roles without directory access do not see the Directory navigation item", async () => {
  await page.close();
  await openPage("UTC", "/dashboard", "REVIEWER");
  assert.equal(await page.getByRole("link", { name: "Directory" }).count(), 0);
});

test("Past Events shows all events before today and can return to the full list", async () => {
  await page.close();
  await openPage("UTC", "/events", "STUDENT");
  await page.getByRole("heading", { name: "Events" }).waitFor();
  await page.clock.install({ time: new Date("2026-11-18T12:00:00Z") });

  await page.getByRole("button", { name: "Past Events" }).click();
  await page.getByRole("heading", { name: "Community welcome gathering", exact: true }).waitFor();
  await page.getByRole("heading", { name: "Career stories from alumni", exact: true }).waitFor({ state: "hidden" });
  await page.getByRole("heading", { name: "Community study hall", exact: true }).waitFor({ state: "hidden" });

  await page.getByRole("button", { name: "All Events" }).click();
  await page.getByRole("heading", { name: "Career stories from alumni", exact: true }).waitFor();
  await page.getByRole("heading", { name: "Community study hall", exact: true }).waitFor();
});

test("authorized staff can create an event from the Host an Event form", async () => {
  await page.close();
  await openPage("UTC", "/events", "ADMIN");
  await page.clock.install({ time: new Date("2026-11-19T12:00:00Z") });
  await page.getByTestId("button-host-event").click();
  await page.getByTestId("dialog-create-event").waitFor();
  assert.equal(await page.getByTestId("input-event-time").getAttribute("type"), "text");
  assert.equal(
    await page.getByTestId("input-event-time").getAttribute("placeholder"),
    "HH:mm (24-hour)",
  );
  await page.getByTestId("input-event-title").fill("New member workshop");
  await page.getByTestId("input-event-type").fill("Workshop");
  await page.getByTestId("input-event-date").fill("2026-12-05");
  await page.getByTestId("input-event-time").fill("14:30");
  await page.getByTestId("input-event-location").fill("Community Center");
  await page.getByTestId("textarea-event-description").fill("A workshop for new community members.");

  const createRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/v1/events" && request.method() === "POST";
  });
  await page.getByTestId("button-submit-event").click();
  const request = await createRequest;
  assert.deepEqual(request.postDataJSON(), {
    title: "New member workshop",
    type: "Workshop",
    date: "2026-12-05",
    time: "14:30",
    location: "Community Center",
    isVirtual: false,
    description: "A workshop for new community members.",
  });
  await page.getByTestId("dialog-create-event").waitFor({ state: "hidden" });
  await page.getByText("New member workshop").waitFor();
});

test("event managers see the saved registration count without audit metadata", async () => {
  await openPage("UTC", "/events", "ADMIN");
  assert.equal(await page.getByTestId("event-audit-event-1").count(), 0);
  assert.match(
    await page.getByTestId("event-registration-count-event-1").textContent(),
    /5 registrations/,
  );
});

test("event form rejects past schedules and non-24-hour times", async () => {
  await page.close();
  await openPage("UTC", "/events", "ADMIN");
  await page.clock.install({ time: new Date("2026-11-19T12:00:00Z") });
  await page.getByTestId("button-host-event").click();
  await page.getByTestId("dialog-create-event").waitFor();
  await page.getByTestId("input-event-title").fill("Schedule validation");
  await page.getByTestId("input-event-date").fill("2026-11-18");
  await page.getByTestId("input-event-time").fill("13:00");
  await page.getByTestId("input-event-location").fill("Community Center");
  await page.getByTestId("textarea-event-description").fill("Testing event schedule validation.");

  await page.getByTestId("button-submit-event").click();
  await page.getByText("Choose today or a future date.").waitFor();

  await page.getByTestId("input-event-date").fill("2026-11-19");
  await page.getByTestId("input-event-time").fill("11:59");
  await page.getByTestId("button-submit-event").click();
  await page.getByText("Choose a time that has not passed.").waitFor();

  await page.getByTestId("input-event-time").fill("26:00");
  await page.getByTestId("button-submit-event").click();
  await page.getByText("Use 24-hour time in HH:mm format (for example, 18:30).").waitFor();
  assert.equal(
    getApiRequests().some((request) => request.pathname === "/api/v1/events" && request.method === "POST"),
    false,
  );
});

test("event creation shows missing field messages in the modal without calling the API", async () => {
  await page.close();
  await openPage("UTC", "/events", "ADMIN");
  await page.getByTestId("button-host-event").click();
  await page.getByTestId("dialog-create-event").waitFor();
  await page.getByTestId("button-submit-event").click();
  await page.getByTestId("status-event-form-error").waitFor();
  assert.equal(
    await page.getByTestId("status-event-form-error").textContent(),
    "Complete the required fields highlighted below.",
  );
  await page.getByText("Enter an event name.").waitFor();
  await page.getByText("Choose a valid event date.").waitFor();
  await page.getByText("Enter an event time.").waitFor();
  await page.getByText("Enter a location.").waitFor();
  await page.getByText("Enter an event description.").waitFor();
  assert.equal(
    getApiRequests().some((request) => request.pathname === "/api/v1/events" && request.method === "POST"),
    false,
  );
});

test("event managers can close registration, edit an event, and delete it", async () => {
  await page.close();
  await openPage("UTC", "/events", "ADMIN");

  const toggleRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/v1/events/event-1" && request.method() === "PATCH";
  });
  await page.getByTestId("button-toggle-registration-event-1").click();
  assert.deepEqual((await toggleRequest).postDataJSON(), { registrationEnabled: false });

  await page.getByTestId("button-edit-event-event-1").click();
  await page.getByTestId("dialog-update-event").waitFor();
  await page.getByTestId("input-event-title").fill("Updated community gathering");
  const updateRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/v1/events/event-1" && request.method() === "PATCH";
  });
  await page.getByTestId("button-submit-event").click();
  assert.equal((await updateRequest).postDataJSON().title, "Updated community gathering");
  await page.getByTestId("dialog-update-event").waitFor({ state: "hidden" });

  await page.getByTestId("button-delete-event-event-1").click();
  await page.getByText(/the registrations associated with it/i).waitFor();
  const deleteRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === "/api/v1/events/event-1" && request.method() === "DELETE";
  });
  await page.getByTestId("button-confirm-delete-event-event-1").click();
  assert.equal((await deleteRequest).method(), "DELETE");
  await page.getByRole("heading", { name: "Updated community gathering", exact: true }).waitFor({ state: "hidden" });
});

test("homepage email form starts the single sign-in flow without a separate login button", async () => {
  await page.close();
  await openPage("UTC", "/");

  const emailInput = page.getByTestId("input-member-login-email");
  await emailInput.waitFor();
  assert.equal(await page.getByTestId("label-member-login").textContent(), "Member login");
  await page.getByTestId("button-member-login-submit").waitFor();
  assert.equal(await page.getByRole("button", { name: /log in/i }).count(), 0);

  let submittedEmail;
  await page.route("**/api/v1/auth/login", async (route) => {
    submittedEmail = route.request().postDataJSON().email;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ authorizationUrl: "https://login.example.test/authorize" }),
    });
  });
  await page.route("https://login.example.test/**", (route) => route.abort());
  const authorizationRequest = page.waitForRequest(
    (request) => request.url() === "https://login.example.test/authorize",
  );

  await emailInput.fill("employee@company.example.test");
  await emailInput.press("Enter");
  await authorizationRequest;
  assert.equal(submittedEmail, "employee@company.example.test");
});

test("homepage member login arrow submits the entered email", async () => {
  await page.close();
  await openPage("UTC", "/");

  let submittedEmail;
  await page.route("**/api/v1/auth/login", async (route) => {
    submittedEmail = route.request().postDataJSON().email;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ authorizationUrl: "https://login.example.test/authorize" }),
    });
  });
  await page.route("https://login.example.test/**", (route) => route.abort());
  const authorizationRequest = page.waitForRequest(
    (request) => request.url() === "https://login.example.test/authorize",
  );

  await page.getByTestId("input-member-login-email").fill("member@example.test");
  await page.getByTestId("button-member-login-submit").click();
  await authorizationRequest;
  assert.equal(submittedEmail, "member@example.test");
});

test("homepage lower member access form starts the same sign-in flow", async () => {
  await page.close();
  await openPage("UTC", "/");

  let submittedEmail;
  await page.route("**/api/v1/auth/login", async (route) => {
    submittedEmail = route.request().postDataJSON().email;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ authorizationUrl: "https://login.example.test/authorize" }),
    });
  });
  await page.route("https://login.example.test/**", (route) => route.abort());
  const authorizationRequest = page.waitForRequest(
    (request) => request.url() === "https://login.example.test/authorize",
  );

  await page.getByTestId("input-member-access-email").fill("alumni@example.test");
  await page.getByTestId("button-member-access-submit").click();
  await authorizationRequest;
  assert.equal(submittedEmail, "alumni@example.test");
});

test("legacy sign-in URL returns to the homepage and preserves the sign-in error", async () => {
  await page.close();
  await openPage("UTC", "/sign-in?authError=workforce");

  await page.waitForURL((url) => url.pathname === "/" && url.searchParams.get("authError") === "workforce");
  await page.getByTestId("input-member-login-email").waitFor();
  assert.match(await page.getByRole("alert").textContent(), /Workforce sign-in is not configured/i);
  assert.equal(await page.getByTestId("link-landing-join-header").count(), 1);
});

test("Join registration fits desktop and phone layouts and submits after CAPTCHA verification", async () => {
  await page.close();
  await openPage("UTC", "/", "ANONYMOUS");
  await page.setViewportSize({ width: 1024, height: 900 });

  let captchaVerificationBody;
  let registrationBody;
  let registrationPostCount = 0;

  await page.route(/\/api\/v1\/registration\/captcha$/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        challengeId: "challenge-1",
        imageDataUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='80'%3E%3Ctext x='20' y='50'%3EABC123%3C/text%3E%3C/svg%3E",
        altText: "CAPTCHA verification challenge",
      }),
    });
  });
  await page.route(/\/api\/v1\/registration\/captcha\/verify$/, async (route) => {
    captchaVerificationBody = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ captchaVerificationToken: "verified-token" }),
    });
  });
  await page.route(/\/api\/v1\/registration$/, async (route) => {
    registrationPostCount += 1;
    registrationBody = route.request().postDataJSON();
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ id: "application-1", approvalStatus: "PENDING" }),
    });
  });

  await page.getByTestId("link-landing-join-header").click();
  await page.getByTestId("button-close-registration").waitFor();
  assert.equal(new URL(page.url()).pathname, "/");
  assert.equal(new URL(page.url()).searchParams.get("registration"), "1");

  const registrationDialog = page.getByRole("dialog").first();
  const registrationLayout = registrationDialog.locator(".registration-layout");
  const communitySidebar = registrationDialog.locator(".registration-community");
  assert.equal(
    await registrationLayout.evaluate((element) => getComputedStyle(element).display),
    "grid",
  );
  assert.equal(
    await registrationLayout.evaluate(
      (element) => getComputedStyle(element).gridTemplateColumns.split(/\s+/).length,
    ),
    2,
    "Desktop registration keeps its two-panel layout",
  );
  assert.notEqual(
    await communitySidebar.evaluate((element) => getComputedStyle(element).display),
    "none",
  );

  const phoneWidth = 390;
  await page.setViewportSize({ width: phoneWidth, height: 844 });
  assert.equal(
    await communitySidebar.evaluate((element) => getComputedStyle(element).display),
    "none",
    "The illustration sidebar is hidden on phones",
  );
  const assertNoHorizontalOverflow = async () => {
    const widths = await page.evaluate(() => ({
      viewport: window.innerWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth,
    }));
    assert.ok(
      widths.document <= widths.viewport && widths.body <= widths.viewport,
      `Registration overflows horizontally: ${JSON.stringify(widths)}`,
    );
  };

  const phoneControls = [
    registrationDialog.getByLabel("First name"),
    registrationDialog.getByLabel("Last name"),
    registrationDialog.getByLabel("Email address"),
    registrationDialog.getByLabel("Mobile number"),
    registrationDialog.getByLabel("School or organization"),
    registrationDialog.getByRole("checkbox"),
    registrationDialog.getByTestId("button-close-registration"),
    registrationDialog.getByRole("button", { name: "Cancel" }),
    registrationDialog.getByRole("button", { name: "Submit application" }),
  ];
  for (const control of phoneControls) {
    await assertWithinViewport(control, phoneWidth);
    await assertNoHorizontalOverflow();
  }

  await registrationDialog.getByLabel("First name").fill("Avery");
  await registrationDialog.getByLabel("Last name").fill("Rivera");
  await registrationDialog.getByLabel("Email address").fill("avery@example.test");
  await registrationDialog.getByLabel("Mobile number").fill("+1 555 0123");
  await registrationDialog.getByLabel("School or organization").fill("North Star Academy");
  await registrationDialog.getByRole("checkbox").check();
  await registrationDialog.getByRole("button", { name: "Submit application" }).click();

  await page.getByRole("heading", { name: "Verify before you continue" }).waitFor();
  assert.equal(registrationPostCount, 0);
  await assertNoHorizontalOverflow();
  const captchaImage = page.getByAltText("CAPTCHA verification challenge");
  const captchaAnswer = page.getByLabel("Enter the text from the image");
  const captchaRefresh = page.getByRole("button", { name: "Load a new CAPTCHA image" });
  const captchaVerify = page.getByRole("button", { name: "Verify" });
  for (const control of [captchaImage, captchaAnswer, captchaRefresh, captchaVerify]) {
    await assertWithinViewport(control, phoneWidth);
    await assertNoHorizontalOverflow();
  }

  await page.getByLabel("Enter the text from the image").fill("ABC123");
  await assertWithinViewport(captchaVerify, phoneWidth);
  await assertNoHorizontalOverflow();
  await page.getByRole("button", { name: "Verify" }).click();
  await page.getByRole("heading", { name: "Application submitted successfully" }).waitFor();

  assert.deepEqual(captchaVerificationBody, { challengeId: "challenge-1", answer: "ABC123" });
  assert.deepEqual(registrationBody, {
    firstName: "Avery",
    lastName: "Rivera",
    email: "avery@example.test",
    mobileNumber: "+1 555 0123",
    organizationName: "North Star Academy",
    termsAccepted: true,
    captchaVerificationToken: "verified-token",
  });
  assert.equal(registrationPostCount, 1);

  await page.getByRole("button", { name: "Close and return to the community" }).click();
  await page.waitForURL((url) => url.pathname === "/" && url.searchParams.get("registration") !== "1");
  await page.getByTestId("input-member-login-email").waitFor();
});

test("a failed CAPTCHA keeps application details for a verified retry", async () => {
  await page.close();
  await openPage("UTC", "/", "ANONYMOUS");

  let challengeCount = 0;
  let verificationCount = 0;
  let registrationPostCount = 0;
  let registrationBody;

  await page.route(/\/api\/v1\/registration\/captcha$/, async (route) => {
    challengeCount += 1;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        challengeId: `challenge-${challengeCount}`,
        imageDataUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='80'%3E%3Ctext x='20' y='50'%3EABC123%3C/text%3E%3C/svg%3E",
        altText: `CAPTCHA challenge ${challengeCount}`,
      }),
    });
  });
  await page.route(/\/api\/v1\/registration\/captcha\/verify$/, async (route) => {
    verificationCount += 1;
    if (verificationCount === 1) {
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({ error: "Invalid or expired CAPTCHA." }),
      });
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ captchaVerificationToken: "retry-verified-token" }),
    });
  });
  await page.route(/\/api\/v1\/registration$/, async (route) => {
    registrationPostCount += 1;
    registrationBody = route.request().postDataJSON();
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ id: "application-after-retry", approvalStatus: "PENDING" }),
    });
  });

  await page.getByTestId("link-landing-join-header").click();
  await page.getByTestId("button-close-registration").waitFor();
  const firstNameInput = page.locator('input[autocomplete="given-name"]');
  const lastNameInput = page.locator('input[autocomplete="family-name"]');
  const emailInput = page.locator('input.registration-input[autocomplete="email"]');
  const mobileInput = page.locator('input[autocomplete="tel"]');
  const organizationInput = page.locator('input[autocomplete="organization"]');
  const termsCheckbox = page.locator(".registration-checkbox");
  const applicationSubmitButton = page.getByRole("button", { name: "Submit application" });
  await firstNameInput.fill("Jordan");
  await lastNameInput.fill("Lee");
  await emailInput.fill("jordan@example.test");
  await mobileInput.fill("+1 555 0188");
  await organizationInput.fill("Evergreen College");
  await termsCheckbox.check();
  await applicationSubmitButton.click();

  await page.getByRole("img", { name: "CAPTCHA challenge 1" }).waitFor();
  await page.getByLabel("Enter the text from the image").fill("WRONG1");
  await page.getByRole("button", { name: "Verify" }).click();
  const captchaError = page.getByRole("alert").filter({ hasText: /did not match or has expired/i });
  await captchaError.waitFor();

  assert.equal(registrationPostCount, 0);
  assert.equal(challengeCount, 1);
  assert.equal(await firstNameInput.inputValue(), "Jordan");
  assert.equal(await lastNameInput.inputValue(), "Lee");
  assert.equal(await emailInput.inputValue(), "jordan@example.test");
  assert.equal(await mobileInput.inputValue(), "+1 555 0188");
  assert.equal(await organizationInput.inputValue(), "Evergreen College");
  assert.equal(await termsCheckbox.isChecked(), true);

  await page.getByRole("button", { name: "Load a new CAPTCHA image" }).click();
  await page.getByRole("img", { name: "CAPTCHA challenge 2" }).waitFor();
  assert.equal(challengeCount, 2);
  assert.equal(await page.getByLabel("Enter the text from the image").inputValue(), "");

  await page.getByLabel("Enter the text from the image").fill("RIGHT2");
  await page.getByRole("button", { name: "Verify" }).click();
  await page.getByRole("heading", { name: "Application submitted successfully" }).waitFor();

  assert.equal(verificationCount, 2);
  assert.equal(registrationPostCount, 1);
  assert.deepEqual(registrationBody, {
    firstName: "Jordan",
    lastName: "Lee",
    email: "jordan@example.test",
    mobileNumber: "+1 555 0188",
    organizationName: "Evergreen College",
    termsAccepted: true,
    captchaVerificationToken: "retry-verified-token",
  });
});

test("browser back closes the registration modal and preserves the landing page", async () => {
  await page.close();
  await openPage("UTC", "/", "ANONYMOUS");

  await page.getByTestId("link-landing-join").click();
  await page.getByTestId("button-close-registration").waitFor();
  await page.goBack();

  await page.getByTestId("input-member-login-email").waitFor();
  assert.equal(new URL(page.url()).pathname, "/");
  assert.equal(new URL(page.url()).searchParams.has("registration"), false);
});

test("legacy registration URLs open the homepage modal instead of a standalone page", async () => {
  for (const legacyPath of ["/registration", "/registration/form", "/sign-up"]) {
    await page.close();
    await openPage("UTC", legacyPath, "ANONYMOUS");

    await page.getByTestId("button-close-registration").waitFor();
    assert.equal(new URL(page.url()).pathname, "/");
    assert.equal(new URL(page.url()).searchParams.get("registration"), "1");
  }
});
