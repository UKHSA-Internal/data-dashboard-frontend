/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server'
import { Mock } from 'ts-mockery'

import { getPage } from '@/api/requests/cms/getPage'
import { getGeographies } from '@/api/requests/geographies/getGeographies'
import { client } from '@/api/utils/api.utils'
import { logger } from '@/lib/logger'
import { downloadsSubplotCsvFixture } from '@/mock-server/handlers/downloads/subplot/fixtures/downloads-csv'
import { downloadsSubplotJsonFixture } from '@/mock-server/handlers/downloads/subplot/fixtures/downloads-json'

import { POST } from './route'

jest.mock('@/auth', () => ({
  auth: jest.fn().mockResolvedValue(null),
}))

jest.mock('@/api/requests/cms/getPage')
const getPageMock = jest.mocked(getPage)

jest.mock('@/api/requests/geographies/getGeographies')
const getGeographiesMock = jest.mocked(getGeographies)

const makeDataFilter = (id: string, label: string, topic: string, metric: string, stratum: string) => ({
  id,
  type: 'data_filter',
  value: {
    label,
    colour: '#0000FF',
    parameters: {
      theme: { label: 'Immunisation', value: 'immunisation' },
      sub_theme: { label: 'Childhood vaccines', value: 'childhood-vaccines' },
      topic: { label: topic, value: topic },
      stratum: { label: stratum, value: stratum },
      metric: { label: metric, value: metric },
      age: { label: 'All', value: 'all' },
      sex: { label: 'All', value: 'all' },
    },
    accompanying_points: [],
  },
})

const makePageBody = () => [
  {
    id: 'section-1',
    type: 'section',
    value: {
      heading: 'Section',
      content: [
        {
          id: 'filter-card-1',
          type: 'global_filter_card',
          value: {
            time_range: {
              title: 'Time period',
              time_periods: [
                {
                  id: 'time-period-1',
                  type: 'time_period',
                  value: { label: '2024-Q2', date_from: '2024-04-01', date_to: '2024-06-30' },
                },
              ],
            },
            rows: [
              {
                id: 'row-1',
                type: 'row',
                value: {
                  title: 'Filters',
                  filters: [
                    {
                      id: 'data-filters-1',
                      type: 'data_filters',
                      value: {
                        label: 'Vaccines',
                        data_filters: [
                          makeDataFilter(
                            'filter-1',
                            '6-in-1 (12 months)',
                            '6-in-1',
                            '6-in-1_coverage_coverageByYear',
                            '12m'
                          ),
                          makeDataFilter('filter-2', 'MMR1 (24 months)', 'MMR1', 'MMR1_coverage_coverageByYear', '24m'),
                        ],
                        categories_to_group_by: [],
                      },
                    },
                  ],
                },
              },
            ],
          },
        },
      ],
      footer: [],
      page_link: null,
    },
  },
]

const geographiesResponse = [
  {
    geography_type: 'Nation',
    geographies: [{ name: 'England', geography_code: 'E92000001', geography_type: 'Nation', relationships: [] }],
  },
]

const expectedPlots = [
  { label: 'England', geography_type: 'Nation', geography: 'England', line_colour: 'COLOUR_9_DEEP_PLUM' },
]

const expectedSubplots = [
  {
    subplot_title: '6-in-1 (12 months)',
    subplot_parameters: { topic: '6-in-1', metric: '6-in-1_coverage_coverageByYear', stratum: '12m' },
    plots: expectedPlots,
  },
  {
    subplot_title: 'MMR1 (24 months)',
    subplot_parameters: { topic: 'MMR1', metric: 'MMR1_coverage_coverageByYear', stratum: '24m' },
    plots: expectedPlots,
  },
]

const expectedChartParameters = {
  x_axis: 'geography',
  y_axis: 'metric',
  theme: 'immunisation',
  sub_theme: 'childhood-vaccines',
  date_from: '2024-04-01',
  date_to: '2024-06-30',
  metric_value_ranges: [],
}

