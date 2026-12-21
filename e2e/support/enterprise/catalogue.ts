/**
 * A hand-written catalogue of a fictional retailer's data estate, expanded into a Document by
 * `enterpriseDocument`. Lineage is one entity per line, `name < dependency dependency`, with the
 * first letter of each name standing for its layer (see LAYERS).
 */
export const LAYERS = {
  r: 'source',
  b: 'bronze',
  s: 'silver',
  g: 'gold',
  m: 'semantic',
  d: 'dashboard',
  f: 'ml',
  x: 'export',
  l: 'dw_legacy',
  a: 'adhoc',
} as const

export interface IslandCatalogue {
  name: string
  /**
   * System → source tables. Each becomes a source entity and the bronze entity that lands it. A
   * trailing `?` leaves the source undocumented.
   */
  sources: Record<string, string>
  lineage: string
}

const CORE: IslandCatalogue = {
  name: 'core enterprise',
  sources: {
    salesforce: 'account contact opportunity opportunity_line lead campaign_member? user product2?',
    shopify: 'orders order_lines refunds customers',
    sap_fi:
      'general_ledger accounts_payable accounts_receivable cost_centre chart_of_accounts exchange_rate?',
    stripe: 'charges payouts disputes balance_transactions?',
    finance_sharepoint: 'budget_fy26.xlsx forecast_submission.xlsx fx_overrides.csv?',
    zendesk: 'tickets ticket_comments satisfaction_ratings agents?',
    segment: 'page_views identifies track_events',
    loyalty: 'members points_ledger rewards',
    qualtrics: 'nps_responses.csv',
    akeneo_pim: 'product category attribute brand price_list',
    app_telemetry: 'sessions feature_usage crash_reports?',
    sap_mm: 'material purchase_order purchase_order_line goods_receipt vendor plant stock_level',
    manhattan_wms: 'shipment shipment_line pick_task bin_location?',
    carrier_api: 'tracking_event freight_invoice',
    procurement_sharepoint: 'supplier_scorecard.xlsx',
    google_ads: 'campaign ad_group ad_performance keyword_performance',
    meta_ads: 'campaign ad_set ad_insights',
    hubspot: 'email_send email_event form_submission contact?',
    google_analytics: 'sessions conversions',
    reference_data: 'calendar.csv country.csv currency.csv unit_of_measure.csv',
  },
  lineage: `
s.ref.calendar < b.reference_data.calendar
s.ref.country < b.reference_data.country
s.ref.currency < b.reference_data.currency
s.ref.unit_of_measure < b.reference_data.unit_of_measure
s.ref.exchange_rate < b.sap_fi.exchange_rate b.finance_sharepoint.fx_overrides s.ref.currency

s.sales.account < b.salesforce.account s.ref.country
s.sales.contact < b.salesforce.contact b.salesforce.account
s.sales.opportunity < b.salesforce.opportunity s.ref.currency
s.sales.opportunity_line < b.salesforce.opportunity_line b.salesforce.product2 s.ref.currency
s.sales.lead < b.salesforce.lead s.ref.country
s.sales.sales_rep < b.salesforce.user
s.sales.order < b.shopify.orders s.ref.currency
s.sales.order_line < b.shopify.order_lines b.shopify.orders s.ref.unit_of_measure
s.sales.refund < b.shopify.refunds b.shopify.orders s.ref.currency
s.sales.order_deduplicated < s.sales.order b.stripe.charges

s.finance.journal_entry < b.sap_fi.general_ledger s.ref.currency
s.finance.payable < b.sap_fi.accounts_payable s.ref.currency
s.finance.receivable < b.sap_fi.accounts_receivable s.ref.currency
s.finance.cost_centre < b.sap_fi.cost_centre
s.finance.account_hierarchy < b.sap_fi.chart_of_accounts
s.finance.payment < b.stripe.charges b.stripe.balance_transactions s.ref.currency
s.finance.payout < b.stripe.payouts b.stripe.balance_transactions
s.finance.dispute < b.stripe.disputes b.stripe.charges
s.finance.budget < b.finance_sharepoint.budget_fy26 s.finance.cost_centre s.ref.calendar
s.finance.forecast < b.finance_sharepoint.forecast_submission s.finance.cost_centre s.ref.calendar

s.customer.identity_graph < b.segment.identifies b.shopify.customers b.salesforce.contact b.loyalty.members b.hubspot.contact
s.customer.customer < s.customer.identity_graph b.shopify.customers s.ref.country
s.customer.loyalty_member < b.loyalty.members
s.customer.points_movement < b.loyalty.points_ledger b.loyalty.rewards
s.customer.support_ticket < b.zendesk.tickets b.zendesk.agents
s.customer.ticket_comment < b.zendesk.ticket_comments
s.customer.satisfaction < b.zendesk.satisfaction_ratings b.zendesk.tickets
s.customer.nps_response < b.qualtrics.nps_responses s.customer.identity_graph
s.customer.web_event < b.segment.page_views b.segment.track_events s.customer.identity_graph

s.product.product < b.akeneo_pim.product b.akeneo_pim.attribute b.sap_mm.material
s.product.category < b.akeneo_pim.category
s.product.brand < b.akeneo_pim.brand
s.product.price < b.akeneo_pim.price_list s.ref.currency
s.product.app_session < b.app_telemetry.sessions s.customer.identity_graph
s.product.feature_usage < b.app_telemetry.feature_usage b.app_telemetry.sessions
s.product.crash_report < b.app_telemetry.crash_reports b.app_telemetry.sessions

s.supply_chain.purchase_order < b.sap_mm.purchase_order s.ref.currency
s.supply_chain.purchase_order_line < b.sap_mm.purchase_order_line b.sap_mm.material s.ref.unit_of_measure
s.supply_chain.goods_receipt < b.sap_mm.goods_receipt b.sap_mm.purchase_order_line
s.supply_chain.supplier < b.sap_mm.vendor b.procurement_sharepoint.supplier_scorecard s.ref.country
s.supply_chain.site < b.sap_mm.plant s.ref.country
s.supply_chain.stock_level < b.sap_mm.stock_level s.ref.unit_of_measure
s.supply_chain.shipment < b.manhattan_wms.shipment b.carrier_api.tracking_event
s.supply_chain.shipment_line < b.manhattan_wms.shipment_line s.ref.unit_of_measure
s.supply_chain.pick_task < b.manhattan_wms.pick_task b.manhattan_wms.bin_location
s.supply_chain.freight_cost < b.carrier_api.freight_invoice s.ref.currency

s.marketing.campaign < b.google_ads.campaign b.meta_ads.campaign b.salesforce.campaign_member
s.marketing.ad_group < b.google_ads.ad_group b.meta_ads.ad_set
s.marketing.ad_spend < b.google_ads.ad_performance b.meta_ads.ad_insights s.ref.currency
s.marketing.keyword < b.google_ads.keyword_performance
s.marketing.email_send < b.hubspot.email_send
s.marketing.email_engagement < b.hubspot.email_event b.hubspot.email_send
s.marketing.form_submission < b.hubspot.form_submission s.customer.identity_graph
s.marketing.web_session < b.google_analytics.sessions b.segment.page_views
s.marketing.conversion < b.google_analytics.conversions s.marketing.web_session

g.shared.dim_date < s.ref.calendar
g.shared.dim_geography < s.ref.country s.supply_chain.site
g.shared.dim_currency < s.ref.currency s.ref.exchange_rate
g.shared.dim_customer < s.customer.customer s.customer.identity_graph s.customer.loyalty_member s.sales.account g.shared.dim_geography
g.shared.dim_product < s.product.product s.product.category s.product.brand s.product.price
g.shared.dim_supplier < s.supply_chain.supplier g.shared.dim_geography
g.shared.dim_site < s.supply_chain.site g.shared.dim_geography
g.shared.dim_campaign < s.marketing.campaign s.marketing.ad_group
g.shared.dim_cost_centre < s.finance.cost_centre
g.shared.dim_gl_account < s.finance.account_hierarchy
g.shared.dim_sales_rep < s.sales.sales_rep g.shared.dim_geography

g.sales.fct_order < s.sales.order_deduplicated g.shared.dim_customer g.shared.dim_currency
g.sales.fct_order_line < s.sales.order_line s.sales.order_deduplicated g.shared.dim_product g.shared.dim_customer
g.sales.fct_refund < s.sales.refund g.sales.fct_order g.shared.dim_customer
g.sales.fct_opportunity < s.sales.opportunity s.sales.opportunity_line g.shared.dim_customer g.shared.dim_sales_rep g.shared.dim_currency
g.sales.fct_lead_conversion < s.sales.lead s.sales.opportunity s.sales.contact g.shared.dim_campaign g.shared.dim_sales_rep
g.sales.agg_daily_sales < g.sales.fct_order_line g.sales.fct_refund g.shared.dim_product g.shared.dim_date
g.sales.agg_sales_rep_quota_attainment < g.sales.fct_opportunity s.finance.budget g.shared.dim_sales_rep g.shared.dim_date

g.finance.fct_journal_entry < s.finance.journal_entry g.shared.dim_gl_account g.shared.dim_cost_centre g.shared.dim_currency
g.finance.fct_payment < s.finance.payment s.finance.dispute g.shared.dim_customer g.shared.dim_currency
g.finance.fct_payout < s.finance.payout g.shared.dim_currency
g.finance.fct_receivable < s.finance.receivable g.shared.dim_customer g.shared.dim_currency
g.finance.fct_payable < s.finance.payable g.shared.dim_supplier g.shared.dim_currency
g.finance.fct_budget_vs_actual < s.finance.budget s.finance.forecast g.finance.fct_journal_entry g.shared.dim_cost_centre
g.finance.fct_consolidated_intercompany_elimination_adjustments_monthly_snapshot < g.finance.fct_journal_entry g.finance.fct_payable g.finance.fct_receivable g.shared.dim_gl_account
g.finance.agg_revenue_recognition < g.sales.fct_order_line g.sales.fct_refund g.finance.fct_payment g.finance.fct_journal_entry g.shared.dim_date
g.finance.agg_profit_and_loss < g.finance.fct_journal_entry g.finance.agg_revenue_recognition g.shared.dim_gl_account g.shared.dim_cost_centre g.shared.dim_date

g.customer.fct_support_ticket < s.customer.support_ticket s.customer.ticket_comment s.customer.satisfaction g.shared.dim_customer
g.customer.fct_nps < s.customer.nps_response g.shared.dim_customer
g.customer.fct_points_movement < s.customer.points_movement g.shared.dim_customer
g.customer.fct_web_event < s.customer.web_event g.shared.dim_customer
g.customer.customer_360 < g.shared.dim_customer g.sales.fct_order g.customer.fct_support_ticket g.customer.fct_nps g.customer.fct_points_movement g.customer.fct_web_event g.marketing.fct_email_engagement
g.customer.agg_customer_lifetime_value < g.customer.customer_360 g.sales.fct_order_line g.sales.fct_refund g.shared.dim_date
g.customer.agg_cohort_retention < g.sales.fct_order g.shared.dim_customer g.shared.dim_date

g.product.fct_app_session < s.product.app_session s.product.crash_report g.shared.dim_customer
g.product.fct_feature_usage < s.product.feature_usage g.product.fct_app_session
g.product.fct_price_change < s.product.price g.shared.dim_product g.shared.dim_currency
g.product.agg_product_performance < g.sales.fct_order_line g.sales.fct_refund g.shared.dim_product g.product.fct_price_change g.shared.dim_date

g.supply_chain.fct_purchase_order < s.supply_chain.purchase_order s.supply_chain.purchase_order_line g.shared.dim_supplier g.shared.dim_product
g.supply_chain.fct_goods_receipt < s.supply_chain.goods_receipt g.supply_chain.fct_purchase_order g.shared.dim_site
g.supply_chain.fct_stock_level < s.supply_chain.stock_level g.shared.dim_product g.shared.dim_site
g.supply_chain.fct_shipment < s.supply_chain.shipment s.supply_chain.shipment_line g.sales.fct_order g.shared.dim_site
g.supply_chain.fct_pick_task < s.supply_chain.pick_task g.shared.dim_site
g.supply_chain.fct_freight_cost < s.supply_chain.freight_cost g.supply_chain.fct_shipment g.shared.dim_currency
g.supply_chain.agg_supplier_performance < g.supply_chain.fct_goods_receipt g.supply_chain.fct_purchase_order g.shared.dim_supplier g.shared.dim_date
g.supply_chain.agg_on_time_in_full < g.supply_chain.fct_shipment g.sales.fct_order_line g.shared.dim_date
g.supply_chain.agg_inventory_turnover < g.supply_chain.fct_stock_level g.sales.fct_order_line g.shared.dim_product g.shared.dim_date

g.marketing.fct_ad_spend < s.marketing.ad_spend s.marketing.keyword g.shared.dim_campaign g.shared.dim_currency
g.marketing.fct_email_engagement < s.marketing.email_send s.marketing.email_engagement g.shared.dim_customer g.shared.dim_campaign
g.marketing.fct_web_session < s.marketing.web_session g.shared.dim_customer g.shared.dim_geography
g.marketing.fct_conversion < s.marketing.conversion s.marketing.form_submission g.marketing.fct_web_session g.shared.dim_campaign
g.marketing.agg_multi_touch_attribution_by_channel_campaign_and_customer_segment < g.marketing.fct_conversion g.marketing.fct_ad_spend g.marketing.fct_email_engagement g.sales.fct_order g.sales.fct_lead_conversion g.shared.dim_date
g.marketing.agg_campaign_roi < g.marketing.agg_multi_touch_attribution_by_channel_campaign_and_customer_segment g.marketing.fct_ad_spend g.finance.agg_revenue_recognition g.shared.dim_date

g.sales.mart_basket_analysis < g.sales.fct_order g.sales.fct_order_line g.shared.dim_product g.shared.dim_customer g.shared.dim_date f.product.recommendations
g.sales.mart_channel_performance < g.sales.fct_order g.sales.fct_opportunity g.marketing.fct_web_session g.shared.dim_customer g.shared.dim_campaign g.shared.dim_geography g.shared.dim_date
g.sales.mart_pipeline_coverage < g.sales.fct_opportunity g.sales.fct_lead_conversion g.sales.agg_sales_rep_quota_attainment s.finance.forecast g.shared.dim_sales_rep g.shared.dim_date
g.finance.mart_gross_margin < g.sales.fct_order_line g.sales.fct_refund g.supply_chain.fct_purchase_order g.supply_chain.fct_freight_cost g.shared.dim_product g.shared.dim_currency g.shared.dim_date
g.finance.mart_working_capital < g.finance.fct_receivable g.finance.fct_payable g.supply_chain.fct_stock_level g.finance.fct_payout g.shared.dim_currency g.shared.dim_date
g.finance.mart_cash_flow_forecast < g.finance.fct_payment g.finance.fct_payout g.finance.fct_receivable g.finance.fct_payable s.finance.forecast g.shared.dim_date
g.finance.mart_marketing_spend_control < g.finance.fct_budget_vs_actual g.marketing.fct_ad_spend g.shared.dim_cost_centre g.shared.dim_campaign g.shared.dim_date
g.customer.mart_service_cost < g.customer.fct_support_ticket g.sales.fct_refund g.finance.fct_journal_entry g.shared.dim_customer g.shared.dim_cost_centre g.shared.dim_date
g.customer.mart_delivery_experience < g.supply_chain.fct_shipment g.customer.fct_support_ticket g.customer.fct_nps g.shared.dim_customer g.shared.dim_site g.shared.dim_date
g.customer.mart_loyalty_economics < g.customer.fct_points_movement g.sales.fct_order g.customer.agg_customer_lifetime_value g.finance.agg_revenue_recognition g.shared.dim_customer g.shared.dim_date
g.product.mart_range_review < g.product.agg_product_performance g.supply_chain.agg_inventory_turnover g.finance.mart_gross_margin g.shared.dim_product g.shared.dim_supplier g.shared.dim_date
g.product.mart_digital_adoption < g.product.fct_app_session g.product.fct_feature_usage g.customer.fct_web_event g.sales.fct_order g.shared.dim_customer g.shared.dim_date
g.supply_chain.mart_stock_risk < g.supply_chain.fct_stock_level f.supply_chain.demand_forecast f.supply_chain.late_delivery_risk g.supply_chain.fct_purchase_order g.shared.dim_product g.shared.dim_site g.shared.dim_date
g.supply_chain.mart_landed_cost < g.supply_chain.fct_goods_receipt g.supply_chain.fct_freight_cost g.finance.fct_payable g.shared.dim_supplier g.shared.dim_currency g.shared.dim_date
g.supply_chain.mart_warehouse_productivity < g.supply_chain.fct_pick_task g.supply_chain.fct_shipment g.supply_chain.fct_goods_receipt g.shared.dim_site g.shared.dim_date
g.marketing.mart_customer_acquisition_cost < g.marketing.fct_ad_spend g.marketing.fct_conversion g.customer.agg_customer_lifetime_value g.shared.dim_campaign g.shared.dim_customer g.shared.dim_date
d.finance.gross_margin_bridge.pbix < m.finance g.finance.mart_gross_margin g.shared.dim_product
d.finance.working_capital.pbix < m.finance g.finance.mart_working_capital g.finance.mart_cash_flow_forecast
d.product.range_review.pbix < m.product m.supply_chain g.product.mart_range_review
d.supply_chain.stock_risk.pbix < m.supply_chain g.supply_chain.mart_stock_risk g.supply_chain.mart_landed_cost g.supply_chain.mart_warehouse_productivity
d.marketing.acquisition_cost.pbix < m.marketing m.customer g.marketing.mart_customer_acquisition_cost g.finance.mart_marketing_spend_control

m.sales < g.sales.fct_order g.sales.fct_order_line g.sales.fct_refund g.sales.fct_opportunity g.sales.agg_daily_sales g.sales.agg_sales_rep_quota_attainment g.shared.dim_customer g.shared.dim_product g.shared.dim_sales_rep g.shared.dim_date
m.finance < g.finance.fct_journal_entry g.finance.fct_payment g.finance.fct_payout g.finance.fct_budget_vs_actual g.finance.agg_profit_and_loss g.finance.agg_revenue_recognition g.finance.fct_consolidated_intercompany_elimination_adjustments_monthly_snapshot g.shared.dim_gl_account g.shared.dim_cost_centre g.shared.dim_date
m.customer < g.customer.customer_360 g.customer.agg_customer_lifetime_value g.customer.agg_cohort_retention g.customer.fct_support_ticket g.customer.fct_nps g.shared.dim_customer g.shared.dim_geography g.shared.dim_date
m.product < g.product.agg_product_performance g.product.fct_app_session g.product.fct_feature_usage g.product.fct_price_change g.shared.dim_product g.shared.dim_date
m.supply_chain < g.supply_chain.fct_purchase_order g.supply_chain.fct_stock_level g.supply_chain.fct_shipment g.supply_chain.fct_pick_task g.supply_chain.fct_freight_cost g.supply_chain.agg_supplier_performance g.supply_chain.agg_on_time_in_full g.supply_chain.agg_inventory_turnover g.shared.dim_supplier g.shared.dim_site g.shared.dim_product g.shared.dim_date
m.marketing < g.marketing.fct_ad_spend g.marketing.fct_web_session g.marketing.fct_conversion g.marketing.agg_campaign_roi g.marketing.agg_multi_touch_attribution_by_channel_campaign_and_customer_segment g.shared.dim_campaign g.shared.dim_date
m.executive < m.sales m.finance m.customer m.supply_chain m.marketing g.shared.dim_date

d.executive.company_scorecard.pbix < m.executive
d.executive.board_pack.pbix < m.executive m.finance
d.executive.weekly_trading.pbix < m.executive m.sales g.sales.agg_daily_sales
d.sales.pipeline_review.pbix < m.sales
d.sales.regional_performance.pbix < m.sales g.shared.dim_geography
d.sales.rep_leaderboard.pbix < m.sales
d.sales.refunds_monitor.pbix < m.sales
d.finance.profit_and_loss.pbix < m.finance
d.finance.budget_vs_actual.pbix < m.finance
d.finance.cash_position.pbix < m.finance g.finance.fct_receivable g.finance.fct_payable
d.finance.month_end_close.xlsx < g.finance.fct_journal_entry g.finance.fct_consolidated_intercompany_elimination_adjustments_monthly_snapshot
d.finance.audit_extract.csv < b.sap_fi.general_ledger g.finance.fct_journal_entry
d.customer.customer_health.pbix < m.customer f.customer.churn_score
d.customer.support_operations.pbix < m.customer
d.customer.nps_tracker.pbix < m.customer
d.customer.retention_cohorts.pbix < m.customer
d.product.catalogue_performance.pbix < m.product
d.product.app_engagement.pbix < m.product
d.product.pricing_review.pbix < m.product f.product.price_elasticity
d.supply_chain.inventory_health.pbix < m.supply_chain f.supply_chain.demand_forecast
d.supply_chain.supplier_scorecard.pbix < m.supply_chain
d.supply_chain.on_time_in_full.pbix < m.supply_chain
d.supply_chain.warehouse_throughput.pbix < m.supply_chain
d.supply_chain.freight_spend.pbix < m.supply_chain m.finance
d.marketing.campaign_performance.pbix < m.marketing
d.marketing.channel_attribution.pbix < m.marketing
d.marketing.email_engagement.pbix < m.marketing g.marketing.fct_email_engagement
d.marketing.web_funnel.pbix < m.marketing

f.customer.features < g.customer.customer_360 g.customer.agg_customer_lifetime_value g.customer.fct_web_event g.product.fct_feature_usage
f.customer.churn_score < f.customer.features g.customer.agg_cohort_retention
f.customer.segment_assignment < f.customer.features
f.customer.next_best_offer < f.customer.features f.product.features g.marketing.fct_conversion
f.product.features < g.product.agg_product_performance g.shared.dim_product s.customer.web_event
f.product.price_elasticity < f.product.features g.product.fct_price_change
f.product.recommendations < f.product.features f.customer.features
f.supply_chain.features < g.supply_chain.fct_stock_level g.sales.agg_daily_sales g.shared.dim_date
f.supply_chain.demand_forecast < f.supply_chain.features f.product.features
f.supply_chain.late_delivery_risk < g.supply_chain.agg_on_time_in_full g.supply_chain.agg_supplier_performance
f.finance.payment_fraud_score < g.finance.fct_payment g.customer.customer_360 s.finance.dispute
f.marketing.lead_score < g.sales.fct_lead_conversion g.marketing.fct_web_session g.marketing.fct_email_engagement

x.salesforce.churn_risk < f.customer.churn_score
x.salesforce.lead_score < f.marketing.lead_score
x.hubspot.audience_segments < f.customer.segment_assignment g.shared.dim_customer
x.google_ads.customer_match < f.customer.segment_assignment g.customer.agg_customer_lifetime_value
x.shopify.product_recommendations < f.product.recommendations
x.shopify.personalised_offers < f.customer.next_best_offer
x.sap_mm.replenishment_proposal < f.supply_chain.demand_forecast g.supply_chain.fct_stock_level
x.stripe.fraud_block_list < f.finance.payment_fraud_score
x.supplier_portal.scorecard.csv < g.supply_chain.agg_supplier_performance f.supply_chain.late_delivery_risk
`,
}

