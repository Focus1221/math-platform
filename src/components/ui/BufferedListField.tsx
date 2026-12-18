'use client';

import { useState } from 'react';

interface Props {
  values: string[];
  separator: ';' | ',' | '\n';
  joinWith?: string;
  onChangeValues: (next: string[]) => void;
  multiline?: boolean;
  rows?: number;
  placeholder?: string;
  className?: string;
}

/**
 * Контролируемое поле редактирования списка (через ; , или перенос строки),
 * которое сохраняет сырой ввод во время фокуса, чтобы .trim().filter(Boolean)
 * не «съедал» пробелы, разделители и пустые строки во время набора.
 */
export default function BufferedListField({
  values,
  separator,
  joinWith,
  onChangeValues,
  multiline = false,
  rows = 3,
  placeholder,
  className,
}: Props) {
  const glue = joinWith ?? (separator === '\n' ? '\n' : `${separator} `);
  const joined = values.join(glue);
  const [draft, setDraft] = useState(joined);
  const [focused, setFocused] = useState(false);

  const displayValue = focused ? draft : joined;

  function handleChange(raw: string) {
    setDraft(raw);
    onChangeValues(
      raw
        .split(separator)
        .map((item) => item.trim())
        .filter(Boolean)
    );
  }

  if (multiline) {
    return (
      <textarea
        rows={rows}
        value={displayValue}
        onFocus={() => {
          setDraft(joined);
          setFocused(true);
        }}
        onBlur={() => setFocused(false)}
        onChange={(e) => handleChange(e.target.value)}
        placeholder={placeholder}
        className={className}
      />
    );
  }

  return (
    <input
      type="text"
      value={displayValue}
      onFocus={() => {
        setDraft(joined);
        setFocused(true);
      }}
      onBlur={() => setFocused(false)}
      onChange={(e) => handleChange(e.target.value)}
      placeholder={placeholder}
      className={className}
    />
  );
}
