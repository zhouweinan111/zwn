import { useState, useEffect } from 'react';
import { adminApi } from '../../api';
import type { AdminStats as AdminStatsType } from '../../types';

export default function AdminStats() {
  const [stats, setStats] = useState<AdminStatsType | null>(null);

  useEffect(() => {
    adminApi.getStats().then(setStats).catch(console.error);
  }, []);

  if (!stats) return <div className="text-stone-400 text-sm">加载中...</div>;

  const cards = [
    { label: '总用户数', value: stats.total_users, color: 'bg-amber-50 border-amber-200' },
    { label: '今日活跃', value: stats.active_today, color: 'bg-green-50 border-green-200' },
    { label: '本月新增', value: stats.new_this_month, color: 'bg-blue-50 border-blue-200' },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {cards.map((c) => (
        <div key={c.label} className={`rounded-xl border p-6 ${c.color}`}>
          <div className="text-sm text-stone-500 mb-1">{c.label}</div>
          <div className="text-3xl font-bold text-stone-800">{c.value}</div>
        </div>
      ))}
    </div>
  );
}
