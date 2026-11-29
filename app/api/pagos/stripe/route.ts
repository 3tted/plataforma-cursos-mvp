import type Stripe from "stripe";
import { modificar } from "@/lib/almacen";
import { aplicarEstadoStripe } from "@/lib/compras";
import { stripe } from "@/lib/stripe";

export const dynamic = "force-dynamic";

// Aviso (webhook) de Stripe. Se configura en el panel de Stripe con esta
// dirección (/api/pagos/stripe) y su secreto va en STRIPE_WEBHOOK_SECRET.
//   - checkout.session.completed: con tarjeta ya está pagado; con OXXO o SPEI
//     solo se generó la ficha (todavía no se abre el curso).
//   - checkout.session.async_payment_succeeded: se pagó la ficha o llegó la transferencia.
//   - checkout.session.async_payment_failed: la ficha venció o el pago falló.
// Puede llegar más de una vez: marcar como pagado dos veces no cambia nada.
export async function POST(req: Request) {
  // Sin espacios, saltos de línea ni comillas que se cuelan al pegarlo en Vercel.
  const secreto = process.env.STRIPE_WEBHOOK_SECRET?.trim().replace(/^["']|["']$/g, "");
  const firma = req.headers.get("stripe-signature");
  if (!secreto || !firma) return new Response("Falta la firma o el secreto del webhook.", { status: 400 });

  let evento: Stripe.Event;
  try {
    // La firma se revisa con el cuerpo exactamente como llegó.
    evento = stripe().webhooks.constructEvent(await req.text(), firma, secreto);
  } catch (e) {
    // El motivo (sin datos sensibles) queda en la respuesta para verlo en el panel de Stripe.
    const motivo = e instanceof Error ? e.message.split(/\r?\n/)[0] : "error desconocido";
    // Solo se dice si el secreto tiene la forma de uno de webhook (whsec_…), nunca su valor.
    const pista = secreto.startsWith("whsec_")
      ? "El secreto configurado sí empieza con whsec_: revisa que sea el de este mismo webhook."
      : "El secreto configurado NO empieza con whsec_: no es el secreto de firma del webhook.";
    console.error("Webhook de Stripe rechazado:", motivo);
    return new Response(`Firma no válida: ${motivo} ${pista}`, { status: 400 });
  }

  if (
    evento.type === "checkout.session.completed" ||
    evento.type === "checkout.session.async_payment_succeeded" ||
    evento.type === "checkout.session.async_payment_failed"
  ) {
    const sesion = evento.data.object;
    const uid = sesion.metadata?.compra ?? sesion.client_reference_id;
    if (uid) {
      await modificar((a) => {
        const c = (a.compras ?? []).find((x) => x.uid === uid);
        if (!c) return;
        c.stripeSesion ??= sesion.id;
        if (evento.type === "checkout.session.async_payment_failed") {
          if (c.estado !== "pagado") c.fallida = true;
          return;
        }
        // async_payment_succeeded ya es el aviso de que se pagó la ficha o llegó la transferencia.
        aplicarEstadoStripe(c, {
          pagada: evento.type === "checkout.session.async_payment_succeeded" || sesion.payment_status === "paid",
        });
      });
    }
  }

  // Aviso del pago en sí (opcional en el panel de Stripe): sirve de respaldo para OXXO y SPEI.
  if (evento.type === "payment_intent.succeeded") {
    const uid = evento.data.object.metadata?.compra;
    if (uid) {
      await modificar((a) => {
        const c = (a.compras ?? []).find((x) => x.uid === uid);
        if (c) aplicarEstadoStripe(c, { pagada: true });
      });
    }
  }
  return Response.json({ recibido: true });
}
