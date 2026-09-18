/* eslint-disable @next/next/no-img-element */
import React from 'react'

import { FilterLinkedSubplotData, FilterLinkedTimeSeriesData } from '@/api/models/cms/Page/GlobalFilter'
import { PageType } from '@/api/requests/cms/getPages'
import { getPageBySlug } from '@/api/requests/getPageBySlug'
import { Details } from '@/app/components/ui/govuk'
import {
  Announcements,
  AreaSelector,
  FilterBannerWrapper,
  PageSection,
  PageSectionWithContents,
  View,
} from '@/app/components/ui/ukhsa'
import { GlobalFilterProvider } from '@/app/features/global-filter/context/globalFilterContext'
import { getServerTranslation } from '@/app/i18n'
import { PageComponentBaseProps } from '@/app/types'
import { renderCard } from '@/app/utils/cms.utils'
import {
  extractDataFromGlobalFilter,
  ExtractedFilters,
  extractSubplotSectionData,
  extractTimeSeriesSectionData,
} from '@/app/utils/global-filter-content-parser'
import { authEnabled } from '@/config/constants'
import { clsx } from '@/lib/clsx'

import ClassificationBanner from '../../ui/ukhsa/ClassificationBanner/ClassificationBanner'
import { RelatedLinksWrapper } from '../../ui/ukhsa/RelatedLinks/RelatedLinksWrapper'
import { Description } from '../../ui/ukhsa/View/Description/Description'
import { Heading } from '../../ui/ukhsa/View/Heading/Heading'
import { LastUpdated } from '../../ui/ukhsa/View/LastUpdated/LastUpdated'

export default async function TopicPage({
  slug,
  searchParams: { areaName, areaType },
}: PageComponentBaseProps<{ areaType?: string; areaName?: string }>) {
  const { t } = await getServerTranslation('common')

  const {
    title,
    body,
    page_description: description,
    last_updated_at: lastUpdated,
    related_links: relatedLinks,
    related_links_layout: relatedLinksLayout,
    enable_area_selector: enableAreaSelector,
    selected_topics: selectedTopics,
    active_announcements: activeAnnouncements,
    is_public: isPublic,
    page_classification: pageClassification,
    accreditation_badge: accreditationBadge,
    theme_name: theme,
    sub_theme_name: sub_theme,
  } = await getPageBySlug<PageType.Topic>(slug, { type: PageType.Topic })

  let extractedGlobalFilterContent = {} as ExtractedFilters
  let extractedSubplotData = {} as FilterLinkedSubplotData
  let extractedTimeSeriesData = {} as FilterLinkedTimeSeriesData
  console.log('theme and sub_theme', theme, sub_theme)
  body.map(({ value }) => {
    if (value.content) {
      value.content.map((content) => {
        // abstract out available time periods
        if (content.type === 'global_filter_card') {
          extractedGlobalFilterContent = extractDataFromGlobalFilter(content)
        }
        if (content.type === 'filter_linked_sub_plot_chart_template') {
          extractedSubplotData = extractSubplotSectionData(content)
          extractedGlobalFilterContent.coverageTemplateData = extractedSubplotData
        }
        if (content.type === 'filter_linked_time_series_chart_template') {
          extractedTimeSeriesData = extractTimeSeriesSectionData(content)
          extractedGlobalFilterContent.timeseriesTemplateData = extractedTimeSeriesData
        }
      })
    }
  })
  return (
    <>
      {authEnabled && isPublic === false && <ClassificationBanner size="large" level={pageClassification} />}
      <View>
        <>
          {accreditationBadge !== '' && (
            <img
              className="float-right"
              src={'/assets/images/accredited-official-statistics-logo.svg'}
              alt="Accredited Official Statistics"
              height={'70px'}
              width={'70px'}
            />
          )}

          <Heading heading={t('pageTitle', { context: areaName && 'withArea', title, areaName })} />
          <LastUpdated lastUpdated={lastUpdated} />
          <Announcements announcements={activeAnnouncements} />
          <Description description={description} />
          <div className="govuk-grid-row">
            <div
              className={clsx({
                'govuk-grid-column-three-quarters-from-desktop': relatedLinksLayout === 'Sidebar',
                'govuk-grid-column-full': relatedLinksLayout === 'Footer',
              })}
            >
              {enableAreaSelector && (
                <>
                  <hr className="govuk-section-break govuk-section-break--l govuk-section-break--visible" />
                  <Details
                    open={Boolean(areaType)}
                    label={t('areaSelector.detailsLabel')}
                    className="govuk-!-margin-top-6 govuk-!-margin-bottom-6"
                  >
                    <AreaSelector
                      areaType={areaType}
                      selectedTopics={selectedTopics}
                      isPublic={isPublic}
                      theme={theme}
                      sub_theme={sub_theme}
                    />
                  </Details>
                </>
              )}

              <GlobalFilterProvider
                filters={extractedGlobalFilterContent}
                isPublic={isPublic}
                theme={theme}
                sub_theme={sub_theme}
              >
                <PageSectionWithContents>
                  {body.map(({ id, value }) =>
                    value.content.some((content) => content.type === 'global_filter_card') ? (
                      <FilterBannerWrapper key={id} />
                    ) : (
                      <PageSection key={id} heading={value.heading}>
                        {value.content.map((item) =>
                          renderCard(value.heading, [], item, true, isPublic, pageClassification)
                        )}
                      </PageSection>
                    )
                  )}
                </PageSectionWithContents>
              </GlobalFilterProvider>
            </div>

            {relatedLinksLayout === 'Sidebar' ? (
              <div className="govuk-grid-column-one-quarter-from-desktop govuk-!-margin-top-6 sticky top-2">
                <RelatedLinksWrapper layout={relatedLinksLayout} links={relatedLinks} />
              </div>
            ) : null}
          </div>

          {relatedLinksLayout === 'Footer' ? (
            <RelatedLinksWrapper layout={relatedLinksLayout} links={relatedLinks} />
          ) : null}
        </>
      </View>
    </>
  )
}
