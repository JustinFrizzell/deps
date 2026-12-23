// PROTOTYPE: a hand-written graph of about 20 entities, before and after a pull request.
import type { Document } from '@/domain'

const entity = (name: string, dependencies: string[], extra = {}) => ({
  name,
  description: `Sample entity ${name}.`,
  dependencies,
  ...extra,
})

const shared = [
  entity('source.shop.orders', []),
  entity('source.shop.customers', []),
  entity('source.shop.products', []),
  entity('source.payments.refunds', []),
  entity('source.support.tickets', []),
  entity('silver.customers', ['source.shop.customers']),
  entity('silver.products', ['source.shop.products']),
  entity('silver.refunds', ['source.payments.refunds']),
  entity('silver.tickets', ['source.support.tickets', 'silver.customers']),
  entity('gold.customer_value', ['gold.sales', 'silver.customers']),
  entity('gold.support_load', ['silver.tickets']),
  entity('gold.product_margin', ['gold.sales', 'silver.products']),
  entity('dashboard.revenue.pbix', ['gold.sales']),
  entity('dashboard.customers.pbix', ['gold.customer_value', 'gold.support_load']),
  entity('dashboard.products.pbix', ['gold.product_margin']),
  entity('dashboard.support.pbix', ['gold.support_load']),
]

const settings = {
  colourRules: [
    { colour: 'silver', match: 'silver.', enabled: true },
    { colour: 'gold', match: 'gold.', enabled: true },
  ],
}

export const SMALL_GRAPH: { before: Document; after: Document } = {
  before: {
    settings,
    entities: [
      ...shared,
      entity('silver.orders', ['source.shop.orders'], { schedule: 'hourly' }),
      entity('silver.order_fixes', ['source.shop.orders']),
      entity('gold.sales', ['silver.orders', 'silver.order_fixes', 'silver.products']),
    ],
  },
  after: {
    settings,
    entities: [
      ...shared,
      entity('silver.orders', ['source.shop.orders'], { schedule: 'daily' }),
      entity('gold.sales', ['silver.orders', 'silver.products', 'silver.refunds']),
    ],
  },
}
