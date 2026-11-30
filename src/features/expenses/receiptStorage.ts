import { supabase } from '@/lib/supabase';

const BUCKET = 'receipts';

/**
 * Upload compressed JPEG receipt to private `receipts` bucket.
 */
export async function uploadReceipt(blob: Blob, path: string): Promise<string> {
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, {
    contentType: 'image/jpeg',
    upsert: false,
  });
  if (error) throw error;
  return path;
}

/**
 * Best-effort removal from `receipts` bucket.
 * RLS allows only owner/manager to delete storage objects; failures are swallowed
 * when called as cleanup or by other roles.
 */
export async function deleteReceiptFile(path: string): Promise<void> {
  try {
    await supabase.storage.from(BUCKET).remove([path]);
  } catch {
    // Best-effort cleanup
  }
}

/**
 * Create a short-lived signed URL (default 5 minutes = 300s).
 * Never use public URLs for receipts.
 */
export async function createReceiptSignedUrl(
  path: string,
  expiresInSeconds = 300,
): Promise<string> {
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) {
    throw error ?? new Error('Could not generate signed URL');
  }
  return data.signedUrl;
}
