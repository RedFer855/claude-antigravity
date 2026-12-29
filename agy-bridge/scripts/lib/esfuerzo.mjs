// Nivel de razonamiento (--effort). agy corta la corrida si se pide un nivel a un modelo que no lo
// admite, así que primero se le pregunta con `/effort`, que no gasta tokens. No se guarda una lista fija
// de modelos: el día que agy permita elegir el nivel de Orchestrator, esto lo usa sin cambios.
import { execFileSync } from "node:child_process";
import { argsPrefijo } from "./cuota.mjs";

const SUFIJO = /-(low|medium|high|xhigh)$/;

// { adjustable, current?, available? } según agy, o null si no se pudo consultar.
export function consultarEsfuerzo(binary, model) {
  try {
    const args = [...argsPrefijo(), "-p", "/effort", ...(model ? ["--model", model] : []), "--output-format", "json"];
    const out = execFileSync(binary, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], timeout: 60000 });
    const data = JSON.parse(out.trim().split(/\r?\n/).at(-1))?.command?.data;
    return typeof data?.adjustable === "boolean" ? data : null;
  } catch {
    return null;
  }
}

// Decide qué modelo y nivel se le pasan a agy. Con nivel, el modelo va sin sufijo: `gemini-x-medium` y
// `--effort high` juntos son un conflicto para agy.
export function resolverEsfuerzo(model, pedido, info) {
  const sin = (nota) => ({ pedido, aplicado: null, modelo: model, nota });
  if (!info) return sin("no se pudo comprobar con agy si el modelo admite elegir nivel; se delegó sin --effort");
  if (!info.adjustable) return sin(`agy no deja elegir nivel para ${model ?? "el modelo actual"} desde la línea de comandos; se delegó con el nivel que agy trae`);
  if (info.available && !info.available.includes(pedido)) {
    return { error: `El nivel "${pedido}" no existe para ${model ?? "el modelo actual"}. Disponibles: ${info.available.join(", ")}.` };
  }
  return { pedido, aplicado: pedido, modelo: model?.replace(SUFIJO, "") ?? null };
}
