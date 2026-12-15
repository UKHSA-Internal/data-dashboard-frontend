import { ChartComponentData, DualCategoryChartCardValue, SingleCategoryChartCardValue } from '@/api/models/cms/Page'
import { getTables } from '@/api/requests/tables/getTables'
import { getAreaSelector } from '@/app/hooks/getAreaSelector'
import { getPathname } from '@/app/hooks/getPathname'
import { isDualCategoryChartCardValue } from '@/app/utils/chart.utils'
import { authEnabled } from '@/config/constants'

import { ChartEmpty } from '../ChartEmpty/ChartEmpty'
import { DownloadForm } from './DownloadForm'

interface DownloadProps {
  readonly data: ChartComponentData
  readonly pageId: number
  readonly chartId: string
  readonly isPublic?: boolean
}

const getDualCategoryDownloadData = (
  data: DualCategoryChartCardValue,
  areaType: string | null,
  areaName: string | null,
  isPublic?: boolean
) => {
  return getTables(
    {
      chart_type: data.chart_type,
      static_fields: {
        ...data.static_fields,
        geography_type: areaType ?? data.static_fields.geography_type,
        geography: areaName ?? data.static_fields.geography,
      },
      primary_field_values: data.primary_field_values,
      secondary_category: data.secondary_category,
      segments: data.segments.map(({ value }) => value),
      x_axis: data.x_axis,
      y_axis: data.y_axis,
    },
    isPublic
  )
}

const getSingleCategoryDownloadData = (
  data: SingleCategoryChartCardValue,
  areaType: string | null,
  areaName: string | null,
  isPublic?: boolean
) => {
  const plots = data.chart.map((plot) => ({
    ...plot.value,
    geography_type: areaType ?? plot.value.geography_type,
    geography: areaName ?? plot.value.geography,
  }))

  return getTables(
    {
      plots,
      x_axis: data.x_axis,
      y_axis: data.y_axis,
    },
    isPublic
  )
}

export async function Download({ data, pageId, chartId, isPublic }: DownloadProps) {
  const pathname = await getPathname()
  const [areaType, areaName] = await getAreaSelector()
  const isDualCategory = isDualCategoryChartCardValue(data)

  const tableResponse = isDualCategory
    ? await getDualCategoryDownloadData(data, areaType, areaName, isPublic)
    : await getSingleCategoryDownloadData(data, areaType, areaName, isPublic)

  if (!tableResponse.success) {
    return <ChartEmpty resetHref={pathname} />
  }

  if (isDualCategory) {
    return (
      <DownloadForm
        pageId={pageId}
        dualCategoryData={data}
        dualCategoryChartId={chartId}
        tagManagerEventId={data.tag_manager_event_id}
        isPublic={isPublic}
        authEnabled={authEnabled}
      />
    )
  }

  const chart = data.chart.map((plot) => ({
    ...plot,
    value: {
      ...plot.value,
      geography_type: areaType ?? plot.value.geography_type,
      geography: areaName ?? plot.value.geography,
    },
  }))

  return (
    <DownloadForm
      pageId={pageId}
      chart={chart}
      xAxis={data.x_axis}
      tagManagerEventId={data.tag_manager_event_id}
      confidenceIntervals={data.confidence_intervals ?? false}
      isPublic={isPublic}
      authEnabled={authEnabled}
    />
  )
}
