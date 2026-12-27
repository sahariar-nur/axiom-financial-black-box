import Link from "next/link";
import {Frame,Mark} from "@/components/frame";

export const metadata = { title: "Design system" };
const colors=["paper","surface","ink","metal","green","amber","red"] as const;

export default function DesignSystemPage(){
  return <Frame home="/" context={<b>Design system</b>} tools={<Link href="/dashboard">Protected workspace</Link>}
    navigation={<nav><div><Link href="/"><Mark name="overview"/>Overview</Link></div></nav>} footer={<Link href="/demo">Decision Lab</Link>}>
    <div className="title"><div><h1>Design system</h1><p>Component samples use synthetic values and have no workspace access.</p></div></div>
    <div className="management-stack">
      <section className="management-card"><h2>Semantic palette</h2>
        <div className="swatches">{colors.map(name=><div key={name}><i style={{background:"var(--"+name+")"}}/>{name}</div>)}</div>
      </section>
      <section className="management-card"><h2>Typography and spacing</h2>
        <p>Inter · Tabular numerals · 3,800.00 USD</p><code>QUOTE-042 · 8 / 12 / 16 / 24 px</code>
        <div className="management-actions"><Link className="primary" href="/">Overview</Link><Link className="secondary" href="/demo">Open lab</Link><button className="secondary" disabled>Unavailable</button></div>
      </section>
      <section className="management-card"><h2>Example request states</h2>
        <p>Loading decisions…</p><p>No proposals in this workspace.</p>
        <p className="bad">Request failed. Check the amount.</p><p className="good">Policy evaluation complete.</p>
      </section>
      <section className="management-card"><h2>Controls and states</h2>
        <div className="management-actions"><span className="flag good">Allowed</span><span className="flag review">Review required</span><span className="flag bad">Denied</span></div>
        <div className="management-form"><label>Workspace name<input autoComplete="off" placeholder="Example workspace"/></label>
          <label>Review role<select><option>Operator</option><option>Auditor</option></select></label>
          <label className="field"><input type="checkbox"/>Require human review</label></div>
      </section>
    </div>
  </Frame>;
}
