using Application.Abstractions.Messaging;
using Application.ArtProduction;
using SharedKernel;

namespace WebApi.Endpoints;

public static class ArtProductionEndpoints
{
    public static void MapArtProductionEndpoints(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/art-production").WithTags("Art Production");

        group.MapGet("", async (
            string? kind, int? projectId, string? dimension, string? status,
            IQueryHandler<ListArtProductionQuery, IReadOnlyList<ArtProductionItemDto>> handler,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.Handle(new(kind, projectId, dimension, status), cancellationToken);
            return result.IsSuccess ? Results.Ok(result.Value) : Failure(result.Error);
        }).WithName("List Art Production Items");

        group.MapGet("/{id:int}", async (
            int id, IQueryHandler<GetArtProductionQuery, ArtProductionItemDto> handler, CancellationToken cancellationToken) =>
        {
            var result = await handler.Handle(new(id), cancellationToken);
            return result.IsSuccess ? Results.Ok(result.Value) : Failure(result.Error);
        }).WithName("Get Art Production Item");

        group.MapPost("", async (
            ArtProductionInput input, ICommandHandler<CreateArtProductionCommand, ArtProductionItemDto> handler,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.Handle(new(input), cancellationToken);
            return result.IsSuccess ? Results.Created($"/art-production/{result.Value.Id}", result.Value) : Failure(result.Error);
        }).WithName("Create Art Production Item");

        group.MapPut("/{id:int}", async (
            int id, ArtProductionInput input, ICommandHandler<UpdateArtProductionCommand, ArtProductionItemDto> handler,
            CancellationToken cancellationToken) =>
        {
            var result = await handler.Handle(new(id, input), cancellationToken);
            return result.IsSuccess ? Results.Ok(result.Value) : Failure(result.Error);
        }).WithName("Update Art Production Item");

        group.MapDelete("/{id:int}", async (
            int id, ICommandHandler<DeleteArtProductionCommand> handler, CancellationToken cancellationToken) =>
        {
            var result = await handler.Handle(new(id), cancellationToken);
            return result.IsSuccess ? Results.NoContent() : Failure(result.Error);
        }).WithName("Delete Art Production Item");
    }

    private static IResult Failure(Error error)
    {
        var body = new { error = error.Code, message = error.Message };
        return error.Code switch
        {
            "ArtProduction.NotFound" => Results.NotFound(body),
            "ArtProduction.Conflict" => Results.Conflict(body),
            _ => Results.BadRequest(body)
        };
    }
}
