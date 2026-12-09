import { useEffect, useRef, useState } from "react";
import { Delete, History, X } from "lucide-react";
import { calculate } from "../os/math";
import { usePersistent } from "../os/persist";
import { useAppCommands } from "../os/appCommands";
import type { AppProps } from "../os/store";
interface Calculation {
  expression: string;
  result: string;
}
export default function Calculator({ winId, props }: AppProps) {
  const [expression, setExpression] = useState(props.expression || "");
  const [answer, setAnswer] = useState("0");
  const [scientific, setScientific] = useState(false);
  const [tape, setTape] = useState(false);
  const [history, setHistory] = usePersistent<Calculation[]>(
    "calculator.history",
    [],
  );
  const [fresh, setFresh] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  useAppCommands(winId, "calculator", (cmd, payload) => {
    if (cmd === "scientific" && typeof payload === "boolean")
      setScientific(payload);
    else if (cmd === "toggle-scientific") setScientific((s) => !s);
    else if (cmd === "toggle-tape") setTape((t) => !t);
    else if (cmd === "clear") {
      setExpression("");
      setAnswer("0");
      setFresh(false);
    }
  });
  const evaluate = () => {
    if (!expression) return;
    try {
      const result = String(calculate(expression));
      setAnswer(result);
      setHistory((h) => [{ expression, result }, ...h].slice(0, 60));
      setFresh(true);
    } catch {
      setAnswer("Error");
      setFresh(true);
    }
  };
  const add = (key: string) => {
    if (fresh) {
      setExpression(
        /[+\-*/^]/.test(key) && key.length === 1 && answer !== "Error"
          ? answer + key
          : key,
      );
      setFresh(false);
    } else
      setExpression((s: string) =>
        s === "0" && /^\d$/.test(key) ? key : s + key,
      );
  };
  const input = (key: string) => {
    if (key === "=") evaluate();
    else if (key === "C") {
      setExpression("");
      setAnswer("0");
      setFresh(false);
    } else if (key === "back") {
      if (fresh) {
        setExpression("");
        setFresh(false);
      } else setExpression((s: string) => s.slice(0, -1));
    } else if (key === "neg") {
      setExpression((s: string) => (s.startsWith("-") ? s.slice(1) : "-" + s));
      setFresh(false);
    } else add(key);
  };
  const keys = [
    "%",
    "C",
    "back",
    "/",
    "7",
    "8",
    "9",
    "*",
    "4",
    "5",
    "6",
    "-",
    "1",
    "2",
    "3",
    "+",
    "neg",
    "0",
    ".",
    "=",
  ];
  return (
    <div
      ref={ref}
      className="relative flex h-full flex-col bg-surface p-3 outline-none"
      tabIndex={0}
      onKeyDown={(e) => {
        if (/^[\d.+\-*/()^%]$/.test(e.key)) input(e.key);
        else if (e.key === "Enter" || e.key === "=") input("=");
        else if (e.key === "Backspace") input("back");
        else if (e.key === "Escape") input("C");
        else return;
        e.preventDefault();
      }}
    >
      <div className="flex items-center justify-between">
        <button
          className={`rounded-md px-2 py-1 text-[10px] ${scientific ? "bg-accent/10 text-accent" : "text-muted"}`}
          onClick={() => setScientific(!scientific)}
        >
          {scientific ? "Scientific" : "Standard"}
        </button>
        <button
          title="Calculation history"
          className="wd-iconbtn"
          onClick={() => setTape(!tape)}
        >
          <History size={15} />
        </button>
      </div>
      <div className="flex min-h-24 flex-1 flex-col justify-end overflow-hidden px-2 pb-4 text-right">
        <div className="mb-2 min-h-5 overflow-x-auto whitespace-nowrap text-[13px] text-muted">
          {expression.replace(/\*/g, "×").replace(/\//g, "÷") || " "}
        </div>
        <div
          className="selectable overflow-x-auto whitespace-nowrap font-light tabular-nums tracking-[-1.5px]"
          style={{
            fontSize:
              (fresh ? answer.length : expression.length) > 13 ? 26 : 41,
          }}
        >
          {fresh ? answer : expression || "0"}
        </div>
      </div>
      {scientific && (
        <div className="mb-2 grid shrink-0 grid-cols-5 gap-1">
          {[
            "sin(",
            "cos(",
            "tan(",
            "log(",
            "ln(",
            "sqrt(",
            "^2",
            "^",
            "pi",
            "e",
            "(",
            ")",
            "!",
            "abs(",
            "exp(",
          ].map((k) => (
            <button
              key={k}
              className="rounded-md bg-surface-2 py-2 text-[11px] text-muted hover:bg-surface-3"
              onClick={() => add(k)}
            >
              {k.replace("(", "").replace("sqrt", "√")}
            </button>
          ))}
        </div>
      )}
      <div className="grid shrink-0 grid-cols-4 gap-1.5">
        {keys.map((k) => (
          <button
            key={k}
            onClick={() => input(k)}
            className={`grid h-12 place-items-center rounded-lg text-[19px] transition-transform active:scale-95 ${k === "=" ? "bg-accent text-white" : /[+\-*/]/.test(k) && k.length === 1 ? "bg-accent/10 text-accent" : /^[0-9.]$/.test(k) ? "bg-surface-2 hover:bg-surface-3" : "bg-surface-3/60 text-muted hover:bg-surface-3"}`}
          >
            {k === "back" ? (
              <Delete size={18} />
            ) : k === "neg" ? (
              "±"
            ) : k === "*" ? (
              "×"
            ) : k === "/" ? (
              "÷"
            ) : (
              k
            )}
          </button>
        ))}
      </div>
      {tape && (
        <div className="glass-strong absolute inset-3 z-10 overflow-auto rounded-xl border border-line p-4 shadow-xl">
          <div className="mb-4 flex items-center justify-between text-[12px] font-semibold">
            History{" "}
            <button onClick={() => setTape(false)}>
              <X size={15} />
            </button>
          </div>
          {history.length ? (
            history.map((h, i) => (
              <button
                className="mb-2 block w-full rounded-lg bg-surface-2 p-3 text-right"
                key={i}
                onClick={() => {
                  setExpression(h.result);
                  setAnswer(h.result);
                  setFresh(false);
                  setTape(false);
                }}
              >
                <div className="text-[10px] text-muted">{h.expression} =</div>
                <div className="mt-1 text-xl text-accent">{h.result}</div>
              </button>
            ))
          ) : (
            <p className="py-8 text-center text-[11px] text-muted">
              A fresh tape. Start calculating.
            </p>
          )}
          <button
            className="wd-secondary mt-3 w-full"
            onClick={() => setHistory([])}
          >
            Clear tape
          </button>
        </div>
      )}
    </div>
  );
}
