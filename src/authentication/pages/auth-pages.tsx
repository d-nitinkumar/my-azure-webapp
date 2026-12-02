import "./registration-page.css";
import {
  getGetRegistrationResponseRequestQueryKey,
  useCompleteExistingRegistration,
  useGetRegistrationResponseRequest,
  useSubmitRegistrationResponse,
  useSubmitRegistration,
  useStartAuthLogin,
} from "../../api-client";
import { getApiErrorMessage } from "../../api-client/error-message";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Redirect, useLocation } from "wouter";
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, Clock3, DoorOpen, LoaderCircle, Send, ShieldCheck, UserRound, UsersRound, X } from "lucide-react";
import { useAuth } from "../auth-context";
import { getSignInEmailError } from "../email-validation";
import { startEntraLogin } from "../auth-url";
import { LandingPage } from "../../pages/landing";
import { TextCaptcha } from "../components/text-captcha";
import { brandingConfig, resolveBrandAsset } from "../../branding/branding";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../../components/ui/dialog";

function LoadingScreen({ label = "Loading your account…" }: { label?: string }) {
  return (
    <main className="grid min-h-[70vh] place-items-center px-6">
      <div className="flex items-center gap-3 text-sm text-muted-foreground" role="status">
        <LoaderCircle className="animate-spin" size={18} />
        {label}
      </div>
    </main>
  );
}

function MemberPageLoading({ page }: { page: string }) {
  return (
    <main className="grid min-h-[70vh] place-items-center px-6">
      <p role="status" data-testid={`status-member-${page}-loading`} className="text-sm text-muted-foreground">
        Loading your {page}…
      </p>
    </main>
  );
}

function MemberPageAuthFailure({
  page,
  onRetry,
}: {
  page: string;
  onRetry: () => Promise<void>;
}) {
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };

  return (
    <main className="grid min-h-[70vh] place-items-center px-6 py-10">
      <section
        role="alert"
        data-testid={`status-member-${page}-auth-error`}
        className="w-full max-w-lg rounded-2xl border border-destructive/30 bg-card p-6 shadow-sm sm:p-8"
      >
        <h1 className="font-display text-2xl font-bold text-primary">
          We couldn’t load your {page}.
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          We couldn’t confirm your sign-in, so your account details are hidden for now.
          Try again, or sign in again if the problem continues.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => void retry()}
            disabled={retrying}
            className="rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:cursor-wait disabled:opacity-60"
            data-testid={`button-retry-member-${page}-auth`}
          >
            {retrying ? "Checking…" : "Try again"}
          </button>
          <Link
            href="/#member-login-email"
            className="inline-flex items-center rounded-xl border border-primary/30 px-4 py-2.5 text-sm font-semibold text-primary hover:bg-primary/5"
            data-testid={`link-member-${page}-sign-in`}
          >
            Go to sign in
          </Link>
        </div>
      </section>
    </main>
  );
}

function BrandMark() {
  return (
    <Link href="/" className="inline-flex items-center" aria-label={`${brandingConfig.organizationName} home`}>
      <img src={resolveBrandAsset(brandingConfig.logoPath)} alt={brandingConfig.organizationName} className="h-12 w-auto max-w-[210px] object-contain" />
    </Link>
  );
}

type InternalRole = "SUPER_ADMIN" | "ADMIN" | "OPERATOR" | "REVIEWER" | "SUPPORT";
type RouteRole = InternalRole | "STUDENT";
type RegistrationField = "firstName" | "lastName" | "email" | "mobileNumber" | "organizationName";
type RegistrationValues = Record<RegistrationField, string>;
type RegistrationErrors = Partial<Record<RegistrationField | "termsAccepted", string>>;

function validateRegistrationForm(
  values: RegistrationValues,
  includeIdentityFields: boolean,
  termsAccepted: boolean,
): RegistrationErrors {
  const errors: RegistrationErrors = {};
  const checkRequiredText = (field: "firstName" | "lastName" | "organizationName", label: string, maxLength: number) => {
    const value = values[field].trim();
    if (!value) errors[field] = `${label} is required.`;
    else if (field === "organizationName" && value.length < 2) errors[field] = `${label} must be at least 2 characters.`;
    else if (value.length > maxLength) errors[field] = `${label} must be ${maxLength} characters or fewer.`;
  };

  if (includeIdentityFields) {
    checkRequiredText("firstName", "First name", 120);
    checkRequiredText("lastName", "Last name", 120);
    const email = values.email.trim();
    if (!email) errors.email = "Email address is required.";
    else if (email.length > 320) errors.email = "Email address must be 320 characters or fewer.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = "Enter a valid email address.";
  }

  const mobileNumber = values.mobileNumber.trim();
  const phoneDigits = mobileNumber.replace(/\D/g, "").length;
  if (!mobileNumber) errors.mobileNumber = "Mobile number is required.";
  else if (!/^\+?[0-9\s().-]+$/.test(mobileNumber) || phoneDigits < 7 || phoneDigits > 15) {
    errors.mobileNumber = "Enter a valid phone number with 7 to 15 digits.";
  } else if (mobileNumber.length > 40) errors.mobileNumber = "Mobile number must be 40 characters or fewer.";

  checkRequiredText("organizationName", "School or organization", 200);
  if (!termsAccepted) errors.termsAccepted = "You must accept the community terms to continue.";
  return errors;
}

