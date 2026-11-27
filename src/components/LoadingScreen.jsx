function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col bg-page" aria-busy="true" aria-live="polite" aria-label="Loading Noted">
      <header className="flex min-h-16 items-center justify-between border-b border-border bg-surface/90 px-[max(6vw,calc((100vw-1080px)/2))] py-3 max-[640.01px]:px-5">
        <div className="flex items-center gap-2.5">
          <div className="size-8 animate-pulse rounded-[10px] bg-skeleton" />
          <div className="h-5 w-16 animate-pulse rounded bg-skeleton" />
        </div>
        <div className="hidden items-center gap-4 sm:flex">
          <div className="h-5 w-14 animate-pulse rounded bg-skeleton" />
          <div className="h-5 w-16 animate-pulse rounded bg-skeleton" />
          <div className="h-5 w-12 animate-pulse rounded bg-skeleton" />
        </div>
        <div className="h-9 w-24 animate-pulse rounded-full bg-skeleton" />
      </header>
      <main className="mx-auto w-[min(100%-48px,1020px)] flex-1 pt-8 pb-12 max-[640.01px]:w-[calc(100%-36px)]">
        <div className="flex items-end justify-between gap-4 pb-6">
          <div className="grid gap-3">
            <div className="h-3 w-24 animate-pulse rounded bg-skeleton" />
            <div className="h-9 w-56 animate-pulse rounded bg-skeleton" />
            <div className="h-4 w-72 max-w-full animate-pulse rounded bg-skeleton" />
          </div>
          <div className="h-11 w-28 animate-pulse rounded-[9px] bg-skeleton" />
        </div>
        <div className="grid grid-cols-3 gap-[17px] pt-6 max-[821px]:grid-cols-2 max-[640.01px]:grid-cols-1 max-[640.01px]:gap-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="min-h-[210px] animate-pulse rounded-[13px] bg-skeleton p-[22px]">
              <div className="h-3 w-1/3 rounded bg-skeleton-highlight" />
              <div className="mt-6 h-5 w-3/4 rounded bg-skeleton-highlight" />
              <div className="mt-4 h-3 w-full rounded bg-skeleton-highlight" />
              <div className="mt-2 h-3 w-5/6 rounded bg-skeleton-highlight" />
            </div>
          ))}
        </div>
      </main>
    </div>
  )
}

export default LoadingScreen
