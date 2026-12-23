import { http, HttpResponse } from 'msw'

import {
  type ProductionAssetRef,
  type ProductionAssetType,
  type ProductionEntity,
  type ProductionInput,
  sameProductionAsset,
} from '@/features/art-production/types'

import { getAll, getById, nextId, put, remove } from '../db/demoDb'

const assetStores = {
  model: 'models',
  sprite: 'sprites',
  textureSet: 'textureSets',
  sound: 'sounds',
} as const satisfies Record<ProductionAssetType, string>

const error = (status: number, message: string) =>
  HttpResponse.json({ message }, { status })

async function previewUrl(ref: ProductionAssetRef): Promise<string | null> {
  switch (ref.type) {
    case 'model':
      return `/models/${ref.id}/thumbnail/file`
    case 'sprite': {
      const sprite = await getById('sprites', ref.id)
      return sprite ? `/files/${sprite.fileId}/preview` : null
    }
    case 'textureSet':
      return `/texture-sets/${ref.id}/thumbnail/file`
    case 'sound':
      return `/sounds/${ref.id}/waveform`
  }
}

async function toEntity(
  record: ProductionInput & { id: number }
): Promise<ProductionEntity> {
  const project = await getById('projects', record.projectId)
  const assets = await Promise.all(
    record.assets.map(async ref => {
      const asset = await getById(assetStores[ref.type], ref.id)
      return asset
        ? { ...ref, name: asset.name, previewUrl: await previewUrl(ref) }
        : null
    })
  )
  const available = assets.filter(asset => asset !== null)
  const thumbnail = record.thumbnail
  return {
    ...record,
    projectId: project?.id ?? null,
    projectName: project?.name ?? null,
    assets: available,
    thumbnail:
      thumbnail &&
      available.some(asset => sameProductionAsset(asset, thumbnail))
        ? thumbnail
        : null,
  }
}

async function saveEntity(request: Request, id?: number) {
  const input = (await request.json()) as ProductionInput
  const name = input.name.trim()
  if (!name) return error(400, 'Name is required.')
  if (id !== undefined && !(await getById('artProduction', id))) {
    return error(404, 'Production entry not found.')
  }

  const entity = await toEntity({
    ...input,
    name,
    id: id ?? (await nextId('artProduction')),
  })
  if (entity.projectId === null) return error(400, 'Project not found.')
  if (entity.assets.length !== input.assets.length) {
    return error(400, 'One or more library assets are unavailable.')
  }
  if (input.thumbnail && !entity.thumbnail) {
    return error(400, 'The main thumbnail must be a linked asset.')
  }
  await put('artProduction', { ...input, name, id: entity.id })
  return HttpResponse.json(entity, { status: id === undefined ? 201 : 200 })
}

export const artProductionHandlers = [
  http.get('*/art-production', async ({ request }) => {
    const filters = new URL(request.url).searchParams
    const entries = await Promise.all(
      (await getAll('artProduction')).map(toEntity)
    )
    return HttpResponse.json(
      entries.filter(entry =>
        (['kind', 'projectId', 'dimension', 'status'] as const).every(key => {
          const filter = filters.get(key)
          return !filter || filter === String(entry[key])
        })
      )
    )
  }),
  http.get('*/art-production/:id', async ({ params }) => {
    const entry = await getById('artProduction', Number(params.id))
    return entry
      ? HttpResponse.json(await toEntity(entry))
      : error(404, 'Production entry not found.')
  }),
  http.post('*/art-production', ({ request }) => saveEntity(request)),
  http.put('*/art-production/:id', ({ params, request }) =>
    saveEntity(request, Number(params.id))
  ),
  http.delete('*/art-production/:id', async ({ params }) => {
    const id = Number(params.id)
    if (!(await getById('artProduction', id))) {
      return error(404, 'Production entry not found.')
    }
    await remove('artProduction', id)
    return new HttpResponse(null, { status: 204 })
  }),
]
