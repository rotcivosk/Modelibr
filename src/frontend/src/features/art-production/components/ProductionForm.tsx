import { zodResolver } from '@hookform/resolvers/zod'
import { Button } from 'primereact/button'
import { InputText } from 'primereact/inputtext'
import { InputTextarea } from 'primereact/inputtextarea'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { Dialog, ErrorState } from '@/shared/components'

import {
  productionDimensions,
  type ProductionProject,
  productionStatuses,
} from '../types'

const productionFormSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(200),
  description: z.string().trim().max(2000),
  projectId: z.string().regex(/^[1-9][0-9]*$/, 'Choose a project.'),
  dimension: z.enum(['2d', '3d']),
  status: z.enum(['planned', 'inProgress', 'inReview', 'approved']),
})

export type ProductionFormValues = z.infer<typeof productionFormSchema>

interface ProductionFormProps {
  title: string
  projects: ProductionProject[]
  initial?: ProductionFormValues
  busy: boolean
  error: Error | null
  onClose: () => void
  onSave: (values: ProductionFormValues) => void
}

export function ProductionForm({
  title,
  projects,
  initial,
  busy,
  error,
  onClose,
  onSave,
}: ProductionFormProps) {
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProductionFormValues>({
    resolver: zodResolver(productionFormSchema),
    defaultValues: initial ?? {
      name: '',
      description: '',
      dimension: '3d',
      status: 'planned',
      projectId: '',
    },
  })

  return (
    <Dialog
      open
      header={title}
      onClose={onClose}
      closable={!busy}
      closeOnEscape={!busy}
      dismissableMask={!busy}
    >
      <form className="art-production-form" onSubmit={handleSubmit(onSave)}>
        {error && <ErrorState variant="inline" message={error.message} />}
        <fieldset disabled={busy}>
          <label>
            Name
            <InputText
              {...register('name')}
              maxLength={200}
              autoFocus
              aria-invalid={!!errors.name}
            />
          </label>
          {errors.name && <small role="alert">{errors.name.message}</small>}
          <label>
            Description
            <InputTextarea
              {...register('description')}
              rows={3}
              maxLength={2000}
            />
          </label>
          {errors.description && (
            <small role="alert">{errors.description.message}</small>
          )}
          <label>
            Project
            <select
              className="p-inputtext p-component"
              {...register('projectId')}
              aria-invalid={!!errors.projectId}
            >
              <option value="">Choose a project</option>
              {projects.map(project => (
                <option key={project.id} value={project.id}>
                  {project.name}
                </option>
              ))}
            </select>
          </label>
          {errors.projectId && (
            <small role="alert">{errors.projectId.message}</small>
          )}
          {projects.length === 0 && (
            <small>
              Create a project in Projects before saving this entry.
            </small>
          )}
          <label>
            Dimension
            <select
              className="p-inputtext p-component"
              {...register('dimension')}
            >
              {Object.entries(productionDimensions).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Status
            <select className="p-inputtext p-component" {...register('status')}>
              {Object.entries(productionStatuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        <div className="art-production-dialog-actions">
          <Button
            type="button"
            label="Cancel"
            text
            onClick={onClose}
            disabled={busy}
          />
          <Button
            type="submit"
            label="Save"
            icon="pi pi-check"
            loading={busy}
            disabled={projects.length === 0}
          />
        </div>
      </form>
    </Dialog>
  )
}
