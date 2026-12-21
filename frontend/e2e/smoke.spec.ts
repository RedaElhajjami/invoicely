import { expect, test } from "@playwright/test";

test("la page d'accueil mène à la connexion", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: /connexion|se connecter|commencer/i }).first().click();
  await expect(page).toHaveURL(/\/login$/);
});

test("les pages privées redirigent vers /login sans session", async ({ page }) => {
  for (const path of ["/dashboard", "/invoices", "/clients", "/invoices/new"]) {
    await page.goto(path);
    await expect(page, `${path} doit rediriger`).toHaveURL(/\/login$/);
  }
});

test("le formulaire de connexion valide l'email", async ({ page }) => {
  await page.goto("/login");
  const email = page.getByLabel(/email/i);
  await email.fill("pas-un-email");
  await page.getByLabel(/mot de passe/i).fill("secret123");
  await page.getByRole("button", { name: "Se connecter", exact: true }).click();
  // Validation native du navigateur : on reste sur /login
  await expect(page).toHaveURL(/\/login$/);
  expect(await email.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
});

test("on peut basculer vers la création de compte", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await expect(page.getByRole("button", { name: "Créer mon compte" })).toBeVisible();
});

test("une facture publique inconnue affiche un message clair", async ({ page }) => {
  await page.goto(`/i/${"0".repeat(48)}`);
  await expect(page.getByText(/introuvable/i)).toBeVisible();
});

test("le sélecteur de langue passe l'interface en anglais", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "EN" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome back");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
