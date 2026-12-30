import { excerpt } from "./excerpt";
import type { Service } from "./m1";

export function evidence(services: Service[], ids: string[]) {
  return services.map((s) => {
    const ranked = s.entities
      .filter((e) => ids.includes(e.id))
      .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
    return {
      id: s.id,
      name: s.name,
      ranking:
        ranked
          .map((e) => (e.rank ? e.rank + "위" : "순서 미상") + " " + e.name)
          .join(" · ") || "보기 중 언급 없음",
      text: excerpt(
        s.text,
        ranked.map((e) => e.name),
      ),
    };
  });
}
