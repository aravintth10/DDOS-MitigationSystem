import DDoSProtectionDashboard from './components/Dashboard'
import History from './components/History'
import Settings from './components/Settings'
import SystemHealth from './components/SystemHealth'
import { useState } from 'react'
import { LayoutDashboard, History as HistoryIcon, Settings as SettingsIcon, Activity } from 'lucide-react'

function App() {
  const [currentPage, setCurrentPage] = useState('dashboard')

  const pages = {
    dashboard: <DDoSProtectionDashboard />,
    history: <History />,
    settings: <Settings />,
    health: <SystemHealth />
  }

  return (
    <div className="flex h-screen">
      <div className="w-64 bg-white border-r border-gray-200">
        <div className="p-6">
          <h2 className="text-xl font-bold text-gray-900">DDoS Shield</h2>
          <p className="text-xs text-gray-500 mt-1">Protection System</p>
        </div>
        <nav className="px-3 space-y-1">
          <button
            onClick={() => setCurrentPage('dashboard')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              currentPage === 'dashboard' ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <LayoutDashboard size={18} />
            Dashboard
          </button>
          <button
            onClick={() => setCurrentPage('history')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              currentPage === 'history' ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <HistoryIcon size={18} />
            History
          </button>
          <button
            onClick={() => setCurrentPage('health')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              currentPage === 'health' ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <Activity size={18} />
            System Health
          </button>
          <button
            onClick={() => setCurrentPage('settings')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
              currentPage === 'settings' ? 'bg-gray-900 text-white' : 'text-gray-700 hover:bg-gray-100'
            }`}
          >
            <SettingsIcon size={18} />
            Settings
          </button>
        </nav>
      </div>
      <div className="flex-1 overflow-auto">
        {pages[currentPage]}
      </div>
    </div>
  )
}

export default App
