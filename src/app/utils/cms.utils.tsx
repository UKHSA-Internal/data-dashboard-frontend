import kebabCase from 'lodash/kebabCase'
import Link from 'next/link'
import { Fragment, Suspense } from 'react'
import { z } from 'zod'

import { Body, CardTypes, CompositeBody } from '@/api/models/cms/Page'
import { Blocks } from '@/api/models/cms/Page/Blocks'
import { DataClassification } from '@/api/models/DataClassification'
import ClassificationBanner from '@/app/components/ui/ukhsa/ClassificationBanner/ClassificationBanner'
import { List } from '@/app/components/ui/ukhsa/List/List'
import { ListItemArrow, ListItemArrowLink, ListItemArrowParagraph } from '@/app/components/ui/ukhsa/List/ListItemArrow'
import { getPath } from '@/app/utils/cms/slug'
import { getShowLessURL } from '@/app/utils/show-more.utils'
import { authEnabled } from '@/config/constants'

import {
  ButtonExternal,
  ButtonInternal,
  ChartCardSection,
  CodeBlock,
  Headline,
  HeadlineNumbersRowCard,
  Percentage,
  PopularTopicsCard,
  RichText,
  TextCard,
  Trend,
  WeatherHealthAlertCard,
} from '../components/cms'
import { ChartRowCardContent } from '../components/cms/ChartRowCardContent/ChartRowCardContent'
import { ChartRowCard } from '../components/ui/ukhsa'
import SubplotFilterCardContainer from '../components/ui/ukhsa/FilterLinkedCards/SubplotFilterCardContainer'
import TimeSeriesFilterCardsContainer from '../components/ui/ukhsa/FilterLinkedCards/TimeSeriesFilterCardsContainer'
import { ListItem } from '../components/ui/ukhsa/List/ListItem'
import { GlobalFilterLinkedMap } from '../features/global-filter'

// TODO: Move this file into cms folder

export const renderSection = async (
  showMoreSections: string[],
  { id, value: { heading, content, footer, page_link: pageLink } }: z.infer<typeof Body>[number],
  pageId: number,
  enableShowMore = true,
  isPublic: boolean = true,
  dataClassification: DataClassification | undefined = undefined
) => {
  const sectionFilterKey = String(id ?? heading ?? '')

  return (
    <div
      id={kebabCase(heading)}
      key={id}
      className="govuk-!-margin-bottom-9 govuk-!-margin-top-4"
      data-testid={`section-${kebabCase(heading)}`}
      data-topics-list-section-key={sectionFilterKey || undefined}
      role="region"
      aria-label={heading}
    >
      <h2 className="govuk-heading-l govuk-!-margin-bottom-4">
        {pageLink ? (
          <Link
            href={getPath(pageLink)}
            className="govuk-link--no-visited-state govuk-link ukhsa-section-chevron ukhsa-section-link inline-block no-underline hover:underline"
          >
            {heading}
          </Link>
        ) : (
          heading
        )}
      </h2>

      {content.map((item) =>
        renderCard(heading, showMoreSections, item, pageId, enableShowMore, isPublic, dataClassification)
      )}

      {enableShowMore && showMoreSections.includes(kebabCase(heading)) ? (
        <div className="mt-3">
          <Link
            className="govuk-link--no-visited-state bg-fill_arrow_up_blue bg-no-repeat"
            href={await getShowLessURL(showMoreSections, kebabCase(heading))}
            prefetch
          >
            <span className="pl-4">Show Less</span>
          </Link>
        </div>
      ) : null}

      {footer &&
        footer.map(({ value }) => {
          const href = value.link.external_url
            ? value.link.external_url
            : value.link.page
              ? getPath(value.link.page)
              : null

          return (
            <div className="mt-3 flex items-center gap-2" key={value.badge_label}>
              <div className="govuk-tag govuk-tag--blue">{value.badge_label}</div>
              <span className="govuk-body mb-0">{value.text}</span>

              {href ? (
                <Link href={href} prefetch className="govuk-link govuk-link--no-visited-state">
                  {value.link.link_display_text}
                </Link>
              ) : (
                <span className="govuk-body">{value.link.link_display_text}</span>
              )}
            </div>
          )
        })}
    </div>
  )
}

