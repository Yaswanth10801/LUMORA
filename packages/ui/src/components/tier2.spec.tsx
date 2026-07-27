/**
 * Tier 2 composite tests — planner.md Slice 1, Step 1.2.
 * Focus: the a11y contract (Step 1.5) and each composite's headline
 * behaviour, including acceptance test 5 (Dialog Escape + focus return).
 */

import { act, fireEvent, render, screen } from '@testing-library/react'
import { Settings } from 'lucide-react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { Accordion, AccordionItem } from './Accordion'
import { Breadcrumb } from './Breadcrumb'
import { Card, CardBody, CardFooter, CardHeader } from './Card'
import { Command, type CommandItem } from './Command'
import { Dialog } from './Dialog'
import { Drawer } from './Drawer'
import { DropdownMenu, type MenuItem } from './DropdownMenu'
import { EmptyState, ErrorState } from './EmptyState'
import { Pagination } from './Pagination'
import { Table, type TableColumn } from './Table'
import { Tab, TabList, TabPanel, Tabs } from './Tabs'
import { ToastProvider, useToast, type ToastOptions } from './Toast'
import { Tooltip } from './Tooltip'

describe('Card', () => {
  it('renders header, body, footer on the raised surface', () => {
    const { container } = render(
      <Card hoverLift>
        <CardHeader>Head</CardHeader>
        <CardBody>Body</CardBody>
        <CardFooter>Foot</CardFooter>
      </Card>,
    )
    const card = container.firstElementChild as HTMLElement
    expect(card.className).toContain('glass-2')
    expect(card.className).toContain('card--lift')
    expect(screen.getByText('Head')).toBeInTheDocument()
    expect(screen.getByText('Body')).toBeInTheDocument()
    expect(screen.getByText('Foot')).toBeInTheDocument()
  })
})

function DialogHarness() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        onClick={() => {
          setOpen(true)
        }}
      >
        Open dialog
      </button>
      <Dialog
        open={open}
        onClose={() => {
          setOpen(false)
        }}
        title="Delete roadmap"
        description="This cannot be undone."
      >
        <p>Dialog body</p>
      </Dialog>
    </>
  )
}

