import { describe, expect, it } from 'vitest'
import { displayName } from './index'

describe('displayName', () => {
  it('splits a name on its last dot into Namespace and Display name', () => {
    expect(displayName('warehouse.mart.orders')).toEqual({
      displayName: 'orders',
      namespace: 'warehouse.mart',
    })
  })

  it('has an empty Namespace when the name has no dot', () => {
    expect(displayName('orders')).toEqual({ displayName: 'orders', namespace: '' })
  })
})
