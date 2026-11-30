"use client";

import { useMemo, useRef, useState } from "react";
import { IconoBuscar, IconoCerrar, IconoFiltros } from "@/components/Iconos";
import TarjetaComunidad from "@/components/TarjetaComunidad";
import { useTitulo } from "@/components/useTitulo";
import { useApp } from "@/components/Contexto";
import { CATEGORIAS, type ComunidadDirectorio } from "@/lib/comunidades";

// Directorio: todas las comunidades, agrupadas por categoría. Arriba, el
// buscador, el botón «Filtros» (categoría, precio y duración, en un panel que
// no estorba) y el orden. Los filtros elegidos quedan a la vista como
// etiquetas que se quitan con un clic.

/** Id de un título de categoría ("Salud y bienestar" → "tema-salud-y-bienestar"). */
const idDe = (t: string) => `tema-${t.normalize("NFD").replace(/[^\w\s]/g, "").trim().replace(/\s+/g, "-").toLowerCase()}`;

const PRECIOS = [
  { id: "", texto: "Cualquier precio" },
  { id: "menos-500", texto: "Menos de $500", cabe: (p: number) => p < 500 },
  { id: "500-1000", texto: "De $500 a $1,000", cabe: (p: number) => p >= 500 && p <= 1000 },
  { id: "mas-1000", texto: "Más de $1,000", cabe: (p: number) => p > 1000 },
];

const DURACIONES = [
  { id: "", texto: "Cualquier duración" },
  { id: "menos-1h", texto: "Menos de 1 hora", cabe: (m: number) => m < 60 },
  { id: "1-3h", texto: "De 1 a 3 horas", cabe: (m: number) => m >= 60 && m <= 180 },
  { id: "mas-3h", texto: "Más de 3 horas", cabe: (m: number) => m > 180 },
];

const ORDENES = [
  { id: "recomendadas", texto: "Recomendadas" },
  { id: "precio-menor", texto: "Precio: menor a mayor" },
  { id: "precio-mayor", texto: "Precio: mayor a menor" },
  { id: "contenido", texto: "Más contenido" },
];

const TODAS = "Todas";

