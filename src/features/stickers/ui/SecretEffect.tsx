import { EFFECTS } from "../model/secretEffects";

const GLYPHS = "йцукенгшщзхъ0123456789";
/** Разброс без случайных чисел: картинка одна и та же, но выглядит беспорядочно. */
const spread = (i: number, step: number, size: number) => (i * step) % size;

/** Пасхалка поверх страницы. Щелчки и клавиши проходят насквозь. */
export function SecretEffect({ id }: { id: string }) {
  const effect = EFFECTS[id];
  switch (effect?.kind) {
    case "run":
      return (
        <div aria-hidden="true">
          {Array.from({ length: effect.count ?? 1 }, (_, i) => (
            <div key={i} className="secret-runner" data-move={effect.move} style={{ animationDelay: `${i * 260}ms` }}>
              <img src={`/stickers/${effect.image}.svg`} alt="" style={{ animationDelay: `${i * 130}ms` }} />
            </div>
          ))}
        </div>
      );
    case "rain":
      return (
        <div aria-hidden="true" className="secret-screen">
          {Array.from({ length: 36 }, (_, i) => (
            <img
              key={i}
              src={`/stickers/${effect.images[i % effect.images.length]}.svg`}
              alt=""
              className="secret-drop"
              style={{ left: `${spread(i, 61, 97)}%`, width: 56 + spread(i, 23, 50), animationDelay: `${spread(i * i, 190, 2300)}ms` }}
            />
          ))}
        </div>
      );
    case "letters":
      return (
        <div aria-hidden="true" className="secret-screen secret-matrix">
          {Array.from({ length: 34 }, (_, i) => (
            <span key={i} style={{ left: `${i * 3}%`, animationDelay: `${spread(i, 430, 1700)}ms` }}>
              {Array.from({ length: 16 }, (_, j) => (
                <i key={j}>{GLYPHS[(i * 7 + j * 5) % GLYPHS.length]}</i>
              ))}
            </span>
          ))}
        </div>
      );
    case "seesaw":
      return (
        <div aria-hidden="true" className="secret-seesaw">
          <b>6</b>
          <b>7</b>
        </div>
      );
    default:
      return null;
  }
}
