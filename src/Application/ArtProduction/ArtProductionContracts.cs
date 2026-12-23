using Domain.Models;

namespace Application.ArtProduction;

public record ArtProductionAssetInput(string Type, int Id);
public record ArtProductionAssetDto(string Type, int Id, string Name, string? PreviewUrl);

public record ArtProductionInput(
    string Kind, string Name, string? Description, string Dimension,
    string Status, int ProjectId, IReadOnlyList<ArtProductionAssetInput?>? Assets,
    ArtProductionAssetInput? Thumbnail);

public record ArtProductionItemDto(
    int Id, string Kind, string Name, string? Description, string Dimension, string Status,
    int? ProjectId, string? ProjectName, IReadOnlyList<ArtProductionAssetDto> Assets,
    ArtProductionAssetInput? Thumbnail);

public record ArtProductionFilter(
    ArtProductionKind? Kind, int? ProjectId, ArtProductionDimension? Dimension, ArtProductionStatus? Status);

public static class ArtProductionValues
{
    public static ArtProductionDimension ParseDimension(string value) => value switch
    {
        "2d" => ArtProductionDimension.TwoD,
        "3d" => ArtProductionDimension.ThreeD,
        _ => throw new ArgumentException("Dimension must be 2d or 3d.")
    };

    public static string Dimension(ArtProductionDimension value) =>
        value == ArtProductionDimension.TwoD ? "2d" : "3d";

    public static string Format<T>(T value) where T : struct, Enum =>
        System.Text.Json.JsonNamingPolicy.CamelCase.ConvertName(value.ToString());

    public static T Parse<T>(string? value, string field) where T : struct, Enum
    {
        if (Enum.TryParse<T>(value, ignoreCase: true, out var parsed) &&
            Enum.IsDefined(parsed) && Format(parsed) == value)
            return parsed;
        throw new ArgumentException($"Invalid {field}.");
    }

    internal static ArtProductionAssetReference ParseAsset(ArtProductionAssetInput? asset) =>
        asset is null
            ? throw new ArgumentException("An asset link is required.")
            : new(Parse<ArtProductionAssetType>(asset.Type, "asset type"), asset.Id);
}
