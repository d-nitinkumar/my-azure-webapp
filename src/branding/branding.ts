import {
  bestContrastForeground,
  DARK_SURFACE,
  ensureForegroundContrast,
  getBrandContrastWarnings,
  mixWithWhite as mixHexWithWhite,
} from "./contrast";

type BrandingEnv = {
  VITE_ORGANIZATION_NAME?: string;
  VITE_ORGANIZATION_SHORT_NAME?: string;
  VITE_BRAND_LOGO_PATH?: string;
  VITE_BRAND_ICON_PATH?: string;
  VITE_BRAND_PRIMARY_COLOR?: string;
  VITE_BRAND_ACCENT_COLOR?: string;
  VITE_SUPPORT_EMAIL?: string;
  BASE_URL: string;
};

export type BrandingConfig = {
  organizationName: string;
  shortName: string;
  logoPath: string;
  iconPath: string;
  primaryColor: string;
  accentColor: string;
  supportEmail: string;
};

const env = import.meta.env as unknown as BrandingEnv;

const readValue = (key: keyof BrandingEnv) =>
  typeof env[key] === "string" ? String(env[key]).trim() : "";

const organizationName = readValue("VITE_ORGANIZATION_NAME");
const shortName = readValue("VITE_ORGANIZATION_SHORT_NAME");
const logoPath = readValue("VITE_BRAND_LOGO_PATH");
const iconPath = readValue("VITE_BRAND_ICON_PATH");
const primaryColor = readValue("VITE_BRAND_PRIMARY_COLOR");
const accentColor = readValue("VITE_BRAND_ACCENT_COLOR");
const supportEmail = readValue("VITE_SUPPORT_EMAIL");

