// Export surface of a TypeScript module: what other files can import from it,
// as the type checker sees it. Used for the type items (A2) and the UI items
// (A10 to A13), whose behaviour is checked in a browser.
//
// Recorded per export: its name ("default" for a default export: the local
// name is free), whether it is a type or a value, and its type as the checker
// prints it. Interfaces and object types list their properties sorted by
// name; enums list "Name = value"; callables list, per signature, the
// parameter types (object parameters, such as component props, as their
// sorted property list) and the return type. Parameter names, declaration
// order, formatting and the way a module spells a type (interface, alias,
// inline literal) are not recorded, so a rewrite that keeps every import
// working passes. Component return types are recorded as "element".
//
// No source text is recorded except two interface facts read from the
// declaration: the localStorage key and literal default of an
// `atomWithStorage` atom.
import ts from "typescript";
import { join } from "node:path";
import { ROOT } from "./common";

export interface SurfaceEntry {
  name: string;
  /** "type", "value", or "type+value" (a class or an enum). */
  kind: string;
  /** Type members (sorted), enum members, or class members. */
  members?: string[];
  /** The value's type, or a type alias's resolved type. */
  type?: string;
  /** Callables: one entry per signature. */
  signatures?: { params: (string | string[])[]; returns: string }[];
  /** atomWithStorage atoms: storage key and literal default. */
  storage?: string;
}

const FLAGS = ts.TypeFormatFlags.NoTruncation | ts.TypeFormatFlags.UseFullyQualifiedType | ts.TypeFormatFlags.WriteArrayAsGenericType;

let program: ts.Program | undefined;
let options: ts.CompilerOptions | undefined;

const compilerOptions = (): ts.CompilerOptions => {
  if (options) return options;
  const path = ts.findConfigFile(ROOT, ts.sys.fileExists, "tsconfig.json");
  if (!path) throw new Error("tsconfig.json not found");
  const parsed = ts.getParsedCommandLineOfConfigFile(path, {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (d) => {
      throw new Error(ts.flattenDiagnosticMessageText(d.messageText, "\n"));
    },
  });
  if (!parsed) throw new Error("tsconfig.json unreadable");
  options = { ...parsed.options, noEmit: true };
  return options;
};

const programFor = (abs: string[]): ts.Program => {
  const have = program?.getRootFileNames() ?? [];
  if (program && abs.every((f) => have.includes(f))) return program;
  program = ts.createProgram([...new Set([...have, ...abs])], compilerOptions(), undefined, program);
  return program;
};

