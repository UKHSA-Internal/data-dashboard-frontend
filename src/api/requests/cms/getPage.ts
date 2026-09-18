import { z } from 'zod'

import { SubTheme, Theme, Topics } from '@/api/models'
import { Body, CompositeBody, Meta, RelatedLinks, RelatedLinksLayout } from '@/api/models/cms/Page'
import { Announcements } from '@/api/models/cms/Page/Announcements'
import { FormFields } from '@/api/models/cms/Page/FormFields'
import { DataClassification } from '@/api/models/DataClassification'
import { client } from '@/api/utils/api.utils'
import { fallback } from '@/api/utils/zod.utils'
import { logger } from '@/lib/logger'

import type { PageType } from './getPages'

export type PageResponse<T> = T extends keyof PageTypeToDataMap ? z.infer<PageTypeToDataMap[T]> : never

type PageTypeToDataMap = {
  [PageType.Landing]: typeof WithLandingData
  [PageType.Feedback]: typeof withFeedbackData
  [PageType.Topic]: typeof WithTopicData
  [PageType.TopicsList]: typeof WithTopicsListData
  [PageType.Common]: typeof WithCommonData
  [PageType.Composite]: typeof WithCompositeData
  [PageType.WhatsNewParent]: typeof WithWhatsNewParentData
  [PageType.WhatsNewChild]: typeof WithWhatsNewChildData
  [PageType.MetricsParent]: typeof WithMetricsParentData
  [PageType.MetricsChild]: typeof WithMetricsChildData
  [PageType.Acknowledgement]: typeof WithAcknowledgementData
  [PageType.AuthError]: typeof WithErrorData
}

const SharedPageData = z.object({
  id: z.number(),
  title: z.string(),
  meta: Meta,
  last_published_at: z.string(),
  last_updated_at: z.string(),
  seo_change_frequency: z.number(),
  seo_priority: z.coerce.number(),
  active_announcements: Announcements.or(fallback([])).optional(),
})

const WithLandingData = SharedPageData.extend({
  sub_title: z.string().nullable().optional(),
  page_description: z.string().nullable().optional(),
  related_links: RelatedLinks.nullable().optional(),
  related_links_layout: RelatedLinksLayout.or(fallback<RelatedLinksLayout>('Sidebar')).nullable().optional(),
  body: Body,
  health_topic: z.array(
    z
      .object({
        type: z.literal('health_topic'),
        value: z.object({
          heading: z.string(),
          page: z.number(),
        }),
        id: z.string(),
      })
      .nullable()
      .optional()
  ),
  meta: Meta.extend({
    type: z.literal('home.LandingPage'),
  }),
})

const withFeedbackData = SharedPageData.extend({
  meta: Meta.extend({
    type: z.literal('forms.FormPage'),
  }),
  body: z.string(),
  form_fields: FormFields,
  confirmation_slug: z.string(),
  confirmation_panel_title: z.string(),
  confirmation_panel_text: z.string(),
  confirmation_body: z.string(),
})

const WithTopicData = SharedPageData.extend({
  body: Body,
  page_description: z.string(),
  // topic pages can be public or non-public
  is_public: z.boolean(),
  page_classification: DataClassification.or(fallback(undefined)).optional(),
  theme_name: Theme.or(fallback(undefined)).optional(),
  sub_theme_name: SubTheme.or(fallback(undefined)).optional(),
  meta: Meta.extend({
    type: z.literal('topic.TopicPage'),
  }),
  enable_area_selector: z.boolean().or(fallback(false)),
  selected_topics: z.array(Topics).or(fallback([])),
  related_links: RelatedLinks,
  related_links_layout: RelatedLinksLayout.or(fallback<RelatedLinksLayout>('Sidebar')),
  accreditation_badge: z.string().nullable().optional(),
})

const WithTopicsListData = SharedPageData.extend({
  page_description: z.string().nullable().optional(),
  body: Body,
  meta: Meta.extend({
    type: z.literal('topics_list.TopicsListPage'),
  }),
})

const WithCommonData = SharedPageData.extend({
  body: z.string(),
  meta: Meta.extend({
    type: z.literal('common.CommonPage'),
  }),
  related_links: RelatedLinks,
  related_links_layout: RelatedLinksLayout.or(fallback<RelatedLinksLayout>('Sidebar')),
})

const WithCompositeData = SharedPageData.extend({
  body: CompositeBody,
  meta: Meta.extend({
    type: z.literal('composite.CompositePage'),
  }),
  //TODO: Look into page description on all composite pages
  page_description: z.string().nullable().optional(),
  related_links: RelatedLinks,
  related_links_layout: RelatedLinksLayout.or(fallback<RelatedLinksLayout>('Sidebar')),
})

