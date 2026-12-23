import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from 'primereact/button'
import { useState } from 'react'

import { useTabContext } from '@/hooks/useTabContext'
import { Dialog, EmptyState, ErrorState, ListHeader } from '@/shared/components'

import {
  deleteProductionEntity,
  updateProductionEntity,
} from '../api/artProductionApi'
import {
  getProductionThumbnail,
  type ProductionAsset,
  type ProductionAssetRef,
  productionAssetRef,
  productionAssetTypes,
  productionDimensions,
  type ProductionEntity,
  type ProductionInput,
  type ProductionProject,
  productionStatuses,
  sameProductionAsset,
} from '../types'
import { ProductionAssetPicker } from './ProductionAssetPicker'
import { ProductionAssetViewer } from './ProductionAssetViewer'
import { ProductionForm, type ProductionFormValues } from './ProductionForm'
import { ProductionMedia } from './ProductionMedia'

export function ProductionDetail({
  entity,
  projects,
  onBack,
}: {
  entity: ProductionEntity
  projects: ProductionProject[]
  onBack: () => void
}) {
  const [dialog, setDialog] = useState<'edit' | 'link' | 'delete' | null>(null)
  const [viewing, setViewing] = useState<ProductionAsset | null>(null)
  const queryClient = useQueryClient()
  const { openModelDetailsTab, openTextureSetDetailsTab } = useTabContext()
  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ['art-production'] })
  const update = useMutation({
    mutationFn: (input: ProductionInput) =>
      updateProductionEntity(entity.id, input),
    onSuccess: async result => {
      queryClient.setQueryData(['art-production', 'detail', entity.id], result)
      setDialog(null)
      await invalidate()
    },
  })
  const remove = useMutation({
    mutationFn: () => deleteProductionEntity(entity.id),
    onSuccess: async () => {
      onBack()
      queryClient.removeQueries({
        queryKey: ['art-production', 'detail', entity.id],
      })
      await invalidate()
    },
  })
  const busy = update.isPending || remove.isPending
  const kind = entity.kind === 'character' ? 'Character' : 'Prop'
  const thumbnail = getProductionThumbnail(entity)
  const formValues = {
    name: entity.name,
    description: entity.description ?? '',
    projectId: entity.projectId?.toString() ?? '',
    dimension: entity.dimension,
    status: entity.status,
  }

  const openDialog = (next: typeof dialog) => {
    update.reset()
    remove.reset()
    setDialog(next)
  }

  const save = (
    values: ProductionFormValues,
    assets: ProductionAssetRef[] = entity.assets,
    thumbnailRef: ProductionAssetRef | null = entity.thumbnail
  ) => {
    update.mutate({
      ...values,
      kind: entity.kind,
      description: values.description || null,
      projectId: Number(values.projectId),
      assets: assets.map(productionAssetRef),
      thumbnail: thumbnailRef ? productionAssetRef(thumbnailRef) : null,
    })
  }

  const openAsset = (asset: ProductionAsset) => {
    switch (asset.type) {
      case 'model':
        openModelDetailsTab(String(asset.id), asset.name)
        break
      case 'textureSet':
        openTextureSetDetailsTab(asset.id, asset.name)
        break
      default:
        setViewing(asset)
    }
  }

  return (
    <section className="art-production-page" aria-label="Art Production detail">
      <ListHeader
        variant="tab"
        title={entity.name}
        subtitle={`${kind} · ${productionDimensions[entity.dimension]} · ${productionStatuses[entity.status]}`}
        actions={
          <>
            <Button
              type="button"
              label="Back"
              icon="pi pi-arrow-left"
              text
              disabled={busy}
              onClick={onBack}
            />
            <Button
              type="button"
              label="Edit"
              icon="pi pi-pencil"
              text
              disabled={busy}
              onClick={() => openDialog('edit')}
            />
            <Button
              type="button"
              label="Delete"
              icon="pi pi-trash"
              severity="danger"
              text
              disabled={busy}
              onClick={() => openDialog('delete')}
            />
          </>
        }
      />

      {!dialog && update.error && (
        <ErrorState variant="inline" message={update.error.message} />
      )}
      <div className="art-production-overview">
        <div
          className="art-production-main-thumbnail"
          aria-label="Main thumbnail"
        >
          <ProductionMedia
            asset={thumbnail}
            fallback={entity.kind === 'character' ? 'pi pi-user' : 'pi pi-box'}
          />
        </div>
        <div>
          <dl className="art-production-details">
            <dt>Project</dt>
            <dd>{entity.projectName ?? 'Project removed'}</dd>
            {thumbnail && (
              <>
                <dt>Thumbnail source</dt>
                <dd>{thumbnail.name}</dd>
              </>
            )}
          </dl>
          {entity.description && (
            <p className="art-production-description">{entity.description}</p>
          )}
        </div>
      </div>

      <ListHeader
        variant="tab"
        title="Linked assets"
        actions={
          <Button
            type="button"
            label="Link asset"
            icon="pi pi-link"
            disabled={busy || entity.projectId === null}
            onClick={() => openDialog('link')}
          />
        }
      />
      {entity.projectId === null && (
        <p>Choose a project in Edit to change linked assets.</p>
      )}
      {entity.assets.length === 0 ? (
        <EmptyState variant="compact" title="No linked assets" icon="pi-link" />
      ) : (
        <ul className="art-production-assets">
          {entity.assets.map(asset => {
            const isThumbnail = sameProductionAsset(asset, entity.thumbnail)
            return (
              <li
                key={`${asset.type}:${asset.id}`}
                data-testid="art-production-linked-asset"
              >
                <div className="art-production-asset-preview">
                  <ProductionMedia asset={asset} />
                </div>
                <div className="art-production-asset-info">
                  <Button
                    type="button"
                    label={asset.name}
                    text
                    onClick={() => openAsset(asset)}
                  />
                  <span>
                    {productionAssetTypes[asset.type].label}
                    {isThumbnail ? ' · Main thumbnail' : ''}
                  </span>
                </div>
                <div className="art-production-asset-actions">
                  <Button
                    type="button"
                    label="Set as thumbnail"
                    icon="pi pi-image"
                    text
                    disabled={busy || isThumbnail || entity.projectId === null}
                    onClick={() => save(formValues, entity.assets, asset)}
                  />
                  <Button
                    type="button"
                    label="Unlink"
                    icon="pi pi-times"
                    text
                    disabled={busy || entity.projectId === null}
                    onClick={() =>
                      save(
                        formValues,
                        entity.assets.filter(
                          link => !sameProductionAsset(link, asset)
                        ),
                        isThumbnail ? null : entity.thumbnail
                      )
                    }
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {dialog === 'edit' && (
        <ProductionForm
          title={`Edit ${kind}`}
          projects={projects}
          initial={formValues}
          busy={busy}
          error={update.error}
          onClose={() => openDialog(null)}
          onSave={values => save(values)}
        />
      )}
      {dialog === 'link' && (
        <ProductionAssetPicker
          linkedAssets={entity.assets}
          busy={busy}
          error={update.error}
          onClose={() => openDialog(null)}
          onLink={asset => save(formValues, [...entity.assets, asset])}
        />
      )}
      {dialog === 'delete' && (
        <Dialog
          open
          size="sm"
          header={`Delete ${kind}`}
          onClose={() => openDialog(null)}
          closable={!busy}
          closeOnEscape={!busy}
          dismissableMask={!busy}
          footer={
            <>
              <Button
                label="Cancel"
                text
                disabled={busy}
                onClick={() => openDialog(null)}
              />
              <Button
                label="Delete"
                severity="danger"
                loading={busy}
                onClick={() => remove.mutate()}
              />
            </>
          }
        >
          <p>
            Delete <strong>{entity.name}</strong>? Linked assets will stay in
            the library.
          </p>
          {remove.error && (
            <ErrorState variant="inline" message={remove.error.message} />
          )}
        </Dialog>
      )}
      {viewing && (
        <ProductionAssetViewer
          key={`${viewing.type}:${viewing.id}`}
          asset={viewing}
          onClose={() => setViewing(null)}
          onSoundUpdated={() => {
            void queryClient.invalidateQueries({ queryKey: ['sounds'] })
            void invalidate()
          }}
        />
      )}
    </section>
  )
}
