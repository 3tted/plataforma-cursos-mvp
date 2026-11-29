"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import CodigoBarras from "@/components/CodigoBarras";
import { useApp } from "@/components/Contexto";
import { IconoCheck, IconoCopiar, IconoDescargar, IconoEnviar, IconoFlechaDer } from "@/components/Iconos";
import PortadaTema from "@/components/PortadaTema";
import { useTitulo } from "@/components/useTitulo";
import { agrupar, api, fechaCorta, moneda } from "@/lib/cliente";
import type { CompraPublica, CuentaPublica as Usuario, MetodoCompra } from "@/lib/tipos";

// Compra de un curso al estilo Hotmart: arriba el curso que se compra y abajo
// un solo formulario (nombre, correo y método). No hace falta tener cuenta:
// al pagar se crea sola. PAGOS SIMULADOS: no se pide ni se cobra nada real.

const METODOS: { id: MetodoCompra; nombre: string; detalle: string }[] = [
  { id: "tarjeta", nombre: "Tarjeta de crédito o débito", detalle: "Pagas al momento y el curso se abre enseguida." },
  { id: "oxxo", nombre: "Efectivo en OXXO", detalle: "Te damos una ficha para pagar en cualquier tienda." },
  { id: "spei", nombre: "Transferencia SPEI", detalle: "Transfiere desde la app de tu banco." },
];

interface Respuesta {
  compra: CompraPublica | null;
  cuentaNueva: boolean;
  requiereEntrar: boolean;
  yaComprado: boolean;
  /** Con Stripe: la página de pago a la que se manda a la persona. */
  pagarEn?: string | null;
}

function Copiar({ texto, que }: { texto: string; que: string }) {
  const [hecho, setHecho] = useState(false);
  return (
    <button
      type="button"
      className="boton-icono boton-icono-chico"
      aria-label={hecho ? `${que} copiada` : `Copiar ${que}`}
      title={hecho ? "Copiado" : "Copiar"}
      onClick={() =>
        navigator.clipboard
          ?.writeText(texto)
          .then(() => {
            setHecho(true);
            setTimeout(() => setHecho(false), 1500);
          })
          .catch(() => undefined)
      }
    >
      {hecho ? <IconoCheck width={15} height={15} /> : <IconoCopiar width={15} height={15} />}
    </button>
  );
}

