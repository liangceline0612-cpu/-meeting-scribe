/// <reference types="vite/client" />

import type { WebApiClient } from './api/client'

declare global {
  interface Window {
    api: WebApiClient
  }
}

export {}
