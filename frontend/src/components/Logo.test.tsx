import { render, screen } from '@testing-library/react'
import { Logo } from './Logo'

it('incluye las variantes del logo completo y conserva el símbolo compacto', () => {
  const { rerender } = render(<Logo />)
  expect(screen.getAllByAltText('SITRAP').map(logo => logo.getAttribute('src'))).toEqual([
    '/brand/sitrap-logo.svg', '/brand/sitrap-logo-dark.svg',
  ])
  rerender(<Logo compact />)
  expect(screen.getByRole('img', { name: 'SITRAP' })).toHaveAttribute('src', '/brand/sitrap-icon.svg')
})
