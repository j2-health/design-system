/* eslint-disable react-refresh/only-export-components */

export * from './tailwind.config.ts'

export * from './src/AppConfigProvider'
export * from './src/appTheme'
export * from './src/components/alert'
export * from './src/components/bareButton'
export * from './src/components/barchart'
export * from './src/components/breadcrumb'
export * from './src/components/callout'
export * from './src/components/bulkActionBar'
export * from './src/components/button'
export * from './src/components/card'
export * from './src/components/changeChip'
export * from './src/components/checkbox'
export * from './src/components/checkboxTree'
export * from './src/components/collapse'
export * from './src/components/drawer'
export * from './src/components/dropdown'
export * from './src/components/emptyState'
export * from './src/components/fileDropzone'
export * from './src/components/filterform'
export * from './src/components/form'
export * from './src/components/input'
export * from './src/components/inputnumber'
export * from './src/components/listRow'
export * from './src/components/listpopover'
export * from './src/components/manageColumns'
export * from './src/components/menu'
export * from './src/components/message'
export * from './src/components/modal'
export * from './src/components/navMenu'
export * from './src/components/notification'
export * from './src/components/pageHeader'
export * from './src/components/notificationModal'
export * from './src/components/pagination'
export * from './src/components/popover'
export * from './src/components/progress'
export * from './src/components/radio'
export * from './src/components/radioCardGroup'
export * from './src/components/rate'
export * from './src/components/select'
export * from './src/components/sidebarNav'
export * from './src/components/skeleton'
export * from './src/components/slider'
export * from './src/components/spinner'
export * from './src/components/statusPill'
export * from './src/components/stepDrawer'
export * from './src/components/steps'
export * from './src/components/swatch'
export * from './src/components/swatchPicker'
export * from './src/components/swatchStrip'
export * from './src/components/switch'
export * from './src/components/table'
export * from './src/components/tabs'
export * from './src/components/tag'
export * from './src/components/thresholdBar'
export * from './src/components/tooltip'
export * from './src/components/vennDiagram'
export * from './src/components/legacyNavMenu'

// For writing `render` functions that keep a component's own handlers.
export {
  mergeProps,
  type RenderProp,
  type RenderProps,
} from './src/utils/useRender'

// Namespace the icon library directly rather than through a local module that
// does `export *` from it. Rolldown (Vite 8) compiles a namespace of such a
// module into a runtime copy of every export (`__reExport`), which no consumer
// can tree-shake, so `icons.X` pulled in the whole catalogue. A namespace of the
// external package itself stays a static import.
import * as icons from '@phosphor-icons/react'
export { icons }
