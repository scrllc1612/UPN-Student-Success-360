# UPN Student Success 360

## Accesos

- **Inicio:** abre `index.html` o usa `index.html#welcome`.
- **Formulario estudiantil:** `index.html#student-form`.
- **Acceso administrativo:** `index.html#admin-login`.
- **Panel administrativo:** `index.html#admin` después de iniciar sesión.

Credenciales de demostración:

- Usuario: `admin`
- Contraseña: `upn360`

## Registro estudiantil

1. El estudiante abre el enlace o escanea el QR.
2. Completa y envía el formulario.
3. El registro se guarda en `localStorage`.
4. El sistema recalcula Health Score, riesgo, alertas, segmentos, insights y reportes.

## Compartir enlace y QR

En el panel administrativo, abre **Formulario / QR**. Desde allí puedes:

- Copiar la URL del formulario.
- Abrir una vista previa.
- Descargar el QR en formato PNG.

## Nota de despliegue

Una URL `file://` solo funciona en el equipo donde existen los archivos. Para abrir el formulario desde otros celulares, publica `index.html`, `styles.css` y `app.js` en un servidor HTTPS.

`localStorage` no sincroniza datos entre dispositivos. Para centralizar respuestas reales de varios estudiantes se necesita conectar posteriormente una API o base de datos compartida.
