using Application.Abstractions;
using Application.Abstractions.Services;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SharedKernel;

namespace Infrastructure.Services;

internal sealed class ArtProductionCommit(IUnitOfWork unitOfWork) : IArtProductionCommit
{
    public async Task<Result> SaveAsync(CancellationToken cancellationToken)
    {
        try
        {
            await unitOfWork.SaveChangesAsync(cancellationToken);
            return Result.Success();
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict();
        }
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.ForeignKeyViolation or PostgresErrorCodes.UniqueViolation })
        {
            return Conflict();
        }
    }

    private static Result Conflict() => Result.Failure(new Error("ArtProduction.Conflict",
        "The production item or linked library assets changed while saving. Reload the item and try again."));
}
