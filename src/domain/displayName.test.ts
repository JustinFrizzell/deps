import { describe, expect, it } from 'vitest'
import { DEFAULT_FILE_EXTENSIONS, displayName } from './index'

describe('displayName', () => {
  it('splits a name on its last dot into Namespace and Display name', () => {
    expect(displayName('warehouse.mart.orders', DEFAULT_FILE_EXTENSIONS)).toEqual({
      displayName: 'orders',
      namespace: 'warehouse.mart',
    })
  })

  it('has an empty Namespace when the name has no dot', () => {
    expect(displayName('orders', DEFAULT_FILE_EXTENSIONS)).toEqual({
      displayName: 'orders',
      namespace: '',
    })
  })

  it('ignores a known file extension when finding the last dot, keeping it in the Display name', () => {
    expect(displayName('files.budget_2026.xlsx', DEFAULT_FILE_EXTENSIONS)).toEqual({
      displayName: 'budget_2026.xlsx',
      namespace: 'files',
    })
  })

  it('splits on the last dot before the extension when there are multiple dots', () => {
    expect(displayName('lake.raw.sales.v2.parquet', DEFAULT_FILE_EXTENSIONS)).toEqual({
      displayName: 'v2.parquet',
      namespace: 'lake.raw.sales',
    })
  })

  it('matches extensions case-insensitively', () => {
    expect(displayName('files.Budget.XLSX', DEFAULT_FILE_EXTENSIONS)).toEqual({
      displayName: 'Budget.XLSX',
      namespace: 'files',
    })
  })

  it('has an empty Namespace for a file name with no other dot', () => {
    expect(displayName('budget.xlsx', DEFAULT_FILE_EXTENSIONS)).toEqual({
      displayName: 'budget.xlsx',
      namespace: '',
    })
  })

  it('treats a name that is only an extension as the Display name', () => {
    expect(displayName('.csv', DEFAULT_FILE_EXTENSIONS)).toEqual({
      displayName: '.csv',
      namespace: '',
    })
  })

  it('only considers the final suffix', () => {
    expect(displayName('backups.budget.xlsx.bak', DEFAULT_FILE_EXTENSIONS)).toEqual({
      displayName: 'bak',
      namespace: 'backups.budget.xlsx',
    })
  })

  it('uses the given extensions instead of the built-in list', () => {
    expect(displayName('files.report.pdf', ['.pdf'])).toEqual({
      displayName: 'report.pdf',
      namespace: 'files',
    })
    expect(displayName('files.budget.xlsx', ['.pdf'])).toEqual({
      displayName: 'xlsx',
      namespace: 'files.budget',
    })
  })
})
