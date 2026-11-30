import { NavLink, Navigate, Route, Routes } from 'react-router'
import EntryPage from './features/entry/EntryPage'
import SettingsPage from './features/settings/SettingsPage'
import ViewPage from './features/view/ViewPage'

const NAV_LINKS = [
  { to: '/', label: 'Nhập' },
  { to: '/xem', label: 'Xem' },
  { to: '/cai-dat', label: 'Cài đặt' },
]

export default function App() {
  return (
    <div className="app">
      <main className="app__main">
        <Routes>
          <Route path="/" element={<EntryPage />} />
          <Route path="/xem" element={<ViewPage />} />
          <Route path="/cai-dat" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <nav className="tabbar" aria-label="Điều hướng chính">
        {NAV_LINKS.map(({ to, label }) => (
          <NavLink key={to} to={to} end className="tabbar__link">
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
