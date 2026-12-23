using System.Net;
using System.Net.Http.Json;
using Application.ArtProduction;
using Domain.Models;
using Domain.ValueObjects;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace WebApi.Tests.Integration;

[Trait("Category", "Integration")]
[Collection(PostgresIntegrationCollection.Name)]
public class ArtProductionIntegrationTests(ModelibrWebFactory factory) : IClassFixture<ModelibrWebFactory>
{
    [Fact]
    public async Task CreateEditDelete_WithExistingLibraryAssets_PreservesAssetsAndFiles()
    {
        using var client = factory.CreateClient();
        using var scope = factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var now = DateTime.UtcNow;
        var project = Project.Create("Production project", null, now);
        var model = Model.Create("Courier model", now);
        var textureSet = TextureSet.Create("Courier colors", now);
        var sprite = Sprite.Create("Courier sprite", CreateFile("courier.png", "image/png", FileType.Sprite, 'a', now),
            SpriteType.Static, now);
        var sound = Sound.Create("Courier audio", CreateFile("cue.wav", "audio/wav", FileType.Wav, 'b', now),
            1, null, now);
        context.AddRange(project, model, textureSet, sprite, sound);
        await context.SaveChangesAsync();

        ArtProductionAssetInput[] links =
        [
            new("model", model.Id), new("textureSet", textureSet.Id),
            new("sprite", sprite.Id), new("sound", sound.Id)
        ];
        var input = new ArtProductionInput("character", "Courier", "Lead", "3d", "planned", project.Id, links, links[2]);
        using var create = await client.PostAsJsonAsync("/art-production", input);
        Assert.Equal(HttpStatusCode.Created, create.StatusCode);
        var created = await create.Content.ReadFromJsonAsync<ArtProductionItemDto>();
        Assert.NotNull(created);
        Assert.Equal(4, created.Assets.Count);
        Assert.Equal(links[2], created.Thumbnail);
        Assert.Contains(created.Assets, asset => asset.PreviewUrl == $"/files/{sprite.FileId}/preview");

        using var rejected = await client.PutAsJsonAsync($"/art-production/{created.Id}", input with { Assets = [links[0]] });
        Assert.Equal(HttpStatusCode.BadRequest, rejected.StatusCode);
        var route = $"/art-production?kind=character&projectId={project.Id}&dimension=3d&status=planned";
        Assert.Contains(await client.GetFromJsonAsync<ArtProductionItemDto[]>(route) ?? [], item => item.Id == created.Id);

        using var edit = await client.PutAsJsonAsync($"/art-production/{created.Id}",
            input with { Status = "approved", Assets = [links[0]], Thumbnail = links[0] });
        edit.EnsureSuccessStatusCode();
        var updated = await edit.Content.ReadFromJsonAsync<ArtProductionItemDto>();
        Assert.NotNull(updated);
        Assert.Equal("approved", updated.Status);
        Assert.Equal(links[0], updated.Thumbnail);
        Assert.Single(updated.Assets);

        using var delete = await client.DeleteAsync($"/art-production/{created.Id}");
        Assert.Equal(HttpStatusCode.NoContent, delete.StatusCode);
        Assert.True(await context.Models.AnyAsync(asset => asset.Id == model.Id));
        Assert.True(await context.TextureSets.AnyAsync(asset => asset.Id == textureSet.Id));
        Assert.True(await context.Sprites.AnyAsync(asset => asset.Id == sprite.Id));
        Assert.True(await context.Sounds.AnyAsync(asset => asset.Id == sound.Id));
        Assert.Equal(2, await context.Files.CountAsync(file => file.Id == sprite.FileId || file.Id == sound.FileId));
    }

    [Fact]
    public async Task Get_AfterLibraryAssetAndProjectDeletion_StillReturnsTheProductionItem()
    {
        using var client = factory.CreateClient();
        using var scope = factory.Services.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var now = DateTime.UtcNow;
        var project = Project.Create("Orphan-safe project", null, now);
        var model = Model.Create("Orphan-safe model", now);
        context.AddRange(project, model);
        await context.SaveChangesAsync();

        var reference = new ArtProductionAssetInput("model", model.Id);
        var input = new ArtProductionInput("prop", "Lantern", null, "2d", "inReview", project.Id, [reference], reference);
        using var response = await client.PostAsJsonAsync("/art-production", input);
        response.EnsureSuccessStatusCode();
        var created = await response.Content.ReadFromJsonAsync<ArtProductionItemDto>();
        Assert.NotNull(created);

        model.SoftDelete(now);
        await context.SaveChangesAsync();
        var withoutSoftDeletedAsset = await client.GetFromJsonAsync<ArtProductionItemDto>($"/art-production/{created.Id}");
        Assert.NotNull(withoutSoftDeletedAsset);
        Assert.Empty(withoutSoftDeletedAsset.Assets);
        Assert.Null(withoutSoftDeletedAsset.Thumbnail);

        context.RemoveRange(project, model);
        await context.SaveChangesAsync();
        var orphan = await client.GetFromJsonAsync<ArtProductionItemDto>($"/art-production/{created.Id}");
        Assert.NotNull(orphan);
        Assert.Null(orphan.ProjectId);
        Assert.Empty(orphan.Assets);
        Assert.Null(orphan.Thumbnail);
    }

    private static Domain.Models.File CreateFile(string name, string mediaType, FileType type, char hash, DateTime now) =>
        Domain.Models.File.Create(name, name, $"uploads/{name}", mediaType, type, 1, new string(hash, 64), now);
}
