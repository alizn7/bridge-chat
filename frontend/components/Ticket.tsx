export default function Ticket({ children, stub, dim = false }: { children: React.ReactNode; stub: React.ReactNode; dim?: boolean }) {
  return (
    <div className={`flex min-h-[150px] ${dim ? 'opacity-55' : ''}`}>
      <div className="min-w-0 flex-1 rounded-[20px] bg-field px-5 py-5">{children}</div>
      <div className="flex w-[66px] shrink-0 flex-col items-center justify-center gap-1 rounded-[20px] border-r-[3px] border-dashed border-panel bg-coral text-coral-ink">
        {stub}
      </div>
    </div>
  );
}

export const stubButton =
  'grid h-11 w-11 place-items-center rounded-full transition hover:bg-black/10 disabled:opacity-50';
