import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import BowlDial from './BowlDial'
afterEach(cleanup)

const sips = [
  { at: '2026-11-26T01:00:00Z', ml: 40 },
  { at: '2026-11-26T05:00:00Z', ml: 50 },
  { at: '2026-11-26T12:03:00Z', ml: 52 },
]

it('shows the total, the goal, one tick per sip and the fraction', () => {
  const { container } = render(<BowlDial totalMl={142} goalMl={200} sips={sips} />)
  expect(screen.getByText('142')).toBeInTheDocument()
  expect(screen.getByText('จาก 200 ml')).toBeInTheDocument()
  expect(screen.getAllByTestId('sip-tick')).toHaveLength(3)
  expect(container.querySelector('[data-fraction]')).toHaveAttribute('data-fraction', '0.71')
})

it('caps the arc at 1 but keeps counting the number past the goal', () => {
  const { container } = render(<BowlDial totalMl={260} goalMl={200} sips={[]} />)
  expect(screen.getByText('260')).toBeInTheDocument()
  expect(container.querySelector('[data-fraction]')).toHaveAttribute('data-fraction', '1')
})

it('shows 0 and an empty arc with no drinks', () => {
  const { container } = render(<BowlDial totalMl={0} goalMl={200} sips={[]} />)
  expect(screen.getByText('0')).toBeInTheDocument()
  expect(container.querySelector('[data-fraction]')).toHaveAttribute('data-fraction', '0')
})

it('hides the arc stroke at 0 so the round cap draws no dot', () => {
  const { container, rerender } = render(<BowlDial totalMl={0} goalMl={200} sips={[]} />)
  expect(container.querySelector('.dial-arc')).toHaveAttribute('stroke-opacity', '0')
  rerender(<BowlDial totalMl={20} goalMl={200} sips={[]} />)
  expect(container.querySelector('.dial-arc')).toHaveAttribute('stroke-opacity', '1')
})

it('keeps existing ticks mounted when a newer sip is added in front', () => {
  const { rerender } = render(<BowlDial totalMl={90} goalMl={200} sips={[sips[1], sips[0]]} />)
  const before = screen.getAllByTestId('sip-tick')
  rerender(<BowlDial totalMl={142} goalMl={200} sips={[sips[2], sips[1], sips[0]]} />)
  const after = screen.getAllByTestId('sip-tick')
  expect(after).toHaveLength(3)
  expect(after).toContain(before[0])
  expect(after).toContain(before[1])
})
