import './ArtProductionPage.css'

import {
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { Button } from 'primereact/button'
import { TabPanel, TabView } from 'primereact/tabview'
import { useState } from 'react'

import { useProjectsQuery } from '@/features/project/api/queries'
import { useTabUiState } from '@/hooks/useTabUiState'
import {
  EmptyState,
  ErrorState,
  ListHeader,
  LoadingState,
} from '@/shared/components'
import { AssetGrid, AssetTile } from '@/shared/components/asset-tile'
import { ListToolbar } from '@/shared/components/list-toolbar'

import {
  createProductionEntity,
  getProductionEntities,
  getProductionEntity,
} from '../api/artProductionApi'
import {
  getProductionThumbnail,
  type ProductionDimension,
  productionDimensions,
  type ProductionFilters,
  type ProductionKind,
  type ProductionProject,
  type ProductionStatus,
  productionStatuses,
} from '../types'
import { ProductionDetail } from './ProductionDetail'
import { ProductionForm } from './ProductionForm'
import { ProductionMedia } from './ProductionMedia'

const productionKinds = ['character', 'prop'] as const
const emptyFilters: ProductionFilters = {}

function ProductionGallery({
  kind,
  filters,
  projects,
  onFiltersChange,
  onOpen,
}: {
  kind: ProductionKind
  filters: ProductionFilters
  projects: ProductionProject[]
  onFiltersChange: (value: ProductionFilters) => void
  onOpen: (id: number) => void
}) {
  const list = useQuery({
    queryKey: ['art-production', 'list', kind, filters],
    queryFn: () => getProductionEntities(kind, filters),
    staleTime: 0,
  })
  const fallback = kind === 'character' ? 'pi pi-user' : 'pi pi-box'

  return (
    <>
      <ListToolbar>
        <div className="art-production-controls">
          <label>
            Project
            <select
              className="p-inputtext p-component"
              aria-label="Project filter"
              value={filters.projectId ?? ''}
              onChange={event =>
                onFiltersChange({
                  ...filters,
                  projectId: Number(event.target.value) || undefined,
                })
              }
            >
              <option value="">All projects</option>
              {projects.map(project => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Dimension
            <select
              className="p-inputtext p-component"
              aria-label="Dimension filter"
              value={filters.dimension ?? ''}
              onChange={event =>
                onFiltersChange({
                  ...filters,
                  dimension: (event.target.value || undefined) as
                    | ProductionDimension
                    | undefined,
                })
              }
            >
              <option value="">All dimensions</option>
              {Object.entries(productionDimensions).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select
              className="p-inputtext p-component"
              aria-label="Status filter"
              value={filters.status ?? ''}
              onChange={event =>
                onFiltersChange({
                  ...filters,
                  status: (event.target.value || undefined) as
                    | ProductionStatus
                    | undefined,
                })
              }
            >
              <option value="">All statuses</option>
              {Object.entries(productionStatuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </ListToolbar>
      {list.isPending ? (
        <LoadingState message="Loading art production…" />
      ) : list.isError ? (
        <ErrorState
          message={list.error.message}
          onRetry={() => void list.refetch()}
        />
      ) : list.data.length === 0 ? (
        <EmptyState
          title={
            kind === 'character' ? 'No characters match' : 'No props match'
          }
          icon={fallback}
        />
      ) : (
        <AssetGrid>
          {list.data.map(entity => (
            <AssetTile
              key={entity.id}
              name={entity.name}
              meta={[
                productionDimensions[entity.dimension],
                productionStatuses[entity.status],
                entity.projectName ?? 'Project removed',
              ].join(' · ')}
              media={
                <ProductionMedia
                  asset={getProductionThumbnail(entity)}
                  fallback={fallback}
                />
              }
              onClick={() => onOpen(entity.id)}
              dataAttributes={{ 'data-testid': 'art-production-tile' }}
            />
          ))}
        </AssetGrid>
      )}
    </>
  )
}

export function ArtProductionPage({ tabId }: { tabId: string }) {
  const [kind, setKind] = useTabUiState<ProductionKind>(
    tabId,
    'productionKind',
    'character'
  )
  const [filters, setFilters] = useTabUiState(
    tabId,
    'productionFilters',
    emptyFilters
  )
  const [selectedId, setSelectedId] = useTabUiState<number | null>(
    tabId,
    'productionEntity',
    null
  )
  const [creating, setCreating] = useState(false)
  const queryClient = useQueryClient()
  const projects = useProjectsQuery()
  const detail = useQuery({
    queryKey: ['art-production', 'detail', selectedId],
    queryFn:
      selectedId === null ? skipToken : () => getProductionEntity(selectedId),
    staleTime: 0,
  })
  const create = useMutation({
    mutationFn: createProductionEntity,
    onSuccess: async result => {
      queryClient.setQueryData(['art-production', 'detail', result.id], result)
      setCreating(false)
      await queryClient.invalidateQueries({ queryKey: ['art-production'] })
    },
  })

  if (selectedId !== null && detail.data)
    return (
      <ProductionDetail
        key={selectedId}
        entity={detail.data}
        projects={projects.data ?? []}
        onBack={() => setSelectedId(null)}
      />
    )

  if (selectedId !== null)
    return (
      <section
        className="art-production-page"
        aria-label="Art Production detail"
      >
        <ListHeader
          variant="tab"
          title="Art Production"
          actions={
            <Button
              label="Back"
              icon="pi pi-arrow-left"
              text
              onClick={() => setSelectedId(null)}
            />
          }
        />
        {detail.error ? (
          <ErrorState
            message={detail.error.message}
            onRetry={() => void detail.refetch()}
          />
        ) : (
          <LoadingState message="Loading details…" />
        )}
      </section>
    )

  const createLabel = kind === 'character' ? 'New Character' : 'New Prop'
  return (
    <section className="art-production-page" aria-label="Art Production">
      <ListHeader
        variant="tab"
        title="Art Production"
        actions={
          <Button
            label={createLabel}
            icon="pi pi-plus"
            disabled={projects.isPending || projects.isError}
            onClick={() => {
              create.reset()
              setCreating(true)
            }}
          />
        }
      />
      {projects.error && (
        <ErrorState
          variant="inline"
          message={projects.error.message}
          onRetry={() => void projects.refetch()}
        />
      )}
      <TabView
        className="art-production-tabs"
        activeIndex={kind === 'character' ? 0 : 1}
        onTabChange={event => setKind(productionKinds[event.index])}
      >
        {productionKinds.map(tabKind => (
          <TabPanel
            key={tabKind}
            header={tabKind === 'character' ? 'Characters' : 'Props'}
          >
            {tabKind === kind && (
              <ProductionGallery
                kind={kind}
                filters={filters}
                projects={projects.data ?? []}
                onFiltersChange={setFilters}
                onOpen={setSelectedId}
              />
            )}
          </TabPanel>
        ))}
      </TabView>
      {creating && (
        <ProductionForm
          title={createLabel}
          projects={projects.data ?? []}
          busy={create.isPending}
          error={create.error}
          initial={{
            name: '',
            description: '',
            dimension: filters.dimension ?? '3d',
            status: filters.status ?? 'planned',
            projectId: filters.projectId?.toString() ?? '',
          }}
          onClose={() => setCreating(false)}
          onSave={values =>
            create.mutate({
              ...values,
              kind,
              description: values.description || null,
              projectId: Number(values.projectId),
              assets: [],
              thumbnail: null,
            })
          }
        />
      )}
    </section>
  )
}
