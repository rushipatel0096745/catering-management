import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { formatPaiseToRupeeString, parseRupeesToPaise } from '@/lib/money';
import { cn } from '@/lib/utils';

interface MoneyInputProps {
  id?: string;
  value: number | null | undefined;
  onChange: (paise: number | null) => void;
  onBlur?: () => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  enterKeyHint?: React.HTMLAttributes<HTMLInputElement>['enterKeyHint'];
}

export function MoneyInput({
  id,
  value,
  onChange,
  onBlur,
  placeholder = '0',
  disabled = false,
  className,
  enterKeyHint = 'next',
}: MoneyInputProps) {
  const [focused, setFocused] = useState(false);
  const [text, setText] = useState(() => formatPaiseToRupeeString(value, true));

  useEffect(() => {
    if (!focused) {
      setText(formatPaiseToRupeeString(value, true));
    }
  }, [value, focused]);

  const handleFocus = () => {
    setFocused(true);
    setText(formatPaiseToRupeeString(value, false));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    // Allow empty, digits, and at most one decimal point with up to 2 decimals
    if (next !== '' && !/^\d*(\.\d{0,2})?$/.test(next)) {
      return;
    }
    setText(next);
    if (next === '' || next === '.') {
      onChange(null);
      return;
    }
    onChange(parseRupeesToPaise(next));
  };

  const handleBlur = () => {
    setFocused(false);
    setText(formatPaiseToRupeeString(value, true));
    onBlur?.();
  };

  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
        ₹
      </span>
      <Input
        id={id}
        type="text"
        inputMode="decimal"
        enterKeyHint={enterKeyHint}
        value={text}
        onFocus={handleFocus}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder={placeholder}
        disabled={disabled}
        className={cn('pl-7 text-right tabular-nums', className)}
      />
    </div>
  );
}
