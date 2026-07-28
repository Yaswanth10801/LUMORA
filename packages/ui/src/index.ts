/**
 * @lumora/ui — the Lumora design system.
 *
 * Foundation layer (planner.md Part 12). Components arrive with Slice 1.
 *
 * Usage:
 *   import '@lumora/ui/styles.css'          // once, at the app root
 *   import { ThemeProvider, AmbientBackground } from '@lumora/ui'
 */

// ── Foundation components ──────────────────────────────────────
export { ThemeProvider, useTheme, themeInitScript } from './components/ThemeProvider'
export type { ThemeMode, ResolvedTheme } from './components/ThemeProvider'
export { AmbientBackground } from './components/AmbientBackground'

// ── Tier 1 components (Slice 1, Step 1.2) ──────────────────────
export { Button } from './components/Button'
export type { ButtonProps, ButtonVariant, ButtonSize } from './components/Button'
export { Input } from './components/Input'
export type { InputProps } from './components/Input'
export { Textarea } from './components/Textarea'
export type { TextareaProps } from './components/Textarea'
export { Select } from './components/Select'
export type { SelectProps, SelectOption, SelectGroup } from './components/Select'
export { Checkbox, Radio, Switch } from './components/Checkable'
export type { CheckboxProps, RadioProps, SwitchProps } from './components/Checkable'
export { Label, FormField } from './components/FormField'
export type { LabelProps, FormFieldProps } from './components/FormField'
export { Badge } from './components/Badge'
export type { BadgeProps, BadgeVariant } from './components/Badge'
export { Avatar, AvatarGroup } from './components/Avatar'
export type { AvatarProps, AvatarGroupProps, AvatarSize } from './components/Avatar'
export { Icon } from './components/Icon'
export type { IconProps, IconSize } from './components/Icon'
export { Spinner } from './components/Spinner'
export type { SpinnerProps, SpinnerSize } from './components/Spinner'
export { Progress, ProgressRing } from './components/Progress'
export type { ProgressProps, ProgressRingProps } from './components/Progress'
export { Skeleton } from './components/Skeleton'
export type { SkeletonProps, SkeletonShape } from './components/Skeleton'

// ── Tier 2 composites (Slice 1, Step 1.2) ──────────────────────
export { Card, CardHeader, CardBody, CardFooter } from './components/Card'
export type { CardProps, CardSectionProps } from './components/Card'
export { Dialog } from './components/Dialog'
export type { DialogProps, DialogSize } from './components/Dialog'
export { Drawer } from './components/Drawer'
export type { DrawerProps, DrawerSide } from './components/Drawer'
export { DropdownMenu } from './components/DropdownMenu'
export type {
  DropdownMenuProps,
  MenuItem,
  MenuAction,
  MenuSeparator,
  MenuLabel,
  MenuTriggerProps,
} from './components/DropdownMenu'
export { Tooltip } from './components/Tooltip'
export type { TooltipProps, TooltipSide } from './components/Tooltip'
export { Tabs, TabList, Tab, TabPanel } from './components/Tabs'
export type {
  TabsProps,
  TabListProps,
  TabProps,
  TabPanelProps,
  TabsVariant,
} from './components/Tabs'
export { Accordion, AccordionItem } from './components/Accordion'
export type { AccordionProps, AccordionItemProps } from './components/Accordion'
export { ToastProvider, useToast } from './components/Toast'
export type { ToastOptions, ToastVariant } from './components/Toast'
export { Table } from './components/Table'
export type { TableProps, TableColumn } from './components/Table'
export { Pagination } from './components/Pagination'
export type { PaginationProps } from './components/Pagination'
export { Breadcrumb } from './components/Breadcrumb'
export type { BreadcrumbProps, BreadcrumbItem } from './components/Breadcrumb'
export { EmptyState, ErrorState } from './components/EmptyState'
export type { EmptyStateProps, ErrorStateProps } from './components/EmptyState'
export { Command } from './components/Command'
export type { CommandProps, CommandItem } from './components/Command'

// ── Tier 3 Lumora-specific (Slice 1, Step 1.2) ─────────────────
export { SkillChip } from './components/SkillChip'
export type { SkillChipProps, MasteryLevel } from './components/SkillChip'
export { StreakFlame } from './components/StreakFlame'
export type { StreakFlameProps } from './components/StreakFlame'
export { XpBar } from './components/XpBar'
export type { XpBarProps } from './components/XpBar'
export { MarkdownRenderer } from './components/MarkdownRenderer'
export type { MarkdownRendererProps } from './components/MarkdownRenderer'
export { CodeBlock } from './components/CodeBlock'
export type { CodeBlockProps } from './components/CodeBlock'
export { CitationChip } from './components/CitationChip'
export type { CitationChipProps } from './components/CitationChip'
export { StreamingText } from './components/StreamingText'
export type { StreamingTextProps } from './components/StreamingText'

// ── Tokens ─────────────────────────────────────────────────────
export { ELEVATION, RADIUS, nestedRadius } from './tokens/elevation'
export type { ElevationLevel, Radius } from './tokens/elevation'
export { SPACE, SPACING_DEFAULTS } from './tokens/spacing'
export type { Space } from './tokens/spacing'
export {
  MOTION,
  EASE_SIGNATURE,
  SPRING,
  ENTRANCES,
  STAGGER_MS,
  STAGGER_MAX_ITEMS,
  staggerDelay,
} from './tokens/motion'
export type { MotionToken } from './tokens/motion'
