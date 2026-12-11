import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { errorMessage, fieldErrors } from '@/api/client'
import { crudApi } from '@/api/resources'
import { ConfirmDialog, type ConfirmRequest } from '@/components/ConfirmDialog'
import { EmptyState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useFetch } from '@/hooks/useFetch'
import { formatDate } from '@/lib/format'
import { act, cn } from '@/lib/utils'

export type FieldType = 'text' | 'number' | 'date' | 'select' | 'boolean'

export interface FieldConfig<T> {
  name: Extract<keyof T, string>
  label: string
  type: FieldType
  options?: { value: string; label: string }[]
  required?: boolean
  min?: number
  max?: number
  maxLength?: number
  placeholder?: string
  defaultValue?: string | number | boolean
  inForm?: boolean
  inTable?: boolean
  sortable?: boolean
  filterable?: boolean
  hideOnMobile?: boolean
  render?: (row: T) => ReactNode
}

export interface RowAction<T> {
  label: string
  icon: LucideIcon
  show?: (row: T) => boolean
  run: (row: T) => Promise<unknown>
  success: (row: T) => string
  confirm?: { title: (row: T) => string; description: (row: T) => string; label: string }
  destructive?: boolean
}

export interface ResourceConfig<T extends { id: string }> {
  title: string
  description: string
  endpoint: string
  singular: string
  titleField: Extract<keyof T, string>
  defaultSort: string
  searchPlaceholder: string
  emptyIcon: LucideIcon
  fields: FieldConfig<T>[]
  readOnly?: boolean
  canCreate?: boolean
  canEdit?: boolean
  canDelete?: boolean
  editLabel?: string
  rowActions?: RowAction<T>[]
  pageSize?: number
}

type FormValues = Record<string, string | boolean>

const SORT_WORDS: Record<FieldType, [string, string]> = {
  text: ['A to Z', 'Z to A'],
  select: ['A to Z', 'Z to A'],
  number: ['low to high', 'high to low'],
  date: ['oldest first', 'newest first'],
  boolean: ['no first', 'yes first'],
}

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

function displayValue<T>(row: T, field: FieldConfig<T>): ReactNode {
  if (field.render) return field.render(row)
  const value = row[field.name] as unknown
  if (value === null || value === undefined || value === '') return <span className="text-muted-foreground">-</span>
  if (field.type === 'boolean') return value ? 'Yes' : 'No'
  if (field.type === 'select') return field.options?.find((o) => o.value === value)?.label ?? String(value)
  if (field.type === 'date') return formatDate(String(value).slice(0, 10))
  return String(value)
}

function initialValues<T>(fields: FieldConfig<T>[], row: T | null): FormValues {
  return Object.fromEntries(
    fields.map((f) => {
      const value = row ? (row[f.name] as unknown) : f.defaultValue
      if (f.type === 'boolean') return [f.name, Boolean(value)]
      return [f.name, value === null || value === undefined ? '' : String(value)]
    }),
  )
}

function validateValues<T>(fields: FieldConfig<T>[], values: FormValues) {
  const errors: Record<string, string> = {}
  for (const f of fields) {
    if (f.type === 'boolean') continue
    const text = String(values[f.name] ?? '').trim()
    if (!text) {
      if (f.required) errors[f.name] = `${f.label} is required`
      continue
    }
    if (f.type === 'number') {
      const n = Number(text)
      if (!Number.isInteger(n)) errors[f.name] = `${f.label} must be a whole number`
      else if (f.min !== undefined && n < f.min) errors[f.name] = `${f.label} must be at least ${f.min}`
      else if (f.max !== undefined && n > f.max) errors[f.name] = `${f.label} must be at most ${f.max}`
    }
    if (f.maxLength && text.length > f.maxLength) errors[f.name] = `Keep it under ${f.maxLength} characters`
  }
  return errors
}

function toBody<T>(fields: FieldConfig<T>[], values: FormValues) {
  return Object.fromEntries(
    fields.map((f) => {
      const value = values[f.name]
      if (f.type === 'boolean') return [f.name, Boolean(value)]
      const text = String(value ?? '').trim()
      if (f.type === 'number') return [f.name, text === '' ? undefined : Number(text)]
      return [f.name, text]
    }),
  )
}

