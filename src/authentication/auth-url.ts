export function startEntraLogin(authorizationUrl: string): void {
  const target = new URL(authorizationUrl);
  if (target.protocol !== "https:") {
    throw new Error("The sign-in provider returned an invalid authorization URL.");
  }
  window.location.assign(target.toString());
}
