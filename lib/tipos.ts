// Tipos compartidos entre el servidor (rutas /api) y la interfaz.
// Reflejan el modelo de datos que en la Fase 2 pasará a Django:
// Comunidad, Curso, Módulo, Lección, Publicación y Alumno.

export type Rol = "alumno" | "coach";

export interface Comunidad {
  id: string;
  nombre: string;
  coach: string;
  coach_titulo: string;
  descripcion: string;
  /** Texto más largo para la presentación de la comunidad (lo escribe la coach). */
  acerca?: string;
  /** Foto de portada que subió la coach (url de /api/fotos). */
  foto?: string;
  /** Video de bienvenida de la comunidad (url); sin el dato, el de la primera lección gratis con video. */
  video?: string;
  /** Marca de la empresa dueña (color y logo); sin el dato, la de Merkatics. */
  marca?: MarcaEmpresa;
  /** Empresa dueña; sin el dato, la de Merkatics (las comunidades de ejemplo). */
  empresa?: string;
  /** Nombre de la empresa dueña (para enlazar su página, /e/<empresa>). */
  empresaNombre?: string;
  precio_mensual: number;
  moneda: string;
  /** Cómo agendan los alumnos una sesión con la coach (lo pone ella al editar su comunidad). */
  agenda?: AgendaComunidad;
}

/**
 * Alguien que respondió el diagnóstico en la página pública de la empresa
 * (/radar/<empresa>) sin cuenta y dejó sus datos para guardar su resultado o
 * agendar. Solo lo ve el equipo de esa empresa.
 */
export interface ProspectoDiagnostico {
  id: number;
  empresa: string;
  diagnostico: string;
  nombre: string;
  /** Solo dígitos, con código de país. */
  whatsapp?: string;
  correo?: string;
  respuestas: Record<string, number[]>;
  puntos: Record<string, number>;
  total: number;
  masBajas: string[];
  creadoEn: string;
  actualizadoEn: string;
}

/** WhatsApp (solo dígitos, con código de país) y/o liga de agenda (Calendly, Google Calendar…). */
export interface AgendaComunidad {
  whatsapp?: string;
  enlace?: string;
}

/** El avance de un alumno en un plan por días (por ejemplo, el plan de 7 días de INCREASE). */
export interface AvancePlan {
  id: number;
  plan: string;
  leccion: string;
  curso: string;
  /** Id de la cuenta del alumno. */
  cuenta: string;
  autor: string;
  correo: string;
  dias: { hecho: boolean; evidencia: string }[];
  actualizadoEn: string;
}

