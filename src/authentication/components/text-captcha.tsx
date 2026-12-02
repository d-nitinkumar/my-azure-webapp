import { useEffect, useRef, useState, type FormEvent } from "react";
import { RefreshCw } from "lucide-react";
import { customFetch } from "../../api-client/custom-fetch";

type CaptchaChallenge = {
  challengeId: string;
  imageDataUrl: string;
  altText: string;
};

type CaptchaVerification = {
  captchaVerificationToken: string;
};

const CODE_LENGTH = 6;

export function TextCaptcha({
  onVerified,
}: {
  onVerified: (verificationToken: string) => void;
}) {
  const [challenge, setChallenge] = useState<CaptchaChallenge | null>(null);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const verificationInFlight = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setChallenge(null);
    setAnswer("");
    setError("");

    customFetch<CaptchaChallenge>("/api/v1/registration/captcha", {
      method: "GET",
      responseType: "json",
    })
      .then((nextChallenge) => {
        if (active) setChallenge(nextChallenge);
      })
      .catch(() => {
        if (active) setError("Could not load a verification image. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshKey]);

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!challenge || answer.trim().length !== CODE_LENGTH || verificationInFlight.current) return;

    verificationInFlight.current = true;
    setVerifying(true);
    setError("");
    try {
      const result = await customFetch<CaptchaVerification>(
        "/api/v1/registration/captcha/verify",
        {
          method: "POST",
          responseType: "json",
          body: JSON.stringify({
            challengeId: challenge.challengeId,
            answer: answer.trim(),
          }),
        },
      );
      onVerified(result.captchaVerificationToken);
    } catch {
      setError("That code did not match or has expired. Load a new image and try again.");
      setChallenge(null);
      setAnswer("");
    } finally {
      verificationInFlight.current = false;
      setVerifying(false);
    }
  }

  return (
    <form
      onSubmit={verify}
      className="w-full max-w-md rounded-[24px] border border-[#e1e8ed] bg-white p-6 shadow-[0_16px_45px_rgba(18,56,82,.07)] sm:p-9"
    >
      <p className="font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">
        JKCF Portal · Verification
      </p>
      <h1 className="mt-3 font-display text-2xl font-bold tracking-[-.04em] text-[#173c58]">
        Verify before you continue
      </h1>
      <p className="mt-3 text-sm leading-6 text-[#637b8c]">
        Enter the six characters shown in the image to submit your membership application.
      </p>

      <div className="mt-6 grid min-h-[116px] place-items-center rounded-xl border border-[#d7e1eb] bg-white p-2">
        {loading ? (
          <p className="text-sm text-[#637b8c]" role="status">Loading verification image…</p>
        ) : challenge ? (
          <img
            src={challenge.imageDataUrl}
            alt={challenge.altText}
            className="h-[110px] w-full max-w-[320px] object-contain"
          />
        ) : (
          <p className="text-sm text-red-800" role="alert">
            {error || "Verification image unavailable."}
          </p>
        )}
      </div>

      <label className="mt-4 grid gap-1.5 text-xs font-bold uppercase tracking-[.09em] text-[#577084]">
        Enter the text from the image
        <input
          type="text"
          required
          minLength={CODE_LENGTH}
          maxLength={CODE_LENGTH}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={answer}
          onChange={(event) => setAnswer(event.target.value)}
          className="h-12 rounded-xl border border-[#d7e1eb] bg-[#fbfcfd] px-4 text-sm font-normal uppercase tracking-[.12em] text-[#173c58] outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
        />
      </label>

      {error && challenge && (
        <p className="mt-3 text-sm text-red-800" role="alert">{error}</p>
      )}

      <div className="mt-5 flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={loading || verifying}
          onClick={() => setRefreshKey((value) => value + 1)}
          aria-label="Load a new CAPTCHA image"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-sky-600 text-white transition hover:bg-sky-700 disabled:opacity-50"
        >
          <RefreshCw size={19} />
        </button>
        <button
          type="submit"
          disabled={!challenge || answer.trim().length !== CODE_LENGTH || verifying}
          className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {verifying ? "Verifying…" : "Verify"}
        </button>
      </div>
    </form>
  );
}
