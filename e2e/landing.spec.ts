import { expect, test } from "@playwright/test";

// Smoke scenario (phase 8): landing renders, then navigate to login.
// Not yet executed in the build environment — see playwright.config.ts.
test("landing loads and navigates to the login page", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/SML|سمل/);
  // The marketing header exposes a login action in both locales.
  const loginLink = page.getByRole("link", { name: /تسجيل الدخول|Log in|Login/ }).first();
  await expect(loginLink).toBeVisible();
  await loginLink.click();
  await expect(page).toHaveURL(/\/login/);
  // The login form is present with its two fields.
  await expect(page.locator("#login")).toBeVisible();
  await expect(page.locator("#password")).toBeVisible();
});

test("landing navigates to registration from a pricing CTA", async ({ page }) => {
  await page.goto("/");
  const cta = page.getByRole("link", { name: /ابدأ|اشترك|جرّب|Start|Subscribe|Get started/ }).first();
  await expect(cta).toBeVisible();
  await cta.click();
  await expect(page).toHaveURL(/\/register/);
});