const WithWhatsNewParentData = SharedPageData.extend({
  body: z.string(),
  show_pagination: z.boolean(),
  pagination_size: z.number(),
  meta: Meta.extend({
    type: z.literal('whats_new.WhatsNewParentPage'),
  }),
  date_posted: z.string(),
})

const WithWhatsNewChildData = SharedPageData.omit({ last_published_at: true }).extend({
  body: z.string(),

  meta: Meta.extend({
    type: z.literal('whats_new.WhatsNewChildEntry'),
  }),
  additional_details: z.string(),
  badge: z
    .object({
      text: z.string(),
      colour: z.string().toLowerCase(),
    })
    .nullable(),
  date_posted: z.string(),
  last_published_at: z.string(),
})

const WithMetricsParentData = SharedPageData.extend({
  body: z.string(),
  show_pagination: z.boolean(),
  pagination_size: z.number(),
  meta: Meta.extend({
    type: z.literal('metrics_documentation.MetricsDocumentationParentPage'),
  }),
})

const WithMetricsChildData = SharedPageData.extend({
  meta: Meta.extend({
    type: z.literal('metrics_documentation.MetricsDocumentationChildEntry'),
  }),
  page_description: z.string(),
  metric_group: z.string(),
  topic: z.string(),
  metric: z.string(),
  last_published_at: z.string(),
  body: z.array(
    z.object({
      id: z.string(),
      type: z.literal('section'),
      value: z.object({
        title: z.string(),
        body: z.string(),
      }),
    })
  ),
  // metrics child pages can be public or non-public
  is_public: z.boolean(),
  page_classification: DataClassification.or(fallback(undefined)).optional(),
  theme_name: Theme.or(fallback(undefined)).optional(),
  sub_theme_name: SubTheme.or(fallback(undefined)).optional(),
})

const WithAcknowledgementData = SharedPageData.omit({
  last_published_at: true,
  last_updated_at: true,
  seo_change_frequency: true,
  seo_priority: true,
}).extend({
  meta: Meta.extend({
    type: z.literal('acknowledgement.AcknowledgementPage'),
  }),
  body: z.string(),
  terms_of_service_link_text: z.string(),
  terms_of_service_link: z.string(),
  terms_of_service_error: z.string(),
  i_agree_checkbox: z.string(),
  disagree_button: z.string(),
  agree_button: z.string(),
  last_published_at: z.string().or(fallback('')).optional(),
  last_updated_at: z.string().or(fallback('')).optional(),
  seo_change_frequency: z.number().or(fallback(5)).optional(),
  seo_priority: z.coerce.number().or(fallback(0.5)).optional(),
})

const WithErrorData = SharedPageData.extend({
  error_line: z.string(),
  error_text: z.string(),
  sub_text: z.string(),
  meta: Meta.extend({
    type: z.literal('error.ErrorPage'),
  }),
  related_links: RelatedLinks,
  related_links_layout: RelatedLinksLayout.or(fallback<RelatedLinksLayout>('Sidebar')),
})

export const responseSchema = z.union([
  WithLandingData,
  withFeedbackData,
  WithTopicData,
  WithTopicsListData,
  WithCommonData,
  WithCompositeData,
  WithWhatsNewParentData,
  WithWhatsNewChildData,
  WithMetricsParentData,
  WithMetricsChildData,
  WithAcknowledgementData,
  WithErrorData,
])

/**
 * Fetches and validates page data from the CMS using a specified page ID and type.
 * Leverages TypeScript generics and Zod schemas to ensure the returned data adheres to the expected structure
 * based on the page type. This setup provides compile-time and runtime assurances about data integrity.
 *
 * - PageResponse<T>: Dynamically infers return type based on PageType, ensuring type safety.
 * - PageTypeToDataMap: Maps PageType to corresponding Zod schemas for data validation.
 * - responseSchema: Uses Zod union to validate the API response against expected data structures.
 *
 * Designed to facilitate type-safe API interactions, enhancing data consistency and reliability.
 */

export const getPage = async <T extends PageType>(id: number) => {
  try {
    const searchParams = new URLSearchParams()
    searchParams.set('fields', 'html_url')

    const { data } = await client<PageResponse<T>>(`pages/${id}`, { searchParams })

    const result = responseSchema.safeParse(data)
    console.log('getPage result:', result)
    if (!result.success) {
      logger.error(`WhatsNewResponseSchema Zod Validation error: ${result.error}`)
    }
    return result
  } catch (error) {
    logger.error(error)
    return responseSchema.safeParse(error)
  }
}