const clean = (s: string) => s.replace(/import\("[^"]+"\)\./g, "").replace(/\s+/g, " ").trim();

const isElementType = (text: string) =>
  text.split("|").map((p) => p.trim()).every((p) => /^(Promise<)?(React\.)?(JSX\.Element|ReactNode|ReactElement(<.*>)?|Element)>?$|^null$|^undefined$/.test(p));

export const exportSurfaces = (relPaths: string[]): Record<string, SurfaceEntry[]> => {
  const abs = relPaths.map((p) => join(ROOT, p));
  const prog = programFor(abs);
  const checker = prog.getTypeChecker();
  const typeText = (t: ts.Type) => clean(checker.typeToString(t, undefined, FLAGS));

  // A function type without parameter names: "(string, number?) => boolean".
  const memberText = (t: ts.Type): string => {
    const sigs = t.getCallSignatures();
    if (!sigs.length || checker.getPropertiesOfType(t).length) return typeText(t);
    return sigs
      .map((sig) => {
        const params = sig.parameters.map((p) => {
          const d = p.valueDeclaration;
          const optional = d && ts.isParameter(d) && (d.questionToken || d.initializer) ? "?" : "";
          const rest = d && ts.isParameter(d) && d.dotDotDotToken ? "..." : "";
          return `${rest}${typeText(checker.getTypeOfSymbol(p))}${optional}`;
        });
        return `(${params.join(", ")}) => ${typeText(sig.getReturnType())}`;
      })
      .join(" & ");
  };

  const properties = (t: ts.Type): string[] =>
    checker
      .getPropertiesOfType(t)
      .map((p) => {
        const optional = p.flags & ts.SymbolFlags.Optional ? "?" : "";
        // An optional property's "| undefined" is implied by the "?".
        const t = checker.getTypeOfSymbol(p);
        return `${p.name}${optional}: ${memberText(optional ? checker.getNonNullableType(t) : t)}`;
      })
      .sort();

  const isPlainObject = (t: ts.Type) =>
    !!(t.flags & ts.TypeFlags.Object) && t.getCallSignatures().length === 0 && checker.getPropertiesOfType(t).length > 0 && !checker.isArrayType(t);

  const signatures = (t: ts.Type) =>
    t.getCallSignatures().map((sig) => {
      const ret = typeText(sig.getReturnType());
      return {
        params: sig.parameters.map((p) => {
          const pt = checker.getTypeOfSymbol(p);
          const optional = p.valueDeclaration && ts.isParameter(p.valueDeclaration) && (p.valueDeclaration.questionToken || p.valueDeclaration.initializer) ? "?" : "";
          const nonNull = checker.getNonNullableType(pt);
          return isPlainObject(nonNull) ? properties(nonNull) : `${optional}${typeText(pt)}`;
        }),
        returns: isElementType(ret) ? "element" : ret,
      };
    });

  const storageFact = (decl: ts.Declaration | undefined): string | undefined => {
    if (!decl || !ts.isVariableDeclaration(decl) || !decl.initializer || !ts.isCallExpression(decl.initializer)) return undefined;
    const call = decl.initializer;
    if (call.expression.getText() !== "atomWithStorage") return undefined;
    const [key, def] = call.arguments;
    if (!key || !ts.isStringLiteral(key)) return undefined;
    const literal = def && (ts.isStringLiteral(def) || ts.isNumericLiteral(def) || def.kind === ts.SyntaxKind.TrueKeyword || def.kind === ts.SyntaxKind.FalseKeyword || def.kind === ts.SyntaxKind.NullKeyword);
    return `key ${JSON.stringify(key.text)}, default ${literal ? def.getText() : "(expression)"}`;
  };

  const out: Record<string, SurfaceEntry[]> = {};
  relPaths.forEach((rel, i) => {
    const sf = prog.getSourceFile(abs[i]);
    if (!sf) throw new Error(`surface: ${rel} not found`);
    const moduleSymbol = checker.getSymbolAtLocation(sf);
    const exports = moduleSymbol ? checker.getExportsOfModule(moduleSymbol) : [];
    const entries: SurfaceEntry[] = exports.map((exp) => {
      const sym = exp.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exp) : exp;
      const name = exp.name;
      const isType = !!(sym.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias));
      const isValue = !!(sym.flags & ts.SymbolFlags.Value);
      if (sym.flags & ts.SymbolFlags.Enum) {
        const decl = sym.declarations?.find(ts.isEnumDeclaration);
        return {
          name,
          kind: "type+value",
          members: decl ? decl.members.map((m) => `${m.name.getText()} = ${JSON.stringify(checker.getConstantValue(m) ?? null)}`) : [],
        };
      }
      if (sym.flags & ts.SymbolFlags.Class) {
        const ctor = checker.getTypeOfSymbol(sym);
        const inst = checker.getDeclaredTypeOfSymbol(sym);
        const pub = (t: ts.Type, prefix: string) =>
          checker
            .getPropertiesOfType(t)
            .filter((p) => !(p.valueDeclaration && ts.getCombinedModifierFlags(p.valueDeclaration) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)))
            .filter((p) => p.name !== "prototype")
            .map((p) => `${prefix}${p.name}: ${memberText(checker.getTypeOfSymbol(p))}`);
        return { name, kind: "type+value", members: [...pub(ctor, "static "), ...pub(inst, "")].sort() };
      }
      if (isType && !isValue) {
        const t = checker.getDeclaredTypeOfSymbol(sym);
        return isPlainObject(t) && sym.flags & ts.SymbolFlags.Interface
          ? { name, kind: "type", members: properties(t) }
          : isPlainObject(t)
            ? { name, kind: "type", members: properties(t) }
            : { name, kind: "type", type: clean(checker.typeToString(t, undefined, FLAGS | ts.TypeFormatFlags.InTypeAlias)) };
      }
      const t = checker.getTypeOfSymbol(sym);
      const entry: SurfaceEntry = { name, kind: isType ? "type+value" : "value" };
      const storage = storageFact(sym.valueDeclaration);
      if (storage) entry.storage = storage;
      if (t.getCallSignatures().length) entry.signatures = signatures(t);
      else entry.type = typeText(t);
      return entry;
    });
    out[rel] = entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  });
  return out;
};

export const exportSurface = (relPath: string): SurfaceEntry[] => exportSurfaces([relPath])[relPath];

/**
 * The runtime values of a module's exported constants that are plain data
 * (numbers, strings, arrays, plain objects): what an importer reads.
 * Functions, components, atoms, contexts and class instances are left out.
 */
export const exportedData = (mod: Record<string, unknown>): Record<string, unknown> => {
  const plain = (v: unknown, depth = 0): boolean => {
    if (v === null || ["string", "number", "boolean"].includes(typeof v)) return true;
    if (depth > 6 || typeof v !== "object") return false;
    if (Array.isArray(v)) return v.every((x) => plain(x, depth + 1));
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) return false;
    if ("$$typeof" in (v as object) || "read" in (v as object) || "init" in (v as object)) return false;
    return Object.values(v as object).every((x) => plain(x, depth + 1));
  };
  return Object.fromEntries(Object.keys(mod).sort().filter((k) => plain(mod[k])).map((k) => [k, mod[k]]));
};
