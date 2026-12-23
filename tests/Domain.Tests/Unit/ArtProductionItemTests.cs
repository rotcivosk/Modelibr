using Domain.Models;
using Xunit;

namespace Domain.Tests.Unit;

public class ArtProductionItemTests
{
    private static readonly ArtProductionDetails Details = new(
        ArtProductionKind.Character, "Courier", null, ArtProductionDimension.ThreeD,
        ArtProductionStatus.Planned, 4);

    [Fact]
    public void Update_When_ThumbnailIsUnlinked_ReplacesItAndRetainsOtherLinks()
    {
        var model = new ArtProductionAssetReference(ArtProductionAssetType.Model, 1);
        var sprite = new ArtProductionAssetReference(ArtProductionAssetType.Sprite, 1);
        var item = ArtProductionItem.Create(Details, [model, sprite], model);
        var spriteLink = item.Assets.Single(asset => asset.Reference == sprite);

        item.Update(Details with { Status = ArtProductionStatus.Approved }, [sprite], sprite);

        Assert.Same(spriteLink, Assert.Single(item.Assets));
        Assert.Equal(ArtProductionAssetType.Sprite, item.ThumbnailAssetType);
        Assert.Equal(sprite.Id, item.ThumbnailAssetId);
        Assert.Equal(ArtProductionStatus.Approved, item.Status);
    }

    [Fact]
    public void Update_When_ThumbnailIsOutsideLinks_RejectsTheEntireChange()
    {
        var model = new ArtProductionAssetReference(ArtProductionAssetType.Model, 1);
        var item = ArtProductionItem.Create(Details, [model], model);

        Assert.Throws<ArgumentException>(() => item.Update(Details with { Name = "Different" }, [], model));

        Assert.Equal(Details.Name, item.Name);
        Assert.Equal(model, Assert.Single(item.Assets).Reference);
        Assert.Equal(model.Id, item.ThumbnailAssetId);
    }

    [Fact]
    public void Create_When_AssetLinkIsRepeated_RejectsTheInput()
    {
        var sound = new ArtProductionAssetReference(ArtProductionAssetType.Sound, 1);

        Assert.Throws<ArgumentException>(() => ArtProductionItem.Create(Details, [sound, sound], null));
    }
}
