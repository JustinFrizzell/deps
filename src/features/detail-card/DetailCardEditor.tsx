import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  FileText,
  GitBranch,
  GripVertical,
  Pin,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState, type ComponentPropsWithoutRef, type ReactNode } from 'react'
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
  isEntityDraftDirty,
  updateDraftDisplayName,
  updateDraftFullName,
  validateEntityDraft,
  type ColourRule,
  type Document,
  type EntityDetails,
  type EntityDraft,
  type Graph,
} from '@/domain'
import { useSelectAndCentre } from '@/features/selection'
import { cn } from '@/lib/utils'
import { useAppStore, type CardEditState } from '@/store'
import { CardSection, PropertiesSection, PropertyValue } from './DetailCardSections'
import { EmbeddedDependencyPicker } from './EmbeddedDependencyPicker'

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

interface DetailCardEditorProps {
  cardEdit: NonNullable<CardEditState>
  document: Document | null
  graph: Graph
  details: EntityDetails | null
  fileExtensions: readonly string[]
  colourRules: readonly ColourRule[]
  dragging: boolean
  headerProps: ComponentPropsWithoutRef<'header'>
}

/** Inline edit and create mode for DetailCard. */
export function DetailCardEditor({
  cardEdit,
  document,
  graph,
  details,
  fileExtensions,
  colourRules,
  dragging,
  headerProps,
}: DetailCardEditorProps) {
  const stopCardEdit = useAppStore((s) => s.stopCardEdit)
  const closeCard = useAppStore((s) => s.closeCard)
  const saveEntity = useAppStore((s) => s.saveEntity)
  const requestDeleteEntity = useAppStore((s) => s.requestDeleteEntity)
  const selectAndCentre = useSelectAndCentre()

  const [draft, setDraft] = useState<EntityDraft>(() =>
    cardEdit.mode === 'create'
      ? createNewEntityDraft()
      : createEntityDraft(document, graph, cardEdit.name, fileExtensions),
  )
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false)

  const validation = useMemo(
    () => validateEntityDraft(draft, graph, fileExtensions),
    [draft, graph, fileExtensions],
  )
  const dirty = useMemo(
    () => isEntityDraftDirty(draft, document, graph, fileExtensions),
    [draft, document, graph, fileExtensions],
  )
  const upstreamCandidates = useMemo(
    () => eligibleDependencies(graph, draft, 'dependsOn'),
    [graph, draft],
  )
  const downstreamCandidates = useMemo(
    () => eligibleDependencies(graph, draft, 'usedBy'),
    [graph, draft],
  )

  const isCreating = draft.originalName === null
  const activeParts = displayName(draft.fullName, fileExtensions)
  const colour = draft.fullName ? colourFor(draft.fullName, colourRules) : null

  const handleSave = () => {
    if (!validation.valid) return
    const createdName = isCreating ? draft.fullName : null
    if (saveEntity(draft) && createdName !== null) {
      selectAndCentre(createdName)
    }
  }

  const handleCancel = () => {
    if (isCreating) closeCard()
    else stopCardEdit()
  }

  const handleCloseClick = () => {
    if (dirty) {
      setConfirmDiscardOpen(true)
      return
    }
    closeCard()
  }

  return (
    <>
      <header
        {...headerProps}
        data-colour={colour ?? undefined}
        style={
          colour
            ? { backgroundColor: `color-mix(in oklch, var(--palette-${colour}) 16%, transparent)` }
            : undefined
        }
        title="Drag to move · Double-click to reset"
        className={cn(
          'flex shrink-0 items-start gap-2 border-b px-4 py-3',
          dragging ? 'cursor-grabbing' : 'cursor-grab',
        )}
      >
        <GripVertical aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground/50" />
        <div className="min-w-0 flex-1 space-y-1">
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
            aria-invalid={Boolean(validation.displayNameError)}
            value={draft.displayNameInput}
            placeholder="display_name"
            onChange={(e) => setDraft((prev) => updateDraftDisplayName(prev, e.target.value))}
            className="h-7 bg-background/90 px-2 text-sm font-semibold"
          />
          {validation.displayNameError && (
            <p className="text-[11px] text-destructive">{validation.displayNameError}</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {!isCreating && draft.originalName !== null && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Delete entity"
              title="Delete entity"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => requestDeleteEntity(draft.originalName!)}
            >
              <Trash2 aria-hidden />
            </Button>
          )}
          <Button
            variant="secondary"
            size="icon-sm"
            aria-label="Pin card"
            aria-pressed
            disabled
            title="Pinned while editing"
          >
            <Pin aria-hidden className="fill-current" />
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
        <CardSection icon={<FileText aria-hidden className="size-3" />} label="Description">
          <textarea
            rows={3}
            aria-label="Description"
            value={draft.description}
            placeholder="Add a description…"
            onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            className="w-full resize-none rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          />
        </CardSection>

        <CardSection
          icon={<GitBranch aria-hidden className="size-3" />}
          label="Dependencies"
          badge={
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {draft.dependsOn.length} in · {draft.usedBy.length} out
            </span>
          }
        >
          <div className="space-y-3">
            <EditableEntityLinks
              icon={<ArrowUpRight aria-hidden className="size-3.5" />}
              label="Depends on"
              names={draft.dependsOn}
              candidates={upstreamCandidates}
              fileExtensions={fileExtensions}
              colourRules={colourRules}
              onAdd={(name) => setDraft({ ...draft, dependsOn: [...draft.dependsOn, name] })}
              onRemove={(name) =>
                setDraft({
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
              onAdd={(name) => setDraft({ ...draft, usedBy: [...draft.usedBy, name] })}
              onRemove={(name) =>
                setDraft({
                  ...draft,
                  usedBy: draft.usedBy.filter((d) => d !== name),
                })
              }
            />
          </div>
        </CardSection>

        {!isCreating && details && (
          <PropertiesSection properties={details.properties} readOnlyHint>
            {(value) => <PropertyValue value={value} />}
          </PropertiesSection>
        )}

        <footer className="border-t bg-muted/30 px-4 py-2">
          <div className="space-y-1">
            <label className="block text-[10px] font-medium tracking-wider text-muted-foreground uppercase">
              Full name
            </label>
            <Input
              aria-label="Full name"
              aria-invalid={Boolean(validation.fullNameError)}
              value={draft.fullName}
              placeholder="namespace.entity_name"
              onChange={(e) => setDraft(updateDraftFullName(draft, e.target.value, fileExtensions))}
              className="h-7 bg-background font-mono text-[11px]"
            />
            {validation.fullNameError && (
              <p className="text-[11px] text-destructive">{validation.fullNameError}</p>
            )}
          </div>
        </footer>
      </div>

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
            disabled={!validation.valid || (!isCreating && !dirty)}
            onClick={handleSave}
          >
            <Check aria-hidden className="size-3.5" />
            {isCreating ? 'Create' : 'Save'}
          </Button>
        </div>
      </div>

      <AlertDialog open={confirmDiscardOpen} onOpenChange={setConfirmDiscardOpen}>
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Discard unsaved changes?</AlertDialogTitle>
            <AlertDialogDescription>
              Your edits to{' '}
              <span className="font-mono text-foreground">{draft.fullName || 'this entity'}</span>{' '}
              haven&apos;t been applied to the document yet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirmDiscardOpen(false)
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
