import {
  useMutation,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useToastStore } from '@/stores/toast';

export function getErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === 'object') {
    const err = error as { message?: string; code?: string; details?: string };
    if (err.code === '42501') {
      return 'Permission denied by database policy.';
    }
    if (err.message) {
      return err.message;
    }
  }
  return fallback;
}

interface UseCrudMutationOptions<TVariables, TData> {
  mutationFn: (variables: TVariables) => Promise<TData>;
  invalidateKeys: QueryKey[];
  successMessage?: string;
}

export function useCrudMutation<TVariables, TData = unknown>({
  mutationFn,
  invalidateKeys,
  successMessage,
}: UseCrudMutationOptions<TVariables, TData>) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const toastSuccess = useToastStore((s) => s.success);
  const toastError = useToastStore((s) => s.error);

  return useMutation({
    mutationFn,
    onSuccess: () => {
      for (const key of invalidateKeys) {
        void queryClient.invalidateQueries({ queryKey: key });
      }
      toastSuccess(successMessage ?? t('common.saved'));
    },
    onError: (error) => {
      toastError(getErrorMessage(error, t('common.saveError')));
    },
  });
}
