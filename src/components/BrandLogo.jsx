import { useState } from "react";
import { brandLogo } from "../lib/brands";

/* A brand's logo in a rounded tile; a coloured letter if the logo can't load. */
export default function BrandLogo({ brand, size = 34, radius = 11 }) {
  const [failed, setFailed] = useState(false);
  if (!brand) return null;
  return (
    <span className="flex items-center justify-center shrink-0 overflow-hidden"
      style={{ width: size, height: size, borderRadius: radius, background: failed ? brand.color : "#fff", border: failed ? "none" : "1px solid rgba(0,0,0,.06)", boxShadow: "0 1px 2px rgba(0,0,0,.06)" }}>
      {failed
        ? <span style={{ color: brand.ink || "#fff", fontWeight: 800, fontSize: size * 0.42 }}>{brand.name[0]}</span>
        : <img src={brandLogo(brand, 64)} alt={brand.name} width={size * 0.62} height={size * 0.62} loading="lazy" onError={() => setFailed(true)} style={{ objectFit: "contain" }} />}
    </span>
  );
}
