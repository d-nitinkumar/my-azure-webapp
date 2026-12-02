/** @typedef {import("../src/api-client/generated/api.schemas.ts").AuthMeResponse} AuthMeResponse */
/** @typedef {import("../src/api-client/generated/api.schemas.ts").DashboardSummary} DashboardSummary */
/** @typedef {import("../src/api-client/generated/api.schemas.ts").DirectoryMember} DirectoryMember */
/** @typedef {import("../src/api-client/generated/api.schemas.ts").DirectoryResponse} DirectoryResponse */
/** @typedef {import("../src/api-client/generated/api.schemas.ts").Event} Event */
/** @typedef {import("../src/api-client/generated/api.schemas.ts").EventRegistrationConfirmation} EventRegistrationConfirmation */
/** @typedef {import("../src/api-client/generated/api.schemas.ts").Job} Job */
/** @typedef {import("../src/api-client/generated/api.schemas.ts").Profile} Profile */
/** @typedef {import("../src/api-client/generated/api.schemas.ts").AdminOpportunityPage} AdminOpportunityPage */
/** @typedef {import("../src/api-client/generated/api.schemas.ts").OpportunitySummary} OpportunitySummary */

/** @type {Profile} */
const memberProfile = {
  id: "search-test-member",
  name: "Search Tester",
  role: "Scholar",
  location: "Chicago, IL",
  bio: "A member of the community.",
  interests: ["Mentorship", "Education"],
  graduationYear: 2024,
  avatarUrl: null,
  completion: 80,
  context: "Member since 2024",
};

/** @type {DirectoryMember[]} */
const members = [
  {
    id: "member-1",
    name: "Amina Okafor",
    role: "Alumni",
    location: "Chicago, IL",
    bio: "Works with community organizations to expand access to education.",
    latitude: 41.8781,
    longitude: -87.6298,
  },
  {
    id: "member-2",
    name: "Jon Bell",
    role: "Alumni",
    location: "San Francisco, CA",
    bio: "Designs tools that help people connect.",
    latitude: 37.7749,
    longitude: -122.4194,
  },
  {
    id: "member-3",
    name: "Priya Shah",
    role: "Scholar",
    location: "Berkeley, CA",
    bio: "Studies climate and public health.",
    latitude: 37.8715,
    longitude: -122.273,
  },
  {
    id: "member-4",
    name: "Theo Mensah",
    role: "Alumni",
    location: "Oakland, CA",
    bio: "Builds partnerships across education organizations.",
    latitude: 37.8044,
    longitude: -122.2712,
  },
  {
    id: "member-5",
    name: "Leila Hassan",
    role: "Student",
    location: "Chicago, IL",
    bio: "Explores public policy and neighborhood programs.",
  },
  {
    id: "member-6",
    name: "Marco Rivera",
    role: "Community partner",
    location: "Austin, TX",
    bio: "Supports student mentoring and career development.",
  },
  {
    id: "member-7",
    name: "Ruth Kim",
    role: "Scholar",
    location: "Seattle, WA",
    bio: "Connects research teams with local communities.",
  },
  {
    id: "member-8",
    name: "Nia Carter",
    role: "Student",
    location: "New York, NY",
    bio: "Interested in civic design and public service.",
  },
].map((member, index) => ({
  ...member,
  graduationYear: 2016 + index,
  avatarUrl: null,
  verified: index % 2 === 0,
  latitude: member.latitude ?? null,
  longitude: member.longitude ?? null,
  distance: null,
  focus: [],
}));