export const renderCard = (
  heading: string,
  showMoreSections: string[],
  { type, value, id }: z.infer<typeof CardTypes>,
  pageId: number,
  enableShowMore = true,
  isPublic: boolean,
  pageClassification: DataClassification | undefined
) => {
  return (
    <div key={id}>
      {type === 'text_card' && <TextCard value={value} />}

      {type === 'headline_numbers_row_card' && <HeadlineNumbersRowCard value={value} isPublic={isPublic} />}

      {type === 'popular_topics_card' && (
        <PopularTopicsCard value={value} isPublic={isPublic} dataClassification={pageClassification} />
      )}

      {type === 'chart_row_card' &&
        (() => {
          const content = (
            <ChartRowCard>
              <ChartRowCardContent
                value={value}
                pageId={pageId}
                isPublic={isPublic}
                dataClassification={pageClassification}
              />
            </ChartRowCard>
          )

          return authEnabled && isPublic === false ? (
            <Suspense
              fallback={
                // eslint-disable-next-line tailwindcss/no-custom-classname
                <div className="govuk-body govuk-!-margin-bottom-6 chartLoader" aria-busy="true" role="status">
                  Loading chart
                </div>
              }
            >
              {content}
            </Suspense>
          ) : (
            content
          )
        })()}

      {type === 'filter_linked_map' && <GlobalFilterLinkedMap type={type} value={value} id={id} />}

      {type === 'filter_linked_sub_plot_chart_template' && (
        <SubplotFilterCardContainer
          isPublic={isPublic}
          dataClassification={pageClassification}
          authEnabled={authEnabled}
        />
      )}

      {type === 'filter_linked_time_series_chart_template' && (
        <TimeSeriesFilterCardsContainer
          isPublic={isPublic}
          dataClassification={pageClassification}
          authEnabled={authEnabled}
        />
      )}

      {type === 'chart_card_section' && (
        <ChartCardSection
          value={value}
          heading={heading}
          showMoreSections={showMoreSections}
          enableShowMore={enableShowMore}
          isPublic={isPublic}
          dataClassification={pageClassification}
        />
      )}

      {type === 'weather_health_alert_card' && <WeatherHealthAlertCard value={value} topicFilterId={id} />}
    </div>
  )
}

export const renderBlock = (
  {
    id,
    type,
    value,
    date_prefix,
    headingClassName,
  }: z.infer<typeof Blocks>[number] & { date_prefix: string; headingClassName?: string },
  isPublic?: boolean
) => (
  <div key={id}>
    {type === 'percentage_number' && <Percentage data={value} datePrefix={date_prefix} isPublic={isPublic} />}
    {type === 'headline_number' && <Headline data={value} datePrefix={date_prefix} isPublic={isPublic} />}
    {type === 'trend_number' && (
      <Trend data={value} datePrefix={date_prefix} isPublic={isPublic} headingClassName={headingClassName} />
    )}
  </div>
)

export const renderCompositeBlock = ({ id, type, value }: CompositeBody[number]) => (
  <Fragment key={id}>
    {type === 'text' && <RichText>{value}</RichText>}

    {type === 'internal_button' && (
      <ButtonInternal
        id={id}
        label={value.text}
        endpoint={value.endpoint}
        method={value.method}
        variant={value.button_type}
        className="govuk-!-margin-bottom-6"
      />
    )}

    {type === 'external_button' && (
      <ButtonExternal
        label={value.text}
        href={value.url}
        icon={value.icon}
        type={value.button_type}
        className="govuk-!-margin-bottom-6"
      />
    )}

    {type === 'code_block' && (
      <CodeBlock
        heading={value.heading}
        snippets={value.content.map(({ id, value: { language, code } }) => ({ id, language, code }))}
      />
    )}

    {type === 'internal_page_links' &&
      (() => {
        const authorisedLinks =
          value?.filter((link): link is NonNullable<typeof link> => {
            if (!link?.value) return false
            return !('is_authorised' in link.value) || link.value.is_authorised === true
          }) ?? []

        if (authorisedLinks.length === 0) return null

        return (
          <List>
            <hr className="govuk-section-break govuk-section-break--m govuk-section-break--visible" />
            {authorisedLinks.map(({ id, value }) => (
              <ListItem key={id} spacing="m">
                <ListItemArrow>
                  <ListItemArrowLink href={getPath(value.page)}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
                      {value.title}
                      {value.page_classification && (
                        <ClassificationBanner size="small" level={value.page_classification} />
                      )}
                    </span>
                  </ListItemArrowLink>
                  <ListItemArrowParagraph>{value.sub_title}</ListItemArrowParagraph>
                </ListItemArrow>
              </ListItem>
            ))}
          </List>
        )
      })()}
  </Fragment>
)
