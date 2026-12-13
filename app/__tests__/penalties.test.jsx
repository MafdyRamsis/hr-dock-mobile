import React from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import Penalties from '../penalties'
import api from '../../src/services/api'
import { ordinalText, daysText } from '../../src/utils/penalties'
import { pushTarget } from '../../src/utils/notifications'

let mockParams
jest.mock('../../src/context/LanguageContext', () => ({ useLang: () => ({ tr: en => en, ar: false, date: v => v, money: v => `EGP ${v}` }) }))
jest.mock('../../src/context/ThemeContext', () => ({ useTheme: () => ({ colors: { bg: '#F5F4F0', card: '#fff', text: '#132940', sub: '#56657A', border: '#E3E1DA' } }) }))
jest.mock('../../src/services/api', () => ({ get: jest.fn(), post: jest.fn() }))
jest.mock('expo-router', () => {
  const R = require('react')
  return { useRouter: () => ({ back: jest.fn(), push: jest.fn() }), useLocalSearchParams: () => mockParams, useFocusEffect: cb => R.useEffect(cb, [cb]) }
})

const CASE = {
  id: 'p1', type_code: 'O-01', type_name: 'Not following instructions', occurrence: 2, action: 'deduct_days', days: 1, amount: 200,
  incident_date: '2026-11-15', deduction_date: '2026-11-01', acknowledged_at: null,
  snapshot: { ladder: [{ occurrence: 1, action: 'warning' }, { occurrence: 2, action: 'deduct_days', value: 1 }] },
}

beforeEach(() => {
  mockParams = {}
  api.get.mockReset(); api.post.mockReset()
  api.get.mockResolvedValue({ data: { data: [CASE] } })
})

test('wording in English and Arabic', () => {
  expect(ordinalText(2, false)).toBe('2nd time')
  expect(ordinalText(2, true)).toBe('المرة الثانية')
  expect(daysText(2, true)).toBe('يومان')
  expect(pushTarget('penalty_issued')).toBe('/penalties')
})

test('lists my penalties and confirms receipt', async () => {
  api.post.mockResolvedValue({ data: { data: { acknowledged_at: '2026-12-13T10:00:00Z' } } })
  render(<Penalties />)
  await waitFor(() => expect(screen.getByText('Not following instructions')).toBeTruthy())
  expect(api.get).toHaveBeenCalledWith('/penalties/cases', { params: { mine: 'true' } })
  expect(screen.getByText('2nd time — Deduction from wage — EGP 200')).toBeTruthy()
  fireEvent.press(screen.getByText('Not following instructions'))
  fireEvent.press(screen.getByText('I received this notice'))
  await waitFor(() => expect(api.post).toHaveBeenCalledWith('/penalties/cases/p1/acknowledge'))
  await waitFor(() => expect(screen.getByText('Receipt confirmed.')).toBeTruthy())
})

test('opening from a push notification shows that penalty', async () => {
  mockParams = { id: 'p1' }
  render(<Penalties />)
  await waitFor(() => expect(screen.getByText('I received this notice')).toBeTruthy())
})
