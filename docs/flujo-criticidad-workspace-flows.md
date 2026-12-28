# Flujo de criticidad de oficios (Google Workspace Flows)

## Qué hace
Cuando una oficina registra un oficio en **NOTIFICACIÓN > Derivación de oficios**, el portal:

1. Guarda el archivo en la carpeta **`Oficios - Entrada`** con un nombre descriptivo:
   `OFI_<oficina>_<ENTIDAD>_<TIPO-DOC>_<aaaammdd-hhmmss>_<id4>.pdf`
   Por ejemplo: `OFI_0123_PODER-JUDICIAL_ORDEN-DE-EMBARGO_20261223-143205_A3F9.pdf`
2. Agrega una fila en la pestaña **`DERIVACION DE OFICIOS`** del Sheet *RRJJ · Notificaciones*, con quién la subió, la fecha, la entidad, el tipo, el código de oficina, el link y el **Código** (el nombre del archivo sin extensión).
3. Las dos últimas columnas, **Criticidad** y **Motivo de criticidad**, son fórmulas. Muestran lo que el flujo escriba en la pestaña **`CLASIFICACION IA`**. Mientras no haya nada, Criticidad dice «Pendiente».

El flujo solo tiene que **leer el archivo nuevo y agregar una fila** en `CLASIFICACION IA`. No toca la fila del operativo, así que no interfiere con su trabajo.

```
Oficina sube oficio ─► Portal ─► Drive: Oficios - Entrada/OFI_....pdf
                         │
                         └──► Sheet: DERIVACION DE OFICIOS (fila + Criticidad = fórmula)
                                                    ▲
Workspace Flow: «archivo nuevo en Oficios - Entrada» │
   └─► Gemini / Gem lee el PDF ─► agrega fila en CLASIFICACION IA (Código, Criticidad, Motivo…)
```

## Cómo armar el flujo
Ve a flows.workspace.google.com y elige **Crear flujo**. Los nombres de los pasos pueden variar un poco según la versión.

| Paso | Configuración |
|---|---|
| **1. Inicio (disparador)** | *Drive: cuando se agrega un archivo a una carpeta* → carpeta `Oficios - Entrada` (está dentro de la carpeta raíz del portal). |
| **2. Leer y clasificar** | *Pedir a Gemini* (o *Pedir a una Gem*, si se reutiliza la gema del OS) → adjuntar el **archivo del paso 1** y pegar el prompt de abajo. |
| **3. Guardar el resultado** | *Sheets: agregar una fila* → Sheet `RRJJ · Notificaciones`, pestaña `CLASIFICACION IA`. Columnas: **Código** = nombre del archivo del paso 1 · **Criticidad**, **Motivo**, **Entidad detectada**, **Tipo detectado** = cada parte de la respuesta del paso 2 · **Fecha de clasificación** = fecha actual. |
| **4. (Opcional) Aviso** | Si la criticidad es ALTA → *Gmail: enviar correo* (o *Chat: enviar mensaje*) al equipo, con el link del archivo. |

> **Código:** puede ir con o sin extensión (`OFI_…_A3F9` o `OFI_…_A3F9.pdf`). La fórmula del portal busca por el inicio del texto, así que las dos formas funcionan.

Para que el paso 3 sea simple, el prompt pide una respuesta en **4 líneas fijas**. Si tu versión de Flows permite «extraer campos» o «salida estructurada», usa esos 4 campos. Si no, guarda la respuesta completa en «Criticidad»: la primera palabra seguirá siendo ALTA, MEDIA o BAJA.

## Prompt de criticidad (punto de partida; ajústalo con la guía del área)

```
Eres analista del área de Retenciones Judiciales de BBVA Perú. Lee el documento adjunto
(resolución, oficio o notificación de una autoridad) y clasifica su CRITICIDAD.

ALTA si se cumple al menos una condición:
- Contiene un APERCIBIMIENTO (bajo apercibimiento de multa, de denuncia, de responsabilidad, etc.).
- Impone o amenaza con una MULTA al banco.
- Menciona DOBLE PAGO, pago en exceso o responsabilidad solidaria del banco.
- Otorga un PLAZO igual o menor a 3 días (hábiles o calendario) o dice «inmediato», «bajo responsabilidad», «de forma urgente».
- Menciona DENUNCIA penal, desacato, resistencia o desobediencia a la autoridad, o remisión de copias al Ministerio Público.
- Es un REITERATIVO o segundo requerimiento por incumplimiento.

MEDIA si no es ALTA pero:
- Ordena un embargo, una variación de importe o un requerimiento de cheque o fondos con un plazo mayor a 3 días.
- Pide información o una respuesta en un plazo definido.

BAJA si:
- Es un levantamiento, una suspensión o un documento informativo sin plazo ni sanción.

Responde SOLO con estas 4 líneas, sin texto adicional:
CRITICIDAD: <ALTA | MEDIA | BAJA>
MOTIVO: <frase corta citando la palabra o el plazo que justifica la criticidad>
ENTIDAD: <autoridad o entidad que emite el documento>
TIPO: <Orden de Embargo | Orden de Levantamiento | Requerimiento de cheque/fondos | Orden de Variación de importe | Orden de Suspensión | Otro>
```

## Cómo probarlo
1. Registra un oficio de prueba desde el portal. La fila nueva debe mostrar **Criticidad = Pendiente**.
2. Abre el flujo y revisa su **actividad**: debe haberse ejecutado con ese archivo.
3. En `CLASIFICACION IA` debe aparecer una fila con el mismo Código. La fila del oficio pasa a mostrar la criticidad.
4. Si el flujo no se ejecuta, prueba sin Flows: escribe a mano en `CLASIFICACION IA` el Código y `ALTA`. Si la criticidad aparece, el portal funciona y lo que falla es el flujo.

## Riesgos y notas
- **Licencia:** Workspace Flows y Gemini dependen de la edición de Google Workspace de BBVA y de que TI lo tenga habilitado. Confírmalo antes de la marcha blanca.
- **Permisos:** la cuenta dueña del flujo necesita acceso de **lector** a `Oficios - Entrada` y de **editor** al Sheet *RRJJ · Notificaciones*.
- **Una sola carpeta:** el flujo vigila solo `Oficios - Entrada`. La entidad y el tipo ya quedan en columnas del Sheet y en el nombre del archivo. Si se crean subcarpetas, el flujo no las ve.
- **No muevas ni renombres** los archivos de `Oficios - Entrada`: el Código del nombre es lo que une la fila con su criticidad.
