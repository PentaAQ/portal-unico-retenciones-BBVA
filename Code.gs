/**
 * ============================================================================================
 *  PORTAL ÚNICO DE RETENCIONES JUDICIALES - BBVA  (Google Apps Script - Web App)  · v1.1.0
 * ============================================================================================
 *  Proyecto unificado en UN SOLO ARCHIVO: backend + página (HTML, CSS y JS del navegador)
 *  + revisión nocturna de Reclamos (sección 14).
 *
 *  INSTALACIÓN (una sola vez, proyecto nuevo)
 *    1. Crea una carpeta en Drive para el portal. NO la compartas completa (ver paso 5).
 *    2. Pega su link o ID en CONFIG_CARPETA_RAIZ (abajo) y guarda.
 *    3. Elige la función instalarPortal y pulsa Ejecutar. Acepta los permisos.
 *       Crea Sheets, pestañas, columnas y carpetas, y te deja como Administrador.
 *       Se puede volver a ejecutar: reutiliza lo que ya existe y agrega lo que falte.
 *    4. Implementar > Nueva implementación > Aplicación web
 *       (Ejecutar como: Yo · Quién tiene acceso: cualquier usuario de BBVA).
 *    5. Entra al portal > ADMINISTRACIÓN: agrega usuarios, módulos y correos de alerta.
 *       Comparte con el equipo solo las subcarpetas de trabajo que necesiten (no la raíz).
 *    6. (Reclamos) La cuenta que responde los correos ejecuta instalarRevisionNocturna (sección 14).
 *
 *  ÍNDICE
 *    1. CONFIGURACIÓN ............ carpeta raíz, listas de opciones y límites
 *    2. INSTALACIÓN .............. instalarPortal() crea todo en la carpeta raíz
 *    3. CONFIGURACIÓN EN SHEETS .. IDs instalados, pestaña Configuración, caché
 *    4. WEB APP .................. doGet() y armado de la página
 *    5. CONTROL DE ACCESO ........ pestaña Usuarios (módulos por persona)
 *    6. ADMINISTRACIÓN ........... usuarios, alertas, fuentes y enlaces (solo administradores)
 *    7. INDICADORES .............. dashboard
 *    8. CONSULTA DE EMBARGO ...... Sheet en vivo del OS + históricos mensuales + PDF imprimible
 *    9. SOLICITUDES Y RECLAMOS ... registro y consulta (ruteo CTS / Toma de dicho / CAF + alertas)
 *   10. NOTIFICACIÓN ............. derivación de oficios (+ criticidad IA), cargos, colaboradores
 *   11. UTILIDADES COMUNES
 *   12. HERRAMIENTAS MANUALES .... se ejecutan desde el editor
 *   13. FRONTEND ................. FRONT_ESTILOS_ (CSS), FRONT_CUERPO_ (HTML), FRONT_SCRIPT_ (JS)
 *   14. ATENCIÓN DE RECLAMOS ..... revisión nocturna de respuestas en Gmail
 *
 *  Requisito: servicio avanzado "Drive API" (v2) habilitado (ver appsscript.json).
 * ============================================================================================
 */

//####################################################################################################
//  1. CONFIGURACIÓN
//####################################################################################################

// ╔════════════════════════════════════════════════════════════════════════════════════════════╗
// ║  CONFIGURACIÓN EDITABLE                                                                    ║
// ║   • Lo único obligatorio es CONFIG_CARPETA_RAIZ. Todo lo demás (usuarios, correos de       ║
// ║     alerta, links del OS y de ejemplos) se gestiona desde el panel ADMINISTRACIÓN.          ║
// ║   • Cambia solo lo que está entre comillas o corchetes. No borres comas ni corchetes.      ║
// ║   • Después de cambiar algo: guarda y publica una versión nueva                            ║
// ║     (Implementar > Gestionar implementaciones > lápiz > Versión: Nueva versión).           ║
// ╚════════════════════════════════════════════════════════════════════════════════════════════╝

// Carpeta de Drive donde el portal crea y guarda todo. Acepta el link completo o solo el ID.
// Ej: 'https://drive.google.com/drive/folders/1AbC...xyz'
const CONFIG_CARPETA_RAIZ = 'PEGAR_AQUI_LINK_O_ID';

// Fuentes del OS que ya existen. Se copian a la pestaña Configuración al instalar y desde ahí
// se cambian en el panel ADMINISTRACIÓN > Configuración técnica (no hace falta tocarlas aquí).
const FUENTES_OS_POR_DEFECTO_ = {
  SHEET_INDICADORES_ID: '', // Se llena en ADMINISTRACIÓN > Configuración técnica
  PESTANA_INDICADORES: 'Hoja 1',
  SHEET_OS_EN_CURSO_ID: '', // Se llena en ADMINISTRACIÓN > Configuración técnica
  PESTANA_OS_EN_CURSO: 'Solicitudes',
  HISTORICOS_FOLDER_ID: '', // Se llena en ADMINISTRACIÓN > Configuración técnica
  PESTANA_HISTORICO: 'Solicitudes'
};

// Nombres de lo que crea el instalador dentro de la carpeta raíz.
const NOMBRES_ = {
  SHEET_ADMIN: 'RRJJ · Administración',
  SHEET_SOLICITUDES: 'RRJJ · Solicitudes',
  SHEET_NOTIFICACIONES: 'RRJJ · Notificaciones',
  SHEET_CAF: 'RRJJ · Solicitudes CAF (privado)',
  SHEET_RECLAMOS: 'RRJJ · Reclamos (privado)',
  CARPETA_CAF: 'CAF (privado)',
  CARPETA_RECLAMOS: 'Reclamos (privado)',
  CARPETA_SUSTENTOS: 'Sustentos',
  CARPETA_OFICIOS: 'Oficios - Entrada',
  CARPETA_CARGOS: 'Envío de cargos',
  CARPETA_COLABORADORES: 'Procesos de colaboradores',
  CARPETA_SOLICITUDES: 'Sustentos de solicitudes',
  CARPETA_SISTEMA: '_sistema (privado)',
  CARPETA_CACHE: 'Caché de históricos'
};

// Pestañas (se crean solas).
const PESTANAS_ = {
  USUARIOS: 'Usuarios',
  ALERTAS: 'Alertas',
  CONFIGURACION: 'Configuración',
  BITACORA: 'Bitácora',
  SOLICITUDES: 'SOLICITUDES',
  CTS: 'CTS',
  TOMA_DICHO: 'TOMA DE DICHO',
  CAF: 'CAF',
  RECLAMOS: 'RECLAMOS',
  OFICIOS: 'DERIVACION DE OFICIOS',
  CLASIFICACION_IA: 'CLASIFICACION IA',
  CARGOS: 'ENVIO DE CARGOS',
  COLABORADORES: 'PROCESOS DE COLABORADORES'
};

// Módulos del portal. «columna» es el encabezado de la casilla en la pestaña Usuarios.
// Los administradores tienen todos los módulos.
const MODULOS_ = [
  { clave: 'embargo', columna: 'Consulta Embargo', etiqueta: 'Consulta de embargo', descripcion: 'Buscar casos y descargar el PDF del expediente' },
  { clave: 'solicitudes', columna: 'Solicitudes', etiqueta: 'Formularios', descripcion: 'Registrar solicitudes (CTS, toma de dicho, cargos, etc.)' },
  { clave: 'notificacion', columna: 'Notificación', etiqueta: 'Notificación', descripcion: 'Enviar oficios y notificaciones al equipo' },
  { clave: 'reclamos', columna: 'Reclamos', etiqueta: 'Reclamos', descripcion: 'Registrar y consultar reclamos' },
  { clave: 'caf', columna: 'CAF', etiqueta: 'Solicitudes CAF', descripcion: 'Información privada: dar solo a quien corresponda' },
  { clave: 'indicadores', columna: 'Indicadores', etiqueta: 'Indicadores', descripcion: 'Ver gráficos y cifras del área' }
];

// Perfiles listos para dar acceso con un clic en ADMINISTRACIÓN > Personas.
// Se pueden ajustar aquí sin tocar la pantalla (las claves son las de MODULOS_).
const PERFILES_ = [
  { clave: 'oficina', nombre: 'Oficina / Ejecutivo', descripcion: 'Formularios y Notificación', modulos: ['solicitudes', 'notificacion'] },
  { clave: 'analista', nombre: 'Analista de Retenciones', descripcion: 'Consulta, Formularios, Notificación e Indicadores', modulos: ['embargo', 'solicitudes', 'notificacion', 'indicadores'] },
  { clave: 'reclamos', nombre: 'Reclamos', descripcion: 'Solo Reclamos', modulos: ['reclamos'] },
  { clave: 'caf', nombre: 'Cumplimiento CAF', descripcion: 'Formularios y Solicitudes CAF', modulos: ['solicitudes', 'caf'] }
];

// Nombre que ven los destinatarios como remitente de todos los correos del portal.
const CONFIG_NOMBRE_REMITENTE_CORREOS = 'Portal Único de Retenciones';

// Inicio del asunto de los correos de Reclamos (sirve para un filtro en Gmail).
const CONFIG_ASUNTO_RECLAMOS = 'CONSULTA RECLAMOS';

// Inicio del código único de cada consulta de Reclamos (lo usa la revisión nocturna, sección 14).
const CONFIG_PREFIJO_CODIGO_RECLAMO = 'REC';

// Clave de la pestaña Alertas para las consultas de Reclamos.
const ALERTA_RECLAMOS_ = 'RECLAMOS';

// ─── FORMULARIO DE SOLICITUDES ────────────────────────────────────────────────────────────────
// Lo que escribas aquí aparece tal cual en el formulario y se guarda tal cual en el Sheet.
// Si una lista de opciones se deja vacía [], ese campo se convierte en texto libre.

const CONFIG_OPCIONES_TIPO_SOLICITUD = [
  'Cargo de Embargo / Comisión',
  'Operativa vinculada - Pago de Haberes (Persona Natural)',
  'Operativa vinculada - Cancelación de cuenta',
  'Operativa vinculada - CTS',
  'Consulta vinculada - Levantamiento definitivo',
  'Toma de dicho',
  'Solicitudes CAF'
];

// Tipos con destino especial. Deben escribirse igual que en la lista anterior.
const CONFIG_TIPO_CTS = 'Operativa vinculada - CTS';     // Va a la pestaña CTS.
const CONFIG_TIPO_TOMA_DICHO = 'Toma de dicho';          // Va a la pestaña TOMA DE DICHO.
const CONFIG_TIPO_CAF = 'Solicitudes CAF';               // Va SOLO al Sheet privado de CAF (módulo CAF).

// Prefijo del asunto del correo de alerta de cada tipo. Los que no estén usan el tipo completo.
const CONFIG_PREFIJO_ALERTA = {
  'Operativa vinculada - CTS': 'CTS',
  'Toma de dicho': 'TOMA DE DICHO',
  'Solicitudes CAF': 'CAF'
};

const CONFIG_OPCIONES_AREA_BANCA = [];

const CONFIG_OPCIONES_DIVISION = [
  'División Centro Oriente',
  'División Lima Centro',
  'División Lima Este',
  'División Lima Norte',
  'División Lima Oeste',
  'División Lima Sur',
  'División Miraflores',
  'División Norte',
  'División Sur',
  'Z. Banca Privada',
  'Otros'
];

const CONFIG_OPCION_OTROS = 'Otros';

const CONFIG_OPCIONES_QUIEN_SOLICITA = ['Titular', 'Representante / Apoderado', 'Ejecutivo de Oficina'];

const CONFIG_OPCIONES_TIPO_DOCUMENTO = ['D.N.I', 'Carnet de Extranjeria', 'Pasaporte', 'R.U.C'];

const CONFIG_OPCIONES_TIPO_MOTIVO = [
  'A solicitud del cliente',
  'A solicitud del Área Financiera / Crimen Preventivo / Por orden de la SBS (Cheque sin fondo)',
  'A solicitud de oficina propietaria de la cuenta que tiene saldo deudor por más de 3 meses'
];

const CONFIG_AYUDA_NUMERO_CUENTA = [
  'Si es más de una cuenta, sepáralas con una barra ( / ).',
  'Completa los 18 dígitos de la cuenta; de lo contrario, se rechazará la solicitud.',
  'Especifica la moneda de cada cuenta.',
  'Ejemplo: 0011-XXXX-XXXXXXXXXX (soles) / 0011-XXXX-XXXXXXXXXX (dólares)'
];

// 'obligatorio' | 'opcional' | 'oculto'
const CONFIG_REGLAS_POR_DEFECTO = { cuenta: 'opcional', motivo: 'oculto', sustento: 'opcional' };
const CONFIG_REGLAS_POR_TIPO_SOLICITUD = {
  'Operativa vinculada - Cancelación de cuenta': { cuenta: 'obligatorio', motivo: 'obligatorio', sustento: 'obligatorio' }
};

// ─── FORMULARIO DE RECLAMOS ───────────────────────────────────────────────────────────────────
const CONFIG_OPCIONES_RECLAMO_SOLICITANTE = ['Titular', 'Representante'];

// ─── MÓDULO DE NOTIFICACIÓN ───────────────────────────────────────────────────────────────────
const CONFIG_OPCIONES_ENTIDAD_ORDENANTE = ['Poder Judicial', 'SUNAT', 'Administrativo'];
const CONFIG_OPCIONES_TIPO_DOC_NOTIFICACION = [
  'Orden de Embargo',
  'Orden de Levantamiento',
  'Requerimiento de cheque/fondos',
  'Orden de Variación de importe',
  'Orden de Suspensión'
];

// ─── LÍMITES ──────────────────────────────────────────────────────────────────────────────────
const CONFIG_MAX_RESULTADOS_CONSULTA = 100;
const CONFIG_LIMITE_MB_ARCHIVOS = 25;   // No subir de 25 (tope de transferencia de Apps Script).
const CONFIG_DIAS_CASO_CRITICO = 4;
const CONFIG_MIME_PERMITIDOS = ['application/pdf', 'image/jpeg', 'image/png'];

// Fin de la configuración editable ─────────────────────────────────────────────────────────────

const ZONA_ = 'America/Lima';

// Claves de la pestaña Configuración que se editan desde el panel. tipo: sheet | carpeta | texto | url
const CLAVES_CONFIG_ = [
  { clave: 'SHEET_INDICADORES_ID', tipo: 'sheet', etiqueta: 'Sheet de INDICADORES (levantamientos)' },
  { clave: 'PESTANA_INDICADORES', tipo: 'texto', etiqueta: 'Pestaña del Sheet de indicadores' },
  { clave: 'SHEET_OS_EN_CURSO_ID', tipo: 'sheet', etiqueta: 'Sheet en vivo del OS (Gestión de Solicitudes)' },
  { clave: 'PESTANA_OS_EN_CURSO', tipo: 'texto', etiqueta: 'Pestaña del Sheet en vivo del OS' },
  { clave: 'HISTORICOS_FOLDER_ID', tipo: 'carpeta', etiqueta: 'Carpeta de históricos mensuales (.xlsx)' },
  { clave: 'PESTANA_HISTORICO', tipo: 'texto', etiqueta: 'Pestaña dentro de cada histórico' },
  { clave: 'EJEMPLO_CARGOS', tipo: 'url', etiqueta: '«Ver ejemplo» de Envío de cargos' },
  { clave: 'EJEMPLO_OFICIOS', tipo: 'url', etiqueta: '«Ver ejemplo» de Derivación de oficios' },
  { clave: 'EJEMPLO_COLABORADORES', tipo: 'url', etiqueta: '«Ver ejemplo» de Procesos de colaboradores' },
  { clave: 'LOGO_URL', tipo: 'url', etiqueta: 'Logo oficial BBVA (opcional, link https o de Drive; si está vacío se usa el texto)' }
];

const ENCABEZADOS_ = {
  USUARIOS: ['Correo', 'Nombre', 'Activo', 'Administrador'].concat(MODULOS_.map(function (m) { return m.columna; }))
    .concat(['Actualizado por', 'Fecha de actualización']),
  ALERTAS: ['Tipo de Solicitud', 'División', 'Correos', 'Activo', 'Actualizado por', 'Fecha de actualización'],
  CONFIGURACION: ['Clave', 'Valor', 'Descripción'],
  BITACORA: ['Fecha', 'Usuario', 'Acción', 'Detalle'],
  SOLICITUDES: ['Marca temporal', 'Dirección de correo electrónico', 'Nombres y Apellidos del Ejecutivo / Asesor',
    'Área / Banca', 'División', '¿Quién solicita la operativa?', 'Código central', 'Tipo de Documento',
    'Número de Documento', 'Nombres y Apellidos / Razón Social', 'Tipo de Solicitud', 'Número de Cuenta Bancaria',
    'Tipo de motivo', 'Adjuntar sustentos', 'Estado', 'Comentarios', 'Enviar correo', 'Fecha de respuesta',
    'Tiempo de respuesta', 'Llave', 'Código de solicitud'],
  RECLAMOS: ['Fecha y Hora', 'Código de consulta', 'Registrado por', 'Solicitante', 'Código central',
    'Tipo de Documento', 'Número de Documento', 'Nombres y Apellidos / Razón Social', 'Consulta', 'Sustentos',
    'Estado', 'Comentarios', 'Atendido', 'Fecha de atención'],
  OFICIOS: ['Fecha Registro Sistema', 'Correo Solicitante', 'Entidad Ordenante', 'Tipo de Documento',
    'Código de Oficina', 'Enlace Cargo (Drive)', 'Código', 'Criticidad', 'Motivo de criticidad'],
  CLASIFICACION_IA: ['Código', 'Criticidad', 'Motivo', 'Entidad detectada', 'Tipo detectado', 'Fecha de clasificación'],
  ARCHIVO_SIMPLE: ['Fecha y Hora', 'Remitente', 'Código de Oficina', 'Link del Archivo', 'Código']
};

const MESES_HISTORICO_ = {
  ENE: { orden: 1, label: 'Enero' }, FEB: { orden: 2, label: 'Febrero' }, MAR: { orden: 3, label: 'Marzo' },
  ABR: { orden: 4, label: 'Abril' }, MAY: { orden: 5, label: 'Mayo' }, JUN: { orden: 6, label: 'Junio' },
  JUL: { orden: 7, label: 'Julio' }, AGO: { orden: 8, label: 'Agosto' }, SEP: { orden: 9, label: 'Setiembre' },
  SET: { orden: 9, label: 'Setiembre' }, OCT: { orden: 10, label: 'Octubre' }, NOV: { orden: 11, label: 'Noviembre' },
  DIC: { orden: 12, label: 'Diciembre' }
};

const MIME_TIPOS_HISTORICO_ = [
  MimeType.MICROSOFT_EXCEL,
  MimeType.GOOGLE_SHEETS,
  'application/vnd.ms-excel'
];

//####################################################################################################
//  2. INSTALACIÓN
//####################################################################################################

/**
 * Crea (o completa) todo lo que el portal necesita dentro de CONFIG_CARPETA_RAIZ.
 * Se puede ejecutar varias veces: no duplica nada y agrega columnas faltantes al final.
 */
function instalarPortal() {
  const raizId = extraerIdDrive_(CONFIG_CARPETA_RAIZ);
  if (!raizId) throw new Error('Pega el link o el ID de la carpeta raíz en CONFIG_CARPETA_RAIZ.');

  const props = PropertiesService.getScriptProperties();
  const anterior = props.getProperty('CARPETA_RAIZ');
  if (anterior && anterior !== raizId) {
    throw new Error('El portal ya está instalado en otra carpeta (' + anterior + '). ' +
      'Si de verdad quieres instalarlo en una carpeta nueva, ejecuta primero reiniciarInstalacion().');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const raiz = DriveApp.getFolderById(raizId);
    props.setProperty('CARPETA_RAIZ', raizId);

    // Carpetas
    const cafCarpeta = carpetaInstalada_(props, 'CARPETA_CAF', raiz, NOMBRES_.CARPETA_CAF);
    carpetaInstalada_(props, 'CARPETA_CAF_SUSTENTOS', cafCarpeta, NOMBRES_.CARPETA_SUSTENTOS);
    const recCarpeta = carpetaInstalada_(props, 'CARPETA_RECLAMOS', raiz, NOMBRES_.CARPETA_RECLAMOS);
    carpetaInstalada_(props, 'CARPETA_RECLAMOS_SUSTENTOS', recCarpeta, NOMBRES_.CARPETA_SUSTENTOS);
    carpetaInstalada_(props, 'CARPETA_OFICIOS', raiz, NOMBRES_.CARPETA_OFICIOS);
    carpetaInstalada_(props, 'CARPETA_CARGOS', raiz, NOMBRES_.CARPETA_CARGOS);
    carpetaInstalada_(props, 'CARPETA_COLABORADORES', raiz, NOMBRES_.CARPETA_COLABORADORES);
    carpetaInstalada_(props, 'CARPETA_SOLICITUDES', raiz, NOMBRES_.CARPETA_SOLICITUDES);
    const sistema = carpetaInstalada_(props, 'CARPETA_SISTEMA', raiz, NOMBRES_.CARPETA_SISTEMA);
    carpetaInstalada_(props, 'CARPETA_CACHE', sistema, NOMBRES_.CARPETA_CACHE);

    // Sheet de Administración
    const admin = sheetInstalado_(props, 'ID_ADMIN', raiz, NOMBRES_.SHEET_ADMIN);
    const shUsuarios = prepararPestana_(admin, PESTANAS_.USUARIOS, ENCABEZADOS_.USUARIOS);
    prepararPestana_(admin, PESTANAS_.ALERTAS, ENCABEZADOS_.ALERTAS);
    const shConfig = prepararPestana_(admin, PESTANAS_.CONFIGURACION, ENCABEZADOS_.CONFIGURACION);
    prepararPestana_(admin, PESTANAS_.BITACORA, ENCABEZADOS_.BITACORA);
    ponerCasillas_(shUsuarios, ['Activo', 'Administrador'].concat(MODULOS_.map(function (m) { return m.columna; })));
    ponerCasillas_(admin.getSheetByName(PESTANAS_.ALERTAS), ['Activo']);
    sembrarConfiguracion_(shConfig);
    sembrarAlertas_(admin.getSheetByName(PESTANAS_.ALERTAS));
    sembrarAdministrador_(shUsuarios);
    quitarHojaPorDefecto_(admin);

    // Sheet de Solicitudes
    const sol = sheetInstalado_(props, 'ID_SOLICITUDES', raiz, NOMBRES_.SHEET_SOLICITUDES);
    [PESTANAS_.SOLICITUDES, PESTANAS_.CTS, PESTANAS_.TOMA_DICHO].forEach(function (p) {
      prepararPestana_(sol, p, ENCABEZADOS_.SOLICITUDES);
    });
    quitarHojaPorDefecto_(sol);

    // Sheet de Notificaciones
    const notif = sheetInstalado_(props, 'ID_NOTIFICACIONES', raiz, NOMBRES_.SHEET_NOTIFICACIONES);
    prepararPestana_(notif, PESTANAS_.OFICIOS, ENCABEZADOS_.OFICIOS);
    prepararPestana_(notif, PESTANAS_.CLASIFICACION_IA, ENCABEZADOS_.CLASIFICACION_IA);
    prepararPestana_(notif, PESTANAS_.CARGOS, ENCABEZADOS_.ARCHIVO_SIMPLE);
    prepararPestana_(notif, PESTANAS_.COLABORADORES, ENCABEZADOS_.ARCHIVO_SIMPLE);
    quitarHojaPorDefecto_(notif);

    // Sheets privados
    const caf = sheetInstalado_(props, 'ID_CAF', cafCarpeta, NOMBRES_.SHEET_CAF);
    prepararPestana_(caf, PESTANAS_.CAF, ENCABEZADOS_.SOLICITUDES);
    quitarHojaPorDefecto_(caf);

    const rec = sheetInstalado_(props, 'ID_RECLAMOS', recCarpeta, NOMBRES_.SHEET_RECLAMOS);
    prepararPestana_(rec, PESTANAS_.RECLAMOS, ENCABEZADOS_.RECLAMOS);
    quitarHojaPorDefecto_(rec);

    SpreadsheetApp.flush();
    limpiarCache_();

    // Aviso si la raíz está compartida (las carpetas «privado» heredarían ese acceso)
    const avisos = [];
    let compartida = false;
    try {
      compartida = raiz.getEditors().length > 0 || raiz.getViewers().length > 0 ||
        raiz.getSharingAccess() !== DriveApp.Access.PRIVATE;
    } catch (e) { /* unidad compartida: no se puede leer el acceso de la carpeta */ }
    if (compartida) {
      avisos.push('⚠️ La carpeta raíz está compartida. Las carpetas «(privado)» heredan ese acceso: ' +
        'deja la raíz sin compartir y comparte solo las subcarpetas de trabajo.');
    }

    console.log([
      'Portal instalado correctamente.',
      'Administración: ' + admin.getUrl(),
      'Solicitudes:    ' + sol.getUrl(),
      'Notificaciones: ' + notif.getUrl(),
      'CAF (privado):  ' + caf.getUrl(),
      'Reclamos:       ' + rec.getUrl(),
      'Siguiente paso: Implementar > Nueva implementación > Aplicación web.'
    ].concat(avisos).join('\n'));
  } finally {
    lock.releaseLock();
  }
}

// Borra los IDs guardados para poder instalar el portal en otra carpeta. No borra ningún archivo.
function reiniciarInstalacion() {
  PropertiesService.getScriptProperties().deleteAllProperties();
  limpiarCache_();
  console.log('Instalación reiniciada. Cambia CONFIG_CARPETA_RAIZ y ejecuta instalarPortal().');
}

function carpetaInstalada_(props, clave, padre, nombre) {
  const id = props.getProperty(clave);
  if (id) {
    try {
      const f = DriveApp.getFolderById(id);
      if (!f.isTrashed()) return f;
    } catch (e) { /* se vuelve a crear */ }
  }
  const carpeta = obtenerOCrearCarpeta_(padre, nombre);
  props.setProperty(clave, carpeta.getId());
  return carpeta;
}

function sheetInstalado_(props, clave, carpeta, nombre) {
  const id = props.getProperty(clave);
  if (id) {
    try {
      if (!DriveApp.getFileById(id).isTrashed()) return SpreadsheetApp.openById(id);
    } catch (e) { /* se vuelve a crear */ }
  }
  const existentes = carpeta.getFilesByName(nombre);
  while (existentes.hasNext()) {
    const f = existentes.next();
    if (f.getMimeType() === MimeType.GOOGLE_SHEETS && !f.isTrashed()) {
      props.setProperty(clave, f.getId());
      return SpreadsheetApp.openById(f.getId());
    }
  }
  const ss = SpreadsheetApp.create(nombre);
  ss.setSpreadsheetTimeZone(ZONA_);
  DriveApp.getFileById(ss.getId()).moveTo(carpeta);
  props.setProperty(clave, ss.getId());
  return ss;
}

// Crea la pestaña si falta y asegura sus encabezados (los que falten se agregan al final).
function prepararPestana_(ss, nombre, encabezados) {
  const sh = obtenerOCrearPestana_(ss, nombre);
  const ultima = sh.getLastColumn();
  const actuales = ultima > 0 ? sh.getRange(1, 1, 1, ultima).getValues()[0].map(String) : [];
  const vacia = actuales.every(function (h) { return h === ''; });
  if (vacia) {
    sh.getRange(1, 1, 1, encabezados.length).setValues([encabezados]);
  } else {
    encabezados.forEach(function (h) {
      if (actuales.indexOf(h) === -1) {
        actuales.push(h);
        sh.getRange(1, actuales.length).setValue(h);
      }
    });
  }
  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#E2E6EA');
  sh.setFrozenRows(1);
  return sh;
}

function ponerCasillas_(sh, columnas) {
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  const regla = SpreadsheetApp.newDataValidation().requireCheckbox().build();
  columnas.forEach(function (c) {
    const col = headers.indexOf(c) + 1;
    if (col > 0) sh.getRange(2, col, 500, 1).setDataValidation(regla);
  });
}

function sembrarConfiguracion_(sh) {
  const datos = sh.getDataRange().getValues();
  const existentes = datos.slice(1).map(function (r) { return String(r[0]).trim(); });
  CLAVES_CONFIG_.forEach(function (c) {
    if (existentes.indexOf(c.clave) === -1) {
      sh.appendRow([c.clave, FUENTES_OS_POR_DEFECTO_[c.clave] || '', c.etiqueta]);
    }
  });
}

// Deja una fila (sin correos) por cada tipo con alerta acordada, para completarla desde el panel.
function sembrarAlertas_(sh) {
  if (ultimaFilaConDatos_(sh) > 1) return;
  const quien = Session.getEffectiveUser().getEmail();
  const ahora = new Date();
  const filas = [CONFIG_TIPO_CTS, CONFIG_TIPO_TOMA_DICHO, CONFIG_TIPO_CAF, ALERTA_RECLAMOS_].map(function (t) {
    return [t, 'Todas', '', true, quien, ahora];
  });
  sh.getRange(2, 1, filas.length, filas[0].length).setValues(filas);
}

function sembrarAdministrador_(sh) {
  const correo = Session.getEffectiveUser().getEmail();
  const datos = sh.getDataRange().getValues();
  const existe = datos.slice(1).some(function (r) { return normalizarTexto_(r[0]) === normalizarTexto_(correo); });
  if (existe) return;
  const fila = ENCABEZADOS_.USUARIOS.map(function (h) {
    if (h === 'Correo') return correo;
    if (h === 'Nombre') return nombreDesdeCorreo_(correo);
    if (h === 'Actualizado por') return correo;
    if (h === 'Fecha de actualización') return new Date();
    return true; // Activo, Administrador y todos los módulos
  });
  sh.getRange(ultimaFilaConDatos_(sh) + 1, 1, 1, fila.length).setValues([fila]);
}

// Borra la «Hoja 1» / «Sheet1» vacía que crea Google al hacer un Sheet nuevo.
function quitarHojaPorDefecto_(ss) {
  ss.getSheets().forEach(function (sh) {
    if (ss.getSheets().length > 1 && /^(hoja|sheet)\s*1$/i.test(sh.getName()) && sh.getLastRow() === 0) {
      ss.deleteSheet(sh);
    }
  });
}

//####################################################################################################
//  3. CONFIGURACIÓN EN SHEETS (IDs instalados, pestaña Configuración, caché)
//####################################################################################################

const CACHE_SEGUNDOS_ = 300;
const CACHE_CLAVES_ = ['RRJJ_CFG', 'RRJJ_USR', 'RRJJ_ALR'];

// IDs creados por instalarPortal().
function ids_() {
  const p = PropertiesService.getScriptProperties().getProperties();
  if (!p.ID_ADMIN) {
    throw new Error('El portal aún no está instalado. Ejecuta instalarPortal() desde el editor de Apps Script.');
  }
  return p;
}

function portalInstalado_() {
  return !!PropertiesService.getScriptProperties().getProperty('ID_ADMIN');
}

function abrirAdmin_() {
  return SpreadsheetApp.openById(ids_().ID_ADMIN);
}

function leerConCache_(clave, lector) {
  const cache = CacheService.getScriptCache();
  const guardado = cache.get(clave);
  if (guardado) return JSON.parse(guardado);
  const valor = lector();
  try { cache.put(clave, JSON.stringify(valor), CACHE_SEGUNDOS_); } catch (e) { /* demasiado grande: sin caché */ }
  return valor;
}

function limpiarCache_() {
  CacheService.getScriptCache().removeAll(CACHE_CLAVES_);
}

// Valores de la pestaña Configuración (con los del OS por defecto si faltan).
function cfg_() {
  return leerConCache_('RRJJ_CFG', function () {
    const valores = Object.assign({}, FUENTES_OS_POR_DEFECTO_);
    const sh = abrirAdmin_().getSheetByName(PESTANAS_.CONFIGURACION);
    if (sh) {
      sh.getDataRange().getValues().slice(1).forEach(function (r) {
        const k = String(r[0] || '').trim();
        if (k) valores[k] = String(r[1] || '').trim();
      });
    }
    return valores;
  });
}

function leerUsuarios_() {
  return leerConCache_('RRJJ_USR', function () {
    const sh = abrirAdmin_().getSheetByName(PESTANAS_.USUARIOS);
    if (!sh) throw new Error('No existe la pestaña «' + PESTANAS_.USUARIOS + '». Ejecuta instalarPortal().');
    const datos = sh.getDataRange().getValues();
    const idx = indicePorEncabezado_(datos[0]);
    return datos.slice(1).filter(function (r) { return String(r[idx['Correo']] || '').trim(); }).map(function (r) {
      const u = {
        correo: String(r[idx['Correo']]).trim(),
        nombre: String(r[idx['Nombre']] || ''),
        activo: esVerdadero_(r[idx['Activo']]),
        admin: esVerdadero_(r[idx['Administrador']]),
        modulos: {}
      };
      MODULOS_.forEach(function (m) { u.modulos[m.clave] = esVerdadero_(r[idx[m.columna]]); });
      return u;
    });
  });
}

