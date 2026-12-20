# Alternativas de envío inactivas

Los formularios de /contacto/ utilizan Formspree directamente. El Worker y el servicio SMTP de esta carpeta no intervienen en el envío. Para cambiar de proveedor habría que adaptar también el cliente y el aviso de privacidad.

## Cloudflare Workers y Resend

Para activar el envío tras autorizar el despliegue, verifica el dominio remitente en Resend y confirma que gomadez.com está en Cloudflare con proxy activo. Revisa la ruta y MAIL_FROM de wrangler.toml. Desde _server, con Wrangler autenticado, configura RESEND_API_KEY como secreto del Worker con `wrangler secret put RESEND_API_KEY` y despliega con `wrangler deploy`. No guardes el secreto en archivos públicos. El binding REQUESTS limita los intentos por IP. Revisa el identificador de namespace antes del despliegue para evitar compartir el contador con otro servicio.

El servidor solo envía a info@gomadez.com. Verifica GET y prueba ambos recorridos con direcciones controladas antes del lanzamiento. Las claves de idempotencia evitan reenviar la misma solicitud en reintentos de una sesión. El frontend nunca debe contener claves.

## Alternativa SMTP

En lugar del Worker, sirve contacto:application desde este directorio en un servidor Python WSGI y enruta únicamente /api/contacto por HTTPS. Configura SMTP_HOST, SMTP_USER, SMTP_PASSWORD y SMTP_FROM con TLS en el puerto 465. Aplica límites en el proxy y evita registrar datos de contacto. Esta alternativa no incluye la deduplicación del proveedor de Resend.
