export function SearchSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Buscando información fundamentada en Chile">
      {[0, 1, 2].map((index) => (
        <div
          key={index}
          className="rounded-xl border border-stone-200 bg-white p-6 md:p-8 animate-pulse"
        >
          <div className="h-3.5 w-44 rounded bg-stone-200" />
          <div className="mt-3 h-7 w-3/4 rounded bg-stone-200" />
          <div className="mt-4 space-y-2">
            <div className="h-4 w-full rounded bg-stone-100" />
            <div className="h-4 w-5/6 rounded bg-stone-100" />
          </div>
          <div className="mt-6 grid grid-cols-1 gap-6 border-t border-stone-100 pt-6 md:grid-cols-2">
            <div className="space-y-2.5">
              <div className="h-4 w-40 rounded bg-stone-200" />
              <div className="h-3.5 w-full rounded bg-stone-100" />
              <div className="h-3.5 w-11/12 rounded bg-stone-100" />
            </div>
            <div className="space-y-2.5">
              <div className="h-4 w-36 rounded bg-stone-200" />
              <div className="h-3.5 w-full rounded bg-stone-100" />
              <div className="h-3.5 w-4/5 rounded bg-stone-100" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
