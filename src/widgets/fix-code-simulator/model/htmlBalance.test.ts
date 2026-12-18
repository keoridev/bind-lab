import { describe, expect, it } from "vitest";
import { diagnoseHtml } from "./htmlBalance";

describe("diagnoseHtml", () => {
  it("корректная разметка — без замечаний, void-теги и комментарии не мешают", () => {
    expect(
      diagnoseHtml(
        '<div class="a">\n  <img src="x.png">\n  <!-- <p> -->\n  <br/>\n</div>',
      ),
    ).toEqual([]);
  });

  it("лишний закрывающий тег", () => {
    expect(diagnoseHtml("<div></div>\n</div>")[0]).toMatch(
      /Лишний закрывающий тег <\/div> в строке 2/,
    );
  });

  it("незакрытый тег", () => {
    expect(diagnoseHtml("<ul>\n<li>a\n</ul>")[0]).toMatch(
      /<li> из строки 2 не закрыт до <\/ul>/,
    );
    expect(diagnoseHtml("<div>\n<p>x</p>")[0]).toMatch(
      /<div> из строки 1 так и не закрыт/,
    );
  });

  it("атрибуты с > в кавычках не ломают разбор", () => {
    expect(diagnoseHtml('<a title="a>b" href="#">x</a>')).toEqual([]);
  });
});
