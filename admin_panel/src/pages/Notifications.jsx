import React, { useState, useEffect } from 'react';
import { Send, Bell, CheckCircle2, AlertCircle, Users } from 'lucide-react';
import api from '../api/axios';

const Notifications = () => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState('all');
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const res = await api.get('/notifications');
      const data = res.data?.data;
      setHistory(Array.isArray(data) ? data : (data?.items || []));
    } catch {
      // Ignore if admin has no personal notifications yet
    }
  };

  const showFeedback = (type, text) => {
    setFeedback({ type, text });
    setTimeout(() => setFeedback(null), 4000);
  };

  const handleSend = async (e) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      showFeedback('error', 'يرجى كتابة عنوان ونص الإشعار قبل الإرسال.');
      return;
    }

    setSending(true);
    try {
      const res = await api.post('/notifications/send', {
        target,
        title: title.trim(),
        message: message.trim(),
        type: 'system'
      });

      const sentCount = res.data?.data?.sentCount;
      showFeedback(
        'success',
        sentCount ? `تم إرسال الإشعار بنجاح إلى ${sentCount} مستخدم.` : 'تم إرسال الإشعار بنجاح.'
      );

      setHistory((prev) => [
        {
          id: Date.now(),
          title: title.trim(),
          message: message.trim(),
          target,
          createdAt: new Date().toISOString()
        },
        ...prev
      ]);
      setTitle('');
      setMessage('');
    } catch (error) {
      showFeedback('error', error.response?.data?.message || 'حدث خطأ أثناء إرسال الإشعار.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ margin: '0 0 4px 0' }}>مركز الإشعارات والتنبيهات</h1>
          <p style={{ margin: 0, fontSize: '14px' }}>إرسال تنبيهات جماعية أو موجهة للعملاء والتجار مباشرة</p>
        </div>
      </div>

      {feedback && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 16px',
            borderRadius: '10px',
            marginBottom: '20px',
            background: feedback.type === 'success' ? 'var(--success-soft)' : 'var(--danger-soft)',
            color: feedback.type === 'success' ? 'var(--success)' : 'var(--danger)',
            fontWeight: 600,
            fontSize: '14px'
          }}
        >
          {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '20px' }}>
        <form onSubmit={handleSend} className="glass-card">
          <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px' }}>
            <Bell size={19} color="var(--primary-color)" />
            إرسال إشعار جديد
          </h2>

          <div className="input-group">
            <label>الفئة المستهدفة</label>
            <select value={target} onChange={(e) => setTarget(e.target.value)} className="input-field">
              <option value="all">جميع المستخدمين (عملاء وتجار)</option>
              <option value="customers">العملاء فقط</option>
              <option value="merchants">التجار فقط</option>
            </select>
          </div>

          <div className="input-group">
            <label>عنوان الإشعار</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-field"
              placeholder="مثال: عروض نهاية الأسبوع متاحة الآن!"
              required
            />
          </div>

          <div className="input-group">
            <label>نص الإشعار</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="input-field"
              rows="4"
              placeholder="اكتب تفاصيل الإشعار هنا..."
              required
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={sending}>
            <Send size={17} />
            {sending ? 'جاري الإرسال...' : 'إرسال الإشعار الآن'}
          </button>
        </form>

        <div className="glass-card">
          <h2 style={{ marginBottom: '20px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '17px' }}>
            <Users size={19} color="var(--primary-color)" />
            أحدث الإشعارات والتنبيهات
          </h2>

          {history.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px 16px' }}>
              لا توجد إشعارات مسجلة حالياً
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '380px', overflowY: 'auto' }}>
              {history.slice(0, 12).map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'var(--surface-alt)',
                    border: '1px solid var(--border-color)'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                    <strong style={{ fontSize: '14px' }}>{item.title}</strong>
                    <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                      {new Date(item.createdAt || item.created_at).toLocaleDateString('ar-YE')}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>{item.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Notifications;
