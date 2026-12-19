import test from 'node:test';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

test('La confirmación requiere aceptación del proveedor y una consulta válida', async t => {
  const origin = 'https://gomadez.com';
  const env = {RESEND_API_KEY:'test', MAIL_FROM:'test@example.com', REQUESTS:{limit:async()=>({success:true})}};
  const data = {id:crypto.randomUUID(),tipo:'proyecto',producto:'Launch',nombre:'Ejemplo',email:'persona@example.com',mensaje:'Consulta'};
  const mock = t.mock.method(globalThis, 'fetch', async () => Response.json({id:'accepted'}));
  function submit(changes = {}) {
    const body = JSON.stringify({...data,...changes});
    return worker.fetch(new Request(origin + '/api/contacto', {
      method:'POST', body, headers:{Origin:origin,'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(body))}
    }),env);
  }
  assert.equal((await submit({email:'incorrecto'})).status,400);
  assert.equal((await submit({website:'spam'})).status,400);
  assert.equal((await submit({mensaje:'  '})).status,400);
  assert.equal(mock.mock.callCount(),0);
  assert.equal((await (await submit()).json()).sent,true);
  const options = mock.mock.calls[0].arguments[1];
  assert.equal(JSON.parse(options.body).reply_to,data.email);
  assert.equal(options.headers['Idempotency-Key'],'gomadez/'+data.id);
  assert.equal((await submit({tipo:'general',producto:'Consulta general',id:crypto.randomUUID()})).status,200);
  mock.mock.mockImplementation(async()=>new Response(null,{status:500}));
  assert.equal((await submit()).status,502);
  env.REQUESTS.limit = async()=>({success:false});
  assert.equal((await submit()).status,429);
});