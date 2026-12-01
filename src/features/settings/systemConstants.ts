// Check these limits against the current Supabase pricing page before relying on them.
export const SUPABASE_FREE_LIMITS = {
  dbBytes: 500 * 1024 * 1024, // 500 MB
  storageBytes: 1024 * 1024 * 1024, // 1 GB
  warningRatio: 0.8,
} as const;

export const RESTORE_DOC_URL =
  import.meta.env.VITE_RESTORE_DOC_URL ||
  'https://github.com/rushipatel0096745/catering-management/blob/main/docs/RESTORE.md';
