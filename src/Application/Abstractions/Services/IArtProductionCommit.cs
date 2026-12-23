using SharedKernel;

namespace Application.Abstractions.Services;

public interface IArtProductionCommit
{
    Task<Result> SaveAsync(CancellationToken cancellationToken);
}
