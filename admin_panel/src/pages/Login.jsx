import React, { useState } from 'react';
import api from '../api/axios';
import { Lock, Phone, AlertCircle, ShieldCheck } from 'lucide-react';

const Login = ({ onLoginSuccess }) => {
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await api.post('/auth/login', {
                phone,
                password
            });

            const { token, user } = response.data.data;

            if (user.role !== 'admin') {
                setError('عذراً، هذا الحساب ليس لديه صلاحيات الإدارة.');
                setLoading(false);
                return;
            }

            localStorage.setItem('adminToken', token);
            localStorage.setItem('adminUser', JSON.stringify(user));
            onLoginSuccess();
        } catch (err) {
            console.error('Login error:', err);
            setError(err.response?.data?.message || 'فشل تسجيل الدخول. يرجى التحقق من البيانات.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '100vh',
            background: 'var(--bg-color)',
            padding: '20px'
        }}>
            <div className="glass-card" style={{
                width: '100%',
                maxWidth: '420px',
                padding: '36px 32px',
                boxShadow: 'var(--shadow-lg)'
            }}>
                <div style={{ textAlign: 'center', marginBottom: '28px' }}>
                    <div className="brand-mark" style={{ width: '48px', height: '48px', fontSize: '22px', margin: '0 auto 14px', borderRadius: '12px' }}>
                        S
                    </div>
                    <h1 style={{ fontSize: '22px', marginBottom: '6px' }}>بوابة الإدارة — Sellink</h1>
                    <p style={{ fontSize: '13.5px', color: 'var(--text-muted)', margin: 0 }}>
                        قم بتسجيل الدخول بحساب المشرف لإدارة المنصة
                    </p>
                </div>

                {error && (
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        background: 'var(--danger-soft)',
                        border: '1px solid rgba(220, 38, 38, 0.25)',
                        padding: '11px 14px',
                        borderRadius: '9px',
                        marginBottom: '20px',
                        color: 'var(--danger)',
                        fontSize: '13.5px'
                    }}>
                        <AlertCircle size={17} style={{ flexShrink: 0 }} />
                        <span>{error}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="input-group">
                        <label htmlFor="admin-phone">رقم الهاتف</label>
                        <div style={{ position: 'relative' }}>
                            <Phone size={17} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                                id="admin-phone"
                                type="text"
                                className="input-field"
                                placeholder="777777777"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                required
                                autoComplete="tel"
                                style={{ paddingRight: '38px' }}
                            />
                        </div>
                    </div>

                    <div className="input-group" style={{ marginBottom: '24px' }}>
                        <label htmlFor="admin-password">كلمة المرور</label>
                        <div style={{ position: 'relative' }}>
                            <Lock size={17} style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                                id="admin-password"
                                type="password"
                                className="input-field"
                                placeholder="••••••••"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                                autoComplete="current-password"
                                style={{ paddingRight: '38px' }}
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="btn btn-primary"
                        style={{
                            width: '100%',
                            padding: '12px',
                            fontSize: '15px',
                            opacity: loading ? 0.7 : 1
                        }}
                    >
                        {loading ? 'جاري التحقق...' : 'تسجيل الدخول'}
                    </button>
                </form>

                <div style={{
                    marginTop: '24px',
                    paddingTop: '16px',
                    borderTop: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    color: 'var(--text-muted)'
                }}>
                    <ShieldCheck size={15} style={{ color: 'var(--primary-color)' }} />
                    <span>جلسة إدارية محمية ومشفّرة</span>
                </div>
            </div>
        </div>
    );
};

export default Login;