/** El resultado de un alumno en un diagnóstico (por ejemplo, el Radar de INCREASE). */
export interface ResultadoDiagnostico {
  id: number;
  diagnostico: string;
  leccion: string;
  curso: string;
  /** Id de la cuenta del alumno. */
  cuenta: string;
  autor: string;
  correo: string;
  respuestas: Record<string, number[]>;
  /** Puntos de cada dimensión, por su id. */
  puntos: Record<string, number>;
  total: number;
  /** Ids de la dimensión más baja (varias si empatan). */
  masBajas: string[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface Leccion {
  id: string;
  titulo: string;
  duracion_min: number;
  gratis: boolean;
  resumen: string;
  preguntas_sugeridas: string[];
  contenido: string;
  transcripcion: string;
  deCoach?: boolean;
  /** Video que subió la coach; sin él, la lección se lee en texto y transcripción. */
  video?: { url: string; tipo: string; nombre: string; subidoEn: string; inicio?: number; fin?: number };
  /** Presentación con IA (diapositivas narradas con la voz del dispositivo), si no hay video. */
  presentacion?: { diapositivas: Diapositiva[]; creadaEn: string; conVoz: boolean; opciones?: OpcionesPresentacion };
  /** Práctica que el alumno entrega en esta lección, si la coach la activó. */
  practica?: PracticaLeccion;
  /** Se abre hasta el día siguiente de completar la anterior (por ejemplo, un reto de 7 días). */
  abreAlDiaSiguiente?: boolean;
}

/** La coach la activa en las lecciones que la necesitan: notas o respuestas por escrito y, si quiere, un archivo. */
export interface PracticaLeccion {
  instrucciones: string;
  /** El alumno puede subir un archivo (PDF, Word, Excel, PowerPoint o imagen). */
  archivo: boolean;
  /** Hay que entregarla para completar la lección. */
  obligatoria: boolean;
}

/** Lo que entregó un alumno en la práctica de una lección. */
export interface EntregaPractica {
  id: number;
  leccion: string;
  curso: string;
  /** Id de la cuenta del alumno. */
  cuenta: string;
  autor: string;
  texto: string;
  /** `ruta`: la del archivo en Vercel Blob (con su `url`) o su nombre en el disco. */
  archivo?: { nombre: string; tipo: string; bytes: number; ruta: string; url?: string };
  enviadaEn: string;
  actualizadaEn: string;
  /** Comentario del equipo de la empresa. Si el alumno la cambia después, vuelve a quedar por revisar. */
  respuesta?: RespuestaPractica;
}

export interface RespuestaPractica {
  texto: string;
  autor: string;
  fecha: string;
}

/** Una entrega como la ve el navegador: el archivo se descarga por la API, con permiso. */
export interface EntregaVista {
  id: number;
  leccion: string;
  autor: string;
  texto: string;
  archivo?: { nombre: string; tipo: string; bytes: number; url: string };
  enviadaEn: string;
  actualizadaEn: string;
  respuesta?: RespuestaPractica;
  /** Sin comentario del equipo, o cambiada después del último. */
  porRevisar: boolean;
}

/** Una diapositiva de la presentación de una lección. */
export interface Diapositiva {
  titulo: string;
  puntos: string[];
  /** Lo que dice la voz mientras se ve la diapositiva (también son sus subtítulos). */
  narracion: string;
}

/** Lo que la coach le pide a la IA al generar una presentación. */
export interface OpcionesPresentacion {
  /** Duración aproximada en minutos (sin el dato: la IA decide por lo largo de la lección). */
  minutos?: number;
  /** Cuántas diapositivas (sin el dato: según la duración). */
  diapositivas?: number;
  tono?: "cercano" | "formal" | "motivador";
  /** Indicaciones libres de la coach. */
  indicaciones?: string;
}

export interface Presentacion {
  leccion: string;
  diapositivas: Diapositiva[];
  creadaEn: string;
  /** La coach decide si lleva voz (sin el dato: con voz). */
  conVoz?: boolean;
  /** Lo que pidió al generarla, para proponerlo la siguiente vez. */
  opciones?: OpcionesPresentacion;
  /** Última vez que la coach la editó a mano. */
  editadaEn?: string;
}

/** Registro de un video subido (el archivo vive en DATA_DIR/videos). */
export interface VideoLeccion {
  leccion: string;
  /** Nombre del archivo en el disco (o su ruta en Vercel Blob). */
  archivo: string;
  /** Con Vercel Blob: la url del archivo (el reproductor va directo ahí). */
  url?: string;
  tipo: string;
  bytes: number;
  nombreOriginal: string;
  subidoEn: string;
  /**
   * Tramo del video que es de esta lección, en segundos (sin el dato: todo el
   * video). Las lecciones de un curso armado desde un video comparten el archivo.
   */
  inicio?: number;
  fin?: number;
}

/** Video que la coach sube para que la IA arme un curso con él (ver lib/curso-video.ts). */
export interface VideoFuente {
  id: string;
  empresa: string;
  archivo: string;
  url?: string;
  tipo: string;
  bytes: number;
  nombreOriginal: string;
  subidoEn: string;
  /** Lo que dura, en segundos (lo mide el navegador antes de subirlo). */
  duracion?: number;
  /** El video ya subido a Gemini para que lo vea ("files/…"). */
  gemini?: string;
  /** Lo que la IA ya armó del curso (ver TrabajoCursoVideo en lib/curso-video.ts). */
  trabajo?: unknown;
}

export interface Modulo {
  id: string;
  titulo: string;
  lecciones: Leccion[];
}

export interface Curso {
  id: string;
  titulo: string;
  subtitulo: string;
  /** Lo que el alumno sabrá hacer al terminar (portada del curso). */
  aprenderas?: string[];
  requisitos?: string;
  preguntas_sugeridas: string[];
  modulos: Modulo[];
  /** Curso de la coach que ya está en la página pero sin publicar (solo ella lo ve). */
  sinPublicar?: boolean;
  /** Foto de portada que subió la coach (url de /api/fotos). */
  foto?: string;
  /** La coach lo dejó sin examen final: se termina al completar las lecciones. */
  sinExamen?: boolean;
  /** Material del curso para descargar (por ejemplo, un workbook en PDF). */
  descargas?: DescargaCurso[];
  /** Precio del curso en pesos, pago único. 0: el curso completo es gratis. */
  precio: number;
}

export interface DescargaCurso {
  titulo: string;
  url: string;
}

export interface DatosCurso {
  comunidad: Comunidad;
  curso: Curso;
}

// ---------- Comunidades y cursos que crea la coach desde la plataforma ----------

/** Pregunta de opción múltiple de un curso creado (repaso o examen final). */
export interface PreguntaCurso {
  id: string;
  enunciado: string;
  opciones: string[];
  correcta: number;
  explicacion?: string;
  /** En el examen: la lección de donde sale (para decirle al alumno qué repasar). */
  leccion?: string;
}

export interface LeccionCreada {
  id: string;
  titulo: string;
  duracion_min: number;
  gratis: boolean;
  resumen: string;
  contenido: string;
  transcripcion: string;
  preguntas_sugeridas: string[];
  repaso: PreguntaCurso[];
  practica?: PracticaLeccion;
  abreAlDiaSiguiente?: boolean;
}

export interface ModuloCreado {
  id: string;
  titulo: string;
  lecciones: LeccionCreada[];
}

export interface CursoCreado {
  id: string;
  /** "" mientras la coach no lo pone en una comunidad (así no se puede publicar). */
  comunidad: string;
  /** Los alumnos solo ven los publicados. */
  estado: "borrador" | "publicado";
  /** Subido a la página sin publicar: la coach lo ve en su comunidad como lo verá el alumno. */
  enPagina?: boolean;
  /** Cómo nació el borrador: a mano o a partir de un documento con IA. */
  origen: "manual" | "ia";
  /** Foto de portada que subió la coach (url de /api/fotos). */
  foto?: string;
  /** Material del curso para descargar (por ejemplo, un workbook en PDF). */
  descargas?: DescargaCurso[];
  /** Precio en pesos, pago único (0: gratis). Los de antes lo toman de la membresía de su comunidad. */
  precio?: number;
  titulo: string;
  subtitulo: string;
  aprenderas: string[];
  requisitos: string;
  preguntas_sugeridas: string[];
  modulos: ModuloCreado[];
  examen: PreguntaCurso[];
  /** La coach lo deja sin examen final (las preguntas que tenga se guardan por si lo vuelve a activar). */
  sinExamen?: boolean;
  autor: string;
  /** Empresa del curso (la de la coach que lo creó). Opcional: llegó con las cuentas. */
  empresa?: string;
  creadoEn: string;
  actualizadoEn: string;
}

/**
 * Empresa (tenant): dueña de comunidades y cursos, con su marca. Su equipo
 * son las cuentas con `empresa` igual a su id, cada una con su rol: dueño,
 * administrador o coach.
 */
export interface Empresa {
  id: string;
  /** Nombre de la cuenta dueña. */
  dueno: string;
  nombre: string;
  /** Color principal en hex (#rrggbb); sin él, la marca de Merkatics. Los demás tonos se calculan (lib/marca.ts). */
  color?: string;
  /** Logo (url de /api/fotos). */
  logo?: string;
  /** Color de acento (opcional) y letra de los títulos de su marca. */
  colorAcento?: string;
  titulos?: TitulosMarca;
  /** A qué se dedica (lo escribe quien la registra). */
  giro?: string;
  /** Cuántos alumnos tenía al registrarse (un rango de RANGOS_ALUMNOS). */
  alumnosAprox?: string;
  /**
   * Su plan con Merkatics (lib/plan.ts): 7 días de prueba gratis y luego el
   * paquete mensual, con pagos SIMULADOS. Las empresas registradas antes de que
   * existiera (y las de ejemplo) no lo tienen: no se les cobra.
   */
  plan?: PlanEmpresa;
  creadaEn: string;
  actualizadaEn: string;
}

/** Cómo paga la empresa su plan: tarjeta y Mercado Pago se cobran solos; OXXO y SPEI, con una ficha cada mes. */
export type MetodoPlan = "tarjeta" | "oxxo" | "spei" | "mercadopago";

/** Una tarjeta de prueba (el MVP nunca pide ni guarda una tarjeta real). */
export interface TarjetaPlan {
  id: string;
  marca: string;
  ultimos4: string;
}

/** Un cobro del plan: el primer mes al terminar la prueba y luego uno cada mes. */
export interface CobroPlan {
  id: number;
  /** 1 = primer mes después de la prueba. */
  periodo: number;
  monto: number;
  moneda: string;
  metodo: MetodoPlan;
  /** pendiente: ficha de OXXO o SPEI sin pagar; fallido: tarjeta rechazada; anulado: se cambió de método. */
  estado: "pagado" | "pendiente" | "fallido" | "anulado";
  referencia: string;
  clabe?: string;
  /** Hasta cuándo se puede pagar una ficha pendiente. */
  venceEn?: string;
  creadoEn: string;
  pagadoEn?: string;
}

export interface PlanEmpresa {
  /** prueba: sus 7 días gratis; activo: al corriente; pausado: le falta pagar; cancelado: lo canceló y ya terminó lo pagado. */
  estado: "prueba" | "activo" | "pausado" | "cancelado";
  /** Por qué está pausado. */
  motivo?: "sin-metodo" | "sin-pago" | "rechazada";
  inicio: string;
  pruebaHasta: string;
  /** Hasta cuándo tiene acceso (al principio, el fin de la prueba; cada pago lo recorre un mes). */
  cubiertoHasta: string;
  metodo?: MetodoPlan;
  tarjeta?: TarjetaPlan;
  /** Lo canceló: no se le vuelve a cobrar y el acceso termina en cubiertoHasta. */
  cancelado?: boolean;
  cobros: CobroPlan[];
}

/**
 * Rol dentro de la empresa. El dueño y el administrador la manejan (equipo,
 * roles, invitaciones y marca); solo el dueño no se puede quitar y puede
 * pasarle la empresa a otra persona. El coach enseña: ve y edita todo el
 * contenido, los alumnos y los pagos, y modera las comunidades.
 */
export type RolEmpresa = "dueno" | "admin" | "coach";

/**
 * Cuenta de una persona. El nombre no se repite: es con el que se firma todo
 * lo que hace en la plataforma (publicaciones, avance, cursos).
 */
export interface Cuenta {
  id: string;
  correo: string;
  nombre: string;
  rol: Rol;
  /** Solo las coaches: su empresa y su rol en ella. */
  empresa?: string;
  rolEmpresa?: RolEmpresa;
  /** Equipo de Merkatics: invita a las empresas nuevas. */
  admin?: boolean;
  /** Contraseña cifrada (scrypt). Las cuentas que solo entran con Google no la tienen. */
  contrasena?: { sal: string; hash: string };
  /** Identificador de Google ("sub"), si la cuenta entra con Google. */
  google?: string;
  /** Cuenta de demostración: entra con la contraseña de demo mientras no ponga una propia. */
  demo?: boolean;
  bio?: string;
  creadaEn: string;
  intentosFallidos?: number;
  bloqueadaHasta?: string;
}

/** Sesión abierta: el navegador guarda el token en una cookie; aquí solo su huella (SHA-256). */
export interface Sesion {
  huella: string;
  cuenta: string;
  creadaEn: string;
  venceEn: string;
}

/** Invitación para ser coach: de una empresa que ya existe o para crear una empresa nueva. */
export interface Invitacion {
  codigo: string;
  tipo: "coach" | "empresa";
  /** La empresa a la que entra (tipo "coach"). */
  empresa?: string;
  /** Con qué rol entra a esa empresa (tipo "coach"); sin el dato, coach. */
  rol?: "admin" | "coach";
  /** Nombre propuesto para la empresa nueva (tipo "empresa"). */
  nombreEmpresa?: string;
  creadaPor: string;
  creadaEn: string;
  venceEn: string;
  usadaPor?: string;
  usadaEn?: string;
}

/** Opciones de "¿Cuántos alumnos tienes hoy?" al registrar una empresa. */
export const RANGOS_ALUMNOS = ["Todavía ninguno", "1 a 50", "51 a 200", "Más de 200"];

/** Lo que el navegador sabe de la cuenta con sesión abierta. */
export interface CuentaPublica {
  nombre: string;
  correo: string;
  rol: Rol;
  empresa?: string;
  rolEmpresa?: RolEmpresa;
  /** Dueño de su empresa: no se le puede quitar y puede pasarle la empresa a otra persona. */
  dueno: boolean;
  /** Dueño o administrador: maneja el equipo, las invitaciones y la marca. */
  administra: boolean;
  admin: boolean;
  /** Tiene contraseña propia (las de Google o demo pueden no tenerla). */
  conContrasena: boolean;
  conGoogle: boolean;
  demo: boolean;
  bio?: string;
  desde: string;
}

/** Lo que la interfaz necesita para pintar la marca de una empresa. */
/** Letra de los títulos de la marca: la de Merkatics, condensada en mayúsculas o elegante (con remates). */
export type TitulosMarca = "clasica" | "condensada" | "elegante";

export interface MarcaEmpresa {
  nombre: string;
  color: string;
  /** Segundo color: íconos, avance, gráficas y etiquetas (los botones siguen con el principal). */
  acento?: string;
  titulos?: TitulosMarca;
  logo?: string;
}

export interface ComunidadCreada extends Comunidad {
  tema: string;
  /** Nombre de la coach que la creó. */
  autor: string;
  creadaEn: string;
}

/** Ficha corta de cada curso de la comunidad, para elegir cuál tomar. */
export interface ResumenCurso {
  id: string;
  /** Comunidad a la que pertenece el curso. */
  comunidad: string;
  /** Empresa dueña del curso. */
  empresa: string;
  titulo: string;
  subtitulo: string;
  modulos: number;
  /** Ids de las lecciones del curso (sin las que agrega la coach desde su panel). */
  lecciones: string[];
  minutos: number;
  /** Lo que se ve sin membresía: "Módulo 1 gratis", "2 lecciones gratis" o "". */
  gratis: string;
  /** false: está en la página pero sin publicar (solo lo ve su coach). */
  publicado: boolean;
  /** Foto de portada que subió la coach. */
  foto?: string;
  /** Sin examen final. */
  sinExamen?: boolean;
  /** Precio en pesos, pago único (0: gratis). */
  precio: number;
}

export type Categoria = "Anuncios" | "Dudas" | "Logros" | "Presentaciones" | "General";

export const CATEGORIAS: Categoria[] = ["Anuncios", "Dudas", "Logros", "Presentaciones", "General"];

export interface Comentario {
  id: number;
  autor: string;
  rol: Rol;
  cuerpo: string;
  creadoEn: string;
}

export interface Publicacion {
  id: number;
  /** Sin este dato, la publicación es de la comunidad principal (las de antes de que hubiera dos). */
  comunidad?: string;
  autor: string;
  rol: Rol;
  categoria: Categoria;
  titulo: string;
  cuerpo: string;
  fijada: boolean;
  creadaEn: string;
  comentarios: Comentario[];
  reacciones: string[];
}

export interface LeccionCoach {
  id: number;
  /** Curso al que la agregó la coach (sin el dato: el curso principal, como antes). */
  curso?: string;
  titulo: string;
  contenido: string;
  creadaEn: string;
}

export interface PreguntaIA {
  id: number;
  /** Curso del asistente; sin este dato, el principal. */
  curso?: string;
  autor: string;
  pregunta: string;
  leccionActual: string | null;
  citas: string[];
  modo: "ia" | "demo";
  /** Lo que contestó el asistente (recortado), para que la coach lo revise. */
  respuesta?: string;
  creadaEn: string;
}

export interface ResumenComunidad {
  miembros: number;
}

/** Cursos por alumnos y comunidades por miembros, de más a menos. */
export interface Tendencias {
  cursos: { id: string; alumnos: number }[];
  comunidades: { id: string; miembros: number }[];
}

export type MetodoPago = "oxxo" | "spei" | "mercadopago";

/** Cómo se paga un curso: con tarjeta se cobra al momento; OXXO y SPEI quedan pendientes hasta que se paga la ficha. */
export type MetodoCompra = "tarjeta" | "oxxo" | "spei";

/** Compra de un curso (PAGOS SIMULADOS). Se identifica con un UID que no se puede adivinar. */
export interface Compra {
  uid: string;
  curso: string;
  comunidad: string;
  /** Id de la cuenta que compra. */
  cuenta: string;
  nombre: string;
  correo: string;
  metodo: MetodoCompra;
  monto: number;
  estado: "pendiente" | "pagado";
  referencia: string;
  clabe?: string;
  venceEn?: string;
  creadaEn: string;
  pagadaEn?: string;
  /** Con Stripe: la sesión de pago (Checkout) de esta compra. */
  stripeSesion?: string;
  /** Con Stripe: dónde ver la ficha de OXXO o los datos para la transferencia SPEI. */
  fichaUrl?: string;
  /** Con Stripe: la ficha venció o el pago falló. */
  fallida?: boolean;
}

/** Un pago en el panel de la coach: una compra de curso o una membresía de antes. */
export interface PagoResumen {
  id: string;
  creadoEn: string;
  autor: string;
  /** Título del curso comprado ("Membresía" en los pagos de antes). */
  concepto: string;
  metodo: string;
  monto: number;
  estado: "pendiente" | "pagado";
}

/** Lo que ve el navegador de una compra (sin el id de la cuenta). */
export type CompraPublica = Omit<Compra, "cuenta"> & { cursoTitulo: string; comunidadNombre: string };

export interface Pago {
  id: number;
  /** Comunidad de la membresía; sin este dato, la principal. */
  comunidad?: string;
  autor: string;
  metodo: MetodoPago;
  monto: number;
  referencia: string;
  clabe?: string;
  venceEn?: string;
  estado: "pendiente" | "pagado";
  creadoEn: string;
}

export interface EstadoPlataforma {
  iaActiva: boolean;
  modelo: string | null;
  /** "redis": datos compartidos entre las copias del servidor; "archivo": en el disco de esta copia. */
  almacen?: "redis" | "archivo";
  /** Los videos se suben a Vercel Blob (sin el límite de 4 MB de las peticiones). */
  videosEnLaNube?: boolean;
  /** Cómo se cobra: simulado, con Stripe en modo de prueba o con Stripe de verdad. */
  pagos?: "simulados" | "stripe-prueba" | "stripe";
}

export interface ResumenCoach {
  miembros: number;
  publicaciones: number;
  preguntasSemana: number;
  preguntas: PreguntaIA[];
  leccionesConsultadas: { id: string; total: number }[];
  /** Título de cada lección citada, sea del curso que sea (el asistente general cita de todos). */
  titulos: Record<string, string>;
  /** Compras de cursos (y membresías de antes) de la comunidad, las más recientes primero. */
  pagos: PagoResumen[];
  ingresosSimulados: number;
  leccionesCoach: LeccionCoach[];
}

export interface TurnoChat {
  role: "user" | "assistant";
  content: string;
}

// ---------- Evaluaciones: repaso por lección, examen final y expediente ----------

/** Pregunta tal como la ve el alumno: sin la respuesta correcta. */
export interface PreguntaPublica {
  id: string;
  enunciado: string;
  opciones: string[];
  /** En el examen final, la lección que conviene repasar si se falla. */
  leccion?: string;
}

export interface EvaluacionesPublicas {
  /** Porcentaje mínimo para aprobar el examen final. */
  aprobarCon: number;
  intentosExamen: number;
  repaso: Record<string, PreguntaPublica[]>;
  examenFinal: { titulo: string; preguntas: PreguntaPublica[] };
}

export interface ResultadoRepaso {
  aciertos: number;
  total: number;
  detalle: { id: string; acierto: boolean; correcta: number; explicacion: string }[];
}

export interface ResultadoExamen {
  aciertos: number;
  total: number;
  puntaje: number;
  aprobado: boolean;
  /** Lecciones de las preguntas falladas: el examen no revela las respuestas. */
  repasar: string[];
  intentosUsados: number;
  intentosMaximos: number;
  /** La coach puede presentarlo para revisarlo; su intento no se guarda. */
  vistaPrevia: boolean;
}

/** Inscripción de un alumno: primero se une a la comunidad (gratis) y luego a cada curso. */
export interface Inscripcion {
  autor: string;
  /** Inscripciones de antes de que hubiera dos comunidades: true = la principal. */
  comunidad?: boolean;
  comunidades?: string[];
  cursos: string[];
  desde: string;
}

/** Lo que el navegador necesita saber de la inscripción de un alumno. */
export interface EstadoInscripcion {
  comunidades: string[];
  cursos: string[];
}

/** Lecciones completadas por alumno, guardadas en el servidor para la matriz de la coach. */
export interface ProgresoAlumno {
  autor: string;
  completadas: string[];
  actualizado: string;
  /** Cuándo completó cada lección (para las que se abren al día siguiente). Opcional: llegó después. */
  fechas?: Record<string, string>;
}

export interface IntentoRepaso {
  autor: string;
  leccion: string;
  aciertos: number;
  total: number;
  fallas: string[];
  creadoEn: string;
}

export interface IntentoExamen {
  id: number;
  autor: string;
  /** Curso del examen. Los intentos guardados antes de que hubiera dos cursos no lo traen: son del curso principal. */
  curso?: string;
  aciertos: number;
  total: number;
  puntaje: number;
  aprobado: boolean;
  fallas: string[];
  creadoEn: string;
}

/** Respuestas que necesita una pregunta para mostrar su porcentaje de fallas. */
export const MIN_RESPUESTAS = 3;

export type EstadoAlumno = "aprobado" | "requiere-apoyo" | "examen-pendiente" | "en-curso" | "sin-iniciar";

export interface Expediente {
  autor: string;
  estado: EstadoAlumno;
  completadas: string[];
  leccionesHechas: number;
  leccionesTotal: number;
  porModulo: { id: string; titulo: string; hechas: number; total: number }[];
  /** Último intento de repaso de cada lección, sumado. */
  repaso: { aciertos: number; total: number; lecciones: number };
  examen: {
    mejorPuntaje: number | null;
    intentos: number;
    intentosMaximos: number;
    aprobado: boolean;
    aprobadoEn: string | null;
  };
  /** El curso no tiene examen final: se termina (y cuenta como aprobado) al completar las lecciones. */
  sinExamen?: boolean;
  ultimaActividad: string | null;
}

export interface MatrizAlumnos {
  curso: { id: string; titulo: string };
  /** Título de cada lección del curso, para nombrar las preguntas más falladas. */
  titulos: Record<string, string>;
  aprobarCon: number;
  modulos: { id: string; titulo: string; total: number }[];
  alumnos: Expediente[];
  /** Preguntas con más respuestas equivocadas, para saber qué tema reforzar. */
  masFalladas: {
    id: string;
    tipo: "repaso" | "examen";
    enunciado: string;
    leccion: string;
    fallas: number;
    respuestas: number;
  }[];
}

// ---------------------------------------------------------------------------
// Curso en preparación: la coach lo arma platicando con la IA (lib/taller.ts)
// ---------------------------------------------------------------------------

/** Una lección del curso en preparación. */
export interface LeccionTaller {
  /** "L1", "L2"…: la IA y la coach se refieren a ella por este id. */
  id: string;
  modulo: string;
  titulo: string;
  /** Una línea: qué logra el alumno. */
  resumen: string;
  /** Los apuntes, en Markdown. */
  contenido: string;
  /** Sin el dato, se calcula del video (o 5 minutos). */
  duracion_min?: number;
  preguntas_sugeridas: string[];
  repaso: PreguntaCurso[];
  /** El video de la lección (id de un VideoTaller) y, si es solo una parte, su tramo en segundos. */
  video?: string;
  inicio?: number;
  fin?: number;
  /** Presentación narrada que hizo la IA (para lecciones sin video). La coach manda null para quitarla. */
  presentacion?: Diapositiva[] | null;
}

export interface BorradorTaller {
  titulo: string;
  subtitulo: string;
  aprenderas: string[];
  requisitos: string;
  preguntas_sugeridas: string[];
  lecciones: LeccionTaller[];
  /** En cada pregunta, "leccion" es el id de la lección (L1…). */
  examen: PreguntaCurso[];
}

/** Un video del curso en preparación. La IA lo ve una vez y anota lo que se dice en él (guardado aparte). */
export interface VideoTaller {
  id: string;
  archivo: string;
  url?: string;
  tipo: string;
  bytes: number;
  nombreOriginal: string;
  subidoEn: string;
  duracion?: number;
  estado: "subido" | "procesando" | "listo" | "error";
  error?: string;
  /** El video ya subido a Gemini ("files/…") mientras la IA lo ve. */
  gemini?: string;
  /** De qué trata, en 2 a 4 frases (lo escribe la IA al verlo). */
  resumen?: string;
}

export interface MensajeTaller {
  rol: "coach" | "ia";
  texto: string;
  /** Lo que cambió la IA en el curso con ese mensaje. */
  cambios?: string[];
}

export interface TallerCurso {
  id: string;
  empresa: string;
  /** "" si el curso todavía no va en una comunidad. */
  comunidad: string;
  autor: string;
  modo: "mano" | "video" | "documento";
  borrador: BorradorTaller;
  chat: MensajeTaller[];
  videos: VideoTaller[];
  /** El documento que subió (su contenido va aparte). */
  documento?: { nombre: string; tipo: "pdf" | "texto"; palabras?: number };
  /** Para numerar las lecciones nuevas (L1, L2…). */
  siguiente: number;
  creadoEn: string;
  actualizadoEn: string;
}
