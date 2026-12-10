import {
  ConfigProvider,
  Dropdown as AntdDropdown,
  Select,
  Spin,
  Input,
  SelectProps,
  InputRef,
  Typography,
} from 'antd'
import { DefaultOptionType, type RefSelectProps } from 'antd/es/select'
import { Fragment, useState, useMemo, useRef, useEffect } from 'react'
import { LoadingOutlined } from '@ant-design/icons'
import { CaretDownIcon, MagnifyingGlassIcon } from '@phosphor-icons/react'
import { Tag } from '../tag'
import cx from 'classnames'

import styles from './SummarizedSelect.module.css'

type Option = DefaultOptionType
type OptionWithLogo = Option & {
  logo: React.ReactNode
}

type GroupOption = {
  label: string
  options: Option[]
  className?: string
}

export type SelectOption = Option | GroupOption | OptionWithLogo

export type SummarizedSelectVariant =
  SelectProps['variant'] | 'headlined' | 'field'

export type SummarizedSelectTrigger = 'select' | 'dropdown'

type BaseProps = Omit<
  SelectProps<string | string[], SelectOption>,
  'mode' | 'value' | 'onChange' | 'variant'
> & {
  searchPlaceholder?: string
  formControlPlaceholder?: string
  rootClassName?: string
  popupClassName?: string
  /**
   * Look of the `'select'` trigger.
   * - antd's own variants (`'outlined'`, `'borderless'`, ...): the filter-chip
   *   look. It sizes to its label and turns into a filled pill once a
   *   multiple select has values.
   * - `'headlined'`: a page-title select.
   * - `'field'`: a plain form field. It fills its container and keeps the
   *   same look whatever is selected, so it lines up with the inputs and
   *   selects around it in a form row.
   */
  variant?: SummarizedSelectVariant
  /**
   * Shape of the control that opens the popup.
   * - `'select'` (default): antd Select, styled by `variant`.
   * - `'dropdown'`: antd Dropdown with a text target (label + caret), for
   *   breadcrumbs and inline switchers. Semibold primary text with a duotone
   *   caret. A Tailwind weight utility on `rootClassName` (`font-normal`,
   *   `font-[450]`) replaces the default; for any other weight, use
   *   `triggerWeight`. Ignores `variant`. Of antd's Select props it takes
   *   `optionRender` (for its rows) and `getPopupContainer`.
   */
  trigger?: SummarizedSelectTrigger
  /**
   * The `'dropdown'` trigger's font weight, e.g. `400` or `'normal'`.
   * Replaces the semibold default and wins over any class. Use it for a
   * weight `rootClassName` can't express as a Tailwind weight utility.
   */
  triggerWeight?: React.CSSProperties['fontWeight']
  defaultOpen?: boolean
  /**
   * While searching, list the matches as one list sorted by label: groups are
   * dropped, and a value that appears in more than one group shows once. Lets
   * a list that repeats options in a shortcut group (Recent, say) above the
   * full list search as a single list. Groups come back when the search is
   * cleared.
   */
  flattenOnSearch?: boolean
  /**
   * `false` opens the `'select'` trigger's list at the top every time instead
   * of scrolled to the selected option, for a list whose first rows matter
   * more than where the selection is. The `'dropdown'` trigger always opens
   * at the top.
   */
  scrollToSelectedOnOpen?: boolean
  /** A line between option groups, above the title of every group after the first. */
  groupDividers?: boolean
  /**
   * A control at the right end of the popup's search box, after a short
   * divider, in both triggers. For a control that sets the scope of the search,
   * such as a second select that filters the options. Its own popups open
   * inside this popup, and picking from them or pressing Escape there leaves
   * this popup open with focus back in the search box.
   */
  searchSuffix?: React.ReactNode

  loading?: boolean
}

type SingleProps = {
  multiple?: false
  renderLabel?: undefined
  value: string | undefined
  onChange: (newValue: string) => void
}

type MultiProps = {
  multiple: true
  renderLabel: (count: number) => string
  value: string[]
  onChange: (newValue: string[]) => void
}

export type Props = BaseProps & (SingleProps | MultiProps)

