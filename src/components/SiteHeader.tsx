"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getLenis } from "@/animations/SmoothScroll";
import { BrandIcon } from "@/components/BrandIcon";
import { Mark } from "@/components/Mark";
import type { SocialPlatform } from "@/content/schema";

export interface HeaderProps {
  handle: string;
  name: string;
  nav: { id: string; label: string; href: string }[];
  contact: { label: string; href: string } | null;
  hideOnScroll: boolean;
  social: { id: string; platform: SocialPlatform; label: string; url: string }[];
}

export function SiteHeader({ handle, name, nav, contact, hideOnScroll, social }: HeaderProps) {
  const [active, setActive] = useState<string | null>(null);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

  // Hide while scrolling down, show again on the way up.
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    let maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const measureScroll = () => {
      maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    };
    const resizeObserver = new ResizeObserver(measureScroll);
    resizeObserver.observe(document.documentElement);

    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        setScrolled(y > 24);
        progressRef.current?.style.setProperty("transform", `scaleX(${maxScroll > 0 ? Math.min(1, y / maxScroll) : 0})`);
        if (hideOnScroll) {
          if (y > lastY + 8 && y > 320) setHidden(true);
          else if (y < lastY - 8 || y < 120) setHidden(false);
        }
        lastY = y;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measureScroll, { passive: true });
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measureScroll);
      cancelAnimationFrame(frame);
    };
  }, [hideOnScroll]);

  // Highlight the section that crosses the middle of the viewport.
  useEffect(() => {
    const ids = [...nav.map((item) => item.id), "contact"];
    const sections = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => Boolean(el));
    const visible = new Map<string, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) visible.set(entry.target.id, entry.isIntersecting);
        const current = ids.find((id) => visible.get(id));
        setActive(current ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [nav]);

  const close = useCallback((restoreFocus = true) => {
    getLenis()?.start();
    setOpen(false);
    if (restoreFocus) toggleRef.current?.focus();
  }, []);

  // Mobile menu: lock page scroll, close on Escape, keep focus inside.
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    getLenis()?.stop();
    const first = menuRef.current?.querySelector<HTMLElement>("a, button");
    first?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key !== "Tab" || !menuRef.current) return;
      const focusable = [toggleRef.current, ...menuRef.current.querySelectorAll<HTMLElement>("a, button")].filter(
        (el): el is HTMLElement => Boolean(el),
      );
      const index = focusable.indexOf(document.activeElement as HTMLElement);
      const next = event.shiftKey ? index - 1 : index + 1;
      if (next < 0 || next >= focusable.length) {
        event.preventDefault();
        focusable[(next + focusable.length) % focusable.length].focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      root.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  return (
    <>
      <header
        className="site-header fixed inset-x-0 top-0 z-50 border-b border-transparent"
        data-hidden={hidden && !open}
        data-scrolled={scrolled && !open}
        onFocusCapture={() => setHidden(false)}
      >
        <div className="shell flex h-[var(--header-h)] items-center justify-between gap-6">
          <a href="#top" className="group flex items-center gap-2.5" aria-label={`${name}, back to top`}>
            <Mark className="size-7 text-fg transition-transform duration-700 ease-[var(--ease-out-expo)] group-hover:-rotate-6" />
            <span className="text-[1.0625rem] font-[560] tracking-[-0.02em] [font-variation-settings:'wdth'_112]">
              {handle}
            </span>
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
            <ul className="flex items-center gap-7 text-[0.9375rem]">
              {nav.map((item) => (
                <li key={item.id}>
                  <a href={item.href} className="nav-link" aria-current={active === item.id ? "true" : undefined}>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
            {contact && (
              <a href={contact.href} className="btn btn-secondary h-10 px-4 text-sm">
                {contact.label}
              </a>
            )}
          </nav>

          <button
            ref={toggleRef}
            type="button"
            className="relative z-[60] -mr-2 flex h-11 items-center px-2 text-[0.9375rem] md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => (open ? close() : setOpen(true))}
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
        <span ref={progressRef} className="header-progress" aria-hidden="true" />
      </header>

      <div
        id="mobile-menu"
        ref={menuRef}
        className="mobile-menu fixed inset-0 z-40 flex flex-col bg-bg md:hidden"
        data-open={open}
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        aria-hidden={!open}
      >
        <nav aria-label="Mobile" className="shell flex flex-1 flex-col justify-center pt-[var(--header-h)]">
          <ul className="flex flex-col gap-1">
            {[...nav, ...(contact ? [{ id: "contact", label: contact.label, href: contact.href }] : [])].map((item, index) => (
              <li key={item.id} data-menu-item style={{ "--i": index } as React.CSSProperties}>
                <a
                  href={item.href}
                  onClick={() => close(false)}
                  tabIndex={open ? 0 : -1}
                  className="t-heading flex items-baseline justify-between py-2 aria-[current=true]:text-accent-text"
                  aria-current={active === item.id ? "true" : undefined}
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div
          className="shell rule-top flex flex-wrap gap-x-6 gap-y-3 py-6"
          data-menu-item
          style={{ "--i": nav.length + 1 } as React.CSSProperties}
        >
          {social.map((link) => (
            <a
              key={link.id}
              href={link.url}
              tabIndex={open ? 0 : -1}
              className="flex items-center gap-2 text-sm text-muted hover:text-fg"
              {...(link.url.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
            >
              <BrandIcon platform={link.platform} className="size-4" />
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </>
  );
}
