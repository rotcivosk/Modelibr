import {
  getFilePreviewUrl,
  getModelsPaginated,
} from '@/features/models/api/modelApi'
import { getSoundsPaginated } from '@/features/sounds/api/soundApi'
import { getSpritesPaginated } from '@/features/sprite/api/spriteApi'
import { getTextureSetsPaginated } from '@/features/texture-set/api/textureSetApi'
import { TextureSetKind, TextureType } from '@/types'

import { type ProductionAsset, type ProductionAssetType } from '../types'

export async function getLibraryAssets(
  type: ProductionAssetType,
  page: number,
  searchName: string
): Promise<{ items: ProductionAsset[]; totalPages: number }> {
  const params = { page, pageSize: 24, searchName }
  switch (type) {
    case 'model': {
      const data = await getModelsPaginated(params)
      return {
        items: data.items.map(({ id, name, thumbnailUrl }) => ({
          type,
          id: Number(id),
          name,
          previewUrl: thumbnailUrl,
        })),
        totalPages: data.totalPages,
      }
    }
    case 'sprite': {
      const data = await getSpritesPaginated(params)
      return {
        items: data.sprites.map(({ id, name, fileId }) => ({
          type,
          id,
          name,
          previewUrl: getFilePreviewUrl(String(fileId)),
        })),
        totalPages: data.totalPages,
      }
    }
    case 'textureSet': {
      const data = await getTextureSetsPaginated(params)
      return {
        items: data.textureSets.map(set => {
          const albedo = set.textures?.find(
            texture => texture.textureType === TextureType.Albedo
          )
          return {
            type,
            id: set.id,
            name: set.name,
            previewUrl:
              set.kind === TextureSetKind.Universal && set.thumbnailPath
                ? `/texture-sets/${set.id}/thumbnail/file`
                : albedo
                  ? getFilePreviewUrl(String(albedo.fileId))
                  : null,
          }
        }),
        totalPages: data.totalPages,
      }
    }
    case 'sound': {
      const data = await getSoundsPaginated(params)
      return {
        items: data.sounds.map(({ id, name, waveformUrl }) => ({
          type,
          id,
          name,
          previewUrl: waveformUrl,
        })),
        totalPages: data.totalPages,
      }
    }
  }
}
