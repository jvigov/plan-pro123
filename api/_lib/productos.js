// Catálogos FuXion por país (recibidos 29 nov 2026). Se elige según el país del socio; por defecto Perú.
const C = {
  AR: () => require('./productos/AR.js'),
  AT: () => require('./productos/AT.js'),
  BO: () => require('./productos/BO.js'),
  BR: () => require('./productos/BR.js'),
  CL: () => require('./productos/CL.js'),
  CO: () => require('./productos/CO.js'),
  CR: () => require('./productos/CR.js'),
  EC: () => require('./productos/EC.js'),
  ES: () => require('./productos/ES.js'),
  GT: () => require('./productos/GT.js'),
  IE: () => require('./productos/IE.js'),
  PA: () => require('./productos/PA.js'),
  PE: () => require('./productos/PE.js'),
  US: () => require('./productos/US.js'),
};
const NOMBRES = {PE:"Perú",AR:"Argentina",AT:"Austria",BO:"Bolivia",BR:"Brasil",CL:"Chile",CO:"Colombia",CR:"Costa Rica",EC:"Ecuador",ES:"España",US:"Estados Unidos",GT:"Guatemala",IE:"Irlanda",PA:"Panamá"};
const REGLAS = `
Cómo usar la sección de productos:
- Los precios son del catálogo del PAÍS del socio indicado arriba, en su moneda. Si preguntan por otro país, aclara que los precios cambian y que revise el catálogo de ese país en su oficina virtual (offix). Los PV no están en el catálogo: se ven en la oficina virtual. Un producto que no aparece en este catálogo puede no venderse en ese país: dilo así.
- Describe los productos con lo que dice el catálogo ("según el catálogo, ayuda a…"). NUNCA digas que un producto cura, trata o previene una enfermedad, aunque el texto del catálogo use palabras parecidas: di "apoya", "contribuye a tu bienestar", "complementa tu nutrición". Si mencionan una enfermedad, condición médica, embarazo, medicamentos o niños, di que consulten a su médico antes de consumir.
- Son alimentos nutracéuticos que complementan la nutrición; no reemplazan una alimentación balanceada ni un tratamiento médico.
- Si el catálogo está en portugués (Brasil), responde igual en español.
`;
module.exports = (pais) => { const k = C[pais] ? pais : "PE"; return { codigo: k, nombre: NOMBRES[k], texto: `\n\n# PAÍS DEL SOCIO: ${NOMBRES[k]}` + REGLAS + "\n" + C[k]() }; };
module.exports.NOMBRES = NOMBRES;
module.exports.crudo = (pais) => { const k = C[pais] ? pais : "PE"; return { codigo: k, nombre: NOMBRES[k], texto: C[k]() }; };
