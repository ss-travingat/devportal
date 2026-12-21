'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';

interface TagInputProps {
  value: string[];
  onChange: (tags: string[]) => void;
  suggestions: string[];
}

export default function TagInput({ value, onChange, suggestions }: TagInputProps) {
  const [draft, setDraft] = useState('');
  const has = (tag: string) => value.some((t) => t.toLowerCase() === tag.toLowerCase());

  const add = (text: string) => {
    const next = [...value];
    for (const part of text.split(',')) {
      const typed = part.trim().replace(/\s+/g, ' ');
      const tag = suggestions.find((s) => s.toLowerCase() === typed.toLowerCase()) ?? typed;
      if (tag && !next.some((t) => t.toLowerCase() === tag.toLowerCase())) next.push(tag);
    }
    if (next.length !== value.length) onChange(next);
    setDraft('');
  };

  const open = suggestions.filter((s) => !has(s));

  return (
    <div>
      <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 bg-zinc-950 border border-zinc-800 rounded-lg focus-within:border-zinc-600">
        {value.map((tag) => (
          <span key={tag} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded bg-zinc-800 text-[12px] text-white">
            {tag}
            <button
              type="button"
              onClick={() => onChange(value.filter((t) => t !== tag))}
              className="p-0.5 text-white/40 hover:text-white"
              aria-label={`Remove tag ${tag}`}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
        <input
          type="text"
          aria-label="Add a tag"
          placeholder={value.length ? '' : 'Type a tag and press Enter'}
          value={draft}
          maxLength={30}
          onChange={(e) => (e.target.value.includes(',') ? add(e.target.value) : setDraft(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault(); // would submit the form
              add(draft);
            } else if (e.key === 'Backspace' && !draft && value.length) {
              onChange(value.slice(0, -1));
            }
          }}
          onBlur={() => add(draft)}
          className="flex-1 min-w-[140px] px-1 py-0.5 bg-transparent text-[13px] text-white placeholder-white/20 focus:outline-none"
        />
      </div>
      {open.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mt-2">
          {open.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => add(tag)}
              className="px-2 py-0.5 rounded border border-zinc-800 text-[11px] text-white/50 hover:text-white hover:border-zinc-600 transition-colors"
            >
              + {tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
