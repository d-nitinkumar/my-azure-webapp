import { useStartAuthLogin } from "../../api-client";
import { getApiErrorMessage } from "../../api-client/error-message";
import { startEntraLogin } from "../auth-url";
import { getSignInEmailError } from "../email-validation";
import { ArrowRight, LoaderCircle, Mail } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";

const authErrorMessages: Record<string, string> = {
  audience: "The Microsoft token audience does not match the API configuration.",
  claim: "A required account detail was missing. Check the sign-in configuration or contact support.",
  classification: "An administrator must review this account’s identity classification.",
  "email-mismatch": "The Microsoft account did not match the email entered here. Try again with the same account.",
  identity: "The Microsoft tokens identify different accounts. Try signing in again.",
  issuer: "The sign-in token came from an unexpected External ID tenant.",
  "member-not-approved": "Membership must be approved before community access is available.",
  provider: "Microsoft sign-in was cancelled or returned an error. Try again.",
  tenant: "The sign-in token came from an unexpected External ID tenant.",
  unavailable: "Sign-in is temporarily unavailable. Please try again later.",
  verification: "Microsoft returned, but the API could not verify the sign-in. Check the tenant and API configuration.",
  workforce: "Workforce sign-in is not configured. Contact your administrator.",
  "workforce-audience": "The Workforce API token audience does not match the API configuration.",
  "workforce-claim": "A required Workforce account detail is missing. Contact your administrator.",
  "workforce-invalid": "The account could not be authenticated by the Workforce tenant.",
  "workforce-issuer": "The sign-in token came from an unexpected Workforce tenant.",
  "workforce-tenant": "The sign-in token came from an unexpected Workforce tenant.",
  "workforce-verification": "Workforce sign-in could not be verified. Contact your administrator.",
};

type EmailSignInFormProps = {
  className?: string;
  idPrefix?: string;
  panelHint?: ReactNode;
  showAuthError?: boolean;
  variant?: "header" | "panel";
};

export function EmailSignInForm({
  className = "",
  idPrefix = "member-login",
  panelHint,
  showAuthError = true,
  variant = "header",
}: EmailSignInFormProps) {
  const isPanel = variant === "panel";
  const inputId = `${idPrefix}-email`;
  const errorId = `${idPrefix}-error`;
  const authErrorId = `${idPrefix}-auth-error`;
  const helpId = `${idPrefix}-help`;
  const testIdPrefix = idPrefix === "member-login" ? "member-login" : idPrefix;
  const [email, setEmail] = useState("");
  const [signInError, setSignInError] = useState<string | null>(null);
  const [authError, setAuthError] = useState(
    () => new URLSearchParams(window.location.search).get("authError"),
  );
  const visibleAuthError = showAuthError ? authError : null;
  const { mutateAsync: startLogin, isPending: isStartingLogin } = useStartAuthLogin();

  const clearUrlAuthError = () => {
    if (!authError) return;
    setAuthError(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("authError");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };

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

  const describedBy = signInError
    ? errorId
    : visibleAuthError
      ? authErrorId
      : helpId;

  return (
    <form
      onSubmit={(event) => void handleSignIn(event)}
      noValidate
      className={`landing-email-sign-in landing-email-sign-in--${variant} ${className}`}
      aria-label={isPanel ? "Member email sign-in" : "Member and employee sign-in"}
    >
      {isPanel && (
        <label htmlFor={inputId} className="landing-email-sign-in__panel-label">
          Member access · enter your email
        </label>
      )}
      <div
        className={[
          "landing-email-sign-in__control",
          `landing-email-sign-in__control--${variant}`,
          signInError ? "landing-email-sign-in__control--error" : "",
        ].filter(Boolean).join(" ")}
      >
        {!isPanel && (
          <label
            htmlFor={inputId}
            className="landing-email-sign-in__header-label"
            data-testid="label-member-login"
          >
            <Mail size={15} aria-hidden="true" />
            <span className="whitespace-nowrap">Member login</span>
          </label>
        )}
        <input
          id={inputId}
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          enterKeyHint="go"
          spellCheck={false}
          required
          maxLength={320}
          value={email}
          disabled={isStartingLogin}
          onChange={(event) => {
            setEmail(event.target.value);
            setSignInError(null);
            clearUrlAuthError();
          }}
          onBlur={() => {
            if (email.trim()) setSignInError(getSignInEmailError(email));
          }}
          placeholder="Email address"
          aria-label="Member or employee email address"
          aria-invalid={Boolean(signInError)}
          aria-describedby={describedBy}
          data-testid={idPrefix === "member-login" ? "input-member-login-email" : `input-${testIdPrefix}-email`}
          className="landing-email-sign-in__input"
        />
        <button
          type="submit"
          disabled={isStartingLogin}
          aria-label="Continue to sign in"
          title="Continue to sign in"
          data-testid={idPrefix === "member-login" ? "button-member-login-submit" : `button-${testIdPrefix}-submit`}
          className="landing-email-sign-in__submit"
        >
          {isStartingLogin ? (
            <LoaderCircle className="animate-spin" size={16} aria-hidden="true" />
          ) : (
            <ArrowRight size={16} aria-hidden="true" />
          )}
          {isPanel && <span>Continue</span>}
        </button>
      </div>
      {signInError ? (
        <p
          id={errorId}
          className="landing-email-sign-in__error"
          role="alert"
        >
          {signInError}
        </p>
      ) : visibleAuthError ? (
        <p
          id={authErrorId}
          className="landing-email-sign-in__error"
          role="alert"
        >
          {authErrorMessages[visibleAuthError] ?? "Sign-in could not be completed. Please try again."}
        </p>
      ) : isPanel ? (
        <p id={helpId} className="landing-email-sign-in__hint">
          {panelHint ?? "For current Scholars and Alumni."}
        </p>
      ) : (
        <p id={helpId} className="sr-only">
          Enter your email address and select Continue to sign in or press Enter.
        </p>
      )}
    </form>
  );
}
