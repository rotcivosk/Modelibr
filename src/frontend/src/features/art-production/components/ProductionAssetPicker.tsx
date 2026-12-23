import { useQuery } from '@tanstack/react-query'
import { Button } from 'primereact/button'
import { useState } from 'react'

import {
  Dialog,
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/shared/components'
import { AssetGrid, AssetTile } from '@/shared/components/asset-tile'
import { ListToolbarSearchInput } from '@/shared/components/list-toolbar'
import { useDebouncedValue } from '@/shared/hooks'

import { getLibraryAssets } from '../api/libraryAssets'
import {
  type ProductionAssetRef,
  type ProductionAssetType,
  productionAssetTypes,
  sameProductionAsset,
} from '../types'
import { ProductionMedia } from './ProductionMedia'

export function ProductionAssetPicker({
  linkedAssets,
  busy,
  error,
  onClose,
  onLink,
}: {
  linkedAssets: ProductionAssetRef[]
  busy: boolean
  error: Error | null
  onClose: () => void
  onLink: (asset: ProductionAssetRef) => void
}) {
  const [type, setType] = useState<ProductionAssetType>('model')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const term = useDebouncedValue(search.trim())
  const library = useQuery({
    queryKey: ['art-production', 'library', type, page, term],
    queryFn: () => getLibraryAssets(type, page, term),
    staleTime: 0,
  })

  const items = library.data?.items ?? []
  const pageCount = library.data?.totalPages ?? 0

  return (
    <Dialog
      open
      header="Link asset"
      onClose={onClose}
      size="lg"
      closable={!busy}
      closeOnEscape={!busy}
      dismissableMask={!busy}
    >
      <div className="art-production-picker">
        {error && <ErrorState variant="inline" message={error.message} />}
        <div className="art-production-controls">
          <label>
            Asset type
            <select
              className="p-inputtext p-component"
              value={type}
              disabled={busy}
              onChange={event => {
                setType(event.target.value as ProductionAssetType)
                setPage(1)
              }}
            >
              {Object.entries(productionAssetTypes).map(
                ([value, { label }]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                )
              )}
            </select>
          </label>
          <ListToolbarSearchInput
            value={search}
            onChange={value => {
              setSearch(value)
              setPage(1)
            }}
            placeholder="Search library"
          />
        </div>
        {library.isPending ? (
          <LoadingState variant="inline" message="Loading library…" />
        ) : library.isError ? (
          <ErrorState
            variant="inline"
            message={library.error.message}
            onRetry={() => void library.refetch()}
          />
        ) : items.length === 0 ? (
          <EmptyState
            variant="compact"
            icon="pi-search"
            title="No matching assets"
          />
        ) : (
          <AssetGrid cardWidth={116}>
            {items.map(asset => {
              const linked = linkedAssets.some(link =>
                sameProductionAsset(link, asset)
              )
              return (
                <AssetTile
                  key={asset.id}
                  name={asset.name}
                  selected={linked}
                  meta={linked ? 'Linked' : undefined}
                  media={<ProductionMedia asset={asset} />}
                  onClick={linked || busy ? undefined : () => onLink(asset)}
                  dataAttributes={{
                    'data-testid': 'art-production-library-asset',
                  }}
                />
              )
            })}
          </AssetGrid>
        )}
        {(page > 1 || pageCount > 1) && (
          <div className="art-production-dialog-actions">
            <Button
              label="Previous"
              text
              disabled={page <= 1 || busy}
              onClick={() => setPage(page - 1)}
            />
            <span>
              Page {page}
              {pageCount ? ` of ${pageCount}` : ''}
            </span>
            <Button
              label="Next"
              text
              disabled={page >= pageCount || busy}
              onClick={() => setPage(page + 1)}
            />
          </div>
        )}
      </div>
    </Dialog>
  )
}
