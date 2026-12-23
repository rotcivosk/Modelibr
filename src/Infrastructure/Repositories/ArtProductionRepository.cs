using Application.Abstractions.Repositories;
using Application.ArtProduction;
using Domain.Models;
using Domain.ValueObjects;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

internal sealed class ArtProductionRepository(ApplicationDbContext context) : IArtProductionRepository
{
    public async Task<IReadOnlyList<ArtProductionItemDto>> ListAsync(
        ArtProductionFilter filter, CancellationToken cancellationToken)
    {
        var query = ReadQuery();
        if (filter.Kind is { } kind)
            query = query.Where(item => item.Kind == kind);
        if (filter.ProjectId is { } projectId)
            query = query.Where(item => item.ProjectId == projectId);
        if (filter.Dimension is { } dimension)
            query = query.Where(item => item.Dimension == dimension);
        if (filter.Status is { } status)
            query = query.Where(item => item.Status == status);
        var items = await query.OrderBy(item => item.Name).ThenBy(item => item.Id).ToListAsync(cancellationToken);
        return items.Select(ToDto).ToArray();
    }

    public async Task<ArtProductionItemDto?> GetAsync(int id, CancellationToken cancellationToken)
    {
        var item = await ReadQuery().SingleOrDefaultAsync(entry => entry.Id == id, cancellationToken);
        return item is null ? null : ToDto(item);
    }

    public Task<ArtProductionItem?> GetForUpdateAsync(int id, CancellationToken cancellationToken) =>
        context.ArtProductionItems.Include(item => item.Assets)
            .SingleOrDefaultAsync(item => item.Id == id, cancellationToken);

    public Task<bool> ProjectExistsAsync(int projectId, CancellationToken cancellationToken) =>
        context.Projects.AnyAsync(project => project.Id == projectId, cancellationToken);

    public async Task<bool> AssetsExistAsync(
        IReadOnlyCollection<ArtProductionAssetReference> assets, CancellationToken cancellationToken)
    {
        foreach (var group in assets.GroupBy(asset => asset.Type))
        {
            var ids = group.Select(asset => asset.Id).ToArray();
            var existingCount = group.Key switch
            {
                ArtProductionAssetType.Model => await context.Models.CountAsync(asset => ids.Contains(asset.Id), cancellationToken),
                ArtProductionAssetType.Sprite => await context.Sprites.CountAsync(asset => ids.Contains(asset.Id), cancellationToken),
                ArtProductionAssetType.TextureSet => await context.TextureSets.CountAsync(asset => ids.Contains(asset.Id), cancellationToken),
                ArtProductionAssetType.Sound => await context.Sounds.CountAsync(asset => ids.Contains(asset.Id), cancellationToken),
                _ => 0
            };
            if (existingCount != ids.Length)
                return false;
        }
        return true;
    }

    public void Add(ArtProductionItem item) => context.ArtProductionItems.Add(item);

    public void Remove(ArtProductionItem item) => context.ArtProductionItems.Remove(item);

    private IQueryable<ArtProductionItem> ReadQuery() =>
        context.ArtProductionItems.AsNoTracking().AsSplitQuery()
            .Include(item => item.Project)
            .Include(item => item.Assets).ThenInclude(asset => asset.Model)
            .Include(item => item.Assets).ThenInclude(asset => asset.Sprite)
            .Include(item => item.Assets).ThenInclude(asset => asset.TextureSet).ThenInclude(textureSet => textureSet!.Textures)
            .Include(item => item.Assets).ThenInclude(asset => asset.Sound);

    private static ArtProductionItemDto ToDto(ArtProductionItem item)
    {
        var assets = item.Assets.OrderBy(asset => asset.Id)
            .Select(AssetDto).OfType<ArtProductionAssetDto>().ToArray();
        var selected = item.ThumbnailAssetType is { } type
            ? assets.FirstOrDefault(asset => asset.Type == ArtProductionValues.Format(type) && asset.Id == item.ThumbnailAssetId)
            : null;

        return new ArtProductionItemDto(
            item.Id, ArtProductionValues.Format(item.Kind), item.Name, item.Description,
            ArtProductionValues.Dimension(item.Dimension), ArtProductionValues.Format(item.Status),
            item.ProjectId, item.Project?.Name, assets,
            selected is null ? null : new ArtProductionAssetInput(selected.Type, selected.Id));
    }

    private static ArtProductionAssetDto? AssetDto(ArtProductionAsset asset)
    {
        var reference = asset.Reference;
        var type = ArtProductionValues.Format(reference.Type);
        var id = reference.Id;
        return asset switch
        {
            { Model: { } model } => new(type, id, model.Name, $"/models/{id}/thumbnail/file?v={model.ActiveVersionId}"),
            { Sprite: { } sprite } => new(type, id, sprite.Name, $"/files/{sprite.FileId}/preview"),
            { TextureSet: { } textureSet } => new(type, id, textureSet.Name, TexturePreview(textureSet)),
            { Sound: { } sound } => new(type, id, sound.Name, $"/sounds/{id}/waveform"),
            _ => null
        };
    }

    private static string? TexturePreview(TextureSet textureSet)
    {
        if (!string.IsNullOrEmpty(textureSet.ThumbnailPath))
            return $"/texture-sets/{textureSet.Id}/thumbnail/file";

        var texture = textureSet.GetTextureOfType(TextureType.Albedo) ??
            textureSet.Textures.OrderBy(texture => texture.Id).FirstOrDefault();
        return texture is null ? null : $"/files/{texture.FileId}/preview";
    }

}
