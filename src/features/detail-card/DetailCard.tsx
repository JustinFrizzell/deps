import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ExternalLink,
  FileText,
  GitBranch,
  GripVertical,
  Pencil,
  Pin,
  Sparkles,
  TableProperties,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  colourFor,
  createEntityDraft,
  createNewEntityDraft,
  displayName,
  eligibleDependencies,
  entityDetails,
  hasErrors,
  isEntityDraftDirty,
  updateDraftDisplayName,
  updateDraftFullName,
  validateEntityDraft,
  type ColourRule,
  type EntityDraft,
  type Json,
} from '@/domain'
import { useSelectAndCentre } from '@/features/selection'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'
import { DeleteEntityDialog } from './DeleteEntityDialog'
import { EmbeddedDependencyPicker } from './EmbeddedDependencyPicker'
import { useDraggableCard } from './useDraggableCard'

function isHttpUrl(value: string): boolean {
  if (value !== value.trim() || value.length === 0) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function PropertyScalar({ value }: { value: Json }) {
  if (typeof value === 'string') {
    if (value === '') {
      return <span className="font-mono text-muted-foreground">&quot;&quot;</span>
    }
    if (isHttpUrl(value)) {
      return (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex max-w-full items-baseline gap-1 break-all text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
        >
          <span>{value}</span>
          <ExternalLink aria-hidden className="inline size-3 shrink-0 translate-y-0.5 opacity-70" />
        </a>
      )
    }
    return <span className="break-words">{value}</span>
  }
  return <span className="font-mono break-all">{JSON.stringify(value)}</span>
}

function PropertyValue({ value }: { value: Json }) {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="font-mono text-muted-foreground">[]</span>
    }
    return (
      <ul className="space-y-1">
        {value.map((item, idx) => (
          <li key={idx} className="leading-snug">
            <PropertyScalar value={item} />
          </li>
        ))}
      </ul>
    )
  }
  return <PropertyScalar value={value} />
}

function Section({
  icon,
  label,
  badge,
  children,
}: {
  icon: ReactNode
  label: string
  badge?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="space-y-2 border-b px-4 py-3 last:border-b-0">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {icon}
          <span>{label}</span>
        </h3>
        {badge}
      </div>
      {children}
    </section>
  )
}

