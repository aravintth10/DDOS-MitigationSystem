import React, { useState, useEffect } from 'react';
import { Save, Plus, Trash2, Key, Shield, Sliders } from 'lucide-react';

const API_BASE_URL = '/api';

const Settings = () => {
  const [whitelist, setWhitelist] = useState([]);
  const [newIP, setNewIP] = useState('');
  const [rateLimits, setRateLimits] = useState({
    max_requests: 50,
    strict_threshold: 20,
    window: 60
  });
  const [apiKeys, setApiKeys] = useState([]);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const [whitelistRes, limitsRes, keysRes] = await Promise.all([
        fetch(`${API_BASE_URL}/whitelist`),
        fetch(`${API_BASE_URL}/rate-limits`),
        fetch(`${API_BASE_URL}/api-keys`)
      ]);
      setWhitelist(await whitelistRes.json());
      setRateLimits(await limitsRes.json());
      setApiKeys(await keysRes.json());
    } catch (error) {
      console.error('Error fetching settings:', error);
    }
  };

  const addToWhitelist = async () => {
    if (!newIP) return;
    try {
      await fetch(`${API_BASE_URL}/whitelist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ip: newIP })
      });
      setNewIP('');
      fetchSettings();
    } catch (error) {
      console.error('Error adding to whitelist:', error);
    }
  };

  const removeFromWhitelist = async (ip) => {
    try {
      await fetch(`${API_BASE_URL}/whitelist/${ip}`, { method: 'DELETE' });
      fetchSettings();
    } catch (error) {
      console.error('Error removing from whitelist:', error);
    }
  };

  const updateRateLimits = async () => {
    try {
      await fetch(`${API_BASE_URL}/rate-limits`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(rateLimits)
      });
      alert('Rate limits updated successfully');
    } catch (error) {
      console.error('Error updating rate limits:', error);
    }
  };

  const generateAPIKey = async () => {
    try {
      await fetch(`${API_BASE_URL}/api-keys`, { method: 'POST' });
      fetchSettings();
    } catch (error) {
      console.error('Error generating API key:', error);
    }
  };

  const deleteAPIKey = async (keyId) => {
    try {
      await fetch(`${API_BASE_URL}/api-keys/${keyId}`, { method: 'DELETE' });
      fetchSettings();
    } catch (error) {
      console.error('Error deleting API key:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <h1 className="text-2xl font-semibold text-gray-900">Settings</h1>
          <p className="text-sm text-gray-500 mt-1">Configure protection parameters</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Whitelist Management */}
        <div className="bg-white p-6 rounded-xl border border-gray-200">
          <div className="flex items-center gap-2 mb-4">
            <Shield size={20} className="text-gray-700" />
            <h2 className="text-lg font-semibold text-gray-900">Whitelist Management</h2>
          </div>
          <p className="text-sm text-gray-600 mb-4">Trusted IPs that bypass all protection</p>
          
          <div className="flex gap-2 mb-4">
            <input
              type="text"
              placeholder="Enter IP address (e.g., 192.168.1.1)"
              value={newIP}
              onChange={(e) => setNewIP(e.target.value)}
              className="flex-1 px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
            />
            <button
              onClick={addToWhitelist}
              className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-800"
            >
              <Plus size={16} />
              Add
            </button>
          </div>

          <div className="space-y-2">
            {whitelist.map((ip, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <span className="font-mono text-sm">{ip}</span>
                <button
                  onClick={() => removeFromWhitelist(ip)}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            {whitelist.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-4">No whitelisted IPs</p>
            )}
          </div>
        </div>

        {/* Rate Limit Configuration */}
        <div className="bg-white p-6 rounded-xl border border-gray-200">
          <div className="flex items-center gap-2 mb-4">
            <Sliders size={20} className="text-gray-700" />
            <h2 className="text-lg font-semibold text-gray-900">Rate Limit Configuration</h2>
          </div>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Max Requests per Window
              </label>
              <input
                type="number"
                value={rateLimits.max_requests}
                onChange={(e) => setRateLimits({...rateLimits, max_requests: parseInt(e.target.value)})}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Challenge Threshold
              </label>
              <input
                type="number"
                value={rateLimits.strict_threshold}
                onChange={(e) => setRateLimits({...rateLimits, strict_threshold: parseInt(e.target.value)})}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Time Window (seconds)
              </label>
              <input
                type="number"
                value={rateLimits.window}
                onChange={(e) => setRateLimits({...rateLimits, window: parseInt(e.target.value)})}
                className="w-full px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900"
              />
            </div>

            <button
              onClick={updateRateLimits}
              className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-800"
            >
              <Save size={16} />
              Save Changes
            </button>
          </div>
        </div>

        {/* API Key Management */}
        <div className="bg-white p-6 rounded-xl border border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Key size={20} className="text-gray-700" />
              <h2 className="text-lg font-semibold text-gray-900">API Key Management</h2>
            </div>
            <button
              onClick={generateAPIKey}
              className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-gray-800"
            >
              <Plus size={16} />
              Generate Key
            </button>
          </div>

          <div className="space-y-2">
            {apiKeys.map((key) => (
              <div key={key.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <span className="font-mono text-sm">{key.key}</span>
                  <p className="text-xs text-gray-500 mt-1">Created: {new Date(key.created).toLocaleString()}</p>
                </div>
                <button
                  onClick={() => deleteAPIKey(key.id)}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            {apiKeys.length === 0 && (
              <p className="text-sm text-gray-400 text-center py-4">No API keys generated</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
