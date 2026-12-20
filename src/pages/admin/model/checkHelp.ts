/** Подсказка по типам проверок для админки: что делает и пример JSON. */
export const CHECK_HELP: { type: string; text: string; example: string }[] = [
  { type: "child", text: "child лежит прямо внутри parent", example: '{"type":"child","parent":".card","child":".btn"}' },
  { type: "order", text: "дети parent идут в этом порядке", example: '{"type":"order","parent":".hero","selectors":[".title",".lead"]}' },
  { type: "childrenCount", text: "сколько детей selector у parent", example: '{"type":"childrenCount","parent":"ul","selector":"li","count":3}' },
  { type: "sameRow", text: "элементы в одной строке", example: '{"type":"sameRow","selectors":[".box"]}' },
  { type: "stacked", text: "элементы друг под другом по порядку", example: '{"type":"stacked","selectors":[".title",".text"]}' },
  { type: "leftToRight", text: "элементы слева направо по порядку", example: '{"type":"leftToRight","selectors":[".logo",".nav"]}' },
  { type: "gapAtLeast", text: "между соседями не меньше px", example: '{"type":"gapAtLeast","selector":".box","px":8}' },
  { type: "parentMatches", text: "родитель selector подходит под parent", example: '{"type":"parentMatches","selector":"li","parent":"ul"}' },
  { type: "centered", text: "selector по центру within", example: '{"type":"centered","selector":".btn","within":".box","tolerance":4}' },
  { type: "fitsWithin", text: "все selector помещаются в within", example: '{"type":"fitsWithin","selector":".tag","within":".tags"}' },
  { type: "widthRatio", text: "ширина не меньше доли min от within", example: '{"type":"widthRatio","selector":".search","within":".bar","min":0.5}' },
  { type: "equalWidth", text: "все selector одной ширины", example: '{"type":"equalWidth","selector":".plan","tolerance":2}' },
  { type: "rowsAtLeast", text: "selector занимают не меньше min строк", example: '{"type":"rowsAtLeast","selector":".tag","min":2}' },
  { type: "alignCenterY", text: "центры по вертикали совпадают", example: '{"type":"alignCenterY","selectors":[".logo",".nav"],"tolerance":4}' },
  { type: "atEdge", text: "selector прижат к краю within", example: '{"type":"atEdge","selector":".btn","within":".bar","edge":"right","px":4}' },
];
