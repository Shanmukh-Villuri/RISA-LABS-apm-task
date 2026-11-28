"use client";

export function Copilot(props: {
  open: boolean; onClose: () => void; asOf: string; page: string; seedPrompt?: string; onSeedConsumed: () => void;
}) {
  if (!props.open) return null;
  return (
    <aside className="fixed inset-y-0 right-0 z-40 w-[420px] border-l border-black/10 bg-surface p-4 shadow-xl">
      <button onClick={props.onClose} className="text-sm text-ink-2">Close</button>
      <p className="mt-4 text-sm">Copilot coming up.</p>
    </aside>
  );
}
