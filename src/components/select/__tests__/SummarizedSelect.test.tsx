import { vi } from 'vitest'
import { ConfigProvider } from 'antd'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event'
import { SummarizedSelect } from '../SummarizedSelect'
import { readFileSync } from 'node:fs'
import path from 'node:path'

const mockOptions = [
  { label: 'Bronze Plan', value: 'bronze' },
  { label: 'Silver Plan', value: 'silver' },
  { label: 'Gold Plan', value: 'gold' },
  { label: 'Platinum Plan', value: 'platinum' },
]

const mockGroupedOptions = [
  {
    label: 'Popular Plans',
    options: [
      { label: 'Bronze Plan', value: 'bronze' },
      { label: 'Silver Plan', value: 'silver' },
    ],
  },
  {
    label: 'Premium Plans',
    options: [
      { label: 'Gold Plan', value: 'gold' },
      { label: 'Platinum Plan', value: 'platinum' },
    ],
  },
]

describe('SummarizedSelect', () => {
  describe('Basic Rendering', () => {
    it('should render correctly with default props', () => {
      const { container } = render(
        <SummarizedSelect options={mockOptions} value="" onChange={() => {}} />
      )
      expect(container).toMatchSnapshot()
    })

    it('should apply custom class names', () => {
      const { container } = render(
        <SummarizedSelect
          options={mockOptions}
          value=""
          onChange={() => {}}
          rootClassName="custom-root"
          popupClassName="custom-popup"
        />
      )
      expect(container.querySelector('.custom-root')).toBeTruthy()
    })

    it('should render with custom placeholders', () => {
      const { container } = render(
        <SummarizedSelect
          options={mockOptions}
          value=""
          onChange={() => {}}
          formControlPlaceholder="Select a plan"
          searchPlaceholder="Search plans..."
        />
      )
      expect(container).toMatchSnapshot()
    })
  })

  describe('Single Selection Mode', () => {
    it('should render with selected value', () => {
      const { container } = render(
        <SummarizedSelect
          options={mockOptions}
          value="bronze"
          onChange={() => {}}
        />
      )
      expect(container).toMatchSnapshot()
    })

    it('should call onChange with correct value when option selected', async () => {
      const mockOnChange = vi.fn()
      const user = userEvent.setup()

      render(
        <SummarizedSelect
          options={mockOptions}
          value=""
          onChange={mockOnChange}
        />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      const option = screen.getByText('Bronze Plan')
      await user.click(option)

      expect(mockOnChange).toHaveBeenCalledWith('bronze')
    })

    it('should display selected option correctly', () => {
      const { container } = render(
        <SummarizedSelect
          options={mockOptions}
          value="silver"
          onChange={() => {}}
        />
      )

      expect(container.querySelector('.ant-select-content')).toHaveTextContent(
        'Silver Plan'
      )
    })
  })

  describe('Multiple Selection Mode', () => {
    it('should render with multiple values', () => {
      const { container } = render(
        <SummarizedSelect
          multiple
          options={mockOptions}
          value={['bronze', 'silver']}
          onChange={() => {}}
          renderLabel={(count) => `${count} plans selected`}
        />
      )
      expect(container).toMatchSnapshot()
    })

    it('should show custom label from renderLabel', () => {
      const { container } = render(
        <SummarizedSelect
          multiple
          options={mockOptions}
          value={['bronze', 'silver']}
          onChange={() => {}}
          renderLabel={(count) => `${count} plans selected`}
        />
      )

      expect(container.querySelector('.ant-select-content')).toHaveTextContent(
        '2 plans selected'
      )
    })

    it('should display tags in popup when opened', async () => {
      const user = userEvent.setup()

      render(
        <SummarizedSelect
          multiple
          options={mockOptions}
          value={['bronze', 'silver']}
          onChange={() => {}}
          renderLabel={(count) => `${count} selected`}
        />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      // Tags show the option labels in the popup
      const tags = document.querySelectorAll('.ant-tag')
      expect(tags).toHaveLength(2)
      expect(tags[0]).toHaveTextContent('Bronze Plan')
      expect(tags[1]).toHaveTextContent('Silver Plan')
    })

    it('should call onChange when tag is removed', async () => {
      const mockOnChange = vi.fn()
      const user = userEvent.setup()

      render(
        <SummarizedSelect
          multiple
          options={mockOptions}
          value={['bronze', 'silver']}
          onChange={mockOnChange}
          renderLabel={(count) => `${count} selected`}
        />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      // Find and click the close button on the first tag
      const closeButton = document.querySelector('.ant-tag-close-icon')
      expect(closeButton).toBeInTheDocument()
      await user.click(closeButton as Element)

      expect(mockOnChange).toHaveBeenCalledWith(['silver'])
    })

    it('should call onChange with new array when option selected', async () => {
      const mockOnChange = vi.fn()
      const user = userEvent.setup()

      render(
        <SummarizedSelect
          multiple
          options={mockOptions}
          value={['bronze']}
          onChange={mockOnChange}
          renderLabel={(count) => `${count} selected`}
        />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      const option = screen.getByText('Silver Plan')
      await user.click(option)

      expect(mockOnChange).toHaveBeenCalledWith(['bronze', 'silver'])
    })
  })

  describe('Grouped Options', () => {
    it('should render grouped options correctly', () => {
      const { container } = render(
        <SummarizedSelect
          options={mockGroupedOptions}
          value=""
          onChange={() => {}}
        />
      )
      expect(container).toMatchSnapshot()
    })

    it('should select from grouped options', async () => {
      const mockOnChange = vi.fn()
      const user = userEvent.setup()

      render(
        <SummarizedSelect
          options={mockGroupedOptions}
          value=""
          onChange={mockOnChange}
        />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      const option = screen.getByText('Gold Plan')
      await user.click(option)

      expect(mockOnChange).toHaveBeenCalledWith('gold')
    })
  })

  describe('Shortcut group above the full list', () => {
    // A Recent group repeats two options that also appear in All, so the full
    // list stays complete.
    const recentAndAll = [
      {
        label: 'Recent',
        options: [
          { label: 'Plan 10', value: 'p10', key: 'recent-p10' },
          { label: 'plan 2', value: 'p2', key: 'recent-p2' },
        ],
      },
      {
        label: 'All',
        options: [
          { label: 'Plan 1', value: 'p1', key: 'all-p1' },
          { label: 'plan 2', value: 'p2', key: 'all-p2' },
          { label: 'Plan 10', value: 'p10', key: 'all-p10' },
          { label: 'Other', value: 'other', key: 'all-other' },
        ],
      },
    ]

    // The select trigger also renders a hidden accessibility listbox of
    // values, so its rows are read off the visible option content.
    const optionTexts = (trigger: 'select' | 'dropdown') =>
      [
        ...document.querySelectorAll(
          trigger === 'select'
            ? '.ant-select-item-option-content'
            : '[role="option"]'
        ),
      ].map((o) => o.textContent)

    const openAndSearch = async (
      props: Partial<React.ComponentProps<typeof SummarizedSelect>>,
      query: string
    ) => {
      const user = userEvent.setup()
      render(
        <SummarizedSelect
          options={recentAndAll}
          value=""
          onChange={() => {}}
          {...(props as object)}
        />
      )
      if (props.trigger === 'dropdown') {
        await user.click(screen.getByText('Select'))
      } else {
        await user.click(screen.getByRole('combobox'))
      }
      const searchInput = screen.getByPlaceholderText('Search...')
      await waitFor(() => expect(searchInput).toHaveFocus())
      if (query) await user.keyboard(query)
    }

    it.each(['select', 'dropdown'] as const)(
      'flattenOnSearch lists each match once, sorted by label (%s trigger)',
      async (trigger) => {
        await openAndSearch({ flattenOnSearch: true, trigger }, 'plan')

        expect(screen.queryByText('Recent')).not.toBeInTheDocument()
        expect(screen.queryByText('All')).not.toBeInTheDocument()
        await waitFor(() =>
          expect(optionTexts(trigger)).toEqual(['Plan 1', 'plan 2', 'Plan 10'])
        )
      }
    )

    it('keeps the groups while searching without flattenOnSearch', async () => {
      await openAndSearch({}, 'plan 2')

      expect(screen.getByText('Recent')).toBeInTheDocument()
      expect(screen.getByText('All')).toBeInTheDocument()
    })

    it('flattenOnSearch keeps the groups before anything is typed', async () => {
      await openAndSearch({ flattenOnSearch: true }, '')

      expect(screen.getByText('Recent')).toBeInTheDocument()
      expect(screen.getByText('All')).toBeInTheDocument()
    })

    it('Enter picks the first match of the flattened list', async () => {
      const onChange = vi.fn()
      await openAndSearch({ flattenOnSearch: true, onChange }, 'plan{Enter}')

      expect(onChange).toHaveBeenCalledWith('p1')
    })

    it.each(['select', 'dropdown'] as const)(
      'groupDividers marks every group after the first (%s trigger)',
      async (trigger) => {
        await openAndSearch({ groupDividers: true, trigger }, '')

        const divided = (title: string) =>
          (screen.getByText(title).closest('[class*="groupDivider"]') ??
            null) !== null
        expect(divided('Recent')).toBe(false)
        expect(divided('All')).toBe(true)
      }
    )

    it('draws no group divider by default', async () => {
      await openAndSearch({}, '')

      expect(document.querySelector('[class*="groupDivider"]')).toBeNull()
    })
  })

  describe('Search Functionality', () => {
    it('should show search input when dropdown opens', async () => {
      const user = userEvent.setup()

      render(
        <SummarizedSelect
          options={mockOptions}
          value=""
          onChange={() => {}}
          searchPlaceholder="Search plans..."
        />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      expect(screen.getByPlaceholderText('Search plans...')).toBeInTheDocument()
    })

    it('should filter options based on search text', async () => {
      const user = userEvent.setup()

      render(
        <SummarizedSelect options={mockOptions} value="" onChange={() => {}} />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      const searchInput = screen.getByPlaceholderText('Search...')
      await user.type(searchInput, 'Bronze')

      expect(screen.getByText('Bronze Plan')).toBeInTheDocument()
      expect(screen.queryByText('Silver Plan')).not.toBeInTheDocument()
    })

    it('should filter when typing into the auto-focused search without clicking it', async () => {
      const user = userEvent.setup()

      render(
        <SummarizedSelect options={mockOptions} value="" onChange={() => {}} />
      )

      await user.click(screen.getByRole('combobox'))
      const searchInput = screen.getByPlaceholderText('Search...')
      // `user.type` clicks the input first, and that mousedown keeps antd
      // from locking the option list. A real user just starts typing.
      await waitFor(() => expect(searchInput).toHaveFocus())
      await user.keyboard('bronze')

      expect(screen.getByText('Bronze Plan')).toBeInTheDocument()
      expect(screen.queryByText('Silver Plan')).not.toBeInTheDocument()
    })

    it('should filter grouped options based on search text', async () => {
      const user = userEvent.setup()

      render(
        <SummarizedSelect
          options={mockGroupedOptions}
          value=""
          onChange={() => {}}
        />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      const searchInput = screen.getByPlaceholderText('Search...')
      await user.type(searchInput, 'Gold')

      expect(screen.getByText('Gold Plan')).toBeInTheDocument()
      expect(screen.queryByText('Bronze Plan')).not.toBeInTheDocument()
    })

    it('should clear search when dropdown closes', async () => {
      const user = userEvent.setup()

      // Motion off for this case only: the assertion is about the search being
      // cleared by the close, and the close animation is what defers it.
      render(
        <ConfigProvider theme={{ token: { motion: false } }}>
          <SummarizedSelect
            options={mockOptions}
            value=""
            onChange={() => {}}
          />
        </ConfigProvider>
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      const searchInput = screen.getByPlaceholderText('Search...')
      await user.type(searchInput, 'Bronze')

      await user.click(document.body)
      // antd delivers the outside click's close on its own frame, and closing
      // is what clears the search. Clicking straight back in can land before
      // that frame and reopen without a close in between, so wait for the
      // closed state rather than assuming the click closed it.
      await waitFor(() =>
        expect(select).toHaveAttribute('aria-expanded', 'false')
      )
      await user.click(select)

      const newSearchInput = screen.getByPlaceholderText('Search...')
      expect(newSearchInput).toHaveValue('')
    })

    it.each(['{Enter}', '{Escape}'])(
      'should clear search when %s closes the dropdown',
      async (key) => {
        const user = userEvent.setup()

        render(
          <SummarizedSelect
            options={mockOptions}
            value=""
            onChange={() => {}}
          />
        )

        const select = screen.getByRole('combobox')
        await user.click(select)
        await user.type(screen.getByPlaceholderText('Search...'), 'Bronze')
        await user.keyboard(key)
        // Same as the outside-click case: wait for the close to land, since
        // the close is what clears the search.
        await waitFor(() =>
          expect(select).toHaveAttribute('aria-expanded', 'false')
        )
        await user.click(select)

        expect(screen.getByPlaceholderText('Search...')).toHaveValue('')
      }
    )

    it('should prevent propagation on search input events', async () => {
      const user = userEvent.setup()

      render(
        <SummarizedSelect options={mockOptions} value="" onChange={() => {}} />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      const searchInput = screen.getByPlaceholderText('Search...')

      await user.type(searchInput, 'test')

      expect(searchInput).toHaveValue('test')
    })
  })

  describe('Loading State', () => {
    it('should show loading spinner when loading is true', () => {
      render(
        <SummarizedSelect
          options={mockOptions}
          value=""
          onChange={() => {}}
          loading
        />
      )

      expect(screen.getByTestId('loading-spinner')).toBeInTheDocument()
      expect(screen.queryByTestId('caret-down')).not.toBeInTheDocument()
    })

    it('should show caret icon when not loading', () => {
      render(
        <SummarizedSelect
          options={mockOptions}
          value=""
          onChange={() => {}}
          loading={false}
        />
      )

      expect(screen.getByTestId('caret-down')).toBeInTheDocument()
      expect(screen.queryByTestId('loading-spinner')).not.toBeInTheDocument()
    })

    it('should render with loading state', () => {
      const { container } = render(
        <SummarizedSelect
          options={mockOptions}
          value=""
          onChange={() => {}}
          loading
        />
      )
      expect(container).toMatchSnapshot()
    })
  })

  describe('Edge Cases', () => {
    it('should handle empty options array', () => {
      const { container } = render(
        <SummarizedSelect options={[]} value="" onChange={() => {}} />
      )
      expect(container).toMatchSnapshot()
    })

    it('should handle options with undefined labels', () => {
      const optionsWithUndefinedLabel = [
        { label: undefined, value: 'test' },
        { label: 'Valid Label', value: 'valid' },
      ]

      const { container } = render(
        <SummarizedSelect
          options={optionsWithUndefinedLabel}
          value=""
          onChange={() => {}}
        />
      )
      expect(container).toMatchSnapshot()
    })

    it('should throw error when value is not string in single mode', () => {
      const mockOnChange = vi.fn()

      const TestComponent = () => {
        const handleChange = (val: string) => {
          mockOnChange(val)
        }

        return (
          <SummarizedSelect
            options={mockOptions}
            value=""
            onChange={handleChange}
          />
        )
      }

      expect(() => render(<TestComponent />)).not.toThrow()
    })

    it('should throw error when value is not array in multiple mode', () => {
      const mockOnChange = vi.fn()

      const TestComponent = () => {
        const handleChange = (val: string[]) => {
          mockOnChange(val)
        }

        return (
          <SummarizedSelect
            multiple
            options={mockOptions}
            value={[]}
            onChange={handleChange}
            renderLabel={(count) => `${count} selected`}
          />
        )
      }

      expect(() => render(<TestComponent />)).not.toThrow()
    })

    it('should handle missing option in valueToLabel function', async () => {
      const user = userEvent.setup()

      render(
        <SummarizedSelect
          multiple
          options={mockOptions}
          value={['nonexistent']}
          onChange={() => {}}
          renderLabel={(count) => `${count} selected`}
        />
      )

      const select = screen.getByRole('combobox')
      await user.click(select)

      expect(screen.getByText('nonexistent')).toBeInTheDocument()
    })
  })
  describe('Dropdown Trigger', () => {
    const renderDropdown = (
      props: Partial<React.ComponentProps<typeof SummarizedSelect>> = {}
    ) =>
      render(
        <SummarizedSelect
          trigger="dropdown"
          options={mockOptions}
          value="silver"
          onChange={() => {}}
          {...(props as object)}
        />
      )

    it('renders the selected label in a dropdown-trigger link', () => {
      renderDropdown()
      const trigger = screen.getByText('Silver Plan').closest('a')
      expect(trigger?.className).toMatch(/dropdownTrigger/)
    })

    it('is semibold by default', () => {
      renderDropdown()
      const trigger = screen.getByText('Silver Plan').closest('a')
      expect(trigger).toHaveClass('font-semibold')
    })

    it('lets a consumer weight class replace the default', () => {
      renderDropdown({ rootClassName: 'font-normal' })
      const trigger = screen.getByText('Silver Plan').closest('a')
      expect(trigger).toHaveClass('font-normal')
      expect(trigger).not.toHaveClass('font-semibold')
      expect(trigger?.className).toMatch(/dropdownTrigger/)
    })

    it('treats an arbitrary numeric weight as a weight class', () => {
      renderDropdown({ rootClassName: 'font-[450]' })
      const trigger = screen.getByText('Silver Plan').closest('a')
      expect(trigger).toHaveClass('font-[450]')
      expect(trigger).not.toHaveClass('font-semibold')
    })

    it('keeps the default beside an arbitrary font family', () => {
      renderDropdown({ rootClassName: "font-['Inter']" })
      expect(screen.getByText('Silver Plan').closest('a')).toHaveClass(
        'font-semibold'
      )
    })

    it('applies triggerWeight inline in place of the default', () => {
      renderDropdown({ triggerWeight: 450, rootClassName: 'font-book' })
      const trigger = screen.getByText('Silver Plan').closest('a')
      expect(trigger).not.toHaveClass('font-semibold')
      expect(trigger).toHaveStyle({ fontWeight: '450' })
    })

    it('keeps the default weight beside a non-weight consumer class', () => {
      renderDropdown({ rootClassName: 'font-mono' })
      expect(screen.getByText('Silver Plan').closest('a')).toHaveClass(
        'font-semibold'
      )
    })

    it('marks the selected row with the light primary background', async () => {
      const user = userEvent.setup()
      renderDropdown()
      await user.click(screen.getByText('Silver Plan'))

      const selected = await screen.findByRole('option', { selected: true })
      expect(selected).toHaveTextContent('Silver Plan')
      expect(selected.className).toContain(
        'bg-[var(--j2-color-primary-bg-hover)]'
      )
      expect(selected.className).not.toContain('text-white')

      const other = screen.getByRole('option', { name: 'Gold Plan' })
      expect(other.className).not.toContain(
        'bg-[var(--j2-color-primary-bg-hover)]'
      )
    })

    // The hover colour must be a variable base.css defines: the row used
    // `--j2-color-bg-hover`, which nothing defines, so unselected rows never
    // highlighted on hover in any dropdown-trigger select.
    it('highlights an unselected row on hover with a defined colour', async () => {
      const user = userEvent.setup()
      renderDropdown()
      await user.click(screen.getByText('Silver Plan'))

      const other = await screen.findByRole('option', { name: 'Gold Plan' })
      const hoverVar = other.className.match(
        /hover:bg-\[var\((--[a-z0-9-]+)\)\]/
      )?.[1]
      expect(hoverVar).toBe('--j2-control-item-bg-hover')
      const baseCss = readFileSync(
        path.resolve(__dirname, '../../../stylesheets/base.css'),
        'utf8'
      )
      expect(baseCss).toContain(`${hoverVar}:`)
    })
  })

  describe('Search Suffix', () => {
    const labelFilter = (onChange: (value: string) => void = () => {}) => (
      <SummarizedSelect
        searchPlaceholder="Search labels..."
        options={[
          { label: 'All labels', value: 'all' },
          { label: 'Q2 refresh', value: 'q2' },
        ]}
        value="all"
        onChange={onChange}
      />
    )

    const open = async (
      user: ReturnType<typeof userEvent.setup>,
      trigger: 'select' | 'dropdown'
    ) => {
      if (trigger === 'dropdown') {
        await user.click(screen.getByText('Silver Plan'))
      } else {
        await user.click(screen.getAllByRole('combobox')[0])
      }
    }

    it.each(['select', 'dropdown'] as const)(
      'renders in the search box with the %s trigger',
      async (trigger) => {
        const user = userEvent.setup()
        render(
          <SummarizedSelect
            trigger={trigger}
            options={mockOptions}
            value="silver"
            onChange={() => {}}
            searchSuffix={<button type="button">Scope</button>}
          />
        )
        await open(user, trigger)
        const search = screen.getByPlaceholderText('Search...')
        const suffix = screen.getByRole('button', { name: 'Scope' })
        expect(search.closest('.ant-input-affix-wrapper')).toContainElement(
          suffix
        )
      }
    )

    it('leaves the search box as it was without one', async () => {
      const user = userEvent.setup()
      render(
        <SummarizedSelect options={mockOptions} value="" onChange={() => {}} />
      )
      await open(user, 'select')
      const wrapper = screen
        .getByPlaceholderText('Search...')
        .closest('.ant-input-affix-wrapper')
      expect(wrapper?.querySelector('.bg-j2-border-secondary')).toBeNull()
    })

    it('passes a pick in a suffix select to its caller', async () => {
      // The suffix's list is still animating in when it's clicked.
      const user = userEvent.setup({
        pointerEventsCheck: PointerEventsCheckLevel.Never,
      })
      const onLabelChange = vi.fn()
      render(
        <SummarizedSelect
          trigger="dropdown"
          options={mockOptions}
          value="silver"
          onChange={() => {}}
          searchSuffix={labelFilter(onLabelChange)}
        />
      )
      await open(user, 'dropdown')
      await user.click(screen.getByRole('combobox'))
      await user.click(await screen.findByTitle('Q2 refresh'))
      expect(onLabelChange).toHaveBeenCalledWith('q2')
      // jsdom never finishes antd's open animation, so read the hidden class.
      expect(
        screen.getByPlaceholderText('Search...').closest('.ant-dropdown')
      ).not.toHaveClass('ant-dropdown-hidden')
    })
  })

  describe('Field Variant', () => {
    it('fills its container instead of measuring its label', () => {
      const { container } = render(
        <SummarizedSelect
          variant="field"
          options={mockOptions}
          value="silver"
          onChange={() => {}}
        />
      )
      const root = container.querySelector('.ant-select') as HTMLElement
      expect(root.style.width).toBe('100%')
      expect(root.className).toMatch(/fieldSelect/)
      expect(root).toHaveClass('ant-select-outlined')
    })

    it('does not turn into the filled pill when values are selected', () => {
      const { container } = render(
        <SummarizedSelect
          variant="field"
          multiple
          options={mockOptions}
          value={['silver', 'gold']}
          onChange={() => {}}
          renderLabel={(count) => `${count} selected`}
        />
      )
      const root = container.querySelector('.ant-select') as HTMLElement
      expect(root.className).not.toMatch(/isActive|hemisphericSelect/)
    })

    it('leaves the chip look on the default variant', () => {
      const { container } = render(
        <SummarizedSelect
          multiple
          options={mockOptions}
          value={['silver']}
          onChange={() => {}}
          renderLabel={(count) => `${count} selected`}
        />
      )
      const root = container.querySelector('.ant-select') as HTMLElement
      expect(root.className).toMatch(/isActive/)
      expect(root.className).toMatch(/hemisphericSelect/)
    })
  })

  describe('Dropdown Trigger props', () => {
    it('draws its rows with optionRender', async () => {
      const user = userEvent.setup()
      render(
        <SummarizedSelect
          trigger="dropdown"
          options={mockOptions}
          value="silver"
          onChange={() => {}}
          optionRender={(option) => (
            <span data-testid="chip">{option.label}</span>
          )}
        />
      )
      await user.click(screen.getByText('Silver Plan'))
      const chips = await screen.findAllByTestId('chip')
      expect(chips.map((c) => c.textContent)).toEqual([
        'Bronze Plan',
        'Silver Plan',
        'Gold Plan',
        'Platinum Plan',
      ])
    })

    it('opens its popup in getPopupContainer', async () => {
      const user = userEvent.setup()
      const container = document.createElement('div')
      document.body.appendChild(container)
      render(
        <SummarizedSelect
          trigger="dropdown"
          options={mockOptions}
          value="silver"
          onChange={() => {}}
          getPopupContainer={() => container}
        />
      )
      await user.click(screen.getByText('Silver Plan'))
      expect(
        container.querySelector('input[placeholder="Search..."]')
      ).toBeInTheDocument()
      container.remove()
    })
  })
})
