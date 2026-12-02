const commonDomainCorrections: Record<string, string> = {
  "gmail.comm": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.cmo": "gmail.com",
  "gmai.com": "gmail.com",
  "gmial.com": "gmail.com",
  "outlook.comm": "outlook.com",
  "outlook.con": "outlook.com",
  "hotmail.comm": "hotmail.com",
  "yahoo.comm": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "icloud.comm": "icloud.com",
};

export function getSignInEmailError(value: string): string | null {
  const email = value.trim();
  if (!email) return "Email address is required.";
  if (email.length > 320) return "Email address must be 320 characters or fewer.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return "Enter a valid email address.";
  }

  const separator = email.lastIndexOf("@");
  const localPart = email.slice(0, separator);
  const domain = email.slice(separator + 1).toLowerCase();
  const suggestedDomain = commonDomainCorrections[domain];
  if (suggestedDomain) {
    return `Check the email domain spelling. Did you mean ${localPart}@${suggestedDomain}?`;
  }

  return null;
}
