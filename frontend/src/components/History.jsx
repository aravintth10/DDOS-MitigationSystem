import React, { useState, useEffect } from 'react';
import { Clock, Ban, AlertTriangle, Shield, Download, Search, Filter } from 'lucide-react';

const API_BASE_URL = '/api';

const History = () => {
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchLogs();
    const interval = setInterval(fetchLogs, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchLogs = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/logs`);
      const data = await response.json();
      setLogs(data);
    } catch (error) {
      console.error('Error fetching logs:', error);
    }
  };

  const getIcon = (type) => {
    switch(type) {
      case 'blocked': return <Ban size={16} className="text-red-600" />;
      case 'challenged': return <AlertTriangle size={16} className="text-amber-600" />;
      case 'anomaly': return <AlertTriangle size={16} className="text-blue-600" />;
      default: return <Shield size={16} className="text-gray-600" />;
    }
  };

  const getBadgeColor = (type) => {
    switch(type) {
      case 'blocked': return 'bg-red-100 text-red-700';
      case 'challenged': return 'bg-amber-100 text-amber-700';
      case 'anomaly': return 'bg-blue-100 text-blue-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  const exportLogs = () => {
    const csv = [
      ['Timestamp', 'Type', 'IP', 'Reason', 'Details'],
      ...logs.map(log => [
        new Date(log.timestamp).toLocaleString(),
        log.type,
        log.ip,
        log.reason,
        log.details
      ])
    ].map(row => row.join(',')).join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ddos-logs-${Date.now()}.csv`;
    a.click();
  };

  const filteredLogs = logs
    .filter(log => filter === 'all' || log.type === filter)
    .filter(log => 
      log.ip?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      log.reason?.toLowerCase().includes(searchTerm.toLowerCase())
    );

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <h1 className="text-2xl font-semibold text-gray-900">Security History</h1>
          <p className="text-sm text-gray-500 mt-1">Complete log of all security events</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Filters */}
        <div className="bg-white p-4 rounded-xl border border-gray-200 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1 relative">
              <Search size={16} className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search by IP or reason..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
            </div>
            
            <div className="flex gap-2">
              {['all', 'blocked', 'challenged', 'anomaly'].map(type => (
                <button
                  key={type}
                  onClick={() => setFilter(type)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${
                    filter === type
                      ? 'bg-gray-900 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {type.charAt(0).toUpperCase() + type.slice(1)}
                </button>
              ))}
              
              <button
                onClick={exportLogs}
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-800 transition-colors"
              >
                <Download size={14} />
                Export
              </button>
            </div>
          </div>
        </div>

        {/* Logs Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    Time
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    IP Address
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    Reason
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wide">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredLogs.length > 0 ? (
                  filteredLogs.map((log, index) => (
                    <tr key={index} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                        <div className="flex items-center gap-2">
                          <Clock size={14} className="text-gray-400" />
                          {new Date(log.timestamp).toLocaleString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {getIcon(log.type)}
                          <span className={`text-xs px-2 py-1 rounded-full font-medium ${getBadgeColor(log.type)}`}>
                            {log.type}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="font-mono text-sm text-gray-900">{log.ip}</span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-600">
                        {log.reason}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {log.details}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan="5" className="px-6 py-12 text-center text-sm text-gray-400">
                      No logs found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Stats Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Total Events</div>
            <div className="text-2xl font-semibold text-gray-900">{logs.length}</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Blocked</div>
            <div className="text-2xl font-semibold text-red-600">
              {logs.filter(l => l.type === 'blocked').length}
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200">
            <div className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-2">Challenged</div>
            <div className="text-2xl font-semibold text-amber-600">
              {logs.filter(l => l.type === 'challenged').length}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default History;
