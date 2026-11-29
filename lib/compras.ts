import { randomInt, randomUUID } from "crypto";
import type { Almacen } from "./almacen";
import type { Compra, CompraPublica, DatosCurso, MetodoCompra } from "./tipos";

// Compra de cursos con PAGOS SIMULADOS: no se contacta a ningún procesador ni
// se cobra nada. Cada compra lleva un UID que no se puede adivinar; con él se
// consulta la ficha y, cuando haya un procesador real (por ejemplo Stripe),
// será la referencia que liga el cobro con su compra.

export const METODOS_COMPRA: MetodoCompra[] = ["tarjeta", "oxxo", "spei"];
const DIAS_FICHA = 3;

const digitos = (n: number) => Array.from({ length: n }, () => randomInt(10)).join("");

export function nuevaCompra(datos: Omit<Compra, "uid" | "estado" | "referencia" | "creadaEn">, conStripe = false): Compra {
  if (conStripe) {
    // Con Stripe la referencia, la ficha y el cobro los pone Stripe; aquí solo queda pendiente.
    return { uid: randomUUID(), ...datos, estado: "pendiente", referencia: "", creadaEn: new Date().toISOString() };
  }
  const ahora = new Date();
  const compra: Compra = {
    uid: randomUUID(),
    ...datos,
    estado: "pendiente",
    referencia: datos.metodo === "oxxo" ? digitos(14) : datos.metodo === "spei" ? digitos(7) : `TARJETA-DEMO-${digitos(8)}`,
    creadaEn: ahora.toISOString(),
  };
  if (datos.metodo !== "tarjeta") compra.venceEn = new Date(ahora.getTime() + DIAS_FICHA * 24 * 3_600_000).toISOString();
  // CLABE claramente ficticia: empieza con ceros.
  if (datos.metodo === "spei") compra.clabe = `000000${digitos(12)}`;
  // Con tarjeta el cobro es al momento (directo); OXXO y SPEI esperan a que se pague la ficha (diferido).
  if (datos.metodo === "tarjeta") {
    compra.estado = "pagado";
    compra.pagadaEn = compra.creadaEn;
  }
  return compra;
}

export const vencida = (c: Compra) =>
  c.estado === "pendiente" && (c.fallida === true || (!!c.venceEn && Date.parse(c.venceEn) <= Date.now()));

/** Pone al día una compra pendiente de Stripe (si ya se pagó o ya tiene su ficha). Devuelve si cambió. */
export function aplicarEstadoStripe(c: Compra, estado: { pagada: boolean; fichaUrl?: string }): boolean {
  let cambio = false;
  if (estado.fichaUrl && c.fichaUrl !== estado.fichaUrl) {
    c.fichaUrl = estado.fichaUrl;
    cambio = true;
  }
  if (estado.pagada && c.estado !== "pagado") {
    c.estado = "pagado";
    c.pagadaEn = new Date().toISOString();
    delete c.fallida;
    cambio = true;
  }
  return cambio;
}

/** La compra de una cuenta para un curso: la pagada o, si no hay, la pendiente vigente. */
export function compraDeCurso(a: Almacen, cuenta: string, curso: string): Compra | undefined {
  const suyas = (a.compras ?? []).filter((c) => c.cuenta === cuenta && c.curso === curso);
  return suyas.find((c) => c.estado === "pagado") ?? suyas.find((c) => !vencida(c));
}

export const comproCurso = (a: Almacen, cuenta: string, curso: string) =>
  (a.compras ?? []).some((c) => c.cuenta === cuenta && c.curso === curso && c.estado === "pagado");

export function compraPublica({ cuenta: _cuenta, stripeSesion: _sesion, ...c }: Compra, cursos: DatosCurso[]): CompraPublica {
  const d = cursos.find((x) => x.curso.id === c.curso);
  return { ...c, cursoTitulo: d?.curso.titulo ?? "Curso", comunidadNombre: d?.comunidad.nombre ?? "" };
}

/** Quien compra queda unido a la comunidad e inscrito al curso. */
export function inscribirAlComprar(a: Almacen, autor: string, comunidad: string, curso: string): void {
  a.inscripciones ??= [];
  let propia = a.inscripciones.find((i) => i.autor === autor);
  if (!propia) {
    propia = { autor, comunidades: [], cursos: [], desde: new Date().toISOString() };
    a.inscripciones.push(propia);
  }
  propia.comunidades = [...new Set([...(propia.comunidades ?? []), comunidad])];
  propia.cursos = [...new Set([...(propia.cursos ?? []), curso])];
}