function leerAlertas_() {
  return leerConCache_('RRJJ_ALR', function () {
    const sh = abrirAdmin_().getSheetByName(PESTANAS_.ALERTAS);
    if (!sh) return [];
    const datos = sh.getDataRange().getValues();
    const idx = indicePorEncabezado_(datos[0]);
    return datos.slice(1).filter(function (r) { return String(r[idx['Tipo de Solicitud']] || '').trim(); }).map(function (r) {
      return {
        tipo: String(r[idx['Tipo de Solicitud']]).trim(),
        division: String(r[idx['División']] || '').trim() || 'Todas',
        correos: separarCorreos_(r[idx['Correos']]),
        activo: esVerdadero_(r[idx['Activo']])
      };
    });
  });
}

// Destinatarios activos para un tipo (y división, para los tipos que van «por banca»).
function destinatariosAlerta_(tipo, division) {
  const div = normalizarTexto_(String(division || '').split(':')[0]);
  const correos = [];
  leerAlertas_().forEach(function (a) {
    if (!a.activo || a.tipo !== tipo) return;
    const aDiv = normalizarTexto_(a.division);
    if (aDiv !== 'todas' && aDiv !== div) return;
    a.correos.forEach(function (c) { if (correos.indexOf(c) === -1) correos.push(c); });
  });
  return correos;
}

function registrarBitacora_(usuario, accion, detalle) {
  try {
    const sh = abrirAdmin_().getSheetByName(PESTANAS_.BITACORA);
    if (sh) sh.appendRow([new Date(), usuario, accion, detalle]);
  } catch (e) {
    console.warn('No se pudo escribir en la bitácora: ' + e.message);
  }
}

//####################################################################################################
//  4. WEB APP
//####################################################################################################

function doGet(request) {
  const html = portalInstalado_()
    ? construirPaginaHtml_()
    : '<p style="font-family:Arial;padding:40px;">El portal aún no está instalado. ' +
      'El administrador debe ejecutar <b>instalarPortal()</b> desde el editor de Apps Script.</p>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('Portal Único de Retenciones - BBVA')
    .setFaviconUrl('https://storage.googleapis.com/bbva-front.appspot.com/bbva.front/resources/favicon/favicon_32px.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function construirPaginaHtml_() {
  return '<!DOCTYPE html>\n<html lang="es">\n<head>\n' +
    '<meta charset="UTF-8">\n<base target="_top">\n' +
    '<style>' + FRONT_ESTILOS_ + '</style>\n' +
    '</head>\n<body>\n' +
    FRONT_CUERPO_ +
    '\n<script>const CONFIG_FORM_ = ' + configuracionParaNavegador_() + ';</script>' +
    '\n<script>' + FRONT_SCRIPT_ + '</script>\n' +
    '</body>\n</html>';
}

// Opciones que el navegador necesita (no incluye IDs ni correos).
function configuracionParaNavegador_() {
  const c = cfg_();
  return JSON.stringify({
    tiposSolicitud: CONFIG_OPCIONES_TIPO_SOLICITUD,
    tipoCaf: CONFIG_TIPO_CAF,
    areaBanca: CONFIG_OPCIONES_AREA_BANCA,
    division: CONFIG_OPCIONES_DIVISION,
    opcionOtros: CONFIG_OPCION_OTROS,
    quienSolicita: CONFIG_OPCIONES_QUIEN_SOLICITA,
    tipoMotivo: CONFIG_OPCIONES_TIPO_MOTIVO,
    tiposDocumento: CONFIG_OPCIONES_TIPO_DOCUMENTO,
    ayudaNumeroCuenta: CONFIG_AYUDA_NUMERO_CUENTA,
    reglasPorDefecto: CONFIG_REGLAS_POR_DEFECTO,
    reglasPorTipo: CONFIG_REGLAS_POR_TIPO_SOLICITUD,
    reclamoSolicitante: CONFIG_OPCIONES_RECLAMO_SOLICITANTE,
    entidadOrdenante: CONFIG_OPCIONES_ENTIDAD_ORDENANTE,
    tipoDocNotificacion: CONFIG_OPCIONES_TIPO_DOC_NOTIFICACION,
    ejemplosNotificacion: {
      cargos: c.EJEMPLO_CARGOS || '',
      oficios: c.EJEMPLO_OFICIOS || '',
      colaboradores: c.EJEMPLO_COLABORADORES || ''
    },
    limiteMbArchivos: CONFIG_LIMITE_MB_ARCHIVOS,
    diasCasoCritico: CONFIG_DIAS_CASO_CRITICO,
    logoUrl: urlImagen_(c.LOGO_URL)
  }).replace(/</g, '\\u003c');
}

function abrirSheetPorId_(id, descripcion) {
  if (!id) throw new Error('Falta configurar «' + descripcion + '» en ADMINISTRACIÓN > Configuración técnica.');
  return SpreadsheetApp.openById(id);
}

function obtenerOCrearPestana_(ss, nombre) {
  return ss.getSheetByName(nombre) || ss.insertSheet(nombre);
}

//####################################################################################################
//  5. CONTROL DE ACCESO (pestaña Usuarios)
//####################################################################################################

function obtenerUsuarioAcceso() {
  const correo = Session.getActiveUser().getEmail();
  if (!correo) {
    throw new Error('No se pudo identificar tu correo corporativo. Verifica que estés conectado con tu cuenta BBVA.');
  }

  const registro = leerUsuarios_().filter(function (u) {
    return normalizarTexto_(u.correo) === normalizarTexto_(correo);
  })[0];

  const usuario = { correo: correo, nombre: '', admin: false, autorizado: false, modulos: {} };
  MODULOS_.forEach(function (m) { usuario.modulos[m.clave] = false; });
  if (!registro || !registro.activo) return usuario;

  // Instalaciones anteriores dejaron «Administrador inicial» como nombre: se usa el del correo
  const nombre = String(registro.nombre || '').trim();
  usuario.nombre = (!nombre || normalizarTexto_(nombre) === 'administrador inicial') ? nombreDesdeCorreo_(correo) : nombre;
  usuario.admin = registro.admin;
  MODULOS_.forEach(function (m) { usuario.modulos[m.clave] = registro.admin || registro.modulos[m.clave]; });
  usuario.autorizado = registro.admin || MODULOS_.some(function (m) { return registro.modulos[m.clave]; });
  return usuario;
}

// nombre.apellido@bbva.com → «Nombre Apellido»
function nombreDesdeCorreo_(correo) {
  return String(correo || '').split('@')[0].split(/[._-]+/).filter(String).map(function (p) {
    return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
  }).join(' ');
}

// Un link de imagen en Drive se convierte en una URL que el navegador puede mostrar.
function urlImagen_(texto) {
  const v = String(texto || '').trim();
  if (!v) return '';
  if (/drive\.google\.com|docs\.google\.com/i.test(v)) {
    const id = extraerIdDrive_(v);
    return id ? 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w400' : '';
  }
  return /^https:\/\//i.test(v) ? v : '';
}

function validarAcceso_() {
  const usuario = obtenerUsuarioAcceso();
  if (!usuario.autorizado) throw new Error('No tienes acceso habilitado para Retenciones Judiciales.');
  return usuario;
}

function validarModulo_(clave) {
  const usuario = validarAcceso_();
  if (!usuario.modulos[clave]) {
    const m = MODULOS_.filter(function (x) { return x.clave === clave; })[0];
    throw new Error('No tienes permiso para el módulo «' + (m ? m.etiqueta : clave) + '».');
  }
  return usuario;
}

function validarAdministrador_() {
  const usuario = validarAcceso_();
  if (!usuario.admin) throw new Error('Solo los administradores pueden usar esta opción.');
  return usuario;
}

//####################################################################################################
//  6. ADMINISTRACIÓN (solo administradores)
//####################################################################################################

function adminObtener() {
  validarAdministrador_();
  limpiarCache_();
  const c = cfg_();
  return {
    modulos: MODULOS_,
    perfiles: PERFILES_,
    usuarios: leerUsuarios_(),
    alertas: leerAlertas_().map(function (a) { return Object.assign({}, a, { correos: a.correos.join(', ') }); }),
    tiposAlerta: CONFIG_OPCIONES_TIPO_SOLICITUD.concat([ALERTA_RECLAMOS_]),
    divisiones: ['Todas'].concat(CONFIG_OPCIONES_DIVISION),
    config: CLAVES_CONFIG_.map(function (k) { return Object.assign({ valor: c[k.clave] || '' }, k); }),
    urlAdmin: abrirAdmin_().getUrl()
  };
}

// Crea o actualiza un usuario (por correo). datos: {correo, nombre, activo, admin, modulos:{...}}
function adminGuardarUsuario(datos) {
  const yo = validarAdministrador_();
  datos = datos || {};
  const correo = String(datos.correo || '').trim().toLowerCase();
  if (!esCorreo_(correo)) throw new Error('Escribe un correo válido.');
  if (normalizarTexto_(correo) === normalizarTexto_(yo.correo) && (!datos.admin || !datos.activo)) {
    throw new Error('No puedes quitarte a ti mismo el rol de administrador ni desactivarte.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  let caf;
  try {
    const sh = abrirAdmin_().getSheetByName(PESTANAS_.USUARIOS);
    const datosHoja = sh.getDataRange().getValues();
    const headers = datosHoja[0].map(String);
    const idx = indicePorEncabezado_(headers);
    let fila = -1;
    for (let i = 1; i < datosHoja.length; i++) {
      if (normalizarTexto_(datosHoja[i][idx['Correo']]) === normalizarTexto_(correo)) { fila = i + 1; break; }
    }
    if (fila === -1) fila = ultimaFilaConDatos_(sh) + 1;

    const valores = {
      'Correo': correo,
      'Nombre': String(datos.nombre || '').trim(),
      'Activo': !!datos.activo,
      'Administrador': !!datos.admin,
      'Actualizado por': yo.correo,
      'Fecha de actualización': new Date()
    };
    MODULOS_.forEach(function (m) { valores[m.columna] = !!(datos.modulos && datos.modulos[m.clave]); });

    const filaValores = headers.map(function (h, c) {
      return Object.prototype.hasOwnProperty.call(valores, h) ? valores[h]
        : (fila <= datosHoja.length ? datosHoja[fila - 1][c] : '');
    });
    sh.getRange(fila, 1, 1, headers.length).setValues([filaValores]);
    caf = valores['Activo'] && (valores['Administrador'] || valores[MODULOS_.filter(function (m) { return m.clave === 'caf'; })[0].columna]);
  } finally {
    lock.releaseLock();
  }

  limpiarCache_();
  const avisoCaf = sincronizarAccesoCaf_(correo, caf);
  registrarBitacora_(yo.correo, 'Usuario guardado', JSON.stringify(datos));
  return { status: 'OK', aviso: avisoCaf };
}

// Da o quita acceso de edición al Sheet y la carpeta de CAF según el módulo CAF.
function sincronizarAccesoCaf_(correo, tieneCaf) {
  const ids = ids_();
  const duenio = normalizarTexto_(Session.getEffectiveUser().getEmail());
  if (normalizarTexto_(correo) === duenio) return '';
  const destinos = [DriveApp.getFileById(ids.ID_CAF), DriveApp.getFolderById(ids.CARPETA_CAF)];
  try {
    destinos.forEach(function (d) {
      const yaEsEditor = d.getEditors().some(function (e) { return normalizarTexto_(e.getEmail()) === normalizarTexto_(correo); });
      if (tieneCaf && !yaEsEditor) d.addEditor(correo);
      if (!tieneCaf && yaEsEditor) d.removeEditor(correo);
    });
    return '';
  } catch (e) {
    return 'Se guardó el usuario, pero no se pudo actualizar su acceso a CAF en Drive: ' + e.message;
  }
}

// Crea o actualiza una regla de alerta (por tipo + división). datos: {tipo, division, correos, activo}
function adminGuardarAlerta(datos) {
  const yo = validarAdministrador_();
  datos = datos || {};
  const tipo = String(datos.tipo || '').trim();
  const division = String(datos.division || 'Todas').trim() || 'Todas';
  if (CONFIG_OPCIONES_TIPO_SOLICITUD.concat([ALERTA_RECLAMOS_]).indexOf(tipo) === -1) throw new Error('Selecciona un tipo válido.');
  if (division !== 'Todas' && CONFIG_OPCIONES_DIVISION.indexOf(division) === -1) throw new Error('Selecciona una división válida.');
  const correos = separarCorreos_(datos.correos);
  const invalidos = String(datos.correos || '').split(/[,;\s]+/).filter(function (c) { return c && !esCorreo_(c); });
  if (invalidos.length) throw new Error('Correos no válidos: ' + invalidos.join(', '));

  conFilaDeAlerta_(tipo, division, function (sh, fila, headers) {
    const valores = {
      'Tipo de Solicitud': tipo, 'División': division, 'Correos': correos.join(', '),
      'Activo': !!datos.activo, 'Actualizado por': yo.correo, 'Fecha de actualización': new Date()
    };
    sh.getRange(fila, 1, 1, headers.length).setValues([headers.map(function (h) { return valores[h] !== undefined ? valores[h] : ''; })]);
  });
  limpiarCache_();
  registrarBitacora_(yo.correo, 'Alerta guardada', tipo + ' / ' + division + ': ' + correos.join(', '));
  return { status: 'OK' };
}

function adminEliminarAlerta(tipo, division) {
  const yo = validarAdministrador_();
  conFilaDeAlerta_(String(tipo || ''), String(division || 'Todas'), function (sh, fila, headers, existia) {
    if (existia) sh.deleteRow(fila);
  });
  limpiarCache_();
  registrarBitacora_(yo.correo, 'Alerta eliminada', tipo + ' / ' + division);
  return { status: 'OK' };
}

function conFilaDeAlerta_(tipo, division, accion) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = abrirAdmin_().getSheetByName(PESTANAS_.ALERTAS);
    const datos = sh.getDataRange().getValues();
    const headers = datos[0].map(String);
    const idx = indicePorEncabezado_(headers);
    for (let i = 1; i < datos.length; i++) {
      if (String(datos[i][idx['Tipo de Solicitud']]).trim() === tipo &&
          normalizarTexto_(datos[i][idx['División']] || 'Todas') === normalizarTexto_(division)) {
        accion(sh, i + 1, headers, true);
        return;
      }
    }
    accion(sh, ultimaFilaConDatos_(sh) + 1, headers, false);
  } finally {
    lock.releaseLock();
  }
}

// Guarda los links del OS y de ejemplos. valores: {CLAVE: 'link o id', ...}
function adminGuardarConfig(valores) {
  const yo = validarAdministrador_();
  valores = valores || {};
  const limpios = {};
  CLAVES_CONFIG_.forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(valores, k.clave)) return;
    let v = String(valores[k.clave] || '').trim();
    if (k.tipo === 'sheet' || k.tipo === 'carpeta') {
      v = extraerIdDrive_(v);
      if (!v) throw new Error('«' + k.etiqueta + '» es obligatorio.');
      try {
        if (k.tipo === 'sheet') SpreadsheetApp.openById(v); else DriveApp.getFolderById(v);
      } catch (e) {
        throw new Error('No se pudo abrir «' + k.etiqueta + '». Revisa el link y que la cuenta del portal tenga acceso.');
      }
    }
    if (k.tipo === 'url' && v && !/^https:\/\//i.test(v)) throw new Error('«' + k.etiqueta + '» debe ser un link https://');
    limpios[k.clave] = v;
  });

  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sh = abrirAdmin_().getSheetByName(PESTANAS_.CONFIGURACION);
    const datos = sh.getDataRange().getValues();
    Object.keys(limpios).forEach(function (clave) {
      let fila = -1;
      for (let i = 1; i < datos.length; i++) if (String(datos[i][0]).trim() === clave) { fila = i + 1; break; }
      if (fila === -1) sh.appendRow([clave, limpios[clave], '']);
      else sh.getRange(fila, 2).setValue(limpios[clave]);
    });
  } finally {
    lock.releaseLock();
  }
  limpiarCache_();
  registrarBitacora_(yo.correo, 'Configuración guardada', JSON.stringify(limpios));
  return { status: 'OK' };
}

//####################################################################################################
//  7. INDICADORES
//####################################################################################################

function obtenerIndicadores() {
  validarModulo_('indicadores');
  const c = cfg_();

  const ss = abrirSheetPorId_(c.SHEET_INDICADORES_ID, 'Sheet de INDICADORES');
  const sh = ss.getSheetByName(c.PESTANA_INDICADORES);
  if (!sh) throw new Error('No existe la hoja: ' + c.PESTANA_INDICADORES);

  const data = sh.getDataRange().getValues();
  if (data.length < 2) {
    return { kpis: { mes: 0, ans: '100%', criticos: 0, observados: 0 }, anual: {}, entidades: [] };
  }

  const idx = indicePorEncabezado_(data.shift());
  const hoy = new Date();
  const mesActual = Number(Utilities.formatDate(hoy, ZONA_, 'M')) - 1;
  const anioActual = Number(Utilities.formatDate(hoy, ZONA_, 'yyyy'));

  let totalMes = 0, completadosMes = 0, criticos = 0, observadosPendientes = 0;
  const volumenAnual = {};
  const distribucionEntidades = {};
  const nombreEntidad = {};

  data.forEach(function (r) {
    const fechaRec = r[idx['Fch Recepción']];
    let filaAnio = null, filaMes = null, fechaObj = null;

    if (fechaRec instanceof Date) {
      fechaObj = fechaRec;
      filaAnio = Number(Utilities.formatDate(fechaRec, ZONA_, 'yyyy'));
      filaMes = Number(Utilities.formatDate(fechaRec, ZONA_, 'M')) - 1;
    } else if (fechaRec) {
      const parts = String(fechaRec).split('/');
      if (parts.length === 3) {
        filaAnio = parseInt(parts[2], 10);
        filaMes = parseInt(parts[1], 10) - 1;
        const dia = parseInt(parts[0], 10);
        if (!isNaN(filaAnio) && !isNaN(filaMes) && !isNaN(dia)) fechaObj = new Date(filaAnio, filaMes, dia);
      } else {
        filaAnio = parseInt(String(fechaRec).slice(-4), 10) || null;
      }
    }

    if (filaAnio) volumenAnual[filaAnio] = (volumenAnual[filaAnio] || 0) + 1;

    const estadoProceso = String(r[idx['Estado Proceso']] || '');
    const situacion = String(r[idx['Situación BBVA']] || '');
    const avance = calcularAvance_(estadoProceso, situacion);

    if (filaAnio === anioActual && filaMes === mesActual) {
      totalMes++;
      if (avance === 100) completadosMes++;
    }

    if (avance < 100 && fechaObj) {
      const diffDias = Math.floor((hoy.getTime() - fechaObj.getTime()) / 86400000);
      if (diffDias >= CONFIG_DIAS_CASO_CRITICO) criticos++;
    }

    if (avance < 100 && /\bobs(ervad[oa])?\b/i.test(estadoProceso + ' ' + situacion)) observadosPendientes++;

    // Entidades: «Poder Judicial» y «PODER JUDICIAL » cuentan como la misma
    const entidad = normalizarEntidad_(r[idx['Entidad']]) || 'OTROS';
    const clave = normalizarTexto_(entidad);
    nombreEntidad[clave] = nombreEntidad[clave] || entidad;
    distribucionEntidades[clave] = (distribucionEntidades[clave] || 0) + 1;
  });

  const ansPorcentaje = totalMes > 0 ? Math.round((completadosMes / totalMes) * 100) + '%' : '100%';

  const entidadesSorted = Object.keys(distribucionEntidades).map(function (k) {
    return { name: nombreEntidad[k], value: distribucionEntidades[k] };
  }).sort(function (a, b) { return b.value - a.value; });

  const topEntidades = entidadesSorted.slice(0, 3);
  const restoCount = entidadesSorted.slice(3).reduce(function (acc, curr) { return acc + curr.value; }, 0);
  if (restoCount > 0) topEntidades.push({ name: 'OTROS', value: restoCount });

  const total = data.length;
  return {
    kpis: { mes: totalMes, ans: ansPorcentaje, criticos: criticos, observados: observadosPendientes },
    anual: volumenAnual,
    entidades: topEntidades.map(function (e) {
      return { name: e.name, count: e.value, percentage: total > 0 ? Math.round((e.value / total) * 100) : 0 };
    })
  };
}

function calcularAvance_(estadoProceso, situacion) {
  const ep = estadoProceso.toUpperCase();
  const sit = situacion.toUpperCase();
  if (ep.includes('LEVANTADO') || sit.includes('COMPLETO')) return 100;
  if (sit.includes('PARCIAL')) return 70;
  if (sit.includes('RETENCION') || sit.includes('RETENCIÓN')) return 45;
  return 20;
}

//####################################################################################################
//  8. CONSULTA DE EMBARGO
//####################################################################################################

function listarHistoricos() {
  validarModulo_('embargo');
  return listarHistoricos_();
}

function listarHistoricos_() {
  const c = cfg_();
  if (!c.HISTORICOS_FOLDER_ID) return [];
  const folder = DriveApp.getFolderById(c.HISTORICOS_FOLDER_ID);
  const archivos = folder.getFiles();

  const resultado = [];
  while (archivos.hasNext()) {
    const f = archivos.next();
    if (MIME_TIPOS_HISTORICO_.indexOf(f.getMimeType()) === -1) continue;

    const nombre = f.getName();
    if (!normalizarTexto_(nombre).includes('historico')) continue;

    const match = nombre.match(/([A-Za-zÀ-ÿ]{3,4})-(\d{4})/);
    if (!match) continue;

    const mesKey = normalizarTexto_(match[1]).toUpperCase().slice(0, 3);
    const anio = match[2];
    const mesInfo = MESES_HISTORICO_[mesKey];
    if (!mesInfo) continue;

    resultado.push({ id: f.getId(), nombre: nombre, label: mesInfo.label + ' ' + anio, orden: Number(anio) * 100 + mesInfo.orden });
  }

  resultado.sort(function (a, b) { return b.orden - a.orden; });
  return resultado;
}

// Convierte (una sola vez) el .xlsx a Google Sheets y guarda la copia en la carpeta privada
// _sistema. Si el original cambia, la copia anterior se manda a la papelera.
function obtenerHistoricoConvertido_(fileId) {
  const original = DriveApp.getFileById(fileId);
  if (original.getMimeType() === MimeType.GOOGLE_SHEETS) return SpreadsheetApp.openById(fileId);

  const ultimaModificacion = original.getLastUpdated().getTime();
  const props = PropertiesService.getScriptProperties();
  const cacheKey = 'HIST_CACHE_' + fileId;

  const leerCache = function () {
    const raw = props.getProperty(cacheKey);
    return raw ? JSON.parse(raw) : null;
  };
  const abrirSiVigente = function (cache) {
    if (!cache || cache.ultimaModificacion !== ultimaModificacion) return null;
    try { return SpreadsheetApp.openById(cache.sheetId); } catch (e) { return null; }
  };

  const vigente = abrirSiVigente(leerCache());
  if (vigente) return vigente;

  // Evita que dos consultas simultáneas conviertan el mismo archivo dos veces
  const lock = LockService.getScriptLock();
  lock.waitLock(60000);
  try {
    const cache = leerCache();
    const otraVez = abrirSiVigente(cache);
    if (otraVez) return otraVez;

    if (cache && cache.sheetId) {
      try { DriveApp.getFileById(cache.sheetId).setTrashed(true); } catch (e) { /* ya no existe */ }
    }

    const nuevoArchivo = Drive.Files.insert(
      { title: 'CACHE - ' + original.getName(), mimeType: MimeType.GOOGLE_SHEETS, parents: [{ id: ids_().CARPETA_CACHE }] },
      original.getBlob(),
      { convert: true }
    );
    props.setProperty(cacheKey, JSON.stringify({ sheetId: nuevoArchivo.id, ultimaModificacion: ultimaModificacion }));
    return SpreadsheetApp.openById(nuevoArchivo.id);
  } finally {
    lock.releaseLock();
  }
}

function parseDatosJson_(raw) {
  if (!raw) return {};
  try {
    return JSON.parse(String(raw));
  } catch (e) {
    return {};
  }
}

// LEVANTADO / VIGENTE / RECIBIDO (acuerdo del 02/11/2026). null = no se muestra.
function calcularEstadoEmbargo_(estadoRaw, clasificacionRaw) {
  const estado = normalizarTexto_(estadoRaw);
  if (!estado) return null;
  if (estado.includes('rechaz') || estado.includes('duplicad') || estado.includes('anulad')) return null;
  if (estado === 'atendido') {
    return normalizarTexto_(clasificacionRaw) === 'levantamiento' ? 'LEVANTADO' : 'VIGENTE';
  }
  return 'RECIBIDO';
}

function fechaIsoLima_(valor) {
  if (!valor) return '';
  if (valor instanceof Date) return Utilities.formatDate(valor, ZONA_, 'yyyy-MM-dd');

  const texto = String(valor).trim();
  const dmy = texto.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) return dmy[3] + '-' + ('0' + dmy[2]).slice(-2) + '-' + ('0' + dmy[1]).slice(-2);

  if (/^\d{4}-\d{2}-\d{2}/.test(texto)) {
    const fecha = new Date(texto);
    if (!isNaN(fecha.getTime()) && texto.length > 10) return Utilities.formatDate(fecha, ZONA_, 'yyyy-MM-dd');
    return texto.slice(0, 10);
  }
  return '';
}

// El OS cifra los datos sensibles (nombre, DOI, código de cliente, cuentas y montos del robot)
// con el prefijo «AES1:». El portal no tiene la clave: esos valores se ocultan y NUNCA se
// interpretan (antes "AES1:QrK9..." se convertía en un número inventado).
const PREFIJO_CIFRADO_ = 'AES1:';

function esProtegido_(valor) {
  return typeof valor === 'string' && valor.trim().indexOf(PREFIJO_CIFRADO_) === 0;
}

// Texto para mostrar: vacío si viene cifrado.
function textoVisible_(valor) {
  if (valor === null || valor === undefined || esProtegido_(valor)) return '';
  return String(valor);
}

// Nombre legible de la clasificación del OS (EMBARGO → Embargo, etc.).
const ETIQUETAS_CLASIFICACION_ = {
  'embargo': 'Embargo',
  'variacion': 'Variación',
  'levantamiento': 'Levantamiento',
  'requerimientos de fondo': 'Requerimiento de fondos',
  'requerimiento de fondos': 'Requerimiento de fondos',
  'retencion': 'Retención'
};

function etiquetaClasificacion_(valor) {
  const texto = textoVisible_(valor).trim();
  if (!texto) return '';
  const clave = normalizarTexto_(texto);
  if (ETIQUETAS_CLASIFICACION_[clave]) return ETIQUETAS_CLASIFICACION_[clave];
  return texto.charAt(0).toUpperCase() + texto.slice(1).toLowerCase();
}

function aNumeroONull_(valor) {
  if (valor === '' || valor === null || valor === undefined || esProtegido_(valor)) return null;
  if (typeof valor === 'number') return isNaN(valor) ? null : valor;
  const n = Number(String(valor).replace(/[^\d.\-]/g, ''));
  return isNaN(n) ? null : n;
}

function formatearFechaLibre_(valor) {
  if (!valor) return '';
  if (valor instanceof Date) return Utilities.formatDate(valor, ZONA_, 'dd/MM/yyyy');
  const soloFecha = String(valor).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (soloFecha) return soloFecha[3] + '/' + soloFecha[2] + '/' + soloFecha[1];
  const fecha = new Date(valor);
  if (/^\d{4}-\d{2}-\d{2}/.test(String(valor)) && !isNaN(fecha.getTime())) {
    return Utilities.formatDate(fecha, ZONA_, 'dd/MM/yyyy');
  }
  return String(valor);
}