const HR: IslandCatalogue = {
  name: 'hr and payroll',
  sources: {
    workday: 'worker position organisation compensation absence job_profile performance_review',
    adp: 'payroll_run payslip deduction?',
    greenhouse: 'candidate application interview offer',
    hr_sharepoint: 'training_records.xlsx',
  },
  lineage: `
s.hr.employee < b.workday.worker b.workday.position
s.hr.position < b.workday.position b.workday.job_profile
s.hr.organisation < b.workday.organisation
s.hr.compensation < b.workday.compensation b.workday.worker
s.hr.absence < b.workday.absence
s.hr.performance_review < b.workday.performance_review
s.hr.payslip < b.adp.payslip b.adp.payroll_run b.adp.deduction
s.hr.candidate < b.greenhouse.candidate
s.hr.application < b.greenhouse.application b.greenhouse.candidate
s.hr.interview < b.greenhouse.interview b.greenhouse.application
s.hr.offer < b.greenhouse.offer b.greenhouse.application
s.hr.training < b.hr_sharepoint.training_records s.hr.employee
g.hr.dim_employee < s.hr.employee s.hr.position s.hr.organisation
g.hr.dim_organisation < s.hr.organisation
g.hr.fct_headcount < g.hr.dim_employee g.hr.dim_organisation
g.hr.fct_absence < s.hr.absence g.hr.dim_employee
g.hr.fct_payroll < s.hr.payslip s.hr.compensation g.hr.dim_employee
g.hr.fct_recruitment < s.hr.application s.hr.interview s.hr.offer s.hr.candidate g.hr.dim_organisation
g.hr.fct_training < s.hr.training g.hr.dim_employee
g.hr.fct_performance < s.hr.performance_review g.hr.dim_employee
g.hr.agg_attrition < g.hr.fct_headcount g.hr.fct_absence g.hr.fct_performance
g.hr.agg_gender_pay_gap < g.hr.fct_payroll g.hr.dim_employee
m.hr < g.hr.dim_employee g.hr.dim_organisation g.hr.fct_headcount g.hr.fct_absence g.hr.fct_payroll g.hr.fct_recruitment g.hr.fct_training g.hr.agg_attrition g.hr.agg_gender_pay_gap
f.hr.attrition_risk < g.hr.agg_attrition g.hr.fct_training g.hr.dim_employee
d.hr.workforce_overview.pbix < m.hr f.hr.attrition_risk
d.hr.recruitment_funnel.pbix < m.hr
d.hr.payroll_reconciliation.xlsx < g.hr.fct_payroll b.adp.payroll_run
d.hr.absence_monitor.pbix < m.hr
d.hr.gender_pay_gap_report.pbix < m.hr g.hr.agg_gender_pay_gap
d.hr.training_compliance.pbix < m.hr
`,
}

