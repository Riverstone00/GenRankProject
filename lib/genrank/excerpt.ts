import { Lexer, type Token } from "marked";

// Extract visible text before clipping so a cut cannot expose link destinations.
function plain(tokens: Token[]): string {
  return tokens
    .map((token): string => {
      switch (token.type) {
        case "list":
          return token.items
            .map((item: { tokens: Token[] }) => plain(item.tokens))
            .join(" ");
        case "table":
          return [token.header, ...token.rows]
            .map((row) =>
              row
                .map((cell: { tokens: Token[] }) => plain(cell.tokens))
                .join(" · "),
            )
            .join(" ");
        case "image":
        case "html":
        case "def":
          return "";
        case "space":
        case "br":
        case "hr":
          return " ";
        case "heading":
        case "paragraph":
        case "blockquote":
          return plain(token.tokens ?? []) + " ";
        default:
          return "tokens" in token && token.tokens
            ? plain(token.tokens)
            : "text" in token
              ? token.text
              : "";
      }
    })
    .join("");
}

export function excerpt(markdown: string, names: string[]) {
  const text = plain(Lexer.lex(markdown)).replace(/\*\*|~~|__/g, "")
    .replace(/https?:\/\/[^\s]+/giu, "")
    .replace(/\[\s*\d+(?:\s*[,–-]\s*\d+)*\s*\]/g, "")
    .replace(/(?:^|\s)#{1,6}(?=\s)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const pos = names.map((name) => text.indexOf(name)).find((i) => i >= 0);
  if (pos === undefined) return "해당 답변에서 별도 이유를 확인하지 못했습니다";
  const start = Math.max(0, pos - 30),
    end = pos + 130;
  return (
    (start ? "…" : "") +
    text.slice(start, end).trim() +
    (end < text.length ? "…" : "")
  );
}