function primerValor_(obj, claves) {
  for (let i = 0; i < claves.length; i++) {
    const v = obj[claves[i]];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return '';
}

// Nombres posibles del campo «cuenta» que agregó el equipo del OS.
// PENDIENTE: confirmar con el equipo del OS el nombre exacto y dejarlo primero en la lista.
const CLAVES_CUENTA_ = ['cuenta', 'nro_cuenta', 'numero_cuenta', 'cuenta_cargo', 'cuenta_cargada',
  'cuenta_afectada', 'cuenta_origen', 'cuentas', 'account'];
const CLAVES_CARGOS_POR_CUENTA_ = ['evidencia_cargos_por_cuenta', 'evidencia_cargos_cuenta', 'cargos_por_cuenta',
  'cargos_registrados_por_cuenta', 'evidencia_cuentas', 'cargos_cuentas'];

function textoCuenta_(valor) {
  if (Array.isArray(valor)) return valor.map(textoCuenta_).filter(String).join(' / ');
  if (valor && typeof valor === 'object') return String(primerValor_(valor, CLAVES_CUENTA_) || '');
  return String(valor || '');
}

// Normaliza abonos, cheques y cargas a { tipo, numero, cuenta, fecha, fechaIso, importe, moneda, consignacion }.
// La «nota» del operativo NO se incluye a propósito: es interna.
function normalizarMovimientos_(raw) {
  let lista = raw;
  if (lista === '' || lista === null || lista === undefined) return [];
  if (typeof lista === 'string') {
    try { lista = JSON.parse(lista); } catch (e) { lista = [lista]; }
  }
  if (!Array.isArray(lista)) lista = [lista];

  return lista
    .filter(function (m) { return m !== '' && m !== null && m !== undefined; })
    .map(function (m) {
      if (typeof m !== 'object') {
        return { tipo: '', numero: String(m), cuenta: '', fecha: '', fechaIso: '', importe: null, moneda: '', consignacion: '' };
      }
      const fechaRaw = primerValor_(m, ['fecha', 'fecha_entrega', 'fecha_operacion', 'ts']);
      return {
        tipo: String(primerValor_(m, ['tipo', 'tipo_movimiento', 'type', 'concepto'])),
        numero: String(primerValor_(m, ['numero', 'nro', 'numero_operacion', 'operacion', 'nro_cheque', 'cheque'])),
        cuenta: textoCuenta_(primerValor_(m, CLAVES_CUENTA_)),
        fecha: formatearFechaLibre_(fechaRaw),
        fechaIso: fechaIsoLima_(fechaRaw),
        importe: aNumeroONull_(primerValor_(m, ['importe', 'monto', 'amount', 'importe_cargado'])),
        moneda: String(primerValor_(m, ['moneda', 'divisa'])),
        consignacion: String(primerValor_(m, ['numero_consignacion', 'nro_consignacion', 'consignacion', 'numero_certificado', 'nro_certificado', 'certificado_deposito']))
      };
    });
}

// Cargos (débitos) efectuados al cliente, con la CUENTA afectada (acuerdo del 21/12/2026):
//  • Cargo inicial: declarado en la Ejecución (fecha = evidencia_declarado_ts). Si el OS registra
//    los cargos por cuenta, sale una fila por cada cuenta.
//  • Cargas posteriores: movimientos_posteriores.
function construirCargos_(datos, cargasPosteriores) {
  const cargos = [];

  const tipoAccion = normalizarTexto_(datos.evidencia_tipo_accion);
  const importeCargado = aNumeroONull_(datos.evidencia_importe_cargar_real);
  const importeProtegido = esProtegido_(datos.evidencia_importe_cargar_real);
  const porCuenta = normalizarMovimientos_(primerValor_(datos, CLAVES_CARGOS_POR_CUENTA_))
    .filter(function (m) { return m.cuenta || m.importe !== null; });
  const huboCargo = porCuenta.length > 0 || (importeCargado !== null && importeCargado > 0) ||
    (tipoAccion.indexOf('carga') === 0 && importeCargado === null);

  if (huboCargo && datos.evidencia_declarado_ts) {
    const base = {
      tipo: 'Cargo inicial',
      numero: '',
      fecha: formatearFechaLibre_(datos.evidencia_declarado_ts),
      fechaIso: fechaIsoLima_(datos.evidencia_declarado_ts),
      moneda: String(datos.moneda || ''),
      consignacion: ''
    };
    if (porCuenta.length > 0) {
      porCuenta.forEach(function (m) {
        cargos.push(Object.assign({}, base, {
          numero: m.numero, cuenta: m.cuenta, importe: m.importe, moneda: m.moneda || base.moneda,
          fecha: m.fecha || base.fecha, fechaIso: m.fechaIso || base.fechaIso
        }));
      });
    } else {
      cargos.push(Object.assign({}, base, {
        cuenta: textoVisible_(textoCuenta_(primerValor_(datos, ['evidencia_cuenta', 'evidencia_cuentas', 'cuenta_cargo', 'cuentas_cargadas', 'robot_cuenta']))),
        importe: importeCargado !== null ? importeCargado : aNumeroONull_(datos.robot_monto_cargar),
        importeProtegido: importeCargado === null && (importeProtegido || esProtegido_(datos.robot_monto_cargar))
      }));
    }
  }

  cargasPosteriores.forEach(function (m) {
    cargos.push(Object.assign({}, m, { tipo: m.tipo || 'Carga posterior' }));
  });

  return cargos;
}

function construirDetalleExpediente_(r, idx, datos) {
  const esCheque = function (m) { return normalizarTexto_(m.tipo).includes('cheque'); };
  const conTipo = function (tipo) { return function (m) { return Object.assign({}, m, { tipo: tipo }); }; };
  const evidencia = normalizarMovimientos_(datos.evidencia_movimientos);
  const posteriores = normalizarMovimientos_(datos.movimientos_posteriores);

  const cheques = normalizarMovimientos_(datos.evidencia_cheque)
    .concat(evidencia.filter(esCheque), posteriores.filter(esCheque));
  const abonos = evidencia.filter(function (m) { return !esCheque(m); });
  const cargos = construirCargos_(datos, posteriores.filter(function (m) { return !esCheque(m); }));

  const operacionesAutoridad = abonos.map(conTipo('Abono')).concat(cheques.map(conTipo('Cheque')))
    .sort(function (a, b) {
      if (!a.fechaIso || !b.fechaIso) return a.fechaIso ? -1 : (b.fechaIso ? 1 : 0);
      return a.fechaIso < b.fechaIso ? -1 : (a.fechaIso > b.fechaIso ? 1 : 0);
    });

  let archivoSunat = '';
  const eventos = (parseDatosJson_(r[idx['timeline_json']]).events) || [];
  eventos.forEach(function (e) {
    if (e && e.type === 'SUNAT_TXT_GENERADO') archivoSunat = String(e.nota || '').replace(/^Incluido en\s*/i, '');
  });

  return {
    moneda: String(datos.moneda || ''),
    codigoCliente: textoVisible_(datos.robot_cc),
    codigoClienteProtegido: esProtegido_(datos.robot_cc),
    tipoResolucion: etiquetaClasificacion_(r[idx['clasificacion']]),
    clasificacionEntidad: String(datos.clasificacion_entidad || ''),
    fechaIngreso: formatearFechaLibre_(r[idx['ts_create']]),
    fechaAtencion: formatearFechaLibre_(r[idx['ts_atendido']]),
    abonoSunat: normalizarTexto_(datos.sunat_declarado) === 'si',
    abonoSunatFecha: formatearFechaLibre_(datos.sunat_declarado_ts),
    abonoSunatArchivo: archivoSunat,
    montoEmbargo: aNumeroONull_(datos.importe),
    cargos: cargos,
    // El importe cargado viene cifrado y no hay tipo de acción: no se puede saber si hubo cargo
    cargosProtegidos: cargos.length === 0 && esProtegido_(datos.evidencia_importe_cargar_real),
    operacionesAutoridad: operacionesAutoridad
  };
}

function buscarEnHojaHistorico_(ss, filtros, nombreHoja) {
  const hoja = nombreHoja || cfg_().PESTANA_HISTORICO || 'Solicitudes';
  const sh = ss.getSheetByName(hoja);
  if (!sh) throw new Error('El archivo "' + ss.getName() + '" no tiene la hoja "' + hoja + '".');

  const data = sh.getDataRange().getValues();
  if (data.length < 2) return [];
  const idx = indicePorEncabezado_(data[0]);

  const filtroTermino = String((filtros && filtros.nb) || '').toLowerCase().trim();
  const filtroTipoDoc = String((filtros && filtros.tipoDoc) || '').toLowerCase().trim();
  const filtroNroDoc = String((filtros && filtros.nroDoc) || '').toLowerCase().trim();
  const filtroFechaCargo = String((filtros && filtros.fechaCargo) || '').trim();

  const resultados = [];

  for (let i = 1; i < data.length; i++) {
    const r = data[i];

    const nbRaw = r[idx['nb']];
    const nb = typeof nbRaw === 'number' ? nbRaw.toFixed(0) : String(nbRaw || '');
    const expediente = String(r[idx['expediente']] || '');
    const resolucion = String(r[idx['resolucion']] || '');
    const estadoRaw = String(r[idx['estado']] || '');
    const clasificacionRaw = String(r[idx['clasificacion']] || '');

    const estado = calcularEstadoEmbargo_(estadoRaw, clasificacionRaw);
    if (!estado) continue;

    const datos = parseDatosJson_(r[idx['datos_json']]);
    const tipoDoi = String(datos.tipo_doi || datos.tipo_documento || '');

    // Si la columna doi viene vacía se usa lo que la gema dejó en datos_json
    const doiRaw = r[idx['doi']];
    const doiCrudo = (typeof doiRaw === 'number') ? doiRaw.toFixed(0)
      : String(doiRaw || primerValor_(datos, ['doi', 'numero_documento', 'nro_documento', 'nro_doc']) || '');
    const doiProtegido = esProtegido_(doiCrudo);
    let doi = doiProtegido ? '' : doiCrudo;
    if (normalizarTexto_(tipoDoi) === 'dni' && /^\d+$/.test(doi) && doi.length > 0 && doi.length < 8) {
      doi = doi.padStart(8, '0');
    }

    const cumpleBusqueda = !filtroTermino ||
      nb.toLowerCase().includes(filtroTermino) ||
      expediente.toLowerCase().includes(filtroTermino) ||
      resolucion.toLowerCase().includes(filtroTermino);
    // Con el DOI cifrado no se puede comparar: ese caso solo aparece buscando por NB o expediente
    const cumpleNroDoc = !filtroNroDoc || doi.toLowerCase().includes(filtroNroDoc);

    if (!cumpleBusqueda || !cumpleNroDoc) continue;
    if (filtroTipoDoc && !tipoDoi.toLowerCase().includes(filtroTipoDoc)) continue;

    const detalle = construirDetalleExpediente_(r, idx, datos);
    if (filtroFechaCargo && !detalle.cargos.some(function (c) { return c.fechaIso === filtroFechaCargo; })) continue;

    resultados.push({
      nb: nb,
      expediente: expediente,
      resolucion: resolucion,
      tipoResolucion: etiquetaClasificacion_(clasificacionRaw),
      entidad: normalizarEntidad_(textoVisible_(datos.entidad)),
      nombreCliente: textoVisible_(datos.nombre_cliente),
      nombreProtegido: esProtegido_(datos.nombre_cliente),
      tipoDoi: textoVisible_(tipoDoi),
      doi: doi,
      doiProtegido: doiProtegido,
      importe: aNumeroONull_(datos.importe),
      moneda: textoVisible_(datos.moneda),
      estado: estado,
      detalle: detalle
    });
  }

  return resultados;
}

// Consulta de Embargo: 1) Sheet en vivo del OS, 2) históricos del más reciente al más antiguo.
function buscarHistorico(filtros) {
  validarModulo_('embargo');
  return buscarHistorico_(filtros);
}

function buscarHistorico_(filtros) {
  const c = cfg_();
  const resultados = [];
  const nbsVistos = {};
  const agregar = function (filas) {
    filas.forEach(function (f) {
      const clave = f.nb || (f.expediente + '|' + f.resolucion);
      if (nbsVistos[clave]) return;
      nbsVistos[clave] = true;
      resultados.push(f);
    });
  };

  try {
    const ssEnVivo = abrirSheetPorId_(c.SHEET_OS_EN_CURSO_ID, 'Sheet en vivo del OS');
    agregar(buscarEnHojaHistorico_(ssEnVivo, filtros, c.PESTANA_OS_EN_CURSO));
  } catch (e) {
    console.warn('No se pudo leer el Sheet en vivo del OS: ' + e.message);
  }

  const historicos = listarHistoricos_();
  for (let i = 0; i < historicos.length && resultados.length < CONFIG_MAX_RESULTADOS_CONSULTA; i++) {
    try {
      agregar(buscarEnHojaHistorico_(obtenerHistoricoConvertido_(historicos[i].id), filtros));
    } catch (e) {
      console.warn('Histórico omitido (' + historicos[i].nombre + '): ' + e.message);
    }
  }

  return resultados.slice(0, CONFIG_MAX_RESULTADOS_CONSULTA);
}

// El logo oficial (LOGO_URL, archivo de Drive) incrustado en el PDF; si no se puede, se usa el texto «BBVA».
function logoComoDataUri_() {
  const url = String(cfg_().LOGO_URL || '');
  if (!/drive\.google|docs\.google/i.test(url)) return '';
  const id = extraerIdDrive_(url);
  if (!id) return '';
  try {
    const blob = DriveApp.getFileById(id).getBlob();
    return 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  } catch (e) {
    return '';
  }
}

function simboloMoneda_(moneda) {
  const m = String(moneda || '').toUpperCase();
  if (m === 'USD') return 'US$';
  if (m === 'PEN' || m === '') return 'S/.';
  return m;
}

/**
 * PDF imprimible («Consulta Sistema de Embargos»). Puede compartirse con el cliente, por eso
 * incluye el Monto del Embargo (acuerdo del 21/12/2026) pero NO cargos, abonos, cheques ni la
 * Situación (fechas de ingreso/atención). El expediente se vuelve a buscar en el servidor.
 */
function generarImprimibleExpediente(nb) {
  validarModulo_('embargo');

  const nbBuscado = String(nb || '').trim();
  if (!nbBuscado) throw new Error('No se indicó el NB del expediente.');

  const caso = buscarHistorico_({ nb: nbBuscado }).filter(function (r) { return r.nb === nbBuscado; })[0];
  if (!caso) throw new Error('No se encontró el expediente con NB ' + nbBuscado + '.');

  const d = caso.detalle;
  const fechaImpresion = Utilities.formatDate(new Date(), ZONA_, 'dd/MM/yyyy');
  const logoPdf = logoComoDataUri_();
  const documento = [caso.tipoDoi, caso.doi].filter(String).join(' - ');
  const monto = d.montoEmbargo === null ? '—'
    : Number(d.montoEmbargo).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // Los datos cifrados en el OS salen como «—»: nunca se imprime el texto «AES1:...»
  const fila = function (etiqueta, valor) {
    return '<tr><td class="lbl">' + etiqueta + '</td><td>' + (escaparHtml_(textoVisible_(valor)) || '—') + '</td></tr>';
  };

  const html =
    '<html><head><meta charset="UTF-8"><style>' +
    // Colores del Manual de Marca BBVA 2026: texto Midnight, títulos y líneas Electric Blue (sin negro puro)
    'body{font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#070E46;margin:24px 32px;}' +
    '.logo{font-family:Georgia,serif;font-size:30px;font-weight:bold;color:#001391;margin:0 0 18px 0;}' +
    '.titulo{width:100%;margin-bottom:14px;}' +
    '.titulo td{font-size:15px;color:#001391;}' +
    'table.box{width:100%;border:1px solid #CAD1D8;border-collapse:collapse;margin-bottom:16px;}' +
    'table.box td{padding:6px 10px;vertical-align:top;}' +
    '.head td{font-weight:bold;background:#F7F8F8;}' +
    '.seccion{font-weight:bold;font-size:13px;color:#001391;border-bottom:1px solid #001391;padding-left:16px !important;}' +
    '.lbl{font-weight:bold;width:210px;padding-left:16px !important;}' +
    '.num{text-align:right;}' +
    '</style></head><body>' +
    (logoPdf ? '<img src="' + logoPdf + '" style="height:28px;margin:0 0 18px 0;">' : '<p class="logo">BBVA</p>') +
    '<table class="titulo"><tr>' +
    '<td><b>Consulta Sistema de Embargos</b></td>' +
    '<td style="text-align:right;font-size:12px;">Fecha de Impresión: ' + fechaImpresion + '</td>' +
    '</tr></table>' +

    '<table class="box">' +
    '<tr class="head"><td>Expediente Nro.</td><td>Resolución Nro.</td><td>Nro. Banco</td></tr>' +
    '<tr><td>' + (escaparHtml_(caso.expediente) || '—') + '</td><td>' + (escaparHtml_(caso.resolucion) || '—') + '</td><td>' + escaparHtml_(caso.nb) + '</td></tr>' +
    '</table>' +

    '<table class="box">' +
    '<tr><td colspan="2" class="seccion">Datos del Cliente</td></tr>' +
    fila('Apellido/Nombre o Razón Social del Cliente:', caso.nombreCliente) +
    fila('Documento:', documento) +
    fila('Código de Cliente:', d.codigoCliente) +
    fila('Tipo Resolución:', d.tipoResolucion) +
    '</table>' +

    '<table class="box">' +
    '<tr><td colspan="2" class="seccion">Datos de la Entidad Demandante</td></tr>' +
    fila('Entidad Demandante:', caso.entidad) +
    fila('Tipo de Entidad:', d.clasificacionEntidad) +
    '</table>' +

    '<table class="box">' +
    '<tr><td colspan="3" class="seccion">Conceptos</td></tr>' +
    '<tr class="head"><td class="lbl">Concepto</td><td>Moneda</td><td class="num">Monto</td></tr>' +
    '<tr><td class="lbl" style="font-weight:normal;">Monto del Embargo</td><td>' + escaparHtml_(simboloMoneda_(d.moneda)) +
    '</td><td class="num">' + escaparHtml_(monto) + '</td></tr>' +
    '</table>' +
    '</body></html>';

  const nombreArchivo = 'Expediente ' + (caso.expediente || caso.nb).replace(/[\\/:*?"<>|]/g, '-') + '.pdf';
  const pdf = Utilities.newBlob(html, MimeType.HTML, 'expediente.html').getAs(MimeType.PDF).setName(nombreArchivo);

  return { nombre: nombreArchivo, base64: Utilities.base64Encode(pdf.getBytes()) };
}

//####################################################################################################
//  9. SOLICITUDES Y RECLAMOS
//####################################################################################################

// Cada usuario ve SOLO lo que él mismo registró. Las CAF solo se buscan si tiene el módulo CAF.
function buscarSolicitudes(filtros) {
  const usuario = validarModulo_('solicitudes');
  filtros = filtros || {};
  const ids = ids_();

  const ss = SpreadsheetApp.openById(ids.ID_SOLICITUDES);
  const hojas = [
    ss.getSheetByName(PESTANAS_.SOLICITUDES),
    ss.getSheetByName(PESTANAS_.CTS),
    ss.getSheetByName(PESTANAS_.TOMA_DICHO)
  ];

  if (usuario.modulos.caf) {
    try {
      hojas.push(SpreadsheetApp.openById(ids.ID_CAF).getSheetByName(PESTANAS_.CAF));
    } catch (e) {
      console.warn('No se pudo leer el Sheet de CAF: ' + e.message);
    }
  }

  let filas = [];
  hojas.forEach(function (sh) {
    if (sh) filas = filas.concat(filtrarSolicitudesDeHoja_(sh, filtros, usuario.correo));
  });

  filas.sort(function (a, b) { return b.orden - a.orden; });

  return filas.slice(0, CONFIG_MAX_RESULTADOS_CONSULTA).map(function (f) {
    delete f.orden;
    return f;
  });
}

function filtrarSolicitudesDeHoja_(sh, filtros, correo) {
  const correoUsuario = normalizarTexto_(correo);
  const data = sh.getDataRange().getValues();
  if (data.length < 2) return [];
  const idx = indicePorEncabezado_(data.shift());

  const fTipo = String(filtros.tipoSolicitud || '').trim().toLowerCase();
  const fCod = String(filtros.codCliente || '').trim().toLowerCase();
  const fTipoDoc = String(filtros.tipoDoc || '').trim().toLowerCase();
  const fNroDoc = String(filtros.nroDoc || '').trim().toLowerCase();

  return data
    .filter(function (r) {
      if (normalizarTexto_(r[idx['Dirección de correo electrónico']]) !== correoUsuario) return false;
      const tipoSolicitud = String(r[idx['Tipo de Solicitud']] || '').trim().toLowerCase();
      const codCliente = String(r[idx['Código central']] || '').trim().toLowerCase();
      const tipoDoc = String(r[idx['Tipo de Documento']] || '').trim().toLowerCase();
      const nroDoc = String(r[idx['Número de Documento']] || '').trim().toLowerCase();
      return (!fTipo || tipoSolicitud === fTipo) && (!fCod || codCliente === fCod) &&
        (!fTipoDoc || tipoDoc === fTipoDoc) && (!fNroDoc || nroDoc === fNroDoc);
    })
    .map(function (r) {
      const marca = r[idx['Marca temporal']];
      return {
        orden: marca instanceof Date ? marca.getTime() : 0,
        fechaSolicitud: formatDate_(marca),
        solicitante: r[idx['Dirección de correo electrónico']] || '',
        codigoCentral: r[idx['Código central']] || '',
        tipoDoc: r[idx['Tipo de Documento']] || '',
        nroDoc: r[idx['Número de Documento']] || '',
        titular: r[idx['Nombres y Apellidos / Razón Social']] || '',
        tipoSolicitud: r[idx['Tipo de Solicitud']] || '',
        estado: r[idx['Estado']] || '',
        comentarios: r[idx['Comentarios']] || '',
        fechaRespuesta: formatDate_(r[idx['Fecha de respuesta']])
      };
    });
}

// Registro de Solicitudes. Ruteo según «Tipo de Solicitud»:
//   • Solicitudes CAF → SOLO al Sheet privado de CAF (requiere módulo CAF).
//   • CTS / Toma de dicho → su pestaña en el Sheet de Solicitudes.
//   • Resto → pestaña SOLICITUDES.
// Las alertas salen a los correos configurados en ADMINISTRACIÓN > Alertas para ese tipo.
function guardarSolicitudBackend(datos, archivos) {
  const usuario = validarModulo_('solicitudes');
  datos = datos || {};
  const ids = ids_();

  const limpio = function (v) { return String(v || '').trim(); };
  const tipoSolicitud = limpio(datos.tipoSolicitud);

  if (CONFIG_OPCIONES_TIPO_SOLICITUD.indexOf(tipoSolicitud) === -1) throw new Error('Selecciona un Tipo de Solicitud válido.');
  const esCaf = tipoSolicitud === CONFIG_TIPO_CAF;
  if (esCaf && !usuario.modulos.caf) throw new Error('No tienes permiso para registrar Solicitudes CAF.');

  const obligatorios = {
    'Nombres y Apellidos del Ejecutivo / Asesor': datos.ejecutivo,
    'Área / Banca': datos.areaBanca,
    'División': datos.division,
    '¿Quién solicita la operativa?': datos.quienSolicita,
    'Código central': datos.codigoCentral,
    'Tipo de Documento': datos.tipoDocumento,
    'Número de Documento': datos.numeroDocumento,
    'Nombres y Apellidos / Razón Social': datos.titular
  };
  Object.keys(obligatorios).forEach(function (campo) {
    if (!limpio(obligatorios[campo])) throw new Error('El campo «' + campo + '» es obligatorio.');
  });

  validarOpcion_('Área / Banca', limpio(datos.areaBanca), CONFIG_OPCIONES_AREA_BANCA);
  validarOpcion_('División', limpio(datos.division), CONFIG_OPCIONES_DIVISION);
  validarOpcion_('¿Quién solicita la operativa?', limpio(datos.quienSolicita), CONFIG_OPCIONES_QUIEN_SOLICITA);
  validarOpcion_('Tipo de Documento', limpio(datos.tipoDocumento), CONFIG_OPCIONES_TIPO_DOCUMENTO);

  let division = limpio(datos.division);
  if (division === CONFIG_OPCION_OTROS) {
    if (!limpio(datos.divisionOtro)) throw new Error('Indica cuál es tu área o división.');
    division = CONFIG_OPCION_OTROS + ': ' + limpio(datos.divisionOtro);
  }

  const reglas = reglasDeTipoSolicitud_(tipoSolicitud);
  const numeroCuenta = reglas.cuenta === 'oculto' ? '' : limpio(datos.numeroCuenta);
  const tipoMotivo = reglas.motivo === 'oculto' ? '' : limpio(datos.tipoMotivo);
  if (reglas.sustento === 'oculto') archivos = [];
  archivos = archivos || [];

  if (reglas.cuenta === 'obligatorio' && !numeroCuenta) throw new Error('El campo «Número de Cuenta Bancaria» es obligatorio para este tipo de solicitud.');
  if (reglas.motivo === 'obligatorio' && !tipoMotivo) throw new Error('El campo «Tipo de motivo» es obligatorio para este tipo de solicitud.');
  if (reglas.sustento === 'obligatorio' && archivos.length === 0) throw new Error('Debes adjuntar el sustento para este tipo de solicitud.');
  if (tipoMotivo) validarOpcion_('Tipo de motivo', tipoMotivo, CONFIG_OPCIONES_TIPO_MOTIVO);
  validarArchivos_(archivos);

  const esCts = tipoSolicitud === CONFIG_TIPO_CTS;
  const esTomaDicho = tipoSolicitud === CONFIG_TIPO_TOMA_DICHO;

  let ss, hoja, carpetaSustentos;
  if (esCaf) {
    ss = SpreadsheetApp.openById(ids.ID_CAF);
    hoja = obtenerOCrearPestana_(ss, PESTANAS_.CAF);
    carpetaSustentos = DriveApp.getFolderById(ids.CARPETA_CAF_SUSTENTOS);
  } else {
    ss = SpreadsheetApp.openById(ids.ID_SOLICITUDES);
    hoja = obtenerOCrearPestana_(ss, esCts ? PESTANAS_.CTS : (esTomaDicho ? PESTANAS_.TOMA_DICHO : PESTANAS_.SOLICITUDES));
    carpetaSustentos = obtenerOCrearCarpeta_(DriveApp.getFolderById(ids.CARPETA_SOLICITUDES), tipoSolicitud);
  }

  // Código: SOL_<TIPO>_<NroDoc>_<aaaammdd-hhmmss>_<id4>  (CAF_… para las CAF)
  const ahora = new Date();
  const codigo = esCaf
    ? codigoArchivo_('CAF', [limpio(datos.numeroDocumento)], ahora)
    : codigoArchivo_('SOL', [abreviarTipo_(tipoSolicitud), limpio(datos.numeroDocumento)], ahora);
  const enlaces = subirArchivos_(archivos, carpetaSustentos, codigo);

  const fila = {
    'Marca temporal': ahora,
    'Dirección de correo electrónico': usuario.correo,
    'Nombres y Apellidos del Ejecutivo / Asesor': limpio(datos.ejecutivo),
    'Área / Banca': limpio(datos.areaBanca),
    'División': division,
    '¿Quién solicita la operativa?': limpio(datos.quienSolicita),
    'Código central': limpio(datos.codigoCentral),
    'Tipo de Documento': limpio(datos.tipoDocumento),
    'Número de Documento': limpio(datos.numeroDocumento),
    'Nombres y Apellidos / Razón Social': limpio(datos.titular),
    'Tipo de Solicitud': tipoSolicitud,
    'Número de Cuenta Bancaria': numeroCuenta,
    'Tipo de motivo': tipoMotivo,
    'Adjuntar sustentos': enlaces.join(', '),
    'Estado': '',
    'Comentarios': '',
    'Enviar correo': '',
    'Fecha de respuesta': '',
    'Tiempo de respuesta': '',
    'Llave': '',
    'Código de solicitud': codigo
  };
  escribirFilaPorEncabezado_(hoja, fila);

  enviarAlertaSolicitud_(tipoSolicitud, division, fila, ss.getUrl() + '#gid=' + hoja.getSheetId());

  return { status: 'OK', codigo: codigo };
}

function reglasDeTipoSolicitud_(tipoSolicitud) {
  return Object.assign({}, CONFIG_REGLAS_POR_DEFECTO, CONFIG_REGLAS_POR_TIPO_SOLICITUD[tipoSolicitud] || {});
}

function validarOpcion_(campo, valor, opciones) {
  if (opciones.length > 0 && opciones.indexOf(valor) === -1) {
    throw new Error('Selecciona una opción válida en «' + campo + '».');
  }
}

// Correo de alerta. Asunto: «CTS/ [Nombre/razón social] [DOI]». Si falla, la solicitud igual queda.
function enviarAlertaSolicitud_(tipoSolicitud, division, fila, urlHoja) {
  const para = destinatariosAlerta_(tipoSolicitud, division);
  const prefijo = CONFIG_PREFIJO_ALERTA[tipoSolicitud] || tipoSolicitud;
  if (para.length === 0) {
    console.log('Alerta «' + prefijo + '» no enviada: no hay correos configurados en ADMINISTRACIÓN > Alertas.');
    return;
  }

  const asunto = prefijo + '/ ' + fila['Nombres y Apellidos / Razón Social'] + ' ' + fila['Número de Documento'];
  const campos = [
    'Código de solicitud', 'Tipo de Solicitud', 'Dirección de correo electrónico', 'Nombres y Apellidos del Ejecutivo / Asesor',
    'Área / Banca', 'División', '¿Quién solicita la operativa?', 'Código central', 'Tipo de Documento',
    'Número de Documento', 'Nombres y Apellidos / Razón Social', 'Número de Cuenta Bancaria', 'Tipo de motivo'
  ];
  let filasHtml = '<tr><td><b>Fecha de registro</b></td><td>' +
    Utilities.formatDate(fila['Marca temporal'], ZONA_, 'dd/MM/yyyy HH:mm') + '</td></tr>';
  campos.forEach(function (c) {
    filasHtml += '<tr><td><b>' + escaparHtml_(c) + '</b></td><td>' + escaparHtml_(fila[c]) + '</td></tr>';
  });
  filasHtml += '<tr><td><b>Sustentos</b></td><td>' + enlacesHtml_(fila['Adjuntar sustentos']) + '</td></tr>';

  const html =
    '<div style="font-family:Arial,sans-serif;font-size:13px;color:#070E46;">' +
    '<p>Se registró una nueva solicitud <b>' + escaparHtml_(prefijo) + '</b> en el Portal Único de Retenciones.</p>' +
    '<table cellpadding="6" style="border-collapse:collapse;border:1px solid #CAD1D8;">' + filasHtml + '</table>' +
    '<p><a href="' + escaparHtml_(urlHoja) + '">Abrir la hoja de solicitudes</a></p>' +
    '<p style="color:#46536D;font-size:11px;">Alerta automática del Portal Único de Retenciones Judiciales.</p>' +
    '</div>';

  try {
    MailApp.sendEmail({ to: para.join(','), subject: asunto, htmlBody: html, name: CONFIG_NOMBRE_REMITENTE_CORREOS });
  } catch (e) {
    console.error('No se pudo enviar la alerta ' + prefijo + ': ' + e.message);
  }
}

function enlacesHtml_(texto) {
  const urls = String(texto || '').split(', ').filter(String);
  return urls.length
    ? urls.map(function (u, i) { return '<a href="' + escaparHtml_(u) + '">Archivo ' + (i + 1) + '</a>'; }).join(' · ')
    : '—';
}

// Reclamos: consultas de clientes registradas por el área de Reclamos (módulo «Reclamos»).
// Se guardan en el Sheet privado de Reclamos y llegan por correo a los destinatarios de la alerta
// RECLAMOS. Responder ese correo le contesta a quien registró la consulta (la sección 14
// registra la fecha de atención por el código del asunto).
function guardarReclamoBackend(datos, archivos) {
  const usuario = validarModulo_('reclamos');
  datos = datos || {};
  const ids = ids_();

  const limpio = function (v) { return String(v || '').trim(); };
  const obligatorios = {
    'Solicitante': datos.solicitante,
    'Código central': datos.codigoCentral,
    'Tipo de documento': datos.tipoDocumento,
    'Número de documento': datos.numeroDocumento,
    'Nombres y apellidos / Razón social': datos.titular,
    'Consulta': datos.consulta
  };
  Object.keys(obligatorios).forEach(function (campo) {
    if (!limpio(obligatorios[campo])) throw new Error('El campo «' + campo + '» es obligatorio.');
  });
  validarOpcion_('Solicitante', limpio(datos.solicitante), CONFIG_OPCIONES_RECLAMO_SOLICITANTE);
  validarOpcion_('Tipo de documento', limpio(datos.tipoDocumento), CONFIG_OPCIONES_TIPO_DOCUMENTO);
  if (limpio(datos.consulta).length > 50000) {
    throw new Error('La consulta supera los 50,000 caracteres que admite una celda. Adjunta el detalle restante como sustento.');
  }
  if (!archivos || archivos.length === 0) throw new Error('Debes adjuntar al menos un documento o sustento.');
  validarArchivos_(archivos);

  const ss = SpreadsheetApp.openById(ids.ID_RECLAMOS);
  const hoja = obtenerOCrearPestana_(ss, PESTANAS_.RECLAMOS);
  const ahora = new Date();
  const codigo = generarCodigoReclamo_(ahora);
  const enlaces = subirArchivos_(archivos, DriveApp.getFolderById(ids.CARPETA_RECLAMOS_SUSTENTOS), codigo);

  const fila = {
    'Fecha y Hora': ahora,
    'Código de consulta': codigo,
    'Registrado por': usuario.correo,
    'Solicitante': limpio(datos.solicitante),
    'Código central': limpio(datos.codigoCentral),
    'Tipo de Documento': limpio(datos.tipoDocumento),
    'Número de Documento': limpio(datos.numeroDocumento),
    'Nombres y Apellidos / Razón Social': limpio(datos.titular),
    'Consulta': limpio(datos.consulta),
    'Sustentos': enlaces.join(', '),
    'Estado': '',
    'Comentarios': '',
    'Atendido': '',
    'Fecha de atención': ''
  };
  escribirFilaPorEncabezado_(hoja, fila);

  const correoEnviado = enviarCorreoReclamo_(fila, usuario.correo);
  return { status: 'OK', codigo: codigo, correoEnviado: correoEnviado };
}

function generarCodigoReclamo_(fecha) {
  return CONFIG_PREFIJO_CODIGO_RECLAMO + '-' +
    Utilities.formatDate(fecha, ZONA_, 'ddMMyy-HHmmss') + '-' +
    Utilities.getUuid().slice(0, 4).toUpperCase();
}

function enviarCorreoReclamo_(fila, correoSolicitante) {
  const para = destinatariosAlerta_(ALERTA_RECLAMOS_, '');
  if (para.length === 0) {
    console.warn('Correo de Reclamos no enviado: falta configurar la alerta RECLAMOS en ADMINISTRACIÓN > Alertas.');
    return false;
  }

  const codigo = fila['Código de consulta'];
  const asunto = CONFIG_ASUNTO_RECLAMOS + '/ ' + fila['Nombres y Apellidos / Razón Social'] + ' ' +
    fila['Número de Documento'] + ' · ' + codigo;
  const campos = ['Código de consulta', 'Registrado por', 'Solicitante', 'Código central', 'Tipo de Documento',
    'Número de Documento', 'Nombres y Apellidos / Razón Social'];

  let filasHtml = '<tr><td><b>Fecha de registro</b></td><td>' +
    Utilities.formatDate(fila['Fecha y Hora'], ZONA_, 'dd/MM/yyyy HH:mm') + '</td></tr>';
  campos.forEach(function (c) {
    filasHtml += '<tr><td><b>' + escaparHtml_(c) + '</b></td><td>' + escaparHtml_(fila[c]) + '</td></tr>';
  });
  filasHtml += '<tr><td><b>Sustentos</b></td><td>' + enlacesHtml_(fila['Sustentos']) + '</td></tr>';

  const html =
    '<div style="font-family:Arial,sans-serif;font-size:13px;color:#070E46;">' +
    '<p>Se registró una nueva consulta del área de Reclamos en el Portal Único de Retenciones.</p>' +
    '<table cellpadding="6" style="border-collapse:collapse;border:1px solid #CAD1D8;">' + filasHtml + '</table>' +
    '<p><b>Detalle de la consulta</b></p>' +
    '<p style="white-space:pre-wrap;">' + escaparHtml_(fila['Consulta']) + '</p>' +
    '<p style="color:#46536D;font-size:11px;">Responde este correo sin cambiar el asunto: la respuesta llegará directamente a ' +
    escaparHtml_(correoSolicitante) + ' y se registrará la fecha de atención.</p>' +
    '</div>';

  try {
    MailApp.sendEmail({
      to: para.join(','),
      replyTo: correoSolicitante,
      subject: asunto,
      htmlBody: html,
      name: CONFIG_NOMBRE_REMITENTE_CORREOS
    });
    return true;
  } catch (e) {
    console.error('No se pudo enviar el correo de Reclamos ' + codigo + ': ' + e.message);
    return false;
  }
}

//####################################################################################################
//  10. NOTIFICACIÓN
//####################################################################################################

function validarCodigoOficina_(codigo) {
  const valor = String(codigo || '').trim();
  if (!/^\d{4}$/.test(valor)) {
    throw new Error('El Código de Oficina es obligatorio y debe contener exactamente 4 dígitos numéricos.');
  }
  return valor;
}

/**
 * Derivación de oficios. El archivo va a la carpeta única «Oficios - Entrada» con un nombre
 * descriptivo (OFI_<oficina>_<ENTIDAD>_<TIPO>_<fecha-hora>_<id4>). Ese nombre sin extensión es el
 * «Código» de la fila. El flujo de Google Workspace Flows (ver docs/flujo-criticidad-workspace-flows.md)
 * lee el archivo y agrega su criticidad en la pestaña CLASIFICACION IA; las columnas Criticidad y
 * Motivo de criticidad de la fila la muestran con una fórmula.
 */
function guardarNotificacionBackend(datos, archivo) {
  const usuario = validarModulo_('notificacion');
  datos = datos || {};
  const ids = ids_();
  const codigoOficina = validarCodigoOficina_(datos.codigoOficina);

  const entidad = String(datos.entidad || '').trim();
  const tipoDoc = String(datos.tipoDoc || '').trim();
  validarOpcion_('Entidad Ordenante', entidad, CONFIG_OPCIONES_ENTIDAD_ORDENANTE);
  validarOpcion_('Tipo de Documento', tipoDoc, CONFIG_OPCIONES_TIPO_DOC_NOTIFICACION);
  if (!entidad || !tipoDoc) throw new Error('Selecciona la Entidad Ordenante y el Tipo de Documento.');
  validarArchivos_([archivo]);

  const ahora = new Date();
  const codigo = codigoArchivo_('OFI', [codigoOficina, entidad, tipoDoc], ahora);
  const enlace = subirArchivos_([archivo], DriveApp.getFolderById(ids.CARPETA_OFICIOS), codigo)[0];

  const sheet = obtenerOCrearPestana_(SpreadsheetApp.openById(ids.ID_NOTIFICACIONES), PESTANAS_.OFICIOS);
  renombrarEncabezadoSiExiste_(sheet, 'Nombre Archivo', 'Código de Oficina');

  const buscarIa = function (columna, siFalta) {
    return {
      formulaDe: 'Código',
      plantilla: '=IFERROR(VLOOKUP({REF}&"*",\'' + PESTANAS_.CLASIFICACION_IA + '\'!A:C,' + columna + ',FALSE),"' + siFalta + '")'
    };
  };

  escribirFilaPorEncabezado_(sheet, {
    'Fecha Registro Sistema': Utilities.formatDate(ahora, ZONA_, 'dd/MM/yyyy HH:mm:ss'),
    'Correo Solicitante': usuario.correo,
    'Entidad Ordenante': entidad,
    'Tipo de Documento': tipoDoc,
    'Código de Oficina': codigoOficina,
    'Enlace Cargo (Drive)': enlace,
    'Código': codigo,
    'Criticidad': buscarIa(2, 'Pendiente'),
    'Motivo de criticidad': buscarIa(3, '')
  });

  return { status: 'OK', url: enlace, codigo: codigo };
}

function guardarCargoBackend(datos, archivo) {
  return guardarArchivoSimple_(archivo, 'CAR', 'CARPETA_CARGOS', PESTANAS_.CARGOS, (datos || {}).codigoOficina);
}

function guardarColaboradorBackend(datos, archivo) {
  return guardarArchivoSimple_(archivo, 'COL', 'CARPETA_COLABORADORES', PESTANAS_.COLABORADORES, (datos || {}).codigoOficina);
}

function guardarArchivoSimple_(archivo, prefijo, claveCarpeta, nombreHoja, codigoOficina) {
  const usuario = validarModulo_('notificacion');
  const ids = ids_();
  const oficina = validarCodigoOficina_(codigoOficina);
  validarArchivos_([archivo]);

  const ahora = new Date();
  const codigo = codigoArchivo_(prefijo, [oficina], ahora);
  const enlace = subirArchivos_([archivo], DriveApp.getFolderById(ids[claveCarpeta]), codigo)[0];

  escribirFilaPorEncabezado_(obtenerOCrearPestana_(SpreadsheetApp.openById(ids.ID_NOTIFICACIONES), nombreHoja), {
    'Fecha y Hora': Utilities.formatDate(ahora, ZONA_, 'dd/MM/yyyy HH:mm:ss'),
    'Remitente': usuario.correo,
    'Código de Oficina': oficina,
    'Link del Archivo': enlace,
    'Código': codigo
  });

  return { status: 'OK', url: enlace, codigo: codigo };
}

//####################################################################################################
//  11. UTILIDADES COMUNES
//####################################################################################################

function normalizarTexto_(valor) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// «  poder   judicial » → «PODER JUDICIAL». Evita entidades duplicadas por mayúsculas o espacios.
function normalizarEntidad_(valor) {
  return String(valor || '').replace(/\s+/g, ' ').trim().toUpperCase();
}

function escaparHtml_(texto) {
  return String(texto === 0 ? '0' : (texto || ''))
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function formatDate_(value) {
  if (!value) return '';
  if (value instanceof Date) return Utilities.formatDate(value, ZONA_, 'dd/MM/yyyy');
  return String(value);
}

function indicePorEncabezado_(headers) {
  const idx = {};
  headers.forEach(function (h, i) { idx[String(h).trim()] = i; });
  return idx;
}

function esVerdadero_(v) {
  if (v === true) return true;
  return ['si', 'x', 'true', '1', '✔', 'verdadero'].indexOf(normalizarTexto_(v)) !== -1;
}

function esCorreo_(c) {
  return /^[^@\s,;]+@[^@\s,;]+\.[^@\s,;]+$/.test(String(c || '').trim());
}

function separarCorreos_(texto) {
  const lista = [];
  String(texto || '').split(/[,;\s]+/).forEach(function (c) {
    c = c.trim().toLowerCase();
    if (esCorreo_(c) && lista.indexOf(c) === -1) lista.push(c);
  });
  return lista;
}

// Acepta un link de Drive/Sheets o un ID y devuelve el ID ('' si no hay nada reconocible).
function extraerIdDrive_(texto) {
  const t = String(texto || '').trim();
  if (!t || t.indexOf('PEGAR_AQUI') === 0) return '';
  const m = t.match(/\/(?:folders|d)\/([A-Za-z0-9_-]{10,})/) || t.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{10,}$/.test(t) ? t : '';
}

// Texto apto para nombre de archivo: sin tildes, en mayúsculas, con guiones.
function slug_(texto, max) {
  return normalizarTexto_(texto).toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-').replace(/^-+|-+$/g, '')
    .slice(0, max || 40) || 'SIN-DATO';
}

// «Operativa vinculada - Pago de Haberes (Persona Natural)» → «PAGO-DE-HABERES»
function abreviarTipo_(tipo) {
  return slug_(String(tipo).replace(/^(Operativa|Consulta) vinculada - /, '').replace(/\s*\(.*\)$/, ''), 30);
}

// PREFIJO_<partes>_<aaaammdd-hhmmss>_<id4>. Es el «Código» del registro y el nombre del archivo.
function codigoArchivo_(prefijo, partes, fecha) {
  return [prefijo].concat(partes.map(function (p) { return slug_(p); }))
    .concat([Utilities.formatDate(fecha, ZONA_, 'yyyyMMdd-HHmmss'), Utilities.getUuid().slice(0, 4).toUpperCase()])
    .join('_');
}

function extension_(nombre, mimeType) {
  const m = String(nombre || '').match(/\.([A-Za-z0-9]{2,5})$/);
  if (m) return '.' + m[1].toLowerCase();
  return { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' }[mimeType] || '';
}

// Comprueba que haya archivos válidos (tipo permitido y peso total dentro del límite).
function validarArchivos_(archivos) {
  let bytes = 0;
  (archivos || []).forEach(function (a) {
    if (!a || !a.base64) throw new Error('Debes adjuntar el archivo.');
    if (CONFIG_MIME_PERMITIDOS.indexOf(String(a.mimeType || '').toLowerCase()) === -1) {
      throw new Error('El archivo «' + (a.nombre || '') + '» no es PDF, JPG ni PNG.');
    }
    bytes += Math.floor(String(a.base64).length * 3 / 4);
  });
  if (bytes > CONFIG_LIMITE_MB_ARCHIVOS * 1024 * 1024) {
    throw new Error('Los archivos superan el máximo de ' + CONFIG_LIMITE_MB_ARCHIVOS + ' MB por envío.');
  }
}

// Sube archivos {nombre, mimeType, base64} con nombre <codigo>[_n].<ext> y devuelve sus links.
function subirArchivos_(archivos, carpeta, codigo) {
  const lista = archivos || [];
  return lista.map(function (a, i) {
    const nombre = codigo + (lista.length > 1 ? '_' + (i + 1) : '') + extension_(a.nombre, a.mimeType);
    const blob = Utilities.newBlob(Utilities.base64Decode(a.base64), a.mimeType, nombre);
    const archivo = carpeta.createFile(blob);
    if (a.nombre) archivo.setDescription('Nombre original: ' + a.nombre);
    return archivo.getUrl();
  });
}

/**
 * Escribe una fila alineando cada valor con su columna según el encabezado. Si la hoja está vacía
 * crea los encabezados; si falta alguno, lo agrega al final para no desalinear lo ya registrado.
 * Un valor {formulaDe:'Columna', plantilla:'=...{REF}...'} se escribe como fórmula, con {REF}
 * reemplazado por la celda de esa columna en la misma fila.
 */
function escribirFilaPorEncabezado_(sheet, valores) {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    escribirFilaPorEncabezadoSinLock_(sheet, valores);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

function escribirFilaPorEncabezadoSinLock_(sheet, valores) {
  const ultimaColumna = sheet.getLastColumn();
  let headers = ultimaColumna > 0 ? sheet.getRange(1, 1, 1, ultimaColumna).getValues()[0] : [];
  const hojaVacia = headers.length === 0 || headers.every(function (h) { return h === ''; });

  if (hojaVacia) {
    headers = Object.keys(valores);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    Object.keys(valores).forEach(function (nombreColumna) {
      if (headers.indexOf(nombreColumna) === -1) {
        headers.push(nombreColumna);
        sheet.getRange(1, headers.length).setValue(nombreColumna);
      }
    });
  }

  const filaNueva = ultimaFilaConDatos_(sheet) + 1;
  const formulas = [];
  const fila = headers.map(function (nombreColumna, c) {
    const v = Object.prototype.hasOwnProperty.call(valores, nombreColumna) ? valores[nombreColumna] : '';
    if (v && typeof v === 'object' && v.plantilla) {
      const colRef = headers.indexOf(v.formulaDe) + 1;
      const ref = sheet.getRange(filaNueva, colRef).getA1Notation();
      formulas.push({ col: c + 1, formula: v.plantilla.replace(/\{REF\}/g, ref) });
      return '';
    }
    // Dígitos puros y textos que empiezan con = + - @ van con apóstrofo: así Sheets no les quita
    // los ceros iniciales ni los interpreta como fórmula.
    return (typeof v === 'string' && (/^\d+$/.test(v) || /^[=+\-@]/.test(v))) ? "'" + v : v;
  });

  sheet.getRange(filaNueva, 1, 1, fila.length).setValues([fila]);
  formulas.forEach(function (f) { sheet.getRange(filaNueva, f.col).setFormula(f.formula); });
}

// Última fila con datos en la columna A (getLastRow() cuenta casillas y fórmulas arrastradas).
function ultimaFilaConDatos_(sheet) {
  const ultima = sheet.getLastRow();
  if (ultima === 0) return 0;
  const columnaA = sheet.getRange(1, 1, ultima, 1).getValues();
  for (let i = columnaA.length - 1; i >= 0; i--) {
    if (columnaA[i][0] !== '' && columnaA[i][0] !== null) return i + 1;
  }
  return 0;
}

function renombrarEncabezadoSiExiste_(sheet, nombreAnterior, nombreNuevo) {
  const ultimaColumna = sheet.getLastColumn();
  if (ultimaColumna === 0) return;
  const headers = sheet.getRange(1, 1, 1, ultimaColumna).getValues()[0];
  const posAnterior = headers.indexOf(nombreAnterior);
  if (posAnterior !== -1 && headers.indexOf(nombreNuevo) === -1) {
    sheet.getRange(1, posAnterior + 1).setValue(nombreNuevo);
  }
}

function obtenerOCrearCarpeta_(parentFolder, folderName) {
  const nombreLimpio = String(folderName || 'Sin_Nombre').trim();
  const carpetas = parentFolder.getFoldersByName(nombreLimpio);
  while (carpetas.hasNext()) {
    const c = carpetas.next();
    if (!c.isTrashed()) return c;
  }
  return parentFolder.createFolder(nombreLimpio);
}

//####################################################################################################
//  12. HERRAMIENTAS MANUALES (ejecutar desde el editor)
//####################################################################################################

// Revisa la instalación y la configuración, y concede el permiso de correo (te envía una prueba).
function verificarConfiguracion() {
  const yo = Session.getEffectiveUser().getEmail();
  MailApp.sendEmail(yo, 'Prueba de alertas - Portal Único de Retenciones', 'Permiso de correo concedido correctamente.');

  const pendientes = [];
  if (!portalInstalado_()) {
    console.log('El portal no está instalado: ejecuta instalarPortal().');
    return;
  }
  limpiarCache_();
  const c = cfg_();
  [['SHEET_INDICADORES_ID', 'sheet'], ['SHEET_OS_EN_CURSO_ID', 'sheet'], ['HISTORICOS_FOLDER_ID', 'carpeta']].forEach(function (par) {
    try {
      if (par[1] === 'sheet') SpreadsheetApp.openById(c[par[0]]); else DriveApp.getFolderById(c[par[0]]);
    } catch (e) {
      pendientes.push(par[0] + ' (no se puede abrir)');
    }
  });
  [CONFIG_TIPO_CTS, CONFIG_TIPO_TOMA_DICHO, CONFIG_TIPO_CAF].forEach(function (t) {
    if (CONFIG_OPCIONES_TIPO_SOLICITUD.indexOf(t) === -1) pendientes.push('«' + t + '» no coincide con la lista de tipos');
  });
  Object.keys(CONFIG_REGLAS_POR_TIPO_SOLICITUD).forEach(function (tipo) {
    if (CONFIG_OPCIONES_TIPO_SOLICITUD.indexOf(tipo) === -1) pendientes.push('CONFIG_REGLAS_POR_TIPO_SOLICITUD: «' + tipo + '» no coincide con la lista de tipos');
  });
  CONFIG_OPCIONES_TIPO_SOLICITUD.concat([ALERTA_RECLAMOS_]).forEach(function (t) {
    if (!leerAlertas_().some(function (a) { return a.tipo === t && a.activo && a.correos.length; })) {
      pendientes.push('Sin correos de alerta: ' + t);
    }
  });
  const admins = leerUsuarios_().filter(function (u) { return u.activo && u.admin; });
  if (admins.length === 0) pendientes.push('No hay ningún administrador activo en Usuarios');

  console.log(pendientes.length ? 'Revisar:\n- ' + pendientes.join('\n- ') : 'Configuración completa.');
}

// Compatibilidad con la versión anterior.
function autorizarCorreo() {
  verificarConfiguracion();
}

function diagnosticarHistoricos() {
  const resultado = { carpetaAbierta: false, nombreCarpeta: '', archivos: [], subcarpetas: [], error: '' };
  try {
    const folder = DriveApp.getFolderById(cfg_().HISTORICOS_FOLDER_ID);
    resultado.carpetaAbierta = true;
    resultado.nombreCarpeta = folder.getName();
    const archivos = folder.getFiles();
    while (archivos.hasNext()) {
      const f = archivos.next();
      resultado.archivos.push({ nombre: f.getName(), mimeType: f.getMimeType(), id: f.getId() });
    }
    const subcarpetas = folder.getFolders();
    while (subcarpetas.hasNext()) {
      const sub = subcarpetas.next();
      resultado.subcarpetas.push({ nombre: sub.getName(), id: sub.getId() });
    }
  } catch (e) {
    resultado.error = e.message;
  }
  console.log(JSON.stringify(resultado, null, 2));
  return resultado;
}

// Muestra en el registro las claves de datos_json de un caso del Sheet en vivo del OS, para
// confirmar el nombre del campo de la CUENTA de los cargos. Uso: diagnosticarCamposCaso('NB')
function diagnosticarCamposCaso(nb) {
  const c = cfg_();
  const sh = SpreadsheetApp.openById(c.SHEET_OS_EN_CURSO_ID).getSheetByName(c.PESTANA_OS_EN_CURSO);
  const data = sh.getDataRange().getValues();
  const idx = indicePorEncabezado_(data[0]);
  for (let i = 1; i < data.length; i++) {
    const v = data[i][idx['nb']];
    const valor = typeof v === 'number' ? v.toFixed(0) : String(v);
    if (!nb || valor === String(nb)) {
      console.log('NB ' + valor + ':\n' + JSON.stringify(parseDatosJson_(data[i][idx['datos_json']]), null, 2));
      return;
    }
  }
  console.log('No se encontró el NB ' + nb);
}

//####################################################################################################
//  13. FRONTEND
//####################################################################################################

// Se usa String.raw para que las barras invertidas (ej. /\D/g, pattern="\d{4}") lleguen tal cual al navegador.
// No usar acentos graves (`) ni "${" dentro de estos bloques.

// ---------------------------------------------------------------- CSS
const FRONT_ESTILOS_ = String.raw`
/* =====================================================================
   PORTAL ÚNICO DE RETENCIONES · Manual de Marca BBVA 2026
   - Fórmula A (fondo Sand, texto Midnight, títulos/enlaces/botones Electric)
   - Barra superior en Fórmula C (fondo Electric, texto Sand)
   - Títulos: Source Serif 4 (sustituta de Tiempos Headline en Google)
   - Texto: Lato (sustituta de Benton Sans en Google)
   - Medidas múltiplo de 8 px, radios múltiplo de 4, sin negro puro,
     acentos solo en detalles mínimos, estados con colores semánticos web.
   ===================================================================== */
@import url('https://fonts.googleapis.com/css2?family=Lato:ital,wght@0,400;0,700;1,400&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&display=swap');

:root {
  /* Principales */
  --bbva-sand: #F7F8F8;
  --bbva-serene: #85C8FF;
  --bbva-serene-dark: #53A9EF;
  --bbva-electric: #001391;
  --bbva-midnight: #070E46;
  --bbva-white: #FFFFFF;

  /* Grises */
  --bbva-gray-2: #E2E6EA;
  --bbva-gray-3: #CAD1D8;
  --bbva-gray-4: #ADB8C2;
  --bbva-gray-5: #46536D;

  /* Acentos (≤ 2 % de la superficie) */
  --bbva-canary: #FFE761;
  --bbva-mandarin: #FFB56B;
  --bbva-lime: #88E783;
  --bbva-purple: #9694FF;
  --bbva-aqua: #8BE1E9;

  /* Semánticos (solo web) */
  --ok-bg: #EBFFF0;   --ok-ink: #024700;
  --err-bg: #FFE9E5;  --err-ink: #C30A0A;
  --warn-bg: #FFF5E5; --warn: #FFC553; --warn-ink: #B98409;
  --info-bg: #E2E6EA; --info-ink: #2165CA;
  --aqua-bg: #E0FCFF; --aqua-ink: #118C97;

  /* Tipografía */
  --font-title: "BBVA Tiempos Headline", "Source Serif 4", Georgia, serif;
  --font-text: "BBVA Benton Sans", Lato, Arial, sans-serif;

  /* Espaciado (X = 16) y radios */
  --x: 16px;
  --x2: 32px;
  --r-s: 8px;
  --r-m: 16px;
  --r-l: 24px;

  /* Alias que usa el JS de Indicadores */
  --electric-blue: var(--bbva-electric);
  --serene-blue: var(--bbva-serene);
  --midnight: var(--bbva-midnight);
  --lime: var(--bbva-lime);
  --mandarin: var(--bbva-mandarin);
  --canary: var(--bbva-canary);
  --ice: var(--bbva-aqua);
  --grey-4: var(--bbva-gray-5);
}

*, *::before, *::after { box-sizing: border-box; }

html { -webkit-text-size-adjust: 100%; }

body {
  margin: 0;
  background: var(--bbva-sand);
  color: var(--bbva-midnight);
  font: 400 14px/1.5 var(--font-text);
  -webkit-font-smoothing: antialiased;
}

a { color: var(--bbva-electric); font-weight: 700; text-underline-offset: 3px; }
b, strong { font-weight: 700; }

:focus-visible { outline: 2px solid var(--bbva-serene-dark); outline-offset: 2px; }

/* ===================================================================== */
/* BARRA SUPERIOR (Fórmula C)                                            */
/* ===================================================================== */
.topbar {
  position: sticky; top: 0; z-index: 50;
  height: 64px;
  background: var(--bbva-electric);
  color: var(--bbva-sand);
  display: flex; align-items: center; gap: var(--x2);
  padding: 0 var(--x2);
}

.brand { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
.brand-logo { font-family: var(--font-title); font-weight: 700; font-size: 24px; line-height: 1; letter-spacing: 0; color: var(--bbva-sand); }
.brand-logo img { display: block; height: 22px; width: auto; }
.brand-sub {
  font-size: 12px; line-height: 1.2; color: var(--bbva-sand);
  padding-left: 12px; border-left: 1px solid rgba(247, 248, 248, 0.4);
}

.nav { display: flex; align-self: stretch; align-items: stretch; gap: 8px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; }
.nav::-webkit-scrollbar { display: none; }

.nav button {
  background: transparent; border: none; border-radius: 0;
  color: var(--bbva-sand);
  font: 700 13px/1 var(--font-text);
  white-space: nowrap; cursor: pointer;
  padding: 0 var(--x);
  border-bottom: 4px solid transparent;
  border-top: 4px solid transparent;
  opacity: 0.8;
  transition: opacity 0.2s, border-color 0.2s;
}
.nav button:hover { opacity: 1; }
.nav button.active { opacity: 1; border-bottom-color: var(--bbva-serene); }

.btn-reclamos {
  flex-shrink: 0;
  background: transparent; color: var(--bbva-sand);
  border: 1px solid var(--bbva-sand); border-radius: 999px;
  font: 700 13px/1 var(--font-text);
  padding: 8px var(--x); cursor: pointer;
  transition: background 0.2s, color 0.2s;
}
.btn-reclamos:hover, .btn-reclamos.active { background: var(--bbva-sand); color: var(--bbva-electric); }

.user { display: flex; align-items: center; gap: 8px; flex-shrink: 0; font-size: 13px; color: var(--bbva-sand); }
.user-avatar {
  width: 32px; height: 32px; border-radius: 50%;
  background: var(--bbva-serene); color: var(--bbva-electric);
  display: inline-flex; align-items: center; justify-content: center;
  font-weight: 700; font-size: 12px;
}
.user-nombre { font-weight: 700; white-space: nowrap; max-width: 200px; overflow: hidden; text-overflow: ellipsis; }
.user-rol {
  font-size: 11px; font-weight: 700; line-height: 1;
  color: var(--bbva-electric); background: var(--bbva-serene);
  padding: 4px 8px; border-radius: 999px;
}

/* ===================================================================== */
/* ESTRUCTURA                                                            */
/* ===================================================================== */
.section { display: none; }
.section.active { display: block; animation: aparecer 0.2s ease; }
@keyframes aparecer { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: none; } }

.container { max-width: 1440px; margin: 0 auto; padding: var(--x2); }

/* Caja bentō */
.card {
  background: var(--bbva-white);
  padding: var(--x2);
  border-radius: var(--r-m);
  border: 1px solid var(--bbva-gray-2);
  margin-bottom: var(--x2);
}

h2 {
  font-family: var(--font-title); font-weight: 700;
  font-size: 32px; line-height: 1.1;
  color: var(--bbva-electric);
  margin: 0 0 8px 0;
}
.subtitle { font-size: 14px; line-height: 1.6; color: var(--bbva-gray-5); margin: 0 0 24px 0; max-width: 880px; }

/* ===================================================================== */
/* CAMPOS, FILTROS Y BOTONES                                             */
/* ===================================================================== */
input, select, textarea, button { font-family: var(--font-text); font-size: 14px; }

input:not([type="checkbox"]):not([type="radio"]):not([type="file"]), select, textarea {
  width: 100%;
  min-height: 48px;
  padding: 12px var(--x);
  border: 1px solid var(--bbva-gray-3);
  border-radius: var(--r-s);
  background: var(--bbva-white);
  color: var(--bbva-midnight);
  transition: border-color 0.15s, box-shadow 0.15s;
}
input::placeholder, textarea::placeholder { color: var(--bbva-gray-5); opacity: 0.8; }
input:not([type="checkbox"]):focus, select:focus, textarea:focus {
  outline: none;
  border-color: var(--bbva-electric);
  box-shadow: 0 0 0 3px rgba(133, 200, 255, 0.55);
}
select {
  appearance: none; -webkit-appearance: none;
  padding-right: 40px;
  background-image: linear-gradient(45deg, transparent 50%, #001391 50%), linear-gradient(135deg, #001391 50%, transparent 50%);
  background-position: calc(100% - 20px) 21px, calc(100% - 15px) 21px;
  background-size: 5px 5px, 5px 5px;
  background-repeat: no-repeat;
}

input[type="checkbox"] {
  width: 18px; height: 18px; margin: 0; flex-shrink: 0;
  accent-color: var(--bbva-electric); cursor: pointer;
}

.filters {
  display: grid;
  grid-template-columns: minmax(240px, 2fr) repeat(3, minmax(160px, 1fr)) auto;
  gap: var(--x);
  align-items: end;
  background: var(--bbva-sand);
  padding: var(--x);
  border-radius: var(--r-m);
  margin-bottom: 24px;
}
.campo, .filtro-fecha { display: flex; flex-direction: column; gap: 8px; margin: 0; }
.campo > span, .filtro-fecha > span {
  font-size: 12px; font-weight: 700; color: var(--bbva-midnight);
  position: static; background: none; padding: 0; text-transform: none;
}

.consultar, .btn-primary, .btn-primary-bbva {
  min-height: 48px;
  padding: 12px 24px;
  background: var(--bbva-electric); color: var(--bbva-sand);
  border: 1px solid var(--bbva-electric); border-radius: 999px;
  font-weight: 700; cursor: pointer; white-space: nowrap;
  transition: background 0.15s, border-color 0.15s;
}
.consultar:hover, .btn-primary:hover, .btn-primary-bbva:hover { background: var(--bbva-midnight); border-color: var(--bbva-midnight); }
.btn-primary-bbva { width: 100%; }
.btn-primary:disabled, .btn-primary-bbva:disabled, .consultar:disabled { opacity: 0.6; cursor: wait; }

.btn-secondary {
  min-height: 48px;
  padding: 12px 24px;
  background: var(--bbva-white); color: var(--bbva-electric);
  border: 1px solid var(--bbva-electric); border-radius: 999px;
  font-weight: 700; cursor: pointer;
  transition: background 0.15s;
}
.btn-secondary:hover { background: var(--bbva-sand); }

.btn-link {
  background: none; border: none; padding: 4px 8px; border-radius: var(--r-s);
  color: var(--bbva-electric); font-weight: 700; cursor: pointer;
  text-decoration: underline; text-underline-offset: 3px;
}
.btn-link:hover { background: var(--bbva-sand); }

.aviso-protegido {
  display: none;
  margin: -8px 0 16px; padding: 12px var(--x);
  background: var(--info-bg); color: var(--bbva-midnight);
  border-radius: var(--r-s); font-size: 13px;
}

/* ===================================================================== */
/* TABLAS                                                                */
/* ===================================================================== */
.table-container {
  overflow: auto;
  max-height: 70vh;
  border: 1px solid var(--bbva-gray-2);
  border-radius: var(--r-m);
}
table { width: 100%; border-collapse: separate; border-spacing: 0; }
thead th {
  position: sticky; top: 0; z-index: 1;
  background: var(--bbva-sand);
  font-size: 12px; font-weight: 700; color: var(--bbva-midnight);
  padding: 12px var(--x); text-align: left; white-space: nowrap;
  border-bottom: 1px solid var(--bbva-gray-3);
}
td {
  padding: 12px var(--x);
  border-bottom: 1px solid var(--bbva-gray-2);
  font-size: 13px; vertical-align: middle;
}
tbody tr:last-child td { border-bottom: none; }
tbody tr:hover td { background: #FBFBFC; }
.num, th.num, td.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.nowrap { white-space: nowrap; }
.celda-2l {
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;
  overflow: hidden; min-width: 120px; max-width: 220px;
}
.celda-2l.celda-corta { min-width: 96px; max-width: 128px; }
@media (max-width: 1440px) { #levantamientos .card { padding: 24px; } }
.tabla-embargo th, .tabla-embargo td { padding-left: 12px; padding-right: 12px; }
.moneda { color: var(--bbva-gray-5); font-weight: 400; margin-right: 4px; }
.empty { text-align: center; color: var(--bbva-gray-5); padding: 48px var(--x) !important; }

.th-sortable { cursor: pointer; user-select: none; }
.th-sortable:hover { color: var(--bbva-electric); }
.sort-arrow { display: inline-block; margin-left: 4px; font-size: 10px; color: var(--bbva-electric); }

.protegido { color: var(--bbva-gray-5); font-style: italic; white-space: nowrap; }
.protegido svg { width: 12px; height: 12px; vertical-align: -1px; margin-right: 4px; }

/* Estados (colores semánticos) */
.badge {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 4px 12px; border-radius: 999px;
  font-size: 12px; font-weight: 700; line-height: 1.4; white-space: nowrap;
}
.badge::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.ok { background: var(--ok-bg); color: var(--ok-ink); }
.att { background: var(--aqua-bg); color: var(--aqua-ink); }
.pend { background: var(--warn-bg); color: var(--warn-ink); }

/* Carga de resultados */
.loading-cell { padding: 48px var(--x) !important; }
.loading-bar { width: 100%; max-width: 320px; margin: 0 auto; height: 4px; background: var(--bbva-gray-2); border-radius: 4px; overflow: hidden; }
.loading-bar-fill { height: 100%; width: 0%; background: var(--bbva-electric); border-radius: 4px; transition: width 0.5s ease; }
.loading-text { margin-top: 12px; font-size: 13px; color: var(--bbva-gray-5); font-weight: 700; text-align: center; }

/* Paginación */
.pagination-bar { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: var(--x); margin-top: var(--x); }
.pagination-info { font-size: 13px; color: var(--bbva-gray-5); }
.pagination-controls { display: flex; align-items: center; gap: 8px; }
.pagination-controls select { width: auto; min-height: 40px; padding: 8px 40px 8px 12px; font-size: 13px; background-position: calc(100% - 20px) 17px, calc(100% - 15px) 17px; }
.btn-pagina {
  min-height: 40px; padding: 8px var(--x);
  background: var(--bbva-white); color: var(--bbva-electric);
  border: 1px solid var(--bbva-gray-3); border-radius: 999px;
  font-weight: 700; font-size: 13px; cursor: pointer;
}
.btn-pagina:hover:not(:disabled) { border-color: var(--bbva-electric); }
.btn-pagina:disabled { color: var(--bbva-gray-4); cursor: not-allowed; }
.pagination-page { font-size: 13px; font-weight: 700; min-width: 96px; text-align: center; }

/* ===================================================================== */
/* INDICADORES                                                           */
/* ===================================================================== */
.dashboard-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--x); margin-bottom: var(--x2); }
.kpi-card {
  background: var(--bbva-white); padding: 24px;
  border-radius: var(--r-m); border: 1px solid var(--bbva-gray-2);
  display: flex; flex-direction: column; gap: 8px;
}
.kpi-title { font-size: 13px; font-weight: 700; color: var(--bbva-gray-5); }
.kpi-value { font-family: var(--font-text); font-size: 40px; line-height: 1; color: var(--bbva-electric); font-weight: 700; font-variant-numeric: tabular-nums; }
.kpi-card::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--bbva-electric); }
.kpi-card.green::before { background: var(--bbva-lime); }
.kpi-card.yellow::before { background: var(--bbva-canary); }
.kpi-card.red::before { background: var(--bbva-mandarin); }

.charts-container { display: grid; grid-template-columns: 1fr 1fr; gap: var(--x); }
.chart-box { background: var(--bbva-white); padding: var(--x2); border-radius: var(--r-m); border: 1px solid var(--bbva-gray-2); }
.chart-header { font-family: var(--font-title); font-size: 20px; font-weight: 700; color: var(--bbva-electric); margin-bottom: var(--x2); }
.chart-fuente { margin: 48px 0 0; font-size: 12px; color: var(--bbva-gray-5); }

.bar-chart-mock { display: flex; align-items: flex-end; justify-content: space-around; height: 220px; padding: 32px 40px 0; border-bottom: 1px solid var(--bbva-gray-3); }
.bar-item { width: 40px; background: var(--bbva-electric); position: relative; border-radius: 4px 4px 0 0; }
.bar-label { position: absolute; bottom: -28px; left: 50%; transform: translateX(-50%); font-size: 13px; font-weight: 700; color: var(--bbva-midnight); }
.bar-value { position: absolute; top: -28px; left: 50%; transform: translateX(-50%); font-size: 16px; font-weight: 700; color: var(--bbva-electric); }

/* ===================================================================== */
/* FORMULARIOS                                                           */
/* ===================================================================== */
.form-portal { margin-top: 24px; border-top: 1px solid var(--bbva-gray-2); padding-top: 24px; }
#formReclamo.form-portal { margin-top: 0; border-top: none; padding-top: 0; }
.form-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 24px; }
.form-full { grid-column: 1 / -1; }
.form-seccion {
  grid-column: 1 / -1;
  margin: 24px 0 16px; padding-bottom: 8px;
  border-bottom: 1px solid var(--bbva-gray-3);
  font-family: var(--font-title); font-size: 20px; font-weight: 700; color: var(--bbva-electric);
}
.form-seccion:first-child { margin-top: 0; }
.form-group { margin-bottom: var(--x); }
.form-group > label { display: block; font-size: 12px; font-weight: 700; color: var(--bbva-midnight); margin-bottom: 8px; }
.form-ayuda { margin: 8px 0 0; padding-left: 20px; font-size: 12px; line-height: 1.6; color: var(--bbva-gray-5); }
.form-textarea { resize: vertical; min-height: 144px; line-height: 1.5; }
.form-acciones { display: flex; justify-content: flex-end; gap: 12px; margin-top: 8px; flex-wrap: wrap; }
.lista-tipos { margin: 8px 0 0; padding-left: 20px; line-height: 1.8; columns: 2; column-gap: var(--x2); }

.dropzone {
  border: 1px dashed var(--bbva-electric); border-radius: var(--r-s);
  padding: 24px var(--x); text-align: center;
  background: var(--bbva-sand); cursor: pointer;
  transition: background 0.15s;
}
.dropzone:hover { background: #EEF0FA; }
.dropzone p { margin: 0; font-weight: 700; color: var(--bbva-electric); }
.dropzone small { display: block; margin-top: 4px; color: var(--bbva-gray-5); }

/* ===================================================================== */
/* NOTIFICACIÓN                                                          */
/* ===================================================================== */
.notif-selector-container { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--x); }
.notif-card {
  background: var(--bbva-white); border: 1px solid var(--bbva-gray-2); border-radius: var(--r-m);
  padding: var(--x2) 24px; display: flex; flex-direction: column; align-items: flex-start; text-align: left;
}
.notif-icon {
  width: 56px; height: 56px; border-radius: 50%;
  background: var(--bbva-serene); color: var(--bbva-electric);
  display: flex; align-items: center; justify-content: center; margin-bottom: var(--x);
}
.notif-icon svg { width: 28px; height: 28px; }
.notif-card h3 { font-family: var(--font-title); font-size: 22px; line-height: 1.1; font-weight: 700; color: var(--bbva-electric); margin: 0 0 8px 0; }
.notif-card p { font-size: 14px; color: var(--bbva-midnight); line-height: 1.6; margin: 0 0 24px 0; flex-grow: 1; }
.notif-card-btn {
  width: 100%; min-height: 48px; padding: 12px var(--x);
  background: var(--bbva-electric); color: var(--bbva-sand);
  border: none; border-radius: 999px; font-weight: 700; font-size: 13px; line-height: 1.3; cursor: pointer;
}
.notif-card-btn:hover { background: var(--bbva-midnight); }
.notif-card-sub { display: block; margin-top: 12px; font-size: 12px; line-height: 1.5; color: var(--bbva-gray-5); }
.notif-card-links { display: flex; gap: 8px; width: 100%; margin-top: var(--x); }
.notif-card-link {
  flex: 1; min-height: 40px; padding: 8px var(--x);
  background: var(--bbva-white); color: var(--bbva-electric);
  border: 1px solid var(--bbva-electric); border-radius: 999px;
  font-size: 13px; font-weight: 700; cursor: pointer;
}
.notif-card-link:hover { background: var(--bbva-sand); }

.card-notificacion-container { max-width: 560px; margin: 0 auto; }
.card-notificacion { background: var(--bbva-white); border: 1px solid var(--bbva-gray-2); border-radius: var(--r-m); padding: var(--x2); }
.card-notificacion h3 { font-family: var(--font-title); color: var(--bbva-electric); font-size: 24px; line-height: 1.1; margin: 0 0 24px 0; }

.btn-volver {
  display: inline-flex; align-items: center; gap: 8px;
  min-height: 40px; padding: 8px var(--x);
  background: transparent; color: var(--bbva-electric);
  border: none; border-radius: 999px;
  font-size: 13px; font-weight: 700; cursor: pointer; margin-bottom: var(--x);
}
.btn-volver:hover { background: var(--bbva-white); }
.btn-volver-icon { font-size: 16px; line-height: 1; }

/* ===================================================================== */
/* MODALES                                                               */
/* ===================================================================== */
/* Sin velados sobre imagen: fondo sólido Midnight semitransparente solo para el diálogo */
.custom-modal-backdrop {
  position: fixed; inset: 0;
  background: rgba(7, 14, 70, 0.6);
  display: flex; align-items: center; justify-content: center;
  padding: var(--x);
  z-index: 10000;
}
.custom-modal-card {
  background: var(--bbva-white); border-radius: var(--r-m);
  padding: var(--x2); width: 100%; max-width: 400px; text-align: left;
  animation: modalPop 0.2s ease;
}
@keyframes modalPop { from { transform: translateY(8px); opacity: 0; } to { transform: none; opacity: 1; } }
.modal-icon-check {
  width: 48px; height: 48px; border-radius: 50%;
  background: var(--bbva-serene); color: var(--bbva-electric);
  display: flex; align-items: center; justify-content: center;
  font-size: 22px; font-weight: 700; margin: 0 0 var(--x) 0;
}
.custom-modal-card h3 { font-family: var(--font-title); color: var(--bbva-electric); font-size: 24px; line-height: 1.1; margin: 0 0 8px 0; }
.custom-modal-card p { color: var(--bbva-midnight); font-size: 14px; line-height: 1.6; margin: 0 0 24px 0; }

/* Detalle Expediente */
.nb-link {
  background: none; border: none; padding: 0;
  color: var(--bbva-electric); font-weight: 700; font-size: 13px; white-space: nowrap;
  text-decoration: underline; text-underline-offset: 3px; cursor: pointer;
  font-variant-numeric: tabular-nums;
}
.nb-link:hover { color: var(--bbva-midnight); }

.detalle-card {
  background: var(--bbva-sand); border-radius: var(--r-m);
  width: 100%; max-width: 960px; max-height: 92vh;
  display: flex; flex-direction: column; overflow: hidden;
  animation: modalPop 0.2s ease;
}
.detalle-header { background: var(--bbva-electric); padding: var(--x) 24px; display: flex; justify-content: space-between; align-items: center; gap: var(--x); }
.detalle-header h3 { margin: 0; font-family: var(--font-title); color: var(--bbva-sand); font-size: 24px; line-height: 1.1; }
.detalle-cerrar-x {
  width: 40px; height: 40px; border-radius: 50%;
  background: transparent; border: 1px solid rgba(247, 248, 248, 0.5);
  color: var(--bbva-sand); font-size: 22px; line-height: 1; cursor: pointer;
}
.detalle-cerrar-x:hover { background: var(--bbva-sand); color: var(--bbva-electric); }

.detalle-body { padding: 24px; overflow-y: auto; display: grid; grid-template-columns: 1fr 1fr; gap: var(--x); }
.detalle-bloque { background: var(--bbva-white); border: 1px solid var(--bbva-gray-2); border-radius: var(--r-m); padding: var(--x) 24px; }
.detalle-full { grid-column: 1 / -1; }
.detalle-bloque-titulo { font-family: var(--font-title); font-size: 18px; font-weight: 700; color: var(--bbva-electric); margin-bottom: var(--x); }
.detalle-grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--x); }
.detalle-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: var(--x); }

.detalle-campo { margin-bottom: 12px; }
.detalle-campo:last-child { margin-bottom: 0; }
.detalle-campo label { display: block; font-size: 12px; font-weight: 700; color: var(--bbva-gray-5); margin-bottom: 4px; }
.detalle-valor { font-size: 14px; color: var(--bbva-midnight); word-break: break-word; min-height: 21px; }
.detalle-grid-4 .detalle-valor { font-weight: 700; }

.detalle-tabla { margin-top: 0; }
.detalle-bloque .detalle-tabla th { position: static; padding: 8px 12px; font-size: 12px; }
.detalle-bloque .detalle-tabla td { padding: 8px 12px; font-size: 13px; }
.detalle-tabla .empty { padding: var(--x) !important; }
.detalle-aviso { margin-top: 12px; font-size: 13px; background: var(--aqua-bg); color: var(--bbva-midnight); padding: 8px 12px; border-radius: var(--r-s); }

.detalle-footer { padding: var(--x) 24px; background: var(--bbva-white); border-top: 1px solid var(--bbva-gray-2); display: flex; justify-content: space-between; align-items: center; gap: var(--x); flex-wrap: wrap; }
.detalle-nota { font-size: 12px; color: var(--bbva-gray-5); max-width: 520px; }
.detalle-acciones { display: flex; gap: 12px; }

/* ===================================================================== */
/* ADMINISTRACIÓN (pensada para alguien que no sabe de tecnología)       */
/* ===================================================================== */
.adm-vista { animation: aparecer 0.2s ease; }
.check-no { color: var(--bbva-gray-4); }

.adm-menu { display: grid; grid-template-columns: 1fr 1fr; gap: var(--x); }
.adm-opcion {
  display: flex; align-items: center; gap: var(--x); text-align: left;
  min-height: 112px; padding: 24px;
  background: var(--bbva-white); color: var(--bbva-midnight);
  border: 1px solid var(--bbva-gray-3); border-radius: var(--r-m);
  cursor: pointer; transition: border-color 0.15s, background 0.15s;
}
.adm-opcion:hover { border-color: var(--bbva-electric); background: #F4F5FC; }
.adm-opcion.secundaria { grid-column: 1 / -1; min-height: 72px; padding: var(--x) 24px; background: var(--bbva-sand); border-style: dashed; }
.adm-opcion.secundaria .adm-opcion-icono { width: 40px; height: 40px; background: var(--bbva-gray-2); }
.adm-opcion.secundaria b { font-size: 16px; }
.adm-opcion-icono {
  flex-shrink: 0; width: 56px; height: 56px; border-radius: 50%;
  background: var(--bbva-serene); color: var(--bbva-electric);
  display: flex; align-items: center; justify-content: center;
}
.adm-opcion-icono svg { width: 26px; height: 26px; }
.adm-opcion-texto { display: flex; flex-direction: column; gap: 4px; flex: 1; }
.adm-opcion-texto b { font-family: var(--font-title); font-size: 22px; line-height: 1.1; color: var(--bbva-electric); }
.adm-opcion-texto span { font-size: 14px; line-height: 1.5; color: var(--bbva-gray-5); }
.adm-opcion-dato { flex-shrink: 0; font-size: 13px; font-weight: 700; color: var(--bbva-electric); background: var(--bbva-sand); padding: 4px 12px; border-radius: 999px; }
.adm-opcion-dato:empty { display: none; }

.adm-cabecera { display: flex; justify-content: space-between; align-items: flex-start; gap: var(--x); flex-wrap: wrap; margin-bottom: var(--x); }
.adm-buscar { margin-bottom: var(--x); max-width: 480px; }

/* Lista de personas */
.adm-lista { display: flex; flex-direction: column; gap: 8px; }
.adm-persona {
  display: grid; grid-template-columns: 48px 1fr auto auto; align-items: center; gap: var(--x);
  padding: var(--x); border: 1px solid var(--bbva-gray-2); border-radius: var(--r-m); background: var(--bbva-white);
}
.adm-persona.inactiva { background: var(--bbva-sand); }
.adm-persona.inactiva .adm-persona-info b { color: var(--bbva-gray-5); }
.adm-avatar { width: 48px; height: 48px; font-size: 15px; }
.adm-persona.inactiva .adm-avatar { background: var(--bbva-gray-3); color: var(--bbva-gray-5); }
.adm-persona-info { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.adm-persona-info b { font-size: 15px; }
.adm-persona-info > span { font-size: 13px; color: var(--bbva-gray-5); overflow: hidden; text-overflow: ellipsis; }
.adm-tu { font-size: 12px; font-weight: 700; color: var(--bbva-electric); }
.adm-chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
.adm-chip { font-size: 12px; line-height: 1.4; padding: 2px 10px; border-radius: 999px; background: #EEF0FA; color: var(--bbva-electric); }
.adm-chip.todo { background: var(--bbva-electric); color: var(--bbva-sand); }
.adm-chip.nada { background: var(--bbva-gray-2); color: var(--bbva-gray-5); }
.badge.adm-off { background: var(--bbva-gray-2); color: var(--bbva-gray-5); }
.adm-persona-acciones { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
.adm-persona-acciones .btn-secondary, .adm-persona-acciones .btn-primary { min-height: 40px; padding: 8px var(--x); font-size: 13px; }
.adm-peligro { color: var(--err-ink) !important; }
.adm-confirmar { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 13px; font-weight: 700; }
.btn-peligro {
  min-height: 40px; padding: 8px var(--x); border-radius: 999px; cursor: pointer;
  background: var(--err-ink); color: var(--bbva-white); border: 1px solid var(--err-ink); font-weight: 700; font-size: 13px;
}
.btn-peligro:hover { background: #9E0808; }

/* Ventana de persona */
.adm-modal {
  background: var(--bbva-white); border-radius: var(--r-m);
  width: 100%; max-width: 760px; max-height: 92vh;
  display: flex; flex-direction: column; overflow: hidden; animation: modalPop 0.2s ease;
}
.adm-modal form { display: flex; flex-direction: column; min-height: 0; flex: 1; }
.adm-modal-body { padding: 24px; overflow-y: auto; display: flex; flex-direction: column; gap: 24px; }
.adm-paso { display: grid; grid-template-columns: 40px 1fr; gap: var(--x); }
.adm-paso-num {
  width: 40px; height: 40px; border-radius: 50%;
  background: var(--bbva-electric); color: var(--bbva-sand);
  display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 16px;
}
.adm-paso-cuerpo h4 { font-family: var(--font-title); font-size: 20px; line-height: 1.1; color: var(--bbva-electric); margin: 8px 0 12px; }
.adm-paso-cuerpo > label[for] { display: block; font-size: 13px; font-weight: 700; margin: 12px 0 8px; }
.adm-paso-cuerpo > label[for]:first-of-type { margin-top: 0; }
.adm-ayuda { margin: 8px 0 0; font-size: 13px; color: var(--bbva-gray-5); line-height: 1.5; }
.adm-sub { margin: var(--x) 0 8px; font-size: 13px; font-weight: 700; }
.adm-perfiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px; margin-top: 12px; }
.adm-perfil {
  display: flex; flex-direction: column; gap: 4px; text-align: left;
  min-height: 72px; padding: 12px var(--x);
  background: var(--bbva-white); color: var(--bbva-midnight);
  border: 1px solid var(--bbva-gray-3); border-radius: var(--r-s); cursor: pointer;
}
.adm-perfil b { font-size: 14px; color: var(--bbva-electric); }
.adm-perfil small { font-size: 12px; color: var(--bbva-gray-5); line-height: 1.4; }
.adm-perfil:hover { border-color: var(--bbva-electric); }
.adm-perfil.activo { border: 2px solid var(--bbva-electric); background: #EEF0FA; padding: 11px 15px; }
.adm-perfil.activo b::before { content: "✓ "; }
.adm-modulos { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.adm-modulo {
  display: flex; align-items: flex-start; gap: 12px;
  padding: 12px var(--x); border: 1px solid var(--bbva-gray-3); border-radius: var(--r-s);
  cursor: pointer; user-select: none; background: var(--bbva-white);
}
.adm-modulo input { margin-top: 2px; }
.adm-modulo span { display: flex; flex-direction: column; gap: 2px; }
.adm-modulo b { font-size: 14px; }
.adm-modulo small { font-size: 12px; color: var(--bbva-gray-5); line-height: 1.4; }
.adm-modulo:has(input:checked) { border-color: var(--bbva-electric); background: #EEF0FA; }
.adm-modulo:has(input:checked) b { color: var(--bbva-electric); }
.adm-modulos.bloqueado { opacity: 0.5; pointer-events: none; }
.adm-resumen { padding: 12px var(--x); border-radius: var(--r-s); background: var(--aqua-bg); font-size: 14px; line-height: 1.5; }
.adm-resumen.falta { background: var(--warn-bg); }

/* Interruptor sí/no */
.adm-switch { position: relative; display: flex; align-items: center; gap: 12px; cursor: pointer; font-size: 14px; line-height: 1.4; user-select: none; }
.adm-switch input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.adm-switch-ui {
  flex-shrink: 0; position: relative; width: 48px; height: 28px; border-radius: 999px;
  background: var(--bbva-gray-4); transition: background 0.15s;
}
.adm-switch-ui::after {
  content: ""; position: absolute; top: 3px; left: 3px; width: 22px; height: 22px; border-radius: 50%;
  background: var(--bbva-white); transition: transform 0.15s;
}
.adm-switch input:checked + .adm-switch-ui { background: var(--bbva-electric); }
.adm-switch input:checked + .adm-switch-ui::after { transform: translateX(20px); }
.adm-switch input:focus-visible + .adm-switch-ui { outline: 2px solid var(--bbva-serene-dark); outline-offset: 2px; }

/* Avisos */
.adm-avisos { display: grid; grid-template-columns: 1fr 1fr; gap: var(--x); }
.adm-aviso { border: 1px solid var(--bbva-gray-2); border-radius: var(--r-m); padding: 24px; background: var(--bbva-white); display: flex; flex-direction: column; gap: 12px; }
.adm-aviso.apagado { background: var(--bbva-sand); }
.adm-aviso-cab { display: flex; flex-direction: column; gap: 12px; }
.adm-aviso-pre { font-size: 13px; color: var(--bbva-gray-5); }
.adm-aviso h4 { font-family: var(--font-title); font-size: 20px; line-height: 1.15; color: var(--bbva-electric); margin: 2px 0 4px; }
.adm-aviso-div { font-size: 12px; color: var(--bbva-gray-5); }
.adm-aviso-label { font-size: 13px; font-weight: 700; }
.adm-correos { display: flex; flex-wrap: wrap; gap: 8px; }
.adm-correo {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 4px 4px 4px 12px; border-radius: 999px; background: #EEF0FA; color: var(--bbva-electric); font-size: 13px;
}
.adm-correo button {
  width: 24px; height: 24px; border-radius: 50%; border: none; background: transparent;
  color: var(--bbva-electric); font-size: 16px; line-height: 1; cursor: pointer;
}
.adm-correo button:hover { background: var(--bbva-white); color: var(--err-ink); }
.adm-vacio { font-size: 13px; color: var(--warn-ink); background: var(--warn-bg); padding: 6px 12px; border-radius: var(--r-s); }
.adm-agregar { display: flex; gap: 8px; }
.adm-agregar input { flex: 1; }
.adm-aviso-pie { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; min-height: 40px; border-top: 1px solid var(--bbva-gray-2); padding-top: 12px; }
.adm-estado { font-size: 13px; font-weight: 700; color: var(--bbva-gray-5); }
.adm-estado.ok { color: var(--ok-ink); }
.adm-estado.error { color: var(--err-ink); }
.adm-nuevo-aviso { margin-top: 24px; padding: 24px; border: 1px dashed var(--bbva-gray-4); border-radius: var(--r-m); background: var(--bbva-sand); }
.adm-nuevo-titulo { font-weight: 700; margin-bottom: 12px; }
.adm-nuevo-fila { display: flex; gap: 8px; flex-wrap: wrap; }
.adm-nuevo-fila select { flex: 1; min-width: 240px; }
.adm-detalles { margin-top: 12px; font-size: 13px; }
.adm-detalles summary { cursor: pointer; color: var(--bbva-electric); font-weight: 700; padding: 8px 0; }
.adm-detalles select { margin-top: 8px; max-width: 480px; }

/* Técnico */
.adm-alerta { margin: 8px 0 24px; padding: 12px var(--x); border-radius: var(--r-s); background: var(--warn-bg); color: var(--bbva-midnight); font-size: 14px; line-height: 1.5; }
.adm-link-boton { display: inline-flex; align-items: center; text-decoration: none; }

@media (max-width: 760px) {
  .adm-menu, .adm-avisos, .adm-modulos { grid-template-columns: 1fr; }
  .adm-persona { grid-template-columns: 48px 1fr; }
  .adm-persona-estado, .adm-persona-acciones { grid-column: 1 / -1; justify-content: flex-start; }
  .adm-opcion { min-height: 96px; padding: var(--x); }
  .adm-opcion-dato { display: none; }
  .adm-modal-body { padding: var(--x); }
  .adm-paso { grid-template-columns: 32px 1fr; gap: 12px; }
  .adm-paso-num { width: 32px; height: 32px; font-size: 14px; }
  .adm-agregar { flex-direction: column; }
}

/* ===================================================================== */
/* RESPONSIVE                                                            */
/* ===================================================================== */
@media (max-width: 1100px) {
  .filters { grid-template-columns: 1fr 1fr; }
  .filters .campo:first-child { grid-column: 1 / -1; }
  .dashboard-grid { grid-template-columns: 1fr 1fr; }
  .brand-sub { display: none; }
  .user-nombre { display: none; }
}
@media (max-width: 900px) {
  .notif-selector-container, .charts-container { grid-template-columns: 1fr; }
  .lista-tipos { columns: 1; }
}
@media (max-width: 760px) {
  .topbar { padding: 0 var(--x); gap: var(--x); }
  .user-rol { display: none; }
  .container { padding: var(--x); }
  .card { padding: 24px var(--x); }
  h2 { font-size: 26px; }
  .filters, .form-grid, .detalle-body, .detalle-grid-2 { grid-template-columns: 1fr; }
  .filters .consultar { width: 100%; }
  .detalle-grid-4 { grid-template-columns: 1fr 1fr; }
  .dashboard-grid { grid-template-columns: 1fr; }
  .detalle-acciones { width: 100%; }
  .detalle-acciones button { flex: 1; }
  .pagination-controls { flex-wrap: wrap; width: 100%; }
  .pagination-controls select { width: 100%; }
  .btn-pagina { white-space: nowrap; flex: 1; }
}
`;

// ---------------------------------------------------------------- HTML
const FRONT_CUERPO_ = String.raw`
  <!-- BARRA NAVEGACIÓN SUPERIOR BBVA -->
  <header class="topbar">
    <div class="brand">
      <span class="brand-logo" id="brandLogo">BBVA</span>
      <span class="brand-sub">Portal Único de<br>Retenciones Judiciales</span>
    </div>
    <nav class="nav">
      <button data-seccion="levantamientos" style="display:none;" onclick="mostrarSeccion('levantamientos', this)">Consulta de embargo</button>
      <button data-seccion="formularios" style="display:none;" onclick="mostrarSeccion('formularios', this)">Formularios</button>
      <button data-seccion="notificacion" style="display:none;" onclick="mostrarSeccion('notificacion', this)">Notificación</button>
      <button data-seccion="indicadores" style="display:none;" onclick="mostrarSeccion('indicadores', this)">Indicadores</button>
      <button data-seccion="administracion" style="display:none;" onclick="mostrarSeccion('administracion', this)">Administración</button>
    </nav>
    <button type="button" id="btnReclamos" class="btn-reclamos" style="display:none;" onclick="mostrarSeccion('reclamos', null)">Reclamos</button>
    <div class="user" id="usuario"><span class="user-nombre">Cargando...</span></div>
  </header>

  <!-- CONTENEDOR PRINCIPAL -->
  <main class="container">

    <!-- SECCIÓN LEVANTAMIENTOS -->
    <section id="levantamientos" class="section">
      <div class="card">
        <h2>Consulta de Embargo</h2>
        <div class="subtitle">Búsqueda sobre los casos del OS: <b>RECIBIDO</b> (ingresó y está pendiente de atención), <b>VIGENTE</b> (medida atendida y vigente) y <b>LEVANTADO</b> (levantamiento atendido).</div>

        <div class="filters">
          <label class="campo"><span>Expediente, resolución o NB</span>
            <input id="nb" placeholder="Ej: 00120-2026 o 202612011100001" onkeydown="if (event.key === 'Enter') consultar()"></label>
          <label class="campo"><span>Tipo de documento</span>
            <select id="tipoDoc">
              <option value="">Todos</option>
              <option value="DNI">DNI</option>
              <option value="RUC">RUC</option>
              <option value="CE">CE</option>
            </select></label>
          <label class="campo"><span>N° de documento</span>
            <input id="nroDoc" placeholder="Ej: 40000001" onkeydown="if (event.key === 'Enter') consultar()"></label>
          <label class="filtro-fecha" title="Día en que se efectuó el débito (cargo) en la cuenta del cliente">
            <span>Fecha de cargo</span>
            <input type="date" id="fechaCargo">
          </label>
          <button class="consultar" onclick="consultar()">Consultar</button>
        </div>
        <div class="aviso-protegido" id="avisoDocProtegido">En los casos recientes el OS guarda el documento del cliente <b>protegido</b>, así que no aparecen al buscar por N° de documento. Si no encuentras el caso, búscalo por expediente, resolución o NB.</div>

        <div class="table-container" id="tableContainerHistorico">
          <table class="tabla-embargo">
            <thead>
              <tr>
                <th class="th-sortable" onclick="ordenarHistorico('nb')">NB<span class="sort-arrow" id="arrow-nb"></span></th>
                <th class="th-sortable" onclick="ordenarHistorico('expediente')">Expediente<span class="sort-arrow" id="arrow-expediente"></span></th>
                <th class="th-sortable" onclick="ordenarHistorico('resolucion')">N° Resolución<span class="sort-arrow" id="arrow-resolucion"></span></th>
                <th class="th-sortable" onclick="ordenarHistorico('tipoResolucion')">Tipo<span class="sort-arrow" id="arrow-tipoResolucion"></span></th>
                <th class="th-sortable" onclick="ordenarHistorico('entidad')">Entidad<span class="sort-arrow" id="arrow-entidad"></span></th>
                <th class="th-sortable" onclick="ordenarHistorico('nombreCliente')">Cliente<span class="sort-arrow" id="arrow-nombreCliente"></span></th>
                <th class="th-sortable" onclick="ordenarHistorico('doi')">Documento<span class="sort-arrow" id="arrow-doi"></span></th>
                <th class="th-sortable num" onclick="ordenarHistorico('importe')">Importe<span class="sort-arrow" id="arrow-importe"></span></th>
                <th class="th-sortable" onclick="ordenarHistorico('estado')">Estado<span class="sort-arrow" id="arrow-estado"></span></th>
              </tr>
            </thead>
            <tbody id="tbodyHistorico">
              <tr><td colspan="9" class="empty">Cargando históricos...</td></tr>
            </tbody>
          </table>
        </div>

        <div class="pagination-bar" id="paginationBar" style="display:none;">
          <div class="pagination-info" id="paginationInfo"></div>
          <div class="pagination-controls">
            <select id="tamanioPaginaSelect" onchange="cambiarTamanioPagina_()">
              <option value="25">25 por página</option>
              <option value="50">50 por página</option>
              <option value="100">100 por página</option>
            </select>
            <button type="button" class="btn-pagina" id="btnPaginaAnterior" onclick="irPaginaAnterior_()">‹ Anterior</button>
            <span class="pagination-page" id="paginationPage"></span>
            <button type="button" class="btn-pagina" id="btnPaginaSiguiente" onclick="irPaginaSiguiente_()">Siguiente ›</button>
          </div>
        </div>
      </div>
    </section>

    <!-- SECCIÓN FORMULARIOS -->
    <section id="formularios" class="section">
      <div class="card">
        <h2>Registro de Solicitudes</h2>
        <div class="subtitle">
          En este formulario podrás registrar los siguientes tipos de solicitudes:
          <ul id="listaTiposSolicitud" class="lista-tipos"></ul>
        </div>
        <button type="button" class="consultar" id="btnAbrirFormSolicitud" onclick="abrirFormularioSolicitud()">Registrar una solicitud</button>

        <!-- Formulario de solicitudes (reemplaza al Google Form) -->
        <form id="formSolicitud" class="form-portal" style="display:none;" onsubmit="registrarSolicitud(event)">
          <div class="form-grid">
            <h3 class="form-seccion">1. Datos del ejecutivo</h3>
            <div class="form-group form-full">
              <label for="solEjecutivo">NOMBRES Y APELLIDOS DEL EJECUTIVO / ASESOR *</label>
              <input id="solEjecutivo" class="form-control" required>
            </div>
            <div class="form-group">
              <label for="solAreaBanca">ÁREA / BANCA *</label>
              <select id="solAreaBanca" class="form-control" data-opciones="areaBanca" required></select>
            </div>
            <div class="form-group">
              <label for="solDivision">DIVISIÓN *</label>
              <select id="solDivision" class="form-control" data-opciones="division" onchange="actualizarDivisionOtro_()" required></select>
            </div>
            <div class="form-group form-full" id="grupoDivisionOtro" style="display:none;">
              <label for="solDivisionOtro">INDICA TU ÁREA O DIVISIÓN *</label>
              <input id="solDivisionOtro" class="form-control" placeholder="Ej: Anticipa">
            </div>

            <h3 class="form-seccion">2. Datos del cliente</h3>
            <div class="form-group form-full">
              <label for="solQuienSolicita">¿QUIÉN SOLICITA LA OPERATIVA? *</label>
              <select id="solQuienSolicita" class="form-control" data-opciones="quienSolicita" required></select>
            </div>
            <div class="form-group">
              <label for="solCodigoCentral">CÓDIGO CENTRAL *</label>
              <input id="solCodigoCentral" class="form-control" required>
            </div>
            <div class="form-group">
              <label for="solTipoDocumento">TIPO DE DOCUMENTO *</label>
              <select id="solTipoDocumento" class="form-control" data-opciones="tiposDocumento" required></select>
            </div>
            <div class="form-group">
              <label for="solNumeroDocumento">NÚMERO DE DOCUMENTO *</label>
              <input id="solNumeroDocumento" class="form-control" required>
            </div>
            <div class="form-group">
              <label for="solTitular">NOMBRES Y APELLIDOS / RAZÓN SOCIAL *</label>
              <input id="solTitular" class="form-control" required>
            </div>

            <h3 class="form-seccion">3. Datos de la solicitud</h3>
            <div class="form-group form-full">
              <label for="solTipoSolicitud">TIPO DE SOLICITUD *</label>
              <select id="solTipoSolicitud" class="form-control" data-opciones="tiposSolicitud" onchange="aplicarReglasSolicitud_()" required></select>
            </div>
            <div class="form-group form-full" id="grupoCuenta" style="display:none;">
              <label for="solNumeroCuenta">NÚMERO DE CUENTA BANCARIA</label>
              <input id="solNumeroCuenta" class="form-control">
              <ul id="ayudaNumeroCuenta" class="form-ayuda"></ul>
            </div>
            <div class="form-group form-full" id="grupoMotivo" style="display:none;">
              <label for="solTipoMotivo">TIPO DE MOTIVO</label>
              <select id="solTipoMotivo" class="form-control" data-opciones="tipoMotivo"></select>
            </div>
            <div class="form-group form-full" id="grupoSustento" style="display:none;">
              <label>ADJUNTAR SUSTENTOS</label>
              <div class="dropzone" onclick="document.getElementById('solArchivos').click()">
                <p>Seleccione uno o varios archivos (PDF/JPG/PNG)</p>
                <small id="solNombreArchivos">Ningún archivo seleccionado</small>
                <input type="file" id="solArchivos" accept=".pdf,.jpg,.jpeg,.png" multiple style="display:none;" onchange="actualizarNombresArchivos(this, 'solNombreArchivos')" />
              </div>
            </div>
          </div>
          <div class="form-acciones">
            <button type="button" class="btn-secondary" onclick="cerrarFormularioSolicitud()">Cancelar</button>
            <button type="submit" id="btnEnviarSolicitud" class="btn-primary">Enviar solicitud</button>
          </div>
        </form>
      </div>

      <div class="card">
        <h2>Consulta de Solicitudes</h2>
        <div class="subtitle">Solo ves las solicitudes que registraste tú.</div>
        <div class="filters">
          <label class="campo"><span>Tipo de solicitud</span>
            <select id="tipoSolicitud" data-filtro="tiposSolicitud">
              <option value="">Todos</option>
            </select></label>
          <label class="campo"><span>Código Central</span>
            <input id="codCliente" placeholder="Ej: 10000001"></label>
          <label class="campo"><span>Tipo de documento</span>
            <select id="tipoDocumento" data-filtro="tiposDocumento">
              <option value="">Todos</option>
            </select></label>
          <label class="campo"><span>N° de documento</span>
            <input id="nroDocumento" placeholder="Ej: 40000001"></label>
          <button class="consultar" onclick="consultarSolicitudes()">Consultar</button>
        </div>

        <div class="table-container">
          <table>
            <thead>
              <tr>
                <th>Fecha solicitud</th>
                <th>Solicitante</th>
                <th>Código Central</th>
                <th>Documento</th>
                <th>Titular</th>
                <th>Tipo Solicitud</th>
                <th>Estado</th>
                <th>Comentarios</th>
                <th>Fecha Respuesta</th>
              </tr>
            </thead>
            <tbody id="tbodySolicitudes">
              <tr><td colspan="9" class="empty">Realiza una búsqueda para ver resultados.</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

 <!-- PESTAÑA: NOTIFICACIÓN -->
<div id="notificacion" class="section">

  <!-- SELECTOR DE TARJETAS -->
  <div id="notifSelector" class="notif-selector-container">
    <div class="notif-card">
      <div class="notif-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/></svg></div>
      <h3>Envío de cargos</h3>
      <p>Este canal es <b>EXCLUSIVO</b> para adjuntar la <b>constancia de la presentación de la derivación realizada.</b></p>
      <button type="button" class="notif-card-btn active" onclick="mostrarFormularioCargos()">¿Necesitas enviar un cargo de presentación a Retenciones Judiciales?</button>
      <span class="notif-card-sub"><b>Recuerda:</b> Todo documento diferente que sea registrado por esta vía <b>NO SERÁ TRAMITADO.</b></span>
      <div class="notif-card-links">
        <button type="button" class="notif-card-link" onclick="verEjemploNotificacion('cargos')">Ver ejemplo</button>
      </div>
    </div>

    <div class="notif-card">
      <div class="notif-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><path d="M12 4v11"/><path d="M8 11l4 4 4-4"/></svg></div>
      <h3>Derivación de oficios</h3>
      <p>Si recibiste documentación por parte de la autoridad por un tema de Retenciones Judiciales. <b>Ingrésalo aquí.</b></p>
      <button type="button" class="notif-card-btn active" onclick="mostrarFormularioNotificacion()">¿Recibiste una notificación de la autoridad?</button>
      <span class="notif-card-sub"><b>Recuerda:</b> Todo documento diferente que sea registrado por esta vía <b>NO SERÁ TRAMITADO.</b></span>
      <div class="notif-card-links">
        <button type="button" class="notif-card-link" onclick="verEjemploNotificacion('oficios')">Ver ejemplo</button>
      </div>
    </div>

    <div class="notif-card">
      <div class="notif-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></div>
      <h3>Procesos de colaboradores</h3>
      <p>Si recibiste documentación de la autoridad sobre un proceso en contra de un colaborador por un tema de Retenciones Judiciales. <b>Ingrésalo aquí.</b></p>
      <button type="button" class="notif-card-btn active" onclick="mostrarFormularioColaboradores()">¿Recibiste una notificación sobre un proceso de un colaborador?</button>
      <span class="notif-card-sub"><b>Recuerda:</b> Todo documento diferente que sea registrado por esta vía <b>NO SERÁ TRAMITADO.</b></span>
      <div class="notif-card-links">
        <button type="button" class="notif-card-link" onclick="verEjemploNotificacion('colaboradores')">Ver ejemplo</button>
      </div>
    </div>
  </div>

  <!-- FORMULARIO DE DERIVACIÓN DE OFICIOS (oculto hasta seleccionar la tarjeta) -->
  <div id="notifFormWrapper" class="card-notificacion-container" style="display:none;">
    <button type="button" class="btn-volver" onclick="volverASelectorNotificacion()"><span class="btn-volver-icon">&larr;</span> Volver</button>
    <div class="card-notificacion">
      <h3>Cargar nuevo oficio</h3>

      <form id="formNotificaciones" onsubmit="registrarNotificacion(event)">
      <!-- 0. Código de Oficina -->
      <div class="form-group">
        <label for="notifCodigoOficina">CÓDIGO DE OFICINA</label>
        <input type="text" id="notifCodigoOficina" class="form-control" placeholder="Ej: 0123"
          inputmode="numeric" pattern="\d{4}" maxlength="4" minlength="4"
          title="Debe contener exactamente 4 dígitos numéricos"
          oninput="this.value = this.value.replace(/\D/g,'').slice(0,4)" required>
      </div>

      <!-- 1. Entidad Ordenante -->
      <div class="form-group">
        <label for="notifEntidadOrdenante">ENTIDAD ORDENANTE</label>
        <select id="notifEntidadOrdenante" class="form-control" data-opciones="entidadOrdenante" required></select>
      </div>

      <!-- 2. Tipo de Documento -->
      <div class="form-group">
        <label for="notifTipoDocumento">TIPO DE DOCUMENTO</label>
        <select id="notifTipoDocumento" class="form-control" data-opciones="tipoDocNotificacion" required></select>
      </div>

      <!-- 3. Adjuntar Archivo -->
      <div class="form-group">
        <label>CARGO / OFICIO ESCANEADO</label>
        <div class="dropzone" onclick="document.getElementById('archivoCargo').click()">
          <p>Arrastre aquí el oficio escaneado (PDF/JPG)</p>
          <small id="nombreArchivo">Ningún archivo seleccionado</small>
          <input type="file" id="archivoCargo" accept=".pdf,.jpg,.jpeg,.png" style="display:none;" onchange="actualizarNombreArchivo(this)" />
        </div>
      </div>

      <button type="submit" id="btnEnviarNotif" class="btn-primary-bbva">Enviar</button>
    </form>
    </div>
  </div>

  <!-- FORMULARIO DE ENVÍO DE CARGOS (oculto hasta seleccionar la tarjeta) -->
  <div id="cargosFormWrapper" class="card-notificacion-container" style="display:none;">
    <button type="button" class="btn-volver" onclick="volverASelectorNotificacion()"><span class="btn-volver-icon">&larr;</span> Volver</button>
    <div class="card-notificacion">
      <h3>Enviar cargo de presentación</h3>

      <form id="formCargos" onsubmit="registrarCargo(event)">
        <div class="form-group">
          <label for="cargoCodigoOficina">CÓDIGO DE OFICINA</label>
          <input type="text" id="cargoCodigoOficina" class="form-control" placeholder="Ej: 0123"
            inputmode="numeric" pattern="\d{4}" maxlength="4" minlength="4"
            title="Debe contener exactamente 4 dígitos numéricos"
            oninput="this.value = this.value.replace(/\D/g,'').slice(0,4)" required>
        </div>

        <div class="form-group">
          <label>CARGO ESCANEADO</label>
          <div class="dropzone" onclick="document.getElementById('archivoCargoEnvio').click()">
            <p>Arrastre aquí el cargo escaneado (PDF/JPG)</p>
            <small id="nombreArchivoCargoEnvio">Ningún archivo seleccionado</small>
            <input type="file" id="archivoCargoEnvio" accept=".pdf,.jpg,.jpeg,.png" style="display:none;" onchange="actualizarNombreArchivoGenerico(this, 'nombreArchivoCargoEnvio')" />
          </div>
        </div>

        <button type="submit" id="btnEnviarCargo" class="btn-primary-bbva">Enviar</button>
      </form>
    </div>
  </div>

  <!-- FORMULARIO DE PROCESOS DE COLABORADORES (oculto hasta seleccionar la tarjeta) -->
  <div id="colaboradoresFormWrapper" class="card-notificacion-container" style="display:none;">
    <button type="button" class="btn-volver" onclick="volverASelectorNotificacion()"><span class="btn-volver-icon">&larr;</span> Volver</button>
    <div class="card-notificacion">
      <h3>Notificación de proceso de colaborador</h3>

      <form id="formColaboradores" onsubmit="registrarColaborador(event)">
        <div class="form-group">
          <label for="colaboradorCodigoOficina">CÓDIGO DE OFICINA</label>
          <input type="text" id="colaboradorCodigoOficina" class="form-control" placeholder="Ej: 0123"
            inputmode="numeric" pattern="\d{4}" maxlength="4" minlength="4"
            title="Debe contener exactamente 4 dígitos numéricos"
            oninput="this.value = this.value.replace(/\D/g,'').slice(0,4)" required>
        </div>

        <div class="form-group">
          <label>DOCUMENTO ESCANEADO</label>
          <div class="dropzone" onclick="document.getElementById('archivoColaborador').click()">
            <p>Arrastre aquí el documento escaneado (PDF/JPG)</p>
            <small id="nombreArchivoColaborador">Ningún archivo seleccionado</small>
            <input type="file" id="archivoColaborador" accept=".pdf,.jpg,.jpeg,.png" style="display:none;" onchange="actualizarNombreArchivoGenerico(this, 'nombreArchivoColaborador')" />
          </div>
        </div>

        <button type="submit" id="btnEnviarColaborador" class="btn-primary-bbva">Enviar</button>
      </form>
    </div>
  </div>
</div>

    <!-- SECCIÓN RECLAMOS (solo personal de Reclamos y administradores) -->
    <section id="reclamos" class="section">
      <div class="card">
        <h2>Registro de consultas de Reclamos</h2>
        <div class="subtitle">Registra aquí las consultas de clientes recibidas por el área de Reclamos. El equipo de Retenciones las revisará directamente. El sustento es <b>obligatorio</b>.</div>
        <form id="formReclamo" class="form-portal" onsubmit="registrarReclamo(event)">
          <div class="form-grid">
            <div class="form-group">
              <label for="recSolicitante">¿QUIÉN SOLICITA LA CONSULTA? *</label>
              <select id="recSolicitante" class="form-control" data-opciones="reclamoSolicitante" required></select>
            </div>
            <div class="form-group">
              <label for="recCodigoCentral">CÓDIGO CENTRAL DEL CLIENTE *</label>
              <input id="recCodigoCentral" class="form-control" required>
            </div>
            <div class="form-group">
              <label for="recTipoDocumento">TIPO DE DOCUMENTO *</label>
              <select id="recTipoDocumento" class="form-control" data-opciones="tiposDocumento" required></select>
            </div>
            <div class="form-group">
              <label for="recNumeroDocumento">NÚMERO DE DOCUMENTO *</label>
              <input id="recNumeroDocumento" class="form-control" required>
            </div>
            <div class="form-group form-full">
              <label for="recTitular">NOMBRES Y APELLIDOS / RAZÓN SOCIAL *</label>
              <input id="recTitular" class="form-control" required>
            </div>
            <div class="form-group form-full">
              <label for="recConsulta">DETALLE DE LA CONSULTA *</label>
              <textarea id="recConsulta" class="form-control form-textarea" rows="7" placeholder="Describe la consulta del cliente con el mayor detalle posible..." required></textarea>
            </div>
            <div class="form-group form-full">
              <label>DOCUMENTOS O SUSTENTOS *</label>
              <div class="dropzone" onclick="document.getElementById('recArchivos').click()">
                <p>Seleccione uno o varios archivos (PDF/JPG/PNG)</p>
                <small id="recNombreArchivos">Ningún archivo seleccionado</small>
                <input type="file" id="recArchivos" accept=".pdf,.jpg,.jpeg,.png" multiple style="display:none;" onchange="actualizarNombresArchivos(this, 'recNombreArchivos')" />
              </div>
            </div>
          </div>
          <div class="form-acciones">
            <button type="submit" id="btnEnviarReclamo" class="btn-primary">Registrar consulta</button>
          </div>
        </form>
      </div>
    </section>

    <!-- SECCIÓN INDICADORES -->
    <section id="indicadores" class="section">
      <div class="dashboard-grid">
        <div class="kpi-card blue"><span class="kpi-title">Levantamientos del mes</span><span id="kpi-mes" class="kpi-value">...</span></div>
        <div class="kpi-card green"><span class="kpi-title">Cumplimiento ANS</span><span id="kpi-ans" class="kpi-value">...</span></div>
        <div class="kpi-card yellow"><span class="kpi-title">Casos críticos (día <span id="kpiDiasCritico"></span>)</span><span id="kpi-criticos" class="kpi-value">...</span></div>
        <div class="kpi-card red"><span class="kpi-title">Observados pendientes</span><span id="kpi-observados" class="kpi-value">...</span></div>
      </div>

      <div class="charts-container">
        <div class="chart-box">
          <div class="chart-header">Volumen anual histórico</div>
          <div id="bar-chart-container" class="bar-chart-mock"></div>
          <p class="chart-fuente">Fuente: Sheet de indicadores del OS</p>
        </div>

        <div class="chart-box">
          <div class="chart-header">Distribución por entidades</div>
          <div id="sector-chart-container" style="display: flex; gap: 40px; align-items: center; justify-content: center; height: 220px;"></div>
          <p class="chart-fuente">Fuente: Sheet de indicadores del OS</p>
        </div>
      </div>
    </section>

    <!-- SECCIÓN ADMINISTRACIÓN (solo administradores). Pensada para usarse sin saber de tecnología. -->
    <section id="administracion" class="section">
      <div class="card">

        <!-- Inicio: tres opciones grandes -->
        <div id="admInicio" class="adm-vista">
          <h2>Administración</h2>
          <div class="subtitle">¿Qué quieres hacer?</div>
          <div class="adm-menu">
            <button type="button" class="adm-opcion" onclick="irAdmin_('admPersonas')">
              <span class="adm-opcion-icono" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.5c2.5 0 4.2 1.6 5 4.5"/></svg></span>
              <span class="adm-opcion-texto"><b>Personas</b><span>Dar o quitar acceso al portal y elegir qué puede usar cada persona.</span></span>
              <span class="adm-opcion-dato" id="admResumenPersonas"></span>
            </button>
            <button type="button" class="adm-opcion" onclick="irAdmin_('admAvisos')">
              <span class="adm-opcion-icono" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6l8.5 7 8.5-7"/></svg></span>
              <span class="adm-opcion-texto"><b>Avisos por correo</b><span>Elegir quién recibe un correo cuando llega una solicitud.</span></span>
              <span class="adm-opcion-dato" id="admResumenAvisos"></span>
            </button>
            <button type="button" class="adm-opcion secundaria" onclick="irAdmin_('admTecnico')">
              <span class="adm-opcion-icono" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg></span>
              <span class="adm-opcion-texto"><b>Configuración técnica</b><span>Solo si te lo pide soporte.</span></span>
            </button>
          </div>
        </div>

        <!-- Personas -->
        <div id="admPersonas" class="adm-vista" style="display:none;">
          <button type="button" class="btn-volver" onclick="irAdmin_('admInicio')"><span class="btn-volver-icon">&larr;</span> Volver</button>
          <div class="adm-cabecera">
            <div>
              <h2>Personas</h2>
              <div class="subtitle">Aquí están todas las personas que pueden entrar al portal.</div>
            </div>
            <button type="button" class="btn-primary" onclick="abrirPersona_(-1)">+ Agregar persona</button>
          </div>
          <input id="admBuscar" class="adm-buscar" placeholder="Buscar por nombre o correo" oninput="pintarPersonas_()" autocomplete="off">
          <div id="admListaPersonas" class="adm-lista"><div class="empty">Cargando...</div></div>
        </div>

        <!-- Avisos por correo -->
        <div id="admAvisos" class="adm-vista" style="display:none;">
          <button type="button" class="btn-volver" onclick="irAdmin_('admInicio')"><span class="btn-volver-icon">&larr;</span> Volver</button>
          <h2>Avisos por correo</h2>
          <div class="subtitle">Cuando alguien registra una solicitud, el portal envía un correo a estas personas. Los cambios se guardan solos.</div>
          <div id="admListaAvisos" class="adm-avisos"><div class="empty">Cargando...</div></div>
          <div class="adm-nuevo-aviso">
            <div class="adm-nuevo-titulo">¿Quieres avisos para otro tipo de solicitud?</div>
            <div class="adm-nuevo-fila">
              <select id="admNuevoTipo" aria-label="Tipo de solicitud"></select>
              <button type="button" class="btn-secondary" onclick="agregarTipoAviso_()">+ Agregar aviso</button>
            </div>
            <details class="adm-detalles">
              <summary>Avisar solo para una división (opcional)</summary>
              <select id="admNuevoDivision" aria-label="División"></select>
            </details>
          </div>
        </div>

        <!-- Configuración técnica -->
        <div id="admTecnico" class="adm-vista" style="display:none;">
          <button type="button" class="btn-volver" onclick="irAdmin_('admInicio')"><span class="btn-volver-icon">&larr;</span> Volver</button>
          <h2>Configuración técnica</h2>
          <div class="adm-alerta">Esto normalmente <b>no se toca</b>. Cámbialo solo si te lo pide soporte. Puedes pegar el link completo del Sheet o de la carpeta.</div>
          <form id="formAdminConfig" onsubmit="guardarConfigAdmin(event)">
            <div id="admConfigCampos"></div>
            <div class="form-acciones">
              <a id="adminLinkSheet" href="#" target="_blank" class="btn-secondary adm-link-boton">Abrir el Sheet de Administración</a>
              <button type="submit" class="btn-primary" id="btnGuardarConfig">Guardar cambios</button>
            </div>
          </form>
        </div>
      </div>

      <!-- Ventana: agregar o cambiar una persona -->
      <div id="modalPersona" class="custom-modal-backdrop" style="display:none;" onclick="if (event.target === this) cerrarPersona_()">
        <div class="adm-modal" role="dialog" aria-labelledby="admPersonaTitulo">
          <div class="detalle-header">
            <h3 id="admPersonaTitulo">Agregar persona</h3>
            <button type="button" class="detalle-cerrar-x" onclick="cerrarPersona_()" aria-label="Cerrar">&times;</button>
          </div>
          <form id="formPersona" onsubmit="guardarPersona_(event)">
            <div class="adm-modal-body">
              <div class="adm-paso">
                <div class="adm-paso-num">1</div>
                <div class="adm-paso-cuerpo">
                  <h4>¿Quién es?</h4>
                  <label for="admCorreo">Correo</label>
                  <input id="admCorreo" placeholder="nombre.apellido@bbva.com" oninput="sugerirNombre_()" onblur="completarCorreo_()" autocomplete="off" required>
                  <p class="adm-ayuda">Puedes escribir solo <b>nombre.apellido</b>: agregamos @bbva.com.</p>
                  <label for="admNombre">Nombre</label>
                  <input id="admNombre" placeholder="Se completa solo" autocomplete="off">
                </div>
              </div>

              <div class="adm-paso">
                <div class="adm-paso-num">2</div>
                <div class="adm-paso-cuerpo">
                  <h4>¿Qué va a usar?</h4>
                  <p class="adm-ayuda">Elige el perfil que más se parece a su trabajo. Si ninguno encaja, marca las opciones una por una.</p>
                  <div id="admPerfiles" class="adm-perfiles"></div>
                  <div class="adm-sub">Opciones que tendrá:</div>
                  <div id="admModulos" class="adm-modulos"></div>
                </div>
              </div>

              <div class="adm-paso">
                <div class="adm-paso-num">3</div>
                <div class="adm-paso-cuerpo">
                  <h4>¿Será administrador?</h4>
                  <label class="adm-switch">
                    <input type="checkbox" id="admAdmin" onchange="actualizarResumenPersona_()">
                    <span class="adm-switch-ui" aria-hidden="true"></span>
                    <span>Sí. Podrá entrar a esta Administración y usar todo el portal.</span>
                  </label>
                </div>
              </div>

              <div class="adm-resumen" id="admResumen"></div>
            </div>
            <div class="detalle-footer">
              <span class="detalle-nota">Los cambios se ven en máximo 5 minutos.</span>
              <div class="detalle-acciones">
                <button type="button" class="btn-secondary" onclick="cerrarPersona_()">Cancelar</button>
                <button type="submit" class="btn-primary" id="btnGuardarUsuario">Guardar</button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </section>

  </main>

<!-- Modal Detalle Expediente (se abre al hacer clic en el NB) -->
<div id="modalDetalle" class="custom-modal-backdrop" style="display: none;" onclick="if (event.target === this) cerrarDetalleExpediente()">
  <div class="detalle-card" role="dialog" aria-labelledby="detalleTitulo">
    <div class="detalle-header">
      <h3 id="detalleTitulo">Detalle Expediente</h3>
      <button type="button" class="detalle-cerrar-x" onclick="cerrarDetalleExpediente()" aria-label="Cerrar">&times;</button>
    </div>
    <div class="detalle-body" id="detalleBody"></div>
    <div class="detalle-footer">
      <span class="detalle-nota">El PDF se puede compartir con el cliente: incluye solo el monto del embargo, sin cargos, abonos, cheques ni la situación.</span>
      <div class="detalle-acciones">
        <button type="button" class="btn-secondary" onclick="cerrarDetalleExpediente()">Cerrar</button>
        <button type="button" class="btn-primary" id="btnImprimirDetalle" onclick="imprimirExpediente()">Descargar PDF</button>
      </div>
    </div>
  </div>
</div>

<!-- Modal Personalizado BBVA -->
<div id="modalExito" class="custom-modal-backdrop" style="display: none;">
  <div class="custom-modal-card">
    <div class="modal-icon-check">✓</div>
    <h3 id="modalTitulo">¡Registro Exitoso!</h3>
    <p id="modalMensaje">La notificación fue guardada y el cargo se subió a Google Drive con éxito.</p>
    <button onclick="cerrarModalExito()" class="btn-primary-bbva">Aceptar</button>
  </div>
</div>
`;

// ---------------------------------------------------------------- JS DEL NAVEGADOR
const FRONT_SCRIPT_ = String.raw`
  // Variables globales seguras
  let USUARIO_ACTUAL = null;

  // Funciones utilitarias limpias para no romper el HTML
  function escapeHtml(text) {
    return String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  // Inicialización al cargar la página
  // Secciones del portal y el módulo que habilita cada una
  const SECCION_MODULO_ = {
    levantamientos: 'embargo',
    formularios: 'solicitudes',
    notificacion: 'notificacion',
    indicadores: 'indicadores',
    reclamos: 'reclamos',
    administracion: 'admin'
  };

  function tieneSeccion_(id) {
    if (!USUARIO_ACTUAL || !USUARIO_ACTUAL.autorizado) return false;
    const modulo = SECCION_MODULO_[id];
    if (modulo === 'admin') return !!USUARIO_ACTUAL.admin;
    return !!(USUARIO_ACTUAL.modulos && USUARIO_ACTUAL.modulos[modulo]);
  }

  // Inicialización al cargar la página
  // Nombre, iniciales y rol en la barra superior
  function pintarUsuario_(usuario) {
    const nombre = usuario.autorizado ? (usuario.nombre || usuario.correo) : (usuario.correo || 'Sin acceso');
    const iniciales = String(nombre).split(/[\s@._-]+/).filter(Boolean).slice(0, 2)
      .map(function(p) { return p.charAt(0).toUpperCase(); }).join('');
    document.getElementById('usuario').innerHTML =
      '<span class="user-avatar" aria-hidden="true">' + escapeHtml(iniciales) + '</span>' +
      '<span class="user-nombre" title="' + escapeHtml(usuario.correo) + '">' + escapeHtml(nombre) + '</span>' +
      (usuario.admin ? '<span class="user-rol">Administrador</span>' : '');
  }

  // Logo oficial (ADMINISTRACIÓN > Configuración técnica > LOGO_URL). Sin logo se deja el texto.
  function pintarLogo_() {
    if (!CONFIG_FORM_.logoUrl) return;
    const img = new Image();
    img.alt = 'BBVA';
    img.onload = function() {
      const caja = document.getElementById('brandLogo');
      caja.innerHTML = '';
      caja.appendChild(img);
    };
    img.src = CONFIG_FORM_.logoUrl;
  }

  // Dato cifrado en el OS: se muestra un candado en lugar del texto «AES1:...»
  const ICONO_CANDADO_ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  function datoProtegido_() {
    return '<span class="protegido" title="El OS guarda este dato cifrado. Consúltalo en el OS.">' + ICONO_CANDADO_ + 'Protegido</span>';
  }

  function celdaTexto_(valor, protegido, clase) {
    if (protegido && !valor) return datoProtegido_();
    if (!valor) return '<span class="check-no">—</span>';
    return '<span class="' + (clase || '') + '" title="' + escapeHtml(valor) + '">' + escapeHtml(valor) + '</span>';
  }

  window.onload = function() {
  prepararFormularios_();
  pintarLogo_();

  google.script.run
    .withSuccessHandler(function(usuario) {
      USUARIO_ACTUAL = usuario;

      pintarUsuario_(usuario);

      if (!usuario.autorizado) {
        document.querySelector('.container').innerHTML =
          '<div class="card empty">' +
            '<h2>Acceso no habilitado</h2>' +
            '<p>Tu usuario no tiene permisos para ingresar a esta aplicación. Solicítalo al administrador del portal.</p>' +
          '</div>';

        document.querySelector('.nav').style.display = 'none';
        return;
      }

      aplicarPermisos(usuario);
    })
    .withFailureHandler(function(error) {
      document.querySelector('.container').innerHTML =
        '<div class="card empty">' +
          '<h2>No se pudo validar el acceso</h2>' +
          '<p>' + escapeHtml(error.message || 'Error desconocido') + '</p>' +
        '</div>';
    })
    .obtenerUsuarioAcceso();
};

// Muestra solo las pestañas de los módulos habilitados y abre la primera.
function aplicarPermisos(usuario) {
  let primera = null;
  document.querySelectorAll('.nav button[data-seccion]').forEach(function(btn) {
    const visible = tieneSeccion_(btn.getAttribute('data-seccion'));
    btn.style.display = visible ? '' : 'none';
    if (visible && !primera) primera = btn;
  });
  document.getElementById('btnReclamos').style.display = tieneSeccion_('reclamos') ? '' : 'none';

  // La opción «Solicitudes CAF» solo aparece para quienes tienen el módulo CAF
  if (!usuario.modulos.caf) {
    ['solTipoSolicitud', 'tipoSolicitud'].forEach(function(id) {
      const select = document.getElementById(id);
      if (!select) return;
      Array.prototype.slice.call(select.options).forEach(function(o) {
        if (o.value === CONFIG_FORM_.tipoCaf) o.remove();
      });
    });
    document.querySelectorAll('#listaTiposSolicitud li').forEach(function(li) {
      if (li.textContent === CONFIG_FORM_.tipoCaf) li.remove();
    });
  }

  if (primera) {
    mostrarSeccion(primera.getAttribute('data-seccion'), primera);
  } else if (tieneSeccion_('reclamos')) {
    mostrarSeccion('reclamos', null);
  }
}

// Llena las listas desplegables con las opciones de CONFIGURACIÓN (CONFIG_FORM_, ver Code.gs).
// Si una lista está vacía, el campo se convierte en texto libre.
function prepararFormularios_() {
  const config = (typeof CONFIG_FORM_ !== 'undefined') ? CONFIG_FORM_ : {};

  document.querySelectorAll('select[data-opciones]').forEach(function(select) {
    const opciones = config[select.getAttribute('data-opciones')] || [];

    if (opciones.length === 0) {
      const input = document.createElement('input');
      input.id = select.id;
      input.className = select.className;
      input.required = select.required;
      select.parentNode.replaceChild(input, select);
      return;
    }

    select.innerHTML = '<option value="" disabled selected>Seleccione...</option>' +
      opciones.map(function(o) { return '<option value="' + escapeHtml(o) + '">' + escapeHtml(o) + '</option>'; }).join('');
  });

  // Filtros de «Consulta de Solicitudes»: conservan su primera opción y muestran un nombre corto
  document.querySelectorAll('select[data-filtro]').forEach(function(select) {
    const opciones = config[select.getAttribute('data-filtro')] || [];
    select.innerHTML += opciones.map(function(o) {
      const corto = o.replace(/^(Operativa|Consulta) vinculada - /, '').replace(/\s*\(.*\)$/, '');
      return '<option value="' + escapeHtml(o) + '">' + escapeHtml(corto) + '</option>';
    }).join('');
  });

  const lista = document.getElementById('listaTiposSolicitud');
  if (lista) {
    lista.innerHTML = (config.tiposSolicitud || []).map(function(t) { return '<li>' + escapeHtml(t) + '</li>'; }).join('');
  }

  document.getElementById('ayudaNumeroCuenta').innerHTML = (config.ayudaNumeroCuenta || [])
    .map(function(t) { return '<li>' + escapeHtml(t) + '</li>'; }).join('');
  document.getElementById('kpiDiasCritico').textContent = config.diasCasoCritico;

  aplicarReglasSolicitud_();
}

// Reglas de un Tipo de Solicitud: las de por defecto más lo específico de ese tipo.
function reglasSolicitud_(tipo) {
  return Object.assign({}, CONFIG_FORM_.reglasPorDefecto, CONFIG_FORM_.reglasPorTipo[tipo] || {});
}

// Muestra u oculta un campo condicional y marca si es obligatorio.
function configurarCampoCondicional_(grupoId, campoId, etiqueta, modo) {
  const grupo = document.getElementById(grupoId);
  const obligatorio = modo === 'obligatorio';
  grupo.style.display = modo === 'oculto' ? 'none' : '';
  grupo.querySelector('label').textContent = etiqueta + (obligatorio ? ' *' : '');

  if (campoId) {
    const campo = document.getElementById(campoId);
    campo.required = obligatorio;
    if (modo === 'oculto') campo.value = '';
  }
}

// Ajusta la sección 3 del formulario según el Tipo de Solicitud elegido.
function aplicarReglasSolicitud_() {
  const tipo = valorCampo_('solTipoSolicitud');
  const reglas = tipo ? reglasSolicitud_(tipo) : { cuenta: 'oculto', motivo: 'oculto', sustento: 'oculto' };

  configurarCampoCondicional_('grupoCuenta', 'solNumeroCuenta', 'NÚMERO DE CUENTA BANCARIA', reglas.cuenta);
  configurarCampoCondicional_('grupoMotivo', 'solTipoMotivo', 'TIPO DE MOTIVO', reglas.motivo);
  // El adjunto no usa «required» porque su input está oculto; se valida al enviar
  configurarCampoCondicional_('grupoSustento', null, 'ADJUNTAR SUSTENTOS', reglas.sustento);

  if (reglas.sustento === 'oculto') {
    document.getElementById('solArchivos').value = '';
    document.getElementById('solNombreArchivos').textContent = 'Ningún archivo seleccionado';
  }
}

// Con la opción «Otros» en División se pide indicar cuál es el área.
function actualizarDivisionOtro_() {
  const esOtros = valorCampo_('solDivision') === CONFIG_FORM_.opcionOtros;
  const campo = document.getElementById('solDivisionOtro');
  document.getElementById('grupoDivisionOtro').style.display = esOtros ? '' : 'none';
  campo.required = esOtros;
  if (!esOtros) campo.value = '';
}

  // Navegación de pestañas
  // Navegación de pestañas
  function mostrarSeccion(id, btn) {
  if (!tieneSeccion_(id)) {
    mostrarModalExito('No tienes permiso para acceder a este módulo.', 'Atención');
    return;
  }

  document.getElementById('btnReclamos').classList.toggle('active', id === 'reclamos');

  document.querySelectorAll('.section').forEach(function(section) {
    section.classList.remove('active');
  });

  const seccion = document.getElementById(id);
  if (!seccion) return;
  seccion.classList.add('active');

  document.querySelectorAll('.nav button').forEach(function(button) {
    button.classList.remove('active');
  });
  if (btn) btn.classList.add('active');

  if (id === 'levantamientos' && !consultaInicialHecha_) {
    consultaInicialHecha_ = true;
    consultar();
  }
  if (id === 'indicadores') cargarIndicadoresReal();
  if (id === 'notificacion') volverASelectorNotificacion();
  if (id === 'administracion') { irAdmin_('admInicio'); cargarAdmin_(); }
}
let consultaInicialHecha_ = false;

// Selector de tarjetas del módulo de Notificación
function mostrarFormularioNotificacion() {
  document.getElementById('notifSelector').style.display = 'none';
  document.getElementById('notifFormWrapper').style.display = 'block';
}

function mostrarFormularioCargos() {
  document.getElementById('notifSelector').style.display = 'none';
  document.getElementById('cargosFormWrapper').style.display = 'block';
}

function mostrarFormularioColaboradores() {
  document.getElementById('notifSelector').style.display = 'none';
  document.getElementById('colaboradoresFormWrapper').style.display = 'block';
}

function verEjemploNotificacion(tipo) {
  const url = CONFIG_FORM_.ejemplosNotificacion[tipo];
  if (!url) {
    mostrarModalExito('El ejemplo de este documento aún no está disponible.', 'Atención');
    return;
  }
  window.open(url, '_blank');
}

function volverASelectorNotificacion() {
  document.getElementById('notifSelector').style.display = 'grid';
  document.getElementById('notifFormWrapper').style.display = 'none';
  document.getElementById('cargosFormWrapper').style.display = 'none';
  document.getElementById('colaboradoresFormWrapper').style.display = 'none';
}

  // Pasos de la barra de progreso: avanza una sola vez de 0% a ~90% (no es un loop).
  // El último 10% (hasta el 100%) se completa recién cuando llega la respuesta real del backend.
  const PASOS_PROGRESO_ = [
    { texto: 'Buscando en los históricos...', progreso: 20 },
    { texto: 'Analizando datos...', progreso: 45 },
    { texto: 'Filtrando expedientes...', progreso: 70 },
    { texto: 'Casi listo...', progreso: 90 }
  ];
  let intervaloBusqueda_ = null;

  // Pinta la fila de carga DENTRO de la tabla (tbody), no como bloque aparte
  function mostrarCargando_() {
    const tbody = document.getElementById('tbodyHistorico');
    let i = 0;

    tbody.innerHTML = '<tr><td colspan="9" class="loading-cell">' +
      '<div class="loading-bar"><div class="loading-bar-fill" id="loadingBarFill"></div></div>' +
      '<div class="loading-text" id="loadingText">' + PASOS_PROGRESO_[0].texto + '</div>' +
      '</td></tr>';

    // Pequeño delay para que el navegador anime la transición desde 0%
    setTimeout(function() { actualizarProgreso_(PASOS_PROGRESO_[0].progreso); }, 30);

    clearInterval(intervaloBusqueda_);
    intervaloBusqueda_ = setInterval(function() {
      i++;
      if (i >= PASOS_PROGRESO_.length) {
        clearInterval(intervaloBusqueda_);
        intervaloBusqueda_ = null;
        return; // se queda esperando en el último paso hasta que llegue la respuesta real
      }
      const texto = document.getElementById('loadingText');
      if (texto) texto.textContent = PASOS_PROGRESO_[i].texto;
      actualizarProgreso_(PASOS_PROGRESO_[i].progreso);
    }, 900);
  }

  function actualizarProgreso_(pct) {
    const fill = document.getElementById('loadingBarFill');
    if (fill) fill.style.width = pct + '%';
  }

  function ocultarCargando_() {
    clearInterval(intervaloBusqueda_);
    intervaloBusqueda_ = null;
  }

  function ocultarPaginacion_() {
    document.getElementById('paginationBar').style.display = 'none';
  }

  // Consulta principal de Embargo: siempre recorre TODOS los históricos y combina resultados
  function consultar() {
    const tbody = document.getElementById('tbodyHistorico');

    const filtros = {
      nb: document.getElementById('nb').value,
      tipoDoc: document.getElementById('tipoDoc').value,
      nroDoc: document.getElementById('nroDoc').value,
      fechaCargo: document.getElementById('fechaCargo').value // "yyyy-MM-dd" o vacío
    };

    document.getElementById('avisoDocProtegido').style.display = filtros.nroDoc.trim() ? 'block' : 'none';
    mostrarCargando_();
    ocultarPaginacion_();

    google.script.run
      .withSuccessHandler(function(rows) {
        ocultarCargando_();
        actualizarProgreso_(100);
        setTimeout(function() { renderHistorico(rows); }, 200);
      })
      .withFailureHandler(function(err) {
        ocultarCargando_();
        tbody.innerHTML = '<tr><td colspan="9" class="empty">Error: ' + escapeHtml(err.message) + '</td></tr>';
      })
      .buscarHistorico(filtros);
  }

  // Últimos resultados obtenidos, guardados en memoria para poder reordenar/paginar sin volver a consultar
  let ultimosResultadosHistorico_ = [];
  let ordenActualHistorico_ = { campo: null, asc: true };
  let resultadosVistaHistorico_ = []; // resultados en el orden actual (original u ordenado)
  let paginaActualHistorico_ = 1;
  let tamanioPaginaHistorico_ = 25;
  let filasPaginaHistorico_ = []; // filas de la página visible (para abrir su detalle)

  function renderHistorico(rows) {
    ultimosResultadosHistorico_ = rows || [];
    ordenActualHistorico_ = { campo: null, asc: true };
    limpiarFlechasOrden_();
    resultadosVistaHistorico_ = ultimosResultadosHistorico_;
    paginaActualHistorico_ = 1;
    pintarPaginaHistorico_();
  }

  // Se llama al hacer click en el nombre de una columna (ver onclick en FRONT_CUERPO_)
  function ordenarHistorico(campo) {
    if (!ultimosResultadosHistorico_.length) return;

    if (ordenActualHistorico_.campo === campo) {
      ordenActualHistorico_.asc = !ordenActualHistorico_.asc;
    } else {
      ordenActualHistorico_.campo = campo;
      ordenActualHistorico_.asc = true;
    }

    const dir = ordenActualHistorico_.asc ? 1 : -1;
    const copia = ultimosResultadosHistorico_.slice();

    copia.sort(function(a, b) {
      const va = a[campo] === null ? '' : a[campo];
      const vb = b[campo] === null ? '' : b[campo];
      const esNumerico = va !== '' && vb !== '' && va !== undefined && vb !== undefined && !isNaN(Number(va)) && !isNaN(Number(vb));

      if (esNumerico) {
        return (Number(va) - Number(vb)) * dir;
      }

      const sa = String(va || '').toLowerCase();
      const sb = String(vb || '').toLowerCase();
      if (sa < sb) return -1 * dir;
      if (sa > sb) return 1 * dir;
      return 0;
    });

    actualizarFlechaOrden_(campo, ordenActualHistorico_.asc);
    resultadosVistaHistorico_ = copia;
    paginaActualHistorico_ = 1;
    pintarPaginaHistorico_();
  }

  function limpiarFlechasOrden_() {
    document.querySelectorAll('.sort-arrow').forEach(function(el) { el.textContent = ''; });
  }

  function actualizarFlechaOrden_(campo, asc) {
    limpiarFlechasOrden_();
    const el = document.getElementById('arrow-' + campo);
    if (el) el.textContent = asc ? '▲' : '▼';
  }

  // Paginación (en el navegador, sobre los resultados ya cargados)
  function cambiarTamanioPagina_() {
    tamanioPaginaHistorico_ = Number(document.getElementById('tamanioPaginaSelect').value) || 25;
    paginaActualHistorico_ = 1;
    pintarPaginaHistorico_();
  }

  function irPaginaAnterior_() {
    if (paginaActualHistorico_ > 1) {
      paginaActualHistorico_--;
      pintarPaginaHistorico_();
    }
  }

  function irPaginaSiguiente_() {
    const totalPaginas = Math.max(1, Math.ceil(resultadosVistaHistorico_.length / tamanioPaginaHistorico_));
    if (paginaActualHistorico_ < totalPaginas) {
      paginaActualHistorico_++;
      pintarPaginaHistorico_();
    }
  }

  function pintarPaginaHistorico_() {
    const total = resultadosVistaHistorico_.length;

    if (total === 0) {
      pintarFilasHistorico_([]);
      actualizarControlesPaginacion_(0, 0, 0);
      return;
    }

    const totalPaginas = Math.max(1, Math.ceil(total / tamanioPaginaHistorico_));
    if (paginaActualHistorico_ > totalPaginas) paginaActualHistorico_ = totalPaginas;
    if (paginaActualHistorico_ < 1) paginaActualHistorico_ = 1;

    const inicio = (paginaActualHistorico_ - 1) * tamanioPaginaHistorico_;
    const fin = Math.min(inicio + tamanioPaginaHistorico_, total);

    pintarFilasHistorico_(resultadosVistaHistorico_.slice(inicio, fin));
    actualizarControlesPaginacion_(inicio + 1, fin, total);
  }

  function actualizarControlesPaginacion_(desde, hasta, total) {
    const bar = document.getElementById('paginationBar');

    if (total === 0) {
      bar.style.display = 'none';
      return;
    }

    const totalPaginas = Math.max(1, Math.ceil(total / tamanioPaginaHistorico_));

    bar.style.display = 'flex';
    document.getElementById('paginationInfo').textContent = 'Mostrando ' + desde + '–' + hasta + ' de ' + total + ' resultados';
    document.getElementById('paginationPage').textContent = 'Página ' + paginaActualHistorico_ + ' de ' + totalPaginas;
    document.getElementById('btnPaginaAnterior').disabled = paginaActualHistorico_ <= 1;
    document.getElementById('btnPaginaSiguiente').disabled = paginaActualHistorico_ >= totalPaginas;
  }

  function pintarFilasHistorico_(rows) {
    const tbody = document.getElementById('tbodyHistorico');
    if (!rows || rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="empty">No se encontraron resultados.</td></tr>';
      return;
    }

    filasPaginaHistorico_ = rows;

    // LEVANTADO = verde, VIGENTE = celeste, RECIBIDO = amarillo
    const claseEstado = { LEVANTADO: 'ok', VIGENTE: 'att', RECIBIDO: 'pend' };

    let htmlRows = '';
    rows.forEach(function(r, i) {
      const importe = (r.importe === null || r.importe === undefined)
        ? '<span class="check-no">—</span>'
        : '<span class="moneda">' + escapeHtml(simboloMoneda_(r.moneda)) + '</span><b>' + formatearMonto_(r.importe) + '</b>';
      const estadoClass = claseEstado[r.estado] || 'att';
      htmlRows += '<tr>' +
        '<td class="nowrap"><button type="button" class="nb-link" title="Ver detalle del expediente" onclick="abrirDetalleExpediente(' + i + ')">' + escapeHtml(r.nb) + '</button></td>' +
        '<td>' + celdaTexto_(r.expediente, false, 'celda-2l') + '</td>' +
        '<td class="nowrap">' + celdaTexto_(r.resolucion) + '</td>' +
        '<td>' + celdaTexto_(r.tipoResolucion, false, 'celda-2l celda-corta') + '</td>' +
        '<td>' + celdaTexto_(r.entidad, false, 'celda-2l') + '</td>' +
        '<td>' + celdaTexto_(r.nombreCliente, r.nombreProtegido, 'celda-2l') + '</td>' +
        '<td class="nowrap">' + (r.tipoDoi ? '<span class="moneda">' + escapeHtml(r.tipoDoi) + '</span>' : '') +
          celdaTexto_(r.doi, r.doiProtegido) + '</td>' +
        '<td class="num">' + importe + '</td>' +
        '<td><span class="badge ' + estadoClass + '">' + escapeHtml(r.estado) + '</span></td>' +
        '</tr>';
    });

    tbody.innerHTML = htmlRows;
  }

  // ===== Detalle Expediente (clic en el NB) =====
  let expedienteDetalleActual_ = null;

  function simboloMoneda_(moneda) {
    const m = String(moneda || '').toUpperCase();
    if (m === 'USD') return 'US$';
    if (m === 'PEN' || m === '') return 'S/.';
    return m;
  }

  function formatearMonto_(valor) {
    if (valor === null || valor === undefined || valor === '') return '—';
    return Number(valor).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function campoDetalle_(etiqueta, valor, htmlSeguro) {
    const contenido = htmlSeguro || escapeHtml(valor) || '<span class="check-no">—</span>';
    return '<div class="detalle-campo"><label>' + etiqueta + '</label>' +
      '<div class="detalle-valor">' + contenido + '</div></div>';
  }

  function tablaCargos_(lista, monedaDefecto, protegidos) {
    let filas = '';
    lista.forEach(function(m) {
      filas += '<tr>' +
        '<td>' + (escapeHtml(m.cuenta) || '—') + '</td>' +
        '<td>' + (escapeHtml(m.numero) || '—') + '</td>' +
        '<td class="nowrap">' + escapeHtml(m.fecha) + '</td>' +
        '<td>' + escapeHtml(m.tipo) + '</td>' +
        '<td>' + escapeHtml(simboloMoneda_(m.moneda || monedaDefecto)) + '</td>' +
        '<td class="num">' + (m.importeProtegido ? datoProtegido_() : formatearMonto_(m.importe)) + '</td>' +
        '</tr>';
    });
    if (!filas) {
      filas = protegidos
        ? '<tr><td colspan="6" class="empty">' + datoProtegido_() + ' El OS guarda los montos cargados cifrados: consúltalos en el OS.</td></tr>'
        : '<tr><td colspan="6" class="empty">No se registraron cargos.</td></tr>';
    }

    return '<div class="detalle-bloque detalle-full">' +
      '<div class="detalle-bloque-titulo">Cargos efectuados</div>' +
      '<table class="detalle-tabla"><thead><tr>' +
        '<th>Cuenta</th><th>Nro. Operación</th><th>Fecha</th><th>Tipo</th><th>Moneda</th><th class="num">Monto</th>' +
      '</tr></thead><tbody>' + filas + '</tbody></table></div>';
  }

  function tablaOperacionesAutoridad_(lista, monedaDefecto) {
    let filas = '';
    lista.forEach(function(m) {
      filas += '<tr>' +
        '<td>' + escapeHtml(m.tipo) + '</td>' +
        '<td>' + escapeHtml(m.numero) + '</td>' +
        '<td>' + escapeHtml(m.fecha) + '</td>' +
        '<td>' + escapeHtml(simboloMoneda_(m.moneda || monedaDefecto)) + '</td>' +
        '<td class="num">' + formatearMonto_(m.importe) + '</td>' +
        '<td>' + (escapeHtml(m.consignacion) || '—') + '</td>' +
        '</tr>';
    });
    if (!filas) filas = '<tr><td colspan="6" class="empty">No se registraron abonos ni cheques.</td></tr>';

    return '<div class="detalle-bloque detalle-full">' +
      '<div class="detalle-bloque-titulo">Abonos / Cheques a la Autoridad</div>' +
      '<table class="detalle-tabla"><thead><tr>' +
        '<th>Tipo de Operación</th><th>Nro. Operación</th><th>Fecha</th><th>Moneda</th><th class="num">Importe</th><th>Nro. Consignación / Certificado de Depósito</th>' +
      '</tr></thead><tbody>' + filas + '</tbody></table></div>';
  }

  function abrirDetalleExpediente(indice) {
    const r = filasPaginaHistorico_[indice];
    if (!r) return;
    expedienteDetalleActual_ = r;

    const d = r.detalle || {};
    const moneda = simboloMoneda_(d.moneda);
    // Si el caso aún no se procesa, el robot (HK) todavía no trae estos datos
    const pendiente = function(valor) { return valor || (r.estado === 'RECIBIDO' ? 'Pendiente de proceso' : ''); };
    const claseEstado = { LEVANTADO: 'ok', VIGENTE: 'att', RECIBIDO: 'pend' };
    const documento = [r.tipoDoi, r.doi].filter(Boolean).join(' - ');

    // Por acuerdo del 02/11/2026 solo se muestra el Monto del Embargo (sin cargos ejecutados ni monto por ejecutar)
    const filasConceptos = '<tr><td>Monto del Embargo</td><td>' + moneda + '</td><td class="num">' + formatearMonto_(d.montoEmbargo) + '</td></tr>';

    const notaSunat = d.abonoSunat
      ? '<div class="detalle-aviso">Abono a SUNAT declarado' +
          (d.abonoSunatFecha ? ' el ' + escapeHtml(d.abonoSunatFecha) : '') +
          (d.abonoSunatArchivo ? ' – incluido en <b>' + escapeHtml(d.abonoSunatArchivo) + '</b>' : '') +
        '.</div>'
      : '';

    document.getElementById('detalleBody').innerHTML =
      '<div class="detalle-bloque detalle-full detalle-grid-4">' +
        campoDetalle_('Expediente Nro.', r.expediente) +
        campoDetalle_('Resolución Nro.', r.resolucion) +
        campoDetalle_('Nro. Banco', r.nb) +
        campoDetalle_('Estado', '', '<span class="badge ' + (claseEstado[r.estado] || 'att') + '">' + escapeHtml(r.estado) + '</span>') +
      '</div>' +

      '<div class="detalle-bloque">' +
        '<div class="detalle-bloque-titulo">Datos del Cliente</div>' +
        campoDetalle_('Apellido/Nombre o Razón Social', r.nombreCliente, (r.nombreProtegido && !r.nombreCliente) ? datoProtegido_() : '') +
        '<div class="detalle-grid-2">' +
          campoDetalle_('Documento', pendiente(documento),
            (r.doiProtegido && !r.doi) ? escapeHtml(r.tipoDoi ? r.tipoDoi + ' - ' : '') + datoProtegido_() : '') +
          campoDetalle_('Código Cliente', pendiente(d.codigoCliente), (d.codigoClienteProtegido && !d.codigoCliente) ? datoProtegido_() : '') +
        '</div>' +
        campoDetalle_('Tipo Resolución', d.tipoResolucion) +
      '</div>' +

      '<div class="detalle-bloque">' +
        '<div class="detalle-bloque-titulo">Datos de la Entidad Demandante</div>' +
        campoDetalle_('Entidad Demandante', r.entidad) +
        campoDetalle_('Tipo de Entidad', d.clasificacionEntidad) +
      '</div>' +

      '<div class="detalle-bloque">' +
        '<div class="detalle-bloque-titulo">Conceptos</div>' +
        '<table class="detalle-tabla"><thead><tr><th>Concepto</th><th>Moneda</th><th class="num">Monto</th></tr></thead>' +
        '<tbody>' + filasConceptos + '</tbody></table>' +
        notaSunat +
      '</div>' +

      '<div class="detalle-bloque">' +
        '<div class="detalle-bloque-titulo">Situación</div>' +
        '<div class="detalle-grid-2">' +
          campoDetalle_('Fecha de Ingreso', d.fechaIngreso) +
          campoDetalle_('Fecha de Atención', d.fechaAtencion) +
        '</div>' +
      '</div>' +

      tablaCargos_(d.cargos || [], d.moneda, d.cargosProtegidos) +
      tablaOperacionesAutoridad_(d.operacionesAutoridad || [], d.moneda);

    document.getElementById('modalDetalle').style.display = 'flex';
  }

  function cerrarDetalleExpediente() {
    document.getElementById('modalDetalle').style.display = 'none';
    expedienteDetalleActual_ = null;
  }

  // Descarga el PDF imprimible (generado en el servidor, solo con datos compartibles con el cliente)
  function imprimirExpediente() {
    if (!expedienteDetalleActual_) return;

    const btn = document.getElementById('btnImprimirDetalle');
    btn.disabled = true;
    btn.textContent = 'Generando PDF...';

    const restaurarBoton = function() {
      btn.disabled = false;
      btn.textContent = 'Descargar PDF';
    };

    google.script.run
      .withSuccessHandler(function(res) {
        restaurarBoton();
        const bytes = Uint8Array.from(atob(res.base64), function(c) { return c.charCodeAt(0); });
        const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = res.nombre;
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(function() { URL.revokeObjectURL(url); }, 10000);
      })
      .withFailureHandler(function(err) {
        restaurarBoton();
        mostrarModalExito('No se pudo generar el PDF: ' + err.message, 'Atención');
      })
      .generarImprimibleExpediente(expedienteDetalleActual_.nb);
  }

  // Consulta de Solicitudes
  function consultarSolicitudes() {
    const filtros = {
      tipoSolicitud: document.getElementById('tipoSolicitud').value,
      codCliente: document.getElementById('codCliente').value,
      tipoDoc: document.getElementById('tipoDocumento').value,
      nroDoc: document.getElementById('nroDocumento').value
    };
    document.getElementById('tbodySolicitudes').innerHTML = '<tr><td colspan="9" class="empty">Buscando...</td></tr>';
    google.script.run.withSuccessHandler(function(rows) {
      const tbody = document.getElementById('tbodySolicitudes');
      if (!rows || rows.length === 0) { tbody.innerHTML = '<tr><td colspan="9" class="empty">Sin resultados.</td></tr>'; return; }
     
      let htmlRows = '';
      rows.forEach(function(r) {
        let badgeClass = r.estado === 'Atendido' ? 'ok' : (r.estado === 'En atención' ? 'att' : 'pend');
        htmlRows += '<tr>' +
          '<td>' + escapeHtml(r.fechaSolicitud) + '</td><td>' + escapeHtml(r.solicitante) + '</td><td>' + escapeHtml(r.codigoCentral) + '</td>' +
          '<td>' + escapeHtml(r.tipoDoc) + '<br>' + escapeHtml(r.nroDoc) + '</td><td>' + escapeHtml(r.titular) + '</td><td>' + escapeHtml(r.tipoSolicitud) + '</td>' +
          '<td><span class="badge ' + badgeClass + '">' + escapeHtml(r.estado) + '</span></td><td>' + escapeHtml(r.comentarios) + '</td><td>' + escapeHtml(r.fechaRespuesta) + '</td>' +
          '</tr>';
      });
      tbody.innerHTML = htmlRows;
    }).withFailureHandler(function(err) {
      document.getElementById('tbodySolicitudes').innerHTML =
        '<tr><td colspan="9" class="empty">Error: ' + escapeHtml(err.message) + '</td></tr>';
    }).buscarSolicitudes(filtros);
  }

  // Indicadores (Gráficos BBVA)
  function cargarIndicadoresReal() {
    google.script.run
      .withSuccessHandler(function(data) {
        document.getElementById('kpi-mes').textContent = data.kpis.mes;
        document.getElementById('kpi-ans').textContent = data.kpis.ans;
        document.getElementById('kpi-criticos').textContent = data.kpis.criticos;
        document.getElementById('kpi-observados').textContent = data.kpis.observados;

        // Gráfico de Barras Histórico
        const anualBox = document.getElementById('bar-chart-container');
        let anios = Object.keys(data.anual).sort();
        if (anios.length === 0) anios = ['2024', '2025', '2026'];
        let maxVal = Math.max(...Object.values(data.anual).concat([1]));

        let htmlBarras = '';
        anios.forEach(function(a) {
          const val = data.anual[a] || 0;
          const altura = Math.max(12, Math.round((val / maxVal) * 100));
          htmlBarras += '<div class="bar-item" style="height: ' + altura + '%;">' +
                        '<span class="bar-value">' + val + '</span>' +
                        '<span class="bar-label">' + a + '</span></div>';
        });
        anualBox.innerHTML = htmlBarras;

        // CSS Donut Chart (Gráfico de Sectores)
        const sectoresBox = document.getElementById('sector-chart-container');
        if (data.entidades && data.entidades.length > 0) {
          let acumulado = 0;
          const colores = ['var(--electric-blue)', 'var(--serene-blue)', 'var(--lime)', 'var(--mandarin)', 'var(--canary)'];
          let gradientes = [];
          let htmlLeyenda = '';
         
          data.entidades.forEach(function(e, i) {
            const color = colores[i % colores.length];
            const inicio = acumulado;
            acumulado += e.percentage;
            gradientes.push(color + ' ' + inicio + '% ' + acumulado + '%');
           
            htmlLeyenda += '<div style="display: flex; align-items: center; margin-bottom: 8px;">' +
                           '<span style="width: 12px; height: 12px; background: ' + color + '; margin-right: 12px; border-radius: 2px;"></span>' +
                           '<span style="color: var(--midnight); font-size: 14px;">' + escapeHtml(e.name) + ': <b>' + e.percentage + '%</b></span>' +
                           '</div>';
          });

          sectoresBox.innerHTML =
            '<div style="width: 180px; height: 180px; border-radius: 50%; background: conic-gradient(' + gradientes.join(', ') + '); position: relative; display: flex; align-items: center; justify-content: center;">' +
            '<div style="position: absolute; inset: 20px; background: white; border-radius: 50%; display: flex; align-items: center; justify-content: center;">' +
            '<span style="font-family: \'Source Serif 4\'; font-size: 26px; color: var(--midnight); font-weight:700;">' + data.entidades[0].percentage + '%</span>' +
            '</div></div>' +
            '<div>' + htmlLeyenda + '</div>';
        }
      })
      .withFailureHandler(function(err) {
        ['kpi-mes', 'kpi-ans', 'kpi-criticos', 'kpi-observados'].forEach(function(id) {
          document.getElementById(id).textContent = '—';
        });
        mostrarModalExito('No se pudieron cargar los indicadores: ' + err.message, 'Atención');
      })
      .obtenerIndicadores();
  }

  function actualizarNombreArchivo(input) {
    const txt = input.files.length > 0 ? input.files[0].name : 'Ningún archivo seleccionado';
    document.getElementById('nombreArchivo').textContent = txt;
  }

  function actualizarNombreArchivoGenerico(input, labelId) {
    const txt = input.files.length > 0 ? input.files[0].name : 'Ningún archivo seleccionado';
    document.getElementById(labelId).textContent = txt;
  }

  function mostrarModalExito(mensaje, titulo) {
  document.getElementById('modalTitulo').textContent = titulo || '¡Registro exitoso!';
  const esAviso = titulo === 'Atención' || titulo === 'Confirmar';
  document.querySelector('#modalExito .modal-icon-check').textContent = esAviso ? '!' : '✓';
  document.getElementById('modalMensaje').textContent = mensaje;
  document.getElementById('modalExito').style.display = 'flex';
}

function cerrarModalExito() {
  document.getElementById('modalExito').style.display = 'none';
}

function validarCodigoOficina_(inputId) {
  const input = document.getElementById(inputId);
  const valor = String(input.value || '').trim();

  if (!/^\d{4}$/.test(valor)) {
    input.focus();
    mostrarModalExito('El Código de Oficina es obligatorio y debe contener exactamente 4 dígitos numéricos.', 'Atención');
    return null;
  }

  return valor;
}

// Lee el único archivo del formulario, valida tipo y peso, y lo envía al servidor.
function enviarArchivoNotificacion_(cfg) {
  const input = document.getElementById(cfg.inputId);
  if (!input.files || input.files.length === 0) {
    mostrarModalExito('Debes adjuntar el documento escaneado (PDF, JPG o PNG).', 'Atención');
    return;
  }

  const btn = document.getElementById(cfg.botonId);
  const restaurar = function() { btn.disabled = false; btn.textContent = 'Enviar'; };
  btn.disabled = true;
  btn.textContent = 'Guardando y subiendo a Drive...';

  leerArchivos_(input.files, function(archivos) {
    google.script.run
      .withSuccessHandler(function(res) {
        restaurar();
        document.getElementById(cfg.formId).reset();
        document.getElementById(cfg.etiquetaId).textContent = 'Ningún archivo seleccionado';
        mostrarModalExito(cfg.mensajeOk + ' Código: ' + res.codigo);
      })
      .withFailureHandler(function(err) {
        restaurar();
        mostrarModalExito('Error al procesar: ' + err.message, 'Atención');
      })[cfg.funcion](cfg.datos, archivos[0]);
  }, function(mensaje) {
    restaurar();
    mostrarModalExito(mensaje, 'Atención');
  });
}

function registrarNotificacion(e) {
  e.preventDefault();
  const codigoOficina = validarCodigoOficina_('notifCodigoOficina');
  if (codigoOficina === null) return;

  enviarArchivoNotificacion_({
    inputId: 'archivoCargo', botonId: 'btnEnviarNotif', formId: 'formNotificaciones', etiquetaId: 'nombreArchivo',
    funcion: 'guardarNotificacionBackend',
    mensajeOk: 'Oficio registrado y subido a Google Drive con éxito.',
    datos: {
      codigoOficina: codigoOficina,
      entidad: valorCampo_('notifEntidadOrdenante'),
      tipoDoc: valorCampo_('notifTipoDocumento')
    }
  });
}

function registrarCargo(e) {
  e.preventDefault();
  const codigoOficina = validarCodigoOficina_('cargoCodigoOficina');
  if (codigoOficina === null) return;

  enviarArchivoNotificacion_({
    inputId: 'archivoCargoEnvio', botonId: 'btnEnviarCargo', formId: 'formCargos', etiquetaId: 'nombreArchivoCargoEnvio',
    funcion: 'guardarCargoBackend',
    mensajeOk: 'Cargo guardado y subido a Google Drive con éxito.',
    datos: { codigoOficina: codigoOficina }
  });
}

function registrarColaborador(e) {
  e.preventDefault();
  const codigoOficina = validarCodigoOficina_('colaboradorCodigoOficina');
  if (codigoOficina === null) return;

  enviarArchivoNotificacion_({
    inputId: 'archivoColaborador', botonId: 'btnEnviarColaborador', formId: 'formColaboradores', etiquetaId: 'nombreArchivoColaborador',
    funcion: 'guardarColaboradorBackend',
    mensajeOk: 'Notificación de colaborador guardada y subida a Google Drive con éxito.',
    datos: { codigoOficina: codigoOficina }
  });
}

// ===== Formularios del portal: Solicitudes (reemplaza al Google Form) y Reclamos =====

const LIMITE_MB_ARCHIVOS_ = CONFIG_FORM_.limiteMbArchivos;

function valorCampo_(id) {
  const el = document.getElementById(id);
  return el ? String(el.value || '').trim() : '';
}

function actualizarNombresArchivos(input, labelId) {
  const nombres = Array.prototype.map.call(input.files, function(f) { return f.name; });
  document.getElementById(labelId).textContent = nombres.length ? nombres.join(', ') : 'Ningún archivo seleccionado';
}

// Lee varios archivos como base64 y llama a alListo([{nombre, mimeType, base64}, ...])
function leerArchivos_(fileList, alListo, alFallar) {
  const archivos = Array.prototype.slice.call(fileList || []);
  const totalMb = archivos.reduce(function(acc, f) { return acc + f.size; }, 0) / (1024 * 1024);
  if (totalMb > LIMITE_MB_ARCHIVOS_) {
    alFallar('Los archivos pesan ' + totalMb.toFixed(1) + ' MB. El máximo por envío es ' + LIMITE_MB_ARCHIVOS_ + ' MB.');
    return;
  }

  const resultado = [];
  let pendientes = archivos.length;
  if (pendientes === 0) { alListo([]); return; }

  archivos.forEach(function(file, i) {
    const reader = new FileReader();
    reader.onload = function(evt) {
      resultado[i] = { nombre: file.name, mimeType: file.type, base64: evt.target.result.split(',')[1] };
      pendientes--;
      if (pendientes === 0) alListo(resultado);
    };
    reader.onerror = function() { alFallar('No se pudo leer el archivo ' + file.name + '.'); };
    reader.readAsDataURL(file);
  });
}

function abrirFormularioSolicitud() {
  document.getElementById('formSolicitud').style.display = 'block';
  document.getElementById('btnAbrirFormSolicitud').style.display = 'none';
}

function cerrarFormularioSolicitud() {
  document.getElementById('formSolicitud').reset();
  document.getElementById('solNombreArchivos').textContent = 'Ningún archivo seleccionado';
  aplicarReglasSolicitud_();
  actualizarDivisionOtro_();
  document.getElementById('formSolicitud').style.display = 'none';
  document.getElementById('btnAbrirFormSolicitud').style.display = '';
}

function registrarSolicitud(e) {
  e.preventDefault();

  const reglas = reglasSolicitud_(valorCampo_('solTipoSolicitud'));
  if (reglas.sustento === 'obligatorio' && document.getElementById('solArchivos').files.length === 0) {
    mostrarModalExito('Debes adjuntar el sustento para este tipo de solicitud.', 'Atención');
    return;
  }

  const btn = document.getElementById('btnEnviarSolicitud');
  const restaurar = function() { btn.disabled = false; btn.textContent = 'Enviar solicitud'; };
  btn.disabled = true;
  btn.textContent = 'Enviando...';

  const datos = {
    tipoSolicitud: valorCampo_('solTipoSolicitud'),
    ejecutivo: valorCampo_('solEjecutivo'),
    areaBanca: valorCampo_('solAreaBanca'),
    division: valorCampo_('solDivision'),
    divisionOtro: valorCampo_('solDivisionOtro'),
    quienSolicita: valorCampo_('solQuienSolicita'),
    codigoCentral: valorCampo_('solCodigoCentral'),
    tipoDocumento: valorCampo_('solTipoDocumento'),
    numeroDocumento: valorCampo_('solNumeroDocumento'),
    titular: valorCampo_('solTitular'),
    numeroCuenta: valorCampo_('solNumeroCuenta'),
    tipoMotivo: valorCampo_('solTipoMotivo')
  };

  leerArchivos_(document.getElementById('solArchivos').files, function(archivos) {
    google.script.run
      .withSuccessHandler(function(res) {
        restaurar();
        cerrarFormularioSolicitud();
        mostrarModalExito('Tu solicitud ' + (res && res.codigo ? res.codigo + ' ' : '') + 'fue registrada correctamente. Puedes ver su estado en «Consulta de Solicitudes».');
      })
      .withFailureHandler(function(err) {
        restaurar();
        mostrarModalExito('No se pudo registrar la solicitud: ' + err.message, 'Atención');
      })
      .guardarSolicitudBackend(datos, archivos);
  }, function(mensaje) {
    restaurar();
    mostrarModalExito(mensaje, 'Atención');
  });
}

function registrarReclamo(e) {
  e.preventDefault();

  const input = document.getElementById('recArchivos');
  if (!input.files || input.files.length === 0) {
    mostrarModalExito('Debes adjuntar al menos un documento o sustento.', 'Atención');
    return;
  }

  const btn = document.getElementById('btnEnviarReclamo');
  const restaurar = function() { btn.disabled = false; btn.textContent = 'Registrar consulta'; };
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  const datos = {
    solicitante: valorCampo_('recSolicitante'),
    codigoCentral: valorCampo_('recCodigoCentral'),
    tipoDocumento: valorCampo_('recTipoDocumento'),
    numeroDocumento: valorCampo_('recNumeroDocumento'),
    titular: valorCampo_('recTitular'),
    consulta: valorCampo_('recConsulta')
  };

  leerArchivos_(input.files, function(archivos) {
    google.script.run
      .withSuccessHandler(function(res) {
        restaurar();
        document.getElementById('formReclamo').reset();
        document.getElementById('recNombreArchivos').textContent = 'Ningún archivo seleccionado';
        if (res.correoEnviado) {
          mostrarModalExito('La consulta ' + res.codigo + ' fue registrada y enviada al equipo de Retenciones. Recibirás la respuesta en tu correo.');
        } else {
          mostrarModalExito('La consulta ' + res.codigo + ' quedó registrada, pero no se pudo enviar el aviso por correo. Comunícalo al equipo de Retenciones.', 'Atención');
        }
      })
      .withFailureHandler(function(err) {
        restaurar();
        mostrarModalExito('No se pudo registrar la consulta: ' + err.message, 'Atención');
      })
      .guardarReclamoBackend(datos, archivos);
  }, function(mensaje) {
    restaurar();
    mostrarModalExito(mensaje, 'Atención');
  });
}

// ===== Administración (solo administradores; el servidor también lo valida) =====
// Pensada para alguien que no sabe de tecnología: frases simples, perfiles listos,
// confirmaciones en la misma pantalla y avisos que se guardan solos.
let ADMIN_DATOS_ = null;
let AVISOS_ = [];          // avisos en pantalla: { tipo, division, correos: [], activo, nuevo }
let PERSONA_ACTUAL_ = null; // persona que se está agregando o cambiando
let nombreAutomatico_ = '';

function irAdmin_(id) {
  ['admInicio', 'admPersonas', 'admAvisos', 'admTecnico'].forEach(function(v) {
    document.getElementById(v).style.display = v === id ? '' : 'none';
  });
  window.scrollTo(0, 0);
  if (id === 'admPersonas') document.getElementById('admBuscar').value = '';
  if (ADMIN_DATOS_) {
    if (id === 'admPersonas') pintarPersonas_();
    if (id === 'admAvisos') pintarAvisos_();
  }
}

function cargarAdmin_() {
  google.script.run
    .withSuccessHandler(function(datos) {
      ADMIN_DATOS_ = datos;
      AVISOS_ = datos.alertas.map(function(a) {
        return { tipo: a.tipo, division: a.division || 'Todas', correos: separarCorreosTexto_(a.correos), activo: !!a.activo, nuevo: false };
      });
      document.getElementById('adminLinkSheet').href = datos.urlAdmin;
      pintarResumenAdmin_();
      pintarPersonas_();
      pintarAvisos_();
      pintarOpcionesNuevoAviso_();
      pintarConfig_();
    })
    .withFailureHandler(function(err) {
      mostrarModalExito('No se pudo abrir la Administración: ' + err.message, 'Atención');
    })
    .adminObtener();
}

function pintarResumenAdmin_() {
  const activas = ADMIN_DATOS_.usuarios.filter(function(u) { return u.activo; }).length;
  document.getElementById('admResumenPersonas').textContent = activas + (activas === 1 ? ' persona' : ' personas');
  const conCorreo = AVISOS_.filter(function(a) { return a.activo && a.correos.length; }).length;
  document.getElementById('admResumenAvisos').textContent = conCorreo + (conCorreo === 1 ? ' aviso activo' : ' avisos activos');
}

// ---------- Utilidades de texto ----------
function separarCorreosTexto_(texto) {
  return String(texto || '').split(/[,;\s]+/).map(function(c) { return c.trim().toLowerCase(); }).filter(Boolean);
}

// «juan.perez» → «juan.perez@bbva.com»
function completarDominio_(texto) {
  const v = String(texto || '').trim().toLowerCase();
  if (!v) return '';
  return v.indexOf('@') === -1 ? v + '@bbva.com' : v;
}

function esCorreoValido_(c) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);
}

function nombreDesdeCorreoNav_(correo) {
  return String(correo || '').split('@')[0].split(/[._-]+/).filter(Boolean).map(function(p) {
    return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
  }).join(' ');
}

function inicialesDe_(texto) {
  return String(texto || '').split(/[\s@._-]+/).filter(Boolean).slice(0, 2)
    .map(function(p) { return p.charAt(0).toUpperCase(); }).join('');
}

function nombreModulo_(clave) {
  const m = ADMIN_DATOS_.modulos.filter(function(x) { return x.clave === clave; })[0];
  return m ? m.etiqueta : clave;
}

// Nombre legible del tipo de aviso
function nombreTipoAviso_(tipo) {
  if (tipo === 'RECLAMOS') return 'Una consulta de Reclamos';
  return String(tipo).replace(/^(Operativa|Consulta) vinculada - /, '');
}

function esYo_(correo) {
  return USUARIO_ACTUAL && String(correo).toLowerCase() === String(USUARIO_ACTUAL.correo).toLowerCase();
}

// ---------- Personas ----------
function pintarPersonas_() {
  const lista = document.getElementById('admListaPersonas');
  const filtro = String(document.getElementById('admBuscar').value || '').toLowerCase().trim();

  const filas = ADMIN_DATOS_.usuarios
    .map(function(u, i) { return { u: u, i: i }; })
    .filter(function(x) {
      return !filtro || (x.u.nombre + ' ' + x.u.correo).toLowerCase().indexOf(filtro) !== -1;
    })
    .sort(function(a, b) {
      if (a.u.activo !== b.u.activo) return a.u.activo ? -1 : 1;
      return String(a.u.nombre || a.u.correo).localeCompare(String(b.u.nombre || b.u.correo));
    });

  if (!filas.length) {
    lista.innerHTML = '<div class="empty">' + (filtro ? 'No encontramos a nadie con «' + escapeHtml(filtro) + '».' : 'Todavía no hay personas. Pulsa «+ Agregar persona».') + '</div>';
    return;
  }

  lista.innerHTML = filas.map(function(x) {
    const u = x.u;
    const nombre = u.nombre || nombreDesdeCorreoNav_(u.correo);
    let chips;
    if (u.admin) {
      chips = '<span class="adm-chip todo">Administrador: usa todo el portal</span>';
    } else {
      const modulos = ADMIN_DATOS_.modulos.filter(function(m) { return u.modulos[m.clave]; });
      chips = modulos.length
        ? modulos.map(function(m) { return '<span class="adm-chip">' + escapeHtml(m.etiqueta) + '</span>'; }).join('')
        : '<span class="adm-chip nada">Sin opciones elegidas</span>';
    }
    return '<div class="adm-persona' + (u.activo ? '' : ' inactiva') + '">' +
      '<span class="user-avatar adm-avatar" aria-hidden="true">' + escapeHtml(inicialesDe_(nombre)) + '</span>' +
      '<div class="adm-persona-info"><b>' + escapeHtml(nombre) + (esYo_(u.correo) ? ' <span class="adm-tu">(tú)</span>' : '') + '</b>' +
        '<span>' + escapeHtml(u.correo) + '</span><div class="adm-chips">' + chips + '</div></div>' +
      '<div class="adm-persona-estado">' + (u.activo ? '<span class="badge ok">Puede entrar</span>' : '<span class="badge adm-off">Sin acceso</span>') + '</div>' +
      '<div class="adm-persona-acciones" id="admAcciones' + x.i + '">' + accionesPersona_(x.i) + '</div>' +
    '</div>';
  }).join('');
}

function accionesPersona_(i) {
  const u = ADMIN_DATOS_.usuarios[i];
  if (!u.activo) {
    return '<button type="button" class="btn-primary" onclick="cambiarAccesoPersona_(' + i + ', true)">Dar acceso otra vez</button>' +
      '<button type="button" class="btn-secondary" onclick="abrirPersona_(' + i + ')">Cambiar</button>';
  }
  return '<button type="button" class="btn-secondary" onclick="abrirPersona_(' + i + ')">Cambiar</button>' +
    (esYo_(u.correo) ? '' : '<button type="button" class="btn-link adm-peligro" onclick="pedirQuitarAcceso_(' + i + ')">Quitar acceso</button>');
}

function pedirQuitarAcceso_(i) {
  const u = ADMIN_DATOS_.usuarios[i];
  document.getElementById('admAcciones' + i).innerHTML =
    '<div class="adm-confirmar">¿Quitar el acceso a ' + escapeHtml(u.nombre || u.correo) + '?' +
    '<button type="button" class="btn-peligro" onclick="cambiarAccesoPersona_(' + i + ', false)">Sí, quitar</button>' +
    '<button type="button" class="btn-secondary" onclick="cancelarQuitar_(' + i + ')">No</button></div>';
}

function cancelarQuitar_(i) {
  document.getElementById('admAcciones' + i).innerHTML = accionesPersona_(i);
}

// Quitar acceso no borra a la persona: solo la desactiva (se puede volver a activar).
function cambiarAccesoPersona_(i, activo) {
  const u = ADMIN_DATOS_.usuarios[i];
  const datos = { correo: u.correo, nombre: u.nombre, activo: activo, admin: u.admin, modulos: u.modulos };
  const caja = document.getElementById('admAcciones' + i);
  caja.innerHTML = '<span class="adm-estado">Guardando...</span>';
  google.script.run
    .withSuccessHandler(function(res) {
      const nombre = u.nombre || u.correo;
      mostrarModalExito(res.aviso || (activo ? 'Listo. ' + nombre + ' puede volver a entrar al portal.' : 'Listo. ' + nombre + ' ya no puede entrar al portal.'), res.aviso ? 'Atención' : 'Listo');
      cargarAdmin_();
    })
    .withFailureHandler(function(err) {
      caja.innerHTML = accionesPersona_(i);
      mostrarModalExito(err.message, 'Atención');
    })
    .adminGuardarUsuario(datos);
}

function abrirPersona_(i) {
  const existe = i >= 0;
  const u = existe ? ADMIN_DATOS_.usuarios[i] : { correo: '', nombre: '', activo: true, admin: false, modulos: {} };
  PERSONA_ACTUAL_ = { existe: existe, activo: existe ? u.activo : true };

  document.getElementById('admPersonaTitulo').textContent = existe ? 'Cambiar a ' + (u.nombre || u.correo) : 'Agregar persona';
  const correo = document.getElementById('admCorreo');
  correo.value = u.correo;
  correo.readOnly = existe;
  document.getElementById('admNombre').value = u.nombre;
  nombreAutomatico_ = existe ? '' : '';
  document.getElementById('admAdmin').checked = !!u.admin;

  pintarPerfilesPersona_();
  document.getElementById('admModulos').innerHTML = ADMIN_DATOS_.modulos.map(function(m) {
    return '<label class="adm-modulo"><input type="checkbox" data-modulo="' + escapeHtml(m.clave) + '"' +
      (u.modulos[m.clave] ? ' checked' : '') + ' onchange="moduloCambiado_()">' +
      '<span><b>' + escapeHtml(m.etiqueta) + '</b><small>' + escapeHtml(m.descripcion || '') + '</small></span></label>';
  }).join('');

  marcarPerfilActual_();
  actualizarResumenPersona_();
  document.getElementById('modalPersona').style.display = 'flex';
  if (!existe) setTimeout(function() { correo.focus(); }, 50);
}

function cerrarPersona_() {
  document.getElementById('modalPersona').style.display = 'none';
  PERSONA_ACTUAL_ = null;
}

function pintarPerfilesPersona_() {
  document.getElementById('admPerfiles').innerHTML = ADMIN_DATOS_.perfiles.map(function(p) {
    return '<button type="button" class="adm-perfil" data-perfil="' + escapeHtml(p.clave) + '" onclick="aplicarPerfil_(\'' + escapeHtml(p.clave) + '\')">' +
      '<b>' + escapeHtml(p.nombre) + '</b><small>' + escapeHtml(p.descripcion) + '</small></button>';
  }).join('') +
  '<button type="button" class="adm-perfil" data-perfil="personalizado" onclick="aplicarPerfil_(\'personalizado\')">' +
    '<b>Personalizado</b><small>Marco yo las opciones una por una</small></button>';
}

function modulosMarcados_() {
  const marcados = [];
  document.querySelectorAll('#admModulos input[data-modulo]').forEach(function(c) { if (c.checked) marcados.push(c.getAttribute('data-modulo')); });
  return marcados;
}

function aplicarPerfil_(clave) {
  const perfil = ADMIN_DATOS_.perfiles.filter(function(p) { return p.clave === clave; })[0];
  if (perfil) {
    document.querySelectorAll('#admModulos input[data-modulo]').forEach(function(c) {
      c.checked = perfil.modulos.indexOf(c.getAttribute('data-modulo')) !== -1;
    });
  }
  document.querySelectorAll('.adm-perfil').forEach(function(b) { b.classList.toggle('activo', b.getAttribute('data-perfil') === clave); });
  actualizarResumenPersona_();
}

// Resalta el perfil que coincide con lo marcado; si ninguno coincide, «Personalizado».
function marcarPerfilActual_() {
  const marcados = modulosMarcados_().sort().join('|');
  let actual = marcados ? 'personalizado' : '';
  ADMIN_DATOS_.perfiles.forEach(function(p) { if (p.modulos.slice().sort().join('|') === marcados) actual = p.clave; });
  document.querySelectorAll('.adm-perfil').forEach(function(b) { b.classList.toggle('activo', b.getAttribute('data-perfil') === actual); });
}

function moduloCambiado_() {
  marcarPerfilActual_();
  actualizarResumenPersona_();
}

function actualizarResumenPersona_() {
  const esAdmin = document.getElementById('admAdmin').checked;
  const caja = document.getElementById('admResumen');
  document.getElementById('admModulos').classList.toggle('bloqueado', esAdmin);
  const marcados = modulosMarcados_();
  if (esAdmin) {
    caja.className = 'adm-resumen';
    caja.innerHTML = '<b>Resumen:</b> será <b>administrador</b> y podrá usar todo el portal.';
  } else if (marcados.length) {
    caja.className = 'adm-resumen';
    caja.innerHTML = '<b>Resumen:</b> podrá usar ' + marcados.map(function(c) { return '<b>' + escapeHtml(nombreModulo_(c)) + '</b>'; }).join(', ') + '.';
  } else {
    caja.className = 'adm-resumen falta';
    caja.innerHTML = 'Elige un perfil o marca al menos una opción en el paso 2.';
  }
}

function completarCorreo_() {
  const campo = document.getElementById('admCorreo');
  if (campo.readOnly) return;
  campo.value = completarDominio_(campo.value);
  sugerirNombre_();
}

// Completa el nombre a partir del correo, salvo que la persona ya lo haya escrito a mano.
function sugerirNombre_() {
  const campoNombre = document.getElementById('admNombre');
  if (document.getElementById('admCorreo').readOnly) return;
  if (campoNombre.value && campoNombre.value !== nombreAutomatico_) return;
  nombreAutomatico_ = nombreDesdeCorreoNav_(document.getElementById('admCorreo').value);
  campoNombre.value = nombreAutomatico_;
}

function guardarPersona_(e) {
  e.preventDefault();
  completarCorreo_();
  const correo = document.getElementById('admCorreo').value;
  if (!esCorreoValido_(correo)) {
    mostrarModalExito('Revisa el correo: debe verse así, nombre.apellido@bbva.com', 'Atención');
    return;
  }
  const esAdmin = document.getElementById('admAdmin').checked;
  const marcados = modulosMarcados_();
  if (!esAdmin && !marcados.length) {
    actualizarResumenPersona_();
    document.getElementById('admResumen').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const modulos = {};
  ADMIN_DATOS_.modulos.forEach(function(m) { modulos[m.clave] = marcados.indexOf(m.clave) !== -1; });
  const nombre = document.getElementById('admNombre').value.trim() || nombreDesdeCorreoNav_(correo);
  const datos = { correo: correo, nombre: nombre, activo: PERSONA_ACTUAL_ ? PERSONA_ACTUAL_.activo : true, admin: esAdmin, modulos: modulos };

  conBoton_('btnGuardarUsuario', 'Guardando...', function(listo) {
    google.script.run
      .withSuccessHandler(function(res) {
        listo();
        cerrarPersona_();
        mostrarModalExito(res.aviso || ('Listo. ' + nombre + (datos.activo ? ' ya puede entrar al portal.' : ' quedó guardado (todavía sin acceso).') +
          ' Si ya tenía el portal abierto, verá los cambios en máximo 5 minutos.'), res.aviso ? 'Atención' : 'Listo');
        cargarAdmin_();
      })
      .withFailureHandler(function(err) { listo(); mostrarModalExito(err.message, 'Atención'); })
      .adminGuardarUsuario(datos);
  });
}

// ---------- Avisos por correo ----------
function pintarAvisos_() {
  const caja = document.getElementById('admListaAvisos');
  if (!AVISOS_.length) {
    caja.innerHTML = '<div class="empty">Todavía no hay avisos. Agrega uno abajo.</div>';
    return;
  }
  caja.innerHTML = AVISOS_.map(function(a, j) {
    const correos = a.correos.length
      ? a.correos.map(function(c, k) {
          return '<span class="adm-correo">' + escapeHtml(c) +
            '<button type="button" title="Quitar este correo" aria-label="Quitar ' + escapeHtml(c) + '" onclick="quitarCorreoAviso_(' + j + ',' + k + ')">&times;</button></span>';
        }).join('')
      : '<span class="adm-vacio">Nadie recibe este aviso todavía. Agrega un correo.</span>';
    return '<div class="adm-aviso' + (a.activo ? '' : ' apagado') + '">' +
      '<div class="adm-aviso-cab"><div><span class="adm-aviso-pre">Cuando llega:</span>' +
        '<h4>' + escapeHtml(nombreTipoAviso_(a.tipo)) + '</h4>' +
        '<span class="adm-aviso-div">' + (a.division === 'Todas' ? 'De cualquier división' : 'Solo de la división: ' + escapeHtml(a.division)) + '</span></div>' +
        '<label class="adm-switch"><input type="checkbox"' + (a.activo ? ' checked' : '') + ' onchange="cambiarActivoAviso_(' + j + ', this.checked)">' +
        '<span class="adm-switch-ui" aria-hidden="true"></span><span>' + (a.activo ? 'Avisos encendidos' : 'Avisos apagados') + '</span></label></div>' +
      '<div class="adm-aviso-label">Enviar un correo a:</div>' +
      '<div class="adm-correos">' + correos + '</div>' +
      '<div class="adm-agregar"><input id="admNuevoCorreo' + j + '" placeholder="nombre.apellido@bbva.com" autocomplete="off" ' +
        'onkeydown="if (event.key === \'Enter\') { event.preventDefault(); agregarCorreoAviso_(' + j + '); }">' +
        '<button type="button" class="btn-secondary" onclick="agregarCorreoAviso_(' + j + ')">Agregar</button></div>' +
      '<div class="adm-aviso-pie" id="admPieAviso' + j + '">' + pieAviso_(j) + '</div>' +
    '</div>';
  }).join('');
}

function pieAviso_(j) {
  return '<span class="adm-estado" id="admEstadoAviso' + j + '"></span>' +
    '<button type="button" class="btn-link adm-peligro" onclick="pedirEliminarAviso_(' + j + ')">Eliminar este aviso</button>';
}

function estadoAviso_(j, texto, clase) {
  const el = document.getElementById('admEstadoAviso' + j);
  if (!el) return;
  el.className = 'adm-estado' + (clase ? ' ' + clase : '');
  el.textContent = texto;
}

// Cada cambio se guarda solo, para que no haya que acordarse de pulsar «Guardar».
function guardarAviso_(j) {
  const a = AVISOS_[j];
  estadoAviso_(j, 'Guardando...');
  google.script.run
    .withSuccessHandler(function() {
      a.nuevo = false;
      estadoAviso_(j, '✓ Guardado', 'ok');
      pintarResumenAdmin_();
    })
    .withFailureHandler(function(err) {
      estadoAviso_(j, 'No se pudo guardar', 'error');
      mostrarModalExito(err.message, 'Atención');
    })
    .adminGuardarAlerta({ tipo: a.tipo, division: a.division, correos: a.correos.join(', '), activo: a.activo });
}

function agregarCorreoAviso_(j) {
  const campo = document.getElementById('admNuevoCorreo' + j);
  const correo = completarDominio_(campo.value);
  if (!correo) { campo.focus(); return; }
  if (!esCorreoValido_(correo)) { estadoAviso_(j, 'Revisa el correo: nombre.apellido@bbva.com', 'error'); campo.focus(); return; }
  if (AVISOS_[j].correos.indexOf(correo) !== -1) { estadoAviso_(j, 'Ese correo ya está en la lista', 'error'); campo.value = ''; return; }
  AVISOS_[j].correos.push(correo);
  pintarAvisos_();
  guardarAviso_(j);
  const nuevo = document.getElementById('admNuevoCorreo' + j);
  if (nuevo) nuevo.focus();
}

function quitarCorreoAviso_(j, k) {
  AVISOS_[j].correos.splice(k, 1);
  pintarAvisos_();
  guardarAviso_(j);
}

function cambiarActivoAviso_(j, activo) {
  AVISOS_[j].activo = activo;
  pintarAvisos_();
  guardarAviso_(j);
}

function pedirEliminarAviso_(j) {
  document.getElementById('admPieAviso' + j).innerHTML =
    '<div class="adm-confirmar">¿Eliminar este aviso? Nadie recibirá correos de este tipo.' +
    '<button type="button" class="btn-peligro" onclick="eliminarAviso_(' + j + ')">Sí, eliminar</button>' +
    '<button type="button" class="btn-secondary" onclick="cancelarEliminarAviso_(' + j + ')">No</button></div>';
}

function cancelarEliminarAviso_(j) {
  document.getElementById('admPieAviso' + j).innerHTML = pieAviso_(j);
}

function eliminarAviso_(j) {
  const a = AVISOS_[j];
  const quitarDeLista = function() { AVISOS_.splice(j, 1); pintarAvisos_(); pintarResumenAdmin_(); pintarOpcionesNuevoAviso_(); };
  if (a.nuevo) { quitarDeLista(); return; }
  document.getElementById('admPieAviso' + j).innerHTML = '<span class="adm-estado">Eliminando...</span>';
  google.script.run
    .withSuccessHandler(quitarDeLista)
    .withFailureHandler(function(err) { cancelarEliminarAviso_(j); mostrarModalExito(err.message, 'Atención'); })
    .adminEliminarAlerta(a.tipo, a.division);
}

function pintarOpcionesNuevoAviso_() {
  const opcion = function(valor, texto) { return '<option value="' + escapeHtml(valor) + '">' + escapeHtml(texto) + '</option>'; };
  document.getElementById('admNuevoTipo').innerHTML = '<option value="" disabled selected>Elige el tipo de solicitud...</option>' +
    ADMIN_DATOS_.tiposAlerta.map(function(t) { return opcion(t, nombreTipoAviso_(t)); }).join('');
  document.getElementById('admNuevoDivision').innerHTML = ADMIN_DATOS_.divisiones.map(function(d) {
    return opcion(d, d === 'Todas' ? 'De cualquier división' : d);
  }).join('');
}

function agregarTipoAviso_() {
  const tipo = valorCampo_('admNuevoTipo');
  if (!tipo) { mostrarModalExito('Primero elige el tipo de solicitud.', 'Atención'); return; }
  const division = valorCampo_('admNuevoDivision') || 'Todas';
  let j = -1;
  AVISOS_.forEach(function(a, i) { if (a.tipo === tipo && a.division === division) j = i; });
  if (j === -1) {
    AVISOS_.push({ tipo: tipo, division: division, correos: [], activo: true, nuevo: true });
    j = AVISOS_.length - 1;
    pintarAvisos_();
  }
  const campo = document.getElementById('admNuevoCorreo' + j);
  campo.scrollIntoView({ behavior: 'smooth', block: 'center' });
  campo.focus();
  estadoAviso_(j, 'Escribe un correo y pulsa Agregar');
}

// ---------- Configuración técnica ----------
function pintarConfig_() {
  document.getElementById('admConfigCampos').innerHTML = ADMIN_DATOS_.config.map(function(k) {
    return '<div class="form-group"><label for="cfg_' + escapeHtml(k.clave) + '">' + escapeHtml(k.etiqueta) + '</label>' +
      '<input id="cfg_' + escapeHtml(k.clave) + '" data-clave="' + escapeHtml(k.clave) + '" class="form-control" value="' + escapeHtml(k.valor) + '"></div>';
  }).join('');
}

function guardarConfigAdmin(e) {
  e.preventDefault();
  const valores = {};
  document.querySelectorAll('#admConfigCampos input[data-clave]').forEach(function(i) { valores[i.getAttribute('data-clave')] = i.value; });
  conBoton_('btnGuardarConfig', 'Revisando los links...', function(listo) {
    google.script.run
      .withSuccessHandler(function() { listo(); mostrarModalExito('Listo, quedó guardado. Recarga el portal para ver los cambios.', 'Listo'); cargarAdmin_(); })
      .withFailureHandler(function(err) { listo(); mostrarModalExito(err.message, 'Atención'); })
      .adminGuardarConfig(valores);
  });
}

// Deshabilita el botón mientras se ejecuta la acción y lo restaura al terminar.
function conBoton_(id, texto, accion) {
  const btn = document.getElementById(id);
  const original = btn.textContent;
  btn.disabled = true;
  btn.textContent = texto;
  accion(function() { btn.disabled = false; btn.textContent = original; });
}
`;

//####################################################################################################
//  14. ATENCIÓN DE RECLAMOS (revisión nocturna de respuestas en Gmail)
//####################################################################################################
/**
 *  QUÉ HACE
 *    Cada noche revisa las consultas de Reclamos sin fecha de atención, busca en Gmail la
 *    respuesta a cada una por su código y marca en el Sheet «Atendido» y «Fecha de atención».
 *    La fecha registrada es la del correo de respuesta, no la de la revisión nocturna.
 *
 *  CÓMO ACTIVARLO (una sola vez, después de instalarPortal)
 *    1. La cuenta que RESPONDE los correos de Reclamos abre este proyecto de Apps Script
 *       (necesita ser editora del proyecto y del Sheet «RRJJ · Reclamos (privado)»).
 *    2. Elige la función instalarRevisionNocturna y pulsa Ejecutar. Acepta los permisos.
 *    Un script solo puede leer el Gmail de la cuenta que lo activa: si responden varias
 *    cuentas, cada una repite el paso 2.
 *
 *  CÓMO PROBARLO
 *    Registra una consulta en el portal y respóndela desde OTRA cuenta distinta a la que la
 *    registró (las respuestas de quien registró la consulta no cuentan como atención).
 *    Luego ejecuta actualizarAtencionReclamos y revisa la fila en el Sheet.
 */

// Columnas que usa la revisión. Si renombras una en el Sheet, cámbiala aquí también.
const CONFIG_COLUMNA_CODIGO = 'Código de consulta';
const CONFIG_COLUMNA_REGISTRADO_POR = 'Registrado por';
const CONFIG_COLUMNA_ATENDIDO = 'Atendido';
const CONFIG_COLUMNA_FECHA_ATENCION = 'Fecha de atención';

// Marca que se escribe en la columna «Atendido».
const CONFIG_MARCA_ATENDIDO = '✔';

// Hora aproximada de la revisión diaria (0 a 23). Si la cambias, vuelve a ejecutar
// instalarRevisionNocturna para que tome la nueva hora.
const CONFIG_HORA_REVISION = 22;

// Minutos máximos por revisión (Apps Script corta a los 6). Lo que falte queda para la noche siguiente.
const CONFIG_MAX_MINUTOS = 5;

function actualizarAtencionReclamos() {
  const hoja = SpreadsheetApp.openById(ids_().ID_RECLAMOS).getSheetByName(PESTANAS_.RECLAMOS);
  if (!hoja) throw new Error('No existe la pestaña «' + PESTANAS_.RECLAMOS + '» en el Sheet de Reclamos.');

  const datos = hoja.getDataRange().getValues();
  if (datos.length < 2) return;

  const colCodigo = columnaObligatoria_(datos[0], CONFIG_COLUMNA_CODIGO);
  const colRegistrado = columnaObligatoria_(datos[0], CONFIG_COLUMNA_REGISTRADO_POR);
  const colAtendido = columnaObligatoria_(datos[0], CONFIG_COLUMNA_ATENDIDO);
  const colFecha = columnaObligatoria_(datos[0], CONFIG_COLUMNA_FECHA_ATENCION);

  const limite = Date.now() + CONFIG_MAX_MINUTOS * 60 * 1000;
  let marcadas = 0;

  for (let i = 1; i < datos.length; i++) {
    if (Date.now() > limite) {
      console.warn('Se alcanzó el tiempo máximo. El resto se revisará en la próxima ejecución.');
      break;
    }

    const codigo = String(datos[i][colCodigo] || '').trim();
    if (!codigo || datos[i][colFecha]) continue;

    const fecha = buscarPrimeraRespuesta_(codigo, datos[i][colRegistrado]);
    if (fecha) {
      hoja.getRange(i + 1, colFecha + 1).setValue(fecha);
      hoja.getRange(i + 1, colAtendido + 1).setValue(CONFIG_MARCA_ATENDIDO);
      marcadas++;
    }
  }

  console.log('Consultas marcadas como atendidas: ' + marcadas);
}

// Fecha de la primera respuesta a la consulta, o null si aún no la responden. Cuenta como
// respuesta un «Re:» que no venga de quien registró la consulta; los reenvíos no cuentan.
function buscarPrimeraRespuesta_(codigo, registradoPor) {
  const registrante = String(registradoPor || '').trim().toLowerCase();
  let primera = null;

  GmailApp.search('subject:"' + codigo + '"', 0, 5).forEach(function (hilo) {
    hilo.getMessages().forEach(function (mensaje) {
      if (!/^\s*re\s*:/i.test(mensaje.getSubject())) return;
      if (registrante && mensaje.getFrom().toLowerCase().indexOf(registrante) !== -1) return;
      if (!primera || mensaje.getDate() < primera) primera = mensaje.getDate();
    });
  });

  return primera;
}

function columnaObligatoria_(encabezados, nombre) {
  const posicion = encabezados.map(function (h) { return String(h).trim(); }).indexOf(nombre);
  if (posicion === -1) throw new Error('No existe la columna «' + nombre + '» en la pestaña ' + PESTANAS_.RECLAMOS + '.');
  return posicion;
}

// Activa la revisión diaria para la cuenta que lo ejecuta. Se puede ejecutar más de una vez sin
// duplicar la revisión (solo reemplaza los disparadores de esa misma cuenta).
function instalarRevisionNocturna() {
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'actualizarAtencionReclamos') ScriptApp.deleteTrigger(trigger);
  });

  ScriptApp.newTrigger('actualizarAtencionReclamos')
    .timeBased()
    .everyDays(1)
    .atHour(CONFIG_HORA_REVISION)
    .create();

  console.log('Revisión nocturna activada para ' + Session.getEffectiveUser().getEmail() + '.');
}
