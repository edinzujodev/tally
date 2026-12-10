import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { uid, useStore } from '../lib/store.jsx';
import { Icon } from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { todayISO } from '../lib/invoice.js';

export const fmtDuration = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
};

const dayKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const timeOf = (ms) => new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

export default function TimeTracking() {
  const { state, dispatch } = useStore();
  const navigate = useNavigate();
  const running = state.runningTimer;
  const [draft, setDraft] = useState({ description: '', clientId: '', rate: '' });
  const [now, setNow] = useState(Date.now());
  const [selected, setSelected] = useState([]);
  const [filter, setFilter] = useState('unbilled');
  const [manual, setManual] = useState(null);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  const clientName = (id) => state.clients.find((c) => c.id === id)?.name || '';
  const fields = running || draft;
  const rateOf = (id) => state.clients.find((c) => c.id === id)?.hourlyRate || '';
  const setField = (k) => (e) => {
    const v = e.target.value;
    const patch = k === 'clientId' ? { clientId: v, rate: rateOf(v) || fields.rate } : { [k]: v };
    if (running) dispatch({ type: 'timer/update', patch });
    else setDraft({ ...draft, ...patch });
  };

  const start = () => dispatch({ type: 'timer/start', timer: draft });
  const stop = () => {
    dispatch({ type: 'timer/stop' });
    setDraft({ description: '', clientId: running?.clientId || '', rate: running?.rate || '' });
  };

  const entries = state.timeEntries.filter((e) =>
    filter === 'all' ? true : filter === 'unbilled' ? !e.invoiceId : !!e.invoiceId
  );

  const groups = useMemo(() => {
    const g = {};
    for (const e of entries) (g[dayKey(e.start)] ||= []).push(e);
    return Object.entries(g).sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries]);

  const weekSeconds = useMemo(() => {
    const d = new Date();
    const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)).getTime();
    return state.timeEntries.filter((e) => e.start >= monday).reduce((s, e) => s + e.seconds, 0);
  }, [state.timeEntries]);

  const unbilledSeconds = state.timeEntries.filter((e) => !e.invoiceId).reduce((s, e) => s + e.seconds, 0);

  const toggle = (id) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const invoiceSelected = () => {
    const ids = selected.filter((id) => state.timeEntries.find((e) => e.id === id && !e.invoiceId));
    if (!ids.length) return;
    navigate('/invoices/new', { state: { timeEntryIds: ids } });
  };

  const saveManual = (e) => {
    e.preventDefault();
    const start = new Date(`${manual.date}T${manual.from}`).getTime();
    let end = new Date(`${manual.date}T${manual.to}`).getTime();
    if (end <= start) end += 24 * 3600 * 1000;
    dispatch({
      type: 'time/save',
      entry: {
        id: manual.id || uid(), description: manual.description || 'Untitled work', clientId: manual.clientId,
        rate: Number(manual.rate) || 0, start, end, seconds: Math.round((end - start) / 1000), invoiceId: manual.invoiceId || null,
      },
    });
    setManual(null);
  };

  const openManual = (entry) => {
    if (entry) {
      const pad = (n) => String(n).padStart(2, '0');
      const hm = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
      setManual({ ...entry, date: dayKey(entry.start), from: hm(entry.start), to: hm(entry.end) });
    } else {
      setManual({ description: '', clientId: draft.clientId, rate: draft.rate, date: todayISO(), from: '09:00', to: '10:00' });
    }
  };

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Track my time</h1>
          <p className="muted">This week {fmtDuration(weekSeconds)} · Unbilled {fmtDuration(unbilledSeconds)}</p>
        </div>
        <button className="btn" onClick={() => openManual(null)}><Icon name="plus" /> Add time manually</button>
      </header>

      <div className={`card timer ${running ? 'is-running' : ''}`}>
        <input className="timer-desc" placeholder="What are you working on?" value={fields.description}
          onChange={setField('description')} onKeyDown={(e) => e.key === 'Enter' && !running && start()} />
        <select value={fields.clientId} onChange={setField('clientId')}>
          <option value="">No client</option>
          {state.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input className="timer-rate" type="number" min="0" step="any" placeholder="Rate / hr" value={fields.rate} onChange={setField('rate')} />
        <div className="timer-clock">{running ? fmtDuration((now - running.startedAt) / 1000) : '0:00:00'}</div>
        {running ? (
          <>
            <button className="btn danger-solid" onClick={stop}><Icon name="stop" /> Stop</button>
            <button className="btn-icon" title="Discard" onClick={() => confirm('Discard the running timer?') && dispatch({ type: 'timer/discard' })}><Icon name="x" /></button>
          </>
        ) : (
          <button className="btn primary" onClick={start}><Icon name="play" /> Start</button>
        )}
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="seg">
            {['unbilled', 'billed', 'all'].map((f) => (
              <button key={f} className={filter === f ? 'active' : ''} onClick={() => { setFilter(f); setSelected([]); }}>{f[0].toUpperCase() + f.slice(1)}</button>
            ))}
          </div>
          <span className="grow" />
          {selected.length > 0 && (
            <button className="btn primary small" onClick={invoiceSelected}>
              <Icon name="file" /> Create invoice from {selected.length} entr{selected.length === 1 ? 'y' : 'ies'}
            </button>
          )}
        </div>

        {groups.length === 0 ? (
          <div className="empty"><p className="muted">No {filter === 'all' ? '' : filter} time entries yet. Start the timer above.</p></div>
        ) : groups.map(([day, list]) => (
          <div key={day} className="day-group">
            <div className="day-head">
              <span>{new Date(day + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
              <span>{fmtDuration(list.reduce((s, e) => s + e.seconds, 0))}</span>
            </div>
            {list.map((e) => (
              <div key={e.id} className="entry">
                <input type="checkbox" disabled={!!e.invoiceId} checked={selected.includes(e.id)} onChange={() => toggle(e.id)} />
                <div className="entry-main">
                  <div className="strong">{e.description}</div>
                  <div className="muted small">
                    {clientName(e.clientId) || 'No client'}{e.rate ? ` · ${e.rate}/hr` : ''}
                    {e.invoiceId && (() => {
                      const inv = state.invoices.find((i) => i.id === e.invoiceId);
                      return inv ? <> · billed on <Link to={`/invoices/${inv.id}`}>{inv.number}</Link></> : null;
                    })()}
                  </div>
                </div>
                <div className="muted small">{timeOf(e.start)} – {timeOf(e.end)}</div>
                <div className="entry-dur">{fmtDuration(e.seconds)}</div>
                <button className="btn-icon" title="Edit" onClick={() => openManual(e)}><Icon name="edit" size={16} /></button>
                <button className="btn-icon danger" title="Delete" onClick={() => confirm('Delete this entry?') && dispatch({ type: 'time/delete', id: e.id })}><Icon name="trash" size={16} /></button>
              </div>
            ))}
          </div>
        ))}
      </div>

      {manual && (
        <Modal title={manual.id ? 'Edit time entry' : 'Add time manually'} onClose={() => setManual(null)}>
          <form className="form-grid" onSubmit={saveManual}>
            <label className="span-2">Description<input autoFocus value={manual.description} onChange={(e) => setManual({ ...manual, description: e.target.value })} /></label>
            <label>Client
              <select value={manual.clientId} onChange={(e) => setManual({ ...manual, clientId: e.target.value, rate: rateOf(e.target.value) || manual.rate })}>
                <option value="">No client</option>
                {state.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
            <label>Rate / hr<input type="number" min="0" step="any" value={manual.rate} onChange={(e) => setManual({ ...manual, rate: e.target.value })} /></label>
            <label>Date<input type="date" required value={manual.date} onChange={(e) => setManual({ ...manual, date: e.target.value })} /></label>
            <span />
            <label>From<input type="time" required value={manual.from} onChange={(e) => setManual({ ...manual, from: e.target.value })} /></label>
            <label>To<input type="time" required value={manual.to} onChange={(e) => setManual({ ...manual, to: e.target.value })} /></label>
            <div className="span-2 form-actions">
              <button type="button" className="btn ghost" onClick={() => setManual(null)}>Cancel</button>
              <button type="submit" className="btn primary">Save entry</button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