/** Direct neighbours as links that select and centre the entity. */
function EntityLinks({
  icon,
  label,
  names,
  fileExtensions,
}: {
  icon: ReactNode
  label: string
  names: string[]
  fileExtensions: readonly string[]
}) {
  const selectAndCentre = useSelectAndCentre()
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      {names.length === 0 ? (
        <p className="pl-4.5 text-xs text-muted-foreground/70">None</p>
      ) : (
        <ul aria-label={label} className="flex flex-wrap gap-1.5 pl-4.5">
          {names.map((name) => (
            <li key={name} className="max-w-full">
              <button
                type="button"
                aria-label={name}
                title={name}
                onClick={() => selectAndCentre(name)}
                className="max-w-full truncate rounded-md border bg-background px-2 py-0.5 text-xs transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                {displayName(name, fileExtensions).displayName}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Editable dependency chips with inline removal and an embedded searchable `+ Add` picker. */
function EditableEntityLinks({
  icon,
  label,
  names,
  candidates,
  fileExtensions,
  colourRules,
  onAdd,
  onRemove,
}: {
  icon: ReactNode
  label: string
  names: string[]
  candidates: string[]
  fileExtensions: readonly string[]
  colourRules: readonly ColourRule[]
  onAdd: (name: string) => void
  onRemove: (name: string) => void
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <div className="pl-4.5">
        {names.length === 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs text-muted-foreground/70">None</p>
            <EmbeddedDependencyPicker
              label={label}
              candidates={candidates}
              fileExtensions={fileExtensions}
              colourRules={colourRules}
              onAdd={onAdd}
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <ul aria-label={label} className="flex flex-wrap items-center gap-1.5">
              {names.map((name) => (
                <li key={name} className="max-w-full">
                  <span
                    title={name}
                    className="inline-flex max-w-full items-center gap-1 rounded-md border bg-background py-0.5 pr-1 pl-2 text-xs"
                  >
                    <span className="truncate">
                      {displayName(name, fileExtensions).displayName}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${name}`}
                      onClick={() => onRemove(name)}
                      className="rounded p-0.5 text-muted-foreground transition-colors hover:bg-destructive/15 hover:text-destructive"
                    >
                      <X aria-hidden className="size-3" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            <EmbeddedDependencyPicker
              label={label}
              candidates={candidates}
              fileExtensions={fileExtensions}
              colourRules={colourRules}
              onAdd={onAdd}
            />
          </div>
        )}
      </div>
    </div>
  )
}

/** The floating card with the last hovered entity's details; draggable via its header. */
export function DetailCard() {
  const hoveredId = useAppStore((s) => s.hoveredId)
  const { locked, visible } = useAppStore((s) => s.card)
  const cardEdit = useAppStore((s) => s.cardEdit)
  const document = useAppStore((s) => s.document)
  const graph = useAppStore((s) => s.graph)
  const diagnostics = useAppStore((s) => s.diagnostics)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const colourRules = useAppStore((s) => s.settings.colourRules)
  const setCardLocked = useAppStore((s) => s.setCardLocked)
  const startEditEntity = useAppStore((s) => s.startEditEntity)
  const stopCardEdit = useAppStore((s) => s.stopCardEdit)
  const closeCard = useAppStore((s) => s.closeCard)
  const saveEntity = useAppStore((s) => s.saveEntity)
  const deleteEntity = useAppStore((s) => s.deleteEntity)
  const selectAndCentre = useSelectAndCentre()

  const cardRef = useRef<HTMLElement | null>(null)
  const { dragging, style, headerProps } = useDraggableCard(cardRef)

  const editKey =
    cardEdit === null ? null : cardEdit.mode === 'create' ? '__create__' : `edit:${cardEdit.name}`
  const [draftState, setDraftState] = useState<{ key: string; draft: EntityDraft } | null>(null)
  const [confirmDeleteName, setConfirmDeleteName] = useState<string | null>(null)
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false)

  const draft = useMemo<EntityDraft | null>(() => {
    if (editKey === null || cardEdit === null) return null
    if (draftState?.key === editKey) return draftState.draft
    return cardEdit.mode === 'create'
      ? createNewEntityDraft()
      : createEntityDraft(document, graph, cardEdit.name, fileExtensions)
  }, [editKey, cardEdit, draftState, document, graph, fileExtensions])

  const updateDraft = (next: EntityDraft) => {
    if (editKey === null) return
    setDraftState({ key: editKey, draft: next })
  }

  const details = useMemo(
    () => (hoveredId === null ? null : entityDetails(document, graph, hoveredId, fileExtensions)),
    [document, graph, hoveredId, fileExtensions],
  )

  const validation = useMemo(
    () => (draft ? validateEntityDraft(draft, graph, fileExtensions) : null),
    [draft, graph, fileExtensions],
  )

  const dirty = useMemo(
    () => (draft ? isEntityDraftDirty(draft, document, graph, fileExtensions) : false),
    [draft, document, graph, fileExtensions],
  )

  const upstreamCandidates = useMemo(
    () => (draft ? eligibleDependencies(graph, draft, 'dependsOn') : []),
    [graph, draft],
  )

  const downstreamCandidates = useMemo(
    () => (draft ? eligibleDependencies(graph, draft, 'usedBy') : []),
    [graph, draft],
  )

  const isEditing = draft !== null
  const isCreating = draft !== null && draft.originalName === null

  if (!visible || (!isEditing && !details)) return null

  const activeFullName = isEditing ? draft.fullName : (details?.name ?? '')
  const activeParts = displayName(activeFullName, fileExtensions)
  const colour = activeFullName ? colourFor(activeFullName, colourRules) : null
  const canEdit = document !== null && !hasErrors(diagnostics)
  const deleteTargetName = confirmDeleteName ?? draft?.originalName ?? null
  const dependentCount =
    deleteTargetName !== null
      ? graph.dependencies.filter((d) => d.upstream === deleteTargetName).length
      : 0

  const handleSave = () => {
    if (!draft || !validation?.valid) return
    const createdName = isCreating ? draft.fullName : null
    if (saveEntity(draft)) {
      setDraftState(null)
      if (createdName !== null) selectAndCentre(createdName)
    }
  }

  const handleCancel = () => {
    setDraftState(null)
    if (isCreating) closeCard()
    else stopCardEdit()
  }

  const handleCloseClick = () => {
    if (isEditing && dirty) {
      setConfirmDiscardOpen(true)
      return
    }
    setDraftState(null)
    closeCard()
  }

  return (
    <>
      <aside
        ref={cardRef}
        style={style}
        aria-label="Entity details"
        className={cn(
          'fixed z-20 flex w-88 flex-col overflow-hidden rounded-2xl border bg-background/95 text-sm shadow-xl backdrop-blur-md select-text',
          dragging && 'ring-2 ring-ring/40 select-none',
        )}
      >
        <header
          {...headerProps}
          data-colour={colour ?? undefined}
          style={
            colour
              ? {
                  backgroundColor: `color-mix(in oklch, var(--palette-${colour}) 16%, transparent)`,
                }
              : undefined
          }
          title="Drag to move · Double-click to reset"
          className={cn(
            'flex shrink-0 items-start gap-2 border-b px-4 py-3',
            dragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
        >
          <GripVertical aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground/50" />
          <div className="min-w-0 flex-1">
            {isEditing ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-muted-foreground">
                    {activeParts.namespace || (isCreating ? 'New entity' : '—')}
                  </span>
                  {draft.wasUndocumented && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                      <Sparkles aria-hidden className="size-2.5" />
                      Will document
                    </span>
                  )}
                </div>
                <Input
                  autoFocus={isCreating}
                  aria-label="Display name"
                  aria-invalid={Boolean(validation?.displayNameError)}
                  value={draft.displayNameInput}
                  placeholder="display_name"
                  onChange={(e) =>
                    updateDraft(updateDraftDisplayName(draft, e.target.value, fileExtensions))
                  }
                  className="h-7 bg-background/90 px-2 text-sm font-semibold"
                />
                {validation?.displayNameError && (
                  <p className="text-[11px] text-destructive">{validation.displayNameError}</p>
                )}
              </div>
            ) : (
              <>
                <div className="truncate text-xs text-muted-foreground">
                  {details?.namespace || '—'}
                </div>
                <h2 className="text-base leading-tight font-semibold break-all">
                  {details?.displayName}
                </h2>
                {details?.undocumented && (
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground italic">
                      Undocumented
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {isEditing ? (
              !isCreating && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Delete entity"
                  title="Delete entity"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setConfirmDeleteName(draft.originalName)}
                >
                  <Trash2 aria-hidden />
                </Button>
              )
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Edit entity"
                title={canEdit ? 'Edit entity' : 'Fix document errors before editing'}
                disabled={!canEdit}
                onClick={() => details && startEditEntity(details.name)}
              >
                <Pencil aria-hidden />
              </Button>
            )}
            <Button
              variant={locked || isEditing ? 'secondary' : 'ghost'}
              size="icon-sm"
              aria-label="Pin card"
              aria-pressed={locked || isEditing}
              disabled={isEditing}
              title={isEditing ? 'Pinned while editing' : locked ? 'Unpin card' : 'Pin card'}
              onClick={() => setCardLocked(!locked)}
            >
              <Pin aria-hidden className={locked || isEditing ? 'fill-current' : undefined} />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Close card"
              title="Close card"
              onClick={handleCloseClick}
            >
              <X aria-hidden />
            </Button>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {(isEditing || details?.undocumented || details?.description) && (
            <Section icon={<FileText aria-hidden className="size-3" />} label="Description">
              {isEditing ? (
                <textarea
                  rows={3}
                  aria-label="Description"
                  value={draft.description}
                  placeholder="Add a description…"
                  onChange={(e) => updateDraft({ ...draft, description: e.target.value })}
                  className="w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
                />
              ) : details?.undocumented ? (
                <p className="text-xs leading-relaxed text-muted-foreground italic">
                  This entity is undocumented: it is only named in other entities&apos;
                  dependencies.
                </p>
              ) : (
                <p className="text-[13px] leading-relaxed text-foreground/90">
                  {details?.description}
                </p>
              )}
            </Section>
          )}

          <Section
            icon={<GitBranch aria-hidden className="size-3" />}
            label="Dependencies"
            badge={
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {isEditing ? draft.dependsOn.length : details?.dependsOn.length} in ·{' '}
                {isEditing ? draft.usedBy.length : details?.usedBy.length} out
              </span>
            }
          >
            {isEditing ? (
              <div className="space-y-3">
                <EditableEntityLinks
                  icon={<ArrowUpRight aria-hidden className="size-3.5" />}
                  label="Depends on"
                  names={draft.dependsOn}
                  candidates={upstreamCandidates}
                  fileExtensions={fileExtensions}
                  colourRules={colourRules}
                  onAdd={(name) => updateDraft({ ...draft, dependsOn: [...draft.dependsOn, name] })}
                  onRemove={(name) =>
                    updateDraft({
                      ...draft,
                      dependsOn: draft.dependsOn.filter((d) => d !== name),
                    })
                  }
                />
                <EditableEntityLinks
                  icon={<ArrowDownLeft aria-hidden className="size-3.5" />}
                  label="Used by"
                  names={draft.usedBy}
                  candidates={downstreamCandidates}
                  fileExtensions={fileExtensions}
                  colourRules={colourRules}
                  onAdd={(name) => updateDraft({ ...draft, usedBy: [...draft.usedBy, name] })}
                  onRemove={(name) =>
                    updateDraft({
                      ...draft,
                      usedBy: draft.usedBy.filter((d) => d !== name),
                    })
                  }
                />
              </div>
            ) : (
              <div className="space-y-3">
                <EntityLinks
                  icon={<ArrowUpRight aria-hidden className="size-3.5" />}
                  label="Depends on"
                  names={details?.dependsOn ?? []}
                  fileExtensions={fileExtensions}
                />
                <EntityLinks
                  icon={<ArrowDownLeft aria-hidden className="size-3.5" />}
                  label="Used by"
                  names={details?.usedBy ?? []}
                  fileExtensions={fileExtensions}
                />
              </div>
            )}
          </Section>

          {!isCreating && details && details.properties.length > 0 && (
            <Section
              icon={<TableProperties aria-hidden className="size-3" />}
              label="Properties"
              badge={
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {details.properties.length}
                  {isEditing ? ' · read-only' : ''}
                </span>
              }
            >
              <table className="w-full text-xs">
                <tbody>
                  {details.properties.map(([key, value]) => (
                    <tr key={key} className="border-t first:border-t-0">
                      <th
                        scope="row"
                        title={key}
                        className="w-[38%] py-1.5 pr-2 text-left align-top font-medium break-words text-muted-foreground"
                      >
                        {key}
                      </th>
                      <td className="py-1.5 align-top">
                        <PropertyValue value={value} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Section>
          )}

          <footer className="border-t bg-muted/30 px-4 py-2">
            {isEditing ? (
              <div className="space-y-1">
                <label className="block text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
                  Full name
                </label>
                <Input
                  aria-label="Full name"
                  aria-invalid={Boolean(validation?.fullNameError)}
                  value={draft.fullName}
                  placeholder="namespace.entity_name"
                  onChange={(e) =>
                    updateDraft(updateDraftFullName(draft, e.target.value, fileExtensions))
                  }
                  className="h-7 bg-background font-mono text-[11px]"
                />
                {validation?.fullNameError && (
                  <p className="text-[11px] text-destructive">{validation.fullNameError}</p>
                )}
              </div>
            ) : (
              <span className="font-mono text-[11px] break-all text-muted-foreground">
                {details?.name}
              </span>
            )}
          </footer>
        </div>

        {isEditing && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-t bg-muted/40 px-4 py-2.5">
            <span className="text-[11px] text-muted-foreground">
              {dirty ? 'Unsaved changes' : isCreating ? 'Fill in details' : 'No changes'}
            </span>
            <div className="flex items-center gap-1.5">
              <Button type="button" variant="ghost" size="sm" onClick={handleCancel}>
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={!validation?.valid || (!isCreating && !dirty)}
                onClick={handleSave}
              >
                <Check aria-hidden className="size-3.5" />
                {isCreating ? 'Create' : 'Save'}
              </Button>
            </div>
          </div>
        )}
      </aside>

      <DeleteEntityDialog
        entityName={confirmDeleteName}
        dependentCount={dependentCount}
        onOpenChange={(open) => {
          if (!open) setConfirmDeleteName(null)
        }}
        onConfirm={(name) => {
          setConfirmDeleteName(null)
          setDraftState(null)
          deleteEntity(name)
        }}
      />

      <AlertDialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              Your edits to{' '}
              <span className="font-mono text-foreground">{draft?.fullName || 'this entity'}</span>{' '}
              haven&apos;t been applied to the document yet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirmDiscardOpen(false)
                setDraftState(null)
                closeCard()
              }}
            >
              Discard
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
