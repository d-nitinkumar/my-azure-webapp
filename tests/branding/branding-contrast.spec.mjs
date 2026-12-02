import assert from "node:assert/strict";
import test from "node:test";

import {
  bestContrastForeground,
  contrastRatio,
  DARK_SURFACE,
  ensureForegroundContrast,
  getBrandContrastWarnings,
  MINIMUM_TEXT_CONTRAST,
} from "../../src/branding/contrast.ts";

test("calculates the WCAG contrast ratio for black and white", () => {
  assert.equal(contrastRatio("#000000", "#ffffff"), 21);
});

test("selects readable dark or light foregrounds for brand fills", () => {
  const darkFill = "#153f5c";
  const lightFill = "#efc96b";
  const middleFill = "#888888";

  assert.equal(bestContrastForeground(darkFill), "#ffffff");
  assert.equal(bestContrastForeground(lightFill), "#000000");
  assert.ok(contrastRatio(bestContrastForeground(middleFill), middleFill) >= MINIMUM_TEXT_CONTRAST);
  assert.ok(contrastRatio(bestContrastForeground(darkFill), darkFill) >= MINIMUM_TEXT_CONTRAST);
  assert.ok(contrastRatio(bestContrastForeground(lightFill), lightFill) >= MINIMUM_TEXT_CONTRAST);
});

test("adjusts a low-contrast foreground until it meets the text threshold", () => {
  const adjustment = ensureForegroundContrast("#d9c878", "#ffffff");

  assert.equal(adjustment.adjusted, true);
  assert.ok(adjustment.ratio >= MINIMUM_TEXT_CONTRAST);
  assert.ok(contrastRatio(adjustment.color, "#ffffff") >= MINIMUM_TEXT_CONTRAST);
});

test("lightens the dark-theme primary to a readable value when needed", () => {
  const lightened = ensureForegroundContrast("#426184", DARK_SURFACE);

  assert.equal(lightened.adjusted, true);
  assert.ok(lightened.ratio >= MINIMUM_TEXT_CONTRAST);
});

test("reports actionable configuration warnings for low-contrast brand pairs", () => {
  const warnings = getBrandContrastWarnings("#1a5678", "#c18c22");

  assert.ok(warnings.length > 0);
  assert.ok(warnings.some((warning) => warning.includes("VITE_BRAND_PRIMARY_COLOR")));
  assert.ok(warnings.some((warning) => warning.includes("VITE_BRAND_ACCENT_COLOR")));
  assert.ok(warnings.every((warning) => warning.includes("4.5:1") || warning.includes("contrast")));
});