const isGroupOption = (option: SelectOption): option is GroupOption => {
  return 'options' in option
}

const getAllOptions = (options: SelectOption[] | undefined): Option[] => {
  if (!options) return []

  return options.flatMap((option) =>
    isGroupOption(option) ? option.options : [option]
  )
}

const byLabel = (a: Option, b: Option) =>
  String(a.label ?? '').localeCompare(String(b.label ?? ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  })

/** One entry per value, the first one seen, sorted by label. */
const flattenAndSort = (options: SelectOption[]): Option[] => {
  const seen = new Set<unknown>()
  return getAllOptions(options)
    .filter((option) => {
      if (seen.has(option.value)) return false
      seen.add(option.value)
      return true
    })
    .sort(byLabel)
}

const withGroupDividers = (options: SelectOption[]): SelectOption[] => {
  let groupsSeen = 0
  return options.map((option) => {
    if (!isGroupOption(option)) return option
    groupsSeen += 1
    return groupsSeen === 1
      ? option
      : {
          ...option,
          className: cx(option.className, styles.groupDivider),
        }
  })
}

const filterOptions = (
  options: SelectOption[] | undefined,
  searchValue: string
): SelectOption[] => {
  if (!options) return []
  if (!searchValue) return options

  return options
    .map((option) => {
      if (isGroupOption(option)) {
        const filteredSubOptions = option.options.filter((subOption) =>
          subOption.label
            ?.toString()
            .toLowerCase()
            .includes(searchValue.toLowerCase())
        )
        return filteredSubOptions.length > 0
          ? { ...option, options: filteredSubOptions }
          : null
      } else {
        return option.label
          ?.toString()
          .toLowerCase()
          .includes(searchValue.toLowerCase())
          ? option
          : null
      }
    })
    .filter((option): option is SelectOption => option !== null)
}

/**
 * An unprefixed Tailwind font-weight utility: a named weight (`font-normal`,
 * `font-bold`) or an arbitrary numeric one (`font-[450]`). Arbitrary values
 * must be numeric, since `font-['Inter']` sets the family. Custom weight names
 * can't be told apart from family names, so they need `triggerWeight`.
 */
const WEIGHT_CLASS =
  /(^|\s)font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black|\[\d+\])(\s|$)/

const hasWeightClass = (className?: string) =>
  Boolean(className && WEIGHT_CLASS.test(className))

/**
 * Puts the option list back at the top each time it opens and each time it is
 * rebuilt for a search. antd scrolls to the selected option from a timeout
 * started in the list's own effect. This wraps the list, so its effect runs
 * after that one and its timeout lands last. It keys off a count of opens, not
 * the open flag: antd does not re-render a closed popup, so the flag it sees
 * can stay `true` from one open to the next.
 */
const OpenAtTop = ({
  openCount,
  selectRef,
  children,
}: {
  openCount: number
  selectRef: React.RefObject<RefSelectProps | null>
  children: React.ReactElement
}) => {
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      selectRef.current?.scrollTo({ index: 0, align: 'top' })
    })
    return () => clearTimeout(timeoutId)
  }, [openCount, selectRef])
  return children
}

