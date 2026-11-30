import { z } from 'zod';

export const expenseFormSchema = z
  .object({
    amount_paise: z
      .number({ required_error: 'Amount must be greater than zero' })
      .int()
      .positive('Amount must be greater than zero'),
    category_id: z.string().min(1, 'Category is required'),
    event_id: z.string().nullable(),
    mode: z.enum(['cash', 'online', 'cheque', 'credit']),
    vendor_id: z.string().nullable(),
    paid_on: z.string().min(1, 'Date is required'),
    description: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.mode === 'credit' && !val.vendor_id) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['vendor_id'],
        message: 'Vendor is required for credit expenses',
      });
    }
  });

export type ExpenseFormValues = z.infer<typeof expenseFormSchema>;
