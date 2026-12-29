import type { Body } from '@/api/models/cms/Page/Body'
import type { PageResponse } from '@/api/requests/cms/getPage'
import { PageType } from '@/api/requests/cms/getPages'
import { getLandingPage, getPageById } from '@/app/utils/cms'
import { renderSection } from '@/app/utils/cms.utils'
import { render, screen } from '@/config/test-utils'
import { healthTopicsPageMock } from '@/mock-server/handlers/cms/pages/fixtures/page/health-topics'
import { landingPageMock } from '@/mock-server/handlers/cms/pages/fixtures/page/landing'

import LandingPage from './Landing'

jest.mock('@/app/utils/cms', () => ({
  getLandingPage: jest.fn(),
  getPageById: jest.fn(),
}))

jest.mock('@/app/utils/cms.utils', () => ({
  renderSection: jest.fn(),
}))

jest.mock('@/app/components/ui/ukhsa', () => ({
  View: ({ children }: { children: React.ReactNode }) => <div data-testid="view">{children}</div>,
  Announcements: ({ announcements }: { announcements: unknown[] }) => (
    <div data-testid="announcements">Announcements: {announcements.length}</div>
  ),
}))

jest.mock('@/app/components/ui/ukhsa/View/Heading/Heading', () => ({
  Heading: ({ heading }: { heading: string }) => <h1>{heading}</h1>,
}))

jest.mock('@/app/components/ui/ukhsa/View/LastUpdated/LastUpdated', () => ({
  LastUpdated: ({ lastUpdated }: { lastUpdated: string }) => <p>Last updated: {lastUpdated}</p>,
}))

jest.mock('@/app/components/ui/ukhsa/View/Description/Description', () => ({
  Description: ({ description }: { description: string }) => <div>{description}</div>,
}))

jest.mock('@/app/components/ui/ukhsa/RelatedLinks/RelatedLinksWrapper', () => ({
  RelatedLinksWrapper: ({ layout, links }: { layout: string; links: unknown[] }) => (
    <aside data-testid={`related-links-${layout.toLowerCase()}`}>Related links: {links.length}</aside>
  ),
}))

const mockedGetLandingPage = jest.mocked(getLandingPage)
const mockedGetPageById = jest.mocked(getPageById)
const mockedRenderSection = jest.mocked(renderSection)

const defaultHealthTopic = [
  {
    type: 'health_topic' as const,
    id: 'health-topic-block',
    value: { heading: 'Health topics', page: 83 },
  },
]
type RenderSectionArgs = Parameters<typeof renderSection>

const landingBody = [
  {
    id: 'section-1',
    type: 'section' as const,
    value: {
      heading: 'Popular topics',
      page_link: null,
      content: [],
    },
  },
  {
    id: 'section-2',
    type: 'section' as const,
    value: {
      heading: 'Current outbreaks',
      page_link: null,
      content: [],
    },
  },
] as unknown as Body

const baseLandingPageMock: PageResponse<PageType.Landing> = {
  ...landingPageMock,
  body: landingBody,
  related_links_layout: 'Sidebar',
  related_links: [],
  active_announcements: [],
  health_topic: defaultHealthTopic,
}

beforeEach(() => {
  jest.clearAllMocks()

  mockedGetPageById.mockResolvedValue({ ...healthTopicsPageMock, body: [] })

  mockedRenderSection.mockImplementation(((_: RenderSectionArgs[0], section: RenderSectionArgs[1]) => (
    <section key={section.id}>{section.value.heading}</section>
  )) as unknown as typeof renderSection)
})

describe('LandingPage', () => {
  test('renders heading intro content from landing CMS fields', async () => {
    mockedGetLandingPage.mockResolvedValue({
      ...baseLandingPageMock,
      title: 'About the UKHSA data dashboard',
      page_description: '<p>this is another page description</p>',
    })

    render(await LandingPage({ slug: [], searchParams: {} }))

    expect(screen.getByRole('heading', { level: 1, name: 'About the UKHSA data dashboard' })).toBeInTheDocument()
    expect(screen.getByText('<p>this is another page description</p>')).toBeInTheDocument()
  })

  test('shows related links beside heading for Sidebar layout', async () => {
    mockedGetLandingPage.mockResolvedValue({
      ...baseLandingPageMock,
      title: 'Landing page',
      page_description: '<p>Description</p>',
      related_links: [{ id: 1, title: 'Link 1', url: 'https://example.com', meta: { type: 'x' }, body: '<p>x</p>' }],
    })

    render(await LandingPage({ slug: [], searchParams: {} }))

    expect(screen.getByTestId('related-links-sidebar')).toBeInTheDocument()
    expect(screen.queryByTestId('related-links-footer')).not.toBeInTheDocument()
  })

  test('shows related links in footer for Footer layout', async () => {
    mockedGetLandingPage.mockResolvedValue({
      ...baseLandingPageMock,
      title: 'Landing page',
      page_description: '<p>Description</p>',
      related_links_layout: 'Footer',
      related_links: [{ id: 1, title: 'Link 1', url: 'https://example.com', meta: { type: 'x' }, body: '<p>x</p>' }],
    })

    render(await LandingPage({ slug: [], searchParams: {} }))

    expect(screen.getByTestId('related-links-footer')).toBeInTheDocument()
    expect(screen.queryByTestId('related-links-sidebar')).not.toBeInTheDocument()
  })

  test('renders contents links for landing sections', async () => {
    mockedGetLandingPage.mockResolvedValue({
      ...baseLandingPageMock,
      title: 'Landing page',
      page_description: '<p>Description</p>',
    })

    render(await LandingPage({ slug: [], searchParams: {} }))

    expect(screen.getByRole('link', { name: 'Popular topics' })).toHaveAttribute('href', '#popular-topics')
    expect(screen.getByRole('link', { name: 'Current outbreaks' })).toHaveAttribute('href', '#current-outbreaks')
  })

  test('does not render health topics section when health_topic is absent', async () => {
    mockedGetLandingPage.mockResolvedValue({
      ...baseLandingPageMock,
      title: 'Landing page',
      page_description: '<p>Description</p>',
      health_topic: [],
    })

    render(await LandingPage({ slug: [], searchParams: {} }))

    expect(mockedGetPageById).not.toHaveBeenCalled()
    expect(screen.queryByRole('heading', { level: 2, name: 'Health topics' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Health topics' })).not.toBeInTheDocument()
  })

  test('passes section query params to renderSection in lowercase', async () => {
    mockedGetLandingPage.mockResolvedValue({
      ...baseLandingPageMock,
      title: 'Landing page',
      page_description: '<p>Description</p>',
    })

    render(
      await LandingPage({
        slug: [],
        searchParams: { section: 'Current-Outbreaks' },
      })
    )

    expect(mockedRenderSection).toHaveBeenCalledTimes(landingBody.length)
    expect(mockedRenderSection).toHaveBeenNthCalledWith(
      1,
      ['current-outbreaks'],
      landingBody[0],
      landingPageMock.id,
      true
    )
    expect(mockedRenderSection).toHaveBeenNthCalledWith(
      2,
      ['current-outbreaks'],
      landingBody[1],
      landingPageMock.id,
      true
    )
  })
})
