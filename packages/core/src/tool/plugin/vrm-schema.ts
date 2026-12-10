// Subconjunto do JSON Schema VRM 1.0 (glTF.extensions.VRMC_vrm) para validação estrutural offline.
// Fonte conceitual: https://github.com/vrm-c/vrm-specification (vrmc_vrm.schema.json).
export type SchemaNode = {
  type?: string | string[]
  enum?: unknown[]
  required?: string[]
  properties?: Record<string, SchemaNode>
  items?: SchemaNode
  patternProperties?: Record<string, SchemaNode>
  additionalProperties?: SchemaNode | boolean
  minimum?: number
  maximum?: number
  minItems?: number
  minLength?: number
  pattern?: string
  description?: string
}

export const VRMC_VRM_SCHEMA: SchemaNode = {
  type: "object",
  required: ["specVersion", "meta", "humanoid"],
  properties: {
    specVersion: { type: "string", pattern: "^1\\.0$" },
    meta: {
      type: "object",
      required: ["name", "authors", "licenseUrl", "avatarPermission"],
      properties: {
        name: { type: "string", minLength: 1 },
        authors: { type: "array", items: { type: "string" }, minItems: 1 },
        licenseUrl: { type: "string" },
        avatarPermission: { enum: ["onlyAuthor", "onlySeparatelyLicensedPerson", "everyone"] },
        commercialUsage: { enum: ["personalNonProfit", "personalProfit", "corporation"] },
        creditNotation: { enum: ["required", "unnecessary"] },
        allowRedistribution: { type: "boolean" },
        modification: { enum: ["prohibited", "allowModification", "allowModificationRedistribution"] },
      },
    },
    humanoid: {
      type: "object",
      required: ["humanBones"],
      properties: {
        humanBones: {
          type: "object",
          required: ["hips", "spine", "head", "leftUpperLeg", "leftLowerLeg", "leftFoot", "rightUpperLeg", "rightLowerLeg", "rightFoot"],
        },
      },
    },
    expressions: {
      type: "object",
      properties: {
        preset: {
          type: "object",
          properties: {
            happy: { type: "object" },
            angry: { type: "object" },
            sad: { type: "object" },
            relaxed: { type: "object" },
            aa: { type: "object" },
            ih: { type: "object" },
            ou: { type: "object" },
            ee: { type: "object" },
            oh: { type: "object" },
            blink: { type: "object" },
            blinkLeft: { type: "object" },
            blinkRight: { type: "object" },
            lookUp: { type: "object" },
            lookDown: { type: "object" },
            lookLeft: { type: "object" },
            lookRight: { type: "object" },
            neutral: { type: "object" },
          },
        },
      },
    },
    lookAt: { type: "object" },
    springBone: { type: "object" },
  },
}

export const REQUIRED_HUMAN_BONES = VRMC_VRM_SCHEMA.properties!.humanoid.properties!.humanBones.required!

export const OPTIONAL_HUMAN_BONES = [
  "chest", "upperChest", "neck", "leftEye", "rightEye", "jaw",
  "leftShoulder", "rightShoulder", "leftUpperArm", "rightUpperArm", "leftLowerArm", "rightLowerArm", "leftHand", "rightHand",
  "leftToes", "rightToes", "leftThumbMetacarpal", "leftThumbProximal", "leftThumbDistal", "leftIndexProximal", "leftIndexIntermediate", "leftIndexDistal",
  "rightThumbMetacarpal", "rightThumbProximal", "rightThumbDistal", "rightIndexProximal", "rightIndexIntermediate", "rightIndexDistal",
]

export type Issue = { path: string; message: string }

const typeOf = (v: unknown): string => (Array.isArray(v) ? "array" : v === null ? "null" : typeof v)

export const validate = (value: unknown, schema: SchemaNode, path = "$", issues: Issue[] = []): Issue[] => {
  const types = schema.type ? (Array.isArray(schema.type) ? schema.type : [schema.type]) : null
  if (types && !types.some((t) => typeOf(value) === t || (t === "integer" && Number.isInteger(value)))) {
    issues.push({ path, message: "expected " + types.join("|") + " got " + typeOf(value) })
    return issues
  }
  if (schema.enum && !schema.enum.includes(value)) issues.push({ path, message: "value " + JSON.stringify(value) + " not in enum" })
  if (typeof value === "string" && typeof schema.pattern === "string" && !new RegExp(schema.pattern).test(value))
    issues.push({ path, message: "string does not match " + schema.pattern })
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) issues.push({ path, message: "below minimum " + schema.minimum })
    if (schema.maximum !== undefined && value > schema.maximum) issues.push({ path, message: "above maximum " + schema.maximum })
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) issues.push({ path, message: "fewer than " + schema.minItems + " items" })
    if (schema.items) value.forEach((v, i) => validate(v, schema.items!, path + "[" + i + "]", issues))
  }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const obj = value as Record<string, unknown>
    for (const key of schema.required ?? []) if (!(key in obj)) issues.push({ path: path + "." + key, message: "required" })
    for (const [key, v] of Object.entries(obj)) {
      const propSchema = schema.properties?.[key]
      if (propSchema) validate(v, propSchema, path + "." + key, issues)
      else if (schema.additionalProperties === false) issues.push({ path: path + "." + key, message: "additional property not allowed" })
    }
  }
  return issues
}
