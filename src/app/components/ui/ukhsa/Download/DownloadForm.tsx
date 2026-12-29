'use client'
/* eslint-disable tailwindcss/no-custom-classname */
import clsx from 'clsx'
import fetch from 'cross-fetch'
import { useRouter, useSearchParams } from 'next/navigation'
import { FormEvent, useId, useState } from 'react'

import type { Chart } from '@/api/models/cms/Page'
import { DualCategoryChartCardValue } from '@/api/models/cms/Page'
import { getAuthToken } from '@/api/utils/api.utils'
import { useTranslation } from '@/app/i18n/client'
import { downloadFile } from '@/app/utils/download.utils'
import { chartExportApiRoutePath, dualCategoryChartExportApiRoutePath } from '@/config/constants'

interface SingleCategoryProps {
  chart: Chart
  xAxis?: string | null
  confidenceIntervals?: boolean
  dualCategoryData?: never
  dualCategoryChartId?: never
}

interface DualCategoryProps {
  chart?: never
  xAxis?: never
  confidenceIntervals?: never
  dualCategoryData: DualCategoryChartCardValue
  dualCategoryChartId: string
}

type DownloadFormProps = (SingleCategoryProps | DualCategoryProps) & {
  pageId: number
  tagManagerEventId: string | null
  isPublic?: boolean
  authEnabled?: boolean
  geographyType?: string | null
  geography?: string | null
}

