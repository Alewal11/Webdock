export function calculate(expression: string): number {
  const source = expression
    .replace(/\u00d7/g, "*")
    .replace(/\u00f7/g, "/")
    .replace(/\u2212/g, "-")
    .replace(/\u03c0/g, "pi")
    .replace(/\*\*/g, "^");
  const tokens =
    source.match(
      /(?:\d*\.\d+|\d+\.?\d*)(?:e[+-]?\d+)?|[a-z]+|[+\-*/^%(),!]/gi,
    ) || [];
  if (tokens.join("").toLowerCase() !== source.replace(/\s/g, "").toLowerCase())
    throw new Error("Invalid expression");
  let i = 0;
  const functions: Record<string, (...v: number[]) => number> = {
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    sqrt: Math.sqrt,
    log: Math.log10,
    ln: Math.log,
    abs: Math.abs,
    exp: Math.exp,
    floor: Math.floor,
    ceil: Math.ceil,
    round: Math.round,
    pow: Math.pow,
  };
  const atom = (): number => {
    if (tokens[i] === "+") {
      i++;
      return atom();
    }
    if (tokens[i] === "-") {
      i++;
      return -power();
    }
    const token = tokens[i++];
    if (!token) throw new Error("Incomplete expression");
    let value: number;
    if (token === "(") {
      value = sum();
      if (tokens[i++] !== ")") throw new Error("Missing closing parenthesis");
    } else if (/^\d|^\./.test(token)) value = Number(token);
    else if (token.toLowerCase() === "pi") value = Math.PI;
    else if (token === "e") value = Math.E;
    else {
      const fn = functions[token.toLowerCase()];
      if (!fn || tokens[i++] !== "(") throw new Error("Unknown function");
      const args = [sum()];
      while (tokens[i] === ",") {
        i++;
        args.push(sum());
      }
      if (tokens[i++] !== ")") throw new Error("Missing closing parenthesis");
      value = fn(...args);
    }
    while (tokens[i] === "!" || tokens[i] === "%") {
      const op = tokens[i++];
      if (op === "%") value /= 100;
      else {
        if (value < 0 || !Number.isInteger(value) || value > 170)
          throw new Error("Factorial requires an integer from 0 to 170");
        let n = 1;
        for (let j = 2; j <= value; j++) n *= j;
        value = n;
      }
    }
    return value;
  };
  const power = (): number => {
    const a = atom();
    if (tokens[i] === "^") {
      i++;
      return a ** power();
    }
    return a;
  };
  const product = (): number => {
    let a = power();
    while (tokens[i] === "*" || tokens[i] === "/") {
      const op = tokens[i++];
      const b = power();
      a = op === "*" ? a * b : a / b;
    }
    return a;
  };
  const sum = (): number => {
    let a = product();
    while (tokens[i] === "+" || tokens[i] === "-") {
      const op = tokens[i++];
      const b = product();
      a = op === "+" ? a + b : a - b;
    }
    return a;
  };
  if (!tokens.length) throw new Error("Enter an expression");
  const result = sum();
  if (i < tokens.length || !Number.isFinite(result))
    throw new Error("Invalid calculation");
  return Number(result.toPrecision(13));
}
