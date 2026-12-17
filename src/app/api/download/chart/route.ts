import { NextRequest, NextResponse } from 'next/server'

import { getPage, PageResponse } from '@/api/requests/cms/getPage'
import { PageType } from '@/api/requests/cms/getPages'
import { getDownloads, requestSchema } from '@/api/requests/downloads/getDownloads'
import { findDataFilterById, findStaticChartPlotById, resolveGlobalFilters } from '@/app/utils/cms/download-resolvers'
import { serializeJsonDownload } from '@/app/utils/download.utils'
import { getMinMaxFullDate } from '@/app/utils/time-period.utils'
import { logger } from '@/lib/logger'

type PageBody = PageResponse<PageType.Topic>['body']
type GlobalFilters = ReturnType<typeof resolveGlobalFilters>

interface PlotContext {
  pageId: number
  pageBody: PageBody
  globalFilters: GlobalFilters
  geographyType: string | null
  geography: string | null
}

interface ResolvedPlot {
  plot: Record<string, unknown>
  xAxis: string | null
}

const getNonEmptyString = (body: FormData, key: string): string | null => {
  const value = body.get(key)
  return typeof value === 'string' && value ? value : null
}

function resolvePlot(chartId: string, ctx: PlotContext): ResolvedPlot | null {
  const { pageId, pageBody, globalFilters, geographyType, geography } = ctx

  const staticMatch = findStaticChartPlotById(pageBody, chartId)
  if (staticMatch) {
    return {
      // CMS uses an empty string to represent "no x-axis"; normalise to null for the downloads schema
      xAxis: staticMatch.xAxis || null,
      plot: {
        ...staticMatch.plot,
        geography_type: geographyType ?? staticMatch.plot.geography_type,
        geography: geography ?? staticMatch.plot.geography,
      },
    }
  }

  const dataFilter = findDataFilterById(globalFilters?.dataFilters?.data_filters, chartId)
  if (!dataFilter) {
    logger.error(`Download Chart could not resolve chart id ${chartId} on page ${pageId}`)
    return null
  }

  if (!geographyType || !geography) {
    logger.error(`Download Chart missing geography selection for chart id ${chartId} on page ${pageId}`)
    return null
  }

  const { date_from, date_to } = getMinMaxFullDate(globalFilters?.timePeriods ?? [])
  const { theme, sub_theme, topic, metric, stratum, age, sex } = dataFilter.value.parameters

  return {
    xAxis: null,
    plot: {
      theme: theme.value,
      sub_theme: sub_theme.value,
      topic: topic.value,
      metric: metric.value,
      stratum: stratum.value,
      age: age.value,
      sex: sex.value,
      geography_type: geographyType,
      geography,
      date_from,
      date_to,
    },
  }
}

export async function POST(req: NextRequest) {
  const url = new URL(req.headers.get('origin') || '')
  url.pathname = '/error'

  const authToken = req.headers.get('X-UHD-AUTH')
  const body = await req.formData()

  const pageId = Number(body.get('page_id'))
  const chartIds = body.getAll('chart_ids').filter((value): value is string => typeof value === 'string')

  if (!pageId || chartIds.length === 0) {
    logger.error('Download Chart request missing page_id or chart_ids')
    return NextResponse.redirect(url, 301)
  }

  const page = await getPage<PageType.Topic>(pageId)

  if (!page.success) {
    logger.error(`Download Chart could not resolve page ${pageId}: ${page.error}`)
    return NextResponse.redirect(url, 301)
  }

  const pageBody = (page.data as PageResponse<PageType.Topic>).body
  const ctx: PlotContext = {
    pageId,
    pageBody,
    globalFilters: resolveGlobalFilters(pageBody),
    geographyType: getNonEmptyString(body, 'geography_type'),
    geography: getNonEmptyString(body, 'geography'),
  }

  const plots: Array<Record<string, unknown>> = []
  let resolvedXAxis: string | null = null

  for (const chartId of chartIds) {
    const resolved = resolvePlot(chartId, ctx)
    if (!resolved) return NextResponse.redirect(url, 301)

    resolvedXAxis = resolvedXAxis || resolved.xAxis
    plots.push(resolved.plot)
  }

  const params = requestSchema.safeParse({
    is_public: body.get('is_public') === 'true',
    file_format: body.get('file_format'),
    x_axis: body.get('x_axis') || resolvedXAxis || null,
    confidence_intervals: body.get('confidence_intervals') === 'true',
    plots,
  })

  if (!params.success) {
    logger.error(`Download Chart Schema parse error: ${params.error}`)
    return NextResponse.redirect(url, 301)
  }

  const response = await getDownloads(params.data, authToken)

  if (!response) {
    logger.error('Proxied request to /api/downloads/v2 failed')
    return NextResponse.redirect(url, 301)
  }

  if (params.data.file_format === 'csv') {
    logger.info('successful csv download')
    return new NextResponse(response, {
      headers: { 'content-type': 'text/csv', 'content-disposition': 'attachment; filename=ukhsa-chart-download.csv' },
    })
  }

  if (params.data.file_format === 'json') {
    logger.info('successful json download')
    return new Response(serializeJsonDownload(response), {
      headers: {
        'content-type': 'text/json',
        'content-disposition': 'attachment; filename=ukhsa-chart-download.json',
      },
    })
  }

  return NextResponse.redirect(url, 301)
}
