"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/Contexto";

// Antes se pagaba una membresía por comunidad; ahora se compra cada curso.
// Los enlaces viejos a /membresia llevan a la compra del curso activo.
export default function PaginaMembresia() {
  const { listo, cursoId } = useApp();
  const router = useRouter();
  useEffect(() => {
    if (!listo) return;
    const leccion = new URLSearchParams(window.location.search).get("leccion");
    router.replace(`/comprar?curso=${encodeURIComponent(cursoId)}${leccion ? `&leccion=${encodeURIComponent(leccion)}` : ""}`);
  }, [listo, cursoId, router]);
  return (
    <div className="pagina-estrecha">
      <p className="texto-suave">Abriendo la compra del curso…</p>
    </div>
  );
}
