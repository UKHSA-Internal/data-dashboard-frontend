/**
 * @jest-environment node
 */
import { NextRequest } from 'next/server'
import { Mock } from 'ts-mockery'

import { getPage } from '@/api/requests/cms/getPage'
import { client } from '@/api/utils/api.utils'
import { logger } from '@/lib/logger'
import { downloadsCsvFixture } from '@/mock-server/handlers/downloads/fixtures/downloads-csv'
import { downloadsJsonFixture } from '@/mock-server/handlers/downloads/fixtures/downloads-json'

import { POST } from './route'

jest.mock('@/api/requests/cms/getPage')
const getPageMock = jest.mocked(getPage)

const mockPlot = {
  theme: 'infectious_disease',
  sub_theme: 'respiratory',
  topic: 'COVID-19',
  metric: 'new_cases_daily',
  date_from: null,
  date_to: null,
  stratum: 'default',
  geography: 'England',
  geography_type: 'Nation',
}

const makePageBody = (plots: Array<{ id: string; value: typeof mockPlot }>, xAxis: string | null = null) => [
  {
    id: 'section-1',
    type: 'section',
    value: {
      heading: 'Section',
      content: [
        {
          id: 'row-1',
          type: 'chart_row_card',
          value: {
            columns: [
              {
                id: 'col-1',
                type: 'chart_card',
                value: {
                  x_axis: xAxis,
                  chart: plots.map(({ id, value }) => ({ id, type: 'plot', value })),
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

describe('POST /api/download/chart', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    getPageMock.mockResolvedValue({
      success: true,
      data: { id: 42, body: makePageBody([{ id: '123', value: mockPlot }]) },
    } as any)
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

  test('Downloads the requested chart in csv format', async () => {
    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_ids', '123')
    const req = mockRequest(formData)

    jest.mocked(client).mockResolvedValueOnce({
      data: downloadsCsvFixture,
      status: 200,
    })

    const res = await POST(req)

    expect(client).toHaveBeenCalledWith('downloads/v2', {
      body: {
        is_public: true,
        file_format: 'csv',
        x_axis: null,
        confidence_intervals: false,
        plots: [mockPlot],
      },
      headers: undefined,
    })
    expect(logger.error).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toEqual('text/csv')
    expect(await res.text()).toEqual(downloadsCsvFixture)
  })

  test('Downloads the requested chart with multiple plots', async () => {
    getPageMock.mockResolvedValue({
      success: true,
      data: {
        id: 42,
        body: makePageBody([
          { id: '123', value: mockPlot },
          { id: '124', value: { ...mockPlot, stratum: 'mock-1' } },
          { id: '125', value: { ...mockPlot, stratum: 'mock-2' } },
        ]),
      },
    } as any)

    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.append('chart_ids', '123')
    formData.append('chart_ids', '124')
    formData.append('chart_ids', '125')

    const req = mockRequest(formData)

    jest.mocked(client).mockResolvedValueOnce({
      data: downloadsCsvFixture,
      status: 200,
    })

    const res = await POST(req)

    expect(client).toHaveBeenCalledWith('downloads/v2', {
      body: {
        is_public: true,
        file_format: 'csv',
        x_axis: null,
        confidence_intervals: false,
        plots: [mockPlot, { ...mockPlot, stratum: 'mock-1' }, { ...mockPlot, stratum: 'mock-2' }],
      },
      headers: undefined,
    })
    expect(logger.error).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toEqual('text/csv')
    expect(await res.text()).toEqual(downloadsCsvFixture)
  })

  test('Downloads the requested chart in json format', async () => {
    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'json')
    formData.set('page_id', '42')
    formData.set('chart_ids', '123')

    const req = mockRequest(formData)

    const serializedJson = JSON.stringify(downloadsJsonFixture)
    jest.mocked(client).mockResolvedValueOnce({
      data: serializedJson,
      status: 200,
    })

    const res = await POST(req)

    expect(logger.error).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toEqual('text/json')
    const responseBody = await res.text()
    expect(responseBody).toBe(serializedJson)
    expect(JSON.parse(responseBody)).toEqual(downloadsJsonFixture)
  })

  test('Returns status 301 when page_id or chart_ids are missing', async () => {
    const formData = new FormData()
    formData.set('file_format', 'csv')

    const req = mockRequest(formData)

    const res = await POST(req)

    expect(res.headers.get('content-type')).toEqual(null)
    expect(logger.error).toHaveBeenCalledWith('Download Chart request missing page_id or chart_ids')
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when the page cannot be resolved', async () => {
    getPageMock.mockResolvedValue({ success: false, error: expect.any(Object) } as any)

    const formData = new FormData()
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_ids', '123')

    const req = mockRequest(formData)

    const res = await POST(req)

    expect(res.headers.get('content-type')).toEqual(null)
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when the chart id cannot be resolved on the page', async () => {
    const formData = new FormData()
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_ids', 'unknown-chart-id')

    const req = mockRequest(formData)

    const res = await POST(req)

    expect(res.headers.get('content-type')).toEqual(null)
    expect(logger.error).toHaveBeenCalledWith('Download Chart could not resolve chart id unknown-chart-id on page 42')
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when wrong form body is sent', async () => {
    const formData = new FormData()
    formData.set('file_format', 'not_valid')
    formData.set('page_id', '42')
    formData.set('chart_ids', '123')

    const req = mockRequest(formData)

    const res = await POST(req)

    expect(res.headers.get('content-type')).toEqual(null)
    expect(logger.error).toHaveBeenCalledWith(
      `Download Chart Schema parse error: [
  {
    "received": "not_valid",
    "code": "invalid_enum_value",
    "options": [
      "json",
      "csv"
    ],
    "path": [
      "file_format"
    ],
    "message": "Invalid enum value. Expected 'json' | 'csv', received 'not_valid'"
  }
]`
    )
    expect(res.status).toBe(301)
  })

  test('Returns status 301 when the proxied request fails', async () => {
    const formData = new FormData()
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_ids', '123')

    const req = mockRequest(formData)

    jest.mocked(client).mockResolvedValueOnce({
      data: null,
      status: 301,
    })

    const res = await POST(req)

    expect(res.headers.get('content-type')).toEqual(null)
    expect(logger.error).toHaveBeenCalledWith('Proxied request to /api/downloads/v2 failed')
    expect(res.status).toBe(301)
  })

  test('Downloads the requested chart with confidence_intervals set to true', async () => {
    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_ids', '123')
    formData.set('confidence_intervals', 'true')

    const req = mockRequest(formData)

    jest.mocked(client).mockResolvedValueOnce({
      data: downloadsCsvFixture,
      status: 200,
    })

    const res = await POST(req)

    expect(client).toHaveBeenCalledWith('downloads/v2', {
      body: {
        is_public: true,
        file_format: 'csv',
        x_axis: null,
        confidence_intervals: true,
        plots: [mockPlot],
      },
      headers: undefined,
    })
    expect(logger.error).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toEqual('text/csv')
    expect(await res.text()).toEqual(downloadsCsvFixture)
  })

  test('Downloads the requested chart with confidence_intervals set to false', async () => {
    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_ids', '123')
    formData.set('confidence_intervals', 'false')

    const req = mockRequest(formData)

    jest.mocked(client).mockResolvedValueOnce({
      data: downloadsCsvFixture,
      status: 200,
    })

    const res = await POST(req)

    expect(client).toHaveBeenCalledWith('downloads/v2', {
      body: {
        is_public: true,
        file_format: 'csv',
        x_axis: null,
        confidence_intervals: false,
        plots: [mockPlot],
      },
      headers: undefined,
    })
    expect(logger.error).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toEqual('text/csv')
    expect(await res.text()).toEqual(downloadsCsvFixture)
  })

  test('Treats an empty CMS x_axis as null', async () => {
    getPageMock.mockResolvedValue({
      success: true,
      data: { id: 42, body: makePageBody([{ id: '123', value: mockPlot }], '') },
    } as any)

    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_ids', '123')

    const req = mockRequest(formData)

    jest.mocked(client).mockResolvedValueOnce({
      data: downloadsCsvFixture,
      status: 200,
    })

    const res = await POST(req)

    expect(client).toHaveBeenCalledWith('downloads/v2', {
      body: {
        is_public: true,
        file_format: 'csv',
        x_axis: null,
        confidence_intervals: false,
        plots: [mockPlot],
      },
      headers: undefined,
    })
    expect(logger.error).not.toHaveBeenCalled()
    expect(res.status).toBe(200)
  })

  test('Returns status 301 when a data filter chart is requested without a geography selection', async () => {
    const param = (value: string) => ({ label: value, value })

    getPageMock.mockResolvedValue({
      success: true,
      data: {
        id: 42,
        body: [
          {
            id: 'section-1',
            type: 'section',
            value: {
              heading: 'Section',
              content: [
                {
                  id: 'global-filter-1',
                  type: 'global_filter_card',
                  value: {
                    rows: [
                      {
                        value: {
                          filters: [
                            {
                              type: 'data_filters',
                              value: {
                                data_filters: [
                                  {
                                    id: 'data-filter-1',
                                    value: {
                                      parameters: {
                                        theme: param('immunisation'),
                                        sub_theme: param('childhood-vaccines'),
                                        topic: param('MMR1'),
                                        metric: param('MMR1_coverage_coverageByYear'),
                                        stratum: param('default'),
                                        age: param('24m'),
                                        sex: param('all'),
                                      },
                                    },
                                  },
                                ],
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
        ],
      },
    } as any)

    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_ids', 'data-filter-1')

    const req = mockRequest(formData)

    const res = await POST(req)

    expect(client).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalledWith(
      'Download Chart missing geography selection for chart id data-filter-1 on page 42'
    )
    expect(res.headers.get('content-type')).toEqual(null)
    expect(res.status).toBe(301)
  })
})