function internalHomePath(role: string | null | undefined): string {
  switch (role) {
    case "SUPER_ADMIN":
    case "ADMIN":
    case "OPERATOR":
    case "REVIEWER":
    case "SUPPORT":
      return "/dashboard";
    default:
      return "/access-denied";
  }
}

function userHomePath(user: NonNullable<ReturnType<typeof useAuth>["user"]>): string {
  if (user.userType === "INTERNAL") return internalHomePath(user.applicationRole);
  if (!user.registrationComplete) return "/?registration=1";
  if (user.approvalStatus !== "APPROVED" || !user.isActive) return "/registration-status";
  return "/dashboard";
}

export function SignInPage() {
  const [, setLocation] = useLocation();
  const { loading } = useAuth();
  const [email, setEmail] = useState("");
  const [signInError, setSignInError] = useState<string | null>(null);
  const { mutateAsync: startLogin, isPending: isStartingLogin } = useStartAuthLogin();
  const authError = new URLSearchParams(window.location.search).get("authError");

  const handleSignIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSignInError(null);
    const emailError = getSignInEmailError(email);
    if (emailError) {
      setSignInError(emailError);
      return;
    }
    try {
      const result = await startLogin({ data: { email: email.trim() } });
      startEntraLogin(result.authorizationUrl);
    } catch (error) {
      setSignInError(
        getApiErrorMessage(error) ?? "Unable to start sign-in. Please try again later.",
      );
    }
  };

  if (loading) return <LoadingScreen />;

  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#f4f7f8] px-4 py-10">
      <section className="w-full max-w-5xl rounded-[28px] border border-[#d9e2e7] bg-white p-6 shadow-[0_22px_65px_rgba(20,58,78,.09)] sm:p-10">
        <BrandMark />
        <p className="mt-8 font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">
          Member and employee access
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-[-.04em] text-[#123b55] sm:text-4xl">
          Your people are right here.
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-[#536876]">
          Enter your email to continue. The portal securely routes you to the correct Microsoft sign-in.
        </p>

        {authError === "verification" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">Microsoft returned, but sign-in could not be completed.</p>
            <p className="mt-1">
              The API rejected the identity token or required account claims. Check the API logs and confirm the External ID issuer, API audience and scope, and required claims match the tokens from this sign-in.
            </p>
          </div>
        )}
        {authError === "audience" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">The Microsoft token audience does not match the API.</p>
            <p className="mt-1">
              The token’s <code>aud</code> claim must match <code>EXTERNAL_API_AUDIENCE</code> in the API configuration. Keep <code>EXTERNAL_API_SCOPE</code> set to the API’s exposed delegated scope. The API log records the expected and observed audience identifiers.
            </p>
          </div>
        )}
        {authError === "issuer" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">The token issuer does not match the configured External ID tenant.</p>
            <p className="mt-1">Confirm <code>EXTERNAL_ISSUER</code> matches the issuer in the External ID token and discovery document.</p>
          </div>
        )}
        {authError === "tenant" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">The token came from a different tenant.</p>
            <p className="mt-1">Confirm the External ID tenant settings match the tenant that issued this member token.</p>
          </div>
        )}
        {authError === "claim" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">A required account claim is missing or does not match.</p>
            <p className="mt-1">Check the API log’s <code>configuredClaim</code>, then align the External ID user-flow claims and the related <code>EXTERNAL_*</code> settings.</p>
          </div>
        )}
        {authError === "member-not-approved" && (
          <div className="mt-6 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-sm leading-6 text-amber-950" role="alert">
            <p className="font-semibold">Your member account is not ready yet.</p>
            <p className="mt-1">Submit a membership application first. External ID accounts are created only after Admin approval.</p>
          </div>
        )}
        {authError === "workforce" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">Workforce sign-in is not configured.</p>
            <p className="mt-1">Configure the direct Workforce tenant settings in the API environment.</p>
          </div>
        )}
        {authError === "workforce-invalid" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">This account could not be authenticated by the Workforce tenant.</p>
            <p className="mt-1">Check your sign-in details or contact your administrator.</p>
          </div>
        )}
        {authError === "email-mismatch" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">The Microsoft account does not match the email you entered.</p>
            <p className="mt-1">Return to Microsoft sign-in and choose the account that matches your email, then try again.</p>
          </div>
        )}
        {authError === "identity" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">The ID token and API token identify different accounts.</p>
            <p className="mt-1">Confirm both tokens come from the selected tenant’s application flow and API scope.</p>
          </div>
        )}
        {authError === "workforce-audience" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">The Workforce API token audience does not match.</p>
            <p className="mt-1">Confirm <code>WORKFORCE_API_AUDIENCE</code> and <code>WORKFORCE_API_SCOPE</code> match the API app registration in the internal tenant.</p>
          </div>
        )}
        {authError === "workforce-issuer" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">The token issuer does not match the Workforce tenant.</p>
            <p className="mt-1">Confirm <code>WORKFORCE_ISSUER</code> and the internal tenant’s OIDC discovery settings.</p>
          </div>
        )}
        {authError === "workforce-tenant" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">The token came from a different Workforce tenant.</p>
            <p className="mt-1">Confirm <code>WORKFORCE_TENANT_ID</code> matches the internal tenant that issued the token.</p>
          </div>
        )}
        {authError === "workforce-claim" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">A required Workforce account claim is missing.</p>
            <p className="mt-1">Check the API log’s configured claim, then align the internal app registration claims with the <code>WORKFORCE_*</code> settings.</p>
          </div>
        )}
        {authError === "workforce-verification" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">Workforce sign-in could not be verified.</p>
            <p className="mt-1">Check the API logs and confirm the internal tenant, app registration, API scope, and claims match the sign-in tokens.</p>
          </div>
        )}
        {authError === "classification" && (
          <div className="mt-6 rounded-2xl border border-red-300/70 bg-red-50 p-4 text-sm leading-6 text-red-950" role="alert">
            <p className="font-semibold">This account’s trusted identity classification changed.</p>
            <p className="mt-1">An administrator must review the account’s identity record before its account type can change.</p>
          </div>
        )}
        {authError === "provider" && (
          <div className="mt-6 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-sm leading-6 text-amber-950" role="alert">
            Microsoft sign-in was cancelled or the provider returned an error. Try again.
          </div>
        )}

        <form onSubmit={handleSignIn} className="mt-8 max-w-lg space-y-3">
          <label htmlFor="sign-in-email" className="block text-sm font-semibold text-[#183d53]">
            Email address
          </label>
          <input
            id="sign-in-email"
            type="email"
            autoComplete="email"
            required
            maxLength={320}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setSignInError(null);
            }}
            onBlur={() => {
              if (email.trim()) setSignInError(getSignInEmailError(email));
            }}
            placeholder="you@example.com"
            aria-invalid={Boolean(signInError)}
            aria-describedby={signInError ? "sign-in-error" : "sign-in-help"}
            className={`min-h-12 w-full rounded-xl border bg-white px-4 text-sm text-[#183d53] outline-none transition focus:ring-2 focus:ring-primary/20 ${signInError ? "border-red-500 focus:border-red-500" : "border-[#cbd8de] focus:border-primary"}`}
          />
          {signInError ? (
            <p id="sign-in-error" className="text-sm text-red-700" role="alert">{signInError}</p>
          ) : (
            <p id="sign-in-help" className="text-sm text-[#647781]">
              We’ll direct you to the correct Microsoft sign-in.
            </p>
          )}
          <button
            type="submit"
            disabled={isStartingLogin}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isStartingLogin ? <LoaderCircle size={16} className="animate-spin" /> : null}
            Continue
            {!isStartingLogin && <ArrowRight size={16} />}
          </button>
        </form>

        <div className="mt-8 flex items-center justify-between border-t border-[#d9e2e7] pt-5 text-sm">
          <button
            type="button"
            onClick={() => setLocation("/")}
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft size={15} /> Back to home
          </button>
          <Link href="/?registration=1" className="font-semibold text-primary hover:underline">Apply for membership</Link>
        </div>
      </section>
    </main>
  );
}

