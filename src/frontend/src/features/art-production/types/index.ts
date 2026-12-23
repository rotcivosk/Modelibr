export const productionStatuses = {
  planned: 'Planned',
  inProgress: 'In Progress',
  inReview: 'In Review',
  approved: 'Approved',
} as const

export const productionDimensions = { '2d': '2D', '3d': '3D' } as const

export const productionAssetTypes = {
  model: { label: 'Model', icon: 'pi pi-box' },
  sprite: { label: 'Sprite', icon: 'pi pi-image' },
  textureSet: { label: 'Texture set', icon: 'pi pi-palette' },
  sound: { label: 'Sound', icon: 'pi pi-volume-up' },
} as const

export type ProductionKind = 'character' | 'prop'
export type ProductionDimension = keyof typeof productionDimensions
export type ProductionStatus = keyof typeof productionStatuses
export type ProductionAssetType = keyof typeof productionAssetTypes

export interface ProductionAssetRef {
  type: ProductionAssetType
  id: number
}

export interface ProductionAsset extends ProductionAssetRef {
  name: string
  previewUrl?: string | null
}

export interface ProductionInput {
  kind: ProductionKind
  name: string
  description: string | null
  dimension: ProductionDimension
  projectId: number
  status: ProductionStatus
  assets: ProductionAssetRef[]
  thumbnail: ProductionAssetRef | null
}

export interface ProductionEntity
  extends Omit<ProductionInput, 'projectId' | 'assets'> {
  id: number
  projectId: number | null
  projectName: string | null
  assets: ProductionAsset[]
}

export interface ProductionFilters {
  projectId?: number
  dimension?: ProductionDimension
  status?: ProductionStatus
}

export interface ProductionProject {
  id: number
  name: string
}

export function sameProductionAsset(
  a: ProductionAssetRef,
  b: ProductionAssetRef | null
) {
  return a.type === b?.type && a.id === b.id
}

export function getProductionThumbnail(entity: ProductionEntity) {
  return entity.assets.find(asset =>
    sameProductionAsset(asset, entity.thumbnail)
  )
}

export function productionAssetRef(
  asset: ProductionAssetRef
): ProductionAssetRef {
  const { type, id } = asset
  return { type, id }
}
