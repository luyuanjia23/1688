"use client";

import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode } from "react";
import { X } from "lucide-react";
import type { Product } from "@/lib/workspace";

export function ProductImage({ product }: { product: Product }) {
  return <span className="product-image" aria-hidden="true" style={{
    backgroundPosition: `${(product.image % 3) * 50}% ${product.image < 3 ? 0 : 100}%`,
  }} />;
}

export function ProductIdentity({ product }: { product: Product }) {
  return <div className="product-identity">
    <ProductImage product={product} />
    <div className="min-w-0">
      <div className="product-name">{product.name}</div>
      <div className="product-meta"><span className="asin">{product.asin}</span><span className="meta-divider" />{product.category}</div>
    </div>
  </div>;
}

export function Pill({ children, tone = "neutral", dot = false }: { children: ReactNode; tone?: "neutral" | "blue" | "green" | "amber"; dot?: boolean }) {
  return <span className={`pill pill-${tone}`}>{dot && <span className="pill-dot" />}{children}</span>;
}

export function Empty({ children, detail }: { children: ReactNode; detail?: string }) {
  return <div className="empty-state"><strong>{children}</strong>{detail && <p>{detail}</p>}</div>;
}

export function NumberField({ label, hint, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return <label className="field">
    <span>{label}</span>
    <input {...props} type="number" />
    {hint && <small>{hint}</small>}
  </label>;
}

export function Overlay({ title, header, children, onClose, drawer = false }: {
  title: string;
  header?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  drawer?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  return <dialog ref={dialog} aria-labelledby={titleId} className={drawer ? "overlay drawer" : "overlay modal"}
    onCancel={event => { event.preventDefault(); onClose(); }}
    onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="overlay-inner">
      <div className="overlay-header">
        <div className="min-w-0">
          <h2 id={titleId} className={header ? "sr-only" : ""}>{title}</h2>
          {header}
        </div>
        <button className="icon-button" aria-label="关闭" onClick={onClose}><X size={20} /></button>
      </div>
      <div className="overlay-content">{children}</div>
    </section>
  </dialog>;
}
