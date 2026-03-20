import { useEffect, useState } from 'react';
import {
  BarChart, Bar, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { api } from '../services/api';

const SERVICE_COLORS: Record<string, string> = {
  EC2: '#3B82F6', S3: '#10B981', RDS: '#8B5CF6',
  DynamoDB: '#F59E0B', Lambda: '#EF4444', CloudFront: '#06B6D4',
  SQS: '#84CC16', 'API Gateway': '#F97316',
};

export default function DashboardPage() {
  const [summary, setSummary] = useState<any>(null);
  const [trends, setTrends] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState('30');

  useEffect(() => {
    const from = new Date(Date.now() - parseInt(dateRange) * 86400000).toISOString().slice(0, 10);
    const to = new Date().toISOString().slice(0, 10);

    setLoading(true);
    Promise.all([
      api.get(`/billing/summary?from=${from}&to=${to}`),
      api.get(`/billing/trends?from=${from}&to=${to}`),
      api.get(`/billing/accounts?from=${from}&to=${to}`),
    ]).then(([s, t, a]) => {
      setSummary(s.data);
      setTrends(t.data.data);
      setAccounts(a.data);
    }).finally(() => setLoading(false));
  }, [dateRange]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <p className="text-gray-400 text-sm">Loading billing data...</p>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-100 px-8 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-lg font-semibold text-gray-900">Billing Dashboard</h1>
          <p className="text-xs text-gray-400">AWS cost analytics & event explorer</p>
        </div>
        <select
          value={dateRange}
          onChange={e => setDateRange(e.target.value)}
          className="border border-gray-200 rounded-lg text-sm px-3 py-2 bg-white"
        >
          <option value="7">Last 7 days</option>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
          <option value="180">Last 6 months</option>
        </select>
      </header>

      <main className="max-w-7xl mx-auto px-8 py-8">
        {/* Summary cards */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-gray-100 p-4 col-span-1">
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Total cost</p>
            <p className="text-3xl font-semibold text-gray-900">
              ${summary?.totalCost?.toLocaleString()}
            </p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Top service</p>
            <p className="text-xl font-semibold text-gray-900">{summary?.byService?.[0]?.service}</p>
            <p className="text-xs text-gray-400">${summary?.byService?.[0]?.cost?.toLocaleString()}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Accounts</p>
            <p className="text-3xl font-semibold text-gray-900">{accounts.length}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-4">
            <p className="text-xs text-gray-400 uppercase tracking-wide mb-1">Avg daily cost</p>
            <p className="text-3xl font-semibold text-gray-900">
              ${Math.round((summary?.totalCost ?? 0) / parseInt(dateRange)).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-6 mb-6">
          {/* Cost trend */}
          <div className="col-span-2 bg-white rounded-xl border border-gray-100 p-6">
            <h2 className="text-sm font-medium text-gray-700 mb-4">Daily cost trend</h2>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={trends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} tickFormatter={d => d?.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `$${v}`} />
                <Tooltip formatter={(v: any) => [`$${v}`, 'Cost']} />
                <Line type="monotone" dataKey="cost" stroke="#3B82F6" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Cost by service */}
          <div className="bg-white rounded-xl border border-gray-100 p-6">
            <h2 className="text-sm font-medium text-gray-700 mb-4">Cost by service</h2>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={summary?.byService ?? []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#F3F4F6" />
                <XAxis type="number" tick={{ fontSize: 10 }} tickFormatter={v => `$${v}`} />
                <YAxis type="category" dataKey="service" tick={{ fontSize: 11 }} width={80} />
                <Tooltip formatter={(v: any) => [`$${v}`, 'Cost']} />
                <Bar dataKey="cost" radius={[0, 4, 4, 0]}
                  fill="#3B82F6"
                  label={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top accounts */}
        <div className="bg-white rounded-xl border border-gray-100 p-6">
          <h2 className="text-sm font-medium text-gray-700 mb-4">Top accounts by spend</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="text-left text-xs text-gray-400 pb-3 font-medium">Account</th>
                <th className="text-left text-xs text-gray-400 pb-3 font-medium">Environment</th>
                <th className="text-right text-xs text-gray-400 pb-3 font-medium">Total cost</th>
                <th className="text-right text-xs text-gray-400 pb-3 font-medium">% of total</th>
              </tr>
            </thead>
            <tbody>
              {accounts.slice(0, 8).map(acc => (
                <tr key={acc.accountId} className="border-b border-gray-50 hover:bg-gray-50 transition">
                  <td className="py-3">
                    <p className="font-medium text-gray-900">{acc.accountName}</p>
                    <p className="text-xs text-gray-400">{acc.accountId}</p>
                  </td>
                  <td className="py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium
                      ${acc.environment === 'prod' ? 'bg-red-50 text-red-600' :
                        acc.environment === 'staging' ? 'bg-amber-50 text-amber-600' :
                        'bg-green-50 text-green-600'}`}>
                      {acc.environment}
                    </span>
                  </td>
                  <td className="py-3 text-right font-medium text-gray-900">
                    ${acc.totalCost.toLocaleString()}
                  </td>
                  <td className="py-3 text-right text-gray-500">
                    {summary?.totalCost > 0
                      ? `${Math.round((acc.totalCost / summary.totalCost) * 1000) / 10}%`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
