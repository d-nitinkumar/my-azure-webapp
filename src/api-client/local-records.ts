import { customFetch } from "./custom-fetch";
import type { RegistrationDetail } from "./generated/api.schemas";

export function searchRegistrationLocalRecords(
  registrationId: string,
  emailSearch: string,
): Promise<RegistrationDetail> {
  const query = new URLSearchParams({ localRecordSearch: emailSearch.trim() });
  return customFetch<RegistrationDetail>(
    `/api/v1/admin/registrations/${encodeURIComponent(registrationId)}?${query.toString()}`,
    { method: "GET" },
  );
}
