namespace Domain.Models;

public enum ArtProductionKind { Character, Prop }
public enum ArtProductionDimension { TwoD, ThreeD }
public enum ArtProductionStatus { Planned, InProgress, InReview, Approved }
public enum ArtProductionAssetType { Model, Sprite, TextureSet, Sound }

public readonly record struct ArtProductionAssetReference(ArtProductionAssetType Type, int Id);

public record ArtProductionDetails(
    ArtProductionKind Kind, string Name, string? Description, ArtProductionDimension Dimension,
    ArtProductionStatus Status, int ProjectId);

public sealed class ArtProductionItem : AggregateRoot
{
    public const int MaxNameLength = 200;
    public const int MaxDescriptionLength = 2000;

    private readonly List<ArtProductionAsset> _assets = new();

    private ArtProductionItem() { }

    public int Id { get; private set; }
    public ArtProductionKind Kind { get; private set; }
    public string Name { get; private set; } = string.Empty;
    public string? Description { get; private set; }
    public ArtProductionDimension Dimension { get; private set; }
    public ArtProductionStatus Status { get; private set; }
    public int? ProjectId { get; private set; }
    public Project? Project { get; private set; }
    public ArtProductionAssetType? ThumbnailAssetType { get; private set; }
    public int? ThumbnailAssetId { get; private set; }
    public int Revision { get; private set; }
    public IReadOnlyCollection<ArtProductionAsset> Assets => _assets.AsReadOnly();

    public static ArtProductionItem Create(
        ArtProductionDetails details,
        IReadOnlyCollection<ArtProductionAssetReference> assets,
        ArtProductionAssetReference? thumbnail)
    {
        var item = new ArtProductionItem();
        item.Update(details, assets, thumbnail);
        return item;
    }

    public void Update(
        ArtProductionDetails details,
        IReadOnlyCollection<ArtProductionAssetReference> assets,
        ArtProductionAssetReference? thumbnail)
    {
        var name = details.Name?.Trim();
        var description = details.Description?.Trim();
        if (string.IsNullOrEmpty(name) || name.Length > MaxNameLength)
            throw new ArgumentException($"Name must contain between 1 and {MaxNameLength} characters.");
        if (description?.Length > MaxDescriptionLength)
            throw new ArgumentException($"Description must contain at most {MaxDescriptionLength} characters.");
        if (details.ProjectId <= 0 || !Enum.IsDefined(details.Kind) ||
            !Enum.IsDefined(details.Dimension) || !Enum.IsDefined(details.Status))
            throw new ArgumentException("A valid project, kind, dimension and status are required.");

        var requestedAssets = assets.ToHashSet();
        if (requestedAssets.Count != assets.Count ||
            requestedAssets.Any(asset => asset.Id <= 0 || !Enum.IsDefined(asset.Type)))
            throw new ArgumentException("Asset links must reference distinct library assets.");
        if (thumbnail is not null && !requestedAssets.Contains(thumbnail.Value))
            throw new ArgumentException("The thumbnail must reference a linked asset.");

        Kind = details.Kind;
        Name = name;
        Description = string.IsNullOrEmpty(description) ? null : description;
        Dimension = details.Dimension;
        Status = details.Status;
        ProjectId = details.ProjectId;
        ThumbnailAssetType = thumbnail?.Type;
        ThumbnailAssetId = thumbnail?.Id;
        Revision++;

        _assets.RemoveAll(asset => !requestedAssets.Contains(asset.Reference));
        foreach (var existing in _assets)
            requestedAssets.Remove(existing.Reference);
        foreach (var asset in requestedAssets)
            _assets.Add(new ArtProductionAsset(asset));
    }
}

public sealed class ArtProductionAsset
{
    private ArtProductionAsset() { }

    internal ArtProductionAsset(ArtProductionAssetReference reference)
    {
        switch (reference.Type)
        {
            case ArtProductionAssetType.Model: ModelId = reference.Id; break;
            case ArtProductionAssetType.Sprite: SpriteId = reference.Id; break;
            case ArtProductionAssetType.TextureSet: TextureSetId = reference.Id; break;
            case ArtProductionAssetType.Sound: SoundId = reference.Id; break;
            default: throw new ArgumentOutOfRangeException(nameof(reference));
        }
    }

    public int Id { get; private set; }
    public int ArtProductionItemId { get; private set; }
    public int? ModelId { get; private set; }
    public int? SpriteId { get; private set; }
    public int? TextureSetId { get; private set; }
    public int? SoundId { get; private set; }

    public Model? Model { get; private set; }
    public Sprite? Sprite { get; private set; }
    public TextureSet? TextureSet { get; private set; }
    public Sound? Sound { get; private set; }

    public ArtProductionAssetReference Reference =>
        ModelId is { } modelId ? new(ArtProductionAssetType.Model, modelId) :
        SpriteId is { } spriteId ? new(ArtProductionAssetType.Sprite, spriteId) :
        TextureSetId is { } textureSetId ? new(ArtProductionAssetType.TextureSet, textureSetId) :
        new(ArtProductionAssetType.Sound, SoundId!.Value);
}
