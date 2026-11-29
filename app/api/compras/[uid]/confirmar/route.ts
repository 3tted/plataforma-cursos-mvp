import { modificar } from "@/lib/almacen";
import { compraPublica, vencida } from "@/lib/compras";
import { cargarCursos } from "@/lib/curso";
import { ErrorDeDatos, error, manejar } from "@/lib/http";
import { stripeActivo } from "@/lib/stripe";

export const dynamic = "force-dynamic";

type Contexto = { params: Promise<{ uid: string }> };

// SIMULA el aviso (webhook) que mandaría el procesador de pagos cuando se paga
// la ficha de OXXO o llega la transferencia SPEI. Con un procesador real, esta
// ruta la llamaría él (firmada), no el navegador.
export const POST = manejar(async (_req: Request, contexto: Contexto) => {
  const { uid } = await contexto.params;
  // Con Stripe conectado, los pagos los confirma Stripe, no un botón.
  if (stripeActivo()) return error("Los pagos se confirman con Stripe.", 403);
  const compra = await modificar((a) => {
    const c = (a.compras ?? []).find((x) => x.uid === uid);
    if (!c) return null;
    if (c.estado === "pagado") return c;
    if (vencida(c)) throw new ErrorDeDatos("Esta ficha ya venció. Genera una nueva desde la página del curso.");
    c.estado = "pagado";
    c.pagadaEn = new Date().toISOString();
    return c;
  });
  if (!compra) return error("No encontramos esa compra.", 404);
  return Response.json(compraPublica(compra, await cargarCursos({ borradores: true })));
});
