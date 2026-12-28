# Portal Único de Retenciones Judiciales · BBVA

Aplicación web hecha en **Google Apps Script** que reúne en un solo portal las tareas de Retenciones Judiciales:

- consultar embargos;
- registrar solicitudes y consultas de Reclamos;
- derivar oficios, con criticidad asignada por IA;
- ver indicadores;
- administrar los accesos.

**Versión 1.1.0**: todo el sistema está en un solo archivo, [`Code.gs`](Code.gs).

> **[▶ Ver la demostración interactiva](https://pentaaq.github.io/portal-unico-retenciones-BBVA/demo/)**: solo el frontend, con datos ficticios. No hay que instalar nada.
> **[📘 Guía de instalación paso a paso](docs/instalacion.md)**: para dejar el portal funcionando, sin saber programar.

![Recorrido por el portal](docs/img/portal-demo.gif)

> Las imágenes usan **datos ficticios**. Este repositorio no contiene datos de clientes, IDs de Drive ni correos reales.

---

## Módulos

| Módulo | Qué hace |
|---|---|
| **Consulta de embargo** | Busca por expediente, resolución, NB, documento o fecha de cargo en el Sheet en vivo del OS y en los históricos mensuales (`.xlsx`). <br>Muestra el estado del caso (RECIBIDO, VIGENTE o LEVANTADO) y abre un detalle con los datos del cliente, la entidad, los conceptos, la situación, los cargos y los abonos o cheques. <br>Genera un PDF que se puede compartir con el cliente. |
| **Formularios** | Registro de solicitudes con reglas según el tipo. Las solicitudes de CTS, Toma de dicho y CAF se guardan en su propia pestaña, y CAF va a un Sheet privado. Envía alertas por correo y cada usuario consulta solo lo que registró. |
| **Notificación** | Envío de cargos, derivación de oficios y procesos de colaboradores. Valida que el archivo sea PDF, JPG o PNG y pese 25 MB como máximo, y le pone un nombre descriptivo. |
| **Reclamos** | Registro de consultas con un sustento obligatorio. Una revisión nocturna busca la respuesta en Gmail y marca la consulta como atendida. |
| **Indicadores** | Levantamientos del mes, cumplimiento del ANS, casos críticos, volumen anual y distribución por entidad. |
| **Administración** | Pensada para alguien que no sabe de tecnología. **Personas**: dar o quitar acceso con perfiles listos en 3 pasos. **Avisos por correo**: quién recibe el correo de cada tipo de solicitud (se guarda solo). **Configuración técnica**: links del OS, solo si lo pide soporte. Cada cambio queda registrado en una bitácora. |

| | |
|---|---|
| ![Detalle del expediente](docs/img/detalle-expediente.png) | ![Administración: personas](docs/img/administracion.png) |
| ![Agregar persona con un perfil](docs/img/administracion-persona.png) | ![Avisos por correo](docs/img/administracion-avisos.png) |
| ![Indicadores](docs/img/indicadores.png) | ![Vista en móvil](docs/img/movil.png) |

## Instalación (una sola vez)

Resumen rápido. La versión con cada clic explicado está en la **[guía de instalación](docs/instalacion.md)**.

1. Crea una carpeta en Google Drive para el portal. **No la compartas completa.**
2. Crea un proyecto en [script.google.com](https://script.google.com) y pega [`Code.gs`](Code.gs).
   - En *Configuración del proyecto*, activa **Mostrar el archivo de manifiesto** y pega [`appsscript.json`](appsscript.json). Este archivo habilita **Drive API v2**.
3. En `Code.gs`, pega el link de la carpeta en `CONFIG_CARPETA_RAIZ` y guarda.
4. Elige la función **`instalarPortal`**, pulsa **Ejecutar** y acepta los permisos.
   - Crea los Sheets, las pestañas, las columnas y las carpetas, y te deja como administrador.
   - Se puede volver a ejecutar: reutiliza lo que ya existe y agrega lo que falte.
5. Ve a **Implementar → Nueva implementación → Aplicación web**. En *Ejecutar como* elige **Yo**, y en *Quién tiene acceso*, **tu dominio**.

Después, en el portal, entra a **Administración**:

- **Configuración técnica** (solo la primera vez): pega los links del Sheet en vivo del OS, del Sheet de indicadores y de la carpeta de históricos. Opcionalmente, también el link del logo oficial.
- **Personas**: pulsa **+ Agregar persona**, escribe su correo (basta `nombre.apellido`), elige un perfil y guarda.
- **Avisos por correo**: en cada tipo de solicitud, escribe un correo y pulsa **Agregar**. Para quitarlo, pulsa la ✕.

### Perfiles listos

| Perfil | Qué puede usar |
|---|---|
| Oficina / Ejecutivo | Formularios y Notificación |
| Analista de Retenciones | Consulta de embargo, Formularios, Notificación e Indicadores |
| Reclamos | Reclamos |
| Cumplimiento CAF | Formularios y Solicitudes CAF |
| Personalizado | Se marcan las opciones una por una |

Los perfiles se cambian en la constante `PERFILES_` de `Code.gs`. **Quitar acceso** no borra a la persona: la deja «Sin acceso» y se puede volver a activar con **Dar acceso otra vez**.

Para **Reclamos**, la cuenta que responde los correos ejecuta una vez **`instalarRevisionNocturna`**.

### Actualizar a una versión nueva

1. Pega el `Code.gs` nuevo y guarda.
2. Ve a **Implementar → Gestionar implementaciones**, pulsa el **lápiz** y en *Versión* elige **Nueva versión**. Así el link no cambia.

## Lo que crea el instalador

```
Carpeta raíz/
├── RRJJ · Administración        (Usuarios, Alertas, Configuración, Bitácora)
├── RRJJ · Solicitudes           (SOLICITUDES, CTS, TOMA DE DICHO)
├── RRJJ · Notificaciones        (DERIVACION DE OFICIOS, CLASIFICACION IA, ENVIO DE CARGOS, PROCESOS DE COLABORADORES)
├── Oficios - Entrada/  ·  Envío de cargos/  ·  Procesos de colaboradores/  ·  Sustentos de solicitudes/
├── CAF (privado)/        → RRJJ · Solicitudes CAF (privado)
├── Reclamos (privado)/   → RRJJ · Reclamos (privado)
└── _sistema (privado)/   → Caché de históricos
```

## Criticidad de oficios con IA

Un flujo de **Google Workspace Flows** detecta cada oficio nuevo en `Oficios - Entrada` y lo lee con Gemini. Luego escribe la criticidad (ALTA, MEDIA o BAJA) y su motivo en la pestaña `CLASIFICACION IA`. El Sheet muestra ese resultado automáticamente con una fórmula.

La guía para armar el flujo y el prompt están en [`docs/flujo-criticidad-workspace-flows.md`](docs/flujo-criticidad-workspace-flows.md).

## Datos protegidos del OS

El OS guarda cifrados algunos datos sensibles, con el prefijo `AES1:`. Son el nombre del cliente, el documento, el código de cliente, las cuentas y los montos del robot.

- El portal **no los descifra**: los muestra como «🔒 Protegido» en pantalla y como «—» en el PDF.
- Nunca los interpreta como números.
- Los casos con el documento cifrado no aparecen al buscar por N° de documento. En ese caso, búscalos por expediente, resolución o NB.

## Notas técnicas

- El frontend (CSS, HTML y JS) está dentro de `Code.gs`, en las constantes `FRONT_ESTILOS_`, `FRONT_CUERPO_` y `FRONT_SCRIPT_`. Esas constantes usan ``String.raw`…` ``, así que **dentro de ellas no se pueden escribir acentos graves ni `${`**.
- El diseño sigue el **Manual de Marca BBVA 2026**:
  - Títulos en Source Serif 4 y texto en Lato, las sustitutas de las fuentes de marca en Google.
  - Paleta Sand, Electric Blue, Serene Blue y Midnight.
  - Medidas en múltiplos de 8 px y radios en múltiplos de 4.
- Zona horaria: `America/Lima`. Entorno: V8.
- Herramientas para ejecutar desde el editor: `verificarConfiguracion`, `diagnosticarHistoricos`, `diagnosticarCamposCaso(nb)` y `reiniciarInstalacion`.

---

Versión **1.1.0** · Uso interno.
