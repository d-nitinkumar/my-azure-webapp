export function getJobErrorStatus(error: unknown): number | null {
  if (!error || typeof error !== 'object' || !('status' in error)) return null;
  const status = (error as { status?: unknown }).status;
  return typeof status === 'number' ? status : null;
}

export function getJobErrorMessage(error: unknown, fallback: string): string {
  const status = getJobErrorStatus(error);

  if (status === 400) return 'Some of the job information is invalid. Review the details and try again.';
  if (status === 401) return 'Your session may have expired. Sign in again, then retry.';
  if (status === 403) return 'Your account does not have permission to complete this action.';
  if (status === 404) return 'This opportunity is no longer available. Refresh the jobs list and try again.';
  if (status === 429) return 'There have been too many requests. Wait a moment, then try again.';
  if (status != null && status >= 500) return 'The jobs service is temporarily unavailable. Please try again shortly.';
  if (error instanceof TypeError) return 'The application could not reach the jobs service. Check your connection and try again.';

  return fallback;
}
