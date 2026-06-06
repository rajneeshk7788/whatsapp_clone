import React, { useState, useEffect } from 'react';
import { 
  Users, 
  MessageSquare, 
  DollarSign, 
  Hash, 
  Search, 
  Plus, 
  Lock, 
  LogOut, 
  RefreshCw, 
  TrendingUp, 
  ShieldAlert, 
  Smartphone,
  CheckCircle,
  Coins
} from 'lucide-react';

const API_URL = 'http://localhost:8000';

export default function AdminDashboard() {
  const [token, setToken] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  
  // Dashboard states
  const [activeTab, setActiveTab] = useState<'overview' | 'users' | 'numbers'>('overview');
  const [metrics, setMetrics] = useState<any>(null);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [numbersList, setNumbersList] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Modal states
  const [creditModalOpen, setCreditModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [coinsAdjustment, setCoinsAdjustment] = useState<number>(100);
  const [modalSuccessMsg, setModalSuccessMsg] = useState<string | null>(null);

  // Check localstorage for cached token
  useEffect(() => {
    const cachedToken = localStorage.getItem('admin_token');
    if (cachedToken) {
      setToken(cachedToken);
    }
  }, []);

  // Fetch all dashboard data
  useEffect(() => {
    if (token) {
      fetchMetrics();
      fetchUsers();
      fetchNumbers();
    }
  }, [token, activeTab]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (res.ok) {
        if (data.user.is_admin) {
          localStorage.setItem('admin_token', data.access_token);
          setToken(data.access_token);
        } else {
          setAuthError('Access Denied: This account is not flagged as an Administrator.');
        }
      } else {
        setAuthError(data.detail || 'Incorrect credentials.');
      }
    } catch (err) {
      setAuthError('Unable to connect to the backend server API.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    setToken(null);
    setMetrics(null);
    setUsersList([]);
    setNumbersList([]);
  };

  const fetchMetrics = async () => {
    try {
      const res = await fetch(`${API_URL}/api/admin/metrics`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMetrics(data);
      }
    } catch (err) {
      console.error('Error fetching dashboard metrics', err);
    }
  };

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_URL}/api/admin/users${searchQuery ? `?search=${searchQuery}` : ''}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUsersList(data);
      }
    } catch (err) {
      console.error('Error fetching users', err);
    }
  };

  const fetchNumbers = async () => {
    try {
      const res = await fetch(`${API_URL}/api/admin/numbers`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setNumbersList(data);
      }
    } catch (err) {
      console.error('Error fetching virtual numbers', err);
    }
  };

  const handleAdjustCredits = async () => {
    if (!selectedUser) return;
    setLoading(true);
    setModalSuccessMsg(null);
    try {
      const res = await fetch(`${API_URL}/api/admin/users/${selectedUser.id}/credits`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ coins: coinsAdjustment })
      });
      const data = await res.json();
      if (res.ok) {
        setModalSuccessMsg(`Successfully adjusted balance! Added ${coinsAdjustment} coins to ${selectedUser.display_name}.`);
        fetchUsers();
        fetchMetrics();
      } else {
        alert(data.detail || 'Error adjusting credits.');
      }
    } catch (err) {
      alert('Failed to connect to backend.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleAdmin = async (user: any) => {
    const nextAdminState = !user.is_admin;
    if (!confirm(`Are you sure you want to ${nextAdminState ? 'GRANT' : 'REVOKE'} Admin rights for ${user.display_name}?`)) {
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/admin/users/${user.id}/modify`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ is_admin: nextAdminState })
      });
      if (res.ok) {
        fetchUsers();
      } else {
        const data = await res.json();
        alert(data.detail || 'Failed to modify role.');
      }
    } catch (err) {
      alert('Connection error.');
    }
  };

  // Lock Screen Render
  if (!token) {
    return (
      <div className="min-h-screen bg-[#07000d] flex items-center justify-center p-4 relative overflow-hidden">
        {/* Decorative Background Glares */}
        <div className="absolute top-[-10%] right-[-10%] w-[350px] h-[350px] bg-purple-600 rounded-full opacity-10 blur-[100px]" />
        <div className="absolute bottom-[-15%] left-[-10%] w-[300px] h-[300px] bg-pink-600 rounded-full opacity-10 blur-[100px]" />

        <div className="w-full max-w-md bg-white/[0.03] border border-white/10 rounded-3xl backdrop-blur-xl p-8 shadow-2xl relative z-10">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-purple-600/10 border border-purple-500/20 mb-4">
              <Lock className="w-8 h-8 text-purple-400" />
            </div>
            <h1 className="text-2xl font-black tracking-tight text-white">TextPlus Administrator</h1>
            <p className="text-sm text-slate-400 mt-1">Authenticate to access control systems</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-purple-300 uppercase tracking-wider mb-2">Admin Email</label>
              <input 
                type="email"
                required
                placeholder="e.g. admin@textplus.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-white/5 border border-white/10 focus:border-purple-500 focus:outline-none rounded-xl px-4 py-3 text-white transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-purple-300 uppercase tracking-wider mb-2">Password</label>
              <input 
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-white/5 border border-white/10 focus:border-purple-500 focus:outline-none rounded-xl px-4 py-3 text-white transition-all"
              />
            </div>

            {authError && (
              <div className="bg-red-500/10 border border-red-500/20 text-red-300 px-4 py-3 rounded-xl text-xs leading-relaxed">
                {authError}
              </div>
            )}

            <button 
              type="submit"
              className="w-full py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold rounded-xl shadow-lg hover:shadow-purple-500/20 transition-all hover:scale-[1.02]"
            >
              Sign In to Dashboard
            </button>
          </form>
          
          <div className="mt-6 text-center">
            <p className="text-xs text-slate-500">
              Note: The first user registered in this system is automatically flagged as Superadmin with full credentials.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#06000c] text-slate-100 flex flex-col">
      {/* HEADER SECTION */}
      <header className="border-b border-white/5 bg-white/[0.01] backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-600 to-pink-500 flex items-center justify-center font-black text-xl shadow-lg shadow-purple-500/20">
              T+
            </div>
            <div>
              <h1 className="text-lg font-black leading-none">TextPlus Console</h1>
              <span className="text-[10px] text-purple-400 font-bold uppercase tracking-widest mt-1 block">Administrative Network</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button 
              onClick={() => { fetchMetrics(); fetchUsers(); fetchNumbers(); }}
              className="p-2.5 rounded-xl border border-white/5 bg-white/5 hover:bg-white/10 text-slate-300 transition-all active:scale-95"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button 
              onClick={handleLogout}
              className="px-4 py-2.5 rounded-xl border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 text-red-300 font-semibold text-sm transition-all flex items-center gap-2 active:scale-95"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      {/* DASHBOARD BODY */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8 flex flex-col lg:flex-row gap-8">
        
        {/* SIDE BAR NAVIGATION */}
        <aside className="w-full lg:w-64 shrink-0 flex flex-col gap-3">
          <button 
            onClick={() => setActiveTab('overview')}
            className={`w-full text-left px-4 py-3.5 rounded-2xl font-semibold text-sm transition-all flex items-center gap-3 border ${
              activeTab === 'overview' 
                ? 'bg-purple-600/15 border-purple-500/30 text-purple-300 font-bold shadow-glow' 
                : 'bg-white/[0.02] border-transparent hover:bg-white/[0.04] text-slate-400'
            }`}
          >
            <TrendingUp className="w-5 h-5" />
            Control Center Overview
          </button>

          <button 
            onClick={() => setActiveTab('users')}
            className={`w-full text-left px-4 py-3.5 rounded-2xl font-semibold text-sm transition-all flex items-center gap-3 border ${
              activeTab === 'users' 
                ? 'bg-purple-600/15 border-purple-500/30 text-purple-300 font-bold' 
                : 'bg-white/[0.02] border-transparent hover:bg-white/[0.04] text-slate-400'
            }`}
          >
            <Users className="w-5 h-5" />
            User Management ({usersList.length})
          </button>

          <button 
            onClick={() => setActiveTab('numbers')}
            className={`w-full text-left px-4 py-3.5 rounded-2xl font-semibold text-sm transition-all flex items-center gap-3 border ${
              activeTab === 'numbers' 
                ? 'bg-purple-600/15 border-purple-500/30 text-purple-300 font-bold' 
                : 'bg-white/[0.02] border-transparent hover:bg-white/[0.04] text-slate-400'
            }`}
          >
            <Hash className="w-5 h-5" />
            Virtual Numbers ({numbersList.length})
          </button>
        </aside>

        {/* DETAILS VIEWER AREA */}
        <section className="flex-1 min-w-0 space-y-8">
          
          {/* TAB 1: OVERVIEW CONTROL CENTER */}
          {activeTab === 'overview' && (
            <div className="space-y-8">
              {/* KPI CARD GRIDS */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {/* KPI 1 */}
                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 relative overflow-hidden">
                  <div className="w-12 h-12 rounded-2xl bg-purple-600/10 border border-purple-500/10 flex items-center justify-center text-purple-400 mb-4">
                    <Users className="w-6 h-6" />
                  </div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">System Users</h3>
                  <p className="text-3xl font-black mt-1 text-white">{metrics?.kpis?.total_users || 0}</p>
                </div>

                {/* KPI 2 */}
                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 relative overflow-hidden">
                  <div className="w-12 h-12 rounded-2xl bg-pink-600/10 border border-pink-500/10 flex items-center justify-center text-pink-400 mb-4">
                    <MessageSquare className="w-6 h-6" />
                  </div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">SMS Transmitted</h3>
                  <p className="text-3xl font-black mt-1 text-white">{metrics?.kpis?.total_sms || 0}</p>
                </div>

                {/* KPI 3 */}
                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 relative overflow-hidden">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-600/10 border border-emerald-500/10 flex items-center justify-center text-emerald-400 mb-4">
                    <DollarSign className="w-6 h-6" />
                  </div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Stripe Revenue</h3>
                  <p className="text-3xl font-black mt-1 text-white">${metrics?.kpis?.total_revenue || "0.00"}</p>
                </div>

                {/* KPI 4 */}
                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6 relative overflow-hidden">
                  <div className="w-12 h-12 rounded-2xl bg-yellow-600/10 border border-yellow-500/10 flex items-center justify-center text-yellow-400 mb-4">
                    <Hash className="w-6 h-6" />
                  </div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Leased Numbers</h3>
                  <p className="text-3xl font-black mt-1 text-white">{metrics?.kpis?.active_numbers || 0}</p>
                </div>
              </div>

              {/* RECENT DATA STREAMS */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                {/* Recent completed purchase ledgers */}
                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6">
                  <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                    <DollarSign className="w-5 h-5 text-emerald-400" />
                    Stripe Transaction Ledger
                  </h2>
                  <div className="space-y-4">
                    {metrics?.recent_transactions?.length > 0 ? (
                      metrics.recent_transactions.map((t: any) => (
                        <div key={t.id} className="flex items-center justify-between p-3.5 rounded-2xl bg-white/[0.01] border border-white/5">
                          <div>
                            <p className="text-sm font-bold text-white">{t.display_name}</p>
                            <span className="text-[10px] text-slate-500">{new Date(t.created_at).toLocaleString()}</span>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-black text-emerald-400">+${t.amount_usd}</span>
                            <p className="text-[10px] text-purple-400 font-bold">🪙 {t.coins_added} coins</p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500 text-center py-6">No credit purchases logged yet.</p>
                    )}
                  </div>
                </div>

                {/* Global SMS log feeds */}
                <div className="bg-white/[0.02] border border-white/5 rounded-3xl p-6">
                  <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-purple-400" />
                    SMS Network Activity Log
                  </h2>
                  <div className="space-y-4">
                    {metrics?.recent_sms?.length > 0 ? (
                      metrics.recent_sms.map((s: any) => (
                        <div key={s.id} className="p-3.5 rounded-2xl bg-white/[0.01] border border-white/5 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] bg-purple-900/40 text-purple-300 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
                              {s.direction}
                            </span>
                            <span className="text-[10px] text-slate-500">{new Date(s.created_at).toLocaleTimeString()}</span>
                          </div>
                          <p className="text-xs text-slate-300 font-medium">
                            <strong className="text-white">{s.sender}</strong> → <strong className="text-white">{s.recipient}</strong>
                          </p>
                          <p className="text-xs text-slate-400 italic bg-black/15 p-2 rounded-xl mt-1 border border-white/[0.02]">
                            "{s.message_text}"
                          </p>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-slate-500 text-center py-6">No SMS routing records found.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: USER MANAGEMENT */}
          {activeTab === 'users' && (
            <div className="space-y-6">
              {/* SEARCH INPUT BAR */}
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-3.5 w-5 h-5 text-slate-500" />
                  <input 
                    type="text"
                    placeholder="Search by username, email, phone number..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-white/[0.02] border border-white/5 focus:border-purple-500 focus:outline-none rounded-2xl pl-12 pr-4 py-3.5 text-white transition-all text-sm"
                  />
                </div>
                <button 
                  onClick={fetchUsers}
                  className="px-6 py-3.5 bg-purple-600 hover:bg-purple-700 text-white font-bold text-sm rounded-2xl transition-all active:scale-95 shrink-0"
                >
                  Search
                </button>
              </div>

              {/* USERS TABLE */}
              <div className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/5 bg-white/[0.01]">
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300">Name & ID</th>
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300">Auth Detail</th>
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300">Coins</th>
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300">Role</th>
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {usersList.length > 0 ? (
                        usersList.map((u) => (
                          <tr key={u.id} className="hover:bg-white/[0.01] transition-all">
                            <td className="p-4">
                              <p className="text-sm font-bold text-white leading-none">{u.display_name}</p>
                              <span className="text-[10px] text-slate-500 mt-1 block">ID: #{u.id}</span>
                            </td>
                            <td className="p-4">
                              <p className="text-xs text-slate-300">{u.email || 'No Email linked'}</p>
                              <p className="text-xs text-slate-400 mt-1 font-mono">{u.phone_number || 'No Phone linked'}</p>
                            </td>
                            <td className="p-4">
                              <div className="flex items-center gap-1">
                                <span className="text-sm font-black text-amber-400">🪙 {u.coins}</span>
                              </div>
                            </td>
                            <td className="p-4">
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                                u.is_admin 
                                  ? 'bg-purple-500/10 border-purple-500/20 text-purple-300' 
                                  : 'bg-slate-800 border-slate-700 text-slate-400'
                              }`}>
                                {u.is_admin ? 'Admin' : 'User'}
                              </span>
                            </td>
                            <td className="p-4 text-right space-x-2 shrink-0">
                              <button 
                                onClick={() => { setSelectedUser(u); setCoinsAdjustment(500); setModalSuccessMsg(null); setCreditModalOpen(true); }}
                                className="px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 text-amber-300 font-bold text-xs rounded-xl transition-all"
                              >
                                Adjust Coins
                              </button>
                              <button 
                                onClick={() => handleToggleAdmin(u)}
                                className="px-3 py-1.5 bg-purple-500/10 border border-purple-500/20 hover:bg-purple-500/20 text-purple-300 font-bold text-xs rounded-xl transition-all"
                              >
                                Toggle Admin
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-sm text-slate-500">No users registered matching search parameters.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: VIRTUAL NUMBERS INVENTORY */}
          {activeTab === 'numbers' && (
            <div className="space-y-6">
              <div className="bg-white/[0.02] border border-white/5 rounded-3xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/5 bg-white/[0.01]">
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300">Virtual Phone Number</th>
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300">Allocated Owner</th>
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300">Country Code</th>
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300">Routing Status</th>
                        <th className="p-4 text-xs font-bold uppercase tracking-wider text-purple-300">Expiry Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {numbersList.length > 0 ? (
                        numbersList.map((n) => (
                          <tr key={n.id} className="hover:bg-white/[0.01] transition-all">
                            <td className="p-4 font-mono font-bold text-white text-sm">
                              {n.phone_number}
                            </td>
                            <td className="p-4 text-xs font-semibold text-slate-300">
                              {n.owner}
                            </td>
                            <td className="p-4">
                              <span className="text-xs bg-slate-800 border border-slate-700 px-2 py-0.5 rounded-md font-bold">
                                {n.country}
                              </span>
                            </td>
                            <td className="p-4">
                              <span className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                ACTIVE
                              </span>
                            </td>
                            <td className="p-4 text-xs text-slate-500 font-mono">
                              {n.expires_at ? new Date(n.expires_at).toLocaleDateString() : 'N/A'}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="p-8 text-center text-sm text-slate-500">No virtual numbers provisioned in system yet. Users can purchase numbers on the wallet.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* ADJUST COINS MODAL WINDOW */}
      {creditModalOpen && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm transition-all">
          <div className="w-full max-w-md bg-[#0d0716] border border-purple-500/20 rounded-3xl p-8 relative overflow-hidden shadow-2xl">
            {/* Background orbital sphere */}
            <div className="absolute top-[-40%] right-[-40%] w-[250px] h-[250px] bg-purple-600 rounded-full opacity-10 blur-[80px]" />

            <h2 className="text-xl font-black text-white mb-1 flex items-center gap-2">
              <Coins className="w-6 h-6 text-amber-400" />
              Adjust User Credits
            </h2>
            <p className="text-slate-400 text-xs mb-6">Modify token coins balance for <strong className="text-white">{selectedUser.display_name}</strong>.</p>

            {modalSuccessMsg ? (
              <div className="space-y-6 text-center py-4">
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <CheckCircle className="w-6 h-6" />
                </div>
                <p className="text-sm text-slate-300 font-semibold leading-relaxed">{modalSuccessMsg}</p>
                <button 
                  onClick={() => { setCreditModalOpen(false); setSelectedUser(null); setModalSuccessMsg(null); }}
                  className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl transition-all"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <label className="block text-xs font-bold text-purple-300 uppercase tracking-wider mb-2">Coins Amount adjustment</label>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => setCoinsAdjustment(-500)}
                      className="px-4 py-2 bg-red-500/10 border border-red-500/20 text-red-400 font-bold rounded-xl active:scale-95 transition-all text-xs"
                    >
                      Deduct 500
                    </button>
                    <input 
                      type="number"
                      value={coinsAdjustment}
                      onChange={(e) => setCoinsAdjustment(parseInt(e.target.value) || 0)}
                      className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-white font-mono text-center text-lg focus:outline-none focus:border-purple-500 transition-all"
                    />
                    <button 
                      onClick={() => setCoinsAdjustment(500)}
                      className="px-4 py-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold rounded-xl active:scale-95 transition-all text-xs"
                    >
                      Add 500
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-2 block text-center">Use negative amounts to deduct balance, positive to add.</span>
                </div>

                <div className="flex gap-4">
                  <button 
                    onClick={() => { setCreditModalOpen(false); setSelectedUser(null); }}
                    className="flex-1 py-3 border border-white/5 bg-white/5 hover:bg-white/10 text-slate-300 font-bold rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={handleAdjustCredits}
                    disabled={loading}
                    className="flex-1 py-3 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold rounded-xl shadow-lg transition-all active:scale-95 hover:scale-[1.02]"
                  >
                    {loading ? 'Processing...' : 'Apply Adjustments'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