function Ficha({ compra }: { compra: CompraPublica }) {
  if (compra.metodo === "oxxo") {
    return (
      <>
        <dl className="ficha-datos">
          <div>
            <dt>Monto a pagar</dt>
            <dd className="ficha-monto">{moneda(compra.monto)} MXN</dd>
          </div>
          <div>
            <dt>Referencia</dt>
            <dd className="ficha-referencia">
              {agrupar(compra.referencia, 4)} <Copiar texto={compra.referencia} que="referencia" />
            </dd>
          </div>
          {compra.venceEn && (
            <div>
              <dt>Vence</dt>
              <dd className="cifra">{fechaCorta(compra.venceEn)}</dd>
            </div>
          )}
        </dl>
        <div className="ficha-codigo">
          <CodigoBarras texto={compra.referencia} />
          <span className="cifra">{agrupar(compra.referencia, 4)}</span>
        </div>
        <div className="ficha-compartir no-imprimir">
          <button type="button" className="boton boton-chico boton-fantasma-borde" onClick={() => window.print()}>
            <IconoDescargar width={16} height={16} /> Descargar ficha
          </button>
          <a
            className="boton boton-chico boton-fantasma-borde"
            href={`https://wa.me/?text=${encodeURIComponent(
              [
                `Ficha de pago OXXO · ${compra.cursoTitulo}`,
                `Monto: ${moneda(compra.monto)} MXN`,
                `Referencia: ${agrupar(compra.referencia, 4)}`,
                compra.venceEn ? `Vence: ${fechaCorta(compra.venceEn)}` : "",
                "(Modo demostración: la referencia es ficticia)",
              ]
                .filter(Boolean)
                .join("\n"),
            )}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <IconoEnviar width={16} height={16} /> Compartir por WhatsApp
          </a>
        </div>
        <ol className="pasos">
          <li>Acude a cualquier tienda OXXO.</li>
          <li>Indica en caja que quieres hacer un pago de servicio con referencia.</li>
          <li>Dicta la referencia y paga el monto exacto en efectivo.</li>
          <li>El curso se abre solo cuando se confirma el pago: no tienes que mandar comprobante.</li>
        </ol>
      </>
    );
  }
  return (
    <>
      <dl className="ficha-datos">
        <div>
          <dt>Monto</dt>
          <dd className="ficha-monto">{moneda(compra.monto)} MXN</dd>
        </div>
        <div>
          <dt>CLABE (ficticia)</dt>
          <dd className="ficha-referencia">
            {agrupar(compra.clabe ?? "", 6)} <Copiar texto={compra.clabe ?? ""} que="CLABE" />
          </dd>
        </div>
        <div>
          <dt>Beneficiario</dt>
          <dd>{compra.comunidadNombre} (demo)</dd>
        </div>
        <div>
          <dt>Referencia numérica</dt>
          <dd className="ficha-referencia">
            {compra.referencia} <Copiar texto={compra.referencia} que="referencia" />
          </dd>
        </div>
      </dl>
      <p className="texto-suave">
        Escribe la referencia numérica en tu transferencia: así el curso se abre solo, sin mandar comprobante.
      </p>
    </>
  );
}

export default function PaginaComprar() {
  const {
    datos,
    lecciones,
    usuario,
    guardarUsuario,
    pedirEntrada,
    cursoId,
    cambiarCurso,
    coachAqui,
    compraDe,
    recargarCompras,
    leccionDeseada,
    guardarLeccionDeseada,
    temaDe,
    listo,
    estado,
  } = useApp();
  // "simulados" mientras no se conecte Stripe; con Stripe, el pago se hace en su página segura.
  const pagos = estado?.pagos ?? "simulados";
  const conStripe = pagos !== "simulados";
  const [metodo, setMetodo] = useState<MetodoCompra>("tarjeta");
  const [nombre, setNombre] = useState("");
  const [correo, setCorreo] = useState("");
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Respuesta | null>(null);
  const [fichaPorUid, setFichaPorUid] = useState<CompraPublica | null>(null);
  // La compra que se está pagando en la pestaña de Stripe.
  const [esperando, setEsperando] = useState<{ compra: CompraPublica; pagarEn: string; respuesta: Respuesta } | null>(null);
  const tituloResultado = useRef<HTMLHeadingElement>(null);
  useTitulo("Comprar el curso");

  // ?curso=… elige el curso; ?leccion=… es a donde volver al tener acceso; ?compra=<uid> muestra una ficha.
  useEffect(() => {
    if (!listo) return;
    const p = new URLSearchParams(window.location.search);
    const curso = p.get("curso");
    if (curso && curso !== cursoId) cambiarCurso(curso);
    const desde = p.get("leccion");
    if (desde && /^[LPWKC]\d+$/.test(desde)) guardarLeccionDeseada(desde);
    const uid = p.get("compra");
    if (uid) {
      api<CompraPublica>(`/api/compras/${encodeURIComponent(uid)}`)
        .then(setFichaPorUid)
        .catch(() => undefined);
    }
    // Solo al abrir la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo]);

  useEffect(() => {
    if (resultado) tituloResultado.current?.focus();
  }, [resultado]);

  const curso = datos?.curso;
  const comunidad = datos?.comunidad;
  const precio = moneda(curso?.precio ?? 0);
  const propia = curso ? compraDe(curso.id) : null;
  // La compra que se muestra: la que se acaba de hacer, la de la dirección o la que ya tenía.
  const elegida = resultado?.compra ?? (fichaPorUid && fichaPorUid.curso === curso?.id ? fichaPorUid : null) ?? propia;
  // Con Stripe, una compra pendiente sin ficha es un pago que no se terminó: se vuelve a mostrar el formulario.
  const compra = conStripe && elegida?.estado === "pendiente" && !elegida.fichaUrl ? null : elegida;
  const pagada = compra?.estado === "pagado";
  const destino = lecciones.find((l) => l.id === leccionDeseada && !l.gratis) ?? lecciones.find((l) => !l.gratis) ?? lecciones[0];
  const totalLecciones = lecciones.length;

  const comprar = async (e: FormEvent) => {
    e.preventDefault();
    if (!curso) return;
    // Con Stripe, su página de pago se abre en otra pestaña y esta se queda esperando.
    // La pestaña se abre aquí, con el clic, para que el navegador no la bloquee.
    const pestana = conStripe ? window.open("about:blank", "_blank") : null;
    setProcesando(true);
    setError(null);
    try {
      const r = await api<Respuesta>("/api/compras", {
        method: "POST",
        json: { curso: curso.id, metodo, nombre: usuario ? undefined : nombre, correo: usuario ? undefined : correo },
      });
      if (r.cuentaNueva) {
        // La cuenta se creó con esta compra y ya tiene sesión.
        const sesion = await api<{ cuenta: Usuario | null }>("/api/sesion");
        if (sesion.cuenta) guardarUsuario(sesion.cuenta);
      } else if (usuario) {
        await recargarCompras();
      }
      if (r.pagarEn && r.compra) {
        if (pestana && !pestana.closed) {
          pestana.location.href = r.pagarEn;
          setEsperando({ compra: r.compra, pagarEn: r.pagarEn, respuesta: r });
        } else {
          // El navegador no dejó abrir otra pestaña: se paga en esta.
          window.location.href = r.pagarEn;
        }
        return;
      }
      pestana?.close();
      setResultado(r);
    } catch (err) {
      pestana?.close();
      setError((err as Error).message);
    } finally {
      setProcesando(false);
    }
  };

  // Una ficha de OXXO o SPEI de Stripe se sigue revisando: el curso se abre aquí mismo en cuanto se paga.
  const uidPendiente = conStripe && compra?.estado === "pendiente" && compra.fichaUrl ? compra.uid : null;
  useEffect(() => {
    if (!uidPendiente || esperando) return;
    let vigente = true;
    const revisar = async () => {
      const c = await api<CompraPublica>(`/api/compras/${uidPendiente}`).catch(() => null);
      if (!vigente) return;
      if (c?.estado === "pagado") {
        setResultado((r) => ({ ...(r ?? { cuentaNueva: false, requiereEntrar: false, yaComprado: false }), compra: c }));
        setFichaPorUid(null);
        if (usuario) void recargarCompras();
        return;
      }
      temporizador = setTimeout(revisar, 10_000);
    };
    let temporizador = setTimeout(revisar, 10_000);
    return () => {
      vigente = false;
      clearTimeout(temporizador);
    };
  }, [uidPendiente, esperando, usuario, recargarCompras]);

  // Mientras se paga en la pestaña de Stripe, esta revisa cada pocos segundos cómo va la compra.
  useEffect(() => {
    if (!esperando) return;
    let vigente = true;
    const inicio = Date.now();
    const revisar = async () => {
      const c = await api<CompraPublica>(`/api/compras/${esperando.compra.uid}`).catch(() => null);
      if (!vigente) return;
      if (c && (c.estado === "pagado" || c.fichaUrl)) {
        setResultado({ ...esperando.respuesta, compra: c });
        setEsperando(null);
        if (usuario) void recargarCompras();
        return;
      }
      // Después de 20 minutos deja de preguntar; el botón «Ya pagué» vuelve a revisar.
      if (Date.now() - inicio < 20 * 60_000) temporizador = setTimeout(revisar, 3000);
    };
    let temporizador = setTimeout(revisar, 3000);
    return () => {
      vigente = false;
      clearTimeout(temporizador);
    };
  }, [esperando, usuario, recargarCompras]);

  const simularPago = async (c: CompraPublica) => {
    setProcesando(true);
    setError(null);
    try {
      const pagadaYa = await api<CompraPublica>(`/api/compras/${c.uid}/confirmar`, { method: "POST" });
      setResultado((r) => ({ ...(r ?? { cuentaNueva: false, requiereEntrar: false, yaComprado: false }), compra: pagadaYa }));
      setFichaPorUid(null);
      if (usuario) await recargarCompras();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setProcesando(false);
    }
  };

  if (!curso || !comunidad) {
    return (
      <div className="pagina-estrecha">
        <p className="texto-suave">Cargando el curso…</p>
      </div>
    );
  }

  const resumen = (
    <section className="tarjeta compra-resumen" aria-labelledby="compra-curso">
      <PortadaTema tema={temaDe(comunidad.id)} clave={curso.id} className="compra-portada" />
      <div className="compra-resumen-texto">
        <p className="compra-etiqueta">Estás comprando</p>
        <h1 id="compra-curso">{curso.titulo}</h1>
        <p className="texto-suave">
          {comunidad.nombre} · con {comunidad.coach}
        </p>
        <p className="precio precio-grande">
          {precio} <span>MXN · pago único</span>
        </p>
        <ul className="incluye">
          <li>
            <IconoCheck width={16} height={16} /> {totalLecciones} lecciones, tuyas para siempre
          </li>
          <li>
            <IconoCheck width={16} height={16} /> Asistente que responde tus dudas con el curso, a cualquier hora
          </li>
          <li>
            <IconoCheck width={16} height={16} /> La comunidad de {comunidad.nombre}, gratis
          </li>
        </ul>
      </div>
    </section>
  );

  if (coachAqui) {
    return (
      <div className="pagina-compra">
        {resumen}
        <section className="tarjeta checkout">
          <h2>Este curso es de tu empresa</h2>
          <p className="texto-suave">Como coach ya tienes acceso completo. Para probar la compra, entra con otra cuenta o sin sesión.</p>
        </section>
      </div>
    );
  }

  if (!curso.precio) {
    return (
      <div className="pagina-compra">
        {resumen}
        <section className="tarjeta checkout">
          <h2>Este curso es gratis</h2>
          <p className="texto-suave">No hace falta comprarlo: todas sus lecciones están abiertas.</p>
          <Link href="/curso" className="boton">
            Ir al curso
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="pagina-compra">
      {resumen}

      <section className="tarjeta checkout" aria-live="polite">
        {pagos === "simulados" ? (
          <div className="aviso aviso-demo">
            <strong>Modo demostración:</strong> no se cobra nada y no se piden datos de tarjeta; las referencias y la CLABE son
            ficticias.
          </div>
        ) : pagos === "stripe-prueba" ? (
          <div className="aviso aviso-demo">
            <strong>Modo de prueba de Stripe:</strong> no se cobra nada. Para probar con tarjeta usa 4242 4242 4242 4242, cualquier
            fecha futura y cualquier código.
          </div>
        ) : null}

        {esperando ? (
          <div className="compra-mensaje" role="status">
            <h2 ref={tituloResultado} tabIndex={-1}>
              Termina tu pago en la pestaña de Stripe
            </h2>
            <p className="texto-suave">
              Abrimos la página segura de Stripe en otra pestaña. Esta se actualiza sola en cuanto{" "}
              {esperando.compra.metodo === "tarjeta" ? "se confirme tu pago" : "tengas tu ficha"}: no tienes que regresar ni
              recargar.
            </p>
            <p className="compra-esperando">Esperando a Stripe…</p>
            <div className="fila-acciones">
              <a href={esperando.pagarEn} target="_blank" rel="noopener noreferrer" className="boton boton-secundario">
                Abrir otra vez la página de pago
              </a>
              <button type="button" className="enlace" onClick={() => setEsperando({ ...esperando })}>
                Ya pagué: revisar ahora
              </button>
              <button type="button" className="enlace enlace-discreto" onClick={() => setEsperando(null)}>
                Cancelar
              </button>
            </div>
          </div>
        ) : resultado?.requiereEntrar && !resultado.compra ? (
          <div className="compra-mensaje">
            <h2 ref={tituloResultado} tabIndex={-1}>
              Ya tienes una cuenta con ese correo
            </h2>
            <p className="texto-suave">Entra con ella para ver tus cursos. Si ya habías comprado este curso, lo vas a encontrar ahí.</p>
            <button type="button" className="boton" onClick={() => pedirEntrada()}>
              Entrar a mi cuenta
            </button>
          </div>
        ) : pagada && compra ? (
          <div className="compra-mensaje">
            <span className="exito-icono">
              <IconoCheck width={26} height={26} />
            </span>
            <h2 ref={tituloResultado} tabIndex={-1}>
              ¡Listo! El curso ya es tuyo
            </h2>
            <p className="texto-suave">
              Pagado con {METODOS.find((m) => m.id === compra.metodo)?.nombre.toLowerCase()} el {fechaCorta(compra.pagadaEn ?? compra.creadaEn)}
            </p>
            {resultado?.cuentaNueva && (
              <div className="aviso compra-correo">
                <strong>Te creamos una cuenta con {compra.correo}.</strong> En la versión real te llega un correo para poner tu
                contraseña; mientras tanto, puedes ponerla desde tu perfil.
                <Link href="/perfil" className="enlace">
                  Poner mi contraseña
                </Link>
              </div>
            )}
            {resultado?.requiereEntrar ? (
              <>
                <p className="texto-suave">La compra quedó en tu cuenta de {compra.correo}. Entra con ella para tomar el curso.</p>
                <button type="button" className="boton" onClick={() => pedirEntrada()}>
                  Entrar a mi cuenta
                </button>
              </>
            ) : (
              <Link
                href={destino ? `/curso/${destino.id}` : "/curso"}
                className="boton"
                onClick={() => guardarLeccionDeseada(null)}
              >
                {destino ? `Seguir con ${destino.titulo}` : "Ir al curso"} <IconoFlechaDer width={16} height={16} />
              </Link>
            )}
          </div>
        ) : compra && compra.estado === "pendiente" ? (
          <div className="ficha">
            <div className="ficha-titulo">
              <h2 ref={tituloResultado} tabIndex={-1}>
                {compra.metodo === "oxxo" ? "Ficha de pago OXXO" : "Datos para tu transferencia SPEI"}
              </h2>
              <span className="pastilla pastilla-pendiente">Pendiente de pago</span>
            </div>
            {resultado?.cuentaNueva && (
              <p className="aviso compra-correo">
                <strong>Te creamos una cuenta con {compra.correo}.</strong> Tu curso se abre en cuanto se confirme el pago.
              </p>
            )}
            {resultado?.requiereEntrar && (
              <p className="aviso compra-correo">
                Ya tienes una cuenta con {compra.correo}: la compra quedó en ella. Cuando pagues, entra para tomar el curso.
              </p>
            )}
            {compra.fichaUrl ? (
              <p>
                <a href={compra.fichaUrl} className="boton" target="_blank" rel="noopener noreferrer">
                  {compra.metodo === "oxxo" ? "Ver mi ficha de pago OXXO" : "Ver los datos para transferir"}
                </a>
              </p>
            ) : (
              <Ficha compra={compra} />
            )}
            <p className="nota">
              Guarda esta página: con su dirección vuelves a ver tu ficha.{" "}
              <Link href={`/comprar?curso=${encodeURIComponent(curso.id)}&compra=${compra.uid}`} className="enlace">
                Enlace a mi ficha
              </Link>
            </p>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <div className="fila-acciones">
              {conStripe ? (
                <p className="nota">
                  El curso se abre solo en cuanto Stripe confirme tu pago: esta página se actualiza sola.
                  {pagos === "stripe-prueba" &&
                    (compra.metodo === "oxxo"
                      ? " En modo de prueba, Stripe da la ficha por pagada unos 3 minutos después."
                      : " En modo de prueba, la transferencia se simula desde el panel de Stripe (saldo de fondos del cliente).")}
                </p>
              ) : (
                <button type="button" className="boton" onClick={() => simularPago(compra)} disabled={procesando}>
                  {procesando ? "Confirmando…" : compra.metodo === "oxxo" ? "Simular pago recibido" : "Simular transferencia recibida"}
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={comprar} className="compra-forma">
            <h2>Tus datos</h2>
            {usuario ? (
              <p className="texto-suave">
                Compras como <strong>{usuario.nombre}</strong> ({usuario.correo}).
              </p>
            ) : (
              <>
                <label className="campo">
                  <span>Nombre</span>
                  <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={60} autoComplete="name" required />
                </label>
                <label className="campo">
                  <span>Correo</span>
                  <input
                    type="email"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    maxLength={120}
                    autoComplete="email"
                    required
                  />
                  <span className="nota">Ahí te llega el acceso al curso. No necesitas crear una cuenta antes.</span>
                </label>
              </>
            )}

            <h2>Método de pago</h2>
            <div className="metodos" role="radiogroup" aria-label="Método de pago">
              {METODOS.map((m) => (
                <label key={m.id} className="metodo" data-activo={metodo === m.id}>
                  <input
                    type="radio"
                    name="metodo"
                    value={m.id}
                    checked={metodo === m.id}
                    onChange={() => setMetodo(m.id)}
                    aria-labelledby={`metodo-${m.id}`}
                    aria-describedby={`metodo-${m.id}-detalle`}
                  />
                  <span className="metodo-nombre" id={`metodo-${m.id}`}>
                    {m.nombre}
                  </span>
                  <span className="texto-suave" id={`metodo-${m.id}-detalle`}>
                    {m.detalle}
                  </span>
                </label>
              ))}
            </div>
            {conStripe ? (
              <p className="nota">Pagas en la página segura de Stripe: tus datos de tarjeta no pasan por Merkatics.</p>
            ) : metodo === "tarjeta" && (
              <p className="nota">Al conectar el procesador de pagos, aquí aparecerá su formulario seguro para la tarjeta.</p>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="boton boton-bloque" disabled={procesando}>
              {procesando
                ? "Procesando…"
                : metodo === "tarjeta"
                  ? `Pagar ${precio}`
                  : metodo === "oxxo"
                    ? conStripe ? "Continuar para pagar en OXXO" : `Generar ficha de pago por ${precio}`
                    : conStripe ? "Continuar para pagar con SPEI" : "Ver datos para transferir"}
            </button>
            {!usuario && (
              <p className="nota">
                ¿Ya tienes cuenta?{" "}
                <button type="button" className="enlace" onClick={() => pedirEntrada()}>
                  Entra
                </button>{" "}
                y compra con ella.
              </p>
            )}
          </form>
        )}
      </section>
    </div>
  );
}