export function SummarizedSelect({
  searchPlaceholder,
  formControlPlaceholder,
  loading,
  multiple,
  value,
  onChange,
  options,
  renderLabel,
  rootClassName,
  popupClassName,
  variant,
  trigger = 'select',
  triggerWeight,
  defaultOpen = false,
  flattenOnSearch = false,
  scrollToSelectedOnOpen = true,
  groupDividers = false,
  searchSuffix,
  ...props
}: Props) {
  const isHeadline = variant === 'headlined'
  const isField = variant === 'field'
  const antVariant = isHeadline ? 'borderless' : isField ? 'outlined' : variant
  const isChip = !isField && variant !== 'underlined' && !isHeadline
  const [searchValue, setSearchValue] = useState('')
  const [focusTrigger, setFocusTrigger] = useState(defaultOpen ? 1 : 0)
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const inputRef = useRef<InputRef>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const selectRef = useRef<RefSelectProps>(null)
  const measureSpanRef = useRef<HTMLSpanElement>(null)
  const [measuredWidth, setMeasuredWidth] = useState<number>()

  const displayText = useMemo(() => {
    if (multiple && value.length > 0) {
      return renderLabel(value.length)
    }
    if (!multiple && value) {
      const option = getAllOptions(options).find((opt) => opt.value === value)
      return option ? String(option.label) : String(value)
    }
    return formControlPlaceholder ?? ''
  }, [multiple, value, options, renderLabel, formControlPlaceholder])

  useEffect(() => {
    if (!measureSpanRef.current) return
    // padding (22px = 11px each side) + arrow (18px) + border (6px)
    setMeasuredWidth(Math.ceil(measureSpanRef.current.offsetWidth) + 46)
  }, [displayText])

  useEffect(() => {
    if (focusTrigger > 0) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTimeout(() => {
            // `preventScroll`: on first open the popup is still at its initial
            // spot when this runs, and a plain focus scrolls the page to it.
            inputRef.current?.focus({ cursor: 'end', preventScroll: true })
          }, 100)
        })
      })
    }
  }, [focusTrigger])

  const filteredOptions = useMemo(() => {
    const filtered = filterOptions(options, searchValue)
    if (flattenOnSearch && searchValue) return flattenAndSort(filtered)
    return groupDividers ? withGroupDividers(filtered) : filtered
  }, [searchValue, options, flattenOnSearch, groupDividers])

  const flatFilteredOptions = useMemo(() => {
    return getAllOptions(filteredOptions)
  }, [filteredOptions])

  // The values on show, so the list can be rebuilt when they change while
  // the popup is open (a filter in `searchSuffix`, say). Keyed on content, not
  // on the array, since callers often build `options` afresh each render.
  const shownValues = useMemo(
    () => flatFilteredOptions.map((o) => String(o.value)).join('\u0000'),
    [flatFilteredOptions]
  )

  const allFlatOptions = useMemo(() => {
    return getAllOptions(options)
  }, [options])

  const handleTagClose = (removedValue: string) => {
    if (!multiple) return

    onChange(value.filter((x) => x !== removedValue))
  }

  const handleToggleAll = () => {
    if (!multiple) return

    const allFilteredValues = getAllOptions(filteredOptions).map(
      (opt) => opt.value as string
    )
    const someSelected = allFilteredValues.some((val) => value.includes(val))

    if (someSelected) {
      onChange(value.filter((val) => !allFilteredValues.includes(val)))
    }
  }

  const handleSelectFirstOption = () => {
    if (flatFilteredOptions.length === 0) return

    const firstOption = flatFilteredOptions[0]
    if (!firstOption) return

    const optionValue = firstOption.value as string

    if (multiple) {
      if (value.includes(optionValue)) {
        onChange(value.filter((v) => v !== optionValue))
      } else {
        onChange([...value, optionValue])
      }
    } else {
      onChange(optionValue)
      handleOpenChange(false)
    }
  }

  const handleOptionClick = (optionValue: string) => {
    if (multiple) {
      if (value.includes(optionValue)) {
        onChange(value.filter((v) => v !== optionValue))
      } else {
        onChange([...value, optionValue])
      }
    } else {
      onChange(optionValue)
      handleOpenChange(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Allow these navigation keys to bubble up to Select's native keyboard handler
    const navigationKeys = ['ArrowUp', 'ArrowDown']

    // Handle Enter - select first filtered option (custom behavior)
    if (e.key === 'Enter') {
      e.preventDefault()
      e.stopPropagation()
      handleSelectFirstOption()
      return
    }

    // Handle Escape - close dropdown (custom behavior)
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      handleOpenChange(false)
      return
    }

    // For arrow keys, prevent cursor movement but allow propagation to Select
    if (navigationKeys.includes(e.key)) {
      e.preventDefault() // Prevents cursor from moving to start/end of input text
      // Do NOT call stopPropagation() - let event bubble to Select component
      return
    }

    // For all other keys (including Backspace), stop propagation
    // This prevents backspace from removing tags in multiple mode
    e.stopPropagation()
  }

  const optionRender: NonNullable<
    SelectProps<string | string[], SelectOption>['optionRender']
  > = (option) => {
    if ('logo' in option.data && option.data.logo) {
      return (
        <div className="flex items-center gap-2">
          <div className="h-4 shrink-0">{option.data.logo}</div>
          <span className="overflow-ellipsis overflow-hidden">
            {option.label}
          </span>
        </div>
      )
    }
    return <div>{option.label}</div>
  }

  // A pick or a key in the suffix leaves focus nowhere, which would close this
  // popup, so focus goes back to the search box.
  const focusSearch = () =>
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }))

  // Events from the suffix's own popups reach this span through React's tree,
  // although those popups render elsewhere in the DOM.
  const renderSearchSuffix = () =>
    searchSuffix ? (
      <span
        className="flex items-center gap-2"
        // The search box focuses itself on any click inside it, which would
        // pull focus out of the suffix and close its popup as it opens.
        onClick={(e) => {
          e.stopPropagation()
          const target = e.target as HTMLElement
          // A pick closes the suffix's list and focus goes nowhere, which
          // would close this popup too.
          if (target.closest('.ant-select-item-option, [role="option"]')) {
            focusSearch()
          }
        }}
        // Escape closes only the suffix's list, and Enter picks in it. Both
        // are caught on the way down, since a select in the suffix stops them
        // before they would bubble here.
        onKeyDownCapture={(e) => {
          if (e.key === 'Escape' || e.key === 'Enter') focusSearch()
        }}
        // Enter and typing never reach this select.
        onKeyDown={(e) => e.stopPropagation()}
      >
        <span aria-hidden className="h-4 w-px bg-j2-border-secondary" />
        <ConfigProvider
          getPopupContainer={() => popupRef.current ?? document.body}
        >
          {searchSuffix}
        </ConfigProvider>
      </span>
    ) : undefined

  const popupRender = (menu: React.ReactElement) => {
    const valueToLabel = (val: string) => {
      const option = allFlatOptions.find((opt) => opt.value === val)
      return option ? (option.label as string) : val
    }

    return (
      <div ref={popupRef} className={cx({ relative: searchSuffix != null })}>
        <div className="mb-2 px-2 pb-2 border-b -mx-1 mt-1">
          <Input
            ref={inputRef}
            key={focusTrigger}
            placeholder={searchPlaceholder || 'Search...'}
            value={searchValue}
            onChange={(e) => {
              setSearchValue(e.target.value)
              e.stopPropagation()
              e.preventDefault()
            }}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            prefix={
              <MagnifyingGlassIcon
                size={16}
                className="text-j2-text-placeholder"
              />
            }
            suffix={renderSearchSuffix()}
            allowClear
          />
        </div>
        {multiple && value.length > 0 ? (
          <div className="px-2 pb-2">
            <div className="flex flex-wrap gap-y-1">
              {(value as string[]).map((value) => (
                <Tag
                  className="opacity-100 z-10 flex max-w-full"
                  key={value}
                  status="default"
                  closable
                  onClose={() => handleTagClose(value)}
                >
                  <span
                    className="overflow-ellipsis overflow-hidden"
                    title={valueToLabel(value)}
                  >
                    {valueToLabel(value)}
                  </span>
                </Tag>
              ))}
            </div>
          </div>
        ) : null}
        <div
          className={cx(styles.menuContainer, 'rounded-lg', {
            [styles.headlinedMenuContainer]: isHeadline,
            [styles.menuContainerMultiple]: multiple,
          })}
        >
          {/* Keyed on the search and the values on show so antd rebuilds its
              option list per keystroke and when the options change. Focusing
              the search input blurs the Select, antd starts a close, cancels
              it because focus stayed in the popup, and never clears its
              `lockOptions` flag -- a locked list keeps showing the options it
              had when the popup opened. */}
          <Fragment key={`${searchValue}\u0000${shownValues}`}>
            {scrollToSelectedOnOpen ? (
              menu
            ) : (
              <OpenAtTop openCount={focusTrigger} selectRef={selectRef}>
                {menu}
              </OpenAtTop>
            )}
          </Fragment>
        </div>
        <div className="flex justify-between items-center">
          {multiple && (
            <div className="w-full mt-1 pt-1 border-t border-j2-border-secondary">
              <div
                aria-selected="false"
                className={cx(
                  'ant-select-item ant-select-item-option w-full',
                  styles.clearAllButton
                )}
                title="Clear all"
                onClick={handleToggleAll}
              >
                <div className="ant-select-item-option-content text-center font-semibold">
                  Clear all
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    )
  }

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open)
    if (open) {
      // Trigger focus by updating the counter
      setFocusTrigger((prev) => prev + 1)
    } else {
      setSearchValue('')
    }
  }

  const renderDropdownOptionRow = (option: Option) => {
    const optionValue = option.value as string
    const isSelected = multiple
      ? value.includes(optionValue)
      : value === optionValue
    const hasLogo = 'logo' in option && (option as OptionWithLogo).logo
    return (
      <div
        key={optionValue}
        role="option"
        aria-selected={isSelected}
        onClick={() => handleOptionClick(optionValue)}
        className={cx(
          'px-3 py-1.5 rounded cursor-pointer text-sm',
          isSelected
            ? 'bg-[var(--j2-color-primary-bg-hover)] font-semibold text-[var(--j2-color-primary)] hover:bg-[var(--j2-color-primary-bg-hover)]'
            : 'hover:bg-[var(--j2-control-item-bg-hover)]'
        )}
      >
        {props.optionRender ? (
          // The same shape antd hands the select trigger's optionRender.
          props.optionRender(
            { ...option, key: optionValue, data: option } as Parameters<
              NonNullable<typeof props.optionRender>
            >[0],
            // Its place in the whole list, as antd counts it.
            { index: flatFilteredOptions.indexOf(option) }
          )
        ) : hasLogo ? (
          <div className="flex items-center gap-2">
            <div className="h-4 shrink-0">
              {(option as OptionWithLogo).logo}
            </div>
            <span className="overflow-hidden overflow-ellipsis">
              {option.label}
            </span>
          </div>
        ) : (
          option.label
        )}
      </div>
    )
  }

  const dropdownPopupRender = () => {
    const valueToLabel = (val: string) => {
      const option = allFlatOptions.find((opt) => opt.value === val)
      return option ? (option.label as string) : val
    }

    return (
      <div
        ref={popupRef}
        className="relative bg-white rounded-lg shadow-md p-2 min-w-[240px]"
      >
        <div className="pb-2 border-b border-j2-border-secondary">
          <Input
            ref={inputRef}
            key={focusTrigger}
            placeholder={searchPlaceholder || 'Search...'}
            value={searchValue}
            onChange={(e) => {
              setSearchValue(e.target.value)
              e.stopPropagation()
            }}
            onKeyDown={handleKeyDown}
            onClick={(e) => e.stopPropagation()}
            prefix={
              <MagnifyingGlassIcon
                size={16}
                className="text-j2-text-placeholder"
              />
            }
            suffix={renderSearchSuffix()}
            allowClear
          />
        </div>
        {multiple && value.length > 0 && (
          <div className="px-1 pt-2">
            <div className="flex flex-wrap gap-y-1">
              {(value as string[]).map((v) => (
                <Tag
                  className="opacity-100 z-10 flex max-w-full"
                  key={v}
                  status="default"
                  closable
                  onClose={() => handleTagClose(v)}
                >
                  <span
                    className="overflow-ellipsis overflow-hidden"
                    title={valueToLabel(v)}
                  >
                    {valueToLabel(v)}
                  </span>
                </Tag>
              ))}
            </div>
          </div>
        )}
        <div
          className="max-h-72 overflow-y-auto py-1"
          role="listbox"
          aria-multiselectable={multiple || undefined}
        >
          {filteredOptions.length === 0 ? (
            <div className="px-3 py-2 text-sm text-[var(--j2-color-text-secondary)]">
              No options found
            </div>
          ) : (
            filteredOptions.map((opt) => {
              if (isGroupOption(opt)) {
                return (
                  <div key={`group-${opt.label}`} className={opt.className}>
                    <div className="px-3 pt-2 pb-1 text-xs font-semibold uppercase tracking-wide text-[var(--j2-color-text-tertiary)]">
                      {opt.label}
                    </div>
                    {opt.options.map(renderDropdownOptionRow)}
                  </div>
                )
              }
              return renderDropdownOptionRow(opt)
            })
          )}
        </div>
        {multiple && value.length > 0 && (
          <div className="mt-1 pt-1 border-t border-j2-border-secondary">
            <div
              role="button"
              aria-label="Clear all"
              title="Clear all"
              onClick={handleToggleAll}
              className={cx(
                'text-center font-semibold text-sm py-1.5 rounded cursor-pointer',
                styles.clearAllButton
              )}
            >
              Clear all
            </div>
          </div>
        )}
      </div>
    )
  }

  if (trigger === 'dropdown') {
    const hasSelection = multiple ? value.length > 0 : Boolean(value)
    const triggerContent = (
      <span className="inline-flex items-center gap-1.5">
        {hasSelection ? displayText : (formControlPlaceholder ?? 'Select')}
        {loading ? (
          <Spin
            indicator={<LoadingOutlined spin />}
            size="small"
            data-testid="loading-spinner"
          />
        ) : (
          <CaretDownIcon weight="duotone" data-testid="caret-down" />
        )}
      </span>
    )

    return (
      <AntdDropdown
        open={isOpen}
        onOpenChange={handleOpenChange}
        trigger={['click']}
        disabled={props.disabled}
        getPopupContainer={props.getPopupContainer}
        popupRender={dropdownPopupRender}
      >
        <Typography.Link
          disabled={props.disabled}
          className={cx(
            'inline-flex',
            styles.dropdownTrigger,
            triggerWeight === undefined &&
              !hasWeightClass(rootClassName) &&
              'font-semibold',
            rootClassName
          )}
          style={
            triggerWeight === undefined
              ? undefined
              : { fontWeight: triggerWeight }
          }
        >
          {triggerContent}
        </Typography.Link>
      </AntdDropdown>
    )
  }

  return (
    <>
      <span
        ref={measureSpanRef}
        aria-hidden
        style={{
          position: 'absolute',
          visibility: 'hidden',
          whiteSpace: 'nowrap',
          fontSize: 'inherit',
        }}
      >
        {displayText}
      </span>
      <Select<string | string[], SelectOption>
        ref={selectRef}
        open={isOpen}
        showSearch={false}
        style={{ width: isField ? '100%' : measuredWidth }}
        suffixIcon={
          loading ? (
            <Spin
              indicator={<LoadingOutlined spin />}
              size="small"
              data-testid="loading-spinner"
            />
          ) : (
            <CaretDownIcon size={14} data-testid="caret-down" />
          )
        }
        placeholder={formControlPlaceholder}
        mode={multiple ? 'multiple' : undefined}
        value={value}
        maxTagCount={0}
        maxTagPlaceholder={multiple ? () => renderLabel(value.length) : value}
        options={filteredOptions}
        onChange={(val) => {
          if (multiple) {
            if (Array.isArray(val)) {
              onChange(val)
            } else {
              throw new Error('Value should be an array in multiple mode')
            }
          } else {
            if (typeof val === 'string') {
              onChange(val)
            } else {
              throw new Error(
                'Value should be a string in single selection mode'
              )
            }
          }
        }}
        popupRender={popupRender}
        optionRender={optionRender}
        onOpenChange={handleOpenChange}
        classNames={{
          root: cx(rootClassName, styles.summarizedSelect, {
            [styles.hemisphericSelect]: isChip,
            [styles.isActive]: isChip && multiple && value.length > 0,
            [styles.headlinedSelect]: isHeadline,
            [styles.fieldSelect]: isField,
          }),
          popup: {
            root: cx(popupClassName, {
              [styles.hasSearchSuffix]: searchSuffix != null,
            }),
          },
        }}
        variant={antVariant}
        {...props}
      />
    </>
  )
}
