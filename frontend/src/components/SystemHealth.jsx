import React, { useState, useEffect } from 'react';
import { Cpu, HardDrive, Network, Server } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

const API_BASE_URL = '/api';

const SystemHealth = () => {
  const [health, setHealth] = useState({
    cpu: 0,
    memory: 0,
    disk: 0,
    network: 0
  });
  const [history, setHistory] = useState([]);

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 2000);
    return () => clearInterval(interval);
  }, []);

  const fetchHealth = async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/system-health`);
      const data = await response.json();
      setHealth(data);
      
      setHistory(prev => {
        const updated = [...prev, {
          time: new Date().toLocaleTimeString(),
          cpu: data.cpu,
          memory: data.memory,
          network: data.network
        }];
        return updated.slice(-20);
      });
    } catch (error) {
      console.error('Error fetching health:', error);
    }
  };

  const getStatusColor = (value) => {
    if (value > 80) return 'text-red-600';
    if (value > 60) return 'text-amber-600';
    return 'text-green-600';
  };

  const getBarColor = (value) => {
    if (value > 80) return 'bg-red-600';
    if (value > 60) return 'bg-amber-600';
    return 'bg-green-600';
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <h1 className="text-2xl font-semibold text-gray-900">System Health</h1>
          <p className="text-sm text-gray-500 mt-1">Real-time system resource monitoring</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6">
        {/* Resource Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <Cpu size={24} className="text-gray-700" />
              <span className={`text-2xl font-bold ${getStatusColor(health.cpu)}`}>
                {health.cpu}%
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-600 mb-2">CPU Usage</h3>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all ${getBarColor(health.cpu)}`}
                style={{ width: `${health.cpu}%` }}
              />
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <Server size={24} className="text-gray-700" />
              <span className={`text-2xl font-bold ${getStatusColor(health.memory)}`}>
                {health.memory}%
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-600 mb-2">Memory Usage</h3>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all ${getBarColor(health.memory)}`}
                style={{ width: `${health.memory}%` }}
              />
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <HardDrive size={24} className="text-gray-700" />
              <span className={`text-2xl font-bold ${getStatusColor(health.disk)}`}>
                {health.disk}%
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-600 mb-2">Disk Usage</h3>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all ${getBarColor(health.disk)}`}
                style={{ width: `${health.disk}%` }}
              />
            </div>
          </div>

          <div className="bg-white p-6 rounded-xl border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <Network size={24} className="text-gray-700" />
              <span className={`text-2xl font-bold ${getStatusColor(health.network)}`}>
                {health.network}%
              </span>
            </div>
            <h3 className="text-sm font-medium text-gray-600 mb-2">Network Usage</h3>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all ${getBarColor(health.network)}`}
                style={{ width: `${health.network}%` }}
              />
            </div>
          </div>
        </div>

        {/* Resource History Chart */}
        <div className="bg-white p-6 rounded-xl border border-gray-200">
          <h2 className="text-sm font-semibold text-gray-900 mb-6 uppercase tracking-wide">
            Resource Usage History
          </h2>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
                <XAxis dataKey="time" stroke="#9CA3AF" style={{ fontSize: '12px' }} tickLine={false} />
                <YAxis stroke="#9CA3AF" style={{ fontSize: '12px' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E5E7EB',
                    borderRadius: '8px',
                    fontSize: '12px'
                  }}
                />
                <Line type="monotone" dataKey="cpu" stroke="#3B82F6" strokeWidth={2} name="CPU %" />
                <Line type="monotone" dataKey="memory" stroke="#10B981" strokeWidth={2} name="Memory %" />
                <Line type="monotone" dataKey="network" stroke="#F59E0B" strokeWidth={2} name="Network %" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SystemHealth;