function ResourceFormDialog<T extends { id: string }>({
  config,
  target,
  onClose,
  onSaved,
}: {
  config: ResourceConfig<T>
  target: T | 'new' | null
  onClose: () => void
  onSaved: () => void
}) {
  const fields = config.fields.filter((f) => f.inForm !== false)
  const [values, setValues] = useState<FormValues>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const last = useRef(target)
  if (target) last.current = target
  const shown = target ?? last.current
  const isNew = shown === 'new'

  useEffect(() => {
    if (!target) return
    setValues(initialValues(fields, target === 'new' ? null : target))
    setErrors({})
  }, [target])

  const set = (name: string, value: string | boolean) => {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => {
      const next = { ...current }
      delete next[name]
      return next
    })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateValues(fields, values)
    setErrors(found)
    if (Object.keys(found).length) return
    setSaving(true)
    try {
      const body = toBody(fields, values)
      if (target === 'new') await crudApi.create(config.endpoint, body)
      else if (target) await crudApi.update(config.endpoint, target.id, body)
      toast.success(`${capitalize(config.singular)} ${isNew ? 'added' : 'updated'}`)
      onSaved()
      onClose()
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const heading = isNew
    ? `New ${config.singular}`
    : `${config.editLabel ?? `Edit ${config.singular}`}${shown ? ` · ${String(shown[config.titleField])}` : ''}`

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && !saving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{heading}</DialogTitle>
          <DialogDescription>{isNew ? `Fill in the details to add a ${config.singular}.` : 'Changes apply immediately.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="space-y-4">
          {fields.map((f) => {
            const id = `field-${f.name}`
            const error = errors[f.name]
            const describedBy = error ? `${id}-error` : undefined
            return (
              <div key={f.name} className="space-y-1.5">
                {f.type === 'boolean' ? (
                  <label htmlFor={id} className="flex items-center gap-2 text-sm font-medium">
                    <input
                      id={id}
                      type="checkbox"
                      checked={Boolean(values[f.name])}
                      onChange={(e) => set(f.name, e.target.checked)}
                      className="size-4 rounded border-input accent-primary"
                    />
                    {f.label}
                  </label>
                ) : (
                  <>
                    <Label htmlFor={id}>
                      {f.label}
                      {f.required && (
                        <span className="text-destructive" aria-hidden="true">
                          *
                        </span>
                      )}
                    </Label>
                    {f.type === 'select' ? (
                      <Select value={String(values[f.name] ?? '')} onValueChange={(v) => set(f.name, v)}>
                        <SelectTrigger id={id} className="w-full" aria-invalid={Boolean(error)} aria-describedby={describedBy}>
                          <SelectValue placeholder={`Choose ${f.label.toLowerCase()}`} />
                        </SelectTrigger>
                        <SelectContent>
                          {f.options?.map((o) => (
                            <SelectItem key={o.value} value={o.value}>
                              {o.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        id={id}
                        type={f.type}
                        inputMode={f.type === 'number' ? 'numeric' : undefined}
                        min={f.min}
                        max={f.max}
                        maxLength={f.maxLength}
                        placeholder={f.placeholder}
                        value={String(values[f.name] ?? '')}
                        onChange={(e) => set(f.name, e.target.value)}
                        aria-invalid={Boolean(error)}
                        aria-describedby={describedBy}
                      />
                    )}
                  </>
                )}
                {error && (
                  <p id={`${id}-error`} className="text-xs text-destructive">
                    {error}
                  </p>
                )}
              </div>
            )
          })}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              {isNew ? `Add ${config.singular}` : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function RowMenu<T extends { id: string }>({
  row,
  config,
  onEdit,
  onDelete,
  onAction,
}: {
  row: T
  config: ResourceConfig<T>
  onEdit: (row: T) => void
  onDelete: (row: T) => void
  onAction: (action: RowAction<T>, row: T) => void
}) {
  const actions = (config.rowActions ?? []).filter((a) => !a.show || a.show(row))
  const canEdit = !config.readOnly && config.canEdit
  const canDelete = !config.readOnly && config.canDelete
  if (!actions.length && !canEdit && !canDelete) return <span className="block size-8" aria-hidden="true" />
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${String(row[config.titleField])}`}>
          <MoreHorizontal aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {canEdit && (
          <DropdownMenuItem onSelect={() => onEdit(row)}>
            <Pencil aria-hidden="true" />
            {config.editLabel ?? 'Edit'}
          </DropdownMenuItem>
        )}
        {actions.map((action) => (
          <DropdownMenuItem key={action.label} variant={action.destructive ? 'destructive' : 'default'} onSelect={() => onAction(action, row)}>
            <action.icon aria-hidden="true" />
            {action.label}
          </DropdownMenuItem>
        ))}
        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onSelect={() => onDelete(row)}>
              <Trash2 aria-hidden="true" />
              Delete
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ListSkeleton({ columns }: { columns: number }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="hidden space-y-3 rounded-lg border bg-card p-4 shadow-sm md:block">
        {Array.from({ length: 6 }, (_, row) => (
          <div key={row} className="flex gap-4">
            {Array.from({ length: columns }, (_, col) => (
              <Skeleton key={col} className="h-5 flex-1" />
            ))}
          </div>
        ))}
      </div>
      <div className="space-y-3 md:hidden">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-28 w-full rounded-lg" />
        ))}
      </div>
    </div>
  )
}

export function ResourcePage<T extends { id: string }>({ config }: { config: ResourceConfig<T> }) {
  const pageSize = config.pageSize ?? 10
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [sort, setSort] = useState(config.defaultSort)
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<T | 'new' | null>(null)
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(search.trim())
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const params: Record<string, string | number> = { page, pageSize, sort, ...filters }
  if (query) params.q = query
  const { data, error, loading, reload } = useFetch(
    () => crudApi.list<T>(config.endpoint, params),
    [config.endpoint, page, pageSize, sort, query, JSON.stringify(filters)],
  )

  const rows = data?.data ?? []
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / pageSize))
  useEffect(() => {
    if (data && page > pages) setPage(pages)
  }, [data, page, pages])

  const tableFields = config.fields.filter((f) => f.inTable !== false)
  const filterFields = config.fields.filter((f) => f.filterable)
  const sortFields = config.fields.filter((f) => f.sortable)
  const titleField = tableFields.find((f) => f.name === config.titleField)
  const filtered = Boolean(query) || Object.keys(filters).length > 0
  const canCreate = !config.readOnly && config.canCreate
  const hasMenu = Boolean(config.rowActions?.length) || (!config.readOnly && (config.canEdit || config.canDelete))
  const [sortField, sortDir] = sort.split(':')

  const setFilter = (name: string, value: string) => {
    setFilters((current) => {
      const next = { ...current }
      if (value) next[name] = value
      else delete next[name]
      return next
    })
    setPage(1)
  }
  const clearAll = () => {
    setSearch('')
    setQuery('')
    setFilters({})
    setPage(1)
  }
  const changeSort = (value: string) => {
    setSort(value)
    setPage(1)
  }
  const runAction = (action: RowAction<T>, row: T) => {
    const execute = async () => {
      const result = await act(action.run(row), action.success(row))
      if (result !== null) void reload(true)
      return true
    }
    if (!action.confirm) {
      void execute()
      return
    }
    setConfirm({
      title: action.confirm.title(row),
      description: action.confirm.description(row),
      confirmLabel: action.confirm.label,
      destructive: action.destructive,
      action: execute,
    })
  }
  const askDelete = (row: T) =>
    setConfirm({
      title: `Delete ${config.singular} ${String(row[config.titleField])}?`,
      description: "This can't be undone.",
      confirmLabel: `Delete ${config.singular}`,
      destructive: true,
      action: async () => {
        const result = await act(crudApi.remove(config.endpoint, row.id), `${capitalize(config.singular)} deleted`)
        if (result !== null) void reload(true)
        return true
      },
    })

  const newButton = canCreate && (
    <Button onClick={() => setEditing('new')}>
      <Plus aria-hidden="true" />
      New {config.singular}
    </Button>
  )
  const menu = (row: T) =>
    hasMenu && <RowMenu row={row} config={config} onEdit={setEditing} onDelete={askDelete} onAction={runAction} />

  return (
    <div className="space-y-5">
      <PageHeader title={config.title} description={config.description} actions={newButton} />

      <div className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
        <div className="relative md:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={config.searchPlaceholder}
            aria-label={`Search ${config.title.toLowerCase()}`}
            className="pl-8"
          />
        </div>
        {filterFields.map((f) =>
          f.type === 'date' ? (
            <Input
              key={f.name}
              type="date"
              value={filters[f.name] ?? ''}
              onChange={(e) => setFilter(f.name, e.target.value)}
              aria-label={`Filter by ${f.label.toLowerCase()}`}
              className="md:w-44"
            />
          ) : (
            <Select key={f.name} value={filters[f.name] ?? 'all'} onValueChange={(v) => setFilter(f.name, v === 'all' ? '' : v)}>
              <SelectTrigger aria-label={`Filter by ${f.label.toLowerCase()}`} className="w-full md:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any {f.label.toLowerCase()}</SelectItem>
                {f.options?.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ),
        )}
        {sortFields.length > 0 && (
          <Select value={sort} onValueChange={changeSort}>
            <SelectTrigger aria-label="Sort by" className="w-full md:hidden">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sortFields.flatMap((f) =>
                (['asc', 'desc'] as const).map((dir, i) => (
                  <SelectItem key={`${f.name}:${dir}`} value={`${f.name}:${dir}`}>
                    {f.label}, {SORT_WORDS[f.type][i]}
                  </SelectItem>
                )),
              )}
            </SelectContent>
          </Select>
        )}
        {filtered && (
          <Button variant="ghost" onClick={clearAll}>
            <X aria-hidden="true" />
            Clear filters
          </Button>
        )}
      </div>

      {error && !data ? (
        <EmptyState
          icon={TriangleAlert}
          title={`Couldn't load ${config.title.toLowerCase()}`}
          message={error}
          action={
            <Button variant="outline" onClick={() => reload()}>
              Try again
            </Button>
          }
        />
      ) : loading && !data ? (
        <ListSkeleton columns={tableFields.length} />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={config.emptyIcon}
          title={filtered ? 'No matches' : `No ${config.title.toLowerCase()} yet`}
          message={filtered ? 'Try a different search or clear the filters.' : undefined}
          action={
            filtered ? (
              <Button variant="outline" onClick={clearAll}>
                Clear filters
              </Button>
            ) : (
              newButton || undefined
            )
          }
        />
      ) : (
        <div className={cn('space-y-3 transition-opacity', loading && 'opacity-60')}>
          <div className="hidden overflow-hidden rounded-lg border bg-card shadow-sm md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  {tableFields.map((f) => (
                    <TableHead
                      key={f.name}
                      aria-sort={sortField === f.name ? (sortDir === 'desc' ? 'descending' : 'ascending') : undefined}
                      className="px-4"
                    >
                      {f.sortable ? (
                        <button
                          type="button"
                          onClick={() => changeSort(sortField === f.name && sortDir === 'asc' ? `${f.name}:desc` : `${f.name}:asc`)}
                          className="inline-flex items-center gap-1 rounded-sm font-medium outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
                        >
                          {f.label}
                          {sortField === f.name ? (
                            sortDir === 'desc' ? (
                              <ArrowDown className="size-3.5" aria-hidden="true" />
                            ) : (
                              <ArrowUp className="size-3.5" aria-hidden="true" />
                            )
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-40" aria-hidden="true" />
                          )}
                        </button>
                      ) : (
                        f.label
                      )}
                    </TableHead>
                  ))}
                  {hasMenu && (
                    <TableHead className="w-12">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    {tableFields.map((f) => (
                      <TableCell key={f.name} className="px-4 py-2.5">
                        {displayValue(row, f)}
                      </TableCell>
                    ))}
                    {hasMenu && <TableCell className="pr-3">{menu(row)}</TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <ul className="space-y-3 md:hidden">
            {rows.map((row) => (
              <li key={row.id} className="rounded-lg border bg-card p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 font-semibold">{titleField ? displayValue(row, titleField) : null}</div>
                  {menu(row)}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                  {tableFields
                    .filter((f) => f.name !== config.titleField && !f.hideOnMobile)
                    .map((f) => (
                      <div key={f.name} className="min-w-0">
                        <dt className="text-xs text-muted-foreground">{f.label}</dt>
                        <dd className="mt-0.5 truncate">{displayValue(row, f)}</dd>
                      </div>
                    ))}
                </dl>
              </li>
            ))}
          </ul>

          <div className="flex flex-col items-center justify-between gap-3 text-sm text-muted-foreground sm:flex-row">
            <p>
              Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                <ChevronLeft aria-hidden="true" />
                Previous
              </Button>
              <span className="px-1">
                Page {page} of {pages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                Next
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}

      <ResourceFormDialog config={config} target={editing} onClose={() => setEditing(null)} onSaved={() => void reload(true)} />
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </div>
  )
}
