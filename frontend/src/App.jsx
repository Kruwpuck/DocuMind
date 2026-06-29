import { useState } from 'react';
import api from './api';

export default function App() {
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [docs, setDocs] = useState([]);
  const [selected, setSelected] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const auth = async (path) => {
    setError('');
    try {
      const { data } = await api.post(`/auth/${path}`, { email, password });
      localStorage.setItem('token', data.accessToken);
      setToken(data.accessToken);
      loadDocs();
    } catch (e) {
      setError(e.response?.data?.message || 'Terjadi kesalahan');
    }
  };

  const loadDocs = async () => {
    const { data } = await api.get('/documents');
    setDocs(data);
  };

  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    await api.post('/documents', fd);
    loadDocs();
    e.target.value = '';
  };

  const ask = async () => {
    if (!selected || !question) return;
    setLoading(true);
    setAnswer('');
    setError('');
    try {
      const { data } = await api.post('/qa/ask', { documentId: selected, question });
      setAnswer(data.answer);
    } catch (e) {
      setError(e.response?.data?.message || 'Gagal mendapat jawaban');
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    localStorage.clear();
    setToken('');
    setDocs([]);
    setSelected('');
    setAnswer('');
  };

  if (!token) {
    return (
      <div style={{ maxWidth: 360, margin: '80px auto', fontFamily: 'sans-serif' }}>
        <h2>DocuMind</h2>
        {error && <p style={{ color: 'red' }}>{error}</p>}
        <input
          placeholder="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          style={{ display: 'block', width: '100%', marginBottom: 8, padding: 6 }}
        />
        <input
          placeholder="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          style={{ display: 'block', width: '100%', marginBottom: 12, padding: 6 }}
        />
        <button onClick={() => auth('login')} style={{ marginRight: 8 }}>Login</button>
        <button onClick={() => auth('register')}>Register</button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 680, margin: '40px auto', fontFamily: 'sans-serif' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>DocuMind</h2>
        <button onClick={logout}>Logout</button>
      </div>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      <section>
        <h3>Upload Dokumen</h3>
        <input type="file" accept=".pdf,.txt" onChange={upload} />
      </section>

      <section>
        <h3>Dokumen Kamu</h3>
        {docs.length === 0 ? (
          <p style={{ color: '#666' }}>Belum ada dokumen. Upload dulu.</p>
        ) : (
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            style={{ width: '100%', padding: 6 }}
          >
            <option value="">— pilih dokumen —</option>
            {docs.map((d) => (
              <option key={d.id} value={d.id}>{d.filename}</option>
            ))}
          </select>
        )}
      </section>

      <section>
        <h3>Tanya tentang Dokumen</h3>
        <textarea
          rows={3}
          style={{ width: '100%', padding: 6 }}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Tulis pertanyaanmu..."
          disabled={!selected}
        />
        <button
          onClick={ask}
          disabled={!selected || !question.trim() || loading}
          style={{ marginTop: 6 }}
        >
          {loading ? 'Memproses…' : 'Tanya'}
        </button>
      </section>

      {answer && (
        <section style={{ marginTop: 16, padding: 12, background: '#f4f4f4', borderRadius: 8 }}>
          <strong>Jawaban:</strong>
          <p style={{ whiteSpace: 'pre-wrap', marginTop: 8 }}>{answer}</p>
        </section>
      )}
    </div>
  );
}
