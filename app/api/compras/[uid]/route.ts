import { consultar } from "@/lib/almacen";
import { compraPublica } from "@/lib/compras";
import { cargarCursos } from "@/lib/curso";
import { error, manejar } from "@/lib/http";

export const dynamic = "force-dynamic";

type Contexto = { params: Promise<{ uid: string }> };

const UID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// La ficha de una compra: quien tiene su UID (no se puede adivinar) la puede
// volver a ver, por ejemplo al regresar de la tienda sin haber entrado.
export const GET = manejar(async (_req: Request, contexto: Contexto) => {
  const { uid } = await contexto.params;
  if (!UID.test(uid)) return error("No encontramos esa compra.", 404);
  const compra = await consultar((a) => (a.compras ?? []).find((c) => c.uid === uid) ?? null);
  if (!compra) return error("No encontramos esa compra.", 404);
  return Response.json(compraPublica(compra, await cargarCursos({ borradores: true })));
});
