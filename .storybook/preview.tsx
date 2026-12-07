import React from 'react'
import type { Preview } from '@storybook/react-vite'
import theme from './theme'
import { AppConfigProvider } from '../src/AppConfigProvider'
import './tailwind.css'

const preview: Preview = {
  tags: ['autodocs'],
  parameters: {
    layout: 'centered',
    docs: {
      theme,
      toc: true,
    },
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  decorators: [
    (Story) => (
      <AppConfigProvider>
        <Story />
      </AppConfigProvider>
    ),
  ],
}

export default preview
