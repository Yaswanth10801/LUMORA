/**
 * Tier 1 component tests — planner.md Slice 1, Step 1.2.
 * Focus: behaviour and a11y wiring, not pixels.
 */

import { fireEvent, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Avatar, AvatarGroup } from './Avatar'
import { Badge } from './Badge'
import { Button } from './Button'
import { Checkbox, Radio, Switch } from './Checkable'
import { FormField, Label } from './FormField'
import { Input } from './Input'
import { Progress, ProgressRing } from './Progress'
import { Select } from './Select'
import { Skeleton } from './Skeleton'
import { Spinner } from './Spinner'
import { Textarea } from './Textarea'

describe('Button', () => {
  it('renders every variant and size', () => {
    const variants = ['primary', 'secondary', 'ghost', 'danger', 'link'] as const
    const sizes = ['sm', 'md', 'lg'] as const
    for (const variant of variants) {
      for (const size of sizes) {
        const { unmount } = render(
          <Button variant={variant} size={size}>
            {variant}-{size}
          </Button>,
        )
        const btn = screen.getByRole('button', { name: `${variant}-${size}` })
        expect(btn.className).toContain(`btn--${variant}`)
        expect(btn.className).toContain(`btn--${size}`)
        unmount()
      }
    }
  })

  it('fires onClick, defaults to type=button', () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Go</Button>)
    const btn = screen.getByRole('button', { name: 'Go' })
    expect(btn).toHaveAttribute('type', 'button')
    fireEvent.click(btn)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('loading state disables the button and announces busy', () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    )
    const btn = screen.getByRole('button', { name: /Save/ })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('aria-busy', 'true')
    fireEvent.click(btn)
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('Input', () => {
  it('is keyboard-typable and forwards its ref', () => {
    const ref = createRef<HTMLInputElement>()
    render(<Input ref={ref} placeholder="Email" />)
    const input = screen.getByPlaceholderText('Email')
    fireEvent.change(input, { target: { value: 'a@b.c' } })
    expect(input).toHaveValue('a@b.c')
    expect(ref.current).toBe(input)
  })

  it('error state sets aria-invalid', () => {
    render(<Input error placeholder="Name" />)
    expect(screen.getByPlaceholderText('Name')).toHaveAttribute('aria-invalid', 'true')
  })

  it('renders prefix and suffix', () => {
    render(<Input prefix={<span>P</span>} suffix={<span>S</span>} placeholder="x" />)
    expect(screen.getByText('P')).toBeInTheDocument()
    expect(screen.getByText('S')).toBeInTheDocument()
  })
})

describe('Textarea', () => {
  it('shows a live character counter', () => {
    render(<Textarea maxLength={10} showCount placeholder="Notes" />)
    const area = screen.getByPlaceholderText('Notes')
    fireEvent.change(area, { target: { value: 'hello' } })
    expect(screen.getByText('5 / 10')).toBeInTheDocument()
  })
})

describe('Select', () => {
  it('renders options and changes value', () => {
    render(
      <Select
        aria-label="Fruit"
        options={[
          { value: 'a', label: 'Apple' },
          { value: 'b', label: 'Banana' },
        ]}
      />,
    )
    const select = screen.getByRole('combobox', { name: 'Fruit' })
    fireEvent.change(select, { target: { value: 'b' } })
    expect(select).toHaveValue('b')
  })

  it('renders grouped options', () => {
    render(
      <Select
        aria-label="Skill"
        groups={[{ label: 'Backend', options: [{ value: 'sql', label: 'SQL' }] }]}
      />,
    )
    expect(screen.getByRole('group', { name: 'Backend' })).toBeInTheDocument()
  })
})

describe('Checkbox / Radio / Switch', () => {
  it('checkbox toggles via label click and supports indeterminate', () => {
    const { rerender } = render(<Checkbox label="Agree" />)
    const box = screen.getByRole('checkbox', { name: 'Agree' })
    fireEvent.click(box)
    expect(box).toBeChecked()
    rerender(<Checkbox label="Agree" indeterminate />)
    expect((box as HTMLInputElement).indeterminate).toBe(true)
  })

  it('radios in a group are mutually exclusive', () => {
    render(
      <>
        <Radio name="g" value="1" label="One" />
        <Radio name="g" value="2" label="Two" />
      </>,
    )
    const one = screen.getByRole('radio', { name: 'One' })
    const two = screen.getByRole('radio', { name: 'Two' })
    fireEvent.click(one)
    expect(one).toBeChecked()
    fireEvent.click(two)
    expect(one).not.toBeChecked()
    expect(two).toBeChecked()
  })

  it('switch has role=switch and toggles', () => {
    render(<Switch label="Dark mode" />)
    const sw = screen.getByRole('switch', { name: 'Dark mode' })
    fireEvent.click(sw)
    expect(sw).toBeChecked()
  })

  it('disabled controls carry native disabled semantics', () => {
    // jsdom's synthetic click does not implement the browser's disabled
    // activation blocking, so assert the contract we actually ship: a real
    // disabled <input> (browsers block clicks on it natively) plus the
    // disabled-state class on the wrapper.
    const { container } = render(<Checkbox label="Locked" disabled />)
    const box = screen.getByRole('checkbox', { name: 'Locked' })
    expect(box).toBeDisabled()
    expect(box).not.toBeChecked()
    expect(container.querySelector('.check--disabled')).not.toBeNull()
  })
})

describe('Label / FormField', () => {
  it('wires label, helper, and control together', () => {
    render(
      <FormField label="Email" helper="Work email preferred">
        <Input placeholder="you@company.com" />
      </FormField>,
    )
    const input = screen.getByLabelText('Email')
    expect(input).toBe(screen.getByPlaceholderText('you@company.com'))
    expect(input).toHaveAccessibleDescription('Work email preferred')
  })

  it('error replaces helper, marks control invalid, announces via alert', () => {
    render(
      <FormField label="Email" helper="hidden when error" error="Required field">
        <Input />
      </FormField>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Required field')
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByText('hidden when error')).not.toBeInTheDocument()
  })

  it('Label shows the required marker', () => {
    render(<Label required>Name</Label>)
    expect(screen.getByText('*')).toBeInTheDocument()
  })
})

describe('Badge', () => {
  it('renders variants with dot and pill modifiers', () => {
    render(
      <Badge variant="success" dot pill>
        Mastered
      </Badge>,
    )
    const badge = screen.getByText('Mastered')
    expect(badge.className).toContain('badge--success')
    expect(badge.className).toContain('badge--pill')
  })
})

describe('Avatar', () => {
  it('falls back to initials when the image fails', () => {
    render(<Avatar src="broken.png" name="Ada Lovelace" />)
    fireEvent.error(screen.getByRole('img', { name: 'Ada Lovelace' }).querySelector('img')!)
    expect(screen.getByText('AL')).toBeInTheDocument()
  })

  it('renders initials directly without src, and groups stack', () => {
    render(
      <AvatarGroup>
        <Avatar name="Grace Hopper" />
        <Avatar name="Alan Turing" />
      </AvatarGroup>,
    )
    expect(screen.getByText('GH')).toBeInTheDocument()
    expect(screen.getByText('AT')).toBeInTheDocument()
  })
})

describe('Spinner / Progress', () => {
  it('spinner announces itself as status', () => {
    render(<Spinner label="Loading modules" />)
    expect(screen.getByRole('status', { name: 'Loading modules' })).toBeInTheDocument()
  })

  it('linear progress exposes value and clamps out-of-range', () => {
    render(<Progress value={140} label="Course" />)
    expect(screen.getByRole('progressbar', { name: 'Course' })).toHaveAttribute(
      'aria-valuenow',
      '100',
    )
  })

  it('progress ring exposes value', () => {
    render(<ProgressRing value={68} label="Module" />)
    expect(screen.getByRole('progressbar', { name: 'Module' })).toHaveAttribute(
      'aria-valuenow',
      '68',
    )
  })

  it('progress ring renders defs when gradient is configured', () => {
    const { container } = render(
      <ProgressRing
        value={45}
        label="Gradient Module"
        gradient={{ id: 'test-grad-id', from: '#38bdf8', to: '#818cf8' }}
      />,
    )
    expect(container.querySelector('#test-grad-id')).toBeInTheDocument()
    const bar = container.querySelector('.progress-ring__bar')
    expect(bar).toHaveAttribute('stroke', 'url(#test-grad-id)')
  })
})

describe('Skeleton', () => {
  it('is aria-hidden and shaped', () => {
    const { container } = render(<Skeleton shape="circle" />)
    const el = container.firstElementChild as HTMLElement
    expect(el).toHaveAttribute('aria-hidden', 'true')
    expect(el.className).toContain('skeleton--circle')
  })
})
