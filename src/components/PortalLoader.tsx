/**
 * Official Portal Loader component
 * From Uiverse.io by Donewenfu
 */
export function PortalLoader({ message = "Loading Academic Ledger Portal..." }: { message?: string }) {
  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center p-8">
      <div className="relative h-20 w-32 flex items-center justify-center">
        {/* From Uiverse.io by Donewenfu */}
        <div className="loader">
          <div className="justify-content-center jimu-primary-loading"></div>
        </div>
      </div>
      {message && (
        <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-blue-600 animate-pulse">
          {message}
        </p>
      )}
    </div>
  );
}
