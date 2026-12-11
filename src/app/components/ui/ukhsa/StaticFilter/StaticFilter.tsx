'use client'

import clsx from 'clsx'
import React, { ReactNode } from 'react'
import { useIntersectionObserver } from 'usehooks-ts'

import { useTranslation } from '@/app/i18n/client'

interface StaticFilterProps {
  href?: string
  className?: string
  children?: ReactNode
}

export default function StaticFilter({ href = '#filter', className, children }: StaticFilterProps) {
  const { t } = useTranslation('common')

  const { ref, entry } = useIntersectionObserver()

  const showBackToFilter = entry && !entry.isIntersecting && entry.boundingClientRect.bottom <= 0

  return (
    <>
      <div className="sticky top-0 z-10 flex h-0 items-start justify-end print:hidden">
        {showBackToFilter && (
          <a
            href={href}
            className={clsx(
              className,
              'govuk-link--no-visited-state govuk-!-padding-1 govuk-!-padding-right-2 govuk-!-padding-left-2 relative inline-flex items-center bg-black text-white no-underline shadow-none ukhsa-focus focus:bg-yellow focus:text-black'
            )}
            onClick={(event) => {
              event.preventDefault()
              document.getElementById('filter')?.scrollIntoView({
                behavior: 'smooth',
              })
            }}
          >
            {t('globalFilter.backToFilter')}
          </a>
        )}
      </div>

      <div ref={ref} id="filter" tabIndex={-1} className="govuk-!-margin-bottom-8" data-testid="ukhsa-static-filter">
        {children}
      </div>
    </>
  )
}