describe('Dialog', () => {
  it('opens as a labelled modal and locks background scroll', () => {
    render(<DialogHarness />)
    fireEvent.click(screen.getByRole('button', { name: 'Open dialog' }))
    const dialog = screen.getByRole('dialog', { name: 'Delete roadmap' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.')
    expect(document.body.style.overflow).toBe('hidden')
  })

  it('Escape closes and focus returns to the opener (acceptance test 5)', () => {
    render(<DialogHarness />)
    const opener = screen.getByRole('button', { name: 'Open dialog' })
    opener.focus()
    fireEvent.click(opener)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
    expect(document.body.style.overflow).toBe('')
  })

  it('clicking the scrim closes', () => {
    render(<DialogHarness />)
    fireEvent.click(screen.getByRole('button', { name: 'Open dialog' }))
    fireEvent.click(document.querySelector('.overlay__scrim')!)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('Drawer', () => {
  it('slides from the requested edge and closes from its button', () => {
    const onClose = vi.fn()
    render(
      <Drawer open onClose={onClose} title="Filters" side="left">
        <p>Drawer body</p>
      </Drawer>,
    )
    const drawer = screen.getByRole('dialog', { name: 'Filters' })
    expect(drawer.className).toContain('drawer--left')
    fireEvent.click(screen.getByRole('button', { name: 'Close drawer' }))
    expect(onClose).toHaveBeenCalledOnce()
  })
})

function renderMenu(onSelect = vi.fn()) {
  const items: MenuItem[] = [
    { type: 'label', label: 'Account' },
    { label: 'Settings', icon: Settings, onSelect },
    { label: 'Billing' },
    { type: 'separator' },
    { label: 'Sign out', danger: true },
  ]
  render(<DropdownMenu items={items} trigger={(props) => <button {...props}>Menu</button>} />)
  return onSelect
}

describe('DropdownMenu', () => {
  it('opens on click and focuses the first item', () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Settings' })).toHaveFocus()
  })

  it('arrow keys move focus through the items', () => {
    renderMenu()
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' })
    expect(screen.getByRole('menuitem', { name: 'Billing' })).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'End' })
    expect(screen.getByRole('menuitem', { name: 'Sign out' })).toHaveFocus()
  })

  it('selecting an item fires onSelect, closes, and returns focus', () => {
    const onSelect = renderMenu()
    const trigger = screen.getByRole('button', { name: 'Menu' })
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Settings' }))
    expect(onSelect).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('Escape closes and returns focus to the trigger', () => {
    renderMenu()
    const trigger = screen.getByRole('button', { name: 'Menu' })
    fireEvent.click(trigger)
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })
})

describe('Tooltip', () => {
  it('is wired via aria-describedby and shows instantly on focus', () => {
    render(
      <Tooltip content="Saves your work">
        <button>Save</button>
      </Tooltip>,
    )
    const tip = screen.getByRole('tooltip')
    expect(tip).not.toHaveAttribute('data-visible')
    fireEvent.focus(screen.getByRole('button', { name: 'Save' }))
    expect(tip).toHaveAttribute('data-visible')
    fireEvent.blur(screen.getByRole('button', { name: 'Save' }))
    expect(tip).not.toHaveAttribute('data-visible')
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAccessibleDescription(
      'Saves your work',
    )
  })

  it('hover waits for the delay before showing', () => {
    vi.useFakeTimers()
    const { container } = render(
      <Tooltip content="Hint" delay={300}>
        <button>Target</button>
      </Tooltip>,
    )
    const anchor = container.querySelector('.tooltip-anchor')!
    fireEvent.pointerEnter(anchor)
    expect(screen.getByRole('tooltip')).not.toHaveAttribute('data-visible')
    act(() => {
      vi.advanceTimersByTime(300)
    })
    expect(screen.getByRole('tooltip')).toHaveAttribute('data-visible')
    fireEvent.pointerLeave(anchor)
    expect(screen.getByRole('tooltip')).not.toHaveAttribute('data-visible')
    vi.useRealTimers()
  })
})

function renderTabs(variant?: 'underline' | 'pill') {
  render(
    <Tabs defaultValue="notes" {...(variant != null ? { variant } : {})}>
      <TabList aria-label="Lesson panels">
        <Tab value="notes">Notes</Tab>
        <Tab value="quiz">Quiz</Tab>
        <Tab value="cards">Cards</Tab>
      </TabList>
      <TabPanel value="notes">Notes panel</TabPanel>
      <TabPanel value="quiz">Quiz panel</TabPanel>
      <TabPanel value="cards">Cards panel</TabPanel>
    </Tabs>,
  )
}

describe('Tabs', () => {
  it('shows only the selected panel and switches on click', () => {
    renderTabs()
    expect(screen.getByRole('tab', { name: 'Notes' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Notes panel')
    fireEvent.click(screen.getByRole('tab', { name: 'Quiz' }))
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Quiz panel')
  })

  it('arrow keys move focus and activate (automatic activation)', () => {
    renderTabs()
    const first = screen.getByRole('tab', { name: 'Notes' })
    first.focus()
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'ArrowRight' })
    const second = screen.getByRole('tab', { name: 'Quiz' })
    expect(second).toHaveFocus()
    expect(second).toHaveAttribute('aria-selected', 'true')
    fireEvent.keyDown(screen.getByRole('tablist'), { key: 'End' })
    expect(screen.getByRole('tab', { name: 'Cards' })).toHaveAttribute('aria-selected', 'true')
  })

  it('supports the pill variant', () => {
    renderTabs('pill')
    expect(screen.getByRole('tablist').className).toContain('tabs--pill')
  })
})

describe('Accordion', () => {
  it('single mode: opening one closes the rest', () => {
    render(
      <Accordion type="single" defaultValue={['a']}>
        <AccordionItem value="a" title="First">
          Alpha
        </AccordionItem>
        <AccordionItem value="b" title="Second">
          Beta
        </AccordionItem>
      </Accordion>,
    )
    expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    expect(screen.getByRole('button', { name: 'First' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByRole('region', { name: 'Second' })).toHaveTextContent('Beta')
  })

  it('multiple mode: panels open independently', () => {
    render(
      <Accordion type="multiple">
        <AccordionItem value="a" title="First">
          Alpha
        </AccordionItem>
        <AccordionItem value="b" title="Second">
          Beta
        </AccordionItem>
      </Accordion>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'First' }))
    fireEvent.click(screen.getByRole('button', { name: 'Second' }))
    expect(screen.getAllByRole('region')).toHaveLength(2)
  })
})

function ToastHarness({ options }: { options: ToastOptions }) {
  const { toast } = useToast()
  return (
    <button
      onClick={() => {
        toast(options)
      }}
    >
      Fire
    </button>
  )
}

describe('Toast', () => {
  it('announces politely, then auto-dismisses', () => {
    vi.useFakeTimers()
    render(
      <ToastProvider>
        <ToastHarness options={{ title: 'Saved', variant: 'success' }} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Fire' }))
    expect(screen.getByRole('status')).toHaveTextContent('Saved')
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    vi.useRealTimers()
  })

  it('errors are assertive and toasts stack', () => {
    render(
      <ToastProvider>
        <ToastHarness options={{ title: 'Sync failed', variant: 'error', duration: 0 }} />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Fire' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fire' }))
    expect(screen.getAllByRole('alert')).toHaveLength(2)
  })

  it('runs the action and can be dismissed by hand', () => {
    const onAction = vi.fn()
    render(
      <ToastProvider>
        <ToastHarness
          options={{
            title: 'Lesson done',
            duration: 0,
            action: { label: 'Undo', onClick: onAction },
          }}
        />
      </ToastProvider>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Fire' }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(onAction).toHaveBeenCalledOnce()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

interface Row {
  id: number
  skill: string
  xp: number
}
const ROWS: Row[] = [
  { id: 1, skill: 'SQL', xp: 320 },
  { id: 2, skill: 'Docker', xp: 120 },
  { id: 3, skill: 'React', xp: 450 },
]
const COLUMNS: TableColumn<Row>[] = [
  { key: 'skill', header: 'Skill', render: (r) => r.skill, sortValue: (r) => r.skill },
  { key: 'xp', header: 'XP', render: (r) => r.xp, sortValue: (r) => r.xp, align: 'right' },
]

function bodyText() {
  return screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.textContent)
}

describe('Table', () => {
  it('sortable headers cycle asc → desc → off with aria-sort', () => {
    render(<Table columns={COLUMNS} data={ROWS} rowKey={(r) => r.id} label="Skills" />)
    const sortSkill = screen.getByRole('button', { name: 'Skill' })
    const th = sortSkill.closest('th') as HTMLElement

    fireEvent.click(sortSkill)
    expect(th).toHaveAttribute('aria-sort', 'ascending')
    expect(bodyText()[0]).toContain('Docker')

    fireEvent.click(sortSkill)
    expect(th).toHaveAttribute('aria-sort', 'descending')
    expect(bodyText()[0]).toContain('SQL')

    fireEvent.click(sortSkill)
    expect(th).not.toHaveAttribute('aria-sort')
    expect(bodyText()[0]).toContain('SQL') // original order restored
  })

  it('renders the empty slot when there is no data', () => {
    render(
      <Table
        columns={COLUMNS}
        data={[]}
        rowKey={(r: Row) => r.id}
        label="Skills"
        empty={<EmptyState title="No skills yet" />}
      />,
    )
    expect(screen.getByText('No skills yet')).toBeInTheDocument()
  })
})

describe('Pagination', () => {
  it('collapses distant pages to ellipses and marks the current page', () => {
    const onPageChange = vi.fn()
    const { container } = render(<Pagination page={5} pageCount={10} onPageChange={onPageChange} />)
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveAttribute('aria-current', 'page')
    expect(container.querySelectorAll('.pagination__gap')).toHaveLength(2)
    expect(screen.queryByRole('button', { name: 'Page 2' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Page 6' }))
    expect(onPageChange).toHaveBeenCalledWith(6)
  })

  it('disables prev on the first page and next on the last', () => {
    const noop = () => undefined
    const { rerender } = render(<Pagination page={1} pageCount={3} onPageChange={noop} />)
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
    rerender(<Pagination page={3} pageCount={3} onPageChange={noop} />)
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
  })
})

describe('Breadcrumb', () => {
  it('marks the last item as the current page', () => {
    render(
      <Breadcrumb
        items={[
          { label: 'Learn', href: '/learn' },
          { label: 'SQL', href: '/learn/sql' },
          { label: 'Joins' },
        ]}
      />,
    )
    expect(screen.getByText('Joins')).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Learn' })).toBeInTheDocument()
  })

  it('collapses the middle beyond maxItems', () => {
    render(
      <Breadcrumb
        maxItems={4}
        items={[
          { label: 'Home' },
          { label: 'Learn' },
          { label: 'Backend' },
          { label: 'SQL' },
          { label: 'Indexing' },
          { label: 'B-trees' },
        ]}
      />,
    )
    expect(screen.getByText('Home')).toBeInTheDocument()
    expect(screen.getByText('…')).toBeInTheDocument()
    expect(screen.queryByText('Learn')).not.toBeInTheDocument()
    expect(screen.getByText('B-trees')).toHaveAttribute('aria-current', 'page')
  })
})

describe('EmptyState / ErrorState', () => {
  it('renders icon + title + description + action', () => {
    render(
      <EmptyState
        icon={Settings}
        title="No roadmaps"
        description="Create your first roadmap to begin."
        action={<button>Create</button>}
      />,
    )
    expect(screen.getByText('No roadmaps')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create' })).toBeInTheDocument()
  })

  it('ErrorState alerts and retries', () => {
    const onRetry = vi.fn()
    render(<ErrorState onRetry={onRetry} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})

function CommandHarness({ items }: { items: CommandItem[] }) {
  const [open, setOpen] = useState(true)
  return (
    <Command
      open={open}
      onClose={() => {
        setOpen(false)
      }}
      items={items}
    />
  )
}

describe('Command', () => {
  const makeItems = (onSelect = vi.fn()): CommandItem[] => [
    { id: 'dash', label: 'Go to dashboard', group: 'Navigate', onSelect: vi.fn() },
    {
      id: 'settings',
      label: 'Open settings',
      keywords: ['preferences'],
      group: 'Navigate',
      onSelect,
    },
    { id: 'quiz', label: 'Start a quiz', group: 'Learn', onSelect: vi.fn() },
  ]

  it('focuses the search input and filters on keywords', () => {
    render(<CommandHarness items={makeItems()} />)
    const input = screen.getByRole('combobox', { name: 'Search commands' })
    expect(input).toHaveFocus()
    expect(screen.getAllByRole('option')).toHaveLength(3)
    fireEvent.change(input, { target: { value: 'preferences' } })
    expect(screen.getAllByRole('option')).toHaveLength(1)
    expect(screen.getByRole('option', { name: 'Open settings' })).toBeInTheDocument()
  })

  it('ArrowDown + Enter selects the active option and closes', () => {
    const onSelect = vi.fn()
    render(<CommandHarness items={makeItems(onSelect)} />)
    const input = screen.getByRole('combobox', { name: 'Search commands' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(screen.getByRole('option', { name: 'Open settings' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSelect).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('says so when nothing matches', () => {
    render(<CommandHarness items={makeItems()} />)
    fireEvent.change(screen.getByRole('combobox', { name: 'Search commands' }), {
      target: { value: 'zzz' },
    })
    expect(screen.queryAllByRole('option')).toHaveLength(0)
    expect(screen.getByText(/No results/)).toBeInTheDocument()
  })
})