/** @type {Event[]} */
const events = [
  {
    id: "event-1",
    title: "Community welcome gathering",
    type: "Community",
    date: "2026-11-12",
    time: "6:00 PM",
    location: "Chicago, IL",
    isVirtual: false,
    description: "Meet other members and share what you are working on.",
    attendees: 24,
    registrationCount: 5,
    registrationEnabled: true,
  },
  {
    id: "event-2",
    title: "Career stories from alumni",
    type: "Career",
    date: "2026-11-18",
    time: "12:00 PM",
    location: "Online",
    isVirtual: true,
    description: "Alumni discuss the paths that shaped their careers.",
    attendees: 48,
    registrationCount: 12,
    registrationEnabled: true,
  },
  {
    id: "event-3",
    title: "Community study hall",
    type: "Community",
    date: "2026-11-21",
    time: "3:00 PM",
    location: "Online",
    isVirtual: true,
    description: "A welcoming space for focused work and conversation.",
    attendees: 18,
    registrationCount: 7,
    registrationEnabled: true,
  },
  {
    id: "event-4",
    title: "Career planning workshop",
    type: "Career",
    date: "2026-12-04",
    time: "2:00 PM",
    location: "Online",
    isVirtual: true,
    description: "Explore career goals with support from community members.",
    attendees: 32,
    registrationCount: 2,
    registrationEnabled: true,
  },
];
const registeredEventIds = new Set();

/**
 * @param {Event} event
 * @param {string} testRole
 * @returns {Event | Omit<Event, "attendees" | "registrationCount">}
 */
function visibleEventForRole(event, testRole) {
  if (testRole !== "STUDENT") return event;
  const { attendees: _attendees, registrationCount: _registrationCount, ...externalEvent } = event;
  return externalEvent;
}

/** @param {number} days */
const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

/**
 * @param {Partial<Job> & Pick<Job, "id" | "title" | "company" | "location" | "type" | "posted" | "description" | "tags" | "logo" | "applicationUrl">} job
 * @returns {Job}
 */
function jobFixture(job) {
  return {
    companyLogoUrl: null,
    category: null,
    workMode: "ON_SITE",
    summary: null,
    responsibilities: [],
    requiredSkills: [],
    education: null,
    minExperienceYears: null,
    maxExperienceYears: null,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: null,
    benefits: [],
    vacancies: null,
    applicationStartDate: null,
    applicationDeadline: null,
    contactEmail: null,
    applicationInstructions: null,
    status: "PUBLISHED",
    featured: false,
    publishedAt: null,
    createdAt: daysAgo(3),
    createdBy: null,
    updatedAt: daysAgo(3),
    updatedBy: null,
    ...job,
  };
}

const jobs = [
  jobFixture({
    id: "job-1",
    title: "Community Partnerships Manager",
    company: "Civic Thread",
    location: "Oakland, CA",
    type: "Full-time",
    posted: "2 days ago",
    publishedAt: daysAgo(1),
    description: "Build partnerships with community organizations.",
    tags: ["Community", "Partnerships"],
    logo: "CT",
    applicationUrl: "https://example.org/jobs/community-partnerships",
  }),
  jobFixture({
    id: "job-2",
    title: "Learning Program Coordinator",
    company: "Open Door Learning",
    location: "Chicago, IL",
    type: "Contract",
    posted: "4 days ago",
    createdAt: daysAgo(32),
    description: "Coordinate learning programs for local students.",
    tags: ["Learning", "Programs"],
    logo: "OD",
    applicationUrl: "https://example.org/jobs/learning-programs",
  }),
  jobFixture({
    id: "job-3",
    title: "Data & Insights Fellow",
    company: "Northstar Institute",
    location: "San Francisco, CA",
    type: "Fellowship",
    posted: "1 week ago",
    description: "Turn research into useful insights for communities.",
    tags: ["Data", "Research"],
    logo: "NI",
    applicationUrl: "https://example.org/jobs/data-insights",
  }),
  jobFixture({
    id: "job-4",
    title: "Health Access Program Coordinator",
    company: "Healthy Futures",
    location: "Boston, MA",
    type: "Full-time",
    posted: "5 days ago",
    publishedAt: daysAgo(2),
    minExperienceYears: 3,
    maxExperienceYears: 5,
    description: "Support programs that improve health access.",
    tags: ["Health", "Programs"],
    logo: "HF",
    applicationUrl: "https://example.org/jobs/health-access",
  }),
  jobFixture({
    id: "job-5",
    title: "Content Designer",
    company: "Brightpath",
    location: "Denver, CO",
    type: "Full-time",
    posted: "3 days ago",
    description: "Make useful services easier to understand and navigate.",
    tags: ["Creative"],
    logo: "BP",
    applicationUrl: "https://example.org/jobs/content-designer",
  }),
  jobFixture({
    id: "job-6",
    title: "Digital Product Strategist",
    company: "Civic Commons",
    location: "Seattle, WA",
    type: "Contract",
    posted: "6 days ago",
    description: "Help community teams plan and improve digital services.",
    tags: ["Strategy"],
    logo: "CC",
    applicationUrl: "https://example.org/jobs/product-strategist",
  }),
];

