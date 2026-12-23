import { randomUUID } from "node:crypto";
import { readFile, unlink } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { getScenarioState } from "../fixtures/shared-state";
import { UniqueFileGenerator } from "../fixtures/unique-file-generator";
import { ApiHelper } from "../helpers/api-helper";
import { ArtProductionPage } from "../pages/ArtProductionPage";

const { Given, When, Then, After } = createBdd();
const apiBase = process.env.API_BASE_URL || "http://localhost:8090";

interface Fixture {
    name: string;
    projectId?: number;
    sprite?: { id: number; name: string; fileId: number };
    spriteBytes?: Buffer;
    entityId?: number;
}

function fixture(page: Page): Fixture {
    const data = getScenarioState(page).getCustom<Fixture>("art-production");
    if (!data) throw new Error("Art Production fixtures were not provisioned");
    return data;
}

async function getProductionEntity(page: Page) {
    const { entityId } = fixture(page);
    const response = await page.request.get(
        `${apiBase}/art-production/${entityId}`,
    );
    await expect(response).toBeOK();
    return response.json();
}

Given("I have a project and a sprite for Art Production", async ({ page }) => {
    const api = new ApiHelper();
    const data: Fixture = { name: `Production ${randomUUID().slice(0, 8)}` };
    getScenarioState(page).setCustom("art-production", data);
    data.projectId = (await api.createProject(`${data.name} project`)).id;

    const file = await UniqueFileGenerator.generate("red_color.png");
    try {
        data.spriteBytes = await readFile(file);
        data.sprite = await api.createSprite(file, `${data.name} sprite`);
    } finally {
        await unlink(file);
    }
});

Given(
    "I am in the {string} Art Production gallery",
    async ({ page }, gallery: string) => {
        await new ArtProductionPage(page).goto(gallery);
    },
);

When(
    "I create a production {string} with dimension {string}",
    async ({ page }, kind: string, dimension: string) => {
        const data = fixture(page);
        const production = new ArtProductionPage(page);
        data.entityId = await production.create(
            kind,
            data.name,
            data.projectId!,
            dimension,
        );
        await production.open(data.name);
        expect(await getProductionEntity(page)).toMatchObject({
            kind: kind.toLowerCase(),
            name: data.name,
            description: "Library sprite production tracking",
            dimension: dimension.toLowerCase(),
            projectId: data.projectId,
            status: "planned",
        });
    },
);

When(
    "I change the production status to {string}",
    async ({ page }, status: string) => {
        await new ArtProductionPage(page).setStatus(status);
    },
);

When(
    "I link the library sprite and set it as the production thumbnail",
    async ({ page }) => {
        await new ArtProductionPage(page).linkSpriteAndSetThumbnail(
            fixture(page).sprite!.name,
        );
    },
);

Then(
    "the production entity should reference the existing sprite as its thumbnail",
    async ({ page }) => {
        const { sprite } = fixture(page);
        const ref = { type: "sprite", id: sprite!.id };
        await expect
            .poll(() => getProductionEntity(page))
            .toMatchObject({
                assets: [{ ...ref, name: sprite!.name }],
                thumbnail: ref,
                status: "approved",
            });
    },
);

When("I unlink the library sprite", async ({ page }) => {
    await new ArtProductionPage(page).unlink(fixture(page).sprite!.name);
});

Then(
    "the production entity should have no linked assets or thumbnail",
    async ({ page }) => {
        expect(await getProductionEntity(page)).toMatchObject({
            assets: [],
            thumbnail: null,
        });
    },
);

When(
    "I return to the production gallery and filter by my project, {string} and {string}",
    async ({ page }, dimension: string, status: string) => {
        await new ArtProductionPage(page).backAndFilter(
            fixture(page).projectId!,
            dimension,
            status,
        );
    },
);

Then(
    "the production entity should appear in the filtered gallery",
    async ({ page }) => {
        await expect(
            new ArtProductionPage(page).tile(fixture(page).name),
        ).toBeVisible();
    },
);

When(
    "I filter the production gallery by dimension {string}",
    async ({ page }, dimension: string) => {
        await new ArtProductionPage(page).filterDimension(dimension);
    },
);

Then(
    "the production entity should be absent from the filtered gallery",
    async ({ page }) => {
        const production = new ArtProductionPage(page);
        await production.expectEmptyGallery();
        await expect(production.tile(fixture(page).name)).toHaveCount(0);
    },
);

When("I delete the production entity from the gallery", async ({ page }) => {
    await new ArtProductionPage(page).deleteFromGallery(fixture(page).name);
});

Then(
    "the production entity should be gone and the library sprite should remain",
    async ({ page }) => {
        const data = fixture(page);
        const entity = await page.request.get(
            `${apiBase}/art-production/${data.entityId}`,
        );
        expect(entity.status()).toBe(404);
        data.entityId = undefined;
        const sprite = await page.request.get(
            `${apiBase}/sprites/${data.sprite!.id}`,
        );
        await expect(sprite).toBeOK();
        expect(await sprite.json()).toMatchObject({
            name: data.sprite!.name,
            fileId: data.sprite!.fileId,
        });
        const original = await page.request.get(
            `${apiBase}/files/${data.sprite!.fileId}`,
        );
        await expect(original).toBeOK();
        expect(await original.body()).toEqual(data.spriteBytes);
    },
);

After("@art-production", async ({ page }) => {
    const data = getScenarioState(page).getCustom<Fixture>("art-production");
    if (!data) return;

    if (data.entityId !== undefined) {
        const result = await page.request.delete(
            `${apiBase}/art-production/${data.entityId}`,
        );
        expect([204, 404]).toContain(result.status());
    }
    if (data.sprite) {
        await expect(
            await page.request.delete(
                `${apiBase}/sprites/${data.sprite.id}/soft`,
            ),
        ).toBeOK();
        await expect(
            await page.request.delete(
                `${apiBase}/recycled/sprite/${data.sprite.id}/permanent`,
            ),
        ).toBeOK();
    }
    if (data.projectId !== undefined) {
        await expect(
            await page.request.delete(`${apiBase}/projects/${data.projectId}`),
        ).toBeOK();
    }
});
