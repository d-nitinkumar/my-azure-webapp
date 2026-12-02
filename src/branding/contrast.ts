export const MINIMUM_TEXT_CONTRAST = 4.5;

export const LIGHT_SURFACE = "#f2f4f8";
export const DARK_SURFACE = "#10212d";
export const PRIMARY_FOREGROUND_DARK = "#173c58";
export const PRIMARY_FOREGROUND_LIGHT = "#ffffff";
const PRIMARY_FOREGROUND_BLACK = "#000000";

type RGB = { r: number; g: number; b: number };

export type ContrastAdjustment = {
  color: string;
  ratio: number;
  adjusted: boolean;
};

function toRgb(hex: string): RGB {
  const value = hex.slice(1);
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function relativeLuminance(hex: string): number {
  const { r, g, b } = toRgb(hex);
  const linearize = (channel: number) => {
    const normalized = channel / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  };

  return (
    0.2126 * linearize(r) +
    0.7152 * linearize(g) +
    0.0722 * linearize(b)
  );
}

export function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

export function mixWithWhite(hex: string, whiteRatio: number): string {
  const { r, g, b } = toRgb(hex);
  const mix = (channel: number) =>
    Math.round(channel * (1 - whiteRatio) + 255 * whiteRatio);

  return `#${[mix(r), mix(g), mix(b)]
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`;
}

function mixWithTarget(source: string, target: string, ratio: number): string {
  const sourceRgb = toRgb(source);
  const targetRgb = toRgb(target);
  const mix = (from: number, to: number) =>
    Math.round(from * (1 - ratio) + to * ratio);

  return `#${[
    mix(sourceRgb.r, targetRgb.r),
    mix(sourceRgb.g, targetRgb.g),
    mix(sourceRgb.b, targetRgb.b),
  ]
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`;
}

export function bestContrastForeground(background: string): string {
  const candidates = [
    PRIMARY_FOREGROUND_DARK,
    PRIMARY_FOREGROUND_BLACK,
    PRIMARY_FOREGROUND_LIGHT,
  ];
  return candidates.reduce((best, candidate) =>
    contrastRatio(candidate, background) > contrastRatio(best, background)
      ? candidate
      : best,
  );
}

export function ensureForegroundContrast(
  foreground: string,
  background: string,
  minimum = MINIMUM_TEXT_CONTRAST,
): ContrastAdjustment {
  const currentRatio = contrastRatio(foreground, background);
  if (currentRatio >= minimum) {
    return { color: foreground, ratio: currentRatio, adjusted: false };
  }

  const adjustments = [
    PRIMARY_FOREGROUND_DARK,
    PRIMARY_FOREGROUND_BLACK,
    PRIMARY_FOREGROUND_LIGHT,
  ]
    .map((target) => {
      for (let step = 1; step <= 100; step += 1) {
        const color = mixWithTarget(foreground, target, step / 100);
        const ratio = contrastRatio(color, background);
        if (ratio >= minimum) {
          return { color, ratio, adjusted: true, steps: step };
        }
      }
      return null;
    })
    .filter((adjustment): adjustment is ContrastAdjustment & { steps: number } =>
      adjustment !== null,
    );

  if (adjustments.length > 0) {
    return adjustments.reduce((closest, candidate) =>
      candidate.steps < closest.steps ? candidate : closest,
    );
  }

  const bestColor = bestContrastForeground(background);
  return {
    color: bestColor,
    ratio: contrastRatio(bestColor, background),
    adjusted: true,
  };
}

export function getBrandContrastWarnings(
  primaryColor: string,
  accentColor: string,
): string[] {
  const warnings: string[] = [];
  const primaryOnLightRatio = contrastRatio(primaryColor, LIGHT_SURFACE);
  if (primaryOnLightRatio < MINIMUM_TEXT_CONTRAST) {
    warnings.push(
      `VITE_BRAND_PRIMARY_COLOR is only ${primaryOnLightRatio.toFixed(2)}:1 as text on light surfaces. Choose a darker color to meet the 4.5:1 text contrast target.`,
    );
  }

  const initialDarkPrimary = mixWithWhite(primaryColor, 0.26);
  const darkPrimaryRatio = contrastRatio(initialDarkPrimary, DARK_SURFACE);
  if (darkPrimaryRatio < MINIMUM_TEXT_CONTRAST) {
    warnings.push(
      `VITE_BRAND_PRIMARY_COLOR needs extra lightening for dark-theme text (${darkPrimaryRatio.toFixed(2)}:1 before adjustment; target 4.5:1). Choose a lighter primary color to avoid an automatic shade adjustment.`,
    );
  }

  const primaryDark = ensureForegroundContrast(
    initialDarkPrimary,
    DARK_SURFACE,
  ).color;
  const accentOnLightPrimaryRatio = contrastRatio(accentColor, primaryColor);
  const accentOnDarkPrimaryRatio = contrastRatio(accentColor, primaryDark);
  if (
    accentOnLightPrimaryRatio < MINIMUM_TEXT_CONTRAST ||
    accentOnDarkPrimaryRatio < MINIMUM_TEXT_CONTRAST
  ) {
    warnings.push(
      `VITE_BRAND_ACCENT_COLOR does not meet 4.5:1 as a label on primary panels (light ${accentOnLightPrimaryRatio.toFixed(2)}:1, dark ${accentOnDarkPrimaryRatio.toFixed(2)}:1). The app adjusts those label shades automatically; choose an accent with stronger contrast for closer color fidelity.`,
    );
  }

  const softAccentSurface = mixWithWhite(accentColor, 0.86);
  const softAccentTextRatio = contrastRatio(
    PRIMARY_FOREGROUND_DARK,
    softAccentSurface,
  );
  if (softAccentTextRatio < MINIMUM_TEXT_CONTRAST) {
    warnings.push(
      `VITE_BRAND_ACCENT_COLOR makes text on the soft accent surface only ${softAccentTextRatio.toFixed(2)}:1. Choose a lighter accent color to keep that surface readable.`,
    );
  }

  const primaryButtonRatio = contrastRatio(
    bestContrastForeground(primaryColor),
    primaryColor,
  );
  const darkPrimaryButtonRatio = contrastRatio(
    bestContrastForeground(primaryDark),
    primaryDark,
  );
  const accentButtonRatio = contrastRatio(
    bestContrastForeground(accentColor),
    accentColor,
  );
  if (
    primaryButtonRatio < MINIMUM_TEXT_CONTRAST ||
    darkPrimaryButtonRatio < MINIMUM_TEXT_CONTRAST ||
    accentButtonRatio < MINIMUM_TEXT_CONTRAST
  ) {
    warnings.push(
      "A brand button color cannot provide 4.5:1 text contrast with either dark or light text. Choose a lighter or darker brand color.",
    );
  }

  return warnings;
}