const IOT: IslandCatalogue = {
  name: 'iot and facilities',
  sources: {
    iot_hub:
      'device_registry temperature_reading vibration_reading humidity_reading gateway_heartbeat?',
    building_management: 'hvac_status energy_meter occupancy_sensor',
    maximo: 'asset work_order',
    facilities_files: 'floor_plan.json',
  },
  lineage: `
s.iot.device < b.iot_hub.device_registry b.maximo.asset
s.iot.temperature < b.iot_hub.temperature_reading s.iot.device
s.iot.vibration < b.iot_hub.vibration_reading s.iot.device
s.iot.humidity < b.iot_hub.humidity_reading s.iot.device
s.iot.gateway_status < b.iot_hub.gateway_heartbeat
s.iot.hvac_status < b.building_management.hvac_status s.iot.zone
s.iot.energy_usage < b.building_management.energy_meter s.iot.zone
s.iot.occupancy < b.building_management.occupancy_sensor s.iot.zone
s.iot.zone < b.facilities_files.floor_plan
s.iot.work_order < b.maximo.work_order b.maximo.asset
g.iot.dim_device < s.iot.device s.iot.zone
g.iot.fct_sensor_reading_hourly < s.iot.temperature s.iot.vibration s.iot.humidity g.iot.dim_device
g.iot.fct_device_uptime < s.iot.gateway_status g.iot.dim_device
g.iot.fct_energy_usage < s.iot.energy_usage s.iot.hvac_status s.iot.occupancy
g.iot.fct_maintenance < s.iot.work_order g.iot.dim_device
f.iot.predictive_maintenance_features < g.iot.fct_sensor_reading_hourly g.iot.fct_maintenance g.iot.fct_device_uptime
f.iot.failure_risk < f.iot.predictive_maintenance_features
m.facilities < g.iot.dim_device g.iot.fct_sensor_reading_hourly g.iot.fct_device_uptime g.iot.fct_energy_usage g.iot.fct_maintenance
d.facilities.energy_consumption.pbix < m.facilities
d.facilities.cold_chain_compliance.pbix < m.facilities s.iot.temperature
d.facilities.maintenance_planner.pbix < m.facilities f.iot.failure_risk
x.maximo.predicted_work_orders < f.iot.failure_risk
g.iot.agg_zone_comfort < g.iot.fct_sensor_reading_hourly s.iot.occupancy
`,
}

