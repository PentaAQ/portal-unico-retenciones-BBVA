# Cómo instalar el portal (paso a paso)

Esta guía está pensada para hacerse **una sola vez**, con calma, en unos 20 minutos. No hace falta saber programar: solo copiar, pegar y pulsar botones.

> ¿Solo quieres ver cómo se ve? Abre la **[demostración](https://pentaaq.github.io/portal-unico-retenciones-BBVA/demo/)**. No hay que instalar nada.

## Antes de empezar

Necesitas:

- tu cuenta de Google del trabajo (la del banco);
- abrir estos dos archivos de este repositorio, para copiar su contenido:
  - [`Code.gs`](../Code.gs): todo el portal;
  - [`appsscript.json`](../appsscript.json): los permisos.

Para copiar un archivo desde GitHub, ábrelo y pulsa el botón **Copiar** (dos cuadraditos), arriba a la derecha del código.

---

## Paso 1. Crear la carpeta en Drive

1. Entra a [drive.google.com](https://drive.google.com).
2. Pulsa **+ Nuevo → Carpeta nueva** y ponle un nombre, por ejemplo `Portal Retenciones`.
3. Abre la carpeta y **copia el link** de la barra del navegador. Lo usarás en el paso 3.

**No compartas la carpeta completa con nadie.** El portal da los permisos que hacen falta por su cuenta.

## Paso 2. Crear el proyecto y pegar el código

1. Entra a [script.google.com](https://script.google.com) y pulsa **Nuevo proyecto**.
2. Arriba a la izquierda, cambia el nombre «Proyecto sin título» por `Portal Retenciones`.
3. Verás un archivo llamado `Código.gs` con unas líneas. **Borra todo** lo que tenga y **pega** el contenido de [`Code.gs`](../Code.gs).
4. Pulsa el ícono del **disquete** (Guardar).

### Pegar los permisos

1. En la barra izquierda, pulsa el **engranaje** (Configuración del proyecto).
2. Marca la casilla **Mostrar el archivo de manifiesto "appsscript.json" en el editor**.
3. Vuelve al editor (el ícono **< >**). Ahora aparece el archivo `appsscript.json`.
4. Ábrelo, **borra todo** su contenido, **pega** el de [`appsscript.json`](../appsscript.json) y guarda.

## Paso 3. Indicar la carpeta

1. Vuelve a `Código.gs`.
2. Busca esta línea (está casi al inicio; puedes usar **Ctrl + F** o **Cmd + F** y escribir `CONFIG_CARPETA_RAIZ`):

   ```js
   const CONFIG_CARPETA_RAIZ = 'PEGAR_AQUI_LINK_O_ID';
   ```

3. Reemplaza `PEGAR_AQUI_LINK_O_ID` por el link de la carpeta del paso 1. **Deja las comillas.** Debe quedar así:

   ```js
   const CONFIG_CARPETA_RAIZ = 'https://drive.google.com/drive/folders/xxxxxxxx';
   ```

4. Guarda.

## Paso 4. Instalar (el portal se arma solo)

1. Arriba, junto al botón **Ejecutar**, hay una lista de funciones. Elige **`instalarPortal`**.
2. Pulsa **Ejecutar**.
3. Google pedirá permisos:
   1. **Revisar permisos**;
   2. elige tu cuenta;
   3. si aparece «Google no verificó esta app», pulsa **Configuración avanzada → Ir a Portal Retenciones**;
   4. **Permitir**.
4. Espera a que abajo diga **Ejecución completada** (puede tardar un minuto).

El instalador ya creó los Sheets, las pestañas, las columnas y las carpetas, y te dejó como **administrador**. Si algo falla, puedes volver a ejecutarlo: reutiliza lo que ya existe y solo agrega lo que falte.

## Paso 5. Publicar el portal

1. Arriba a la derecha, pulsa **Implementar → Nueva implementación**.
2. En el engranaje de *Seleccionar tipo*, elige **Aplicación web**.
3. Completa:
   - **Descripción:** `v1.1.0`;
   - **Ejecutar como:** **Yo**;
   - **Quién tiene acceso:** **cualquier persona de tu dominio** (solo personas del banco).
4. Pulsa **Implementar** y **copia la URL de la aplicación web**. **Ese es el link del portal.**

## Paso 6. Primeros ajustes dentro del portal

Abre el link del portal y entra a **Administración**.

1. **Configuración técnica**: pega los links del Sheet en vivo del OS, del Sheet de indicadores y de la carpeta de históricos. Opcionalmente, también el link del logo oficial. Pulsa **Guardar cambios**.
2. **Personas**: pulsa **+ Agregar persona**, escribe el correo (basta `nombre.apellido`), elige un perfil y pulsa **Guardar**.
3. **Avisos por correo**: en cada tipo de solicitud, escribe el correo de quien debe enterarse y pulsa **Agregar**.

Para **Reclamos**, la cuenta que responde esos correos debe abrir el proyecto, elegir **`instalarRevisionNocturna`** y pulsar **Ejecutar**, solo una vez.

Listo: comparte el link del portal con las personas que agregaste.

---

## Cuando haya una versión nueva

1. Abre el proyecto en [script.google.com](https://script.google.com).
2. En `Código.gs`, borra todo, pega el `Code.gs` nuevo y vuelve a escribir el link de tu carpeta en `CONFIG_CARPETA_RAIZ` (paso 3). Guarda.
3. Pulsa **Implementar → Gestionar implementaciones**, luego el **lápiz** y, en *Versión*, **Nueva versión → Implementar**.

**No crees una implementación nueva:** así el link del portal sigue siendo el mismo.

## Si algo no funciona

| Lo que ves | Qué hacer |
|---|---|
| «Falta configurar …» | Pega ese link en **Administración → Configuración técnica**. |
| Una persona dice que no puede entrar | En **Personas**, revisa que diga «Puede entrar». Si dice «Sin acceso», pulsa **Dar acceso otra vez**. |
| No llega un correo de aviso | En **Avisos por correo**, revisa que el correo esté en la lista y que el aviso esté encendido. |
| Hiciste un cambio y no se ve | Espera 5 minutos y recarga la página con **Ctrl + Shift + R** (en Mac, **Cmd + Shift + R**). |
| Quieres revisar todo de una vez | En el editor, elige **`verificarConfiguracion`** y pulsa **Ejecutar**. Abajo verás qué está bien y qué falta. |
