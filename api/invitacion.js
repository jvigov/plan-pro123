// Coach New Generaxion para "Mi Plan de Acción": arma invitaciones y responde preguntas.
// Clave en Vercel: ANTHROPIC_API_KEY. Conocimiento en api/_lib/conocimiento.js.
const KB = require('./_lib/conocimiento.js');
const PROD = require('./_lib/productos.js');
const DOCTOR = require('./_lib/doctor.js');
const LIM_IP = 25;      // usos por persona (IP) al día
const LIM_DIA = 2000;   // tope total al día
const MODEL = process.env.IA_MODEL || 'claude-haiku-5-5';
const cuentas = new Map(); let dia = '', total = 0;
const TIPO = { c: 'me conoce bien (contacto caliente)', z: 'me conoce pero no le hablo hace tiempo (frío)', r: 'lo conocí hace poco (frío)', f: 'no me conoce: referido o redes (frío)' };
const corta = (s, n) => String(s || '').trim().slice(0, n);

async function claude(key, system, messages, max) {
  const llamar = extra => fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify(Object.assign({ model: MODEL, max_tokens: max, system, messages }, extra))
  });
  let r = await llamar({ thinking: { type: 'disabled' } });
  if (r.status === 400) r = await llamar({});
  const j = await r.json();
  if (!r.ok) throw new Error('ia');
  return (j.content || []).map(c => c.text || '').join('').trim();
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const key = process.env.ANTHROPIC_API_KEY;
  if (req.method === 'GET') return res.status(200).json({ ok: !!key, coach: true });
  if (req.method !== 'POST') return res.status(405).json({ error: 'metodo' });
  if (!key) return res.status(503).json({ error: 'sin_clave' });

  const hoy = new Date().toISOString().slice(0, 10);
  if (hoy !== dia) { dia = hoy; total = 0; cuentas.clear(); }
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  const n = cuentas.get(ip) || 0;
  if (n >= LIM_IP || total >= LIM_DIA) return res.status(429).json({ error: 'limite' });

  let b = req.body; if (typeof b === 'string') { try { b = JSON.parse(b) } catch (e) { b = {} } }
  b = b || {};
  const nombre = corta(b.nombre, 60) || 'el socio';
  const patro = corta(b.patro, 60);
  const ctx = `\n\n# CONTEXTO DE ESTE SOCIO\nNombre: ${nombre}.${patro ? ' Su patrocinador: ' + patro + '.' : ''} País: ${PROD.NOMBRES[String(b.pais||'PE').toUpperCase()] || 'Perú'}.`;

  try {
    if (b.modo === 'pregunta' || b.modo === 'productos' || b.modo === 'cliente') {
      const q = corta(b.q, 600);
      if (!q) return res.status(400).json({ error: 'vacio' });
      const hist = (Array.isArray(b.hist) ? b.hist : []).slice(-6)
        .filter(m => m && (m.r === 'u' || m.r === 'a') && m.t)
        .map(m => ({ role: m.r === 'u' ? 'user' : 'assistant', content: corta(m.t, 1200) }));
      while (hist.length && hist[0].role !== 'user') hist.shift();
      const msgs = hist.concat([{ role: 'user', content: q }]);
      // Coach del Plan de Acción: solo método (invitar, presentar, seguimiento, objeciones).
      // Modo 'productos' (para la página principal de la academia): suma el catálogo del país.
      let extra = '';
      if (b.modo === 'productos') extra = PROD(String(b.pais || 'PE').toUpperCase()).texto;
      else extra = `\n\n# TU ALCANCE EN ESTA HERRAMIENTA\nAquí eres el coach del MÉTODO: lista, invitar, presentar, seguimiento, objeciones, la ruta y cómo usar la herramienta. Si preguntan por productos, precios, nutrición o beneficios de un producto, responde en 1-2 frases que eso lo resuelven en la página principal de la academia New Generaxion o en el catálogo de su país en su oficina virtual (offix), y ofrécete a ayudar con cómo invitar o presentar. Si la objeción es "¿los productos funcionan?", responde con el método (que vea la información y pruebe; sin promesas de salud).`;
      cuentas.set(ip, n + 1); total++;
      if (b.modo === 'cliente') {
        // Página /doctor/ para CLIENTES (la comparte el seguimiento de WhatsApp): mismo conocimiento, otro interlocutor.
        const c = PROD.crudo(String(b.pais || 'PE').toUpperCase());
        const sys = DOCTOR + `\n\n# EN ESTA PÁGINA HABLAS CON UN CLIENTE (NO CON UN SOCIO)
Esta regla manda sobre lo anterior. Quien te escribe es un cliente que ya compró productos FuXion con Alonso, del equipo New Generaxion.
- Ayúdalo a sacarle provecho a lo que compró: cómo y cuándo tomarlo, con qué combinarlo, qué sentir los primeros días.
- Háblale directo a él (tú), cálido y simple. Nada de "tu cliente" ni consejos para vender.
- Si quiere comprar más, dile que puede hacerlo con el link de su tienda que le envió Alonso, o escribirle a Alonso por WhatsApp. No inventes links.
- Precios: tal como figuran en el catálogo de su país, con su moneda, y que los confirme en su tienda.
- Nunca digas que un producto cura o trata una enfermedad. SOLO si el cliente menciona embarazo, lactancia, medicamentos o una enfermedad diagnosticada, agrega al final una línea corta: que lo comente con su médico. Si no lo menciona, no agregues esa advertencia.
- Sin asteriscos ni negritas: texto plano.
- Termina siempre con una pregunta corta que lo ayude a seguir.`
          + `\n\n# CATÁLOGO OFICIAL DEL PAÍS DEL CLIENTE: ${c.nombre}\n` + c.texto
          + `\n\n# FORMATO\nMáximo 130 palabras, texto simple para celular (sin asteriscos, títulos ni tablas; viñetas cortas con "•").`;
        const txt = await claude(key, sys, msgs, 900);
        return res.status(200).json({ respuesta: txt });
      }
      if (b.modo === 'productos') {
        const c = PROD.crudo(String(b.pais || 'PE').toUpperCase());
        const sys = DOCTOR + `\n\n# CATÁLOGO OFICIAL DEL PAÍS DEL CLIENTE: ${c.nombre}\n` + c.texto + `\n\n# FORMATO\nResponde en máximo 180 palabras, en texto simple para celular (sin asteriscos, títulos ni tablas; viñetas cortas con "•"). Si te piden un mensaje para enviar, dalo listo para copiar entre comillas.`;
        const txt = await claude(key, sys, msgs, 1100);
        return res.status(200).json({ respuesta: txt });
      }
      const txt = await claude(key, KB + extra + ctx + `\n\n# FORMATO\nResponde en máximo 120 palabras, en texto simple para celular (sin asteriscos, negritas, títulos markdown ni tablas; puedes usar viñetas cortas con "•"). Termina con el siguiente paso concreto. Si te piden un mensaje para enviar, dalo listo para copiar entre comillas.`, msgs, 900);
      return res.status(200).json({ respuesta: txt });
    }

    const d = corta(b.d, 800);
    const tipo = TIPO[b.tipo] ? b.tipo : 'c';
    if (!d) return res.status(400).json({ error: 'vacio' });
    const pedido = `Arma 2 opciones de primer mensaje de WhatsApp para que ${nombre} le escriba a esta persona, siguiendo el método del manual según el tipo de contacto.
Tipo de contacto: ${TIPO[tipo]}.
Lo que cuenta de la persona: """${d}"""
- Caliente: el mensaje busca la llamada o agendar la reunión con 2 opciones de horario; no explica el negocio ni manda video.
- Frío: primero reconectar o romper el hielo con algo real de lo que contó (FORM); una de las opciones puede ofrecer el video de 4 minutos con "si te lo mando, ¿lo ves?".
Máximo 60 palabras por mensaje, máximo 1 emoji, usa el nombre de la persona si aparece, sin montos de dinero.
Responde solo JSON, sin texto antes ni después: {"opciones":[{"titulo":"2-4 palabras","mensaje":"..."},{"titulo":"...","mensaje":"..."}],"consejo":"una frase corta: qué hacer después de enviarlo"}`;
    cuentas.set(ip, n + 1); total++;
    const txt = await claude(key, KB + ctx, [{ role: 'user', content: pedido }], 1200);
    let out = null; const a = txt.indexOf('{'), z = txt.lastIndexOf('}');
    if (a >= 0 && z > a) { try { out = JSON.parse(txt.slice(a, z + 1)) } catch (e) { out = null } }
    if (!out || !Array.isArray(out.opciones)) return res.status(502).json({ error: 'formato' });
    return res.status(200).json(out);
  } catch (e) { return res.status(502).json({ error: 'ia' }); }
};
