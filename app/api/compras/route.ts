import { consultar, modificar } from "@/lib/almacen";
import { aplicarEstadoStripe, compraDeCurso, compraPublica, inscribirAlComprar, METODOS_COMPRA, nuevaCompra } from "@/lib/compras";
import { abrirCheckout, estadoDeCheckout, stripeActivo, stripeDePrueba } from "@/lib/stripe";
import { correoValido, cuentaPorCorreo, nombreLibre, normalizarCorreo, nuevoIdCuenta } from "@/lib/cuentas";
import { cargarCurso, cargarCursos, idCurso } from "@/lib/curso";
import { ErrorDeDatos, SinPermiso, leerJson, manejar, texto } from "@/lib/http";
import { cuentaDeReq, empresaDeDatos } from "@/lib/permisos";
import { abrirSesion, cookieDeSesion, cuentaEn, huellaDe } from "@/lib/sesion";
import type { Cuenta, MetodoCompra } from "@/lib/tipos";

export const dynamic = "force-dynamic";

// Compra de un curso, al estilo Hotmart: no hace falta tener cuenta para
// comprar. Con { curso, nombre, correo, metodo }:
//   - con sesión, la compra es de esa cuenta;
//   - sin sesión y con un correo nuevo, se crea la cuenta y queda con sesión;
//   - sin sesión y con un correo que ya tiene cuenta, la compra se suma a esa
//     cuenta, pero hay que entrar para verla (nadie entra a una cuenta ajena).
// Con STRIPE_SECRET_KEY se cobra con Stripe: la respuesta trae `pagarEn`, la
// página de pago de Stripe, y la compra se marca pagada con su aviso (webhook).
// Sin Stripe, los pagos son SIMULADOS: con tarjeta se da por cobrado al
// momento; OXXO y SPEI quedan pendientes hasta que se simula el pago.

export const GET = manejar(async (req: Request) => {
  const cuenta = await cuentaDeReq(req);
  const cursos = await cargarCursos({ borradores: true });
  let suyas = await consultar((a) => (a.compras ?? []).filter((c) => c.cuenta === cuenta.id));
  // Las pendientes de Stripe se revisan con Stripe, por si su aviso todavía no llega.
  const porRevisar = stripeActivo() ? suyas.filter((c) => c.estado === "pendiente" && c.stripeSesion && !c.fallida).slice(0, 5) : [];
  if (porRevisar.length) {
    const estados = await Promise.all(porRevisar.map((c) => estadoDeCheckout(c.stripeSesion!).catch(() => null)));
    suyas = await modificar((a) => {
      porRevisar.forEach((c, i) => {
        const guardada = (a.compras ?? []).find((x) => x.uid === c.uid);
        if (guardada && estados[i]) aplicarEstadoStripe(guardada, estados[i]!);
      });
      return (a.compras ?? []).filter((c) => c.cuenta === cuenta.id);
    });
  }
  return Response.json(suyas.map((c) => compraPublica(c, cursos)));
});

