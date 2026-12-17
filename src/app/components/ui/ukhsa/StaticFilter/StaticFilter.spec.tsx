// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck

import React from 'react'
import { useIntersectionObserver } from 'usehooks-ts'

import { useTranslation } from '@/app/i18n/client'
import { fireEvent, render, screen } from '@/config/test-utils'

import StaticFilter from './StaticFilter'

// Mock the intersection observer hook
jest.mock('usehooks-ts', () => ({
  useIntersectionObserver: jest.fn(),
}))

// Mock the translation hook
jest.mock('@/app/i18n/client', () => ({
  useTranslation: jest.fn(),
}))

const mockUseIntersectionObserver = useIntersectionObserver as jest.Mock
const mockUseTranslation = useTranslation as jest.MockedFunction<typeof useTranslation>

describe('StaticFilter', () => {
  const mockTFunction = jest.fn() as any
  mockTFunction.$TFunctionBrand = undefined

  // Simulate the filter's visibility and position within the viewport.
  // A negative bottom value indicates that the filter is above the viewport.
  const mockFilterPosition = (isIntersecting: boolean, bottom: number) => {
    mockUseIntersectionObserver.mockReturnValue({
      ref: jest.fn(),
      entry: {
        isIntersecting,
        boundingClientRect: { bottom },
      },
    })
  }

  beforeEach(() => {
    jest.clearAllMocks()

    // Set up translation mock
    mockUseTranslation.mockReturnValue({
      t: mockTFunction,
      i18n: {} as any,
      ready: true,
    })

    // Default to having scrolled past the filter so the anchor is visible
    mockFilterPosition(false, -100)

    // Set up default translations
    mockTFunction.mockImplementation((key: string) => {
      const translations: Record<string, string> = {
        'globalFilter.backToFilter': 'Back to filter',
      }
      return translations[key] || key
    })
  })

  describe('rendering', () => {
    test('should render with default props', () => {
      render(<StaticFilter />)

      const link = screen.getByRole('link')
      expect(link).toBeInTheDocument()
      expect(link).toHaveAttribute('href', '#filter')
      expect(link).toHaveTextContent('Back to filter')
    })

    test('should render with custom href', () => {
      render(<StaticFilter href="#custom-filter" />)

      const link = screen.getByRole('link')
      expect(link).toHaveAttribute('href', '#custom-filter')
    })

    test('should render with custom className', () => {
      // eslint-disable-next-line tailwindcss/no-custom-classname
      render(<StaticFilter className="custom-class" />)

      const link = screen.getByRole('link')
      expect(link).toHaveClass('custom-class')
    })

    // Verify that the filter content is no longer hidden when
    // the Back to filter anchor is displayed
    test('should always render filter children', () => {
      render(
        <StaticFilter>
          <div data-testid="filter-content">Filter Content</div>
        </StaticFilter>
      )

      expect(screen.getByTestId('filter-content')).toBeInTheDocument()
      expect(screen.getByTestId('filter-content')).toBeVisible()
    })

    // Verify that the filter is no longer sticky and has an
    // ID for the Back to filter anchor to navigate to
    test('should render a static filter with an anchor destination', () => {
      render(<StaticFilter />)

      const filter = screen.getByTestId('ukhsa-static-filter')

      expect(filter).toHaveAttribute('id', 'filter')
      expect(filter).not.toHaveClass('sticky')
    })
  })

  describe('anchor visibility', () => {
    // Prevent the anchor from appearing before the intersection
    // observer has determined the filter's position
    test('should hide the anchor before the filter position is known', () => {
      mockUseIntersectionObserver.mockReturnValue({
        ref: jest.fn(),
        entry: undefined,
      })

      render(<StaticFilter />)

      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })

    // Verify that the anchor is hidden while the filter is on screen
    test('should hide the anchor when the filter is visible', () => {
      mockFilterPosition(true, 200)

      render(<StaticFilter />)

      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })

    // Verify that the anchor does not appear before the user
    // has reached the filter
    test('should hide the anchor when the filter is below the viewport', () => {
      mockFilterPosition(false, 1500)

      render(<StaticFilter />)

      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })

    // Simulate scrolling past the filter and verify that
    // the Back to filter anchor becomes visible
    test('should show the anchor when scrolled past the filter', () => {
      mockFilterPosition(false, -100)

      render(<StaticFilter />)

      expect(screen.getByRole('link', { name: 'Back to filter' })).toBeVisible()
    })

    test('should hide the anchor when scrolling back to the filter', () => {
      const { rerender } = render(<StaticFilter />)

      // Verify that the anchor is initially visible
      expect(screen.getByRole('link')).toBeVisible()

      // Simulate scrolling back to the filter
      mockFilterPosition(true, 200)
      rerender(<StaticFilter />)

      // Verify that the anchor disappears
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })

    test('should show the anchor again when scrolling past the filter', () => {
      // Start with the filter visible
      mockFilterPosition(true, 200)

      const { rerender } = render(<StaticFilter />)

      expect(screen.queryByRole('link')).not.toBeInTheDocument()

      // Simulate scrolling past the filter again
      mockFilterPosition(false, -100)
      rerender(<StaticFilter />)

      // Verify that the anchor reappears
      expect(screen.getByRole('link')).toBeVisible()
    })
  })

  describe('anchor navigation', () => {
    test('should smoothly scroll back to the filter when clicked', () => {
      render(<StaticFilter />)

      // Mock scrollIntoView as scrolling is not supported by JSDOM
      const filter = screen.getByTestId('ukhsa-static-filter')
      filter.scrollIntoView = jest.fn()

      // Select the Back to filter anchor
      fireEvent.click(screen.getByRole('link'))

      // Verify that smooth scrolling is requested
      expect(filter.scrollIntoView).toHaveBeenCalledWith({
        behavior: 'smooth',
      })
    })
  })

  describe('CSS classes', () => {
    // Verify that the anchor retains its existing appearance
    // and focus styling
    test('should apply base CSS classes', () => {
      render(<StaticFilter />)

      const link = screen.getByRole('link')

      expect(link).toHaveClass(
        'govuk-link--no-visited-state',
        'relative',
        'inline-flex',
        'items-center',
        'bg-black',
        'text-white',
        'no-underline',
        'shadow-none',
        'ukhsa-focus',
        'focus:bg-yellow',
        'focus:text-black'
      )
    })
  })

  describe('accessibility', () => {
    test('should be focusable', () => {
      render(<StaticFilter />)

      const link = screen.getByRole('link')
      link.focus()

      expect(document.activeElement).toBe(link)
    })

    // Verify that the anchor uses a native HTML link
    // with a clear accessible label and destination
    test('should render a native anchor with an accessible label', () => {
      render(<StaticFilter />)

      const link = screen.getByRole('link', { name: 'Back to filter' })

      expect(link.tagName).toBe('A')
      expect(link).toHaveAttribute('href', '#filter')
    })
  })

  describe('translation integration', () => {
    // Verify that the new Back to filter translation key is used
    test('should call translation function with correct key', () => {
      render(<StaticFilter />)

      expect(mockTFunction).toHaveBeenCalledWith('globalFilter.backToFilter')
    })

    test('should handle missing translations gracefully', () => {
      mockTFunction.mockImplementation((key: string) => key)

      render(<StaticFilter />)

      expect(screen.getByRole('link')).toHaveTextContent('globalFilter.backToFilter')
    })
  })
})
