using Application.ArtProduction;
using Domain.Models;

namespace Application.Abstractions.Repositories;

public interface IArtProductionRepository
{
    Task<IReadOnlyList<ArtProductionItemDto>> ListAsync(ArtProductionFilter filter, CancellationToken cancellationToken);
    Task<ArtProductionItemDto?> GetAsync(int id, CancellationToken cancellationToken);
    Task<ArtProductionItem?> GetForUpdateAsync(int id, CancellationToken cancellationToken);
    Task<bool> ProjectExistsAsync(int projectId, CancellationToken cancellationToken);
    Task<bool> AssetsExistAsync(IReadOnlyCollection<ArtProductionAssetReference> assets, CancellationToken cancellationToken);
    void Add(ArtProductionItem item);
    void Remove(ArtProductionItem item);
}
