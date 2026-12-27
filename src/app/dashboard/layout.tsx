"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import { Frame, Mark, type SymbolName } from "@/components/frame";

export default function DashboardLayout({children}: {children: ReactNode}) {
  const {workspaceId}=useParams<{workspaceId?:string}>();
  const path=usePathname();
  const root="/dashboard/workspaces/"+encodeURIComponent(workspaceId??"");
  const links: [string,string,SymbolName][]=[["/dashboard","Workspaces","layers"]];
  if(workspaceId) links.push(
    [root,"Overview","overview"], [root+"/agents","Agents","agent"],
    [root+"/policy","Policy","lab"], [root+"/decisions","Decision ledger","trace"],
    [root+"/decisions/simulate","Simulation","doc"], [root+"/security","Security Center","proof"]
  );
  const active=links.slice().reverse().find(([url])=>path===url||path.startsWith(url+"/"));
  return <Frame home="/" context={<><Mark name="lock"/><b>Protected workspace</b><Mark name="next" size={14}/><span>{active?.[1]}</span></>}
    tools={<Link href="/demo">Public lab</Link>}
    navigation={<nav aria-label="Workspace sections">{links.map(([url,label,icon],i)=>
      <div key={url}>{(i===0||i===3)&&<div className="group">{i===0?"Workspace":"Governance"}</div>}
      <Link href={url} aria-current={url===active?.[0]?"page":undefined}><Mark name={icon}/>{label}</Link></div>)}</nav>}
    footer={<><div className="rail-note">Workspace access<p>Roles are checked on each request.</p></div>
      <Link href="/"><Mark name="overview"/>Public overview</Link></>}>
    {children}
  </Frame>;
}
