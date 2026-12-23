import { client } from '@/lib/apiBase'

import {
  type ProductionEntity,
  type ProductionFilters,
  type ProductionInput,
  type ProductionKind,
} from '../types'

export async function getProductionEntities(
  kind: ProductionKind,
  filters: ProductionFilters
) {
  const { data } = await client.get<ProductionEntity[]>('/art-production', {
    params: { kind, ...filters },
  })
  return data
}

export async function getProductionEntity(id: number) {
  const { data } = await client.get<ProductionEntity>(`/art-production/${id}`)
  return data
}

export async function createProductionEntity(input: ProductionInput) {
  const { data } = await client.post<ProductionEntity>('/art-production', input)
  return data
}

export async function updateProductionEntity(
  id: number,
  input: ProductionInput
) {
  const { data } = await client.put<ProductionEntity>(
    `/art-production/${id}`,
    input
  )
  return data
}

export async function deleteProductionEntity(id: number) {
  await client.delete(`/art-production/${id}`)
}