export function SignInRedirect() {
  const authError = new URLSearchParams(window.location.search).get("authError");
  const query = authError ? `?authError=${encodeURIComponent(authError)}` : "";
  return <Redirect to={`/${query}#member-login-email`} replace />;
}

function RegistrationModalContent({ onClose }: { onClose: () => void }) {
  const { user, loading, refresh } = useAuth();
  const [, setLocation] = useLocation();
  const registrationSubmissionStarted = useRef(false);
  const closeRegistration = onClose;
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [touchedFields, setTouchedFields] = useState<Partial<Record<RegistrationField | "termsAccepted", boolean>>>({});
  const [showValidationErrors, setShowValidationErrors] = useState(false);
  const [captchaOpen, setCaptchaOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submit = useSubmitRegistration({
    mutation: {
      onSuccess: () => {
        setCaptchaOpen(false);
        setSubmitted(true);
      },
      onError: () => {
        registrationSubmissionStarted.current = false;
        setCaptchaOpen(false);
      },
    },
  });
  const completeExisting = useCompleteExistingRegistration({
    mutation: {
      onSuccess: async () => {
        await refresh();
        setLocation("/registration-status");
      },
    },
  });
  const registrationValues: RegistrationValues = { firstName, lastName, email, mobileNumber, organizationName };
  const registrationErrors = validateRegistrationForm(registrationValues, !user, termsAccepted);
  const visibleError = (field: RegistrationField | "termsAccepted") =>
    showValidationErrors || touchedFields[field] ? registrationErrors[field] : undefined;
  const markTouched = (field: RegistrationField | "termsAccepted") =>
    setTouchedFields((current) => ({ ...current, [field]: true }));

  if (loading) return <LoadingScreen />;
  if (user?.userType === "INTERNAL") {
    return <Redirect to={internalHomePath(user.applicationRole)} />;
  }
  if (user?.registrationComplete) return <Redirect to="/registration-status" />;
  const alreadyApproved = user?.approvalStatus === "APPROVED" && user.isActive;
  if (submitted) {
    return (
      <main className="registration-page registration-page--success registration-page--modal">
        <section className="registration-success">
          <BrandMark />
          <div className="registration-success__icon">
            <Check size={26} />
          </div>
          <p className="registration-kicker">Application received</p>
          <h1 className="registration-title">Application submitted successfully</h1>
          <p className="registration-description">
            Your application is now awaiting Foundation review. An External ID account is created only after approval. Once approved, sign in with the email address you provided to verify it and access the community.
          </p>
          <button
            type="button"
            onClick={closeRegistration}
            className="registration-submit"
          >
            Close and return to the community <ArrowRight size={16} />
          </button>
        </section>
      </main>
    );
  }
  const submissionPending = user ? completeExisting.isPending : submit.isPending;
  const submissionError = user ? completeExisting.error : submit.error;
  const submissionErrorMessage = getApiErrorMessage(submissionError);

  return (
    <main className="registration-page registration-page--modal">
      <div className="registration-layout">
      <form
        className="registration-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          setShowValidationErrors(true);
          const errors = validateRegistrationForm(registrationValues, !user, termsAccepted);
          if (Object.keys(errors).length > 0) {
            requestAnimationFrame(() => {
              document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
            });
            return;
          }
          if (user) {
            completeExisting.mutate({
              data: { mobileNumber: mobileNumber.trim(), organizationName: organizationName.trim(), termsAccepted: true },
            });
          } else {
            setCaptchaOpen(true);
          }
        }}
      >
        <div className="registration-form__topline">
          <BrandMark />
          <button
            type="button"
            onClick={closeRegistration}
            className="registration-close-mark"
            aria-label="Close membership application"
            data-testid="button-close-registration"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="registration-kicker registration-form__eyebrow">
          {alreadyApproved ? "Membership approved · complete your profile" : "Your next chapter starts here"}
        </p>
        <h1 className="registration-title">
          {alreadyApproved ? "Your membership is approved. Finish your profile." : `Join the ${brandingConfig.shortName} Community`}
        </h1>
        <h2 className="registration-form__subhead">
          {alreadyApproved ? "Complete your membership" : "Membership application"}
        </h2>
        <p className="registration-description registration-form__description">
          {alreadyApproved
            ? "Complete your required details and accept the community terms. You can enter the community as soon as you finish; no second review is needed."
            : user
              ? `Complete your profile and accept the community terms. The ${brandingConfig.organizationName} team will then review your membership request.`
              : `Complete the application below. Your details go to the ${brandingConfig.organizationName} team for review before an External ID account is created.`}
        </p>

        <div className="registration-fields">
          {user ? (
            <>
              <ReadOnlyField label="First name" value={user.firstName ?? "Not provided by Entra"} />
              <ReadOnlyField label="Last name" value={user.lastName ?? "Not provided by Entra"} />
              <ReadOnlyField label="Email" value={user.email ?? "Not provided by Entra"} className="sm:col-span-2" />
            </>
          ) : (
            <>
              <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[.09em] text-[#577084]">
                First name
                <input
                  required
                  minLength={1}
                  maxLength={120}
                  value={firstName}
                  onChange={(event) => setFirstName(event.target.value)}
                  onBlur={() => markTouched("firstName")}
                  aria-invalid={Boolean(visibleError("firstName"))}
                  aria-describedby={visibleError("firstName") ? "registration-first-name-error" : undefined}
                  className={`registration-input ${visibleError("firstName") ? "is-invalid" : ""}`}
                  autoComplete="given-name"
                />
                {visibleError("firstName") && <span id="registration-first-name-error" className="text-xs font-medium normal-case tracking-normal text-red-700" role="alert">{visibleError("firstName")}</span>}
              </label>
              <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[.09em] text-[#577084]">
                Last name
                <input
                  required
                  minLength={1}
                  maxLength={120}
                  value={lastName}
                  onChange={(event) => setLastName(event.target.value)}
                  onBlur={() => markTouched("lastName")}
                  aria-invalid={Boolean(visibleError("lastName"))}
                  aria-describedby={visibleError("lastName") ? "registration-last-name-error" : undefined}
                  className={`registration-input ${visibleError("lastName") ? "is-invalid" : ""}`}
                  autoComplete="family-name"
                />
                {visibleError("lastName") && <span id="registration-last-name-error" className="text-xs font-medium normal-case tracking-normal text-red-700" role="alert">{visibleError("lastName")}</span>}
              </label>
              <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[.09em] text-[#577084] sm:col-span-2">
                Email address
                <input
                  required
                  type="email"
                  maxLength={320}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  onBlur={() => markTouched("email")}
                  aria-invalid={Boolean(visibleError("email"))}
                  aria-describedby={visibleError("email") ? "registration-email-error" : undefined}
                  className={`registration-input ${visibleError("email") ? "is-invalid" : ""}`}
                  autoComplete="email"
                />
                {visibleError("email") && <span id="registration-email-error" className="text-xs font-medium normal-case tracking-normal text-red-700" role="alert">{visibleError("email")}</span>}
              </label>
            </>
          )}
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[.09em] text-[#577084]">
            Mobile number
            <input
              required
              minLength={7}
              maxLength={40}
              type="tel"
              value={mobileNumber}
              onChange={(event) => setMobileNumber(event.target.value)}
              onBlur={() => markTouched("mobileNumber")}
              aria-invalid={Boolean(visibleError("mobileNumber"))}
              aria-describedby={visibleError("mobileNumber") ? "registration-mobile-error" : undefined}
              className={`registration-input ${visibleError("mobileNumber") ? "is-invalid" : ""}`}
              autoComplete="tel"
            />
            {visibleError("mobileNumber") && <span id="registration-mobile-error" className="text-xs font-medium normal-case tracking-normal text-red-700" role="alert">{visibleError("mobileNumber")}</span>}
          </label>
          <label className="grid gap-1.5 text-xs font-bold uppercase tracking-[.09em] text-[#577084]">
            School or organization
            <input
              required
              minLength={2}
              maxLength={200}
              value={organizationName}
              onChange={(event) => setOrganizationName(event.target.value)}
              onBlur={() => markTouched("organizationName")}
              aria-invalid={Boolean(visibleError("organizationName"))}
              aria-describedby={visibleError("organizationName") ? "registration-organization-error" : undefined}
              className={`registration-input ${visibleError("organizationName") ? "is-invalid" : ""}`}
              autoComplete="organization"
            />
            {visibleError("organizationName") && <span id="registration-organization-error" className="text-xs font-medium normal-case tracking-normal text-red-700" role="alert">{visibleError("organizationName")}</span>}
          </label>
        </div>
        <label className="registration-terms">
          <input
            type="checkbox"
            required
            checked={termsAccepted}
            onChange={(event) => setTermsAccepted(event.target.checked)}
            onBlur={() => markTouched("termsAccepted")}
            aria-invalid={Boolean(visibleError("termsAccepted"))}
            aria-describedby={visibleError("termsAccepted") ? "registration-terms-error" : undefined}
            className="registration-checkbox"
          />
          <span>
            {alreadyApproved
              ? "I agree to the community terms and understand the community expectations."
              : "I agree to the community terms and understand that membership requires approval."}
          </span>
        </label>
        {visibleError("termsAccepted") && <p id="registration-terms-error" className="mt-2 text-xs font-medium text-red-700" role="alert">{visibleError("termsAccepted")}</p>}
        {submissionError && (
          <div className="registration-error" role="alert">
            <p>
              {submissionErrorMessage ??
                "Registration could not be submitted. Your information has not been confirmed as saved. Please try again."}
            </p>
            {!user && (
              <button
                type="button"
                onClick={() => setCaptchaOpen(true)}
                className="registration-error__retry"
              >
                Verify again to submit your application
              </button>
            )}
          </div>
        )}
        <div className="registration-actions">
          <button type="button" onClick={closeRegistration} className="registration-cancel">
            Cancel
          </button>
          <button
            type="submit"
            disabled={submissionPending}
            className="registration-submit"
          >
            {submissionPending && <LoaderCircle size={16} className="animate-spin" />}
            {user
              ? alreadyApproved ? "Finish profile and enter community" : "Submit for approval"
              : "Submit application"}
          </button>
        </div>
      </form>
      <aside className="registration-community">
        <section className="registration-community__intro">
          <p className="registration-community__welcome">Welcome to {brandingConfig.shortName}</p>
          <h2>
            One community. A lifetime of possibilities.
          </h2>
          <svg className="registration-orbit" viewBox="0 0 220 220" role="img" aria-label={`${brandingConfig.shortName} community network illustration`}>
            <circle cx="110" cy="110" r="82" fill="none" stroke="currentColor" strokeWidth="1.5" opacity=".75" />
            <circle cx="110" cy="110" r="58" fill="none" stroke="var(--registration-blue)" strokeWidth="1.5" opacity=".85" />
            <g stroke="var(--registration-blue)" strokeWidth="1.4" opacity=".8">
              <path d="M110 28v164M28 110h164M52 52l116 116M168 52 52 168" />
            </g>
            <g fill="var(--registration-blue)">
              <circle cx="110" cy="28" r="5.5" /><circle cx="192" cy="110" r="5.5" />
              <circle cx="110" cy="192" r="5.5" /><circle cx="28" cy="110" r="5.5" />
            </g>
            <g fill="var(--registration-gold)">
              <circle cx="52" cy="52" r="5" /><circle cx="168" cy="168" r="5" />
              <circle cx="168" cy="52" r="5" /><circle cx="110" cy="192" r="5" />
            </g>
            <circle cx="110" cy="110" r="19" fill="var(--registration-blue)" />
            <text x="110" y="114" textAnchor="middle" fill="white" fontSize="9" fontFamily="inherit" fontWeight="700">{brandingConfig.shortName}</text>
          </svg>
        </section>
        <section className="registration-journey">
          <h3>Your membership journey</h3>
          <ol>
            <li><span className="registration-journey__icon" aria-hidden="true"><UserRound size={14} /></span>Submit your application</li>
            <li><span className="registration-journey__icon" aria-hidden="true"><ClipboardCheck size={14} /></span>Foundation review</li>
            <li><span className="registration-journey__icon" aria-hidden="true"><UsersRound size={14} /></span>Join the community</li>
          </ol>
          <p>Built for Scholars and Alumni, wherever life takes you.</p>
          <a className="registration-support-link" href={`mailto:${brandingConfig.supportEmail}`}>
            Questions? Contact member support
          </a>
        </section>
      </aside>
      </div>
      <Dialog open={captchaOpen} onOpenChange={setCaptchaOpen}>
        <DialogContent className="max-w-md border-0 bg-transparent p-0 shadow-none">
          <DialogTitle className="sr-only">Verify your membership application</DialogTitle>
          <DialogDescription className="sr-only">
            Complete the CAPTCHA to submit your membership application.
          </DialogDescription>
          <TextCaptcha
            onVerified={(captchaVerificationToken) => {
              if (registrationSubmissionStarted.current) return;
              registrationSubmissionStarted.current = true;
              setCaptchaOpen(false);
              submit.mutate({
                data: {
                  firstName: firstName.trim(),
                  lastName: lastName.trim(),
                  email: email.trim(),
                  mobileNumber: mobileNumber.trim(),
                  organizationName: organizationName.trim(),
                  termsAccepted: true,
                  captchaVerificationToken,
                },
              });
            }}
          />
        </DialogContent>
      </Dialog>
    </main>
  );
}

function ReadOnlyField({ label, value, className = "" }: { label: string; value: string; className?: string }) {
  return (
    <label className={`grid gap-1.5 text-xs font-bold uppercase tracking-[.09em] text-[#577084] ${className}`}>
      {label}
      <input readOnly value={value} aria-readonly="true" className="h-12 rounded-xl border border-[#d7e1eb] bg-[#f1f5f8] px-4 text-sm font-normal normal-case tracking-normal text-[#61798b]" />
    </label>
  );
}

export function RegistrationStatusPage() {
  const { user, loading, signOut } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Redirect to="/#member-login-email" />;
  if (user.userType === "INTERNAL") {
    return <Redirect to={internalHomePath(user.applicationRole)} />;
  }
  if (!user.registrationComplete) return <Redirect to="/registration" />;

  const messages = {
    PENDING: {
      title: "Your registration is under review",
      text: "We received your information. You’ll be able to access the member community after approval.",
      icon: Clock3,
    },
    REJECTED: {
      title: "Your registration was not approved",
      text: "The application team has reviewed your request. Contact the foundation if you believe this is an error.",
      icon: ShieldCheck,
    },
    SUSPENDED: {
      title: "Your membership is paused",
      text: "Your account is currently suspended. Contact the foundation for help restoring access.",
      icon: ShieldCheck,
    },
    APPROVED: {
      title: "Your membership is approved",
      text: `Your ${brandingConfig.shortName} community access is ready.`,
      icon: Check,
    },
  }[user.approvalStatus];
  const Icon = messages.icon;

  if (user.approvalStatus === "APPROVED" && user.isActive) return <Redirect to="/dashboard" />;
  if (user.approvalStatus === "APPROVED" && !user.isActive) {
    messages.title = "Your membership is paused";
    messages.text = "Your account is currently inactive. Contact the foundation for help restoring access.";
  }
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-10">
      <section className="w-full max-w-[480px] rounded-3xl border border-border bg-card p-8 text-center shadow-sm sm:p-10">
        <BrandMark />
        <div className="mx-auto mt-9 grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Icon size={25} />
        </div>
        <h1 className="mt-5 font-display text-2xl font-bold tracking-[-.03em]">{messages.title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">{messages.text}</p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-7 inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted"
        >
          <DoorOpen size={16} /> Sign out
        </button>
      </section>
    </main>
  );
}

export function RegistrationResponsePage() {
  const [token] = useState(() => new URLSearchParams(window.location.search).get("token") ?? "");
  const [response, setResponse] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const request = useGetRegistrationResponseRequest(
    { token },
    {
      query: {
        queryKey: getGetRegistrationResponseRequestQueryKey({ token }),
        enabled: Boolean(token),
        retry: false,
        staleTime: 0,
      },
    },
  );
  const submit = useSubmitRegistrationResponse();

  useEffect(() => {
    if (token) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, [token]);

  if (submitted) {
    return (
      <main className="grid min-h-[100dvh] place-items-center bg-[#f4f7fa] px-4 py-10">
        <section className="w-full max-w-xl rounded-[24px] border border-[#e1e8ed] bg-white p-8 text-center shadow-[0_16px_45px_rgba(18,56,82,.07)] sm:p-12">
          <BrandMark />
          <div className="mx-auto mt-10 grid h-14 w-14 place-items-center rounded-full bg-[#e5f4ef] text-[#16816f]">
            <Check size={26} />
          </div>
          <p className="mt-6 font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">Response received</p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-[-.04em] text-[#173c58]">Thank you for the update.</h1>
          <p className="mt-3 text-sm leading-6 text-[#637b8c]">
            Your response has been added to your application for {brandingConfig.organizationName} review. Your application remains pending.
          </p>
        </section>
      </main>
    );
  }

  const invalidLink = !token || request.isError;
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-[#f4f7fa] px-4 py-10">
      <section className="w-full max-w-2xl rounded-[24px] border border-[#e1e8ed] bg-white p-6 shadow-[0_16px_45px_rgba(18,56,82,.07)] sm:p-9">
        <BrandMark />
        <p className="mt-8 font-mono-app text-[10px] uppercase tracking-[.18em] text-primary">Membership application</p>
        {invalidLink ? (
          <>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-.04em] text-[#173c58]">This response link is unavailable.</h1>
            <p className="mt-3 text-sm leading-6 text-[#637b8c]">
              The link may have expired, already been used, or been replaced by a newer request. Ask the {brandingConfig.organizationName} team to send a new one.
            </p>
            {request.isError && (
              <button type="button" onClick={() => void request.refetch()} className="mt-6 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted">
                Try again
              </button>
            )}
          </>
        ) : request.isLoading || !request.data ? (
          <div className="mt-8 flex items-center gap-3 text-sm text-muted-foreground" role="status">
            <LoaderCircle className="animate-spin" size={18} /> Checking your secure link…
          </div>
        ) : (
          <>
            <h1 className="mt-3 font-display text-3xl font-bold tracking-[-.04em] text-[#173c58]">{brandingConfig.organizationName} needs a little more information.</h1>
            <p className="mt-3 text-sm leading-6 text-[#637b8c]">Please respond to the request below. Your application will remain pending while the team reviews your response.</p>
            <blockquote className="mt-6 whitespace-pre-wrap rounded-xl border-l-4 border-primary bg-[#f1f6f8] px-4 py-4 text-sm leading-6 text-[#173c58]">
              {request.data.requestMessage}
            </blockquote>
            <p className="mt-3 text-xs text-[#637b8c]">
              Secure link expires {new Date(request.data.expiresAt).toLocaleString()} and can be used once.
            </p>
            <form
              className="mt-6"
              onSubmit={async (event) => {
                event.preventDefault();
                try {
                  const result = await submit.mutateAsync({ data: { token, response: response.trim() } });
                  setSubmitted(result.submitted);
                } catch {
                  // The link may have expired or already been used while the form was open.
                }
              }}
            >
              <label className="grid gap-2 text-xs font-bold uppercase tracking-[.09em] text-[#577084]">
                Your response
                <textarea
                  required
                  minLength={1}
                  maxLength={5000}
                  value={response}
                  onChange={(event) => setResponse(event.target.value)}
                  rows={6}
                  placeholder="Write your response here"
                  className="resize-y rounded-xl border border-[#d7e1eb] bg-[#fbfcfd] p-4 text-sm font-normal normal-case tracking-normal text-[#173c58] outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
                />
              </label>
              <div className="mt-2 flex items-center justify-between gap-3">
                <span className="text-xs text-muted-foreground">{response.length}/5000</span>
                {submit.isError && (
                  <span className="text-xs text-red-800" role="alert">
                    Your response could not be submitted. The link may have expired or been used.
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={!response.trim() || submit.isPending}
                className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {submit.isPending ? <LoaderCircle size={16} className="animate-spin" /> : <Send size={16} />}
                Send response
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}

export function AccessDeniedPage() {
  const { user, loading, signOut } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Redirect to="/#member-login-email" />;
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-background px-5">
      <section className="max-w-md rounded-3xl border border-border bg-card p-8 text-center">
        <ShieldCheck className="mx-auto text-primary" size={30} />
        <h1 className="mt-4 font-display text-2xl font-bold">Access is not assigned</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Your identity is verified, but an application administrator has not assigned an internal role to this account.
        </p>
        <button
          type="button"
          onClick={() => void signOut()}
          className="mt-6 inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:bg-muted"
        >
          <DoorOpen size={16} /> Sign out
        </button>
      </section>
    </main>
  );
}

export function RoleRouteGate({
  children,
  allowedRoles,
  authRecoveryPage,
}: {
  children: React.ReactNode;
  allowedRoles: readonly RouteRole[];
  authRecoveryPage?: "community" | "profile";
}) {
  const { user, loading, hasError, errorStatus, refresh } = useAuth();
  if (loading) {
    return authRecoveryPage ? <MemberPageLoading page={authRecoveryPage} /> : <LoadingScreen />;
  }
  if (hasError && errorStatus === 401) return <Redirect to="/#member-login-email" />;
  if (authRecoveryPage && hasError) {
    return <MemberPageAuthFailure page={authRecoveryPage} onRetry={refresh} />;
  }
  if (!user) {
    const target = errorStatus === 503
      ? "/?authError=unavailable#member-login-email"
      : "/#member-login-email";
    return <Redirect to={target} />;
  }
  const role: RouteRole | null =
    user.userType === "INTERNAL"
      ? (user.applicationRole as InternalRole | null)
      : user.registrationComplete && user.approvalStatus === "APPROVED" && user.isActive
        ? "STUDENT"
        : null;
  if (!role) return <Redirect to={userHomePath(user)} />;
  if (!allowedRoles.includes(role)) return <Redirect to={userHomePath(user)} />;
  return <>{children}</>;
}

export function MemberRouteGate({ children }: { children: React.ReactNode }) {
  return <RoleRouteGate allowedRoles={["STUDENT"]}>{children}</RoleRouteGate>;
}

export function AdminRouteGate({ children }: { children: React.ReactNode }) {
  return (
    <RoleRouteGate allowedRoles={["SUPER_ADMIN", "ADMIN", "REVIEWER"]}>
      {children}
    </RoleRouteGate>
  );
}

export function HomeRoute() {
  const [registrationOpen, setRegistrationOpen] = useState(
    () => new URLSearchParams(window.location.search).get("registration") === "1",
  );

  const openRegistration = () => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("registration") !== "1") {
      url.searchParams.set("registration", "1");
      const currentState =
        window.history.state && typeof window.history.state === "object"
          ? window.history.state
          : {};
      window.history.pushState(
        { ...currentState, jkcfRegistrationModal: true },
        "",
        `${url.pathname}${url.search}${url.hash}`,
      );
    }
    setRegistrationOpen(true);
  };

  const closeRegistration = () => {
    setRegistrationOpen(false);
    if (window.history.state?.jkcfRegistrationModal) {
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("registration");
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  };

  useEffect(() => {
    const syncRegistrationModal = () => {
      setRegistrationOpen(
        new URLSearchParams(window.location.search).get("registration") === "1",
      );
    };
    window.addEventListener("popstate", syncRegistrationModal);
    return () => window.removeEventListener("popstate", syncRegistrationModal);
  }, []);

  return (
    <>
      <LandingPage onJoinCommunity={openRegistration} />
      <Dialog
        open={registrationOpen}
        onOpenChange={(open) => {
          if (open) setRegistrationOpen(true);
          else closeRegistration();
        }}
      >
        <DialogContent
          className="registration-dialog-content"
          overlayClassName="bg-[#173c58]/45 backdrop-blur-[3px]"
        >
          <DialogTitle className="sr-only">
            Join the {brandingConfig.shortName} Community
          </DialogTitle>
          <DialogDescription className="sr-only">
            Complete your membership application. The Foundation team reviews it before community access begins.
          </DialogDescription>
          <RegistrationModalContent onClose={closeRegistration} />
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AuthenticatedHomeRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Redirect to="/#member-login-email" />;
  return <Redirect to={userHomePath(user)} />;
}

