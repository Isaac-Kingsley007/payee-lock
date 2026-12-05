'use client';

import { useEffect, useState } from 'react';

type Fields = Record<string, string | null>;
type Evidence = { hash?: string; link?: string };
type Outcome = Evidence & { decision: string; reason: string; requested?: Fields };
type Demo = {
  chainId: number; account: string; ravi: string; maya: string; approved: Fields;
  fixture: boolean; samples: string[]; outcome?: Outcome; rejection?: Evidence;
};

const labels = { po: 'Purchase order', installment: 'Installment', vendor: 'Vendor', recipient: 'Wallet', token: 'Token', amount: 'Amount', due: 'Earliest payment' };

function Terms({ name, fields }: { name: string; fields?: Fields }) {
  return <section className="terms"><h2>{name}</h2><dl>
    {Object.entries(labels).map(([key, label]) => <div key={key}>
      <dt>{label}</dt><dd>{fields?.[key] ?? '—'}</dd>
    </div>)}
  </dl></section>;
}

function Transaction({ hash, link }: Evidence) {
  if (!hash) return null;
  return link ? <a href={link} target="_blank" rel="noreferrer">Open transaction on BaseScan</a> : <code>{hash}</code>;
}

export default function Page() {
  const [demo, setDemo] = useState<Demo>();
  const [text, setText] = useState('');
  const [outcome, setOutcome] = useState<Outcome>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const response = await fetch('/api/invoice', { cache: 'no-store' });
        const data = await response.json();
        if (!active) return;
        if (!response.ok) { setError(data.error); return; }
        setDemo(data);
        setOutcome(current => current?.decision === 'Pending' && data.outcome
          ? { ...data.outcome, requested: current.requested } : current);
        setError('');
      } catch {
        if (active) setError('Unable to load the payment state.');
      }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 2000);
    return () => { active = false; clearInterval(timer); };
  }, []);

  async function process() {
    setBusy(true);
    try {
      const response = await fetch('/api/invoice', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
      });
      const data = await response.json();
      setOutcome(data.decision ? data : undefined);
      if (data.error) setError(data.error);
    } catch {
      setError('Could not reach the server. Check the payment state before retrying.');
    } finally {
      setBusy(false);
    }
  }

  const result = outcome ?? demo?.outcome;
  return <main>
    <header><div><h1>PayeeLock</h1><p>Contractor payments governed by finance</p></div>
      {demo && <div className="network">{demo.chainId === 31337 ? 'Local Anvil' : 'Base Sepolia'}{demo.fixture && ' · Fixture extraction'}</div>}
    </header>
    {error && <p role="alert">{error}</p>}
    {demo && <>
      <section className="vendors" aria-label="Verified vendors">
        <div><strong>Ravi</strong><code>{demo.ravi}</code></div>
        <div><strong>Maya</strong><code>{demo.maya}</code></div>
      </section>
      <section className="invoice">
        <label htmlFor="invoice">Invoice text</label>
        <div className="samples">{['Changed wallet', 'Corrected invoice', 'Duplicate invoice'].map((label, index) =>
          <button key={label} onClick={() => setText(demo.samples[index])}>{label}</button>)}</div>
        <textarea id="invoice" value={text} onChange={event => setText(event.target.value)} rows={8} maxLength={12000} />
        <button className="primary" disabled={busy || !text.trim()} onClick={() => void process()}>{busy ? 'Processing…' : 'Process invoice'}</button>
      </section>
      <div className="comparison"><Terms name="Approved by finance" fields={demo.approved} /><Terms name="Requested on invoice" fields={outcome?.requested} /></div>
      {result && <section className="result" aria-live="polite"><h2>{result.decision}</h2><p>{result.reason}</p><Transaction {...result} /></section>}
      {demo.rejection && <section className="result"><h2>Confirmed rejection</h2>
        <p>The agent submitted Maya’s wallet for Ravi’s installment. The governed operation failed and moved zero Demo USD.</p>
        <Transaction {...demo.rejection} />
      </section>}
      <footer>Governed account <code>{demo.account}</code> · Agent settlement role</footer>
    </>}
  </main>;
}
