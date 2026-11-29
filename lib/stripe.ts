import Stripe from "stripe";
import type { Compra, MetodoCompra } from "./tipos";

// Cobro real con Stripe Checkout: tarjeta (al momento), OXXO y SPEI
// (diferidos). Solo se activa con STRIPE_SECRET_KEY; sin ella, los pagos
// siguen simulados. Con una clave de prueba (sk_test_…) nada se cobra de
// verdad. La cuenta de Stripe debe ser de México para OXXO y SPEI.

let cliente: Stripe | null = null;

export function stripeActivo(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

export function stripe(): Stripe {
  const clave = process.env.STRIPE_SECRET_KEY;
  if (!clave) throw new Error("Falta STRIPE_SECRET_KEY.");
  cliente ??= new Stripe(clave);
  return cliente;
}

/** Stripe en modo de prueba (clave sk_test_…): ningún cobro es real. */
export const stripeDePrueba = () => (process.env.STRIPE_SECRET_KEY ?? "").startsWith("sk_test_");

const TIPOS: Record<MetodoCompra, "card" | "oxxo" | "customer_balance"> = {
  tarjeta: "card",
  oxxo: "oxxo",
  spei: "customer_balance",
};

/** Abre la página de pago de Stripe para una compra y devuelve su id y su dirección. */
export async function abrirCheckout(
  compra: Compra,
  curso: { titulo: string },
  origen: string,
): Promise<{ id: string; url: string }> {
  const s = stripe();
  const volver = `${origen}/comprar?curso=${encodeURIComponent(compra.curso)}`;
  // SPEI necesita un cliente de Stripe (ahí queda su CLABE para transferir).
  const cliente =
    compra.metodo === "spei" ? await s.customers.create({ email: compra.correo, name: compra.nombre, metadata: { cuenta: compra.cuenta } }) : null;
  const sesion = await s.checkout.sessions.create(
    {
      mode: "payment",
      line_items: [
        {
          quantity: 1,
          price_data: { currency: "mxn", unit_amount: compra.monto * 100, product_data: { name: curso.titulo } },
        },
      ],
      allowed_payment_method_types: [TIPOS[compra.metodo]],
      ...(cliente ? { customer: cliente.id } : { customer_email: compra.correo }),
      payment_method_options: {
        oxxo: { expires_after_days: 3 },
        ...(compra.metodo === "spei"
          ? { customer_balance: { funding_type: "bank_transfer" as const, bank_transfer: { type: "mx_bank_transfer" as const } } }
          : {}),
      },
      client_reference_id: compra.uid,
      metadata: { compra: compra.uid, curso: compra.curso },
      // El pago también lleva la compra, para reconocerlo si llega su aviso (payment_intent.succeeded).
      payment_intent_data: { metadata: { compra: compra.uid, curso: compra.curso } },
      success_url: `${volver}&compra=${compra.uid}`,
      cancel_url: volver,
    },
    // La misma compra no abre dos cobros aunque se pida dos veces.
    { idempotencyKey: `compra-${compra.uid}` },
  );
  if (!sesion.url) throw new Error("Stripe no devolvió la página de pago.");
  return { id: sesion.id, url: sesion.url };
}

/** Lo que dice Stripe de una sesión de pago: si ya se pagó y dónde ver la ficha de OXXO o los datos de SPEI. */
export async function estadoDeCheckout(id: string): Promise<{ pagada: boolean; fichaUrl?: string }> {
  const sesion = await stripe().checkout.sessions.retrieve(id, { expand: ["payment_intent"] });
  const intento = typeof sesion.payment_intent === "object" ? sesion.payment_intent : null;
  const siguiente = intento?.next_action;
  const fichaUrl =
    siguiente?.oxxo_display_details?.hosted_voucher_url ?? siguiente?.display_bank_transfer_instructions?.hosted_instructions_url ?? undefined;
  // Con OXXO y SPEI, el pago puede quedar hecho (PaymentIntent "succeeded") antes de que la sesión lo refleje.
  const pagada = sesion.payment_status === "paid" || intento?.status === "succeeded";
  return { pagada, ...(fichaUrl ? { fichaUrl } : {}) };
}