const civicThreadUxJob = jobFixture({
  id: "job-civic-thread-ux",
  title: "Community UX Designer",
  company: "Civic Thread",
  location: "Oakland, CA",
  type: "Full-time",
  posted: "Just posted",
  description: "Design clear, accessible digital tools for neighborhood organizations.",
  tags: ["Design", "Community"],
  logo: "CT",
  applicationUrl: "https://example.org/jobs/community-ux-designer",
});

let draftPublishableOpportunity = jobFixture({
  id: "draft-backend-developer",
  title: "Backend Developer",
  company: "JIMS · IT",
  location: "Delhi",
  type: "Full-time",
  posted: "Draft",
  description: "Build secure, reliable backend services for community programs.",
  tags: ["Engineering"],
  logo: "JI",
  applicationUrl: "https://example.org/apply/backend-developer",
  applicationDeadline: "2026-12-31",
  status: "DRAFT",
});

const draftWithoutApplicationUrl = jobFixture({
  id: "draft-no-application-url",
  title: "Research Coordinator",
  company: "Community Research Institute",
  location: "Remote",
  type: "Full-time",
  posted: "Draft",
  description: "Coordinate community research projects.",
  tags: ["Research"],
  logo: "NF",
  applicationUrl: null,
  status: "DRAFT",
});

const draftWithExpiredDeadline = jobFixture({
  id: "draft-expired-deadline",
  title: "Community Mentor",
  company: "Open Door Learning",
  location: "Chicago, IL",
  type: "Part-time",
  posted: "Draft",
  description: "Support students through a community mentorship program.",
  tags: ["Community"],
  logo: "OD",
  applicationUrl: "https://example.org/apply/community-mentor",
  applicationDeadline: "2026-11-01",
  status: "DRAFT",
});

/** @type {Job[]} */
const createdPublishedOpportunities = [];
const jobApplicationRecords = new Map();

export function resetJobApplicationFixtures() {
  jobApplicationRecords.clear();
}

function applicantCount(opportunityId) {
  return [...jobApplicationRecords.values()].filter((item) => item.opportunityId === opportunityId).length;
}

function adminOpportunities() {
  return [
    ...jobs,
    draftPublishableOpportunity,
    draftWithoutApplicationUrl,
    draftWithExpiredDeadline,
    ...createdPublishedOpportunities,
  ].map((job) => ({ ...job, applicantCount: applicantCount(job.id) }));
}

/** @param {unknown[]} values
 * @param {string} search
 */
function includesText(values, search) {
  const haystack = values
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(search);
}

/** @param {URL} url
 * @returns {DirectoryResponse}
 */
function directoryResponse(url) {
  const search = (url.searchParams.get("search") ?? "").toLowerCase();
  const role = url.searchParams.get("role") ?? "";
  const location = (url.searchParams.get("location") ?? "").toLowerCase();
  const filtered = members.filter(
    (member) =>
      (!search && !role && !location) ||
      (!search || includesText([member.name, member.role, member.location, member.bio], search)) &&
        (!role || member.role === role) &&
        (!location || member.location.toLowerCase().includes(location)),
  );

  return {
    members: filtered,
    total: filtered.length,
    page: Number(url.searchParams.get("page") ?? 1),
  };
}

/** @template {{ type: string, location: string }} Item
 * @param {Item[]} items
 * @param {URL} url
 * @param {(keyof Item)[]} searchFields
 * @returns {Item[]}
 */
