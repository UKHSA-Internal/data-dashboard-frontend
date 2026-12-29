import { NextRequest, NextResponse } from 'next/server'

import { getPage, PageResponse } from '@/api/requests/cms/getPage'
import { PageType } from '@/api/requests/cms/getPages'
import { getSubplotDownloads, requestSchema } from '@/api/requests/downloads/subplot/getSubplotDownloads'
import { getGeographies } from '@/api/requests/geographies/getGeographies'
import { findDataFilterById, findTimePeriodById, resolveGlobalFilters } from '@/app/utils/cms/download-resolvers'
import { serializeJsonDownload } from '@/app/utils/download.utils'
import { flattenGeographyObject, getGeographyColourSelection } from '@/app/utils/geography.utils'
import { logger } from '@/lib/logger'

export async function POST(req: NextRequest) {
  const url = new URL(req.headers.get('origin') || '')
  url.pathname = '/error'

  const authToken = req.headers.get('X-UHD-AUTH')

  const body = await req.formData()

  const isPublic = body.get('is_public') === 'true'
  const pageId = Number(body.get('page_id'))
  const dataFilterIds = body.getAll('data_filter_ids').filter((value): value is string => typeof value === 'string')
  const geographyType = body.get('geography_type')
  const geography = body.get('geography')
  const timePeriodId = body.get('time_period_id')

  if (
    !pageId ||
    dataFilterIds.length === 0 ||
    typeof geographyType !== 'string' ||
    !geographyType ||
    typeof geography !== 'string' ||
    !geography ||
    typeof timePeriodId !== 'string' ||
    !timePeriodId
  ) {
    logger.error('Download Subplot request missing required fields')
    return NextResponse.redirect(url, 301)
  }

  const page = await getPage<PageType.Topic>(pageId)

  if (!page.success) {
    logger.error(`Download Subplot could not resolve page ${pageId}: ${page.error}`)
    return NextResponse.redirect(url, 301)
  }

  const globalFilters = resolveGlobalFilters((page.data as PageResponse<PageType.Topic>).body)

  const matchedFilters = dataFilterIds.map((id) => findDataFilterById(globalFilters?.dataFilters?.data_filters, id))

  if (matchedFilters.some((filter) => !filter)) {
    logger.error(`Download Subplot could not resolve all data_filter_ids on page ${pageId}`)
    return NextResponse.redirect(url, 301)
  }

  const timePeriod = findTimePeriodById(globalFilters?.timePeriods, timePeriodId)

  if (!timePeriod) {
    logger.error(`Download Subplot could not resolve time_period_id ${timePeriodId} on page ${pageId}`)
    return NextResponse.redirect(url, 301)
  }

  const resolvedFilters = matchedFilters.filter((filter): filter is NonNullable<typeof filter> => Boolean(filter))

  const theme = resolvedFilters[0].value.parameters.theme.value
  const sub_theme = resolvedFilters[0].value.parameters.sub_theme.value

  const geographiesResult = await getGeographies({ geography_type: geographyType }, isPublic)

  if (!geographiesResult.success) {
    logger.error(`Download Subplot could not resolve geographies for type ${geographyType}`)
    return NextResponse.redirect(url, 301)
  }

  const geographyEntry = geographiesResult.data.find((entry) => entry.geography_type === geographyType)
  const matchedGeography = geographyEntry?.geographies.find((candidate) => candidate.name === geography)

  if (!matchedGeography) {
    logger.error(`Download Subplot could not resolve geography ${geography} (${geographyType}) on page ${pageId}`)
    return NextResponse.redirect(url, 301)
  }

  const geographyRelations = flattenGeographyObject(matchedGeography)
  const geographyFilters = globalFilters?.geographyFilters ?? { geography_types: [] }

  let metricValueRanges: Array<{ start: string; end: string }> = []
  const metricValueRangesValue = body.get('metric_value_ranges')
  if (typeof metricValueRangesValue === 'string' && metricValueRangesValue) {
    try {
      metricValueRanges = JSON.parse(metricValueRangesValue)
    } catch (error) {
      logger.error(`Download Subplot failed to parse metric_value_ranges: ${error}`)
      return NextResponse.redirect(url, 301)
    }
  }

  const params = requestSchema.safeParse({
    is_public: isPublic,
    file_format: body.get('file_format') || 'csv',
    target_threshold: body.get('target_threshold'),
    target_threshold_label: body.get('target_threshold_label'),
    chart_parameters: {
      x_axis: 'geography',
      y_axis: 'metric',
      theme,
      sub_theme,
      date_from: timePeriod.value.date_from,
      date_to: timePeriod.value.date_to,
      metric_value_ranges: metricValueRanges,
    },
    subplots: resolvedFilters.map((filter) => ({
      subplot_title: filter.value.label,
      subplot_parameters: {
        topic: filter.value.parameters.topic.value,
        metric: filter.value.parameters.metric.value,
        stratum: filter.value.parameters.stratum.value,
      },
      plots: geographyRelations.map((relation) => ({
        label: relation.name,
        geography_type: relation.geography_type,
        geography: relation.name,
        line_colour: getGeographyColourSelection(relation.geography_type, geographyFilters),
      })),
    })),
  })

  if (!params.success) {
    logger.error(`Download Subplot Schema parse error: ${params.error}`)
    return NextResponse.redirect(url, 301)
  }

  const {
    data: { is_public, file_format, target_threshold, target_threshold_label, chart_parameters, subplots },
  } = params

  const response = await getSubplotDownloads(
    is_public,
    file_format,
    target_threshold,
    target_threshold_label,
    chart_parameters,
    subplots,
    authToken
  )

  if (!response) {
    logger.error(`Error while downloading subplot download response: ${response}`)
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
    return new NextResponse(serializeJsonDownload(response), {
      headers: {
        'content-type': 'text/json',
        'content-disposition': 'attachment; filename=ukhsa-chart.download.json',
      },
    })
  }

  return NextResponse.redirect(url, 301)
}