describe('POST /api/download/subplot/v1', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    getPageMock.mockResolvedValue({ success: true, data: { id: 42, body: makePageBody() } } as any)
    getGeographiesMock.mockResolvedValue({ success: true, data: geographiesResponse } as any)
  })

  const mockRequest = (formData: FormData, authToken?: string) =>
    Mock.of<NextRequest & { url: string; formData: () => FormData }>({
      headers: {
        get: (header: string) => {
          if (header === 'origin') return 'http://localhost:3000'
          if (header === 'X-UHD-AUTH') return authToken ?? null
          return null
        },
      },
      formData: () => formData,
    })

  const baseFormData = () => {
    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('page_id', '42')
    formData.append('data_filter_ids', 'filter-1')
    formData.append('data_filter_ids', 'filter-2')
    formData.set('geography_type', 'Nation')
    formData.set('geography', 'England')
    formData.set('time_period_id', 'time-period-1')
    return formData
  }

  test('Downloads the requested chart in csv format', async () => {
    const formData = baseFormData()
    formData.set('file_format', 'csv')

    jest.mocked(client).mockResolvedValueOnce({ data: downloadsSubplotCsvFixture, status: 200 })

    const res = await POST(mockRequest(formData))

    expect(client).toHaveBeenCalledWith('downloads/subplot/v1', {
      body: {
        is_public: true,
        file_format: 'csv',
        target_threshold: null,
        target_threshold_label: null,
        chart_parameters: expectedChartParameters,
        subplots: expectedSubplots,
      },
      headers: undefined,
    })
    expect(logger.error).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/csv')
    expect(await res.text()).toEqual(downloadsSubplotCsvFixture)
  })

  test('Downloads the requested chart in json format', async () => {
    const formData = baseFormData()
    formData.set('file_format', 'json')

    const serializedJson = JSON.stringify(downloadsSubplotJsonFixture)
    jest.mocked(client).mockResolvedValueOnce({ data: serializedJson, status: 200 })

    const res = await POST(mockRequest(formData))

    expect(logger.error).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/json')
    const responseBody = await res.text()
    expect(responseBody).toBe(serializedJson)
    expect(JSON.parse(responseBody)).toEqual(downloadsSubplotJsonFixture)
  })

  test('Forwards the auth token and non-public flag when present', async () => {
    const formData = baseFormData()
    formData.set('is_public', 'false')
    formData.set('file_format', 'csv')

    jest.mocked(client).mockResolvedValueOnce({ data: downloadsSubplotCsvFixture, status: 200 })

    await POST(mockRequest(formData, 'Bearer test-token'))

    expect(client).toHaveBeenCalledWith('downloads/subplot/v1', {
      body: expect.objectContaining({ is_public: false }),
      headers: { 'X-UHD-AUTH': 'Bearer test-token' },
    })
  })

  test('Passes target threshold and metric value ranges through from the form data', async () => {
    const formData = baseFormData()
    formData.set('file_format', 'csv')
    formData.set('target_threshold', '95')
    formData.set('target_threshold_label', 'Target')
    formData.set('metric_value_ranges', JSON.stringify([{ start: '0', end: '50' }]))

    jest.mocked(client).mockResolvedValueOnce({ data: downloadsSubplotCsvFixture, status: 200 })

    await POST(mockRequest(formData))

    expect(client).toHaveBeenCalledWith('downloads/subplot/v1', {
      body: expect.objectContaining({
        target_threshold: '95',
        target_threshold_label: 'Target',
        chart_parameters: expect.objectContaining({ metric_value_ranges: [{ start: '0', end: '50' }] }),
      }),
      headers: undefined,
    })
  })

  test('Returns status 301 when required fields are missing', async () => {
    const formData = new FormData()
    formData.set('file_format', 'csv')

    const res = await POST(mockRequest(formData))

    expect(res.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith('Download Subplot request missing required fields')
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when the page cannot be resolved', async () => {
    getPageMock.mockResolvedValue({ success: false, error: expect.any(Object) } as any)

    const formData = baseFormData()
    formData.set('file_format', 'csv')

    const res = await POST(mockRequest(formData))

    expect(res.headers.get('content-type')).toBeNull()
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when a data filter id cannot be resolved on the page', async () => {
    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.append('data_filter_ids', 'filter-1')
    formData.append('data_filter_ids', 'unknown-filter-id')
    formData.set('geography_type', 'Nation')
    formData.set('geography', 'England')
    formData.set('time_period_id', 'time-period-1')

    const res = await POST(mockRequest(formData))

    expect(res.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith('Download Subplot could not resolve all data_filter_ids on page 42')
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when the time period id cannot be resolved on the page', async () => {
    const formData = baseFormData()
    formData.set('file_format', 'csv')
    formData.set('time_period_id', 'unknown-time-period-id')

    const res = await POST(mockRequest(formData))

    expect(res.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith(
      'Download Subplot could not resolve time_period_id unknown-time-period-id on page 42'
    )
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when geographies cannot be resolved', async () => {
    getGeographiesMock.mockResolvedValue({ success: false, error: expect.any(Object) } as any)

    const formData = baseFormData()
    formData.set('file_format', 'csv')

    const res = await POST(mockRequest(formData))

    expect(res.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith('Download Subplot could not resolve geographies for type Nation')
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when the geography cannot be resolved', async () => {
    const formData = baseFormData()
    formData.set('file_format', 'csv')
    formData.set('geography', 'Unknown Place')

    const res = await POST(mockRequest(formData))

    expect(res.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith(
      'Download Subplot could not resolve geography Unknown Place (Nation) on page 42'
    )
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when wrong form body is sent', async () => {
    const formData = baseFormData()
    formData.set('file_format', 'invalid_file_format')

    const res = await POST(mockRequest(formData))

    expect(res.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith(
      `Download Subplot Schema parse error: [
  {
    "received": "invalid_file_format",
    "code": "invalid_enum_value",
    "options": [
      "json",
      "csv"
    ],
    "path": [
      "file_format"
    ],
    "message": "Invalid enum value. Expected 'json' | 'csv', received 'invalid_file_format'"
  }
]`
    )
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when the proxied request fails', async () => {
    const formData = baseFormData()
    formData.set('file_format', 'csv')

    jest.mocked(client).mockResolvedValueOnce({ data: null, status: 301 })

    const res = await POST(mockRequest(formData))

    expect(res.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith('Error while downloading subplot download response: null')
    expect(res.status).toBe(301)
  })
})
