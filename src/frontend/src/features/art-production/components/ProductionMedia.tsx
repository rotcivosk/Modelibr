import { useState } from 'react'

import { baseURL, resolveApiAssetUrl } from '@/lib/apiBase'
import { AssetTilePlaceholder } from '@/shared/components/asset-tile'

import { type ProductionAsset, productionAssetTypes } from '../types'

export function ProductionMedia({
  asset,
  fallback = 'pi pi-palette',
}: {
  asset?: ProductionAsset
  fallback?: string
}) {
  const preview = asset?.previewUrl
  const url = preview?.startsWith(`${baseURL}/`)
    ? preview
    : resolveApiAssetUrl(preview)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  if (!url || url === failedUrl)
    return (
      <AssetTilePlaceholder
        icon={asset ? productionAssetTypes[asset.type].icon : fallback}
      />
    )

  return (
    <img src={url} alt="" loading="lazy" onError={() => setFailedUrl(url)} />
  )
}
