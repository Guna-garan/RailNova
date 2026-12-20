import type { Fare } from '../types/api'
import { formatInr } from '../utils/format'

export function FareTable({ fare, passengers, noun = 'passenger' }: { fare: Fare; passengers: number; noun?: string }) {
  const who = `${passengers} ${passengers === 1 ? noun : `${noun}s`}`
  return (
    <table className="w-full border-collapse text-left">
      <caption className="mb-2 text-left text-lg font-semibold">Fare breakdown</caption>
      <thead className="sr-only"><tr><th scope="col">Charge</th><th scope="col">Amount</th></tr></thead>
      <tbody>
        <tr className="border-t border-line"><th scope="row" className="py-3 font-normal">Base fare, {who}</th><td className="py-3 text-right">{formatInr(fare.baseFare)}</td></tr>
        {fare.reservationFee > 0 && (
          <tr className="border-t border-line"><th scope="row" className="py-3 font-normal">Reservation fee, {who}</th><td className="py-3 text-right">{formatInr(fare.reservationFee)}</td></tr>
        )}
        {fare.tatkalCharge > 0 && (
          <tr className="border-t border-line"><th scope="row" className="py-3 font-normal">Tatkal charge, {who}</th><td className="py-3 text-right">{formatInr(fare.tatkalCharge)}</td></tr>
        )}
        <tr className="border-t-2 border-ink"><th scope="row" className="py-3 text-lg font-bold">Total payable</th><td className="py-3 text-right text-lg font-bold">{formatInr(fare.total)}</td></tr>
      </tbody>
    </table>
  )
}