const isHexColor = (value: string) => /^#[\da-f]{6}$/i.test(value);
const isValidEmail = (value: string) =>
  /^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?(?:\.[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?)+$/i.test(value);
const isPublicAssetPath = (value: string) =>
  (value.startsWith("/") && !value.startsWith("//")) || /^https:\/\//i.test(value);

export const brandingContrastWarnings =
  isHexColor(primaryColor) && isHexColor(accentColor)
    ? getBrandContrastWarnings(primaryColor, accentColor)
    : [];

export const brandingConfig: BrandingConfig = {
  organizationName,
  shortName,
  logoPath,
  iconPath,
  primaryColor,
  accentColor,
  supportEmail,
};

export const brandingConfigErrors = [
  ...(!organizationName ? ["VITE_ORGANIZATION_NAME"] : []),
  ...(!shortName ? ["VITE_ORGANIZATION_SHORT_NAME"] : []),
  ...(!isPublicAssetPath(logoPath) ? ["VITE_BRAND_LOGO_PATH"] : []),
  ...(!isPublicAssetPath(iconPath) ? ["VITE_BRAND_ICON_PATH"] : []),
  ...(!isHexColor(primaryColor) ? ["VITE_BRAND_PRIMARY_COLOR (use #RRGGBB)"] : []),
  ...(!isHexColor(accentColor) ? ["VITE_BRAND_ACCENT_COLOR (use #RRGGBB)"] : []),
  ...(!supportEmail ? ["VITE_SUPPORT_EMAIL"] : []),
  ...(supportEmail && !isValidEmail(supportEmail) ? ["VITE_SUPPORT_EMAIL (use a valid email address)"] : []),
];

export function resolveBrandAsset(path: string): string {
  if (/^https:\/\//i.test(path)) return path;

  const basePath = env.BASE_URL || "/";
  const normalizedBasePath = basePath.endsWith("/") ? basePath : `${basePath}/`;
  const appBase = new URL(normalizedBasePath, window.location.origin);
  return new URL(path.replace(/^\/+/, ""), appBase).toString();
}

function hexToRgb(hex: string) {
  const value = hex.slice(1);
  return {
    r: Number.parseInt(value.slice(0, 2), 16) / 255,
    g: Number.parseInt(value.slice(2, 4), 16) / 255,
    b: Number.parseInt(value.slice(4, 6), 16) / 255,
  };
}

function rgbToHsl(hex: string) {
  const { r, g, b } = hexToRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case r:
        h = ((g - b) / delta) % 6;
        break;
      case g:
        h = (b - r) / delta + 2;
        break;
      default:
        h = (r - g) / delta + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function mixWithWhite(hex: string, whiteRatio: number) {
  return mixHexWithWhite(hex, whiteRatio);
}

function contrastingForeground(hex: string) {
  return rgbToHsl(bestContrastForeground(hex));
}

function setMeta(selector: string, content: string) {
  const element = document.head.querySelector<HTMLMetaElement>(selector);
  if (element) element.content = content;
}

export function applyBrandingToDocument(config: BrandingConfig) {
  const root = document.documentElement;
  const primaryHsl = rgbToHsl(config.primaryColor);
  const accentHsl = rgbToHsl(config.accentColor);
  const initialPrimaryDark = mixWithWhite(config.primaryColor, 0.26);
  const primaryDarkColor = ensureForegroundContrast(
    initialPrimaryDark,
    DARK_SURFACE,
  ).color;
  const primaryDarkHsl = rgbToHsl(primaryDarkColor);
  const accentSoftHsl = rgbToHsl(mixWithWhite(config.accentColor, 0.86));
  const primaryForeground = contrastingForeground(config.primaryColor);
  const accentForeground = contrastingForeground(config.accentColor);
  const primaryDarkForeground = contrastingForeground(primaryDarkColor);
  const accentOnPrimaryLight = ensureForegroundContrast(
    config.accentColor,
    config.primaryColor,
  ).color;
  const accentOnPrimaryDark = ensureForegroundContrast(
    config.accentColor,
    primaryDarkColor,
  ).color;

  root.style.setProperty("--brand-primary", config.primaryColor);
  root.style.setProperty("--brand-accent", config.accentColor);
  root.style.setProperty("--brand-primary-hsl", primaryHsl);
  root.style.setProperty("--brand-primary-dark-hsl", primaryDarkHsl);
  root.style.setProperty("--brand-accent-hsl", accentHsl);
  root.style.setProperty("--brand-accent-soft-hsl", accentSoftHsl);
  root.style.setProperty("--brand-primary-foreground-hsl", primaryForeground);
  root.style.setProperty(
    "--brand-primary-dark-foreground-hsl",
    primaryDarkForeground,
  );
  root.style.setProperty("--brand-accent-foreground-hsl", accentForeground);
  root.style.setProperty(
    "--brand-accent-on-primary-light",
    accentOnPrimaryLight,
  );
  root.style.setProperty(
    "--brand-accent-on-primary-dark",
    accentOnPrimaryDark,
  );
  root.style.setProperty("--brand-primary-border", `hsl(${primaryHsl})`);
  root.style.setProperty("--brand-accent-border", `hsl(${accentHsl})`);
  root.style.setProperty("--primary-border", `hsl(${primaryHsl})`);
  root.style.setProperty("--secondary-border", `hsl(${accentSoftHsl})`);
  root.style.setProperty("--accent-border", `hsl(${accentHsl})`);
  root.style.setProperty("--sidebar-primary-border", `hsl(${primaryHsl})`);

  document.title = `${config.organizationName} Member Community`;
  setMeta(
    'meta[name="description"]',
    `${config.shortName} Scholars and Alumni connect with people, support, and opportunities to thrive.`,
  );
  setMeta('meta[property="og:title"]', document.title);
  setMeta(
    'meta[property="og:description"]',
    `Connected by purpose: a community for ${config.shortName} Scholars and Alumni.`,
  );
  setMeta('meta[name="twitter:title"]', document.title);
  setMeta(
    'meta[name="twitter:description"]',
    `Connected by purpose: a community for ${config.shortName} Scholars and Alumni.`,
  );

  const icon = document.head.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (icon) {
    icon.href = resolveBrandAsset(config.iconPath);
    const extension = new URL(icon.href).pathname.split(".").pop()?.toLowerCase();
    icon.type = extension === "png" ? "image/png" : extension === "ico" ? "image/x-icon" : "image/svg+xml";
  }
}
