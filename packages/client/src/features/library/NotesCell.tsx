import { useEffect, useState } from 'react';

/** Local draft so keystrokes don't fire a request per character; only saves
 * on blur, and only when the text actually changed. */
export function NotesCell({ value, onSave }: { value: string; onSave: (text: string) => void }) {
  const [draft, setDraft] = useState(value);

  useEffect(() => {
    setDraft(value);
  }, [value]);

  return (
    <textarea
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={() => {
        if (draft !== value) onSave(draft);
      }}
      rows={1}
      placeholder="Add a note…"
      className="w-full resize-y rounded border border-transparent bg-transparent px-1 py-0.5 text-xs text-text placeholder:text-muted hover:border-border focus:border-accent focus:bg-surface focus:outline-none"
    />
  );
}
