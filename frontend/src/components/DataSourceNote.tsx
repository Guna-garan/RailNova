/** Always shown next to timetable, fare and availability data so nobody mistakes sample data for official information. */
export function DataSourceNote({ text }: { text?: string }) {
  return (
    <p className="rounded-2xl border border-line bg-raised px-4 py-3 text-sm text-muted">
      <span className="font-semibold text-ink">Prototype data. </span>
      {text ?? 'Timetables, availability and fares on this page are samples, not official railway information.'}
    </p>
  )
}
