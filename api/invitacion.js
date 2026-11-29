// Invitación con IA para "Mi Plan de Acción" (New Generaxion).
// Necesita la variable de entorno ANTHROPIC_API_KEY en Vercel. Sin ella, el botón no aparece.
const LIM_IP = 10;      // invitaciones por persona (IP) al día
const LIM_DIA = 1500;   // tope total al día (protege el costo)
const MODEL = process.env.IA_MODEL || 'claude-haiku-5-5';
const cuentas = new Map(); let dia = '', total = 0;
const TIPO = { c: 'me conoce bien (contacto caliente)', z: 'me conoce pero no le hablo hace tiempo', r: 'lo conocí hace poco', f: 'no me conoce: referido o redes (contacto frío)' };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.ANTHROPIC_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ ok: !!key });
  if (req.method !== 'POST') return res.status(405).json({ error: 'metodo' });
  if (!key) return res.status(503).json({ error: 'sin_clave' });

  const hoy = new Date().toISOString().slice(0, 10);
  if (hoy !== dia) { dia = hoy; total = 0; cuentas.clear(); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const n = cuentas.get(ip) || 0;
  if (n >= LIM_IP || total >= LIM_DIA) return res.status(429).json({ error: 'limite' });

  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b) } catch (e) { b = {} } }
  b = b || {};
  const d = String(b.d || '').trim().slice(0, 800);
  const nombre = String(b.nombre || 'el socio').trim().slice(0, 60);
  const tipo = TIPO[b.tipo] ? b.tipo : 'c';
  if (!d) return res.status(400).json({ error: 'vacio' });

  const prompt = `Eres coach de invitación de un equipo de distribuidores independientes de Fuxion en Latinoamérica (New Generaxion). Escribe 2 mensajes cortos de WhatsApp, en español neutro de Perú, cercano, tratando de TÚ (tú eres, tú tienes; nunca vos, sos, tenés ni usted), para que ${nombre} escriba a esta persona.
Tipo de contacto: ${TIPO[tipo]}.
Lo que cuenta de la persona: """${d}"""
Método del equipo: si es caliente, el objetivo es agendar una reunión (Zoom, Meet o en persona) con 2 opciones de horario, sin explicar el negocio por chat. Si es frío o no le habla hace tiempo, primero reconectar con interés genuino (familia, ocupación, recreación, misión) y luego ofrecer un video corto de 4 minutos preguntando "si te lo mando, ¿lo ves?". Postura segura, sin rogar, sin presión.
Reglas: no prometas ingresos ni resultados de salud; no digas que un producto cura; no uses la palabra "oficial"; no menciones montos de dinero; máximo 60 palabras por mensaje; usa el nombre de la persona si aparece; máximo 1 emoji.
Responde solo JSON, sin texto antes ni después: {"opciones":[{"titulo":"2-4 palabras","mensaje":"..."},{"titulo":"...","mensaje":"..."}],"consejo":"una frase corta sobre cómo seguir"}`;

  cuentas.set(ip, n + 1); total++;
  try {
    const llamar = extra => fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify(Object.assign({ model: MODEL, max_tokens: 3000, messages: [{ role: 'user', content: prompt }] }, extra))
    });
    let r = await llamar({ thinking: { type: 'disabled' } });
    if (r.status === 400) r = await llamar({});
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: 'ia', detalle: j && j.error && j.error.type });
    const txt = (j.content || []).map(c => c.text || '').join('');
    let out = null;
    const a = txt.indexOf('{'), z = txt.lastIndexOf('}');
    if (a >= 0 && z > a) { try { out = JSON.parse(txt.slice(a, z + 1)) } catch (e) { out = null } }
    if (!out || !Array.isArray(out.opciones)) return res.status(502).json({ error: 'formato' });
    return res.status(200).json(out);
  } catch (e) { return res.status(502).json({ error: 'ia' }); }
};
