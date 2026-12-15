import { Body, CardTypes } from '@/api/models/cms/Page/Body'
import { DataFilter, TimePeriod } from '@/api/models/cms/Page/GlobalFilter'
import { extractDataFromGlobalFilter } from '@/app/utils/global-filter-content-parser'

type ChartRowCardContent = Extract<CardTypes, { type: 'chart_row_card' }>
type ChartRowColumn = ChartRowCardContent['value']['columns'][number]
type DualCategoryColumn = Extract<ChartRowColumn, { type: 'dual_category_chart_card' }>

/**
 * Finds every `chart_row_card` column across all sections of a CMS page body.
 * `chart_row_card` content is not restricted to a particular page type, so every
 * section/content entry must be searched.
 */
const findChartRowColumns = (body: Body): ChartRowColumn[] => {
  const columns: ChartRowColumn[] = []

  for (const section of body) {
    for (const content of section.value.content) {
      if (content.type === 'chart_row_card') {
        columns.push(...content.value.columns)
      }
    }
  }

  return columns
}

/**
 * Resolves a single-category chart plot by its stable CMS block id. Used to
 * authoritatively resolve permission-sensitive fields (theme/sub_theme/topic/metric/
 * stratum/age/sex) for the static chart-card download flow, instead of trusting
 * client-submitted values.
 */
export const findStaticChartPlotById = (body: Body, chartId: string) => {
  for (const column of findChartRowColumns(body)) {
    if (column.type === 'dual_category_chart_card') continue

    const plot = column.value.chart.find((candidate) => candidate.id === chartId)
    if (plot) {
      return { plot: plot.value, xAxis: column.value.x_axis }
    }
  }

  return undefined
}

/**
 * Resolves a dual-category chart column by its stable CMS block id.
 */
export const findDualCategoryColumnById = (body: Body, chartId: string): DualCategoryColumn['value'] | undefined => {
  for (const column of findChartRowColumns(body)) {
    if (column.type === 'dual_category_chart_card' && column.id === chartId) {
      return column.value
    }
  }

  return undefined
}

/**
 * Finds the `global_filter_card` content block within a page body, if present.
 * This block holds the CMS-defined options (data filters, time periods, geography
 * filters) that back the dynamic filter-driven chart/subplot flows.
 */
const findGlobalFilterCard = (body: Body): CardTypes | undefined => {
  for (const section of body) {
    const found = section.value.content.find((content) => content.type === 'global_filter_card')
    if (found) return found
  }

  return undefined
}

/**
 * Resolves the full set of CMS-defined global filter options for a page, if the
 * page has a `global_filter_card`. Reuses the existing client-side parser so the
 * server-side resolution logic stays in sync with how the filter UI itself reads
 * this content.
 */
export const resolveGlobalFilters = (body: Body) => {
  const globalFilterCard = findGlobalFilterCard(body)
  if (!globalFilterCard) return undefined

  return extractDataFromGlobalFilter(globalFilterCard)
}

export const findDataFilterById = (dataFilters: DataFilter[] | undefined, id: string): DataFilter | undefined =>
  dataFilters?.find((filter) => filter.id === id)

export const findTimePeriodById = (timePeriods: TimePeriod[] | undefined, id: string): TimePeriod | undefined =>
  timePeriods?.find((period) => period.id === id)
