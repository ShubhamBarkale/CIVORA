import { BrowserRouter, Routes, Route } from 'react-router-dom'
import WelcomePage from '../pages/WelcomePage'

/**
 * Application router.
 * Add new <Route> entries here as new pages are built in later parts.
 */
export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<WelcomePage />} />
      </Routes>
    </BrowserRouter>
  )
}
