import { useMemo, useState } from "react";

export type JobPreference = {
  saved: boolean;
  interested: boolean;
};

type JobPreferences = Record<string, JobPreference>;

function loadPreferences(storageKey: string): JobPreferences {
  try {
    const stored = window.localStorage.getItem(storageKey);
    if (!stored) return {};
    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed as JobPreferences;
  } catch {
    return {};
  }
}

export function useJobPreferences(scope: string) {
  const storageKey = useMemo(
    () => `jkcf:job-preferences:${encodeURIComponent(scope || "member")}`,
    [scope],
  );
  const [preferences, setPreferences] = useState<JobPreferences>(() =>
    typeof window === "undefined" ? {} : loadPreferences(storageKey),
  );

  const updatePreference = (jobId: string, update: Partial<JobPreference>) => {
    setPreferences((current) => {
      const next = {
        ...current,
        [jobId]: {
          ...(current[jobId] ?? { saved: false, interested: false }),
          ...update,
        },
      };
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      return next;
    });
  };

  const savedJobIds = useMemo(
    () => new Set(Object.entries(preferences).filter(([, value]) => value.saved).map(([id]) => id)),
    [preferences],
  );

  return { preferences, savedJobIds, updatePreference };
}
