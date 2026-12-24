import { ComponentProps } from 'react'

import { serverSignOut } from '@/app/api/auth/auth.actions'
import { clearAcknowledgementMarker } from '@/app/utils/acknowledgement.utils'
import { fireEvent, render } from '@/config/test-utils'

import MenuBarContent from './MenuBarContent'

jest.mock('@/app/api/auth/auth.actions', () => ({ serverSignOut: jest.fn() }))
jest.mock('@/app/utils/acknowledgement.utils', () => ({ clearAcknowledgementMarker: jest.fn() }))
jest.mock('@/app/hooks/useNavigationEvent', () => ({ useNavigationEvent: jest.fn() }))

const items: ComponentProps<typeof MenuBarContent>['items'] = [
  { type: 'link', id: '1', value: { title: 'Topics', page: 1, html_url: '/topics' } },
  { type: 'link', id: '2', value: { title: 'About', page: 2, html_url: '/about' } },
]

const username = 'Adam Tom Paul George'

beforeEach(() => {
  jest.mocked(serverSignOut).mockClear()
  jest.mocked(clearAcknowledgementMarker).mockClear()
})

// The component renders a desktop and a mobile copy, and jsdom does not apply CSS,
// so signed-in elements appear twice in the DOM.

test('renders the user initials in the desktop and mobile menus when signed in', () => {
  const { getAllByText } = render(<MenuBarContent items={items} isSignedIn username={username} />)

  expect(getAllByText('ATP')).toHaveLength(2)
})

test('announces who is signed in to screen readers', () => {
  const { getAllByText } = render(<MenuBarContent items={items} isSignedIn username={username} />)

  expect(getAllByText(`Signed in as ${username}`)).toHaveLength(2)
})

test('limits the initials to 3 characters', () => {
  const { getAllByText } = render(<MenuBarContent items={items} isSignedIn username="One Two Three Four Five" />)

  expect(getAllByText('OTT')).toHaveLength(2)
})

test.each([undefined, '', '   '])('does not announce a name when the username is %j', (name) => {
  const { queryByText } = render(<MenuBarContent items={items} isSignedIn username={name} />)

  expect(queryByText(/Signed in as\s*\S/)).not.toBeInTheDocument()
})

test('clears the acknowledgement marker and signs out when sign out is clicked', () => {
  const { getAllByRole } = render(<MenuBarContent items={items} isSignedIn username={username} />)

  fireEvent.click(getAllByRole('button', { name: 'Sign out' })[0])

  expect(clearAcknowledgementMarker).toHaveBeenCalledTimes(1)
  expect(serverSignOut).toHaveBeenCalledTimes(1)
})

test('does not render initials, announcement or sign out button when signed out', () => {
  const { queryByText, queryByRole } = render(<MenuBarContent items={items} isSignedIn={false} />)

  expect(queryByText('ATP')).not.toBeInTheDocument()
  expect(queryByText(/Signed in as/)).not.toBeInTheDocument()
  expect(queryByRole('button', { name: 'Sign out' })).not.toBeInTheDocument()
})
