'use client'
import { useEffect, useState } from 'react'

import { DataFilter, FilterLinkedTimeSeriesData, TimePeriod } from '@/api/models/cms/Page/GlobalFilter'
import { GeographiesSchemaObject } from '@/api/requests/geographies/getGeographies'
import { getTables, Response } from '@/api/requests/tables/getTables'
import ClientInformationCard from '@/app/components/ui/ukhsa/ClientInformationCard/ClientInformationCard'
import { useGlobalFilters } from '@/app/features/global-filter/context/globalFilterContext'
import { getMinMaxFullDate } from '@/app/utils/time-period.utils'

import { DownloadForm } from './DownloadForm'

interface ClientDownloadProps {
  geography: GeographiesSchemaObject
  dataFilters: DataFilter[]
  timePeriods: TimePeriod[]
  cardData: FilterLinkedTimeSeriesData
  isPublic?: boolean
  authEnabled?: boolean
}

export function ClientDownload({ geography, dataFilters, timePeriods, isPublic, authEnabled }: ClientDownloadProps) {
  const {
    state: { pageId },
  } = useGlobalFilters()
  const [tableResponse, setTableResponse] = useState<{ success: boolean; data: Response } | null>(null)
  const [tableLoading, setTableLoading] = useState(true)
  const [tableError, setTableError] = useState<string | null>(null)

  const chartDateRange = getMinMaxFullDate(timePeriods)

  // hardcoded for timeseries charts but want to be parameters depending on the use case.
  const x_axis = 'date'
  const y_axis = 'metric'

  useEffect(() => {
    const fetchTables = async () => {
      try {
        setTableLoading(true)

        const tableResponse = await getTables(
          {
            x_axis: x_axis,
            y_axis: y_axis,
            plots: dataFilters.map((filter: DataFilter) => {
              return {
                theme: filter.value.parameters.theme.value,
                sub_theme: filter.value.parameters.sub_theme.value,
                topic: filter.value.parameters.topic.value,
                metric: filter.value.parameters.metric.value,
                stratum: filter.value.parameters.stratum.value,
                sex: filter.value.parameters.sex.value,
                age: filter.value.parameters.age.value,
                line_colour: filter.value.colour,
                label: filter.value.label,
                geography: geography.name,
                geography_type: geography.geography_type!,
                chart_type: 'line_multi_coloured',
                line_type: 'SOLID',
                date_from: chartDateRange.date_from,
                date_to: chartDateRange.date_to,
                use_smooth_lines: false,
                use_markers: true,
              }
            }),
          },
          isPublic
        )
        if (tableResponse.success) {
          setTableResponse(tableResponse)
        } else {
          setTableError('Failed to parse table response')
        }
      } catch (error) {
        setTableError(error instanceof Error ? error.message : 'Unknown error')
      } finally {
        setTableLoading(false)
      }
    }

    fetchTables()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataFilters, geography, timePeriods])

  if (tableLoading) {
    return (
      <ClientInformationCard
        variant="loading"
        title="Download loading"
        message="Requesting download information based on selected filters"
      />
    )
  }

  if (tableError) {
    return (
      <ClientInformationCard
        variant="error"
        title="Error"
        message="No data is available for the download that you have requested."
      />
    )
  }

  if (tableResponse && tableResponse.success) {
    // Transform the data to match what DownloadForm expects
    const chart = dataFilters.map((filter) => ({
      id: filter.id,
      type: 'plot' as const,
      value: {
        theme: filter.value.parameters.theme.value,
        sub_theme: filter.value.parameters.sub_theme.value,
        topic: filter.value.parameters.topic.value,
        metric: filter.value.parameters.metric.value,
        stratum: filter.value.parameters.stratum.value,
        sex: filter.value.parameters.sex.value,
        age: filter.value.parameters.age.value,
        line_colour: filter.value.colour,
        label: filter.value.label,
        geography: geography.name,
        geography_type: geography.geography_type!,
        chart_type: 'line_multi_coloured',
        line_type: 'SOLID',
        date_from: chartDateRange.date_from,
        date_to: chartDateRange.date_to,
        use_smooth_lines: false,
        use_markers: true,
      },
    }))

    return (
      <DownloadForm
        pageId={pageId}
        chart={chart}
        xAxis={x_axis}
        tagManagerEventId={null}
        geography={geography.name}
        geographyType={geography.geography_type}
        isPublic={isPublic}
        authEnabled={authEnabled}
      />
    )
  }

  return (
    <ClientInformationCard
      variant="error"
      title="No data available"
      message="No data is available for the download that you have requested."
    />
  )
}
