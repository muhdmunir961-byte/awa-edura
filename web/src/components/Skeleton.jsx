import React from "react";

/* One skeleton primitive; every loading state in the app composes these so the
   shimmer timing, colour and radius are identical everywhere. */

export function Skeleton({ w, h = 14, r, className = "", style }) {
  return (
    <span
      aria-hidden="true"
      className={`skeleton block ${className}`}
      style={{
        width: w ?? "100%",
        height: h,
        borderRadius: r ?? "var(--r-sm)",
        ...style,
      }}
    />
  );
}

export function SkeletonText({ lines = 2, className = "", lastWidth = "62%" }) {
  return (
    <span className={`block space-y-2 ${className}`} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} h={11} w={i === lines - 1 ? lastWidth : "100%"} />
      ))}
    </span>
  );
}

export function SkeletonAvatar({ size = 44, className = "" }) {
  return <Skeleton w={size} h={size} r="14px" className={`shrink-0 ${className}`} />;
}

export function SkeletonRow({ avatar = true, twoLines = true }) {
  return (
    <div className="glass-tile p-3 flex items-center gap-3">
      {avatar && <SkeletonAvatar size={40} />}
      <div className="min-w-0 flex-1 space-y-2">
        <Skeleton h={12} w="45%" />
        {twoLines && <Skeleton h={10} w="68%" />}
      </div>
      <Skeleton h={22} w={58} r="var(--r-pill)" />
    </div>
  );
}

export function SkeletonList({ rows = 4, avatar = true, className = "" }) {
  return (
    <div className={`space-y-2 ${className}`} role="status" aria-live="polite" aria-label="Memuat data">
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonRow key={i} avatar={avatar} />
      ))}
    </div>
  );
}

export function SkeletonStat({ className = "" }) {
  return (
    <div className={`glass-tile p-4 space-y-2.5 ${className}`}>
      <Skeleton h={10} w="52%" />
      <Skeleton h={26} w="38%" />
      <Skeleton h={10} w="70%" />
    </div>
  );
}

export function SkeletonCard({ lines = 3, className = "" }) {
  return (
    <div className={`glass-card p-5 space-y-3 ${className}`}>
      <Skeleton h={14} w="42%" />
      <SkeletonText lines={lines} />
    </div>
  );
}

export function SkeletonGrid({ count = 6, className = "" }) {
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="glass-card p-5 flex flex-col items-center gap-3">
          <div className="w-full flex justify-between">
            <Skeleton h={20} w={64} r="var(--r-pill)" />
            <Skeleton h={20} w={56} r="var(--r-pill)" />
          </div>
          <Skeleton w={96} h={96} r="24px" />
          <Skeleton h={14} w="62%" />
          <Skeleton h={10} w="40%" />
          <Skeleton h={44} w="100%" r="var(--r-md)" />
          <div className="w-full flex gap-2">
            <Skeleton h={40} w="60%" r="var(--r-md)" />
            <Skeleton h={40} w="40%" r="var(--r-pill)" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonChart({ variant = "bar", className = "" }) {
  if (variant === "donut") {
    return (
      <div className={`flex flex-col sm:flex-row items-center gap-5 ${className}`} role="status" aria-label="Memuat grafik">
        <div className="relative w-36 h-36 shrink-0 grid place-items-center">
          <span className="skeleton block w-full h-full rounded-full" />
          <span
            className="absolute w-[70%] h-[70%] rounded-full"
            style={{ background: "var(--surface-1-solid)" }}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 flex-1 w-full">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="glass-tile p-2.5 space-y-2">
              <Skeleton h={10} w="70%" />
              <Skeleton h={14} w="45%" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (variant === "trend") {
    return (
      <div className={`space-y-3 ${className}`} role="status" aria-label="Memuat grafik tren">
        <Skeleton h={110} r="var(--r-md)" />
        <div className="flex justify-between gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} h={10} w={38} />
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className={className} role="status" aria-label="Memuat grafik">
      <div className="grid grid-cols-6 gap-2.5 items-end h-36">
        {[62, 84, 48, 92, 70, 56].map((h, i) => (
          <Skeleton key={i} h={`${h}%`} r="14px" />
        ))}
      </div>
    </div>
  );
}

export function SkeletonPage({ variant = "dashboard" }) {
  return (
    <div className="space-y-4" role="status" aria-live="polite" aria-label="Memuat halaman">
      {variant === "dashboard" ? (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 glass-card p-6 space-y-4">
              <Skeleton h={12} w="34%" />
              <Skeleton h={30} w="62%" />
              <Skeleton h={92} w="100%" r="var(--r-md)" />
            </div>
            <div className="lg:col-span-5 glass-card p-5 space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <Skeleton h={104} r="var(--r-md)" />
                <Skeleton h={104} r="var(--r-md)" />
                <Skeleton h={104} r="var(--r-md)" />
              </div>
              <Skeleton h={62} r="var(--r-md)" />
            </div>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-6 glass-card p-5">
              <SkeletonChart variant="donut" />
            </div>
            <div className="lg:col-span-6 glass-card p-5">
              <SkeletonChart variant="bar" />
            </div>
          </div>
          <SkeletonList rows={4} />
        </>
      ) : (
        <>
          <div className="glass-card p-4 flex flex-wrap gap-2">
            <Skeleton h={44} w={200} r="var(--r-md)" />
            <Skeleton h={44} w={150} r="var(--r-md)" />
            <Skeleton h={44} w={130} r="var(--r-md)" />
          </div>
          <SkeletonGrid count={6} />
        </>
      )}
    </div>
  );
}
