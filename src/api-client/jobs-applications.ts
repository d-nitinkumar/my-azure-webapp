import { useMutation, useQuery } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";

export type JobApplicationStatusResponse = {
  opportunityId: string;
  applied: boolean;
  appliedAt: string | null;
};

export type JobApplicationSubmission = {
  opportunityId: string;
  status: "APPLIED";
  appliedAt: string;
};

export type AdminOpportunityApplicant = {
  applicationUserId: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  mobileNumber: string | null;
  organizationName: string | null;
  appliedAt: string;
  status: OpportunityApplicantStatus;
};

export type OpportunityApplicantStatus = "APPLIED" | "REVIEWING" | "SHORTLISTED" | "REJECTED";

export type UpdateApplicantStatusInput = {
  opportunityId: string;
  applicationUserId: string;
  status: OpportunityApplicantStatus;
};

export type AdminOpportunityApplicantsPage = {
  items: AdminOpportunityApplicant[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export function getJobApplicationStatusQueryKey(opportunityId: string) {
  return ["/api/v1/jobs", opportunityId, "application"] as const;
}

export function getAdminOpportunityApplicantsQueryKey(
  opportunityId: string,
  page: number,
  pageSize: number,
) {
  return ["/api/v1/admin/opportunities", opportunityId, "applicants", page, pageSize] as const;
}

export function useGetJobApplicationStatus(opportunityId: string, enabled: boolean) {
  return useQuery({
    queryKey: getJobApplicationStatusQueryKey(opportunityId),
    queryFn: ({ signal }) =>
      customFetch<JobApplicationStatusResponse>(
        `/api/v1/jobs/${encodeURIComponent(opportunityId)}/application`,
        { signal },
      ),
    enabled,
    retry: false,
  });
}

export function useSubmitJobApplication() {
  return useMutation({
    mutationFn: (opportunityId: string) =>
      customFetch<JobApplicationSubmission>(
        `/api/v1/jobs/${encodeURIComponent(opportunityId)}/applications`,
        { method: "POST", body: "{}" },
      ),
  });
}

export function useListAdminOpportunityApplicants(
  opportunityId: string,
  page: number,
  pageSize = 25,
  enabled = true,
) {
  return useQuery({
    queryKey: getAdminOpportunityApplicantsQueryKey(opportunityId, page, pageSize),
    queryFn: ({ signal }) =>
      customFetch<AdminOpportunityApplicantsPage>(
        `/api/v1/admin/opportunities/${encodeURIComponent(opportunityId)}/applicants?page=${page}&pageSize=${pageSize}`,
        { signal },
      ),
    enabled,
  });
}

export function useUpdateAdminOpportunityApplicantStatus() {
  return useMutation({
    mutationFn: ({ opportunityId, applicationUserId, status }: UpdateApplicantStatusInput) =>
      customFetch<{ opportunityId: string; applicationUserId: string; status: OpportunityApplicantStatus }>(
        `/api/v1/admin/opportunities/${encodeURIComponent(opportunityId)}/applicants/${encodeURIComponent(applicationUserId)}`,
        { method: "PATCH", body: JSON.stringify({ status }) },
      ),
  });
}
