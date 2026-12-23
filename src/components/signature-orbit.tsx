"use client";

import { useEffect, useRef } from "react";
import { Icon } from "@/components/icons";

export function SignatureOrbit() {
  const orbitRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const orbit = orbitRef.current;
    if (!orbit) return;
    if (!("IntersectionObserver" in window)) {
      orbit.dataset.active = String(!document.hidden);
      return;
    }

    const setActive = () => {
      orbit.dataset.active = String(!document.hidden && orbit.dataset.inView === "true");
    };
    const handleVisibilityChange = () => setActive();
    const observer = new IntersectionObserver(([entry]) => {
      orbit.dataset.inView = String(entry.isIntersecting);
      setActive();
    }, { threshold: 0.01, rootMargin: "120px 0px" });

    observer.observe(orbit);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return (
    <div
      ref={orbitRef}
      className="hero-visual signature-orbit"
      data-active="false"
      data-in-view="false"
      role="img"
      aria-label="Decorative AXIOM decision-provenance illustration. Policy and audit context orbit a glass core; this is not a live system."
    >
      <div className="orbit-atmosphere" aria-hidden="true" />
      <div className="orbit-track orbit-track--outer" aria-hidden="true"><span className="orbit-ring"><i className="orbit-marker" /></span></div>
      <div className="orbit-track orbit-track--middle" aria-hidden="true"><span className="orbit-ring"><i className="orbit-marker" /></span></div>
      <div className="orbit-track orbit-track--inner" aria-hidden="true"><span className="orbit-ring"><i className="orbit-marker" /></span></div>

      <div className="orbit-core" aria-hidden="true">
        <span className="core-sheen" />
        <span className="core-lens" />
        <span className="core-axis core-axis--vertical" />
        <span className="core-axis core-axis--horizontal" />
        <span className="core-nucleus" />
        <span className="orbit-core-label">DECISION<br />PROVENANCE</span>
      </div>

      <div className="orbit-capsule orbit-capsule--policy" aria-hidden="true">
        <Icon name="layers" size={17} />
        <span><strong>Policy context</strong><small>RULES · VERSION · SCOPE</small></span>
      </div>
      <div className="orbit-capsule orbit-capsule--audit" aria-hidden="true">
        <Icon name="ledger" size={17} />
        <span><strong>Audit record</strong><small>STRUCTURED · VERIFIABLE</small></span>
      </div>
      <span className="visual-caption">DESIGNED FOR FINANCIAL ACCOUNTABILITY</span>
    </div>
  );
}
