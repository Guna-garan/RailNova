import { NavLink } from 'react-router-dom'

/** The three ticket types, shared by every booking page so people can switch without hunting through menus. */
export function BookingTabs() {
  return (
    <nav aria-label="Ticket type" className="mb-8">
      <ul className="flex flex-wrap gap-2">
        <li><NavLink to="/trains" className="tab">Reserved</NavLink></li>
        <li><NavLink to="/unreserved" className="tab">Unreserved</NavLink></li>
        <li><NavLink to="/platform" className="tab">Platform</NavLink></li>
      </ul>
    </nav>
  )
}