const LEGACY: IslandCatalogue = {
  name: 'legacy warehouse',
  sources: {},
  lineage: `
l.stg.STG_CUST_MASTER < r.as400.CUSTMAS
l.stg.STG_ORD_HDR < r.as400.ORDHDR
l.stg.STG_ORD_DTL < r.as400.ORDDTL
l.stg.STG_ITEM < r.as400.ITEMMAS
l.stg.STG_INVOICE < r.as400.INVHDR
l.stg.STG_REGION < r.legacy_share.region_mapping.xls
l.dbo.DimCustomer < l.stg.STG_CUST_MASTER l.stg.STG_REGION
l.dbo.DimItem < l.stg.STG_ITEM
l.dbo.DimPeriod <
l.dbo.FactOrders < l.stg.STG_ORD_HDR l.stg.STG_ORD_DTL l.dbo.DimCustomer l.dbo.DimItem l.dbo.DimPeriod
l.dbo.FactInvoices < l.stg.STG_INVOICE l.dbo.DimCustomer l.dbo.DimPeriod
l.dbo.vw_OrdersWithInvoices < l.dbo.FactOrders l.dbo.FactInvoices
l.dbo.vw_CustomerRanking < l.dbo.FactOrders l.dbo.DimCustomer
l.dbo.usp_MonthlyRollup < l.dbo.FactOrders l.dbo.FactInvoices l.dbo.DimPeriod
l.dbo.tmp_rollup_fix_DO_NOT_DELETE < l.dbo.usp_MonthlyRollup
l.dbo.MonthlySales < l.dbo.usp_MonthlyRollup l.dbo.tmp_rollup_fix_DO_NOT_DELETE
l.reports.Monthly Sales Pack (final v3).xlsx < l.dbo.MonthlySales l.dbo.vw_CustomerRanking
l.reports.Customer Ranking.xlsx < l.dbo.vw_CustomerRanking
l.reports.Order to Invoice Lag.xls < l.dbo.vw_OrdersWithInvoices
l.reports.Regional Summary.xls < l.dbo.MonthlySales l.stg.STG_REGION
l.reports.Item Movement.xls < l.dbo.FactOrders l.dbo.DimItem
l.reports.Aged Debt.xls < l.dbo.FactInvoices l.dbo.DimCustomer
l.reports.Finance Extract.csv < l.dbo.vw_OrdersWithInvoices l.dbo.MonthlySales
l.reports.Sales Bonus Calculator.xlsm < l.dbo.MonthlySales
`,
}

