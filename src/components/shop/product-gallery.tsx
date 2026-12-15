"use client";

import { useState } from "react";
import { PartImage } from "./product-card";

export function ProductGallery({ images, alt }: { images: string[]; alt: string }) {
  const [active, setActive] = useState(0);
  const main = images[active] ?? images[0] ?? null;
  return (
    <div className="space-y-3">
      <PartImage src={main} alt={alt} className="aspect-square w-full rounded-lg border border-zinc-200 bg-white" />
      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-2" data-testid="gallery-thumbs">
          {images.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => setActive(i)}
                aria-label={`${alt} (${i + 1}/${images.length})`}
                aria-current={i === active}
                className={`block w-full rounded border-2 bg-white p-0.5 ${i === active ? "border-brand-600" : "border-zinc-200 hover:border-zinc-400"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" loading="lazy" className="aspect-square w-full object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
