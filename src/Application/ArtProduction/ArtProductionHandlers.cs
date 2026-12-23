using Application.Abstractions.Messaging;
using Application.Abstractions.Repositories;
using Application.Abstractions.Services;
using Domain.Models;
using SharedKernel;

namespace Application.ArtProduction;

public record ListArtProductionQuery(string? Kind, int? ProjectId, string? Dimension, string? Status)
    : IQuery<IReadOnlyList<ArtProductionItemDto>>;

public record GetArtProductionQuery(int Id) : IQuery<ArtProductionItemDto>;
public record CreateArtProductionCommand(ArtProductionInput Input) : ICommand<ArtProductionItemDto>;
public record UpdateArtProductionCommand(int Id, ArtProductionInput Input) : ICommand<ArtProductionItemDto>;
public record DeleteArtProductionCommand(int Id) : ICommand;

internal sealed class ListArtProductionQueryHandler(IArtProductionRepository repository)
    : IQueryHandler<ListArtProductionQuery, IReadOnlyList<ArtProductionItemDto>>
{
    public async Task<Result<IReadOnlyList<ArtProductionItemDto>>> Handle(
        ListArtProductionQuery query, CancellationToken cancellationToken)
    {
        try
        {
            if (query.ProjectId is <= 0)
                throw new ArgumentException("Invalid project.");
            var filter = new ArtProductionFilter(
                query.Kind is null ? null : ArtProductionValues.Parse<ArtProductionKind>(query.Kind, "kind"),
                query.ProjectId,
                query.Dimension is null ? null : ArtProductionValues.ParseDimension(query.Dimension),
                query.Status is null ? null : ArtProductionValues.Parse<ArtProductionStatus>(query.Status, "status"));
            return Result.Success(await repository.ListAsync(filter, cancellationToken));
        }
        catch (ArgumentException ex)
        {
            return Result.Failure<IReadOnlyList<ArtProductionItemDto>>(ArtProductionErrors.InvalidInput(ex.Message));
        }
    }
}

internal sealed class GetArtProductionQueryHandler(IArtProductionRepository repository)
    : IQueryHandler<GetArtProductionQuery, ArtProductionItemDto>
{
    public async Task<Result<ArtProductionItemDto>> Handle(GetArtProductionQuery query, CancellationToken cancellationToken)
    {
        var item = await repository.GetAsync(query.Id, cancellationToken);
        return item is null ? Result.Failure<ArtProductionItemDto>(ArtProductionErrors.NotFound) : Result.Success(item);
    }
}

internal sealed class CreateArtProductionCommandHandler(IArtProductionRepository repository, IArtProductionCommit commit)
    : ICommandHandler<CreateArtProductionCommand, ArtProductionItemDto>
{
    public Task<Result<ArtProductionItemDto>> Handle(CreateArtProductionCommand command, CancellationToken cancellationToken) =>
        ArtProductionWrite.SaveAsync(command.Input, null, repository, commit, cancellationToken);
}

internal sealed class UpdateArtProductionCommandHandler(IArtProductionRepository repository, IArtProductionCommit commit)
    : ICommandHandler<UpdateArtProductionCommand, ArtProductionItemDto>
{
    public async Task<Result<ArtProductionItemDto>> Handle(UpdateArtProductionCommand command, CancellationToken cancellationToken)
    {
        var item = await repository.GetForUpdateAsync(command.Id, cancellationToken);
        return item is null
            ? Result.Failure<ArtProductionItemDto>(ArtProductionErrors.NotFound)
            : await ArtProductionWrite.SaveAsync(command.Input, item, repository, commit, cancellationToken);
    }
}

internal sealed class DeleteArtProductionCommandHandler(IArtProductionRepository repository, IArtProductionCommit commit)
    : ICommandHandler<DeleteArtProductionCommand>
{
    public async Task<Result> Handle(DeleteArtProductionCommand command, CancellationToken cancellationToken)
    {
        var item = await repository.GetForUpdateAsync(command.Id, cancellationToken);
        if (item is null)
            return Result.Failure(ArtProductionErrors.NotFound);

        repository.Remove(item);
        return await commit.SaveAsync(cancellationToken);
    }
}

internal static class ArtProductionWrite
{
    internal static async Task<Result<ArtProductionItemDto>> SaveAsync(
        ArtProductionInput input, ArtProductionItem? existing, IArtProductionRepository repository,
        IArtProductionCommit commit, CancellationToken cancellationToken)
    {
        ArtProductionItem item;
        ArtProductionAssetReference[] assets;
        try
        {
            var details = new ArtProductionDetails(
                ArtProductionValues.Parse<ArtProductionKind>(input.Kind, "kind"), input.Name, input.Description,
                ArtProductionValues.ParseDimension(input.Dimension),
                ArtProductionValues.Parse<ArtProductionStatus>(input.Status, "status"), input.ProjectId);
            assets = (input.Assets ?? []).Select(ArtProductionValues.ParseAsset).ToArray();
            var thumbnail = input.Thumbnail is null ? (ArtProductionAssetReference?)null : ArtProductionValues.ParseAsset(input.Thumbnail);
            if (existing is null)
            {
                item = ArtProductionItem.Create(details, assets, thumbnail);
            }
            else
            {
                existing.Update(details, assets, thumbnail);
                item = existing;
            }
        }
        catch (ArgumentException ex)
        {
            return Result.Failure<ArtProductionItemDto>(ArtProductionErrors.InvalidInput(ex.Message));
        }

        if (!await repository.ProjectExistsAsync(input.ProjectId, cancellationToken))
            return Result.Failure<ArtProductionItemDto>(new Error("ArtProduction.ProjectNotFound", "The selected project no longer exists."));
        if (!await repository.AssetsExistAsync(assets, cancellationToken))
            return Result.Failure<ArtProductionItemDto>(new Error("ArtProduction.AssetNotFound", "One or more selected assets no longer exist in the library."));

        if (existing is null)
            repository.Add(item);

        var saved = await commit.SaveAsync(cancellationToken);
        if (saved.IsFailure)
            return Result.Failure<ArtProductionItemDto>(saved.Error);

        var response = await repository.GetAsync(item.Id, cancellationToken);
        return response is null ? Result.Failure<ArtProductionItemDto>(ArtProductionErrors.NotFound) : Result.Success(response);
    }
}

internal static class ArtProductionErrors
{
    internal static readonly Error NotFound = new("ArtProduction.NotFound", "This production item does not exist.");
    internal static Error InvalidInput(string message) => new("ArtProduction.InvalidInput", message);
}