function listResponse(items, url, searchFields) {
  const search = (url.searchParams.get("search") ?? "").toLowerCase();
  const type = url.searchParams.get("type") ?? "";
  const location = (url.searchParams.get("location") ?? "").toLowerCase();
  return items.filter(
    (item) =>
      (!search || includesText(searchFields.map((field) => item[field]), search)) &&
      (!type || item.type === type) &&
      (!location || item.location.toLowerCase().includes(location)),
  );
}

/** @param {URL} url
 * @param {"ANONYMOUS"|"STUDENT"|"SUPER_ADMIN"|"ADMIN"|"OPERATOR"|"REVIEWER"|"SUPPORT"} [testRole]
 * @param {string} [method]
 * @param {Record<string, unknown> | null} [requestBody]
 * @returns {{ status: number, body: AuthMeResponse | DashboardSummary | DirectoryResponse | Event | Event[] | EventRegistrationConfirmation | Job | Job[] | Profile | AdminOpportunityPage | OpportunitySummary | { error: string, code?: string } | null }}
 */
export function getSearchFixtureResponse(url, testRole = "STUDENT", method = "GET", requestBody = null) {
  if (url.pathname === "/api/v1/auth/me") {
    if (testRole === "ANONYMOUS") {
      return {
        status: 401,
        body: { error: "No signed-in session." },
      };
    }
    /** @type {AuthMeResponse} */
    const user = testRole === "STUDENT"
      ? {
          id: "search-test-member",
          userType: "EXTERNAL",
          applicationRole: null,
          approvalStatus: "APPROVED",
          email: "search-tests@example.org",
          firstName: "Search",
          lastName: "Tester",
          mobileNumber: "+1 555 0100",
          organizationName: "Search Test Foundation",
          registrationComplete: true,
          isActive: true,
        }
      : {
          id: `search-test-${testRole.toLowerCase()}`,
          userType: "INTERNAL",
          applicationRole: testRole,
          approvalStatus: "APPROVED",
          email: `${testRole.toLowerCase()}@example.org`,
          firstName: "Search",
          lastName: "Administrator",
          mobileNumber: "+1 555 0101",
          organizationName: "Search Test Foundation",
          registrationComplete: true,
          isActive: true,
        };
    return {
      status: 200,
      body: user,
    };
  }

  if (url.pathname === "/api/v1/dashboard") {
    /** @type {DashboardSummary} */
    const dashboard = {
      profile: {
        id: "search-test-member",
        name: "Search Tester",
        role: "Scholar",
        location: "Chicago, IL",
        bio: "A member of the community.",
        interests: [],
        graduationYear: 2024,
        avatarUrl: null,
        completion: 80,
      },
      recentJobs: [jobs[0]],
      upcomingEvents: [
        visibleEventForRole(events[1], testRole),
        visibleEventForRole(events[2], testRole),
      ],
      stats: { directoryMembers: 12, upcomingEvents: 2, openOpportunities: 1 },
    };
    return { status: 200, body: dashboard };
  }

  if (url.pathname === "/api/v1/profile") {
    if (method === "PATCH" && requestBody && typeof requestBody === "object") {
      Object.assign(memberProfile, requestBody);
    }
    return { status: 200, body: memberProfile };
  }

  if (url.pathname === "/api/v1/directory") {
    return { status: 200, body: directoryResponse(url) };
  }

  if (url.pathname === "/api/v1/events") {
    if (method === "POST" && requestBody && typeof requestBody === "object") {
      const createdEvent = /** @type {Event} */ ({
        ...requestBody,
        id: "event-created",
        attendees: 0,
        registrationCount: 0,
        registrationEnabled: requestBody.registrationEnabled !== false,
        accent: "blue",
      });
      events.unshift(createdEvent);
      return { status: 201, body: createdEvent };
    }
    const dateFrom = url.searchParams.get("dateFrom") ?? "";
    const dateTo = url.searchParams.get("dateTo") ?? "";
    const filteredEvents = listResponse(events, url, ["title", "description", "location"])
      .filter((event) => (!dateFrom || event.date >= dateFrom) && (!dateTo || event.date <= dateTo));
    return { status: 200, body: filteredEvents.map((event) => visibleEventForRole(event, testRole)) };
  }

  const registrationMatch = /^\/api\/v1\/events\/([^/]+)\/registrations$/.exec(url.pathname);
  if (registrationMatch && method === "POST") {
    const eventId = registrationMatch[1];
    const event = events.find((candidate) => candidate.id === eventId);
    if (!event) return { status: 404, body: { error: "Event not found." } };
    if (!event.registrationEnabled) {
      return { status: 409, body: { code: "REGISTRATION_CLOSED", error: "Registration is closed for this event." } };
    }
    if (registeredEventIds.has(eventId)) {
      return { status: 409, body: { code: "ALREADY_REGISTERED", error: "You are already registered for this event." } };
    }

    registeredEventIds.add(eventId);
    event.attendees = (event.attendees ?? 0) + 1;
    event.registrationCount = (event.registrationCount ?? 0) + 1;
    return {
      status: 201,
      body: {
        eventId,
        status: "REGISTERED",
        message: "Your registration is confirmed.",
        registeredAt: new Date().toISOString(),
      },
    };
  }

  if (url.pathname.startsWith("/api/v1/events/")) {
    const eventId = url.pathname.split("/").at(-1);
    const eventIndex = events.findIndex((event) => event.id === eventId);
    if (eventIndex < 0) return { status: 404, body: { error: "Event not found" } };
    if (method === "PATCH" && requestBody && typeof requestBody === "object") {
      Object.assign(events[eventIndex], requestBody);
    return { status: 200, body: visibleEventForRole(events[eventIndex], testRole) };
    }
    if (method === "DELETE") {
      events.splice(eventIndex, 1);
      return { status: 204, body: null };
    }
  }

  if (url.pathname === "/api/v1/admin/opportunities/summary") {
    const opportunities = adminOpportunities();
    /** @type {OpportunitySummary} */
    const summary = {
      total: opportunities.length,
      published: opportunities.filter((job) => job.status === "PUBLISHED").length,
      drafts: opportunities.filter((job) => job.status === "DRAFT").length,
      closedOrExpired: opportunities.filter((job) => job.status === "CLOSED").length,
    };
    return { status: 200, body: summary };
  }

  const adminApplicantsMatch = url.pathname.match(/^\/api\/v1\/admin\/opportunities\/([^/]+)\/applicants$/);
  if (adminApplicantsMatch && method === "GET") {
    const opportunityId = decodeURIComponent(adminApplicantsMatch[1]);
    if (!adminOpportunities().some((job) => job.id === opportunityId)) {
      return { status: 404, body: { error: "Opportunity not found." } };
    }
    const page = Number(url.searchParams.get("page") ?? 1);
    const pageSize = Number(url.searchParams.get("pageSize") ?? 25);
    const items = [...jobApplicationRecords.values()]
      .filter((item) => item.opportunityId === opportunityId)
      .sort((left, right) => right.appliedAt.localeCompare(left.appliedAt));
    return {
      status: 200,
      body: {
        items: items.slice((page - 1) * pageSize, page * pageSize).map((item) => ({
          applicationUserId: item.applicationUserId,
          firstName: "Search",
          lastName: "Tester",
          email: "search-tests@example.org",
          mobileNumber: "+1 555 0100",
          organizationName: "Search Test Foundation",
          appliedAt: item.appliedAt,
          status: item.status,
        })),
        total: items.length,
        page,
        pageSize,
        totalPages: Math.ceil(items.length / pageSize),
      },
    };
  }

  if (url.pathname === "/api/v1/admin/opportunities" && method === "POST") {
    const input = /** @type {Partial<Job>} */ (requestBody ?? {});
    const now = new Date().toISOString();
    const created = jobFixture({
      ...input,
      id: "opportunity-created",
      title: input.title ?? "New opportunity",
      company: input.company ?? "New organization",
      location: input.location ?? "Remote",
      type: input.type ?? "Other",
      description: input.description ?? "A new opportunity listing for the community.",
      applicationUrl: input.applicationUrl ?? null,
      tags: input.tags ?? [],
      posted: "Just posted",
      logo: "JK",
      createdAt: now,
      updatedAt: now,
      createdBy: "search-test-admin",
      updatedBy: "search-test-admin",
    });
    if (created.status === "PUBLISHED") createdPublishedOpportunities.push(created);
    return {
      status: 201,
      body: created,
    };
  }

  const applicationStatusMatch = url.pathname.match(/^\/api\/v1\/jobs\/([^/]+)\/application$/);
  if (applicationStatusMatch && method === "GET") {
    if (testRole !== "STUDENT") return { status: 403, body: { error: "An approved member is required." } };
    const opportunityId = decodeURIComponent(applicationStatusMatch[1]);
    const key = `${opportunityId}:search-test-member`;
    const record = jobApplicationRecords.get(key);
    return {
      status: 200,
      body: { opportunityId, applied: Boolean(record), appliedAt: record?.appliedAt ?? null },
    };
  }

  const submitApplicationMatch = url.pathname.match(/^\/api\/v1\/jobs\/([^/]+)\/applications$/);
  if (submitApplicationMatch && method === "POST") {
    if (testRole !== "STUDENT") return { status: 403, body: { error: "An approved member is required." } };
    const opportunityId = decodeURIComponent(submitApplicationMatch[1]);
    const opportunity = [...jobs, ...createdPublishedOpportunities]
      .find((item) => item.id === opportunityId && item.status === "PUBLISHED");
    if (!opportunity) return { status: 409, body: { error: "This opportunity is not currently accepting applications." } };
    const key = `${opportunityId}:search-test-member`;
    if (jobApplicationRecords.has(key)) return { status: 409, body: { error: "You have already applied for this opportunity." } };
    const appliedAt = new Date().toISOString();
    const record = { opportunityId, applicationUserId: "search-test-member", appliedAt, status: "APPLIED" };
    jobApplicationRecords.set(key, record);
    return { status: 201, body: { opportunityId, status: "APPLIED", appliedAt } };
  }

  const updateApplicantStatusMatch = url.pathname.match(/^\/api\/v1\/admin\/opportunities\/([^/]+)\/applicants\/([^/]+)$/);
  if (updateApplicantStatusMatch && method === "PATCH") {
    if (!["ADMIN", "SUPER_ADMIN"].includes(testRole)) {
      return { status: 403, body: { error: "You do not have permission to manage opportunity applicants." } };
    }
    const [, rawOpportunityId, applicationUserId] = updateApplicantStatusMatch;
    const opportunityId = decodeURIComponent(rawOpportunityId);
    const key = `${opportunityId}:${decodeURIComponent(applicationUserId)}`;
    const record = jobApplicationRecords.get(key);
    const status = requestBody?.status;
    if (!record) return { status: 404, body: { error: "Applicant not found for this opportunity." } };
    if (!["APPLIED", "REVIEWING", "SHORTLISTED", "REJECTED"].includes(status)) {
      return { status: 400, body: { error: "Choose a valid applicant status." } };
    }
    record.status = status;
    return { status: 200, body: { opportunityId, applicationUserId, status } };
  }

  const adminOpportunityId = url.pathname.match(/^\/api\/v1\/admin\/opportunities\/([^/]+)$/)?.[1];
  if (adminOpportunityId && method === "PATCH") {
    const current = adminOpportunities().find((job) => job.id === adminOpportunityId);
    if (!current) return { status: 404, body: { error: "Opportunity not found." } };
    const input = /** @type {Partial<Job>} */ (requestBody ?? {});
    const updated = jobFixture({
      ...current,
      ...input,
      id: current.id,
      updatedAt: new Date().toISOString(),
    });
    if (adminOpportunityId === draftPublishableOpportunity.id) draftPublishableOpportunity = updated;
    return { status: 200, body: updated };
  }

  if (url.pathname === "/api/v1/admin/opportunities") {
    const searchResults = listResponse(adminOpportunities(), url, ["title", "company", "description", "summary", "tags", "category", "location"]);
    const status = url.searchParams.get("status") ?? "";
    const filtered = searchResults.filter((job) => !status || job.status === status);
    const sort = url.searchParams.get("sort") ?? "latest";
    if (sort === "title") filtered.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "deadline") filtered.sort((a, b) => (a.applicationDeadline ?? "9999").localeCompare(b.applicationDeadline ?? "9999"));
    const page = Number(url.searchParams.get("page") ?? 1);
    const pageSize = Number(url.searchParams.get("pageSize") ?? 20);
    /** @type {AdminOpportunityPage} */
    const response = {
      items: filtered.slice((page - 1) * pageSize, page * pageSize),
      total: filtered.length,
      page,
      pageSize,
      totalPages: Math.ceil(filtered.length / pageSize),
    };
    return { status: 200, body: response };
  }

  if (url.pathname === "/api/v1/jobs") {
    const searchValue = (url.searchParams.get("search") ?? "").trim().toLowerCase();
    const selectedTypes = (url.searchParams.get("types") ?? "").split(",").filter(Boolean);
    const selectedWorkModes = (url.searchParams.get("workModes") ?? "").split(",").filter(Boolean);
    const relatedCompanyJobs = searchValue === "civic thread" ? [civicThreadUxJob] : [];
    const publicJobs = [
      ...jobs,
      ...relatedCompanyJobs,
      ...(draftPublishableOpportunity.status === "PUBLISHED" ? [draftPublishableOpportunity] : []),
      ...createdPublishedOpportunities,
    ];
    const filters = listResponse(publicJobs, url, ["title", "company", "description", "summary", "tags", "requiredSkills", "category", "location"]);
    const category = url.searchParams.get("category") ?? "";
    const workMode = url.searchParams.get("workMode") ?? "";
    const minExperience = Number(url.searchParams.get("minExperienceYears") ?? "");
    const minSalary = Number(url.searchParams.get("minSalary") ?? "");
    const maxSalary = Number(url.searchParams.get("maxSalary") ?? "");
    const deadlineBefore = url.searchParams.get("deadlineBefore");
    const filtered = filters.filter((job) =>
      (!category || job.category === category) &&
      (!workMode || job.workMode === workMode) &&
      (!selectedTypes.length || selectedTypes.includes(job.type)) &&
      (!selectedWorkModes.length || (job.workMode != null && selectedWorkModes.includes(job.workMode))) &&
      (!url.searchParams.has("minExperienceYears") || job.maxExperienceYears == null || job.maxExperienceYears >= minExperience) &&
      (!url.searchParams.has("minSalary") || job.salaryMax == null || job.salaryMax >= minSalary) &&
      (!url.searchParams.has("maxSalary") || job.salaryMin == null || job.salaryMin <= maxSalary) &&
      (!deadlineBefore || (job.applicationDeadline != null && job.applicationDeadline <= deadlineBefore)),
    );
    const sort = url.searchParams.get("sort") ?? "latest";
    if (sort === "title") filtered.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "deadline") filtered.sort((a, b) => (a.applicationDeadline ?? "9999").localeCompare(b.applicationDeadline ?? "9999"));
    const page = Number(url.searchParams.get("page") ?? 1);
    const pageSize = Number(url.searchParams.get("pageSize") ?? 12);
    return {
      status: 200,
      body: {
        items: filtered.slice((page - 1) * pageSize, page * pageSize),
        total: filtered.length,
        page,
        pageSize,
        totalPages: Math.ceil(filtered.length / pageSize),
      },
    };
  }

  const jobId = url.pathname.match(/^\/api\/v1\/jobs\/([^/]+)$/)?.[1];
  if (jobId) {
    const job = [
      ...jobs,
      ...(draftPublishableOpportunity.status === "PUBLISHED" ? [draftPublishableOpportunity] : []),
      ...createdPublishedOpportunities,
    ].find((item) => item.id === jobId);
    return job
      ? { status: 200, body: job }
      : { status: 404, body: { error: "Opportunity not found." } };
  }

  return { status: 404, body: { error: "No search test fixture for this endpoint." } };
}
