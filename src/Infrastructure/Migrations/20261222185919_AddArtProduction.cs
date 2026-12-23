using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddArtProduction : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ArtProductionItems",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    Kind = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    Description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: true),
                    Dimension = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    Status = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: false),
                    ProjectId = table.Column<int>(type: "integer", nullable: true),
                    ThumbnailAssetType = table.Column<string>(type: "character varying(20)", maxLength: 20, nullable: true),
                    ThumbnailAssetId = table.Column<int>(type: "integer", nullable: true),
                    Revision = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ArtProductionItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_ArtProductionItems_Projects_ProjectId",
                        column: x => x.ProjectId,
                        principalTable: "Projects",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateTable(
                name: "ArtProductionAssets",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    ArtProductionItemId = table.Column<int>(type: "integer", nullable: false),
                    ModelId = table.Column<int>(type: "integer", nullable: true),
                    SpriteId = table.Column<int>(type: "integer", nullable: true),
                    TextureSetId = table.Column<int>(type: "integer", nullable: true),
                    SoundId = table.Column<int>(type: "integer", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ArtProductionAssets", x => x.Id);
                    table.CheckConstraint("CK_ArtProductionAssets_SingleTarget", "num_nonnulls(\"ModelId\", \"SpriteId\", \"TextureSetId\", \"SoundId\") = 1");
                    table.ForeignKey(
                        name: "FK_ArtProductionAssets_ArtProductionItems_ArtProductionItemId",
                        column: x => x.ArtProductionItemId,
                        principalTable: "ArtProductionItems",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ArtProductionAssets_Models_ModelId",
                        column: x => x.ModelId,
                        principalTable: "Models",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ArtProductionAssets_Sounds_SoundId",
                        column: x => x.SoundId,
                        principalTable: "Sounds",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ArtProductionAssets_Sprites_SpriteId",
                        column: x => x.SpriteId,
                        principalTable: "Sprites",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_ArtProductionAssets_TextureSets_TextureSetId",
                        column: x => x.TextureSetId,
                        principalTable: "TextureSets",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionAssets_ArtProductionItemId_ModelId",
                table: "ArtProductionAssets",
                columns: new[] { "ArtProductionItemId", "ModelId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionAssets_ArtProductionItemId_SoundId",
                table: "ArtProductionAssets",
                columns: new[] { "ArtProductionItemId", "SoundId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionAssets_ArtProductionItemId_SpriteId",
                table: "ArtProductionAssets",
                columns: new[] { "ArtProductionItemId", "SpriteId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionAssets_ArtProductionItemId_TextureSetId",
                table: "ArtProductionAssets",
                columns: new[] { "ArtProductionItemId", "TextureSetId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionAssets_ModelId",
                table: "ArtProductionAssets",
                column: "ModelId");

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionAssets_SoundId",
                table: "ArtProductionAssets",
                column: "SoundId");

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionAssets_SpriteId",
                table: "ArtProductionAssets",
                column: "SpriteId");

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionAssets_TextureSetId",
                table: "ArtProductionAssets",
                column: "TextureSetId");

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionItems_Kind_ProjectId_Dimension_Status",
                table: "ArtProductionItems",
                columns: new[] { "Kind", "ProjectId", "Dimension", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_ArtProductionItems_ProjectId",
                table: "ArtProductionItems",
                column: "ProjectId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ArtProductionAssets");

            migrationBuilder.DropTable(
                name: "ArtProductionItems");
        }
    }
}
