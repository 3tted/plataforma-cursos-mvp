"use client";

import { useMemo, useState } from "react";
import { IconoBuscar } from "@/components/Iconos";
import TarjetaComunidad from "@/components/TarjetaComunidad";
import { useTitulo } from "@/components/useTitulo";
import { useApp } from "@/components/Contexto";
import { CATEGORIAS } from "@/lib/comunidades";

// Directorio: todas las comunidades, agrupadas por categoría. Arriba, el menú
// con las categorías fijas (lib/comunidades.ts), aunque alguna aún no tenga
// comunidades; «Otro» solo sale si alguna la usa.
/** Id de un título de categoría ("Salud y bienestar" → "tema-salud-y-bienestar"). */
const idDe = (t: string) => `tema-${t.normalize("NFD").replace(/[^\w\s]/g, "").trim().replace(/\s+/g, "-").toLowerCase()}`;

export default function PaginaComunidades() {
  const { comunidades: COMUNIDADES } = useApp();
  const [tema, setTema] = useState("Todas");
  const [busqueda, setBusqueda] = useState("");
  useTitulo("Comunidades");

  // Las categorías en su orden fijo (más alguna vieja que ya no esté en la lista);
  // dentro de cada una, primero las reales.
  const temas = useMemo(() => {
    const usadas = new Set(COMUNIDADES.map((c) => c.tema));
    const fijas = CATEGORIAS.filter((t) => t !== "Otro" || usadas.has(t));
    return [...fijas, ...[...usadas].filter((t) => !CATEGORIAS.includes(t))];
  }, [COMUNIDADES]);
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase("es");
    return COMUNIDADES.filter(
      (c) =>
        (tema === "Todas" || c.tema === tema) &&
        (!q || `${c.nombre} ${c.curso} ${c.coach} ${c.tema}`.toLocaleLowerCase("es").includes(q)),
    );
  }, [tema, busqueda, COMUNIDADES]);
  const grupos = temas
    .map((t) => ({
      tema: t,
      comunidades: visibles
        .filter((c) => c.tema === t)
        .sort((a, b) => Number(b.estado === "activa") - Number(a.estado === "activa")),
    }))
    .filter((g) => g.comunidades.length > 0);

  return (
    <div className="directorio">
      <header className="cabecera-pagina">
        <h1>Comunidades</h1>
        <p className="texto-suave">Cada comunidad tiene su coach, sus cursos y su asistente.</p>
      </header>

      <div className="proximas-cabecera">
        <div className="filtros" role="group" aria-label="Filtrar por categoría">
          {["Todas", ...temas].map((t) => (
            <button key={t} type="button" className="filtro" aria-pressed={tema === t} onClick={(e) => {
                setTema(t);
                e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
              }}>
              {t}
            </button>
          ))}
        </div>
        <label className="buscador-comunidades">
          <IconoBuscar width={18} height={18} aria-hidden="true" />
          <span className="sr-only">Buscar una comunidad</span>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por categoría, curso o coach"
            autoComplete="off"
          />
        </label>
      </div>

      <p className="resultado-busqueda texto-suave" role="status">
        {visibles.length === 0
          ? busqueda.trim()
            ? "No encontramos comunidades con esa búsqueda."
            : `Todavía no hay comunidades en ${tema}.`
          : `${visibles.length} ${visibles.length === 1 ? "comunidad" : "comunidades"}`}
      </p>

      {/* Cada categoría ocupa tantas columnas como comunidades tiene (hasta 3) y las pone lado a lado:
          así una categoría con dos comunidades no empuja a las demás ni deja huecos. Con una
          elegida, ocupa todo el ancho. */}
      <div className="directorio-grupos">
        {grupos.map((g) => (
          <section
            key={g.tema}
            className="directorio-grupo"
            data-cartas={tema === "Todas" ? Math.min(g.comunidades.length, 3) : 3}
            {...(tema === "Todas" ? { "aria-labelledby": idDe(g.tema) } : { "aria-label": g.tema })}
          >
            {/* Con una categoría elegida, el filtro ya lo dice y cada tarjeta lleva su etiqueta: sin título repetido. */}
            {tema === "Todas" && <h2 id={idDe(g.tema)}>{g.tema}</h2>}
            <ul className="directorio-grupo-lista">
              {g.comunidades.map((c) => (
                <TarjetaComunidad key={c.id} comunidad={c} />
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
