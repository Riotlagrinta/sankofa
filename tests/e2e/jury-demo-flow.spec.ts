import { expect, test } from "@playwright/test";

test.describe("Parcours Jury Sankofa IFT Lomé", () => {
  test("couvre accueil (Carte vivante + thème), annuaire, agenda, impact (boardroom), admin (tabs + Ctrl+K + reset)", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    // 1. Accueil / : Carte vivante visible, 0 erreur console, bascule thème
    await page.goto("/");
    await expect(
      page.getByRole("heading", {
        name: /mémoire vivante des communautés tech de lomé/i,
      }),
    ).toBeVisible();

    const networkSvg = page.locator("svg.sankofa-net");
    await expect(networkSvg).toBeVisible();
    await expect(networkSvg.locator(".sankofa-node")).toHaveCount(10); // IFT + 9 communautés

    // Bascule thème (Clair -> Sombre -> Noir)
    const themeGroup = page.getByRole("group", { name: "Choisir le thème" }).first();
    await themeGroup.getByRole("button", { name: "Clair" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");

    await themeGroup.getByRole("button", { name: "Noir" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "black");

    await themeGroup.getByRole("button", { name: "Sombre" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // 2. /communautes
    await page.goto("/communautes");
    await expect(
      page.getByRole("heading", { name: "Communautés partenaires" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Ouvrir le passeport" }).first(),
    ).toBeVisible();

    // 3. /agenda
    await page.goto("/agenda");
    await expect(
      page.getByRole("heading", { name: "Agenda des communautés" }),
    ).toBeVisible();

    // 4. /impact + Mode Réunion de direction + anonymisation < 5 visible
    await page.goto("/impact");
    await expect(
      page.getByRole("heading", { name: /Impact & Bilan des communautés/i }),
    ).toBeVisible();
    await expect(page.getByText(/Masqué \(< 5 personnes\)/).first()).toBeVisible();

    await page.getByRole("button", { name: /Mode Réunion de direction/i }).click();
    const boardroomDialog = page.getByRole("dialog", {
      name: /Mode Réunion de direction/i,
    });
    await expect(boardroomDialog).toBeVisible();
    await boardroomDialog.getByRole("button", { name: /Quitter \(Esc\)/i }).click();
    await expect(boardroomDialog).toBeHidden();

    // 5. /admin : refus en rôle public -> bascule Admin via démo -> onglets -> Ctrl+K -> reset démo
    await page.goto("/admin");
    await expect(
      page.getByRole("heading", {
        name: /Espace réservé à l'équipe IFT & à la Direction/i,
      }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Basculer en Administrateur IFT/i }).click();
    await expect(
      page.getByRole("heading", { name: /Tableau de bord administrateur/i }),
    ).toBeVisible();

    // Navigation entre les onglets admin
    const adminTabs = page.getByRole("navigation", {
      name: "Sections de l'espace administrateur",
    });
    await adminTabs.getByRole("button", { name: /Conventions/i }).click();
    await expect(
      page.getByRole("button", { name: /Télécharger PDF sécurisé/i }).first(),
    ).toBeVisible();

    await adminTabs.getByRole("button", { name: /Notion & Conflits/i }).click();
    await expect(
      page.getByRole("button", { name: /Synchroniser maintenant/i }),
    ).toBeVisible();

    await adminTabs.getByRole("button", { name: /Audit & Paramètres/i }).click();
    await expect(
      page.getByRole("heading", { name: /Journal d'audit/i }),
    ).toBeVisible();

    await adminTabs.getByRole("button", { name: /Vue d'ensemble/i }).click();

    // Recherche Ctrl+K sourcée
    await page.keyboard.press("ControlOrMeta+k");
    const searchDialog = page.getByRole("dialog", {
      name: /Assistant : recherche dans la mémoire des communautés/i,
    });
    await expect(searchDialog).toBeVisible();

    await searchDialog
      .getByRole("searchbox", { name: "Poser une question sur les archives" })
      .fill("Quelles conventions expirent ce trimestre ?");
    await searchDialog.getByRole("button", { name: "Demander" }).click();

    await expect(searchDialog.getByText(/Ancré ·/i)).toBeVisible();
    await expect(searchDialog.getByText("Sources vérifiées :")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(searchDialog).toBeHidden();

    // Visite guidée 90s complète + contrôle voix + reset démo
    const demoBar = page.getByRole("region", { name: "Contrôles de démonstration" });
    await demoBar.getByRole("button", { name: /Démo jury/i }).click();

    await demoBar.getByRole("button", { name: /Visite guidée/i }).click();
    const tourBubble = page.getByRole("complementary", {
      name: "Visite guidée de la plateforme",
    });
    await expect(tourBubble).toBeVisible();
    await expect(tourBubble.getByText(/1 · Réseau vivant/)).toBeVisible();

    const voiceBtn = tourBubble.getByRole("button", {
      name: /Couper la narration vocale|Activer la narration vocale/i,
    });
    if ((await voiceBtn.count()) > 0) {
      await voiceBtn.click();
      await expect(tourBubble.getByText("Muet")).toBeVisible();
    }

    for (let step = 0; step < 5; step++) {
      await tourBubble.locator("button").last().click();
    }
    await expect(tourBubble).toBeHidden();

    await demoBar.getByRole("button", { name: "Réinitialiser" }).click();
    const resetResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/demo/reset") && res.request().method() === "POST",
    );
    await demoBar
      .getByRole("button", { name: "Confirmer la réinitialisation ?" })
      .click();
    const resetResponse = await resetResponsePromise;
    expect(resetResponse.status()).toBe(200);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