export const POST = manejar(async (req: Request) => {
  const datos = await leerJson(req);
  const metodo = datos.metodo as MetodoCompra;
  if (!METODOS_COMPRA.includes(metodo)) throw new ErrorDeDatos("Elige cómo quieres pagar.");
  const curso = await cargarCurso(await idCurso(datos.curso));
  if (curso.curso.sinPublicar) throw new ErrorDeDatos("Este curso todavía no está a la venta.");
  if (!curso.curso.precio) throw new ErrorDeDatos("Este curso es gratis: no hace falta comprarlo.");

  const h = huellaDe(req);
  const conSesion = await consultar((a) => cuentaEn(a, h));
  const nombre = conSesion ? conSesion.nombre : texto(datos.nombre, "nombre", 60);
  if (!conSesion && nombre.length < 2) throw new ErrorDeDatos("Escribe tu nombre (al menos 2 letras).");
  const correo = conSesion ? conSesion.correo : normalizarCorreo(datos.correo);
  if (!conSesion && !correoValido(correo)) throw new ErrorDeDatos("Escribe un correo válido, por ejemplo ana@correo.com.");
  if (conSesion?.empresa && conSesion.empresa === empresaDeDatos(curso)) {
    throw new ErrorDeDatos("Este curso es de tu empresa: ya tienes acceso completo.");
  }

  const cursos = [curso];
  const conStripe = stripeActivo();
  const r = await modificar((a) => {
    let cuenta: Cuenta | null = conSesion ? (a.cuentas ?? []).find((c) => c.id === conSesion.id) ?? null : null;
    let nueva = false;
    let requiereEntrar = false;
    if (!cuenta) {
      cuenta = cuentaPorCorreo(a, correo) ?? null;
      if (cuenta) requiereEntrar = true;
      else {
        // Cuenta nueva sin contraseña: la pone después desde el correo (o desde su perfil).
        cuenta = { id: nuevoIdCuenta(), correo, nombre: nombreLibre(a, nombre), rol: "alumno", creadaEn: new Date().toISOString() };
        a.cuentas = [...(a.cuentas ?? []), cuenta];
        nueva = true;
      }
    }
    const previa = compraDeCurso(a, cuenta.id, curso.curso.id);
    if (previa?.estado === "pagado") {
      return { compra: previa, nueva, requiereEntrar, yaComprado: true, token: null as string | null };
    }
    // Una ficha pendiente del mismo método se reutiliza: dos clics no generan dos cobros.
    // Sin sesión no se muestra la ficha de otra persona: se genera una nueva.
    // Con Stripe solo se reutiliza si ya tiene su ficha; si no, se abre otra página de pago.
    if (previa && previa.metodo === metodo && !requiereEntrar && (!conStripe || previa.fichaUrl)) {
      return { compra: previa, nueva, requiereEntrar, yaComprado: false, token: null as string | null };
    }
    const compra = nuevaCompra({
      curso: curso.curso.id,
      comunidad: curso.comunidad.id,
      cuenta: cuenta.id,
      nombre: cuenta.nombre,
      correo: cuenta.correo,
      metodo,
      monto: curso.curso.precio,
    }, conStripe);
    a.compras = [...(a.compras ?? []), compra];
    inscribirAlComprar(a, cuenta.nombre, curso.comunidad.id, curso.curso.id);
    return { compra, nueva, requiereEntrar, yaComprado: false, token: nueva ? abrirSesion(a, cuenta.id) : null };
  });

  // Sin sesión, de un correo que ya compró no se dice nada más: solo que entre a su cuenta.
  if (r.requiereEntrar && r.yaComprado) {
    return Response.json({ compra: null, cuentaNueva: false, requiereEntrar: true, yaComprado: false });
  }
  // Con Stripe, la compra nueva se paga en su página de pago.
  let pagarEn: string | null = null;
  if (conStripe && !r.yaComprado && r.compra.estado === "pendiente" && !r.compra.stripeSesion) {
    try {
      const checkout = await abrirCheckout(r.compra, curso.curso, new URL(req.url).origin);
      pagarEn = checkout.url;
      await modificar((a) => {
        const c = (a.compras ?? []).find((x) => x.uid === r.compra.uid);
        if (c) c.stripeSesion = checkout.id;
      });
    } catch (e) {
      console.error("Stripe no abrió la página de pago:", e);
      await modificar((a) => {
        const c = (a.compras ?? []).find((x) => x.uid === r.compra.uid);
        if (c) c.fallida = true;
      });
      throw new ErrorDeDatos("No pudimos abrir la página de pago. Inténtalo de nuevo en un momento.");
    }
  }
  const cuerpo = {
    compra: compraPublica(r.compra, cursos),
    cuentaNueva: r.nueva,
    requiereEntrar: r.requiereEntrar,
    yaComprado: r.yaComprado,
    pagarEn,
  };
  return Response.json(cuerpo, {
    status: r.yaComprado ? 200 : 201,
    headers: r.token ? { "Set-Cookie": cookieDeSesion(req, r.token) } : undefined,
  });
});

// Solo mientras los pagos son de prueba (simulados o Stripe de prueba): la
// cuenta con sesión se sale de todos sus cursos para volver a probar desde
// cero. Borra sus compras, sus inscripciones, su avance, sus repasos, sus
// exámenes, sus prácticas y sus resultados de diagnósticos. Sus publicaciones se quedan.
export const DELETE = manejar(async (req: Request) => {
  if (stripeActivo() && !stripeDePrueba()) throw new SinPermiso("Con cobros reales no se pueden borrar compras.");
  const cuenta = await cuentaDeReq(req);
  const autor = cuenta.nombre;
  const borrados = await modificar((a) => {
    let total = 0;
    const quitar = <T,>(lista: T[] | undefined, queda: (x: T) => boolean): T[] => {
      const antes = lista ?? [];
      const quedan = antes.filter(queda);
      total += antes.length - quedan.length;
      return quedan;
    };
    a.compras = quitar(a.compras, (c) => c.cuenta !== cuenta.id);
    a.inscripciones = quitar(a.inscripciones, (i) => i.autor !== autor);
    a.progreso = quitar(a.progreso, (p) => p.autor !== autor);
    a.repasos = quitar(a.repasos, (r) => r.autor !== autor);
    a.examenes = quitar(a.examenes, (x) => x.autor !== autor);
    a.entregas = quitar(a.entregas, (e) => e.cuenta !== cuenta.id);
    a.diagnosticos = quitar(a.diagnosticos, (d) => d.cuenta !== cuenta.id);
    return total;
  });
  return Response.json({ borrados });
});
