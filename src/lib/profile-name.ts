export function resolveFullName(
  profileName: string | null | undefined,
  firstName: string | null | undefined,
  lastName: string | null | undefined,
  fallback: string,
): string {
  const savedName = profileName?.trim();
  if (savedName) return savedName;

  const identityName = [firstName, lastName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ");
  return identityName || fallback;
}
