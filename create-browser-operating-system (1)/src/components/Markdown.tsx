import { Fragment, type ReactNode } from "react";
import { safeURL } from "../os/persist";
function inline(text: string): ReactNode[] {
  const parts = text.split(
    /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g,
  );
  return parts.map((p, i) => {
    if (p.startsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("`")) return <code key={i}>{p.slice(1, -1)}</code>;
    if (p.startsWith("*")) return <em key={i}>{p.slice(1, -1)}</em>;
    const link = /^\[(.+)\]\((.+)\)$/.exec(p);
    if (link && safeURL(link[2]))
      return (
        <a key={i} href={link[2]} target="_blank" rel="noreferrer">
          {link[1]}
        </a>
      );
    return <Fragment key={i}>{p}</Fragment>;
  });
}
export default function Markdown({ text }: { text: string }) {
  const lines = text.split("\n"),
    result: ReactNode[] = [];
  let code: string[] | null = null;
  lines.forEach((line, i) => {
    if (line.startsWith("```")) {
      if (code) {
        result.push(
          <pre key={i}>
            <code>{code.join("\n")}</code>
          </pre>,
        );
        code = null;
      } else code = [];
      return;
    }
    if (code) {
      code.push(line);
      return;
    }
    const heading = /^(#{1,3}) (.*)/.exec(line);
    if (heading) {
      const content = inline(heading[2]);
      result.push(
        heading[1].length === 1 ? (
          <h1 key={i}>{content}</h1>
        ) : heading[1].length === 2 ? (
          <h2 key={i}>{content}</h2>
        ) : (
          <h3 key={i}>{content}</h3>
        ),
      );
    } else if (/^[-*] /.test(line))
      result.push(<li key={i}>{inline(line.slice(2))}</li>);
    else if (/^> /.test(line))
      result.push(
        <blockquote
          className="my-3 border-l-2 border-accent pl-4 text-muted"
          key={i}
        >
          {inline(line.slice(2))}
        </blockquote>,
      );
    else if (/^---+$/.test(line))
      result.push(<hr className="my-5 border-line" key={i} />);
    else result.push(<p key={i}>{line ? inline(line) : <br />}</p>);
  });
  if (code)
    result.push(<pre key="unclosed">{(code as string[]).join("\n")}</pre>);
  return <div className="markdown-preview selectable">{result}</div>;
}
