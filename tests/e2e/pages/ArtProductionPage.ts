import { expect, type Page } from "@playwright/test";
import { navigateToTab } from "../helpers/navigation-helper";

export class ArtProductionPage {
    constructor(private readonly page: Page) {}

    async goto(gallery: string): Promise<void> {
        await navigateToTab(this.page, "artProduction");
        await this.page
            .getByRole("tab", { name: gallery, exact: true })
            .click();
    }

    tile(name: string) {
        return this.page.getByTestId("art-production-tile").filter({
            has: this.page.getByText(name, { exact: true }),
        });
    }

    private assetRow(name: string) {
        return this.page.getByTestId("art-production-linked-asset").filter({
            has: this.page.getByText(name, { exact: true }),
        });
    }

    async create(
        kind: string,
        name: string,
        projectId: number,
        dimension: string,
    ): Promise<number> {
        await this.page
            .getByRole("button", { name: `New ${kind}`, exact: true })
            .click();
        const dialog = this.page.getByRole("dialog");
        await dialog.getByLabel("Name", { exact: true }).fill(name);
        await dialog
            .getByLabel("Description", { exact: true })
            .fill("Library sprite production tracking");
        await dialog
            .getByRole("combobox", { name: "Project", exact: true })
            .selectOption(String(projectId));
        await dialog
            .getByRole("combobox", { name: "Dimension", exact: true })
            .selectOption({ label: dimension });

        const creation = this.page.waitForResponse(
            (response) =>
                response.request().method() === "POST" &&
                new URL(response.url()).pathname.endsWith("/art-production"),
        );
        await dialog.getByRole("button", { name: "Save", exact: true }).click();
        const response = await creation;
        expect(response.ok()).toBe(true);
        const { id } = await response.json();
        expect(id).toEqual(expect.any(Number));
        await expect(dialog).toBeHidden();
        return id;
    }

    async open(name: string): Promise<void> {
        await this.tile(name).click();
        await expect(
            this.page.getByRole("heading", { name, exact: true }),
        ).toBeVisible();
    }

    async setStatus(status: string): Promise<void> {
        await this.page
            .getByRole("button", { name: "Edit", exact: true })
            .click();
        const dialog = this.page.getByRole("dialog");
        await dialog
            .getByRole("combobox", { name: "Status", exact: true })
            .selectOption({ label: status });
        await dialog.getByRole("button", { name: "Save", exact: true }).click();
        await expect(dialog).toBeHidden();
    }

    async linkSpriteAndSetThumbnail(name: string): Promise<void> {
        await this.page
            .getByRole("button", { name: "Link asset", exact: true })
            .click();
        const picker = this.page.getByRole("dialog");
        await picker
            .getByRole("combobox", { name: "Asset type", exact: true })
            .selectOption("sprite");
        await picker
            .getByPlaceholder("Search library", { exact: true })
            .fill(name);
        await picker.getByRole("button", { name }).click();
        const row = this.assetRow(name);
        await row
            .getByRole("button", { name: "Set as thumbnail", exact: true })
            .click();
        await expect(
            row.getByText("Sprite · Main thumbnail", { exact: true }),
        ).toBeVisible();
    }

    async unlink(name: string): Promise<void> {
        const row = this.assetRow(name);
        await row.getByRole("button", { name: "Unlink", exact: true }).click();
        await expect(row).toHaveCount(0);
    }

    async backAndFilter(
        projectId: number,
        dimension: string,
        status: string,
    ): Promise<void> {
        await this.page
            .getByRole("button", { name: "Back", exact: true })
            .click();
        await this.page
            .getByLabel("Project filter", { exact: true })
            .selectOption(String(projectId));
        await this.page
            .getByLabel("Status filter", { exact: true })
            .selectOption({ label: status });
        await this.filterDimension(dimension);
    }

    async filterDimension(dimension: string): Promise<void> {
        await this.page
            .getByLabel("Dimension filter", { exact: true })
            .selectOption({ label: dimension });
    }

    async expectEmptyGallery(): Promise<void> {
        await expect(
            this.page.getByText(/^No (characters|props) match$/),
        ).toBeVisible();
    }

    async deleteFromGallery(name: string): Promise<void> {
        await this.open(name);
        await this.page
            .getByRole("button", { name: "Delete", exact: true })
            .click();
        const dialog = this.page.getByRole("dialog");
        await dialog
            .getByRole("button", { name: "Delete", exact: true })
            .click();
        await expect(
            this.page.getByLabel("Dimension filter", { exact: true }),
        ).toBeVisible();
        await expect(this.tile(name)).toHaveCount(0);
    }
}
