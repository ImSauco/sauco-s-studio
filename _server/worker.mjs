const limits = {nombre:90, email:200, mensaje:800, producto:100, presupuesto:60, plazo:60, empresa:100, telefono:35, origen:40};
const services = ['Launch','Signature','Complete','Aplicación','Automatización','Rediseño','Orientación'];

function valid(data) {
  if (!data || data.website || !['general','proyecto'].includes(data.tipo)) return false;
  for (const [field, length] of Object.entries(limits)) {
    const value = data[field] ?? '';
    if (typeof value !== 'string' || value.length > length || (field !== 'mensaje' && /[\r\n]/.test(value))) return false;
  }
  return data.nombre?.trim() && data.mensaje?.trim()
    && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(data.email || '')
    && typeof data.id === 'string' && /^[a-f0-9-]{36}$/i.test(data.id)
    && (data.tipo === 'general' ? data.producto === 'Consulta general' : services.includes(data.producto));
}

export default {
  async fetch(request, env) {
    const reply = (status, data = { sent:false }) => Response.json(data, { status, headers:{'Cache-Control':'no-store'} });
    const url = new URL(request.url);
    if (url.pathname !== '/api/contacto') return reply(404);
    const ready = Boolean(env.RESEND_API_KEY && env.MAIL_FROM && env.REQUESTS);
    if (request.method === 'GET') return reply(200,{ready});
    if (request.method !== 'POST') return reply(405);
    if (!ready) return reply(503);
    if (request.headers.get('Origin') !== url.origin) return reply(403);
    if (request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') return reply(415);
    const length = Number(request.headers.get('Content-Length'));
    if (!length || length > 12000) return reply(413);
    const ip = request.headers.get('CF-Connecting-IP');
    const {success} = await env.REQUESTS.limit({key:ip || 'unknown'});
    if (!success) return reply(429);
    const data = await request.json().catch(() => null);
    if (!valid(data)) return reply(400);
    const subject = data.tipo === 'general' ? 'Consulta general' : 'Proyecto · ' + data.producto;
    const text = Object.keys(limits).filter(key => data[key]).map(key => key + ': ' + data[key]).join('\n');
    try {
      const result = await fetch('https://api.resend.com/emails', {
        method:'POST',
        headers:{Authorization:'Bearer ' + env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':'gomadez/' + data.id},
        body: JSON.stringify({from:env.MAIL_FROM,to:['info@gomadez.com'],reply_to:data.email,subject:'Gomadez · ' + subject,text}),
        signal: AbortSignal.timeout(12000)
      });
      if (!result.ok || !(await result.json()).id) return reply(502);
      return reply(200,{sent:true});
    } catch { return reply(502); }
  }
};
