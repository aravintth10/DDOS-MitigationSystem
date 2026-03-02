import React, { useState, useEffect } from 'react';
import { LineChart, Line, AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { RefreshCw, AlertTriangle, Shield, Activity, Ban, Clock, TrendingUp, TrendingDown } from 'lucide-react';

const API_BASE_URL = '/api';

const DDoSProtectionDashboard = () => {
  const [metrics, setMetrics] = useState({
    total_rps: [],
    response_times: [],
    error_rates: [],
    top_paths: [],
    top_ips: [],
    blocked_ips: [],
    challenged_ips: []
  });
  
  const [trafficHistory, setTrafficHistory] = useState([]);
  const [anomalies, setAnomalies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(new Date());
  const [activeAlert, setActiveAlert] = useState(false);

  const fetchMetrics = async () => {
    setLoading(true);
    try {
      const [metricsResponse, anomaliesResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/metrics`),
        fetch(`${API_BASE_URL}/anomalies`)
      ]);
      
      const metricsData = await metricsResponse.json();
      const anomaliesData = await anomaliesResponse.json();
      
      setMetrics(metricsData);
      setAnomalies(anomaliesData);

      const now = new Date();
      const latestData = {
        time: now.toLocaleTimeString(),
        totalRequests: metricsData.total_rps.slice(-1)[0]?.value || 0,
        blockedRequests: metricsData.blocked_ips.length,
        challengedRequests: metricsData.challenged_ips.length,
        responseTime: metricsData.response_times.slice(-1)[0]?.value || 0,
        errorRate: metricsData.error_rates.slice(-1)[0]?.value || 0
      };
      
      setTrafficHistory(prev => {
        const updated = [...prev, latestData];
        return updated.slice(-30);
      });

      setActiveAlert(anomaliesData.length > 0);
      setLastUpdated(now);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMetrics();
    const intervalId = setInterval(fetchMetrics, 3000);
    return () => clearInterval(intervalId);
  }, []);

  const currentRPS = metrics.total_rps.slice(-1)[0]?.value || 0;
  const prevRPS = metrics.total_rps.slice(-2)[0]?.value || 0;
  const rpsChange = currentRPS - prevRPS;
  const rpsChangePercent = prevRPS > 0 ? ((rpsChange / prevRPS) * 100).toFixed(1) : 0;

  const totalThreats = metrics.blocked_ips.length + metrics.challenged_ips.length;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-semibold text-gray-900">DDoS Protection</h1>
              <p className="text-sm text-gray-500 mt-1">Real-time threat monitoring</p>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-xs text-gray-400">
                Updated {lastUpdated.toLocaleTimeString()}
              </span>
              <button 
                onClick={fetchMetrics} 
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-800 transition-colors"
                disabled={loading}
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Alert Banner */}
        {activeAlert && (
          <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 rounded-r-lg">
            <div className="flex items-start gap-3">
              <AlertTriangle size={20} className="text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="font-semibold text-red-900 text-sm">Security Alert</h3>
                <p className="text-red-700 text-sm mt-1">
                  {anomalies.length} anomalies detected - Potential DDoS activity
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Requests/Sec</span>
              <Activity size={16} className="text-gray-400" />
            </div>
            <div className="flex items-end gap-2">
              <span className="text-3xl font-semibold text-gray-900">{Math.round(currentRPS)}</span>
              {rpsChange !== 0 && (
                <span className={`text-sm font-medium flex items-center gap-1 mb-1 ${rpsChange > 0 ? 'text-red-600' : 'text-green-600'}`}>
                  {rpsChange > 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                  {Math.abs(rpsChangePercent)}%
                </span>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Blocked</span>
              <Ban size={16} className="text-gray-400" />
            </div>
            <span className="text-3xl font-semibold text-red-600">{metrics.blocked_ips.length}</span>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Challenged</span>
              <Clock size={16} className="text-gray-400" />
            </div>
            <span className="text-3xl font-semibold text-amber-600">{metrics.challenged_ips.length}</span>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-gray-500 uppercase tracking-wide">Anomalies</span>
              <AlertTriangle size={16} className="text-gray-400" />
            </div>
            <span className="text-3xl font-semibold text-gray-900">{anomalies.length}</span>
          </div>
        </div>

        {/* Main Chart */}
        <div className="bg-white p-6 rounded-xl border border-gray-200 mb-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-6 uppercase tracking-wide">Traffic Overview</h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trafficHistory}>
                <defs>
                  <linearGradient id="colorRequests" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#DC2626" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#DC2626" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis 
                  dataKey="time" 
                  stroke="#9CA3AF" 
                  style={{ fontSize: '12px' }}
                  tickLine={false}
                />
                <YAxis 
                  stroke="#9CA3AF" 
                  style={{ fontSize: '12px' }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: '#FFFFFF', 
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                    fontSize: '12px'
                  }} 
                />
                <Area 
                  type="monotone" 
                  dataKey="totalRequests" 
                  stroke="#DC2626" 
                  strokeWidth={2}
                  fillOpacity={1} 
                  fill="url(#colorRequests)" 
                  name="Requests"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Secondary Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900 mb-6 uppercase tracking-wide">Top Endpoints</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.top_paths}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis 
                    dataKey="path" 
                    stroke="#9CA3AF" 
                    style={{ fontSize: '11px' }}
                    tickLine={false}
                  />
                  <YAxis 
                    stroke="#9CA3AF" 
                    style={{ fontSize: '11px' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#FFFFFF', 
                      border: '1px solid #E5E7EB',
                      borderRadius: '8px',
                      fontSize: '12px'
                    }} 
                  />
                  <Bar dataKey="requests" fill="#111827" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <h2 className="text-sm font-semibold text-gray-900 mb-6 uppercase tracking-wide">Top IPs</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={metrics.top_ips}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                  <XAxis 
                    dataKey="ip" 
                    stroke="#9CA3AF" 
                    style={{ fontSize: '11px' }}
                    tickLine={false}
                  />
                  <YAxis 
                    stroke="#9CA3AF" 
                    style={{ fontSize: '11px' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: '#FFFFFF', 
                      border: '1px solid #E5E7EB',
                      borderRadius: '8px',
                      fontSize: '12px'
                    }} 
                  />
                  <Bar dataKey="requests" fill="#6B7280" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Threat Lists */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Blocked IPs ({metrics.blocked_ips.length})
              </h2>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {metrics.blocked_ips.length > 0 ? (
                <div className="divide-y divide-gray-100">
                  {metrics.blocked_ips.map((ip, index) => (
                    <div key={index} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm font-medium text-gray-900">{ip.ip}</span>
                        <span className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded-full">
                          {ip.reason}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-6 py-12 text-center text-sm text-gray-400">
                  No blocked IPs
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide">
                Challenged IPs ({metrics.challenged_ips.length})
              </h2>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {metrics.challenged_ips.length > 0 ? (
                <div className="divide-y divide-gray-100">
                  {metrics.challenged_ips.map((ip, index) => (
                    <div key={index} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-sm font-medium text-gray-900">{ip.ip}</span>
                        <span className="text-xs px-2 py-1 bg-amber-100 text-amber-700 rounded-full">
                          {ip.reason}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="px-6 py-12 text-center text-sm text-gray-400">
                  No challenged IPs
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DDoSProtectionDashboard;