/** Small Islands: pipelines nobody joined up, and entities on their own. */
const STRAYS: IslandCatalogue[] = [
  `
a.store_ops.footfall_raw.csv <
a.store_ops.store_list.xlsx <
a.store_ops.footfall_clean < a.store_ops.footfall_raw.csv a.store_ops.store_list.xlsx
a.store_ops.footfall_weekly < a.store_ops.footfall_clean
a.store_ops.footfall_vs_rota.xlsx < a.store_ops.footfall_weekly a.store_ops.store_list.xlsx
a.store_ops.footfall_dashboard.pbix < a.store_ops.footfall_weekly`,
  `
a.sustainability.supplier_emissions.xlsx <
a.sustainability.emission_factors.json <
a.sustainability.scope3_estimate.ipynb < a.sustainability.supplier_emissions.xlsx a.sustainability.emission_factors.json
a.sustainability.scope3_summary < a.sustainability.scope3_estimate.ipynb
a.sustainability.annual_report.pbix < a.sustainability.scope3_summary`,
  `
a.legal.contract_register.xlsx <
a.legal.contracts_parsed < a.legal.contract_register.xlsx
a.legal.renewals_due < a.legal.contracts_parsed
a.legal.renewals_reminder.py < a.legal.renewals_due`,
  `
a.sandbox.weather_history.parquet <
a.sandbox.weather_sales_correlation.ipynb < a.sandbox.weather_history.parquet
a.sandbox.weather_findings.csv < a.sandbox.weather_sales_correlation.ipynb`,
  `
a.it.licence_usage.csv <
a.it.licence_report.xlsx < a.it.licence_usage.csv`,
  'a.sandbox.test_table <',
  'a.sandbox.jk_backup_20240311 <',
  'a.finance.old_cost_centre_mapping.xlsx <',
  'a.marketing.brand_guidelines_assets.json <',
  'a.platform.pipeline_run_log <',
].map((lineage, i) => ({ name: `stray ${i + 1}`, sources: {}, lineage }))

export const ISLANDS: readonly IslandCatalogue[] = [CORE, HR, IOT, LEGACY, ...STRAYS]
