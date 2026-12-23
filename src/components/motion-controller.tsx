"use client";

import { useEffect } from "react";

export function MotionController() {
  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>("[data-reveal]");
    const sentinel = document.querySelector<HTMLElement>("[data-scroll-sentinel]");

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("is-revealed"));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const target = entry.target;
        if (target instanceof HTMLElement && target.hasAttribute("data-reveal") && entry.isIntersecting) {
          target.classList.add("is-revealed");
          observer.unobserve(target);
        }
        if (target === sentinel) document.body.classList.toggle("has-scrolled", !entry.isIntersecting);
      }
    }, { threshold: 0, rootMargin: "0px 0px -8% 0px" });

    targets.forEach((target) => observer.observe(target));
    if (sentinel) observer.observe(sentinel);
    document.body.classList.add("motion-ready");

    return () => {
      observer.disconnect();
      document.body.classList.remove("motion-ready", "has-scrolled");
    };
  }, []);

  return null;
}
