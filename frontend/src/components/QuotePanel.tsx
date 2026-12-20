import type { Quote } from '../types/api'
import { DataSourceNote } from './DataSourceNote'
import { FareTable } from './FareTable'

export function QuotePanel({ quote, noun }: { quote: Quote; noun: string }) {
  return (
    <section className="card space-y-5" aria-labelledby="quote-title" aria-live="polite">
      <h2 id="quote-title" className="text-xl font-bold">{quote.title}: your fare</h2>
      <FareTable fare={quote.fare} passengers={quote.fare.passengers} noun={noun} />
      <div>
        <h3 className="text-base font-semibold">Good to know</h3>
        <ul className="mt-2 list-disc space-y-1 pl-6 text-muted">{quote.rules.map((r) => <li key={r}>{r}</li>)}</ul>
      </div>
      <DataSourceNote text={quote.dataSource} />
    </section>
  )
}
