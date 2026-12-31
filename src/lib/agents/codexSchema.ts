// The structured calls in this app use objects, arrays, scalar types and enums.
// Codex requires closed objects with every key required. Represent optional keys
// as nullable on the wire, then omit those nulls before passing data to the app.
type Schema = {
  type: string | string[];
  properties?: Record<string, Schema>;
  items?: Schema;
  required?: string[];
  enum?: unknown[];
  additionalProperties?: boolean;
};

export function codexSchema(schema: object): Schema {
  const s = schema as Schema;
  if (s.items) return { ...s, items: codexSchema(s.items) };
  if (!s.properties) return { ...s };
  const properties: Record<string, Schema> = {};
  for (const [key, child] of Object.entries(s.properties)) {
    const field = codexSchema(child);
    if (!s.required?.includes(key)) {
      field.type = [...new Set([field.type, "null"].flat())];
      if (field.enum) field.enum = [...field.enum, null];
    }
    properties[key] = field;
  }
  return { ...s, properties, required: Object.keys(properties), additionalProperties: false };
}

export function parseCodexData(text: string, schema: object) {
  function check(value: unknown, s: Schema, path: string): unknown {
    const types = [s.type].flat();
    const type = value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
    if (
      (!types.includes(type) && !(types.includes("integer") && Number.isInteger(value))) ||
      (s.enum && !s.enum.includes(value))
    )
      throw new Error(`Invalid Codex structured output at ${path}.`);
    if (Array.isArray(value) && s.items) return value.map((v, i) => check(v, s.items!, `${path}[${i}]`));
    if (value && typeof value === "object" && s.properties) {
      const obj = value as Record<string, unknown>;
      for (const key of s.required ?? []) {
        if (!Object.hasOwn(obj, key)) throw new Error(`Invalid Codex structured output, missing ${path}.${key}.`);
      }
      for (const [key, v] of Object.entries(obj)) {
        if (!Object.hasOwn(s.properties, key)) throw new Error(`Invalid Codex structured output at ${path}.`);
        if (v === null && !s.required?.includes(key)) delete obj[key];
        else obj[key] = check(v, s.properties[key], `${path}.${key}`);
      }
    }
    return value;
  }
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("Invalid Codex structured output. Expected JSON.");
  }
  return check(data, schema as Schema, "$");
}
