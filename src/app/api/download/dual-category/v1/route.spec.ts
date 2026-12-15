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

jest.mock('@/auth', () => ({
  auth: jest.fn().mockResolvedValue(null),
}))

jest.mock('@/api/requests/cms/getPage')
const getPageMock = jest.mocked(getPage)

const staticFields = {
  theme: 'infectious_disease',
  sub_theme: 'respiratory',
  topic: 'COVID-19',
  metric: 'new_cases_daily',
  geography: 'England',
  geography_type: 'Nation',
  stratum: 'default',
}

const dualCategoryColumnValue = {
  x_axis: 'date',
  y_axis: 'metric',
  x_axis_title: 'Date',
  y_axis_title: 'Value',
  y_axis_minimum_value: null,
  y_axis_maximum_value: null,
  chart_type: 'stacked_bar',
  static_fields: staticFields,
  primary_field_values: ['2024-01-01'],
  secondary_category: 'age',
  segments: [{ value: { secondary_field_value: '00-04', colour: 'COLOUR_1_DARK_BLUE', label: '0 to 4 years' } }],
}

const makePageBody = (chartId: string, value: typeof dualCategoryColumnValue = dualCategoryColumnValue) => [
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
            columns: [{ id: chartId, type: 'dual_category_chart_card', value }],
          },
        },
      ],
      footer: [],
      page_link: null,
    },
  },
]

const expectedDualCategoryBody = {
  x_axis: 'date',
  y_axis: 'metric',
  x_axis_title: 'Date',
  y_axis_title: 'Value',
  y_axis_minimum_value: null,
  y_axis_maximum_value: null,
  chart_type: 'stacked_bar',
  static_fields: staticFields,
  primary_field_values: ['2024-01-01'],
  secondary_category: 'age',
  segments: [{ secondary_field_value: '00-04', colour: 'COLOUR_1_DARK_BLUE', label: '0 to 4 years' }],
}

describe('POST /api/download/dual-category/v1', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    getPageMock.mockResolvedValue({ success: true, data: { id: 42, body: makePageBody('col-1') } } as any)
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

  test('downloads public dual category JSON without double serializing it', async () => {
    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'json')
    formData.set('page_id', '42')
    formData.set('chart_id', 'col-1')

    const serializedJson = JSON.stringify(downloadsJsonFixture)
    jest.mocked(client).mockResolvedValueOnce({ data: serializedJson, status: 200 })

    const response = await POST(mockRequest(formData))

    expect(client).toHaveBeenCalledWith('downloads/dual-category/v1', {
      body: { ...expectedDualCategoryBody, is_public: true, file_format: 'json' },
      headers: undefined,
    })
    expect(response.status).toBe(200)
    const responseBody = await response.text()
    expect(responseBody).toBe(serializedJson)
    expect(JSON.parse(responseBody)).toEqual(downloadsJsonFixture)
  })

  test('downloads non-public dual category JSON with the sign-in token', async () => {
    const formData = new FormData()
    formData.set('is_public', 'false')
    formData.set('file_format', 'json')
    formData.set('page_id', '42')
    formData.set('chart_id', 'col-1')

    const serializedJson = JSON.stringify(downloadsJsonFixture)
    jest.mocked(client).mockResolvedValueOnce({ data: serializedJson, status: 200 })

    const response = await POST(mockRequest(formData, 'Bearer test-token'))

    expect(client).toHaveBeenCalledWith('downloads/dual-category/v1', {
      body: { ...expectedDualCategoryBody, is_public: false, file_format: 'json' },
      headers: { 'X-UHD-AUTH': 'Bearer test-token' },
    })
    expect(response.status).toBe(200)
    const responseBody = await response.text()
    expect(responseBody).toBe(serializedJson)
    expect(JSON.parse(responseBody)).toEqual(downloadsJsonFixture)
  })

  test('downloads non-public dual category CSV with the sign-in token', async () => {
    const formData = new FormData()
    formData.set('is_public', 'false')
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_id', 'col-1')

    jest.mocked(client).mockResolvedValueOnce({ data: downloadsCsvFixture, status: 200 })

    const response = await POST(mockRequest(formData, 'Bearer test-token'))

    expect(client).toHaveBeenCalledWith('downloads/dual-category/v1', {
      body: { ...expectedDualCategoryBody, is_public: false, file_format: 'csv' },
      headers: { 'X-UHD-AUTH': 'Bearer test-token' },
    })
    expect(response.status).toBe(200)
    expect(await response.text()).toBe(downloadsCsvFixture)
  })

  test('applies geography overrides from the form data onto the resolved static fields', async () => {
    const formData = new FormData()
    formData.set('is_public', 'true')
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_id', 'col-1')
    formData.set('geography_type', 'Region')
    formData.set('geography', 'London')

    jest.mocked(client).mockResolvedValueOnce({ data: downloadsCsvFixture, status: 200 })

    await POST(mockRequest(formData))

    expect(client).toHaveBeenCalledWith('downloads/dual-category/v1', {
      body: {
        ...expectedDualCategoryBody,
        is_public: true,
        file_format: 'csv',
        static_fields: { ...staticFields, geography_type: 'Region', geography: 'London' },
      },
      headers: undefined,
    })
  })

  test('Returns status 301 when page_id or chart_id are missing', async () => {
    const formData = new FormData()
    formData.set('file_format', 'csv')

    const response = await POST(mockRequest(formData))

    expect(response.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith('Download Dual Category request missing page_id or chart_id')
    expect(response.status).toBe(301)
  })

  test('Returns status 301 when the page cannot be resolved', async () => {
    getPageMock.mockResolvedValue({ success: false, error: expect.any(Object) } as any)

    const formData = new FormData()
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_id', 'col-1')

    const response = await POST(mockRequest(formData))

    expect(response.headers.get('content-type')).toBeNull()
    expect(response.status).toBe(301)
  })

  test('Returns status 301 when the chart id cannot be resolved on the page', async () => {
    const formData = new FormData()
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_id', 'unknown-chart-id')

    const response = await POST(mockRequest(formData))

    expect(response.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith(
      'Download Dual Category could not resolve chart id unknown-chart-id on page 42'
    )
    expect(response.status).toBe(301)
  })

  test('Returns status 301 when wrong form body is sent', async () => {
    const formData = new FormData()
    formData.set('file_format', 'not_valid')
    formData.set('page_id', '42')
    formData.set('chart_id', 'col-1')

    const response = await POST(mockRequest(formData))

    expect(response.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith(
      expect.stringContaining('Error while downloading dual category download response:')
    )
    expect(response.status).toBe(301)
  })

  test('Returns status 301 when the proxied request fails', async () => {
    const formData = new FormData()
    formData.set('file_format', 'csv')
    formData.set('page_id', '42')
    formData.set('chart_id', 'col-1')

    jest.mocked(client).mockResolvedValueOnce({ data: null, status: 301 })

    const response = await POST(mockRequest(formData))

    expect(response.headers.get('content-type')).toBeNull()
    expect(logger.error).toHaveBeenCalledWith('Error while downloading dual category download response: null')
    expect(response.status).toBe(301)
  })
})
