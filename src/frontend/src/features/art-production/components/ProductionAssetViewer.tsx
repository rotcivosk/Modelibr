import { useQuery } from '@tanstack/react-query'

import { getFilePreviewUrl, getFileUrl } from '@/features/models/api/modelApi'
import { getSoundById } from '@/features/sounds/api/soundApi'
import { SoundEditor } from '@/features/sounds/components/SoundEditor'
import { getSpriteByIdQueryOptions } from '@/features/sprite/api/queries'
import { Dialog, ErrorState, LoadingState } from '@/shared/components'
import { ImageLightboxDialog } from '@/shared/components/ImageLightboxDialog'

import { type ProductionAsset } from '../types'

export function ProductionAssetViewer({
  asset,
  onClose,
  onSoundUpdated,
}: {
  asset: ProductionAsset
  onClose: () => void
  onSoundUpdated: () => void
}) {
  const sprite = useQuery({
    ...getSpriteByIdQueryOptions(asset.id),
    enabled: asset.type === 'sprite',
  })
  const sound = useQuery({
    queryKey: ['sounds', 'detail', asset.id],
    queryFn: () => getSoundById(asset.id),
    enabled: asset.type === 'sound',
  })

  if (asset.type === 'sprite' && sprite.data) {
    const { fileId, name } = sprite.data
    return (
      <ImageLightboxDialog
        visible
        images={[
          {
            id: asset.id,
            name,
            previewUrl: getFilePreviewUrl(String(fileId)),
            fullUrl: getFileUrl(String(fileId)),
          },
        ]}
        activeIndex={0}
        onIndexChange={() => undefined}
        onHide={onClose}
      />
    )
  }

  if (asset.type === 'sound' && sound.data) {
    const record = sound.data
    return (
      <Dialog open header={asset.name} size="lg" onClose={onClose}>
        <SoundEditor
          key={record.id}
          sound={record}
          onClose={onClose}
          onDownload={() => {
            const link = document.createElement('a')
            link.href = getFileUrl(String(record.fileId))
            link.download = record.fileName
            link.click()
          }}
          onSoundUpdated={() => {
            void sound.refetch()
            onSoundUpdated()
          }}
        />
      </Dialog>
    )
  }

  const query = asset.type === 'sprite' ? sprite : sound
  return (
    <Dialog open header={asset.name} onClose={onClose}>
      {query.error ? (
        <ErrorState
          variant="inline"
          message={query.error.message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <LoadingState variant="inline" message="Loading asset…" />
      )}
    </Dialog>
  )
}
