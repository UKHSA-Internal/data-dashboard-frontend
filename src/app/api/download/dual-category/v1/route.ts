import { NextRequest, NextResponse } from 'next/server'

import { getPage, PageResponse } from '@/api/requests/cms/getPage'
import { PageType } from '@/api/requests/cms/getPages'
import { dualCategoryRequestSchema, getDownloads } from '@/api/requests/downloads/getDownloads'
import { findDualCategoryColumnById } from '@/app/utils/cms/download-resolvers'
import { serializeJsonDownload } from '@/app/utils/download.utils'
import { logger } from '@/lib/logger'

export async function POST(req: NextRequest) {
  const url = new URL(req.headers.get('origin') || '')
  url.pathname = '/error'

  const authToken = req.headers.get('X-UHD-AUTH')

  const body = await req.formData()

  const pageId = Number(body.get('page_id'))
  const chartId = body.get('chart_id')
  const geographyTypeOverride = body.get('geography_type')
  const geographyOverride = body.get('geography')
  const geographyType =
    typeof geographyTypeOverride === 'string' && geographyTypeOverride ? geographyTypeOverride : null
  const geography = typeof geographyOverride === 'string' && geographyOverride ? geographyOverride : null

  if (!pageId || typeof chartId !== 'string' || !chartId) {
    logger.error('Download Dual Category request missing page_id or chart_id')
    return NextResponse.redirect(url, 301)
  }

  const page = await getPage<PageType.Topic>(pageId)

  if (!page.success) {
    logger.error(`Download Dual Category could not resolve page ${pageId}: ${page.error}`)
    return NextResponse.redirect(url, 301)
  }

  const column = findDualCategoryColumnById((page.data as PageResponse<PageType.Topic>).body, chartId)

  if (!column) {
    logger.error(`Download Dual Category could not resolve chart id ${chartId} on page ${pageId}`)
    return NextResponse.redirect(url, 301)
  }

  const params = dualCategoryRequestSchema.safeParse({
    is_public: body.get('is_public') === 'true',
    file_format: body.get('file_format'),
    x_axis: column.x_axis,
    y_axis: column.y_axis,
    x_axis_title: column.x_axis_title,
    y_axis_title: column.y_axis_title,
    y_axis_minimum_value: column.y_axis_minimum_value,
    y_axis_maximum_value: column.y_axis_maximum_value,
    chart_type: column.chart_type,
    static_fields: {
      ...column.static_fields,
      geography_type: geographyType ?? column.static_fields.geography_type,
      geography: geography ?? column.static_fields.geography,
    },
    primary_field_values: column.primary_field_values,
    secondary_category: column.secondary_category,
    segments: column.segments.map(({ value }) => value),
  })

  if (!params.success) {
    logger.error(`Error while downloading dual category download response: ${params.error}`)
    return NextResponse.redirect(url, 301)
  }

  const response = await getDownloads(params.data, authToken)

  if (!response) {
    logger.error(`Error while downloading dual category download response: ${response}`)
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
        'content-disposition': 'attachment; filename=ukhsa-chart-download.json',
      },
    })
  }

  logger.error(`Error while downloading dual category download response: ${response}`)
  return NextResponse.redirect(url, 301)
}