export function DownloadForm({
  pageId,
  chart,
  xAxis,
  dualCategoryData,
  dualCategoryChartId,
  confidenceIntervals = false,
  tagManagerEventId,
  isPublic = true,
  authEnabled,
  geographyType,
  geography: geographyOverride,
}: DownloadFormProps) {
  const [downloading, setDownloading] = useState(false)
  const [showDownloadBanner, setShowDownloadBanner] = useState(false)
  const router = useRouter()
  const searchParams = useSearchParams()
  const { t } = useTranslation('common')

  const areaType = searchParams.get('areaType')
  const areaName = searchParams.get('areaName')
  const hasSelectedArea = areaType && areaName

  const effectiveGeographyType = geographyType ?? (hasSelectedArea ? areaType : null)
  const effectiveGeography = geographyOverride ?? (hasSelectedArea ? areaName : null)

  const formatInputId = useId()
  const isDual = dualCategoryData !== undefined
  const formAction = isDual ? dualCategoryChartExportApiRoutePath : chartExportApiRoutePath

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (authEnabled && isPublic === false && showDownloadBanner === false) {
      setShowDownloadBanner(true)
      return
    }
    if (downloading) return // Prevent the button being clicked multiple times whilst downloading

    setDownloading(true)

    try {
      const formData = new FormData(event.currentTarget)
      formData.append('is_public', isPublic.toString())

      const headers = new Headers()

      if (authEnabled && isPublic === false) {
        const accessToken = await getAuthToken()
        if (accessToken) {
          headers.set('X-UHD-AUTH', `Bearer ${accessToken}`)
        }
      }
      const res = await fetch(formAction, {
        method: 'post',
        // URL-encoded is far more compact than multipart (no boundaries or per-field headers)
        body: new URLSearchParams(formData as unknown as Record<string, string>),
        headers,
      })

      if (!res.ok || res.redirected) {
        throw new Error('Download request failed')
      }

      const data = await res.text()

      if (data) downloadFile(`ukhsa-chart-download.${formData.get('file_format')}`, new Blob([data]))

      setDownloading(false)
    } catch (_error) {
      setDownloading(false)
      router.replace('/error')
    }
  }

  const handleCancel = () => {
    setShowDownloadBanner(false)
  }

  return (
    <form
      action={formAction}
      method="POST"
      data-testid="download-form"
      onSubmit={handleSubmit}
      aria-label="Download"
      data-tag-manager-event-id={tagManagerEventId}
    >
      <div className="govuk-form-group govuk-!-margin-bottom-0">
        <fieldset className="govuk-fieldset">
          <legend className="govuk-fieldset__legend govuk-fieldset__legend--m">
            <h3 className="govuk-fieldset__heading">
              {showDownloadBanner ? t('cms.blocks.download.headingAlert') : t('cms.blocks.download.heading')}
            </h3>
          </legend>
          <div className={clsx('govuk-hint', showDownloadBanner && 'hidden')}>{t('cms.blocks.download.hint')}</div>

          <div className="govuk-radios govuk-radios--small govuk-radios--inline">
            <div className="govuk-radios__item">
              <input
                className={clsx('govuk-radios__input', showDownloadBanner && 'hidden')}
                id={`format-${formatInputId}`}
                name="file_format"
                type="radio"
                value="csv"
                defaultChecked
              />
              <label
                className={clsx('govuk-label govuk-radios__label', showDownloadBanner && 'hidden')}
                htmlFor={`format-${formatInputId}`}
              >
                {t('cms.blocks.download.inputLabel', { context: 'csv' })}
              </label>
            </div>
            <div className="govuk-radios__item">
              <input
                className={clsx('govuk-radios__input', showDownloadBanner && 'hidden')}
                id={`format-${formatInputId}-2`}
                name="file_format"
                type="radio"
                value="json"
              />
              <label
                className={clsx('govuk-label govuk-radios__label', showDownloadBanner && 'hidden')}
                htmlFor={`format-${formatInputId}-2`}
              >
                {t('cms.blocks.download.inputLabel', { context: 'json' })}
              </label>
            </div>
          </div>

          {showDownloadBanner && (
            <div role="region" aria-label="Download official sensitive data warning">
              <p className="govuk-!-margin-bottom-2">
                You are about to download data that contains <b>official sensitive data.</b>
              </p>
              <p>
                Select <b>&quot;continue and download&quot;</b> to proceed or <b>&quot;back&quot;</b> to cancel.
              </p>
            </div>
          )}

          <input type="hidden" name="page_id" value={pageId} data-testid="download-form-page-id" />

          {effectiveGeographyType && (
            <input
              type="hidden"
              name="geography_type"
              value={effectiveGeographyType}
              data-testid="download-form-geography-type"
            />
          )}
          {effectiveGeography && (
            <input type="hidden" name="geography" value={effectiveGeography} data-testid="download-form-geography" />
          )}

          {isDual ? (
            <input
              type="hidden"
              name="chart_id"
              value={dualCategoryChartId}
              data-testid="download-form-dual-category-chart-id"
            />
          ) : (
            <>
              {xAxis && <input type="hidden" name="x_axis" value={xAxis} data-testid="download-x-axis" />}
              <input
                type="hidden"
                name="confidence_intervals"
                value={confidenceIntervals ? 'true' : 'false'}
                data-testid="download-confidence-intervals"
              />
              {chart?.map(({ id }) => (
                <input key={id} type="hidden" name="chart_ids" value={id} data-testid="download-form-chart-ids" />
              ))}
            </>
          )}
        </fieldset>
        <div className="flex gap-2">
          <button
            className="govuk-button govuk-button--primary govuk-!-margin-bottom-0 govuk-!-margin-top-4 flex w-auto items-center gap-2 print:hidden"
            type="submit"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="none" aria-hidden>
              <path fill="currentColor" d="M7 0h2v11H7zM0 16v-2h16v2z" />
              <path fill="currentColor" d="M8.414 12.11 7 10.698 11.696 6l1.414 1.414z" />
              <path fill="currentColor" d="M9 11H7V1h2z" />
              <path fill="currentColor" d="M3 7.414 4.414 6l4.696 4.696-1.414 1.414z" />
              <path fill="currentColor" d="M7.168 11.574 7.742 11l.889.889-.574.574z" />
            </svg>
            {downloading
              ? t('cms.blocks.download.buttonDownloading')
              : showDownloadBanner
                ? t('cms.blocks.download.buttonDownloadAlert')
                : t('cms.blocks.download.buttonDownload')}
          </button>
          {showDownloadBanner && (
            <button
              className="govuk-button govuk-!-margin-bottom-0 govuk-!-margin-top-4 hover:!bg-gray-800 w-auto !bg-black !text-white print:hidden"
              type="button"
              onClick={handleCancel}
            >
              Back
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
