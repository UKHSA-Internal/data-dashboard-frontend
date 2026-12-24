import { getInitials } from './auth.utils'

test.each([
  ['Manu George', 'MG'],
  ['Adam-Manu Tom Geoorge', 'ATG'],
  ['Adam Tom Paul George', 'ATP'],
  ['Anne-Marie Smith', 'AS'],
  ['Manu', 'M'],
  ['manu george', 'MG'],
  ['  Manu    George  ', 'MG'],
  ['Émile Zola', 'ÉZ'],
])('getInitials(%j) returns %j', (name, expected) => {
  expect(getInitials(name)).toBe(expected)
})

test.each(['', '   ', null, undefined])('getInitials(%j) returns an empty string', (name) => {
  expect(getInitials(name)).toBe('')
})

test('never returns more than 3 initials', () => {
  expect(getInitials('One Two Three Four Five')).toHaveLength(3)
})