export default function PaginaComunidades() {
  const { comunidades: COMUNIDADES, cursos } = useApp();
  const [tema, setTema] = useState(TODAS);
  const [precio, setPrecio] = useState("");
  const [duracion, setDuracion] = useState("");
  const [orden, setOrden] = useState("recomendadas");
  const [busqueda, setBusqueda] = useState("");
  const panel = useRef<HTMLDialogElement>(null);
  useTitulo("Comunidades");

  // Precio (el curso más barato) y minutos de contenido de cada comunidad abierta.
  const cifras = useMemo(() => {
    const m = new Map<string, { precio?: number; minutos: number }>();
    for (const c of COMUNIDADES) {
      const suyos = cursos.filter((x) => x.comunidad === c.id && x.publicado);
      if (c.estado !== "activa" || suyos.length === 0) {
        m.set(c.id, { minutos: c.minutos ?? 0 });
        continue;
      }
      m.set(c.id, {
        precio: Math.min(...suyos.map((x) => x.precio)),
        minutos: suyos.reduce((s, x) => s + x.minutos, 0),
      });
    }
    return m;
  }, [COMUNIDADES, cursos]);

  // Las categorías en su orden fijo (más alguna vieja que ya no esté en la lista);
  // «Otro» solo si alguna la usa.
  const temas = useMemo(() => {
    const usadas = new Set(COMUNIDADES.map((c) => c.tema));
    const fijas = CATEGORIAS.filter((t) => t !== "Otro" || usadas.has(t));
    return [...fijas, ...[...usadas].filter((t) => !CATEGORIAS.includes(t))];
  }, [COMUNIDADES]);

  // Todo menos la categoría (para contar cuántas hay en cada una dentro del panel).
  const sinCategoria = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase("es");
    const filtroPrecio = PRECIOS.find((p) => p.id === precio)?.cabe;
    const filtroDuracion = DURACIONES.find((d) => d.id === duracion)?.cabe;
    return COMUNIDADES.filter((c) => {
      const { precio: p, minutos } = cifras.get(c.id) ?? { minutos: 0 };
      if (filtroPrecio && (p === undefined || !filtroPrecio(p))) return false;
      if (filtroDuracion && (!minutos || !filtroDuracion(minutos))) return false;
      return !q || `${c.nombre} ${c.curso} ${c.coach} ${c.tema}`.toLocaleLowerCase("es").includes(q);
    });
  }, [busqueda, precio, duracion, COMUNIDADES, cifras]);

  const visibles = useMemo(() => {
    const lista = sinCategoria.filter((c) => tema === TODAS || c.tema === tema);
    const p = (c: ComunidadDirectorio) => cifras.get(c.id)?.precio;
    const m = (c: ComunidadDirectorio) => cifras.get(c.id)?.minutos ?? 0;
    // Las de ejemplo (sin precio) van al final en cualquier orden.
    if (orden === "precio-menor") return [...lista].sort((a, b) => (p(a) ?? Infinity) - (p(b) ?? Infinity));
    if (orden === "precio-mayor") return [...lista].sort((a, b) => (p(b) ?? -1) - (p(a) ?? -1));
    if (orden === "contenido") return [...lista].sort((a, b) => m(b) - m(a));
    return lista;
  }, [sinCategoria, tema, orden, cifras]);

  const cuantasEn = (t: string) => sinCategoria.filter((c) => t === TODAS || c.tema === t).length;

  // Agrupadas por categoría solo en «Recomendadas» sin categoría elegida; si no, una sola lista.
  const agrupar = tema === TODAS && orden === "recomendadas";
  const grupos = agrupar
    ? temas
        .map((t) => ({
          tema: t,
          comunidades: visibles
            .filter((c) => c.tema === t)
            .sort((a, b) => Number(b.estado === "activa") - Number(a.estado === "activa")),
        }))
        .filter((g) => g.comunidades.length > 0)
    : [{ tema: tema === TODAS ? "Resultados" : tema, comunidades: visibles }];

  const activos = [
    tema !== TODAS && { texto: tema, quitar: () => setTema(TODAS) },
    precio && { texto: PRECIOS.find((p) => p.id === precio)!.texto, quitar: () => setPrecio("") },
    duracion && { texto: DURACIONES.find((d) => d.id === duracion)!.texto, quitar: () => setDuracion("") },
  ].filter(Boolean) as { texto: string; quitar: () => void }[];

  const limpiar = () => {
    setTema(TODAS);
    setPrecio("");
    setDuracion("");
  };

  const conteo = `${visibles.length} ${visibles.length === 1 ? "comunidad" : "comunidades"}`;

  return (
    <div className="directorio">
      <header className="cabecera-pagina">
        <h1>Comunidades</h1>
        <p className="texto-suave">Cada comunidad tiene su coach, sus cursos y su asistente.</p>
      </header>

      <div className="directorio-barra">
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
        <button
          type="button"
          className="boton-filtros"
          aria-haspopup="dialog"
          onClick={() => panel.current?.showModal()}
        >
          <IconoFiltros width={18} height={18} />
          Filtros
          {activos.length > 0 && (
            <span className="boton-filtros-cuenta" aria-label={`${activos.length} activos`}>
              {activos.length}
            </span>
          )}
        </button>
        <label className="orden-directorio">
          <span>Ordenar por</span>
          <select value={orden} onChange={(e) => setOrden(e.target.value)}>
            {ORDENES.map((o) => (
              <option key={o.id} value={o.id}>
                {o.texto}
              </option>
            ))}
          </select>
        </label>
      </div>

      {activos.length > 0 && (
        <div className="filtros-activos" role="group" aria-label="Filtros activos">
          {activos.map((a) => (
            <button key={a.texto} type="button" className="filtro-activo" onClick={a.quitar}>
              {a.texto}
              <IconoCerrar width={14} height={14} />
              <span className="sr-only">(quitar)</span>
            </button>
          ))}
          <button type="button" className="enlace filtros-limpiar" onClick={limpiar}>
            Limpiar filtros
          </button>
        </div>
      )}

      <p className="resultado-busqueda texto-suave" role="status">
        {visibles.length === 0
          ? busqueda.trim() || precio || duracion
            ? "No encontramos comunidades con esos filtros."
            : `Todavía no hay comunidades en ${tema}.`
          : conteo}
      </p>

      {/* Cada categoría ocupa tantas columnas como comunidades tiene (hasta 3) y las pone lado a lado:
          así una categoría con dos comunidades no empuja a las demás ni deja huecos. En una sola
          lista, ocupa todo el ancho. */}
      <div className="directorio-grupos">
        {grupos.map((g) => (
          <section
            key={g.tema}
            className="directorio-grupo"
            data-cartas={agrupar ? Math.min(g.comunidades.length, 3) : 3}
            {...(agrupar ? { "aria-labelledby": idDe(g.tema) } : { "aria-label": g.tema })}
          >
            {/* En una sola lista, los filtros ya lo dicen y cada tarjeta lleva su etiqueta: sin título repetido. */}
            {agrupar && <h2 id={idDe(g.tema)}>{g.tema}</h2>}
            <ul className="directorio-grupo-lista">
              {g.comunidades.map((c) => (
                <TarjetaComunidad key={c.id} comunidad={c} />
              ))}
            </ul>
          </section>
        ))}
      </div>

      <dialog
        ref={panel}
        className="panel-filtros"
        aria-labelledby="panel-filtros-titulo"
        onClick={(e) => e.target === e.currentTarget && panel.current?.close()}
      >
        <div className="panel-filtros-cabecera">
          <h2 id="panel-filtros-titulo">Filtros</h2>
          <button type="button" className="boton-icono" onClick={() => panel.current?.close()}>
            <IconoCerrar width={20} height={20} />
            <span className="sr-only">Cerrar filtros</span>
          </button>
        </div>
        <div className="panel-filtros-cuerpo">
          <fieldset className="grupo-filtro">
            <legend>Categoría</legend>
            <div className="opciones-filtro opciones-filtro-dos">
              {[TODAS, ...temas].map((t) => (
                <label key={t} className="opcion-filtro">
                  <input type="radio" name="categoria" checked={tema === t} onChange={() => setTema(t)} />
                  <span>{t}</span>
                  <span className="opcion-filtro-cuenta cifra">{cuantasEn(t)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="grupo-filtro">
            <legend>Precio</legend>
            <div className="opciones-filtro">
              {PRECIOS.map((p) => (
                <label key={p.id || "todos"} className="opcion-filtro">
                  <input type="radio" name="precio" checked={precio === p.id} onChange={() => setPrecio(p.id)} />
                  <span>{p.texto}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="grupo-filtro">
            <legend>Duración del contenido</legend>
            <div className="opciones-filtro">
              {DURACIONES.map((d) => (
                <label key={d.id || "todas"} className="opcion-filtro">
                  <input type="radio" name="duracion" checked={duracion === d.id} onChange={() => setDuracion(d.id)} />
                  <span>{d.texto}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
        <div className="panel-filtros-pie">
          <button type="button" className="boton boton-fantasma" onClick={limpiar} disabled={activos.length === 0}>
            Limpiar
          </button>
          <button type="button" className="boton" onClick={() => panel.current?.close()}>
            {visibles.length === 0 ? "Sin resultados" : `Ver ${conteo}`}
          </button>
        </div>
      </dialog>
    </div>
  );
}
