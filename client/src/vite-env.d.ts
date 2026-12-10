/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_ENABLE_DEV_TOKEN_ACCESS?: string;
  readonly VITE_ENV_SUFFIX?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
