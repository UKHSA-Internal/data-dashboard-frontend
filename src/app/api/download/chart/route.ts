import { NextRequest, NextResponse } from 'next/server'

import { getPage, PageResponse } from '@/api/requests/cms/getPage'
import { PageType } from '@/api/requests/cms/getPages'
import { getDownloads, requestSchema } from '@/api/requests/downloads/getDownloads'
import { findDataFilterById, findStaticChartPlotById, resolveGlobalFilters } from '@/app/utils/cms/download-resolvers'
import { serializeJsonDownload } from '@/app/utils/download.utils'
import { getMinMaxFullDate } from '@/app/utils/time-period.utils'
import { logger } from '@/lib/logger'

export async function POST(req: NextRequest) {
  const url = new URL(req.headers.get('origin') || '')
  url.pathname = '/error'

  const authToken = req.headers.get('X-UHD-AUTH')
  const body = await req.formData()

  const pageId = Number(body.get('page_id'))
  const chartIds = body.getAll('chart_ids').filter((value): value is string => typeof value === 'string')
  const geographyTypeOverride = body.get('geography_type')
  const geographyOverride = body.get('geography')
  const geographyType =
    typeof geographyTypeOverride === 'string' && geographyTypeOverride ? geographyTypeOverride : null
  const geography = typeof geographyOverride === 'string' && geographyOverride ? geographyOverride : null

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
  const globalFilters = resolveGlobalFilters(pageBody)

  const plots: Array<Record<string, unknown>> = []
  let resolvedXAxis: string | null = null

  for (const chartId of chartIds) {
    const staticMatch = findStaticChartPlotById(pageBody, chartId)

    if (staticMatch) {
      // CMS uses an empty string to represent "no x-axis"; normalise to null for the downloads schema
      resolvedXAxis = resolvedXAxis || staticMatch.xAxis || null
      plots.push({
        ...staticMatch.plot,
        geography_type: geographyType ?? staticMatch.plot.geography_type,
        geography: geography ?? staticMatch.plot.geography,
      })
      continue
    }

    const dataFilter = findDataFilterById(globalFilters?.dataFilters?.data_filters, chartId)

    if (!dataFilter) {
      logger.error(`Download Chart could not resolve chart id ${chartId} on page ${pageId}`)
      return NextResponse.redirect(url, 301)
    }

    if (!geographyType || !geography) {
      logger.error(`Download Chart missing geography selection for chart id ${chartId} on page ${pageId}`)
      return NextResponse.redirect(url, 301)
    }

    const { date_from, date_to } = getMinMaxFullDate(globalFilters?.timePeriods ?? [])
    const { theme, sub_theme, topic, metric, stratum, age, sex } = dataFilter.value.parameters

    plots.push({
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
    })
  }

  const confidenceIntervalsValue = body.get('confidence_intervals')
  const confidenceIntervals = confidenceIntervalsValue === 'true'

  const params = requestSchema.safeParse({
    is_public: body.get('is_public') === 'true',
    file_format: body.get('file_format'),
    x_axis: body.get('x_axis') || resolvedXAxis || null,
    confidence_intervals: confidenceIntervals,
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
